# VLTK-Survive v2 (Wuxia Man – Độc Hiệp) — Tài Liệu Chuẩn Duy Nhất (Source of Truth)

- **Phiên bản:** v1.5 (T39: chia đợt quái 4/5/3/1, cây kỹ năng 12 chiêu/phái và cân bằng 5 lối chơi; v1.4 T25a cân bằng 30 màn Huyền Lôi bằng trang bị thật; v1.3 T14b khóa trị số T17/T18; trước đó v1.2 đã khóa 5 quyết định D1–D5 từ Phong & hoàn tất rà soát `claude-opus-5.6`)
- **Ngày cập nhật:** 28/12/2026 (UTC+7)
- **Phạm vi:** Xây dựng lại hoàn toàn (**Full Rebuild — Option B**) trong repo mới `vltk-survive-v2` trên nền **Three.js 3D** (không fallback Phaser). Không vá trực tiếp bản v1 (`/workspace/vltk-survive` @ `46808ec`).
- **Vai trò tài liệu:** Nguồn chân lý duy nhất cho `docs/rework-plan.md`, mọi ticket và mọi AI agent (Copilot CLI, Cursor, Grok Bot). Mọi con số gắn nhãn `[Đề xuất]` là giá trị khởi điểm sẽ được khóa và kiểm chứng bằng `tests/balance` + playtest.

---

## 1. Tầm Nhìn, Trụ Cột, Nền Tảng Mục Tiêu & Phạm Vi Loại Trừ

### 1.1. Tầm nhìn (Vision)
**Wuxia Man – Độc Hiệp (vltk-survive v2)** là game hành động sinh tồn roguelite 3D góc nhìn isometric chủ đề võ hiệp (sáng tác hoàn toàn nguyên bản về tên gọi, tạo hình và âm thanh). Người chơi điều khiển hiệp khách đơn độc vượt qua **30 màn** chiến đấu: né đòn có telegraph, ngắm kỹ năng, kích hoạt buff đúng nhịp và kiến tạo lối chơi qua Ngũ Hành, trang bị Truyền Thuyết đổi cơ chế, cường hóa, khảm ngọc, tái luyện và chọn đường đi.

### 1.2. Bốn trụ cột thiết kế (Design Pillars)
1. **Nhịp ải 1–3 phút bất biến theo tiến trình, tuyệt đối không dùng countdown timer:** Mỗi màn kết thúc trong khung cứng **60–180 giây** thuần túy nhờ cân bằng `WaveHP`, `DPS` kỳ vọng và nâng cấp tự nhiên.
2. **Mỗi quyết định build thay đổi cách đánh:** Trang bị Truyền Thuyết, biến thể kỹ năng cấp 4, bí kíp, bộ trang bị (2/4 món) và vòng Ngũ Hành 5 ô tạo lối đánh khác biệt thực sự.
3. **Kinh tế vàng căng thẳng tới ải 30:** 5 bể tiêu vàng tạo tổng nhu cầu bằng **~118–135%** lượng vàng dùng được (M1–29 ≈ `9.605g`), giúp tỉ lệ thực chi ở `p50` đạt **≥ 90%** xuyên suốt cả ván.
4. **Công bằng mỗi ván (Clean-Run Roguelite):** Mọi ván bắt đầu tay trắng. Tiến trình meta chỉ mở khóa tùy chọn (môn phái thứ 2, bảo vật khởi đầu, bách khoa), **không cộng chỉ số vĩnh viễn**.

### 1.3. Nền tảng mục tiêu & Ngưỡng hiệu năng mục tiêu (Three.js 3D)
- **Ưu tiên 1 — Trình duyệt web (Desktop & Mobile Browser):** Desktop dùng WASD + chuột (và gamepad); Mobile dùng virtual joystick + nút lướt/buff + auto-aim, bố cục đáp ứng từ **360px** ngang.
- **Ngưỡng hiệu năng mục tiêu (Tuning Target cho Three.js 3D):**
  - **Desktop tham chiếu** (iGPU / MacBook M1): **≥ 60 FPS**.
  - **Mobile tham chiếu** (Snapdragon 7-series / iPhone 12 class): **≥ 35 FPS** (đo p95 frame time trên thiết bị thật), tối đa **≤ 100 draw calls/frame**, overdraw VFX trong suốt **≤ 3 lớp**.
  - **Mô phỏng (Sim):** `< 4 ms/step` (60Hz) tại 80 quái sống + 100 đạn trên Node/V8.
  - **Gói tải ban đầu (tới màn Title):** **< 500 KB gzip**; ngân sách tài sản mỗi vùng (`.glb` nén Draco/Meshopt + texture KTX2/WebP + audio) **≤ 8 MB**.

### 1.4. Phạm vi loại trừ (Non-Goals cho v2.0)
- Không có fallback sang Phaser 2D — đi thẳng **Three.js 3D** và tối ưu cho tới khi đạt ngưỡng mục tiêu.
- Không có môn phái thứ 3, chế độ **Dung Hợp**, hay cơ chế **Đồng hành / Linh Thú (Drones)** trong v2.0 (chuyển sang v2.1+).
- **Cấm mọi gói Suno và ElevenLabs (cả Free lẫn Paid)** — toàn bộ âm thanh dùng nguồn **CC0 / Public Domain hoặc tự tạo**.
- Không có multiplayer / backend server / flat-stat rebirth / AI sinh nội dung runtime.

---

## 2. Bài Học Từ Bản v1 & Insight Từ Tài Liệu Tham Khảo

### 2.1. Bài học từ bản v1 & khắc phục 8 feedback playtest
**Kế thừa:** tách sạch `contracts / data / rules / sim / view-models / save` khỏi renderer; mô phỏng 2D fixed-step; RNG tất định; `SimEvent`; `tests/balance` chạy bot tự động.

