# Technical Decision Doc — Skill Tree & Sub-Wave Clusters (v2)

- **Branch / Base:** `develop` @ `d405fe4`
- **Specs:** `/workspace/vltk-design/spec-skilltree-waves.md` (System) & `/workspace/vltk-design/spec-ui-skilltree-waves.md` (UI)
- **Locked decisions (Phong):**
  1. No skill-point respec (permanent investment & Lv4 branch choice).
  2. Branch-local tier unlock thresholds: **3 / 6 / 10** points invested in that branch.
  3. Sub-wave counts: `standard` **4** (`15/20/25/40%`), `swarm` **5** (`12/16/20/24/28%`), `elite` **3** (`25/35/40%`), `boss` **1** (unchanged).
  4. Skill points spent **only between stages** (primary entry on `PathMap`, secondary `[Kỹ năng +n]` button on `Shop`/`Forge`). Static `+n` badge only in combat HUD.
  5. 2-tap confirm with non-refundable warning on every point & Lv4 variant lock; slot swaps only between stages; `Còn n` only when `<= 5` enemies remain; event points accumulate.

---

## 1. Data Model

### 1.1 Sub-Wave Clusters (`src/contracts/waves.ts`, `src/sim/spawner.ts`, `src/contracts/snapshot.ts`)
- `SubWaveSlice`:
  - `startIndex: number`, `count: number`, `hpTierMult: number`, `burstCount: number` (`Math.ceil(count * 0.35)`), `safetySeconds: number`, `maxAffixes: number`.
- `SpawnPlan`:
  - Retains flat `kinds: Uint16Array` and `hp: Float64Array` (zero-GC hot path).
  - Normalized HP: each slice scales raw weights by `hpTierMult`, then all `hp[i]` are normalized so `sum(hp) === spec.totalHp`.
  - Adds `subWaves: readonly SubWaveSlice[]`, `activeWaveIndex: number`, `activeWaveElapsed: number`, `activeWaveKilled: number`, `nextWaveDelay: number`, `subWaveSpawned: number`, `enemySubWave: Uint8Array` (mapping enemy pool slot -> sub-wave index for exact `activeWaveKilled` tracking).
- `WorldSnapshot`:
  - Adds `subWaveIndex: number` (0-based), `subWaveCount: number` (1 for boss, 3/4/5 for elite/standard/swarm), `enemiesRemaining: number` (unspawned + alive).
- `SimEventQueue`:
  - Adds `subWaveStarted` event (`subWaveIndex`, `subWaveCount`, `spawnAngleRadians`) so HUD `WaveCue` can show banner, SFX, and edge arrow without reading sim internals.

### 1.2 12 Skills per Sect & Skill Tree (`src/contracts/skills.ts`, `src/data/skills/skillTree.ts`)
- Expand `HUYEN_LOI_ACTIVE_SKILLS` (+3: `loiTruongTran`, `thienLoiVong`, `nguLoiOanhDinh`) and `HUYEN_LOI_BUFF_SKILLS` (+1: `banThachLoiGiap`).
- Expand `LIET_HOA_ACTIVE_SKILLS` (+3: `hoaLienTram`, `chuTuocAn`, `cuuDuongLienHoa`) and `LIET_HOA_BUFF_SKILLS` (+1: `duongViemHoTam`).
- `SkillBranchId = "docTon" | "thienQuan" | "hoPhap"`.
- `SkillTier = 1 | 2 | 3 | 4`, with `SKILL_TIER_UNLOCK_POINTS = { 1: 0, 2: 3, 3: 6, 4: 10 }`.
- `SkillTreeNodeSpec`: `{ skillId, branch, tier, kind: "active" | "buff" }`.
- **Canonical tree layout (System Spec §2.3, Anti-Misbuild C-T1 = Active):**
  - Huyền Lôi:
    - `docTon`: T1 `lienLoi`, T2 `loiTruongTran`, T3 `thienTeTanLoi`, T4 `danLoiQuyNguyen` (buff)
    - `thienQuan`: T1 `loiTrong`, T2 `tranPhu`, T3 `thienLoiVong`, T4 `lietDiaChan`
    - `hoPhap`: T1 `loiKiemTran` (active), T2 `hoTheLoiCuong` (buff), T3 `banThachLoiGiap` (buff), T4 `nguLoiOanhDinh`
  - Liệt Hỏa:
    - `docTon`: T1 `hoaTienLienChau`, T2 `viemBocTram`, T3 `chuTuocAn`, T4 `nhienHuyetCong` (buff)
    - `thienQuan`: T1 `phiDaoHoiToan`, T2 `hoaLienTram`, T3 `hoaVuManThien`, T4 `phuongHoangNietBan`
    - `hoPhap`: T1 `xichViemXung` (active), T2 `phanThanQuyet` (buff), T3 `duongViemHoTam` (buff), T4 `cuuDuongLienHoa`

