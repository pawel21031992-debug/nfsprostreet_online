## Summary

<!-- Describe the blocker, bug, or feature this PR addresses and what changed. -->

## Type of Change

- [ ] Bug fix
- [ ] New feature
- [ ] Performance optimization
- [ ] Runtime / Lifter (`lifter/runtime/`, `lifter/tools/`)
- [ ] Web / WebGPU (`web/`)
- [ ] Docs / CI / Tooling

## Related Issues

<!-- e.g. Fixes #72 -->

## Verification

<!-- Paste the exact commands run and observed results. -->

- [ ] `cd web && npm run check && npm run test:fast && node build.mjs`
- [ ] `STRICT=1` runtime / WASM build (`scripts/build_wasm.sh` or `scripts/build_runtime.sh`) — 0 warnings
- [ ] Tested locally in browser (`/play?perf=1` or `browser-prostreet.mjs`)

## Checklist

- [ ] **No copyrighted assets** committed (no `game/`, `artifacts/`, `out/`, `savedata/`, or Microsoft DLLs)
- [ ] Changes are minimal and targeted
- [ ] Any remaining risks or follow-up items are noted below

## Remaining Risks / Notes

<!-- Optional -->