**8 vấn đề v1 giải quyết triệt để:** (1) Chiêu lan quá mạnh → 3 hình thái mật độ + AOE Target Falloff; (2) Các màn giống nhau → quái khóa theo 4 vùng + 8 affix tinh anh + telegraph riêng; (3) Vàng cuối ván mất giá & đồ Hiếm ít → GoldBudget tuyến tính + 5 bể tiêu vàng theo vùng + tăng tỉ lệ Hiếm/Truyền Thuyết; (4) Không xem được đồ/độ hiếm sau mua → `GearInstance` + `rarity` xuyên suốt + Túi đồ/Tooltip P0; (5) Shop thiếu chỉ số → Tab Đan Dược; (6) Đồ hiếm chỉ cộng stat → 10 hiệu ứng Truyền Thuyết đổi cơ chế; (7) Tuyến tính → 6 ngã rẽ Path Map + 9 Biến cố; (8) Ải 10–20 lệch độ khó → scale sát thương gốc theo vùng + `dmgScale` + `speedScale` + số affix.

**Nợ kỹ thuật v1 tránh lặp lại:** `GearInstance` + `slotEnhance` ngay từ M1; xóa GC hot-path (`SpatialGrid.inCircle` scratch buffer, `castChain` `Uint16Array` stamp, cooldown phẳng trên `Enemy`); `InstancedMesh` + blob shadow instanced.

### 2.2. Insight từ Tony Dinh (*"I made a game with AI"*) & *Survive 10 Waves*
*Nguồn:* **Survive 10 Waves** (`survive10waves.com`, Steam AppID `5330720`) của Tony Dinh (`news.tonydinh.com/p/i-made-a-game-with-ai`).
1. **1–3 phút/wave bằng toán học tiến trình (không timer).**
2. **Telegraph rõ + âm thanh chất lượng:** Đòn địch cảnh báo vùng trước; SFX/nhạc CC0 hoặc tự mix sạch sẽ (tránh tiếng bíp thô) với crossfade mượt giữa pha thường và trùm.
3. **Kỷ luật codebase cho AI (`AGENTS.md`):** Tối đa **500 dòng/file** (ESLint), cấm comment tường thuật lịch sử, không bắt AI tự chụp screenshot test hình ảnh.
4. **Màn Debug riêng cho mắt người (`src/debug/`):** Bật hitbox, telegraph, FPS/draw call, nhảy wave và bật nhanh cả 2 phái.
5. **Procedural Animation cho quái 3D dị dạng:** Vertex shader / đa phần `InstancedMesh` thay vì auto-rig cho quái nhiều chi.
6. **Refactor định kỳ bằng Cursor** + con người playtest. *(Đồng hành kiểu Drones hoãn sang v2.1.)*

---

## 3. Vòng Lặp Cốt Lõi & Cấu Trúc Một Ván Chơi (30 Màn · ~60 Phút)

### 3.1. Vòng lặp cốt lõi & Luật 30 Màn Chiến Đấu Cố Định
- Đúng **30 màn chiến đấu cố định** (Trùm luôn ở M5, M10, M15, M20, M25, M30). Các hoạt động **Path Map, Biến cố, Bí Kíp, Nghỉ dưỡng (+25% HP), Shop, Lò Rèn** diễn ra ở pha **Giữa ải (Intermission)**, không cắt giảm số màn chiến đấu.
- **Hồi phục giữa ải:** Tự hồi `+35%` Max HP sau màn thường, hồi `100%` Max HP sau màn Trùm (chọn tùy chọn Nghỉ dưỡng ở ngã rẽ hồi thêm `+25%` Max HP).
- **Bí Kíp (Passive Perks):** Sau mỗi Trùm (M5, M10, M15, M20, M25), chọn 1 trong 3 thẻ Bí Kíp cộng hưởng theo tag chiêu thức.
- **Bảo vật khởi đầu (Starting Relics):** Chọn 1 bảo vật khi bắt đầu ván (1 bảo vật mở sẵn, các bảo vật khác mở qua cột mốc meta — cho cơ chế nhỏ có đánh đổi, không cộng thẳng chỉ số vượt trội).

### 3.2. Cấu trúc 30 Màn · 4 Vùng · 6 Trùm (Đã khóa — D1)
- **Thời lượng p50:** ~**47,5 phút chiến đấu** + ~12 phút pha giữa ải = **~60 phút trọn ván**.

| Vùng (Zone) | Màn | Hành chủ đạo | Địa hình & Môi trường | Sát thương gốc quái `[Đề xuất]` | Trùm (Boss) |
| --- | --- | --- | --- | --- | --- |
| **1. Trúc Lâm Hắc Phong** | 1 – 7 | **Thổ / Kim** | Rừng trúc sương sớm, bẫy cọc tĩnh | 12 | M5: **Trại Chủ Hắc Lâm** (Thổ) |
| **2. Cổ Trấn Đèn Đỏ** | 8 – 15 | **Hỏa / Mộc** | Phố cổ đêm, đèn lồng, bẫy hỏa | 20 | M10: **Hồng Đăng Nương Tử** (Hỏa); M15: **Song Đao Huynh Đệ** (anh Kim / em Thủy, 2 Trùm) |
| **3. Tuyết Sơn Hàn Cốc** | 16 – 23 | **Thủy / Kim** | Đỉnh tuyết, vùng băng chậm | 32 | M20: **Hàn Băng Trưởng Lão** (Thủy) |
| **4. Ma Điện Vô Diện** | 24 – 30 | **Hỗn Hợp / Đổi Hành** | Cổ điện dung nham & thạch trụ | 48 | M25: **Huyết Ma Tướng Quân** (Hỏa); M30: **Vô Diện Tông Sư** (Đổi hành theo pha) |

### 3.3. Bản đồ chọn đường (6 Ngã rẽ khớp lịch Trùm) & 9 Biến cố ngẫu nhiên
- **6 ngã rẽ cố định** khớp trọn với chu kỳ 6 Trùm: sau **M2** (quyết định M3–4 → Trùm M5), sau **M5** (M6–9 → M10), sau **M10** (M11–14 → M15), sau **M15** (M16–19 → M20), sau **M20** (M21–24 → M25), sau **M25** (M26–29 → M30).
- Mỗi ngã rẽ chọn 1 trong 2 nhánh khác hình thái mật độ (ví dụ Swarm + thưởng Vàng/Lò rèn vs Elite Pack + thưởng Ngọc/Biến cố `?` hoặc Nghỉ dưỡng). M1–2 mặc định `Swarm → Standard`.
- **9 Biến cố ngẫu nhiên** (pha giữa ải ở nhánh `?`, RNG stream `event`, báo rõ Được/Mất, cho từ chối): *(1) Thương Nhân Hắc Thị, (2) Tàn Quyển Cấm Thuật, (3) Hộ Tống Tiêu Cục, (4) Tỷ Thí Cao Nhân, (5) Bát Quái Trận, (6) Suối Linh Dược, (7) Hòm Đồ Bị Nguyền, (8) Ẩn Sĩ Truyền Công, (9) Kho Báu Hoang Phế*.

