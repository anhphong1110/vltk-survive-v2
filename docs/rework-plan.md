# VLTK-Survive v2 — Kế Hoạch Triển Khai Chi Tiết (Rework Implementation Plan)

- **Tài liệu nguồn:** `docs/GDD-source-of-truth.md` (v1.3 — T14b; v1.2 đã qua rà soát `claude-opus-5.6`)
- **Ngày cập nhật:** 26/12/2026 (UTC+7)
- **Phạm vi:** M0–M6, bootstrap repo `anhphong1110/vltk-survive-v2`, **33 tickets** (`T01`–`T32` + `T09b`) với đồ thị phụ thuộc (DAG) sạch không xung đột nhóm song song, đợt đốt credit an toàn trước **01/01/2027 07:00 VN**, và Review Gate 3 lớp.

---

## 1. Lộ Trình M0–M6 & Dự Toán Chi Phí (Đã bao gồm dự phòng 1.3×)

| Mốc | Mục tiêu chính | Tiêu chí hoàn thành (Exit Criteria) | Copilot Credits `[Đề xuất]` | Cursor `[Đề xuất]` |
| --- | --- | --- | --- | --- |
| **M0** | Chốt SoT v1.2 & Rework Plan | Đã qua 2 lượt Opus review (87.04 + 92.19 cr); Phong duyệt khởi chạy M1 | ~180 cr ($1.80) *(đã dùng)* | $0 |
| **M1** | Bootstrap, Contracts, Core Sim/Rules/Save, Balance Bot, Three.js 3D Target & Playable Shell | `typecheck/lint/build/test` pass; sim `< 4ms/step` @80 quái; smoke 3 màn (fixture) pass; Three.js `≤ 100` draw calls & `≥ 60/35 FPS` (đo máy thật) | **8.500 – 11.800 cr** ($85–$118) | $15 – $25 |
| **M2** | Vertical Slice 10 màn Huyền Lôi (6 chiêu + 2 buff + 12 biến thể, 6 quái V1–2, Trùm M5/M10, HUD/Title/LevelUp/Debug) | Chơi trọn 10 màn trên trình duyệt; bot (bơm đồ giả lập) xác nhận 10/10 màn trong **60–180s** | **6.000 – 8.500 cr** ($60–$85) | $20 – $30 |
| **M3** | Kinh tế 5 sink, Túi đồ + Tooltip 4 bậc, Shop 2 tab, Forge 3 tab, 10 đồ Truyền Thuyết + Bí Kíp/Set/Relic | `rarity` hiển thị xuyên suốt; UI chuẩn `360px`; bot 10 màn chạy bằng đồ thật pass **60–180s** | **6.000 – 8.500 cr** ($60–$85) | $20 – $30 |
| **M4** | Full 30 màn, 4 vùng, 6 Trùm, Phái 2 (Liệt Hỏa), 6 ngã rẽ Path Map, 9 Biến cố, 8 affix, Meta mở phái | Bot **30/30 màn trong 60–180s** cho **cả 2 phái** (lệch trung vị cả ván ≤ 15%, `DPS_p90/p25 ≤ 1.70`, thực chi p50 ≥ 90%) | **7.500 – 10.500 cr** ($75–$105) | $15 – $25 |
| **M5** | Tripo Pro 3D + Môi trường 4 vùng, Procedural Anim, VFX Ngũ Hành, Âm thanh CC0/tự tạo & Khóa Balance/FPS | Initial `< 500 KB gzip`, vùng `≤ 8 MB`; 100% asset có `assets-provenance/` & `ASSETS-LICENSES.md`; chạy lại bot 30 màn + đo p95 FPS máy thật đạt chuẩn | **3.500 – 5.200 cr** ($35–$52) | $10 – $20 |
| **M6** | Màn Kết quả, Codex, Mobile/Gamepad, Refactor Audit & Deploy | Zero crash qua 5 ván desktop + mobile; hoàn tất checklist phát hành | **1.500 – 2.500 cr** ($15–$25) | $5 – $10 |
| **TỔNG** | **M0 → M6 (33 tickets + Opus reviews + dự phòng 1.3×)** | **Phát hành vltk-survive v2.0 (Three.js 3D)** | **~33.180 – 47.180 cr ($332 – $472)** | **$85 – $140** |

---

