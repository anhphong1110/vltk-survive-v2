# Release checklist — v2.0.0-rc.1

`docs/GDD-source-of-truth.md` (v1.2) wins over this document.

## 1. System gates (automated — T31 and T32)

### 1.1 Balance, economy and power creep (T31, `npm run test:audit`)

The audit must end with `AUDIT PASS`.

- [ ] Permanent power creep: 0 starting-state differences from `CodexSave` + `MetaSave`; 5/5 relics are sidegrades.
- [ ] 30-stage wave/combat gold (budget and bot maximum) `<= 11,895g`.
- [ ] Route + event bonus gold tracked separately: bot maximum and worst case `<= 650g` (both blocking).
- [ ] p50 usable gold is `9,605g`; median p50 net spend `>= 90%` of it.
- [ ] Pooled p50 sink shares: gear 30–40%, enhance 25–35%, gem 12–20%, potion 10–18%, reforge 5–12%, event `<= 8%`; worst-case event gold `<= 8%` of usable gold.
- [ ] Unconstrained p50 shopper (`sinkPlan: null`, `swapsElements: true`, 10 seeds × 2 schools, pooled): potions `<= 20%` and reforge `>= 5%` of spend.
- [ ] DPS p90/p25 `<= 1.70` on the worst stage and seed.
- [ ] Every stage clears in 60–180 s (p25, p50, p90); slowest p25 stage `<= 165 s`.
- [ ] Normal-stage p50 median clear time is 71–136 s.
- [ ] p50 whole-run combat is 2,640–3,240 s per school (52–66 min run with 8–12 min between stages).
- [ ] School gap (p50 whole-run median) `<= 10%`.
- [ ] 0 deaths or failed stages for p25, p50 and p90.

### 1.2 Release QA (T32, `tests/unit/qa*.test.ts`)

- [ ] **Seed determinism** across the 6 RNG streams: same seed and commands repeat the run; reloading before every command rerolls nothing.
- [ ] **No softlocks** across forks, events and rests: level-ups keep `resumePhase`, and no shop or next wave is reachable while a rest is pending (`!pendingRest`).
- [ ] **Save and Codex integrity** across the 5 keys (`vltk2.meta`, `vltk2.settings`, `vltk2.codex`, `vltk2.history`, `vltk2.runInProgress`): round trip, legacy migration, corrupt data and full quota.
- [ ] **Slow motion:** `slowMoRatio <= 1.05` at 60 Hz and 30 Hz, with and without hitches; `maxFrameDt = 67 ms`.
- [ ] **Input DPS parity** between mouse, gamepad and touch within 5%.
- [ ] **Smoke:** 5 back-to-back headless runs across both schools with no errors or render-scene growth.

### 1.3 Build and CI

- [ ] `npm run verify` passes with no errors or warnings.
- [ ] Initial JS + CSS `< 500 KB` gzip (`npm run check:bundle`).
- [ ] Draw calls `<= 100`.
- [ ] Every `src/` and `tests/` file is `<= 500` lines (AGENTS.md, ESLint `max-lines`).
- [ ] CI is green on the release pull request.

## 2. UI QA checklist (8 groups)

- [ ] **1. Layout `360×640` portrait and `640×360` landscape:** no horizontal overflow (`scrollWidth <= clientWidth`), Vietnamese diacritics intact, all 3 HUD breakpoints (width `< 320`, width `< 400`, height `< 360` and width `< 400`).
- [ ] **2. Full run on gamepad:** initial focus, D-pad / left stick, A/B/X/Y, LB/RB and Start work on all 7 screen groups (Title; Sect; LevelUp; Shop/Forge/Inventory; PathMap/Event/Rest; Results/Codex/History; Settings/Credits). Hot-switching gamepad ↔ keyboard ↔ touch never loses focus.
- [ ] **3. Full run on mobile touch:** touch targets `>= 44px` (CTA 48px), spacing `>= 8px`, fixed joystick 112/88, `env(safe-area-inset-*)` clear of notch and home bar, no hover-only information, no accidental zoom or scroll.
- [ ] **4. Reduced motion (`reducedMotion`):** screen shake off, VFX reduced to 1 static layer `<= 250 ms`, Legendary border flash becomes a static 1 s highlight, no jittering modals or spinners.
- [ ] **5. Contrast and combat readability:** rarity stays distinct from the Five Elements (Earth vs Legendary, Metal vs Rare, Water vs Uncommon); Fire (`#481D21` / `#FFE4A3`) stays distinct from HP and enemy bullets (`#FF1F5A`); focus ring `#FFF6DA` + `#101820` is visible on all 4 zone themes.
- [ ] **6. Audio and credits:** mute toggle (M key) and 3 sliders persist in `vltk2.settings`; `CreditsScreen` matches `assets-provenance/ASSETS-LICENSES.md`. Audio is procedural WebAudio today; any added audio must be CC0, public domain or self-made. No Suno or ElevenLabs.
- [ ] **7. Lazy loading and network resilience:** split chunks, initial load `< 500 KB` gzip, skeleton/spinner without a white flash, ErrorBoundary offers `Thử tải lại` when offline.
- [ ] **8. Sign-off screenshots:** the 6 groups below are captured and reviewed. Manual: Phong takes them on his own device; agents never take screenshots (AGENTS.md).
  1. Title + combat HUD at `360×640` and `640×360`
  2. Level-Up with 3 cards + Lv4 variant
  3. Inventory + 5-slot Gear Ring + 2-column comparison tooltip
  4. Shop (2 tabs) and Forge (3 tabs + Reforge)
  5. Path Map + Event modal (offer and result) + Rest modal
  6. Results (4-tier gear groups + DPS bars) + Codex + History + Credits

## 3. Real-device sign-off (Phong)

- [ ] Physical gamepad: full run, hot-switch, and disconnect triggers auto-pause.
- [ ] Phone FPS at M22 and M29 (`swarm` + VFX) on iOS Safari and Android Chrome: p95 FPS `>= 30`, draw calls `<= 100`.
- [ ] `slowMoRatio <= 1.05` at M22 and M29 on the same devices.
- [ ] Input latency: `<= 50 ms` on desktop, `<= 80 ms` on mobile.
- [ ] 360px screen layout: Shop, Forge, PathMap, Event, Rest, Level-Up, Results.
- [ ] Audio volume balance and music crossfade, especially on Firefox.
- [ ] The 6 sign-off screenshot groups from section 2 are captured and reviewed.
- [ ] Before the first deploy: set the GitHub Pages source to **GitHub Actions** and allow `main` in the `github-pages` environment branch policy.
- [ ] Release approval: merge `develop` → `main` manually, which triggers the GitHub Pages deploy (`.github/workflows/deploy.yml`).

| Sign-off | Value |
| --- | --- |
| Devices / browsers | |
| Commit | |
| Date | |
| Approved by | |