---

## 4. Hệ Thống Chiến Đấu (Combat — 2 Môn Phái / 24 Kỹ Năng)

### 4.1. Đơn vị tọa độ, Thông số Hero, 2 Môn phái & Cây kỹ năng 3×4 (Đã khóa — D3, D6)
- **Đơn vị mô phỏng:** `1 su = 1 logical pixel` theo tỉ lệ chuẩn v1; ánh xạ Three.js `1 world unit = 50 su` `[Đề xuất]`.
- **Thông số Hero gốc `[Đề xuất]`:** `120 HP`, `2 Giáp`, tốc chạy `240 su/s`, lướt (`dash`): cự ly `160 su`, hồi `2.2s`, bất tử `0.18s`.
- **Tiến trình cấp độ & kỹ năng `[Đề xuất]`:** Đường EXP `xpToNext(lv) = round(35 + 18 * lv + 2.5 * lv^2)`; mỗi lần lên cấp tích 1 điểm kỹ năng; trang bị tối đa **4 chiêu chủ động + 2 buff chủ động** (6 ô HUD); cấp tối đa mỗi chiêu = **Lv 6** (chọn 1 trong 2 biến thể tại **Lv 4** → tổng **36 biến thể cấp 4**).
- **Cây kỹ năng (mỗi phái 12 chiêu = 3 nhánh × 4 tầng):** nhánh **Độc Tôn** (đơn mục tiêu), **Thiên Quân** (diện rộng), **Hộ Pháp** (sinh tồn); tầng 2/3/4 mở khi đã đặt **3 / 6 / 10 điểm** trong cùng nhánh. Điểm chỉ được cộng và đổi 6 ô **ở khoảng nghỉ (Intermission)**, không mở bảng trong trận, **không tẩy điểm**.
- **2 Môn phái (tổng 24 kỹ năng: mỗi phái 9 chủ động + 3 buff — chế độ Chính Tông):** *(Phái thứ 3 & Dung Hợp chuyển sang v2.1.)*

| Môn phái (Hành) | Nhân vật & Điều kiện mở | Bản sắc | Độc Tôn (T1 → T4) | Thiên Quân (T1 → T4) | Hộ Pháp (T1 → T4) |
| --- | --- | --- | --- | --- | --- |
| **1. Huyền Lôi Tông** (**Thổ** — motif Lôi/Sét) | Trương Cổ (Mở sẵn từ đầu) | Kiểm soát đám đông, dây chuyền (`chain`), kéo gom & ấn nổ | *Liên Lôi* → *Lôi Trượng Trấn* → *Thiên Tế Tấn Lôi* → *Dẫn Lôi Quy Nguyên* | *Lôi Trống* → *Trấn Phù* → *Thiên Lôi Võng* → *Liệt Địa Chấn* | *Lôi Kiếm Trận* → *Hộ Thể Lôi Cương* → *Bàn Thạch Lôi Giáp* → *Ngũ Lôi Oanh Đỉnh* |
| **2. Liệt Hỏa Đường** (**Hỏa**) | Tô Yến (Mở khóa qua cột mốc **hạ Trùm M5**; mở tự do trong `src/debug/`) | Cơ động, thiêu đốt, bắn xuyên (`pierce`), `multi-hit` & bùng nổ đơn mục tiêu | *Hỏa Tiễn Liên Châu* → *Viêm Bộc Trảm* → *Chu Tước Ấn* → *Nhiên Huyết Công* | *Phi Đao Hồi Toàn* → *Hỏa Liêm Trảm* → *Hỏa Vũ Mãn Thiên* → *Phượng Hoàng Niết Bàn* | *Xích Viêm Xung* → *Phần Thân Quyết* → *Dương Viêm Hộ Tâm* → *Cửu Dương Liên Hoa* |

- **Hệ tag kỹ năng chuẩn:** `chain`, `multi-hit`, `aoe`, `single`, `strike`, `projectile`, `boomerang`, `zone`, `orbit`, `pierce`, `dash`, `cone`, `nova`, `element`. Mọi chiêu chạy 3 pha `windup → active → recovery`.

### 4.2. Hệ thống Ngũ Hành (Tự chứa đủ — Phủ 2 phái Thổ & Hỏa)
- **Tương khắc:** `Kim > Mộc > Thổ > Thủy > Hỏa > Kim`. **Tương sinh:** `Kim → Thủy → Mộc → Hỏa → Thổ → Kim`.
- **Phủ 2 phái:** Ở Vùng 1 (Thổ/Kim), **Huyền Lôi (Thổ)** ở thế **trung tính** còn **Liệt Hỏa (Hỏa)** khắc Kim (cả hai đều không bị khắc ở Vùng 1). Vùng 2 (Hỏa/Mộc) thử thách Thổ; Vùng 3 (Thủy/Kim) thử thách Hỏa và tạo lợi thế cho Thổ.
- **Tương khắc hai chiều:** Khắc quái → `1.25×` dmg gây ra / `0.85×` dmg nhận vào / `1.00×` debuff; Bị khắc → `0.85×` dmg gây ra / `1.20×` dmg nhận vào / `0.75×` debuff; Trung tính → `1.00×`.
- **Vòng Ngũ Hành trang bị 5 ô (`weapon → robe → hat → boots → charm → weapon`):**
  - `open` (`generates(prev, slot)`): mở 100% dòng ẩn `slot`, `+1 openCount`.
  - `closed`: dòng ẩn `0%`, không phạt.
  - `locked` (`overcomes(prev, slot)` — **Phản Xung**): dòng ẩn `slot` `0%`, giảm 50% dòng ẩn `prev` (nếu `prev` đang `open`), tạm tắt thưởng vòng. Không trừ chỉ số gốc, không tắt set bonus.
  - **Thưởng vòng (`lockedCount === 0`):** **Tam Tài (`≥ 3 open`)**: `+5%` dmg; **Viên Mãn (`5/5 open`)**: `+12%` dmg + giảm 50% phạt bị khắc (`0.85 → 0.925`, `1.20 → 1.10`).