### 1.3 HeroState, Banking & Reserve Slots (`src/contracts/hero.ts`)
- Keep `activeSkills: readonly LearnedActiveSkill[]` (max 4, combat-equipped) and `buffSkills: readonly LearnedBuffSkill[]` (max 2, combat-equipped) so combat sim, ActionBar, and existing snapshots stay minimally coupled.
- Add to `HeroState`:
  - `readonly unspentSkillPoints: number` (starts at `0`; incremented on combat level-up, end-of-wave XP floor level-up, and event level-ups; frozen at `victory` / `gameOver`).
  - `readonly reserveActiveSkills?: readonly LearnedActiveSkill[]` (learned actives not currently in the 4 combat slots).
  - `readonly reserveBuffSkills?: readonly LearnedBuffSkill[]` (learned buffs not currently in the 2 combat slots).
- **Anti-Misbuild Starter Floor (`src/rules/skillFloor.ts` or `src/sim/skills/activeSkill.ts`):**
  - Starter skill (`lienLoi` / `hoaTienLienChau`) receives `1 + Math.min(0.3, Math.max(0, hero.level - 1) * 0.03)` base damage multiplier when starter `level < 4` AND hero has no active skill with `variantId !== null`.
- **Manual Draw Filtering (`src/rules/rewards.ts` / `src/sim/run/journeyCommands.ts`):**
  - `manualDraw` filters candidate manuals to those whose skill tags intersect the tags of the hero's **6 equipped skills** (`activeSkills` + `buffSkills`).

---

## 2. Module Layout (<= 500 lines/file, Layer Rules Enforced)

| Layer | Files | Responsibility |
| --- | --- | --- |
| `src/contracts/` | `skills.ts`, `hero.ts`, `waves.ts`, `snapshot.ts`, `simEvents.ts`, `run.ts` | New skill IDs, tree types, `unspentSkillPoints`, reserve arrays, `SubWaveSlice`, snapshot fields, `subWaveStarted` event |
| `src/data/skills/` | `huyenLoi.ts`, `huyenLoiExtra.ts`, `lietHoa.ts`, `lietHoaExtra.ts`, `skillTree.ts` | 12 skills/sect specs, Lv4 variants, tree layout (split to stay <500 lines/file) |
| `src/rules/` | `waveBudget.ts`, `skillTree.ts`, `rewards.ts` | Sub-wave pacing/safety thresholds, pure tree unlock/invest/swap/floor/guidance rules, equipped-tag manual filtering |
| `src/sim/` | `spawner.ts`, `systems/spawnSystem.ts`, `skills/delivery/*`, `skills/activeSkill.ts`, `skills/buffSkill.ts`, `run/levelUp.ts`, `run/commands.ts`, `run/intermission.ts`, `run/journeyCommands.ts` | Sub-wave scheduler, 8 new skill mechanics, point banking without combat pause, intermission invest/swap commands |
| `src/save/` | `schema/runState.ts`, `codecs.ts` | Validate & migrate `runInProgress` saves lacking `unspentSkillPoints` / reserve fields or saved in legacy `levelUp` phase |
| `src/render/` | `vfx/skillVfxCatalog.ts` | Procedural VFX specs for the 8 new skills (current procedural level only) |
| `src/view-models/` | `hud/hudVm.ts`, `journey/skillTreeVm.ts`, `shared/skillText.ts` | HUD `Đợt x/y` + static `+n` badge + `Còn n <= 5`, Skill Tree VM (5 states, comparisons, guidance, focus), new skill labels |
| `src/ui/` | `hud/TopBar.tsx`, `hud/WaveCue.tsx`, `hud/hud.css`, `screens/SkillTreeScreen.tsx`, `screens/skillTree.css`, `screens/PathMap.tsx`, `screens/Shop.tsx`, `screens/Forge.tsx`, `screens/AppRoot.tsx` | Wave HUD & cue, Skill Tree modal (360×640 / 640×360 / desktop, 2-tap confirm, 6-slot bar, gamepad/focus), intermission entry buttons |