## 2. Khởi Tạo Repo Mới (Repo Bootstrap)
- **Tên GitHub repo đề xuất:** `anhphong1110/vltk-survive-v2`.
- **Cấu trúc:** `AGENTS.md`, `.github/{copilot-instructions.md, workflows/{ci.yml, copilot-setup-steps.yml}}`, `assets-provenance/`, `docs/`, `src/{contracts, data, rules, sim, view-models, render, ui, audio, save, debug}/`, `tests/{unit, perf, balance}/`.
- **`AGENTS.md` & `.github/copilot-instructions.md`:** Trỏ `GDD-source-of-truth.md` v1.2; stack TS strict + Vite + Vitest + Preact + Three.js (KHÔNG Phaser, KHÔNG Suno/ElevenLabs mọi gói); ESLint `max-lines: 500`; `dependency-cruiser` cấm `contracts/data/rules/sim/view-models/save` import `three`/DOM (`save` nhận `StorageAdapter`); không cấp phát trong vòng lặp combat; `MAX_ACTIVE_ENEMIES = 80`; không bắt AI chụp screenshot test hình ảnh; dùng `git worktree` riêng cho từng nhánh song song.
- **CI & Chiến lược Balance Bot (`.github/workflows/ci.yml`):**
  - Cài đủ dependency cốt lõi ngay tại `T01` để tránh xung đột lockfile.
  - Mọi PR: `typecheck` → `eslint` → `dependency-cruiser` → `vitest run tests/unit tests/perf` (file perf đặt tên `sim.perf.test.ts` để `vitest run` tự chạy) → `vite build` (check gzip < 500 KB) → Balance Bot chế độ PR nhanh (**1 seed × màn đại diện** < 30s).
  - Nightly / Khóa mốc: Balance Bot `--full` (30 màn × 2 phái × 3 hồ sơ × 3–20 seed).

---

## 3. Backlog 33 Tickets (`T01`–`T32` + `T09b` — DAG Sạch, Không Xung Đột Nhóm Song Song)

**Quy ước model (áp dụng nghiêm ngặt):** Code/Test/Refactor = `claude-sonnet-5.6` (`medium` cho S, `high` cho M/L); Plan/Contracts/Review = `claude-opus-5.6` (`high`); Visual Spec/Prompts/Review = `gpt-6.3-astra` (`medium`/`high`).