### 4.3. Luật Mật Độ Quái, Giới Hạn Đồng Nhất & AOE Target Falloff
- **Giới hạn quái sống đồng nhất mọi nền tảng:** **`MAX_ACTIVE_ENEMIES = 80`** trong `sim`.
- **3 Hình thái mật độ màn:**

| Hình thái (`morph`) | Tổng quái `[Đề xuất]` | Mục tiêu sống (`targetAlive`) | Trọng số HP (`hpWeight`) | Hệ số sát thương |
| --- | --- | --- | --- | --- |
| **Swarm** | 160 – 220 con | 60 con | `0.55` | `0.75×` |
| **Standard** | 80 – 110 con | 36 con | `1.00` | `1.00×` |
| **Elite Pack** | 18 – 28 con (1–2 affix/con) | 12 con | `4.50` | `1.35×` |
- **Chia đợt trong màn (đã khóa):** Swarm **5 đợt**, Standard **4 đợt**, Elite **3 đợt**, Trùm **1 đợt**. Đợt kế mở sau `1s` khi đã hạ `70%` đợt hiện tại (kèm giới hạn an toàn ẩn); đợt Tinh Anh mở màn tối đa 1 affix. HUD hiện "Đợt x/y".

- **Ngưỡng bán kính (`AOE_WIDE_RADIUS = 90 su`):** `< 60 su` (Đơn/Hẹp: không falloff, `+20%` phá giáp); `60–90 su` (AOE Vừa: có falloff); `> 90 su` (AOE Rộng: có falloff + bị giảm `22%` sát thương **chỉ trên quái mang affix `Tản Khí`**).
- **Công thức AOE Target Falloff tất định:** Sắp xếp mục tiêu theo `(distanceSq asc, enemyId asc)`; riêng `chain` và `pierce` (không dùng bán kính) tính theo **thứ tự nảy/xuyên** của lần thi triển. `k ≤ 3` nhận `100%`; `k ≥ 4` nhận `max(0.35, 1 / (1 + 0.25 * (k - 3)))` `[Đề xuất]`. `zone/field/orbit` tính theo từng tick.

### 4.4. Chủng loại Quái & 8 Affix Tinh Anh `[Đề xuất]`
- ≥ 3 chủng quái riêng/vùng (tổng **12+ chủng** + **6 Trùm** có 2–3 pha đánh & telegraph rõ).
- **8 Affix Tinh Anh** (cooldown phẳng trên `Enemy`): `Tản Khí`, `Hộ Giáp`, `Tốc Hành`, `Phân Tách` (tách 2 quái con không tính vào `WaveHP` gốc), `Hỏa Hoạn`, `Hàn Sương`, `Liên Kết`, `Phản Chấn`.

---

## 5. Tiến Trình, Kinh Tế & Trang Bị (30 Màn — 5 Bể Tiêu Vàng, Không Companion)

### 5.1. Ngân sách Vàng Tuyến Tính (`GoldBudget`) & Cân đối 5 Bể Tiêu Vàng `[Đề xuất]`
- **Công thức:** `GoldBudget(w) = round((120 + 20 * (w - 1)) * (isBoss ? 0.85 : 1))` `[Đề xuất]`.
  - Tổng trần 30 màn: **11.895g** · Vàng dùng được ở `p50` (@85%, trừ M30 không còn pha shop): **~9.605g** (cộng hoàn bán đồ 40% & Biến cố ≈ ~10.200g).
  - Vàng thưởng từ ngã rẽ & Biến cố nằm ngoài trần trên, tối đa **~650g** kể cả tổ hợp xấu nhất (`duongHiem` trần `175g`, `nhatNgoai` trần `74g`).
- **Chỉ số đo lường kinh tế tách bạch:** *Tỉ lệ Nhu cầu / Vàng dùng được* mục tiêu **~118–135%** (~11.400–13.000g); *Tỉ lệ thực chi ở `p50`* mục tiêu **≥ 90%**.
- **5 bể tiêu vàng cân đối:**
  1. **Mua & đổi trang bị (bán lại 40%; Reroll `40g`, `+20g`/lần trong cùng pha giữa ải):** Thường `100g`, Quý `240g`, Hiếm `480g`, Truyền Thuyết `850g`. Dự kiến chi: ~2.900g.
  2. **Cường hóa theo ô (`slotEnhance`, giữ cấp khi thay đồ):**
     - Bậc cơ bản `+1..+5` (Vùng 1+): `60 / 110 / 180 / 260 / 360g` → `+10 / +8 / +7 / +6 / +5%` (+36% max, tổng 970g).
     - Bậc Tinh Luyện `+6..+8` (Vùng 3–4): `480 / 620 / 780g` → `+5 / +5 / +6%` (**+52% max**, tổng 2.850g/ô) **kèm cộng hưởng `+8` theo ô** (giúp +6..+8 cạnh tranh xứng đáng với Đan Dược):
       - `weapon`: +15% sát thương cho tag kiểu ra đòn (delivery) của chiêu ô 1.
       - `robe`: +15% Max HP và khiên.
       - `hat`: +6% chí mạng, +0,15 sát thương chí mạng (cộng thẳng: 1,50 → 1,65).
       - `boots`: -15% hồi lướt, +10% tốc đánh.
       - `charm`: -12% hồi buff, +10% bán kính.
     - Dự kiến chi: ~4.000–5.500g.
  3. **Khảm Ngọc Ngũ Hành (mục Ngọc trong Shop / rớt Tinh Anh):** B1 (`150g`, V1), B2 (`320g`, V2), B3 (`550g`, V3); Gỡ `60g`. Dự kiến chi: ~1.700g.
  4. **Lò Rèn (giá tính riêng trên từng món):** Đổi hành `90 / 150 / 220g` (tối đa 3 lần/món); Tái luyện dòng phụ `70g` (`+30g`/lần, tối đa 5 lần/món, **Giữ cũ / Lấy mới**; dòng mới không trùng chỉ số dòng cũ và cuộn trong 70% trên của dải trị số). Dự kiến chi: ~730g.
  5. **Shop Chỉ Số (Đan Dược — khóa trần theo Vùng: V1 tối đa 2 lần/loại, từ V2 mở hết trần cứng; giá `+35%`/lần):** *Lực Đan* (`+5%` dmg, `120g`, max 3), *Tốc Đan* (`+5%` tốc đánh, `120g`, max 3), *Tâm Đan* (`+3%` chí mạng, `110g`, max 2), *Huyết Đan* (`+30` HP, `90g`, max 2), *Thiết Đan* (`+2` Giáp, `90g`, max 2). Mua hết 12 viên: ~1.685g.