---

## 3. Save Migration (`runInProgress`)

In `src/save/codecs.ts` (`runInProgress` codec `repair`):
1. If `hero.unspentSkillPoints` is missing or invalid: default to `pendingLevelUps` (if valid non-negative integer) else `0`.
2. If `hero.reserveActiveSkills` or `hero.reserveBuffSkills` is missing: default to `[]`.
3. If `phase === "levelUp"` (legacy mid-combat or post-event save): convert `Math.max(pendingLevelUps, levelUpOffer !== null ? 1 : 0)` into `hero.unspentSkillPoints`, set `phase = levelUpOffer?.resumePhase ?? "pathMap"`, `levelUpOffer = null`, `pendingLevelUps = 0`.
4. Existing `codex`, `history`, `meta`, `settings` remain backward-compatible because new skill IDs are additive.

---

## 4. Ticket Split & Worktree Plan

Each ticket runs in `/workspace/vltk-survive-v2-wt/<TICKET>` on branch `ticket/<TICKET>`, verified with `npm run verify` + Opus medium read-only review + Sonnet fixes, then merged into `develop`.

1. **T35 — Sub-Wave Spawner & Wave HUD (`UI-WV1`)**
   - `spawner.ts`, `spawnSystem.ts`, `waveBudget.ts`, `snapshot.ts`, `simEvents.ts`, `TopBar.tsx`, `WaveCue.tsx`, `hudVm.ts`, `hud.css`, unit tests.
2. **T36 — 8 New Skills (4/Sect), Mechanics & Procedural VFX**
   - `contracts/skills.ts`, `data/skills/*`, `sim/skills/*`, `render/vfx/skillVfxCatalog.ts`, `view-models/shared/skillText.ts`, Codex/schema tests.
3. **T37 — Skill Tree Rules, Point Banking, Slot Swaps, Anti-Misbuild & Save Migration**
   - `data/skills/skillTree.ts`, `rules/skillTree.ts`, `sim/run/levelUp.ts`, `sim/run/*`, `rules/rewards.ts`, `save/codecs.ts`, `save/schema/runState.ts`, unit tests.
4. **T38 — Skill Tree UI (`UI-ST1` & `UI-ST2`), Intermission Entry & Static HUD Badge**
   - `view-models/journey/skillTreeVm.ts`, `ui/screens/SkillTreeScreen.tsx`, `skillTree.css`, `PathMap.tsx`, `Shop.tsx`, `Forge.tsx`, `TopBar.tsx`, `AppRoot.tsx`, unit tests.
5. **T39 — Balance Sim (5 Bot Archetypes × 2 Sects incl. Misbuild), Audit Gates, Tuning, CHANGELOG & GDD**
   - `tests/balance/*` (intermission skill-tree spending, 5 archetypes, new gates), tuning if required, `CHANGELOG.md`, `docs/GDD-source-of-truth.md`.

---

## 5. Test & Verification Plan

- **Unit tests (`npm run test`):**
  - Sub-wave HP sum exact match, morphology slice counts (4/5/3/1), clear ≥70% + 1s delay, safety fallback, elite sub-wave 1 affix cap, `Còn n <= 5`.
  - All 8 new skills damage/delivery/Lv4 variants/elemental interactions + procedural VFX catalog completeness.
  - Tree unlock thresholds (3/6/10 per branch), no respec, combat/event banking, slot swap preserving level/variant, starter floor activation & deactivation, equipped-tag manual filtering, legacy `runInProgress` save migration.
  - Skill Tree VM states, 2-tap confirm, soft guidance at Lv8/Lv12, keyboard/gamepad focus mapping.
- **Balance & Audit (`npm run test:audit`):**
  - 5 archetypes × 2 sects × 10 seeds × 30 stages:
    - 4 standard archetypes: 30/30 stages in `60–180s`, `p25` 0 deaths, sect gap `<= 15%`, no archetype `> 12%` faster than #2.
    - `misbuild` (split + tank): `p25` 0 deaths, all stages `<= 180s`, `12–22%` slower than `balanced-meta`.
- **Full gate (`npm run verify`):** typecheck, lint (0 warnings, max 500 lines, no comments), depcruise, vitest, audit, vite build, bundle size (<512 KB gzip).