| ID | Tên Ticket | Mốc | Phụ thuộc | File chính | AC cốt lõi | Size | Model (Effort) | Par |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| **T01** | Bootstrap repo, đủ packages, Vite/TS/Preact/Three, ESLint 500L, dependency-cruiser & CI | M1 | M0 | `package.json`, `AGENTS.md`, `.github/*` | `npm run verify` xanh; lockfile khóa sớm | S | `claude-sonnet-5.6` (`medium`) | Seq |
| **T02** | **Contracts-First:** Types, `GearInstance`, 6 RNG streams, `RunState`, `applyCommand`, Power Curve 1..30 (nội suy), Hero/EXP & GoldBudget | M1 | T01 | `src/contracts/*`, `tests/unit/contracts.test.ts` | Khóa 100% hợp đồng dữ liệu & công thức cho T03–T32 | M | `claude-opus-5.6` (`high`) | Seq |
| **T03** | Hệ Ngũ Hành 2 chiều + Vòng 5 ô (`open/closed/locked`, Phản Xung, Tam Tài/Viên Mãn) | M1 | T02 | `src/rules/elements.ts`, `src/rules/gearRing.ts` | Test phủ 100% ma trận 5×5 & Phản Xung | S | `claude-sonnet-5.6` (`medium`) | `P1A` |
| **T04** | Công thức chiến đấu: sát thương, giáp/phá giáp, chí mạng & AOE Target Falloff tất định | M1 | T02 | `src/rules/damage.ts`, `src/rules/falloff.ts` | Thứ tự `(distanceSq, id)` & chain/pierce; đúng ngưỡng `60/90 su` | S | `claude-sonnet-5.6` (`medium`) | `P1B` |
| **T05** | Kinh tế 30 màn (GoldBudget tuyến tính, 5 sink, trần Đan theo vùng, +8 cộng hưởng) & WaveHP | M1 | T02 | `src/rules/economy.ts`, `src/rules/waveBudget.ts` | Vàng 30 màn = 11.895g; Nhu cầu 118–135%; `WaveHP(w, morph)` chuẩn | M | `claude-sonnet-5.6` (`high`) | `P1C` |
| **T06** | Save System v1 (`StorageAdapter`, 5 khóa, migration, 6 RNG stream, chống hỏng/quota) | M1 | T02 | `src/save/*`, `tests/unit/save.test.ts` | Không import DOM; F5 không reroll; fallback an toàn | S | `claude-sonnet-5.6` (`medium`) | `P1D` |
| **T09** | **Three.js 3D Core:** Camera isometric, `InstancedMesh` quái/đạn, blob shadow, vertex-shader anim & bộ đo FPS/DrawCall | M1 | T02 | `src/render/engine.ts`, `src/render/instancedMobs.ts`, `src/render/shaders/*` | 80 quái + 100 đạn + VFX đạt `≤ 100` draw calls, `≥ 60/35 FPS` | L | `claude-sonnet-5.6` (`high`) | `P1E` |
| **T10** | Visual Style Guide, UI/HUD Spec & Bộ Prompt 2D/3D (2 phái, 12 quái, 6 Trùm, 4 vùng môi trường) | M1 | T02 | `docs/visual-style-guide.md`, `docs/asset-prompts.md` | Style nhất quán; đủ danh sách & prompt để mua Tripo Pro đúng lúc ở M5 | M | `gpt-6.3-astra` (`high`) | `P1F` |
| **T11** | Data Spec đầy đủ: 2 phái (16 chiêu / 24 biến thể), 12+ quái, 6 Trùm, 9 Biến cố, Bí Kíp, Đồ & Relic | M2 | T02 | `docs/content-spec.md`, `src/data/schema.ts` | Khóa toàn bộ thông số & tag nội dung v2.0 | M | `claude-opus-5.6` (`high`) | `P1G` |
| **T07** | Core Sim 2D XZ 60Hz: SpatialGrid scratch, Pool (`MAX_ACTIVE_ENEMIES=80`), Registry kỹ năng/quái & Fixture smoke 3 màn | M1 | T02, T03, T04 | `src/sim/world.ts`, `src/sim/spatialGrid.ts`, `src/sim/registries.ts`, `tests/perf/sim.perf.test.ts` | `< 4ms/step` @80 quái; zero-alloc; có fixture chạy được smoke 3 màn | L | `claude-sonnet-5.6` (`high`) | Seq |
| **T08** | Headless Balance Bot v1 (`p25/p50/p90`, bơm đồ giả lập cho M2, chế độ PR nhanh + `--full`) | M1 | T05, T07 | `tests/balance/*` | Smoke 3 màn pass < 5s; in bảng thời gian, `DPS_p90/p25` & tỉ lệ chi vàng | M | `claude-sonnet-5.6` (`high`) | `P2A` |
| **T09b** | **Playable Shell:** `main.ts`, vòng lặp sim↔render, điều khiển WASD/chuột/joystick/auto-aim, placeholder hero/boss/telegraph/VFX | M1 | T07, T09 | `src/main.ts`, `src/render/shell.ts`, `src/ui/input/controls.ts` | Chạy được ngay trên trình duyệt desktop & mobile với fixture T07 | M | `claude-sonnet-5.6` (`high`) | `P2B` |
| **T12** | Hệ Kỹ năng 3 pha + 8 chiêu Huyền Lôi Tông (12 biến thể cấp 4, đăng ký qua Registry T07) | M2 | T07, T11 | `src/sim/skills/*`, `src/data/skills/huyenLoi.ts` | Đủ 6 chiêu + 2 buff + 12 biến thể; `castChain` `Uint16Array` stamp | L | `claude-sonnet-5.6` (`high`) | `P3A` |
| **T13** | AI Quái Vùng 1–2 (6 chủng) + Telegraph + Trùm M5 & M10 (đăng ký qua Registry T07) | M2 | T07, T11 | `src/sim/enemies/*`, `src/data/enemies/zone12.ts`, `src/data/bosses/b12.ts` | Telegraph ≥ 0.75s M1–5; 2 Trùm đủ pha | L | `claude-sonnet-5.6` (`high`) | `P3B` |
| **T14** | Vòng lặp 10 màn, Adaptive Spawner (35% / 1.6×), Lên cấp, Hồi HP giữa ải & Sàn tiến trình | M2 | T05, T08, T09b, T12, T13 | `src/sim/run.ts`, `src/sim/spawner.ts`, `src/data/waves/w01_10.ts` | Chơi trọn 10 màn; bot xác nhận 10/10 màn **60–180s** | M | `claude-sonnet-5.6` (`high`) | Seq |
| **T15** | UI M2 (Preact + View Models): Title, Chọn Phái, HUD (10–15Hz), Level-Up, Pause, Settings, Game Over | M2 | T06, T09b, T10, T14 | `src/view-models/hudVm.ts`, `src/ui/screens/*`, `src/ui/hud/*` | Responsive `360px`; không timer trên HUD; keyboard/touch | L | `claude-sonnet-5.6` (`high`) | `P4A` |
| **T16** | Màn Debug / Sandbox cho con người QA (hitbox, telegraph, FPS/draw call, nhảy wave, bật 2 phái) | M2 | T09b, T14 | `src/debug/*` | Phím tắt bật/tắt; test nhanh mọi wave & xem chỉ số hiệu năng | S | `claude-sonnet-5.6` (`medium`) | `P4B` |
| **T17** | Trang bị 4 bậc, 2 Bộ trang bị, Bí Kíp, Bảo vật khởi đầu & 10 Hiệu ứng Truyền Thuyết | M3 | T03, T07, T11, T12 | `src/data/gear/*`, `src/sim/legendaryEffects.ts` | Đủ 10 hiệu ứng pass trên Huyền Lôi + tag fixtures | L | `claude-sonnet-5.6` (`high`) | Seq |
| **T18** | Rules Shop (Trang bị+Ngọc & Đan Dược trần theo vùng) + Rules Forge (Cường hóa +1..+8, Khảm, Đổi hành, Tái luyện) | M3 | T05, T17 | `src/rules/shop.ts`, `src/rules/forge.ts` | Đủ 5 bể tiêu vàng, cộng hưởng +8, Giữ cũ/Lấy mới | M | `claude-sonnet-5.6` (`high`) | Seq |
| **T19** | View Models + UI P0: Shared Item Tooltip (4 bậc màu+khung+icon) & Túi đồ / Vòng Ngũ Hành | M3 | T10, T15, T17, T18 | `src/view-models/inventoryVm.ts`, `src/ui/components/Tooltip.tsx`, `src/ui/screens/Inventory.tsx` | Hiện `rarity` ở mọi nơi; mobile nhấn giữ/vuốt đóng; chuẩn `360px` | M | `claude-sonnet-5.6` (`high`) | Seq |
| **T20** | View Models + UI P1: Màn Shop (2 tab) & Forge (3 tab) + Bot 10 màn bằng đồ thật | M3 | T08, T14, T18, T19 | `src/view-models/shopForgeVm.ts`, `src/ui/screens/Shop.tsx`, `src/ui/screens/Forge.tsx` | UI mượt `360px`; thay đồ giả lập bằng đồ thật → bot 10/10 màn pass | M | `claude-sonnet-5.6` (`high`) + `gpt-6.3-astra` (`medium`) review UI | Seq |
| **T21** | Phái 2: Liệt Hỏa Đường (8 chiêu / 12 biến thể) + Meta mở qua M5 + Test lại 10 Truyền Thuyết | M4 | T06, T11, T12, T15, T17 | `src/data/skills/lietHoa.ts`, `src/sim/skills/fireBehaviors.ts` | Đủ 8 chiêu + 12 biến thể; 10/10 Truyền Thuyết pass trên Liệt Hỏa | L | `claude-sonnet-5.6` (`high`) | `P7A` |
| **T22** | 8 Affix Tinh Anh (cooldown phẳng trên `Enemy`) | M4 | T07, T13 | `src/sim/affixes.ts`, `tests/unit/affixes.test.ts` | Đủ 8 affix; `Phân Tách` không trừ `WaveHP`; giữ `< 4ms/step` | M | `claude-sonnet-5.6` (`high`) | `P7B` |
| **T24** | Bản đồ đường đi (6 ngã rẽ khớp Trùm) + 9 Biến cố + Nghỉ dưỡng (Rules + VM + UI) | M4 | T11, T14, T15, T17, T18 | `src/rules/routes.ts`, `src/data/events.ts`, `src/ui/screens/PathMap.tsx`, `src/ui/components/EventModal.tsx` | Seed tất định; node phụ ở Intermission; khóa bấm ngoài modal | L | `claude-sonnet-5.6` (`high`) | `P7C` |
| **T23** | Nội dung M11–30: Quái Vùng 3–4 (6+ chủng) & 4 Trùm (M15 Song Đao, M20, M25, M30 đổi hành) | M4 | T11, T13, T14, T22 | `src/data/enemies/zone34.ts`, `src/data/bosses/b34.ts`, `src/data/waves/w11_30.ts` | Đủ 30 màn, 4 vùng, 6 Trùm có pha đánh & telegraph riêng | L | `claude-sonnet-5.6` (`high`) | Seq |
| **T25** | Cân bằng 30 màn × 2 phái (`p25/p50/p90`) & Kiểm toán dòng tiền | M4 | T08, T20, T21, T23, T24 | `src/data/balance/*`, `tests/balance/*` | **30/30 màn 60–180s** cả 2 phái; lệch trung vị cả ván ≤ 15%; thực chi p50 ≥ 90% | M | `claude-sonnet-5.6` (`high`) chỉnh + `claude-opus-5.6` (`high`) audit | Seq |
| **T26** | Spec & Code VFX Ngũ Hành theo dữ liệu + Giới hạn overdraw `≤ 3` lớp | M5 | T09, T10, T12, T13, T21, T23 | `docs/vfx-spec.md`, `src/render/vfx/*` | Đọc rõ trên 4 vùng; draw calls `≤ 100` | M | `gpt-6.3-astra` (`high`) spec + `claude-sonnet-5.6` (`high`) code | `P8A` |
| **T27** | Tích hợp Model 3D Tripo Pro (`.glb` Draco/Meshopt, 4 vùng môi trường, vertex-mask) & Procedural Anim | M5 | T09, T10, T21, T23 | `src/render/assets.ts`, `src/render/anim/*`, `assets-provenance/tripo/*` | Mua Tripo Pro ngay trước ticket này; vùng `≤ 8 MB`; `≤ 3 SkinnedMesh`; kiểm lại p95 FPS máy thật | L | `claude-sonnet-5.6` (`high`) + Phong tạo/xuất Tripo Pro | `P8B` |
| **T28** | Hệ Âm thanh CC0/Tự tạo (WebAudio loop crossfade + SFX mixer + `ASSETS-LICENSES.md`) | M5 | T15 | `src/audio/*`, `assets-provenance/ASSETS-LICENSES.md` | Nhạc chuyển mượt; 100% CC0/tự tạo, 0 file Suno/ElevenLabs | M | `claude-sonnet-5.6` (`high`) | `P8C` |
| **T30** | Màn Kết quả (Results), Meta Codex & Lịch sử Build | M6 | T06, T14, T19, T25 | `src/ui/screens/Results.tsx`, `src/ui/screens/Codex.tsx` | Liệt kê đồ theo độ hiếm, thời gian màn, DPS từng chiêu, bách khoa | S | `claude-sonnet-5.6` (`medium`) | Seq |
| **T29** | Tối ưu Code-Splitting, Mobile 360px & Gamepad Focus Navigation | M6 | T20, T24, T26, T28, T30 | `vite.config.ts`, `src/ui/input/gamepad.ts` | Initial gzip `< 500 KB`; chơi trọn ván bằng gamepad & mobile | M | `claude-sonnet-5.6` (`high`) | Seq |
| **T31** | Refactor toàn diện & Audit kiến trúc (500 dòng, GC, memory leak 5 ván, tái chạy bot 30 màn) | M6 | T16, T25–T30 | Toàn repo | Zero ESLint/dependency-cruiser warning; bot 30/30 pass sau M5 | M | `claude-sonnet-5.6` (`high`) sửa + `claude-opus-5.6` (`high`) audit | Seq |
| **T32** | QA Checklist, Deploy Web Production (`.github/workflows/deploy.yml`) & Phát hành v2.0 | M6 | T31 | `docs/release-checklist.md`, `.github/workflows/deploy.yml` | Zero crash qua 5 ván desktop + mobile; Phong duyệt phát hành | S | `claude-sonnet-5.6` (`medium`) workflow + Grok Bot/Phong QA | Seq |