### 5.2. Hệ thống Độ Hiếm 4 Bậc, Bộ Trang Bị (2/4 món) & 10 Hiệu ứng Truyền Thuyết
| Bậc độ hiếm | Màu + Khung/Icon (không chỉ màu) | Tỉ lệ (V1 → V4) `[Đề xuất]` | Đặc tính |
| --- | --- | --- | --- |
| **Thường** (`common`) | Xám đá · Khung đơn · `[THƯỜNG]` | 70% → 10% | Chỉ số gốc + 1 dòng ẩn Ngũ Hành |
| **Quý** (`uncommon`) | Xanh `#4F8DFF` · Viền kép + 2 chấm góc · `[QUÝ]` | 25% → 35% | Chỉ số ×1.25 + 1 lỗ ngọc + 1 dòng phụ tái luyện |
| **Hiếm** (`rare`) | Vàng kim · Khung vát góc + sao · `[HIẾM]` | 5% → 38% | Chỉ số ×1.50 + lỗ ngọc (cố định theo vùng rơi đồ; V1–2: 1, V3–4: 2) + 1 nội tại tăng cường theo tag |
| **Truyền Thuyết** (`legendary`) | Khung hai tông (ngoài vàng, trong `#E5484D`) · Khung long văn + ấn triện · `[TRUYỀN THUYẾT]` | 0% (<M10) → 17% | Chỉ số ×1.75 + 2 lỗ ngọc + **1 hiệu ứng đổi cơ chế** (duy nhất 1 bản trên người) |

- **Bộ trang bị (Gear Sets):** 2 bộ 2/4 món cộng hưởng theo tag (*Thiên Lôi* hỗ trợ `chain/zone`, *Huyền Vũ* hỗ trợ phòng thủ/khiên — giữ nguyên khi đổi hành). Choáng khi vỡ khiên (`shieldBreak`, gồm cả *Chuông Ngọc Nứt*) không cộng dồn: lấy thời lượng dài nhất, trần `0,8s`.
- **10 hiệu ứng Truyền Thuyết (hoạt động xuyên cả 2 phái Huyền Lôi & Liệt Hỏa):** (1) *Cán Long Văn* (`chain`/`multi-hit` đơn mục tiêu đánh/nảy thêm 2 lần @30%, CD 2,5s, tối đa 1 lần kích mỗi lần thi triển), (2) *Đoạn Hồn Đao* (chí mạng biến `projectile/boomerang/strike/nova` kế tiếp xuyên 50% kháng + chảy máu 3s), (3) *Giáp Vảy Đồng* (khiên vỡ / mất >25% HP/1s phát `nova` `110 su` + hồi 40% CD buff thủ), (4) *Huyết Tằm Y* (hút máu dư → Khiên Huyết 30% Max HP / 6s), (5) *Mũ Lông Hạc* (sau `dash`, chiêu kế `+35%` tầm & tự nhắm Tinh Anh/Trùm), (6) *Vô Ảnh Quan* (đứng yên >1,2s kích nổ phụ cho `strike/zone`, CD 4s), (7) *Ủng Cưỡi Gió* (lướt xuyên đạn/telegraph 0,15s cuối hồi CD lướt + `+30%` tốc đánh 2,5s, CD 5s), (8) *Hàn Băng Lý* (bước chạy để lại dải chậm 35%; quái chết vỡ nổ `60 su`), (9) *Ngọc Bội Song Ngư* (kích buff chủ động tự xuất 1 chiêu gốc miễn phí `+50%` bán kính), (10) *Âm Dương Bội* (đổi mục tiêu sang hành mới hoặc luân phiên 2 tag chiêu khác nhau gây `+30%` dmg cộng hưởng + hiệu ứng hành vũ khí, CD 3s).

---

## 6. Mục Tiêu Cân Bằng & Hợp Đồng Đường Cong Sức Mạnh (2 Phái · 30 Màn)

### 6.1. Công thức thời gian ải 1–3 phút (Cổng cứng 60–180s, không timer)
- **Thời gian mục tiêu `T_target(w)` (p50):** `[Đề xuất]` Màn thường `76 + 32 * (w - 1) / 28` giây (`76s` M1 → `108s` M29); Màn trùm `88 + 37 * (w - 5) / 25` giây (`88s` M5 → `125s` M30).
- **Ngân sách HP:** `WaveHP(w, morph) = round(DPS_single_p50(w) * TargetMult[morph] * (T_target(w) - T_overhead))` (`T_overhead`: `16s` thường / `10s` trùm; `TargetMult`: `Swarm 5.2`, `Standard 3.7`, `Elite 1.9`, `Boss 1.15`).
- **Tiêu chí cân bằng giữa 2 phái:** Mọi màn đơn lẻ của cả 2 phái phải nằm cứng trong **60–180s**; **chênh lệch trung vị thời gian clear cả ván 30 màn** giữa Huyền Lôi và Liệt Hỏa **≤ 15%** *(không áp 15% cứng lên từng màn Trùm có khắc hành như M20 Thủy)*.
- **Thả quái thích ứng:** Lịch chuẩn `0.83 * T_target`; sống `< 35%` `targetAlive` tăng tối đa `1.6×`. Sàn tiến trình thưởng EXP/Vàng tối thiểu cho người chơi `< p10`.

### 6.2. Hợp đồng Đường Cong Sức Mạnh (`Power Curve Contract`) `[Đề xuất — Khóa cứng ở T02]`
- **Nội suy `w = 1..30`:** Nội suy log-tuyến tính mượt giữa 7 mốc chuẩn dưới đây; phân rã nguồn `DPS_single_p50(w)` kỳ vọng: Cấp độ & Kỹ năng **~40%**, Trang bị & Cường hóa **~35%**, Ngọc + Đan Dược + Vòng Ngũ Hành **~25%**.
- **Công thức giáp & độ chết người (Lethality):** `mitigation = 100 / (100 + armor * (1 - armorPen))`; Chí mạng `1.50×`. Nhờ sát thương gốc quái tăng theo Vùng (12→20→32→48) kết hợp `dmgScale`, số đòn chịu được của Hero siết dần từ **~9–10 đòn (M1)** xuống **~5–6 đòn (M30)**, đảm bảo độ căng cuối ván.

