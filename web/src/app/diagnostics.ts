// Local diagnostics for browser startup and runtime failures.
// Everything stays in this browser until the player explicitly downloads the report.
export interface DiagnosticCheck {
  id: string;
  label: string;
  state: string;
  detail: string;
  code?: string;
}

type DiagnosticError = { kind: string; message: string; source?: string; line?: number; column?: number; at: string };
const recentErrors: DiagnosticError[] = [];
const MAX_ERRORS = 40;

function cleanMessage(value: unknown): string {
  return String(value instanceof Error ? value.stack || value.message : value)
    .replace(/https?:\/\/[^\s)'"]+/g, raw => {
      try { const u = new URL(raw); return u.origin + u.pathname; } catch { return '[url]'; }
    })
    .slice(0, 3000);
}

function remember(error: DiagnosticError, onLine: (line: string) => void) {
  recentErrors.push(error);
  if (recentErrors.length > MAX_ERRORS) recentErrors.shift();
  onLine(`[diagnostics] ${error.kind}: ${error.message}`);
}

/** Capture script/resource errors and rejected promises while the page is open. */
export function installDiagnostics(onLine: (line: string) => void): void {
  window.addEventListener('error', event => {
    const target = event.target;
    if (target && target !== window && target instanceof HTMLElement) {
      const element = target as HTMLElement & { src?: string; href?: string };
      let source = element.getAttribute('src') || element.getAttribute('href') || '';
      if (source) {
        try { source = new URL(source, location.href).pathname; } catch { source = '[resource]'; }
      }
      remember({ kind: 'resource-error', message: `${target.tagName} failed to load`, source, at: new Date().toISOString() }, onLine);
      return;
    }
    const e = event as ErrorEvent;
    let source = '';
    if (e.filename) {
      try { source = new URL(e.filename, location.href).pathname; } catch { source = '[script]'; }
    }
    remember({ kind: 'javascript-error', message: e.message || 'Unknown script error', source, line: e.lineno || 0, column: e.colno || 0, at: new Date().toISOString() }, onLine);
  }, true);

  window.addEventListener('unhandledrejection', event => {
    remember({ kind: 'unhandled-rejection', message: cleanMessage(event.reason), at: new Date().toISOString() }, onLine);
  });
}

async function serviceWorkerState() {
  if (!('serviceWorker' in navigator)) return { supported: false, controller: false, registrations: [] as object[] };
  try {
    const registrations = await navigator.serviceWorker.getRegistrations();
    return {
      supported: true,
      controller: !!navigator.serviceWorker.controller,
      registrations: registrations.map(r => ({
        scope: (() => { try { return new URL(r.scope).pathname; } catch { return '[scope]'; } })(),
        active: r.active?.state ?? null,
        installing: r.installing?.state ?? null,
        waiting: r.waiting?.state ?? null,
        script: (() => { try { return new URL(r.active?.scriptURL || r.installing?.scriptURL || r.waiting?.scriptURL || '').pathname; } catch { return ''; } })(),
      })),
    };
  } catch (e) {
    return { supported: true, controller: !!navigator.serviceWorker.controller, error: cleanMessage(e), registrations: [] as object[] };
  }
}

async function storageState() {
  try {
    const estimate = await navigator.storage?.estimate();
    return estimate ? { usageBytes: estimate.usage ?? null, quotaBytes: estimate.quota ?? null } : null;
  } catch { return null; }
}

/** Build a privacy-conscious report; no full URL, query string, fragment, cookies or local storage is included. */
export async function makeDiagnostics(checks: DiagnosticCheck[], scrubbedLog: string): Promise<string> {
  const nav = navigator as Navigator & { deviceMemory?: number; userAgentData?: { platform?: string; brands?: { brand: string; version: string }[] } };
  const sw = await serviceWorkerState();
  const report = {
    reportType: 'NFS ProStreet browser diagnostics',
    schemaVersion: 1,
    createdAt: new Date().toISOString(),
    page: { origin: location.origin, path: location.pathname, secureContext: isSecureContext, crossOriginIsolated },
    browser: {
      userAgent: navigator.userAgent,
      platform: nav.userAgentData?.platform || navigator.platform || '',
      brands: nav.userAgentData?.brands || [],
      language: navigator.language,
      languages: [...navigator.languages],
      online: navigator.onLine,
      deviceMemoryGiB: nav.deviceMemory ?? null,
      hardwareConcurrency: navigator.hardwareConcurrency,
      maxTouchPoints: navigator.maxTouchPoints,
    },
    display: {
      width: screen.width, height: screen.height,
      availableWidth: screen.availWidth, availableHeight: screen.availHeight,
      pixelRatio: devicePixelRatio,
      viewportWidth: document.documentElement.clientWidth,
      viewportHeight: document.documentElement.clientHeight,
      visibility: document.visibilityState,
    },
    capabilities: {
      webGpu: !!(navigator as Navigator & { gpu?: unknown }).gpu,
      webAssembly: typeof WebAssembly !== 'undefined',
      sharedArrayBuffer: typeof SharedArrayBuffer !== 'undefined',
      atomicsWaitAsync: typeof Atomics.waitAsync === 'function',
      serviceWorker: 'serviceWorker' in navigator,
      storageEstimate: await storageState(),
    },
    serviceWorker: sw,
    checks,
    capturedErrors: [...recentErrors],
    log: scrubbedLog,
  };
  return JSON.stringify(report, null, 2);
}