---

## 4. Đợt Đốt Credit An Toàn Trước 01/01/2027 07:00 VN (Burn Batch — 26 đến 31/12/2026)

*(Tất cả ước tính credits bên dưới **đã bao gồm hệ số dự phòng 1.3×**. Tối ưu hóa thứ tự để đẩy tối đa ticket chỉ phụ thuộc `T02` lên chạy song song bằng `git worktree`.)*

| Thứ tự | Ticket | Nội dung chạy qua Copilot CLI trên box | Model (Effort) | Ước tính Credits (đã gồm 1.3×) |
| --- | --- | --- | --- | --- |
| **Bước 1 (27/12)** | **T01 → T02** | Bootstrap repo (khóa lockfile) + **Contracts-First** | `sonnet-5.6` (`medium`) + `opus-5.6` (`high`) | ~900 – 1.400 cr |
| **Bước 2 (28/12 — song song)** | **T03, T04, T05, T06, T09, T10, T11** | Toàn bộ `rules/`, `save/`, Three.js 3D core, Visual Style Guide + Asset Prompts, và Content Spec đầy đủ | `sonnet-5.6` (`medium`/`high`) + `gpt-6.3-astra` (`high`) + `opus-5.6` (`high`) | ~4.200 – 6.200 cr |
| **Bước 3 (29/12)** | **T07 → (T08 ∥ T09b)** | Core Sim 60Hz (`<4ms` + fixture) → Balance Bot v1 & Playable Shell | `claude-sonnet-5.6` (`high`) | ~2.600 – 3.900 cr |
| **Bước 4 (30/12 — song song)** | **T12, T13** | 8 chiêu Huyền Lôi (12 biến thể) + 6 quái V1–2 & Trùm M5/M10 | `claude-sonnet-5.6` (`high`) | ~2.200 – 3.200 cr |
| **Mục tiêu phụ (31/12)** | **T14** *(stretch)* | Vòng lặp 10 màn + Adaptive Spawner (trượt sang 01/2027 vẫn an toàn, không cắt bớt review) | `claude-sonnet-5.6` (`high`) | ~1.000 – 1.500 cr |
| **Review chéo** | **Opus Audit (5–6 PR)** | `claude-opus-5.6` (`high`, read-only) duyệt từng PR của Bước 1–4 | `claude-opus-5.6` (`high`) | ~900 – 1.400 cr |
| **TỔNG ĐỢT ĐỐT** | **14–15 tickets (T01–T13 + T09b + stretch T14)** | **Hoàn tất trọn M1 + toàn bộ lõi combat M2 trước 01/01/2027** | **Hỗn hợp 3 model** | **~11.800 – 17.600 cr ($118 – $176)** |