| Màn (`w`) | `DPS_single_p50(w)` | `EHP_p50(w)` | `dmgScale(w)` | `speedScale(w)` | Số affix Tinh Anh |
| --- | --- | --- | --- | --- | --- |
| 1 | 24 | 122 | `1.00×` | `1.00×` | 1 |
| 5 (Boss) | 90 | 175 | `1.18×` | `1.04×` | 1 |
| 10 (Boss) | 185 | 260 | `1.41×` | `1.09×` | 1 |
| 15 (Boss) | 300 | 380 | `1.63×` | `1.14×` | 1–2 |
| 20 (Boss) | 420 | 520 | `1.86×` | `1.19×` | 1–2 |
| 25 (Boss) | 560 | 690 | `2.08×` | `1.24×` | 2 |
| 30 (Boss) | 720 | 880 | `2.31×` | `1.29×` | 2 |

- **3 hồ sơ bot (`tests/balance`):** `p25` (nhặt 70%, né 40%, mua dàn trải), `p50` (nhặt 85%, né 65%, ≥3/5 Ngũ Hành), `p90` (nhặt 95%, né 85%, 5/5 Ngũ Hành). Đầu ra mục tiêu: `DPS_p90 / DPS_p25 ≤ 1.70×` và 0/30 màn ngoài 60–180s.
- **Cách mua sắm của bot (trang bị thật cả 30 màn, RNG theo seed):** `p25` chi ≤ 75% ngân sách, nhiễu định giá ±25%, không reroll, không thu hồi ngọc, không xét bộ/vòng và không đổi hành (vẫn cường hóa); `p50` chi ≤ 85%, nhiễu ±15%, tối đa 1 reroll khi còn ≥ 350g, xét bộ/vòng cơ bản, không đổi hành; `p90` chi ≤ 100%, không nhiễu, chấm điểm đủ bộ/huyền thoại/đổi hành, reroll và thu hồi ngọc.

### 6.3. Cân bằng lối chơi cây kỹ năng (`npm run test:archetypes`, 10 seeds × 30 màn × 2 phái)
- **4 lối chuẩn** (dồn Độc Tôn `-b`, dồn Thiên Quân `-a`, lai Hộ Pháp, cân bằng + đổi 6 ô trước Trùm): 0 chết; trung vị theo seed của từng màn (`p25`, `p50`) trong **60–180s**, `p25 ≤ 168s`; lệch 2 phái ≤ 15%; không lối nào nhanh hơn lối thứ hai quá 12%.
- **2 lối xây sai** (rải 1-1-1; đổ 80% điểm đầu vào Hộ Pháp): 0 chết, mọi trung vị màn ≤ 180s, cả ván chậm hơn lối cân bằng **12–22%**.
- Thời gian `p90` và từng seed riêng lẻ chỉ in để theo dõi (có màn dưới 60s hoặc trên 180s).
- **Trị số chốt:** `hpScale` Trùm M10/15/20/25/30 = `0.86 / 0.93 / 0.66 / 0.48 / 0.543`; hệ số sát thương quái Vùng 3 đầu `0.54`, Vùng 3 cuối `0.49`, Vùng 4 `0.17`; `DPS_single_p50` M1 = 26.

---

## 7. Danh Sách Màn Hình UI/UX & Luồng Trạng Thái

- **Công nghệ UI:** **Preact + CSS** bind vào **View Model thuần TypeScript** (`src/view-models/`), HUD cập nhật **10–15 Hz**, responsive từ **360px** mobile, hỗ trợ gamepad focus ring.
- **State Machine đầy đủ:** `TITLE (⇄ CODEX / SETTINGS) → SECT_SELECT → WAVE_COMBAT (⇄ PAUSE / SETTINGS) → INTERMISSION (PATH_MAP → EVENT_MODAL → SHOP / FORGE / INVENTORY / SKILL_TREE) → WAVE_COMBAT | VICTORY (RESULTS) | GAME_OVER (RESULTS)` (+ `DEBUG_OVERLAY`).

| # | Màn hình / Thành phần | Milestone | Ưu tiên | Chức năng cốt lõi |
| --- | --- | --- | --- | --- |
| 1 | **Title, Chọn Phái (2 phái), Pause, Settings, Game Over** | M2 | **P0** | Luồng vào/thoát ván đầy đủ, chỉnh âm thanh/đồ họa/điều khiển |
| 2 | **HUD trong trận & Cây Kỹ Năng** | M2 | **P0** | HP/Khiên/EXP, tiến độ đợt quái (không timer), 4 chiêu + 2 buff + CD, icon Truyền Thuyết, huy hiệu điểm; màn cây 3×4 & đổi 6 ô mở ở Intermission |
| 3 | **Màn Debug / Sandbox (`src/debug/`)** | M2 | **P0** | Hitbox, telegraph, FPS/draw calls, nhảy wave, bật nhanh 2 phái & test build |
| 4 | **Shared Item Tooltip + Hệ Độ Hiếm 4 bậc** | M3 | **P0** | Màu + khung + góc + tag + icon; khung Truyền Thuyết, set bonus, so sánh xanh/đỏ; mobile nhấn giữ mở / vuốt xuống đóng |
| 5 | **Túi đồ & Trang bị (Inventory)** | M3 | **P0** | Mở từ Shop & Pause; vòng 5 ô Ngũ Hành (`open/closed/locked`), lọc, Mặc/So sánh/Đưa vào Forge |
| 6 | **Cửa hàng (Shop 2 tab)** | M3 | **P1** | Tab **Trang bị & Ngọc** + Tab **Chỉ số (Đan Dược)** hiện `trước → sau` & trần theo vùng; đồ đang mặc có viền độ hiếm |
| 7 | **Lò Rèn (Forge 3 tab)** | M3 | **P1** | **Cường hóa** (theo ô, +8 cộng hưởng), **Khảm ngọc**, **Tái luyện & Đổi hành** (Giữ cũ / Lấy mới) |
| 8 | **Bản đồ đường đi (Path Map) & Popup Biến cố** | M4 | **P1** | 6 ngã rẽ khớp Trùm; Popup Biến cố khóa bấm ra ngoài, ghi rõ Được/Mất |
| 9 | **Màn Kết quả (Results) & Bách Khoa (Codex)** | M6 | **P2** | Thời gian từng màn, DPS từng chiêu, đồ theo độ hiếm, cột mốc meta & bách khoa quái/đồ |

