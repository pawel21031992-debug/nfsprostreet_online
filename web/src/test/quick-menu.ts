// In-game Quick Settings overlay toggled with F9 (fullscreen, resolution, scaling, audio, perf HUD).
export interface QuickMenuOpts {
  canvas: HTMLCanvasElement;
  currentW: number;
  currentH: number;
  explicitRes: boolean;
  initialPerf: boolean;
  getAudioCtx: () => AudioContext | null;
  onTogglePerf: (show: boolean) => void;
  onOpenChange: (open: boolean) => void;
}

export interface QuickMenuHandle {
  isOpen: () => boolean;
  toggle: () => void;
  close: () => void;
}

const SETTINGS_KEY = 'ps_settings';

function readStoredSettings(): Record<string, string> {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    return raw ? (JSON.parse(raw) as Record<string, string>) : {};
  } catch {
    return {};
  }
}

function writeStoredSettings(patch: Record<string, string>) {
  try {
    const cur = readStoredSettings();
    localStorage.setItem(SETTINGS_KEY, JSON.stringify({ ...cur, ...patch }));
  } catch {}
}

export function createQuickMenu(opts: QuickMenuOpts): QuickMenuHandle {
  let open = false;
  let perfOn = opts.initialPerf;
  let muted = false;

  const backdrop = document.createElement('div');
  backdrop.id = 'ps-quick-menu';
  backdrop.style.cssText =
    'position:fixed;inset:0;z-index:60;display:none;align-items:center;justify-content:center;padding:20px;' +
    'background:rgba(5,8,13,0.72);backdrop-filter:blur(8px);color:#eef2f7;font:14px/1.45 system-ui,-apple-system,sans-serif';

  const panel = document.createElement('div');
  panel.style.cssText =
    'width:min(440px,100%);padding:22px 24px;border-radius:14px;background:rgba(15,20,29,0.96);' +
    'border:1px solid rgba(255,255,255,0.16);box-shadow:0 24px 64px rgba(0,0,0,0.65)';
  panel.onclick = (e) => e.stopPropagation();

  const header = document.createElement('div');
  header.style.cssText = 'display:flex;align-items:center;justify-content:space-between;margin-bottom:16px';
  const title = document.createElement('h2');
  title.textContent = 'Quick Settings';
  title.style.cssText = 'margin:0;font:700 18px/1.2 system-ui,-apple-system,sans-serif;color:#fff;letter-spacing:0.02em';
  const badge = document.createElement('span');
  badge.textContent = 'F9';
  badge.style.cssText =
    'padding:3px 8px;border-radius:6px;background:rgba(255,90,31,0.18);border:1px solid rgba(255,90,31,0.45);' +
    'color:#ff8a5b;font:600 11px/1 ui-monospace,Menlo,Consolas,monospace';
  header.append(title, badge);

  const rows = document.createElement('div');
  rows.style.cssText = 'display:flex;flex-direction:column;gap:12px';

  const makeRow = (label: string, control: HTMLElement) => {
    const row = document.createElement('div');
    row.style.cssText =
      'display:flex;align-items:center;justify-content:space-between;gap:12px;padding:10px 12px;' +
      'border-radius:10px;background:rgba(255,255,255,0.04);border:1px solid rgba(255,255,255,0.08)';
    const lbl = document.createElement('span');
    lbl.textContent = label;
    lbl.style.cssText = 'font-weight:600;color:#d6e0ec';
    row.append(lbl, control);
    return row;
  };

  const btnStyle =
    'padding:7px 12px;border-radius:8px;border:1px solid rgba(255,255,255,0.2);background:rgba(255,255,255,0.1);' +
    'color:#fff;font:600 13px/1.2 system-ui,-apple-system,sans-serif;cursor:pointer';
  const selectStyle =
    'padding:7px 10px;border-radius:8px;border:1px solid rgba(255,255,255,0.2);background:#141a24;' +
    'color:#fff;font:600 13px/1.2 system-ui,-apple-system,sans-serif;cursor:pointer';

  // 1. Fullscreen toggle
  const fsBtn = document.createElement('button');
  fsBtn.type = 'button';
  fsBtn.style.cssText = btnStyle;
  const syncFs = () => {
    fsBtn.textContent = document.fullscreenElement ? 'Exit Fullscreen' : 'Enter Fullscreen';
  };
  fsBtn.onclick = () => {
    if (document.fullscreenElement) void document.exitFullscreen?.().catch(() => {});
    else void document.documentElement.requestFullscreen?.().catch(() => {});
  };
  document.addEventListener('fullscreenchange', syncFs);
  syncFs();

  // 2. Resolution selector + apply button
  const resWrap = document.createElement('div');
  resWrap.style.cssText = 'display:flex;align-items:center;gap:8px';
  const resSel = document.createElement('select');
  resSel.style.cssText = selectStyle;
  const resOptions: [string, string][] = [
    ['auto', 'Auto (Display)'],
    ['1280x720', '1280 × 720 (720p)'],
    ['1600x900', '1600 × 900 (900p)'],
    ['1920x1080', '1920 × 1080 (1080p)'],
    ['2560x1440', '2560 × 1440 (1440p)'],
  ];
  for (const [val, text] of resOptions) {
    const o = document.createElement('option');
    o.value = val;
    o.textContent = text;
    resSel.append(o);
  }
  const initialRes = opts.explicitRes ? `${opts.currentW}x${opts.currentH}` : 'auto';
  resSel.value = resOptions.some(([v]) => v === initialRes) ? initialRes : 'auto';

  const applyResBtn = document.createElement('button');
  applyResBtn.type = 'button';
  applyResBtn.textContent = 'Apply';
  applyResBtn.style.cssText =
    'padding:7px 12px;border-radius:8px;border:none;background:#ff5a1f;color:#fff;' +
    'font:600 13px/1.2 system-ui,-apple-system,sans-serif;cursor:pointer;display:none';
  resSel.onchange = () => {
    applyResBtn.style.display = resSel.value === initialRes ? 'none' : 'inline-block';
  };
  applyResBtn.onclick = () => {
    writeStoredSettings({ resolution: resSel.value });
    const u = new URL(window.location.href);
    u.searchParams.delete('w');
    u.searchParams.delete('h');
    if (resSel.value !== 'auto') {
      const [w, h] = resSel.value.split('x');
      if (w && h) {
        u.searchParams.set('w', w);
        u.searchParams.set('h', h);
      }
    }
    window.location.href = u.toString();
  };
  resWrap.append(resSel, applyResBtn);

  // 3. Display scaling (object-fit)
  const scaleSel = document.createElement('select');
  scaleSel.style.cssText = selectStyle;
  for (const [val, text] of [
    ['contain', 'Fit (Keep Aspect)'],
    ['fill', 'Stretch (Fill Screen)'],
  ]) {
    const o = document.createElement('option');
    o.value = val;
    o.textContent = text;
    scaleSel.append(o);
  }
  const savedScale = readStoredSettings().scaling;
  if (savedScale === 'fill' || savedScale === 'contain') {
    scaleSel.value = savedScale;
    opts.canvas.style.objectFit = savedScale;
  } else {
    scaleSel.value = 'contain';
  }
  scaleSel.onchange = () => {
    opts.canvas.style.objectFit = scaleSel.value;
    writeStoredSettings({ scaling: scaleSel.value });
  };

  // 4. Audio mute toggle
  const audioBtn = document.createElement('button');
  audioBtn.type = 'button';
  audioBtn.style.cssText = btnStyle;
  const syncAudio = () => {
    const ctx = opts.getAudioCtx();
    if (!ctx) {
      audioBtn.textContent = 'Unavailable';
      audioBtn.disabled = true;
      audioBtn.style.opacity = '0.5';
      return;
    }
    audioBtn.disabled = false;
    audioBtn.style.opacity = '1';
    muted = ctx.state === 'suspended';
    audioBtn.textContent = muted ? 'Muted' : 'On';
  };
  audioBtn.onclick = () => {
    const ctx = opts.getAudioCtx();
    if (!ctx) return;
    if (ctx.state === 'running') {
      void ctx.suspend().then(() => {
        writeStoredSettings({ audio: 'mute' });
        syncAudio();
      });
    } else {
      void ctx.resume().then(() => {
        writeStoredSettings({ audio: 'on' });
        syncAudio();
      });
    }
  };

  // 5. Perf HUD toggle
  const perfBtn = document.createElement('button');
  perfBtn.type = 'button';
  perfBtn.style.cssText = btnStyle;
  const syncPerf = () => {
    perfBtn.textContent = perfOn ? 'On' : 'Off';
  };
  perfBtn.onclick = () => {
    perfOn = !perfOn;
    opts.onTogglePerf(perfOn);
    syncPerf();
  };
  syncPerf();

  // 6. Controller status & controls hint
  const padInfo = document.createElement('div');
  padInfo.style.cssText =
    'padding:10px 12px;border-radius:10px;background:rgba(255,255,255,0.04);border:1px solid rgba(255,255,255,0.08);' +
    'font-size:12px;color:#b8c4d4;line-height:1.5';
  const syncPadInfo = () => {
    const pads = navigator.getGamepads?.();
    const gp = pads ? Array.from(pads).find((g) => g && g.connected) : null;
    padInfo.innerHTML = gp
      ? `<strong style="color:#9f9">Controller Connected:</strong> ${gp.id.slice(0, 42)}<br>` +
        `RT/LT Gas &amp; Brake · Stick/D-Pad Steer · B Handbrake · X Nitrous · Y Camera · RB/LB Shift · Back Reset · Start Pause`
      : `<strong style="color:#d6e0ec">Controller:</strong> None detected (press any button on Xbox/PS controller to activate)`;
  };
  syncPadInfo();

  rows.append(
    makeRow('Fullscreen', fsBtn),
    makeRow(`Resolution (${opts.currentW}×${opts.currentH})`, resWrap),
    makeRow('Display Scaling', scaleSel),
    makeRow('Audio', audioBtn),
    makeRow('FPS / Perf HUD', perfBtn),
    padInfo,
  );

  const footer = document.createElement('div');
  footer.style.cssText = 'margin-top:18px;display:flex;align-items:center;justify-content:space-between;gap:10px';
  const launcherLink = document.createElement('a');
  launcherLink.href = '/welcome.html';
  launcherLink.textContent = 'Back to Launcher';
  launcherLink.style.cssText =
    'padding:8px 14px;border-radius:8px;background:rgba(255,255,255,0.08);border:1px solid rgba(255,255,255,0.16);' +
    'color:#d6e0ec;text-decoration:none;font:600 13px/1.2 system-ui,-apple-system,sans-serif';
  const resumeBtn = document.createElement('button');
  resumeBtn.type = 'button';
  resumeBtn.textContent = 'Resume Game';
  resumeBtn.style.cssText =
    'padding:8px 16px;border-radius:8px;border:none;background:#ff5a1f;color:#fff;' +
    'font:600 13px/1.2 system-ui,-apple-system,sans-serif;cursor:pointer';
  footer.append(launcherLink, resumeBtn);

  panel.append(header, rows, footer);
  backdrop.append(panel);
  document.body.append(backdrop);

  const setOpen = (next: boolean) => {
    if (open === next) return;
    open = next;
    backdrop.style.display = open ? 'flex' : 'none';
    if (open) {
      syncFs();
      syncAudio();
      syncPerf();
      syncPadInfo();
    } else {
      opts.canvas.focus?.();
    }
    opts.onOpenChange(open);
  };

  resumeBtn.onclick = () => setOpen(false);
  backdrop.onclick = () => setOpen(false);

  window.addEventListener(
    'keydown',
    (e: KeyboardEvent) => {
      if (e.code === 'F9') {
        e.preventDefault();
        e.stopPropagation();
        e.stopImmediatePropagation();
        setOpen(!open);
      } else if (open && e.code === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        setOpen(false);
      }
    },
    true,
  );

  return {
    isOpen: () => open,
    toggle: () => setOpen(!open),
    close: () => setOpen(false),
  };
}