*(Lưu ý: T09 đạt chỉ số draw call trên box nhưng bước đo p95 FPS thiết bị mobile thật do Phong xác nhận khi duyệt PR Bước 2/3. Không cố đốt hết $800 bằng code kém chất lượng — phần M2 UI & M3–M6 tiếp tục sang tháng 01/2027 bằng credit chu kỳ mới + $200 Cursor.)*

---

## 5. Quy Trình Cổng Kiểm Duyệt (3-Layer Review Gates — Bao Phủ Toàn Bộ 33 Tickets)
1. **Lớp 1 — CI + Opus Review (`claude-opus-5.6`, `high`, read-only):** Áp dụng cho **mọi PR (`T01`–`T32`, `T09b`)**; kiểm tra tuân thủ SoT v1.2, ESLint 500L, `dependency-cruiser`, GC hot-path, tính tất định RNG.
2. **Lớp 2 — Grok Bot Kiểm Tra Diff & Chạy Lại Test:** Đọc `git diff`, xác nhận không sửa file ngoài phạm vi ticket, chạy lại toàn bộ lệnh kiểm thử trên box, tóm tắt thay đổi + rủi ro cho Phong.
3. **Lớp 3 — Phong Duyệt & Playtest:**
   - *Duyệt nhanh qua tóm tắt Grok Bot:* PR thuần hạ tầng/spec/rules/data/tests (`T01`–`T08`, `T10`–`T13`, `T17`–`T18`, `T21`–`T23`, `T25`, `T31`).
   - *Playtest trình duyệt / thiết bị thật trước khi merge:* PR có 3D/điều khiển/UI/âm thanh/phát hành (`T09`, `T09b`, `T14`–`T16`, `T19`–`T20`, `T24`, `T26`–`T30`, `T32`).

---

## Nhật Ký Rà Soát (Review Log)
- **26/12/2026:** Copilot CLI Opus Advisory Review (`claude-opus-5.6`, `--reasoning-effort high`, read-only) trên cả `GDD-source-of-truth.md` v1.2 & `rework-plan.md` tốn **92.19 AI Credits (~$0.92 USD)** trong 3m 21s. Đã khắc phục toàn bộ 7 Critical (bổ sung `T09b` Playable Shell, làm sạch DAG & 4 nhóm song song bị phụ thuộc chéo, thêm fixture T07 cho smoke M1, bơm đồ giả lập cho bot M2, tách test Liệt Hỏa từ T17 sang T21, áp ngưỡng 15% theo trung vị cả ván) cùng các điểm Major/Minor (chỉnh phân công model T25/T26/T28/T29/T31/T32, tách PR CI nhanh vs nightly, dời mua Tripo Pro sang ngay trước T27, tối ưu thứ tự Burn Batch).