---

## 8. Kiến Trúc Kỹ Thuật (Three.js 3D — Không Fallback Phaser)

- **Stack:** **TypeScript (`strict: true`) + Vite + Vitest + Preact + Three.js (WebGL 2)** + **ESLint (`max-lines: 500`)** + **`dependency-cruiser`** (cấm `contracts/data/rules/sim/view-models/save` import `three` hoặc DOM; `src/save/` nhận `StorageAdapter` qua dependency injection).
- **Render Three.js 3D:** Mô phỏng 2D fixed-step 60Hz trên `XZ` (`1 world unit = 50 su`). Quái dùng `InstancedMesh` + **vertex-shader procedural animation** (kèm bước gắn vertex-mask cho model Tripo) hoặc đa phần `InstancedMesh`; giới hạn **`≤ 3 SkinnedMesh`** cùng lúc (Hero + Song Đao M15). Bóng đổ dùng **1 `InstancedMesh` blob shadow** (cấm shadow map động). Overdraw VFX trong suốt `≤ 3` lớp.
- **Ngưỡng tối ưu M1 (không chuyển engine):** 80 quái + 100 đạn + VFX đạt **≤ 100 draw calls**, **≥ 60 FPS desktop / ≥ 35 FPS mobile** (p95 trên thiết bị thật).
- **Trạng thái, `GearInstance`, RNG & Save:** `applyCommand(state, cmd) → { state, events }`; `GearInstance = { instanceId, defId, slot, rarity, element, sockets, reforgedStat? }` + `slotEnhance`; **6 RNG streams** (`combat, loot, shop, route, event, forge`); **5 khóa save** (`vltk2.meta / settings / codex / history / runInProgress`, `schemaVersion: 1`, `migrateSave`, lưu đủ 6 RNG stream chống F5 reroll, bắt lỗi JSON hỏng & `QuotaExceededError`).

---

## 9. Pipeline Mỹ Thuật, VFX, Âm Thanh (CC0/Tự Tạo) & Bản Quyền

### 9.1. Mỹ thuật & 3D (Mua Tripo Pro ngay trước M5 / T27)
1. **Định hướng thị giác & Prompting:** `gpt-6.3-astra` lập style guide, bộ prompt đồng nhất và review bố cục UI/VFX.
2. **Icon / Texture 2D:** Ưu tiên SVG / procedural canvas trong M1–M4; nếu dùng công cụ sinh ảnh ngoài, bắt buộc miễn phí và có quyền thương mại hợp pháp.
3. **Model 3D (Tripo Pro):** Dùng 200 credits hiện có cho prototype nội bộ; **chỉ nâng gói Tripo Pro (~520k VND / 1 tháng) ngay trước T27 (M5)** khi đã khóa đủ danh sách 20–25+ asset (2 hero, 12 quái, 6 trùm + vật thể môi trường 4 vùng) để không bị hết hạn gói trước lúc cần. Nén `.glb` (Draco/Meshopt), texture KTX2/WebP.

### 9.2. Âm thanh (KHÔNG Suno/ElevenLabs — Chỉ CC0 hoặc Tự Tạo)
- **CẤM TUYỆT ĐỐI mọi gói Suno và ElevenLabs (cả Free lẫn Paid)** cho dự án này.
- **Nguồn hợp lệ mặc định:** **CC0 / Public Domain** (Freesound lọc CC0, OpenGameArt CC0, Kenney Audio CC0) hoặc **tự thu / tự tạo** bằng công cụ mã nguồn mở (LMMS, Audacity, SFXR/Bfxr qua EQ/reverb, WebAudio synth nhiều lớp). *(CC-BY chỉ dùng nếu Phong duyệt thêm màn Credits.)*
- Mọi file âm thanh và biên lai Tripo Pro phải lưu trong `assets-provenance/` và `assets-provenance/ASSETS-LICENSES.md`.

---

## 10. Quy Trình AI & Review Gates
- **Copilot CLI (`v1.0.129`):** `claude-sonnet-5.6` (code, `medium`/`high`), `claude-opus-5.6` (plan/contracts/review, `high`), `gpt-6.3-astra` (visual spec/prompts/review, `medium`/`high`).
- **Cú pháp an toàn:** `-C <dir> --allow-all-tools --deny-tool='shell(git push)' --deny-tool='shell(rm:*)' --deny-tool='write(.env)'` (thêm `--deny-tool='write'` khi review). Dùng `git worktree` riêng cho từng nhánh song song.
- **Review Gate 3 lớp:** (1) CI + `claude-opus-5.6` (`high`, read-only) → (2) Grok Bot kiểm diff + chạy lại test → (3) Phong playtest (xem chi tiết tại `docs/rework-plan.md`).

---

## 11. Ước Tính Ngân Sách
- **Tổng dự toán M0–M6 (33 tickets + reviews + dự phòng 1.3×):** Copilot CLI **~33.000 – 47.000 credits ($330–$470)** + Cursor **~$85–$140** + Tripo Pro **~520k VND ($20)** + Âm thanh **$0**.
- **Phán quyết:** Quỹ **$200 Cursor + $800 Copilot** là **DƯ SỨC**. Đặt AI credits budget = **$0** + **Stop usage when limit reached** trong GitHub Billing.

---

## 12. Các Cột Mốc (Chi tiết đầy đủ ở `docs/rework-plan.md`)
M0 (Chốt SoT & Plan) → M1 (Bootstrap, Contracts, Core Sim/Rules/Save, Balance Bot, Three.js 3D Target + Playable Shell) → M2 (Vertical Slice 10 màn Huyền Lôi) → M3 (Kinh tế 5 sink, Túi đồ/Tooltip, Shop, Forge, 10 Truyền Thuyết) → M4 (Full 30 màn, 4 vùng, 6 Trùm, Liệt Hỏa, 6 ngã rẽ Path Map, 9 Biến cố, 8 affix) → M5 (Tripo Pro 3D + Môi trường, VFX, Âm thanh CC0, Khóa Balance & Mobile FPS) → M6 (Results/Codex, Mobile/Gamepad, QA & Deploy).

---

## 13. Nhật Ký Quyết Định (Decisions Log — Khóa ngày 26/12/2026)

| # | Chủ đề | Quyết định đã khóa của Phong (26/12/2026) | Ghi chú áp dụng |
| --- | --- | --- | --- |
| **D1** | Độ dài ván | **30 màn / 4 vùng / 6 Trùm (~60 phút/ván)** | 30 màn chiến đấu cố định; 6 ngã rẽ khớp lịch Trùm |
| **D2** | Renderer | **Three.js 3D thẳng tiến, KHÔNG fallback Phaser** | Ngưỡng `≤ 100` draw calls & `≥ 60/35 FPS` là mục tiêu tối ưu ở M1 |
| **D3** | Phái & Kỹ năng v2.0 | **2 phái / 16 kỹ năng / 24 biến thể** (Huyền Lôi & Liệt Hỏa; quy mô kỹ năng đã nâng theo D6); phái 3 + Dung Hợp sang **v2.1** | Phủ Ngũ Hành Thổ + Hỏa; cân bằng ≤ 15% theo trung vị cả ván |
| **D4** | Đồng hành / Drone | **Hoãn sang v2.1** | 5 bể tiêu vàng (gồm +6..+8 có cộng hưởng +8 & trần Đan theo vùng) hấp thụ ≥ 90% vàng `p50` |
| **D5** | Chi phí tài sản ngoài | **Chỉ duyệt Tripo Pro (~520k VND, mua ngay trước M5); Cấm mọi gói Suno/ElevenLabs** | Âm thanh mặc định CC0/Public Domain hoặc tự tạo |
| **D6** | Cây kỹ năng & đợt quái (T35–T39) | **12 chiêu/phái, cây 3×4 mở ở 3/6/10 điểm, chỉ cộng ở Intermission, không tẩy điểm; đợt quái 5/4/3/1 (Swarm/Standard/Elite/Trùm)** | Thay quy mô kỹ năng của D3 |

---

## Nhật Ký Rà Soát (Review Log)
- **28/12/2026 (v1.4 → v1.5) — T39:** Thêm kiểm toán 6 lối chơi (§6.3); chỉnh trị số chiêu, `hpScale` Trùm M10–M25 và sát thương quái Vùng 3–4 (chi tiết ở `docs/content-spec.md` §10).
- **26/12/2026 (v1.0 → v1.1):** Opus (`claude-opus-5.5`, `high`) tốn **87.04 credits (~$0.87)** — xử lý 10 Critical + Major/Minor.
- **26/12/2026 (v1.1 → v1.2):** Khóa D1–D5 từ Phong; chạy Opus (`claude-opus-5.6`, `high`) trên cả GDD v1.2 & `rework-plan.md` tốn **92.19 credits (~$0.92)** — đã áp dụng toàn bộ 7 Critical + 12 Major + 8 Minor (nội suy Power Curve, thông số hero/EXP, 6 ngã rẽ khớp Trùm, sát thương gốc theo vùng, cộng hưởng +8 & trần Đan theo vùng, cấm mọi gói Suno/ElevenLabs, `≤ 3 SkinnedMesh`, `StorageAdapter` cho `save`, và bổ sung `T09b` Playable Shell).
- **27/12/2026 (v1.3 → v1.4) — T25a:** Bỏ trang bị mô phỏng khỏi campaign cân bằng; Huyền Lôi chạy trang bị thật cả 30 màn (M30 Trùm giáp 32 giữ nguyên; giá trị trang bị, ngân sách 11.895g và `ENHANCE_STEPS` không đổi).
  - **Mốc `DPS_single_p50` (M1/5/10/15/20/25/30):** `18/42/115/260/490/820/1250` → `24/90/185/300/420/560/720`. Mốc cuối thấp hơn đề xuất khởi điểm `350/590/920/1350` vì bot đo được hiếm khi mua trên đồ Thường/Tốt.
  - **HP V1:** Bầy M1 `0,85 → 0,95`; Chuẩn M2 `1,75`, M3–4 `1,2`; Trùm M5 `1,16`, Trùm M10 `0,85 → 1,05`.
  - **HP V2–V4:** Màn thường M24–29: Bầy `0,5 → 0,43`, Chuẩn `0,75 → 0,65`, Tinh Anh `0,6 → 0,52`; Trùm M20 `1 → 0,62`, M25 `1 → 0,48`, M30 `0,9376 → 0,58` (HP M30 = 55.228).
  - **Hệ số sát thương quái:** M11–14 Bầy `0,8`, Chuẩn/Tinh Anh `0,92`; M16–19 `0,6`; M21–23 `0,55`; M24–29 `0,18`; Trùm M15/20/25/30 `0,6/0,24/0,18/0,25`.
  - **Bot:** 3 hồ sơ mua sắm ở §6.2; điểm sinh tồn khi chấm trang bị `0,25 → 2`.
  - **Còn treo:** Liệt Hỏa (T25b) chưa cân bằng lại theo mốc mới.
- **26/12/2026 (v1.2 → v1.3) — T14b:** Khóa trị số T17/T18: *Cán Long Văn* (2 đòn @30%, CD 2,5s), *Ủng Cưỡi Gió* CD 5s, *Đoạn Hồn Đao* thêm tag `nova`, giá và mức cường hóa mới (2.850g, +52%/ô), cộng hưởng +8 theo ô, *Lực Đan*/*Tốc Đan* 120g, đồ Hiếm 1/2 lỗ theo vùng, đổi hành ≤ 3 và tái luyện ≤ 5 lần/món, choáng `shieldBreak` trần 0,8s, màu độ hiếm mới. Tuning màn M1, M8, M9, M10. HP Trùm M10 chỉnh hệ số 0,88 → 0,85: ở 0,88, `npm run test:balance -- --full` trượt vì hero chết ở M10 (p25, seed 1).
