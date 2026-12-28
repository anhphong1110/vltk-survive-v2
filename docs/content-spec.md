# VLTK-Survive v2 — Đặc Tả Nội Dung v2.1 (T11, T14b)
> Nguồn: `docs/GDD-source-of-truth.md` v1.3 (thắng khi mâu thuẫn). ID lấy nguyên văn từ `src/contracts/*`.
> Kiểu và validator: `src/data/schema.ts`. Người dùng: T12, T13, T14, T17, T21, T22, T23, T24, T25.

## 0. Cách đọc
- **Khóa:** ID, tag, hành, số lượng, cấu trúc pha, luật kích hoạt và mọi trị số trong file. Ticket sau chép nguyên, không tự đổi.
- **`[Đề xuất]`:** mọi trị số không nằm sẵn trong contract. Chỉ T25 được chỉnh, bằng dữ liệu bot, và phải sửa cả file này. Các bảng ghi "tham chiếu" được tính ra từ trị số gốc, không phải dữ liệu để chép.
- Số lượng: 2 phái · 12 chiêu chủ động · 4 buff · 24 biến thể · 12 quái · 8 affix · 6 Trùm · 9 Biến cố · 6 ngã rẽ · 28 mẫu đồ · 2 bộ · 10 Truyền Thuyết · 16 Bí Kíp · 5 Đan Dược · 5 Bảo vật.

### 0.1. Đơn vị và công thức
- Khoảng cách tính bằng `su`, tốc độ `su/s`, góc `rad`, tỉ lệ dạng `0..1` trong dữ liệu (file này in ra %).
- Cột "Lv1 / 2 / 3" và "Lv4 / 5 / 6" là sát thương một đòn/tick: `(baseDamage + damagePerLevel × (lv − 1)) × damageMultiplier của biến thể`. Với `zone`, `orbit`, hào quang: đó là sát thương **mỗi tick**; với `projectile`: **mỗi đạn**.
- `@x%` = phần trăm của sát thương một đòn/tick của chính lần thi triển đó.
- Các nguồn `damagePct` cộng dồn với nhau; buff, khắc hành, giáp, chí mạng nhân riêng. `tagDamage` của nhiều tag khớp cùng một đòn được cộng, mỗi tag một lần.
- Tốc đánh chỉ rút cooldown và 3 pha của hero. Không gì rút được thời gian telegraph của quái.
- Bán kính < 60 su: +20% phá giáp, không falloff; 60–90: falloff; > 90: falloff và chịu `tanKhi`. `chain` và xuyên falloff theo thứ tự trúng.
- Sát thương quái: `enemyBaseDamage(w) × hệ số hình thái × damageMultiplier của đòn`. Tốc quái: `moveSpeed × speedScale(w)`.
- `anchor: self` đặt hình ở quái (`cone`, `line` khóa hướng về hero khi bắt đầu báo); `target` đặt ở vị trí hero lúc từng dấu xuất hiện.

## 1. Hai môn phái (T12, T21)
Mỗi phái mở đầu bằng chiêu 1 trong bảng. Tối đa 4 chiêu + 2 buff, Lv6. Chiêu tự thi triển về quái gần nhất trong tầm; buff do người chơi kích.

### 1.1. Huyền Lôi Tông · `huyenLoi` · Trương Cổ · Thổ (`tho`)
| ID | Tên | Tag gốc | windup / active / recovery | CD | Tầm | `aoeRadius` | Lv1 / 2 / 3 (+/cấp) | Cách đánh | Hiệu ứng | DPS Lv1 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `lienLoi` | Liên Lôi | `chain` `element` | 0.1 / 0.05 / 0.1 | 0.9s | 320 | `null` | 22 / 30 / 38 (+8) | 4 lượt nảy, nảy ≤ 180 su, tối đa 1 đòn/mục tiêu | — | 24.4 |
| `loiTrong` | Lôi Trống | `nova` `aoe` `element` | 0.2 / 0.4 / 0.15 | 2.5s | 90 | 110 | 34 / 46 / 58 (+12) | nova r110 | choáng 0.35s | 13.6 |
| `tranPhu` | Trấn Phù | `zone` `aoe` `element` | 0.25 / 0.1 / 0.15 | 5s | 300 | 85 | 13 / 18.2 / 23.4 (+5.2) | vùng r85, 3s, tick 0.5s | chậm còn ×0.7 trong 0.6s | 15.6 |
| `thienTeTanLoi` | Thiên Tế Tấn Lôi | `strike` `single` `element` | 0.35 / 0.4 / 0.2 | 3.2s | 360 | 50 | 76 / 102 / 128 (+26) | 1 đòn r50 | — | 23.8 |
| `loiKiemTran` | Lôi Kiếm Trận | `orbit` `multi-hit` `element` | 0.15 / 0.1 / 0.15 | 6s | 110 | 28 | 14 / 19 / 24 (+5) | 3 kiếm r28, quỹ đạo 90 su, 4s, tick 0.5s | — | 18.7 |
| `lietDiaChan` | Liệt Địa Chấn | `cone` `aoe` `element` | 0.3 / 0.4 / 0.2 | 3.6s | 180 | 190 | 72 / 97 / 122 (+25) | quạt 190 su, nửa góc 0.61 rad (35°) | chậm còn ×0.65 trong 1.2s | 20 |

**Biến thể Lv4** (chọn 1, giữ tới Lv6; thay hẳn tag, cách đánh và hiệu ứng gốc):

| ID | Tên | Tag thay thế | Hệ số | Lv4 / 5 / 6 | Cách đánh | Hiệu ứng | DPS Lv4 → 6 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `lienLoi-a` | Vạn Lôi Liên Hoàn | `chain` `element` `aoe` | ×0.9 | 41.4 / 48.6 / 55.8 | 8 lượt nảy, nảy ≤ 200 su, tối đa 1 đòn/mục tiêu | — | 46 → 62 |
| `lienLoi-b` | Hồi Lôi Kích | `chain` `element` `multi-hit` `single` | ×0.55 | 25.3 / 29.7 / 34.1 | 5 lượt nảy, nảy ≤ 180 su, tối đa 3 đòn/mục tiêu | — | 84 → 114 |
| `loiTrong-a` | Tam Trùng Lôi Cổ | `nova` `aoe` `multi-hit` `element` | ×0.5 | 35 / 41 / 47 | 3 nova r95/130/165, cách 0.18s | choáng 0.35s | 42 → 56 |
| `loiTrong-b` | Trấn Tâm Cổ | `nova` `single` `element` | ×1.6 | 112 / 131.2 / 150.4 | nova r90 | choáng 1s | 45 → 60 |
| `tranPhu-a` | Dẫn Lôi Phù | `zone` `aoe` `element` | ×1.15 | 32.9 / 38.9 / 44.9 | vùng r110, 3.5s, tick 0.5s | kéo về tâm 90 su/s; chậm còn ×0.7 trong 0.6s | 46 → 63 |
| `tranPhu-b` | Bạo Ấn Phù | `zone` `single` `element` | ×1 | 28.6 / 33.8 / 39 | vùng r85, 3s, tick 0.5s | chậm còn ×0.7 trong 0.6s; nổ r58 @400% khi hết thời gian | 57 → 78 |
| `thienTeTanLoi-a` | Tam Tiêu Lôi | `strike` `aoe` `element` | ×0.6 | 92.4 / 108 / 123.6 | 3 đòn r58, cách 0.18s, 3 mục tiêu khác nhau | — | 29 → 39 |
| `thienTeTanLoi-b` | Cửu Thiên Đoạn | `strike` `single` `element` | ×1.15 | 177.1 / 207 / 236.9 | 1 đòn r50 | mục tiêu ≤ 30% HP nhận ×1.4; choáng 0.5s | 55 → 74 |
| `loiKiemTran-a` | Ngũ Kiếm Lôi Trận | `orbit` `multi-hit` `aoe` `element` | ×1 | 29 / 34 / 39 | 5 kiếm r32, quỹ đạo 105 su, 4.5s, tick 0.35s | — | 63 → 85 |
| `loiKiemTran-b` | Quy Kiếm Bạo | `orbit` `multi-hit` `single` `element` | ×1.2 | 34.8 / 40.8 / 46.8 | 3 kiếm r28, quỹ đạo 90 su, 4s, tick 0.5s | nổ r58 @300% khi hết thời gian | 64 → 86 |
| `lietDiaChan-a` | Băng Sơn Liệt Địa | `cone` `aoe` `element` | ×1.1 | 161.7 / 189.2 / 216.7 | quạt 220 su, nửa góc 1.05 rad (60°) | choáng 0.6s | 45 → 60 |
| `lietDiaChan-b` | Địa Mạch Tam Chấn | `cone` `multi-hit` `single` `element` | ×0.55 | 80.9 / 94.6 / 108.4 | quạt 260 su, nửa góc 0.26 rad (15°), 3 đòn cách 0.18s | chậm còn ×0.65 trong 1.2s | 67 → 90 |

**2 Buff** (không có biến thể Lv4):

| ID | Tên | Vai trò | Tag | CD / kéo dài | Lv1 | Mỗi cấp | Lv6 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `hoTheLoiCuong` | Hộ Thể Lôi Cương | `defense` | `nova` `aoe` `element` | 14s / 5s | +15% `damageReductionPct`, hào quang r85 tick 0.5s 6, khiên 18% Max HP | +2% `damageReductionPct`, +2.5/tick | +25% `damageReductionPct`, hào quang r85 tick 0.5s 18.5, khiên 18% Max HP |
| `danLoiQuyNguyen` | Dẫn Lôi Quy Nguyên | `offense` | `element` | 16s / 6s | +6% `damagePct`, +8% `attackSpeedPct` | +1.5% `damagePct`, +1.5% `attackSpeedPct` | +13.5% `damagePct`, +15.5% `attackSpeedPct` |

Ghi chú: `lienLoi-b` nảy qua lại; khi chỉ còn một mục tiêu thì nảy lại chính nó tới `maxHitsPerTarget`. `tranPhu-a` không kéo Trùm. `loiKiemTran` xoay 1 vòng/1.6s, mỗi mục tiêu nhận tối đa 1 đòn mỗi tick. Choáng và chậm lên Trùm chỉ còn 30% thời lượng.

### 1.2. Liệt Hỏa Đường · `lietHoa` · Tô Yến · Hỏa (`hoa`) · mở khi hạ `traiChuHacLam`
| ID | Tên | Tag gốc | windup / active / recovery | CD | Tầm | `aoeRadius` | Lv1 / 2 / 3 (+/cấp) | Cách đánh | Hiệu ứng | DPS Lv1 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `hoaTienLienChau` | Hỏa Tiễn Liên Châu | `projectile` `multi-hit` `pierce` `single` `element` | 0.08 / 0.14 / 0.22 | 1s | 400 | `null` | 9.8 / 12.4 / 15 (+2.6) | 3 đạn cách 0.03s, tỏa 0.08 rad, 620 su/s, r14, xa 460 su, xuyên 1 | — | 29.4 |
| `phiDaoHoiToan` | Phi Đao Hồi Toàn | `boomerang` `pierce` `element` | 0.12 / 0.1 / 0.12 | 2.2s | 280 | `null` | 25 / 32.6 / 40.2 (+7.6) | 1 đao, tỏa 0 rad, 560 su/s, r20, xa 300 su, xuyên 7/lượt | — | 22.7 |
| `viemBocTram` | Viêm Bộc Trảm | `strike` `multi-hit` `single` `element` | 0.15 / 0.25 / 0.15 | 1.6s | 180 | 55 | 20 / 26.8 / 33.6 (+6.8) | 2 đòn r55, cách 0.18s, cùng 1 mục tiêu | — | 25 |
| `hoaVuManThien` | Hỏa Vũ Mãn Thiên | `zone` `aoe` `element` | 0.3 / 0.1 / 0.2 | 5.5s | 340 | 120 | 9 / 11.3 / 13.6 (+2.3) | vùng r120, 2.5s, tick 0.25s | — | 16.4 |
| `xichViemXung` | Xích Viêm Xung | `dash` `pierce` `aoe` `element` | 0.12 / 0.35 / 0.13 | 3s | 200 | `null` | 82 / 94.8 / 107.6 (+12.8) | xung 220 su, nửa rộng 26 su, 1 lượt | — | 27.3 |
| `phuongHoangNietBan` | Phượng Hoàng Niết Bàn | `strike` `single` `element` | 0.5 / 0.15 / 0.35 | 8s | 300 | 58 | 215 / 290 / 365 (+75) | 1 đòn r58 | — | 26.9 |

**Biến thể Lv4** (chọn 1, giữ tới Lv6; thay hẳn tag, cách đánh và hiệu ứng gốc):

| ID | Tên | Tag thay thế | Hệ số | Lv4 / 5 / 6 | Cách đánh | Hiệu ứng | DPS Lv4 → 6 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `hoaTienLienChau-a` | Xuyên Vân Tiễn | `projectile` `multi-hit` `pierce` `aoe` `element` | ×1 | 17.6 / 20.2 / 22.8 | 3 đạn cách 0.03s, tỏa 0.3 rad, 680 su/s, r16, xa 520 su, xuyên 3 | — | 53 → 68 |
| `hoaTienLienChau-b` | Ngũ Tiễn Tụ Hỏa | `projectile` `multi-hit` `single` `element` | ×0.95 | 16.7 / 19.2 / 21.7 | 5 đạn cách 0.02s, tỏa 0.04 rad, 680 su/s, r14, xa 460 su, xuyên 0 | — | 84 → 108 |
| `phiDaoHoiToan-a` | Tam Yến Hồi Sào | `boomerang` `pierce` `aoe` `element` | ×0.75 | 35.9 / 41.6 / 47.3 | 3 đao, tỏa 1.6 rad, 560 su/s, r20, xa 300 su, xuyên 7/lượt | — | 33 → 43 |
| `phiDaoHoiToan-b` | Huyền Đao Trụ Hỏa | `boomerang` `pierce` `multi-hit` `single` `element` | ×0.6 | 28.7 / 33.2 / 37.8 | 1 đao, tỏa 0 rad, 560 su/s, r26, xa 300 su, xuyên 7/lượt, treo ở đỉnh 3 đòn mỗi 0.15s | — | 65 → 86 |
| `viemBocTram-a` | Bộc Liệt Trảm | `strike` `multi-hit` `aoe` `element` | ×1 | 40.4 / 47.2 / 54 | 2 đòn r70, cách 0.18s, cùng 1 mục tiêu | nổ r90 @100% khi hạ mục tiêu | 51 → 68 |
| `viemBocTram-b` | Tuyệt Mệnh Trảm | `strike` `multi-hit` `single` `element` | ×1.3 | 52.5 / 61.4 / 70.2 | 2 đòn r50, cách 0.18s, cùng 1 mục tiêu | mục tiêu ≤ 35% HP nhận ×1.35 | 66 → 88 |
| `hoaVuManThien-a` | Liêu Nguyên Hỏa Vũ | `zone` `aoe` `element` | ×0.95 | 15.1 / 17.3 / 19.5 | vùng r140, 3s, tick 0.25s | lửa đất r140, 2s, tick 0.5s gây 8.4 / 9.9 / 11.4 | 39 → 51 |
| `hoaVuManThien-b` | Tụ Hỏa Vũ | `zone` `single` `multi-hit` `element` | ×1.65 | 26.2 / 30 / 33.8 | vùng r58, 2.5s, tick 0.25s | — | 48 → 62 |
| `xichViemXung-a` | Hỏa Lộ | `dash` `pierce` `aoe` `zone` `element` | ×1 | 120.4 / 133.2 / 146 | xung 260 su, nửa rộng 34 su, 1 lượt, vệt lửa 2.5s tick 0.5s gây 13.9 / 16.2 / 18.6 | — | 63 → 80 |
| `xichViemXung-b` | Song Xung Phá | `dash` `pierce` `multi-hit` `single` `element` | ×0.8 | 96.3 / 106.6 / 116.8 | xung 220 su, nửa rộng 26 su, 2 lượt cách 0.3s | — | 64 → 78 |
| `phuongHoangNietBan-a` | Phượng Vũ Cửu Thiên | `strike` `aoe` `element` | ×0.83 | 365.2 / 427.5 / 489.7 | 1 đòn r130 | lửa đất r110, 2s, tick 0.5s gây 29.2 / 34.2 / 39.2 | 60 → 81 |
| `phuongHoangNietBan-b` | Niết Bàn Trùng Sinh | `strike` `single` `element` | ×1.42 | 624.8 / 731.3 / 837.8 | 1 đòn r58 | mục tiêu ≤ 30% HP nhận ×1.4; hồi 4% Max HP khi kết liễu (≤ 1/lần) | 78 → 105 |

**2 Buff** (không có biến thể Lv4):

| ID | Tên | Vai trò | Tag | CD / kéo dài | Lv1 | Mỗi cấp | Lv6 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `phanThanQuyet` | Phần Thân Quyết | `defense` | `nova` `aoe` `element` | 12s / 6s | +8% `moveSpeedPct`, +18% `damageReductionPct`, hào quang r120 tick 0.5s 7, khiên 15% Max HP | +1% `moveSpeedPct`, +2% `damageReductionPct`, +2.8/tick | +13% `moveSpeedPct`, +28% `damageReductionPct`, hào quang r120 tick 0.5s 21, khiên 15% Max HP |
| `nhienHuyetCong` | Nhiên Huyết Công | `offense` | `element` | 16s / 6s | +12% `damagePct`, trả 4% HP hiện tại | +2.5% `damagePct` | +24.5% `damagePct`, trả 4% HP hiện tại |

Ghi chú: "lửa đất" và vệt lửa là `field` của sim. `xichViemXung` là **phân thân lửa** xung theo hướng mục tiêu, hero không đổi vị trí, vì `SimContext.hero` chỉ đọc. `phiDaoHoiToan` đánh mỗi mục tiêu tối đa 1 lần lượt đi và 1 lần lượt về. `nhienHuyetCong` không thể hạ hero dưới 1 HP. Lửa đất và vệt lửa gây **sát thương cố định mỗi nhịp**, không nhân `@%`. Khi tự động ngắm, đạn, phi đao và phân thân lửa nhắm từ vị trí hiện tại của hero tới điểm mục tiêu của lần ra chiêu; khi ngắm tay, đạn đi theo hướng đang giữ tại lúc bắn, dù hero di chuyển. Đòn `strike` bán kính ≥ 60 su giảm sát thương theo số mục tiêu (GDD), xếp theo khoảng cách tới điểm đánh rồi tới uid.

### 1.3. So sánh hai phái
Cột DPS ở hai bảng trên là DPS thô lên **một** mục tiêu khi trúng đủ đòn (tham chiếu), chưa tính đồ, giáp, chí mạng, kết liễu. Bốn chiêu mạnh nhất ở Lv6: Huyền Lôi **381**, Liệt Hỏa **≈ 382** (lệch ≈ 0.3%). DPS đo bằng sim trên một mục tiêu còn chênh nhiều hơn, xem mục 10.

## 2. Quái thường (T13, T23)
HP không ghi cứng: sim chia `WaveHP` theo `hpWeight`, nên đổi trọng số không làm lệch tổng HP màn. Cột "Chạm" là hệ số sát thương va chạm. Đòn của quái xuất hiện ở M1–5 báo tối thiểu **0.75s** (`MIN_EARLY_TELEGRAPH_SECONDS`), validator chặn mọi vi phạm.

### 2.1. Vùng 1–2 — 6 chủng (T13)
| ID | Tên | `archetype` | Màn | Hành | r | Tốc | Giáp | `hpWeight` | `spawnWeight` | XP | Chạm | Cự ly giữ | Hành vi |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `enemy:cuocPhi` | Cước Phỉ | `chaser` | V1: M1–7 | `tho` | 16 | 110 | 0 | 1 | 10 | 2 | ×0.6 | — | Áp sát theo đường thẳng, dừng khi vào tầm 46 su, hạ vai rồi đấm quạt trước mặt; khóa hướng ngay lúc bắt đầu báo đòn. |
| `enemy:noTruc` | Nỏ Trúc | `ranged` | V1: M2–7 | `kim` | 15 | 85 | 0 | 0.8 | 3 | 3 | ×0.4 | 300 | Giữ cự ly 300 su, lùi khi hero dưới 200 su; ngắm một đường thẳng, khóa hướng ngay lúc bắt đầu báo đòn. |
| `enemy:thietGiac` | Thiết Giác | `charger` | V1: M3–7 | `kim` | 20 | 95 | 8 | 1.6 | 3 | 4 | ×0.8 | — | Đi bộ tới 240 su, ghìm đầu rồi lao thẳng theo hướng đã khóa; lao xong đứng choáng trong thời gian hồi. |
| `enemy:dangDong` | Đăng Đồng | `bomber` | V2: M8–14 | `hoa` | 15 | 135 | 0 | 0.7 | 4 | 5 | ×0.3 | — | Chạy thẳng tới hero; vào 55 su thì đứng lại, sáng bấc rồi nổ và tự chết. Hạ trước khi nổ thì không gây sát thương. |
| `enemy:monVe` | Môn Vệ | `guardian` | V2: M8–14 | `moc` | 22 | 72 | 25 | 1.8 | 4 | 8 | ×0.7 | — | Tiến chậm chắn trước đồng đội; giương khiên giảm 35% sát thương nhận trong 2s, không đánh khi đang thủ. |
| `enemy:tanSu` | Tán Sư | `caster` | V2: M9–14 | `moc` | 16 | 78 | 4 | 1.1 | 2.5 | 7 | ×0.4 | 320 | Giữ cự ly 320 su; đánh dấu vị trí hero, bung bẫy độc rồi để lại vùng độc 2.5s buộc hero đổi chỗ. |

| Quái | Đòn | Tầm / CD / hồi | Telegraph | Hệ số | Thi hành |
| --- | --- | --- | --- | --- | --- |
| `enemy:cuocPhi` | `songQuyen` Song Quyền | 46 / 1.6s / 0.3s | `cone 60 su, ±0.7 rad` **0.8s**, `self` | ×1 | đánh theo hình báo |
| `enemy:noTruc` | `tenTruc` Tên Trúc | 360 / 3.2s / 0.4s | `line 360 × ±8` **0.8s**, `self` | ×0.9 | 1 đạn, tỏa 0 rad, 340 su/s, r8, xa 420 su |
| `enemy:thietGiac` | `hucGiac` Húc Giác | 240 / 4.5s / 0.8s | `line 260 × ±22` **0.9s**, `self` | ×1.4 | lao 260 su @620 su/s |
| `enemy:dangDong` | `tuBao` Tự Bạo | 55 / 3s / 0.1s | `circle r85` **0.75s**, `self` | ×1.6 | nổ rồi tự chết |
| `enemy:monVe` | `dayThuan` Đẩy Thuẫn | 70 / 3.2s / 0.5s | `cone 90 su, ±0.6 rad` **0.8s**, `self` | ×1.2 | đánh theo hình báo |
| `enemy:monVe` | `thuThuan` Thủ Thuẫn | 260 / 7s / 0.2s | `circle r24` **0.6s**, `self` | ×0 | giảm 35% sát thương nhận, 2s |
| `enemy:tanSu` | `docTan` Độc Tán | 380 / 5s / 0.6s | `circle r70` **0.95s**, `target` | ×0.9 | đòn + vùng r70 2.5s, tick 0.5s ×0.25 |

### 2.2. Vùng 3–4 — 6 chủng (T23)
| ID | Tên | `archetype` | Màn | Hành | r | Tốc | Giáp | `hpWeight` | `spawnWeight` | XP | Chạm | Cự ly giữ | Hành vi |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `enemy:tuyetLang` | Tuyết Lang | `chaser` | V3: M16–23 | `thuy` | 15 | 165 | 5 | 0.9 | 9 | 10 | ×0.6 | — | Chạy vòng cung áp sát theo bầy, vồ ngắn 120 su rồi lùi nửa giây. |
| `enemy:thuongBang` | Thương Băng | `charger` | V3: M17–23 | `kim` | 18 | 110 | 20 | 1.6 | 3 | 16 | ×0.8 | — | Hạ thương khóa hướng rồi xung phong xuyên đội hình; bị choáng sẽ hủy xung phong. |
| `enemy:hanVu` | Hàn Vu | `caster` | V3: M18–23 | `thuy` | 16 | 82 | 10 | 1.2 | 2.5 | 16 | ×0.4 | 340 | Giữ cự ly 340 su; gọi 3 trụ băng nối tiếp, mỗi trụ nhắm lại vị trí hiện tại của hero. |
| `enemy:hoaBinh` | Hỏa Bình | `bomber` | V4: M24–29 | `hoa` | 18 | 140 | 10 | 0.9 | 3.5 | 18 | ×0.3 | — | Như Đăng Đồng nhưng bán kính nổ 105 su và chạy nhanh hơn. |
| `enemy:thachMon` | Thạch Môn | `guardian` | V4: M24–29 | `kim` | 24 | 78 | 45 | 2 | 3.5 | 26 | ×0.8 | — | Ép góc bằng cú dập trụ quanh thân; khép trụ giảm 50% sát thương nhận trong 2s. |
| `enemy:voNhan` | Vô Nhãn | `ranged` | V4: M25–29 | `tho` | 16 | 88 | 12 | 1 | 3 | 21 | ×0.4 | 330 | Giữ cự ly 330 su, ném 3 ấn đá tỏa quạt; khe giữa hai ấn đủ rộng để lách. |

| Quái | Đòn | Tầm / CD / hồi | Telegraph | Hệ số | Thi hành |
| --- | --- | --- | --- | --- | --- |
| `enemy:tuyetLang` | `voMoi` Vồ Mồi | 110 / 2.6s / 0.4s | `line 120 × ±18` **0.55s**, `self` | ×1 | lao 120 su @560 su/s |
| `enemy:thuongBang` | `xungThuong` Xung Thương | 300 / 4.8s / 0.7s | `line 320 × ±20` **0.75s**, `self` | ×1.5 | lao 320 su @720 su/s |
| `enemy:hanVu` | `bangTram` Băng Trâm | 420 / 5.2s / 0.6s | `circle r58` **0.85s**, `target`, 3 dấu cách 0.25s | ×0.9 | đánh theo hình báo |
| `enemy:hoaBinh` | `noBinh` Nổ Bình | 65 / 3s / 0.1s | `circle r105` **0.7s**, `self` | ×1.7 | nổ rồi tự chết, để lại vũng dầu cháy r85 tồn tại 2.5s, gây ×0.25 mỗi 0.5s |
| `enemy:thachMon` | `hopTru` Hợp Trụ | 90 / 4.5s / 0.8s | `circle r110` **0.9s**, `self` | ×1.5 | đánh theo hình báo |
| `enemy:thachMon` | `beMon` Bế Môn | 280 / 8s / 0.2s | `circle r26` **0.6s**, `self` | ×0 | giảm 50% sát thương nhận, 2s |
| `enemy:voNhan` | `tamAn` Tam Ấn | 380 / 3.6s / 0.5s | `cone 380 su, ±0.28 rad` **0.7s**, `self` | ×0.8 | 3 đạn, tỏa 0.5 rad, 380 su/s, r10, xa 460 su |

### 2.3. HP và sát thương (tham chiếu, trước `WAVE_TUNINGS`)
HP một con ≈ HP trung bình × `hpWeight` ÷ trọng số trung bình của bể quái màn đó.

| Màn | HP TB swarm / standard / elite | Hệ số ×`hpWeight` của chủng | Sát thương swarm / standard / elite |
| --- | --- | --- | --- |
| 1 | 35 / — / — | ÷ 1 | 9 / — / — |
| 8 | 156 / 222 / 497 | ÷ 1.25 | 19.7 / 26.3 / 35.5 |
| 16 | 620 / 877 / 1881 | ÷ 0.9 | 40.2 / 53.6 / 72.3 |
| 23 | 1434 / 2041 / 4152 | ÷ 1.1 | 47.7 / 63.6 / 85.9 |
| 29 | 2521 / 3588 / 7173 | ÷ 1.31 | 81.4 / 108.6 / 146.6 |

### 2.4. 8 Affix Tinh Anh (T22)
Chỉ rơi vào hình thái `elite`. Rút không lặp theo `spawnWeight` từ `affixPool` của màn; số affix mỗi con theo `eliteAffixRange(w)`.

Cặp cấm: `tanKhi` + `hoGiap`; tối đa 1 affix vùng trong {`hoaHoan`, `hanSuong`, `phanChan`}; quái `bomber` (`dangDong`, `hoaBinh`) không nhận `phanTach`.

| ID | Tên | Từ màn | Trọng số | Tham số | Luật |
| --- | --- | --- | --- | --- | --- |
| `tanKhi` | Tản Khí | 3 | 1 | `aoeRadius > 90` → sát thương nhận ×0.78 | Đòn có aoeRadius > 90 su chỉ gây 78% sát thương lên con này. `resolveDamage` đã tính sẵn, behavior không nhân lần nữa. |
| `hoGiap` | Hộ Giáp | 3 | 1 | giáp +30 | Cộng thẳng giáp lúc sinh; đòn hẹp < 60 su vẫn hưởng +20% phá giáp. |
| `tocHanh` | Tốc Hành | 3 | 1 | tốc chạy ×1.35, CD đòn ×0.8 | Chạy nhanh hơn và rút ngắn hồi đòn; không rút ngắn thời gian báo đòn. |
| `phanTach` | Phân Tách | 8 | 0.8 | 2 con, HP 20% mẹ, r ×0.75, sát thương ×0.6 | Chết thì sinh 2 quái con cùng chủng, không affix, không XP/vàng, countsTowardWave = 0. Pool đầy thì bỏ phần dư. |
| `hoaHoan` | Hỏa Hoạn | 8 | 1 | `ring 50–130` **0.9s**, `self`, CD 6s, ×0.8 | Theo chu kỳ, bùng vòng lửa quanh thân; đứng sát trong lõi hoặc ngoài vòng đều an toàn. |
| `lienKet` | Liên Kết | 11 | 0.8 | nối ≤ 260 su, chuyển 30% | Nối với tinh anh gần nhất trong tầm chưa có mối nối thành một cặp hai chiều; mỗi con chuyển 30% sát thương nhận (không tính phần dư) sang bạn nối. Bạn chết hoặc quá tầm thì đứt. Chưa có bạn thì không tác dụng. |
| `hanSuong` | Hàn Sương | 16 | 1 | `circle r75` **0.9s**, `target`, CD 7s, vùng 3s tick 0.5s ×0.25 | Đánh dấu chỗ hero rồi để lại vùng sương gây sát thương theo tick. Không làm chậm hero vì contract chưa có kênh này. |
| `phanChan` | Phản Chấn | 16 | 0.8 | mất ≥ 15% trong 1s → `circle r110` **0.8s**, `self`, CD 5s, ×0.9 | Mất từ 15% Max HP trong 1s thì tích chấn, báo rồi dội vòng quanh thân. Không phản sát thương tức thời. |

## 3. Sáu Trùm (T13: M5, M10 · T23: M15–M30)
- HP lấy từ `waveHp(w, "boss")`; M15 chia đều hai thân.
- Mỗi Trùm có 2–3 pha. Trùm hai thân phải có ít nhất một đòn cho mỗi thân ở mọi pha.
- Đòn chọn theo thứ tự trong `attackIds`, bỏ qua đòn đang hồi hoặc ngoài tầm. Mỗi thân chỉ chạy một đòn một lúc.
- Chạm ngưỡng HP thì hủy đòn đang báo, đứng yên trong thời gian chuyển pha và **vẫn nhận sát thương**; hết chuyển pha mới ra đòn mới. Mỗi ngưỡng chỉ kích một lần, một cú đánh vượt hai ngưỡng thì vào thẳng pha sau cùng.

Cột HP và "Sát thương gốc" là tham chiếu trước `WAVE_TUNINGS`.

| Màn | ID | Tên | Hành | HP | r | Tốc | Giáp | Chạm | XP | Sát thương gốc | Ghi chú trận |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| M5 | `traiChuHacLam` | Trại Chủ Hắc Lâm | `tho` | 3767 | 40 | 95 | 10 | ×0.8 | 260 | 14.2 | Bài học telegraph: quạt → vạch → vòng tròn dập đất khi vào P2. Không có đòn nào báo dưới 0.75s. |
| M10 | `hongDangNuongTu` | Hồng Đăng Nương Tử | `hoa` | 11294 | 36 | 120 | 12 | ×0.7 | 540 | 28.2 | Đèn rơi ép di chuyển liên tục; `vongDang` an toàn cả trong lõi lẫn ngoài vành. Quái gọi thêm không tính vào tiến độ màn. |
| M15 | `songDaoHuynhDe` | Song Đao Huynh Đệ | `kim` / `thuy` (thân 0 / 1) | 2 thân × 13874 (tổng 27747) | 34 | 125 | 18 | ×0.7 | 480/thân | 32.6 | Hai thân có HP, pha và cooldown riêng. Hai thân không bắt đầu telegraph cách nhau dưới 0.4s. Khi một thân chết, thân còn lại nhận `partnerEnrage` (tốc ×1.2, sát thương ×1.15, CD ×0.8) tới hết trận; `dmgScale` 1.63; màn chỉ xong khi cả hai chết. |
| M20 | `hanBangTruongLao` | Hàn Băng Trưởng Lão | `thuy` | 56463 | 38 | 90 | 30 | ×0.7 | 1500 | 59.5 | Vạch và vành xen kẽ: đứng xa tránh vành, bước ngang tránh vạch. Vùng băng gây sát thương, không làm chậm hero. `dmgScale` 1.86. |
| M25 | `huyetMaTuongQuan` | Huyết Ma Tướng Quân | `hoa` | 101467 | 44 | 125 | 38 | ×0.9 | 2200 | 99.8 | Trùm áp sát: xung trận nối quạt. P3 thêm `luyenNguc`, chỗ an toàn là lõi 120 su sát thân Trùm. `dmgScale` 2.08. |
| M30 | `voDienTongSu` | Vô Diện Tông Sư | `shifting` | ≈ 155000 | 42 | 115 | 32 | ×0.8 | 100 | 110.9 | Đổi hành theo pha, xem mục 3.3. Là Trùm cuối nên XP chỉ mang tính tượng trưng. `dmgScale` 2.31. HP khóa riêng, không lấy từ `waveHp`. |

**Mục tiêu cân bằng T23:** màn thường M11–M29 có p50 trong 71–136s; mọi màn có p25 ≤ 165s, kể cả khi hành của người chơi bị khắc; bot phải xác nhận cả 30 màn trong 60–180s.

**Đồ giả lập M11–M30** (đại diện đồ Hiếm/Sử Thi/Huyền Thoại, giữ nguyên M1–M10): trên đường cong T14, Max HP tăng tuyến tính từ M10, thêm tới +240% ở M30. Sát thương tăng tuyến tính từ M13 đến M25 rồi giữ: thêm +120% cho p25/p50, +90% cho p90 (đồ mạnh sẵn tăng ít hơn).

### 3.1. Pha
| Trùm | Pha | HP | Hành | Đòn | Tốc / CD | Chuyển pha |
| --- | --- | --- | --- | --- | --- | --- |
| M5 Trại Chủ Hắc Lâm | P1 Trấn Sơn | 100% → 50% | `tho` | `hoanhChuy` `nutDat` | ×1 / ×1 | — |
| M5 Trại Chủ Hắc Lâm | P2 Phá Sơn | 50% → 0% | `tho` | `hoanhChuy` `nutDat` `dapDia` | ×1.15 / ×0.85 | 1.2s |
| M10 Hồng Đăng Nương Tử | P1 Thả Đăng | 100% → 50% | `hoa` | `roiDang` `quatLua` | ×1 / ×1 | — |
| M10 Hồng Đăng Nương Tử | P2 Hỏa Hoàn | 50% → 0% | `hoa` | `roiDang` `quatLua` `vongDang` `goiDang` | ×1.1 / ×0.9 | 1.2s |
| M15 Song Đao Huynh Đệ | P1 Song Hành | 100% → 50% | `kim` / `thuy` | `daiDao` `truongDao` | ×1 / ×1 | — |
| M15 Song Đao Huynh Đệ | P2 Giao Đao | 50% → 0% | `kim` / `thuy` | `daiDao` `truongDao` `toanDao` `phiDiep` | ×1.1 / ×0.9 | 1s |
| M20 Hàn Băng Trưởng Lão | P1 Hàn Trượng | 100% → 66% | `thuy` | `bangTuyen` `tuyetTru` | ×1 / ×1 | — |
| M20 Hàn Băng Trưởng Lão | P2 Băng Hoàn | 66% → 33% | `thuy` | `bangTuyen` `tuyetTru` `bangHoan` | ×1.05 / ×0.95 | 1.2s |
| M20 Hàn Băng Trưởng Lão | P3 Tuyết Lở | 33% → 0% | `thuy` | `bangTuyen` `bangHoan` `tuyetLo` | ×1.15 / ×0.85 | 1.2s |
| M25 Huyết Ma Tướng Quân | P1 Hoành Kích | 100% → 66% | `hoa` | `hoanhKich` `phaTran` | ×1 / ×1 | — |
| M25 Huyết Ma Tướng Quân | P2 Phá Trận | 66% → 33% | `hoa` | `hoanhKich` `phaTran` `huyetAn` | ×1.1 / ×0.9 | 1.2s |
| M25 Huyết Ma Tướng Quân | P3 Huyết Nộ | 33% → 0% | `hoa` | `hoanhKich` `phaTran` `huyetAn` `luyenNguc` | ×1.2 / ×0.8 | 1.4s |
| M30 Vô Diện Tông Sư | P1 Kim Tướng | 100% → 70% | `kim` | `vanKiem` `voAnhChuong` | ×1 / ×1 | — |
| M30 Vô Diện Tông Sư | P2 Thủy Tướng | 70% → 35% | `thuy` | `trieuDang` `voAnhChuong` `hanTuyen` | ×1.1 / ×0.95 | 1.6s |
| M30 Vô Diện Tông Sư | P3 Mộc Tướng | 35% → 0% | `moc` | `tuMenhTran` `trieuDang` `vanKiem` `voAnhChuong` | ×1.2 / ×0.85 | 1.6s |

### 3.2. Đòn
| Trùm | Đòn | Tầm / CD / hồi | Telegraph | Hệ số | Thi hành |
| --- | --- | --- | --- | --- | --- |
| M5 | `hoanhChuy` Hoành Chùy | 160 / 3s / 0.7s | `cone 190 su, ±0.7 rad` **0.95s**, `self` | ×1.4 | đánh theo hình báo |
| M5 | `nutDat` Nứt Đất | 400 / 6s / 0.6s | `line 420 × ±30` **1s**, `self` | ×1.5 | đánh theo hình báo |
| M5 | `dapDia` Dập Địa | 130 / 5.5s / 0.9s | `circle r150` **1.1s**, `self` | ×1.8 | đánh theo hình báo |
| M10 | `roiDang` Rơi Đăng | 480 / 5s / 0.5s | `circle r75` **0.85s**, `target`, 3 dấu cách 0.25s | ×1.1 | đòn + vùng r75 2s, tick 0.5s ×0.2 |
| M10 | `quatLua` Quạt Lửa | 340 / ≈3.04s (3.4 ÷ 1.12) / 0.5s | `cone 360 su, ±0.45 rad` **0.75s**, `self` | ×0.9 | 5 đạn, tỏa 0.9 rad, 403.2 su/s (360 × 1.12), r10, xa 480 su |
| M10 | `vongDang` Vòng Đăng | 260 / 6.5s / 0.8s | `ring 110–260` **1s**, `self` | ×1.7 | đánh theo hình báo |
| M10 | `goiDang` Gọi Đăng | 600 / 12s / 0.6s | `circle r40` **0.8s**, `self` | ×0 | gọi 3 `enemy:dangDong`, mỗi con 1.2% Max HP Trùm |
| M15 thân 0 | `daiDao` Đại Đao | 150 / 3.4s / 0.7s | `cone 180 su, ±0.85 rad` **0.85s**, `self` | ×1.4 | đánh theo hình báo |
| M15 thân 1 | `truongDao` Trường Đao | 380 / 4.2s / 0.6s | `line 400 × ±22` **0.8s**, `self` | ×1.3 | lao 400 su @820 su/s |
| M15 thân 0 | `toanDao` Toàn Đao | 140 / 6s / 0.8s | `circle r150` **1s**, `self` | ×1.6 | đánh theo hình báo |
| M15 thân 1 | `phiDiep` Phi Diệp | 420 / 5s / 0.5s | `line 460 × ±14` **0.75s**, `self`, 3 dấu cách 0.2s | ×0.8 | 1 đạn, tỏa 0 rad, 460 su/s, r12, xa 480 su |
| M20 | `bangTuyen` Băng Tuyến | 500 / 3.8s / 0.5s | `line 540 × ±26` **0.8s**, `self` | ×1.3 | đánh theo hình báo |
| M20 | `tuyetTru` Tuyết Trụ | 520 / 6s / 0.6s | `circle r80` **0.9s**, `target`, 3 dấu cách 0.3s | ×1 | đòn + vùng r80 3s, tick 0.5s ×0.2 |
| M20 | `bangHoan` Băng Hoàn | 280 / 6.5s / 0.8s | `ring 100–280` **1s**, `self` | ×1.7 | đánh theo hình báo |
| M20 | `tuyetLo` Tuyết Lở | 560 / 9s / 1s | `circle r95` **0.9s**, `target`, 5 dấu cách 0.3s | ×1.4 | đánh theo hình báo |
| M25 | `hoanhKich` Hoành Kích | 200 / 3s / 0.6s | `cone 230 su, ±0.95 rad` **0.75s**, `self` | ×1.4 | đánh theo hình báo |
| M25 | `phaTran` Phá Trận | 440 / 5s / 0.8s | `line 480 × ±34` **0.85s**, `self` | ×1.6 | lao 480 su @900 su/s |
| M25 | `huyetAn` Huyết Ấn | 520 / 7s / 0.6s | `circle r90` **0.9s**, `target`, 4 dấu cách 0.25s | ×1 | đòn + vùng r90 3s, tick 0.5s ×0.2 |
| M25 | `luyenNguc` Luyện Ngục | 300 / 9s / 1s | `ring 120–320` **1.1s**, `self` | ×2 | đánh theo hình báo |
| M30 | `vanKiem` Vạn Kiếm | 520 / 4.5s / 0.6s | `cone 540 su, ±0.5 rad` **0.8s**, `self` | ×0.8 | 7 đạn, tỏa 1 rad, 480 su/s, r10, xa 560 su |
| M30 | `voAnhChuong` Vô Ảnh Chưởng | 180 / 3.2s / 0.5s | `cone 210 su, ±0.8 rad` **0.75s**, `self` | ×1.4 | đánh theo hình báo |
| M30 | `trieuDang` Triều Dâng | 300 / 6.5s / 0.8s | `ring 110–310` **1s**, `self` | ×1.7 | đánh theo hình báo |
| M30 | `hanTuyen` Hàn Tuyền | 520 / 5.5s / 0.6s | `line 560 × ±26` **0.8s**, `self`, 3 dấu cách 0.25s | ×1.2 | đánh theo hình báo |
| M30 | `tuMenhTran` Tứ Mệnh Trận | 560 / 8s / 0.8s | `circle r95` **0.95s**, `target`, 4 dấu cách 0.3s | ×1.1 | đòn + vùng r95 3s, tick 0.5s ×0.2 |

### 3.3. Luật đổi hành M30
1. Thứ tự cố định `kim → thuy → moc` theo chiều tương sinh, không random, không đổi theo phái.
2. Hành mới có hiệu lực ngay khi bắt đầu chuyển pha 1.6s: sát thương vào và ra đều tính theo hành mới. Trong 1.6s này Trùm không đánh, đủ để người chơi đọc dấu hành.
3. Hero Thổ: trung tính → có lợi (Thổ khắc Thủy) → bị khắc (Mộc khắc Thổ). Hero Hỏa: có lợi (Hỏa khắc Kim) → bị khắc (Thủy khắc Hỏa) → trung tính. Mỗi phái có đúng một pha thuận, một nghịch, một trung tính.
4. Đạn và vùng đã sinh trước khi đổi giữ sát thương đã chốt. Telegraph chưa nổ của pha cũ bị hủy.
5. Trong mỗi lần chuyển pha 1.6s, Trùm mất tối đa 9% Max HP của nó, nên không thể dồn sát thương để bỏ qua pha. Trong mọi lần chuyển pha, Trùm cũng không gây sát thương chạm.

## 4. Bảng 30 màn (T14, T23)
M1 luôn `swarm`, M2 luôn `standard`; các màn thường khác theo nhánh đã chọn, nên dữ liệu phải hỗ trợ cả ba hình thái. XP giả định p50 nhặt 85%, đánh `standard` (M1 `swarm`).

| Màn | Hình thái | Quái / Trùm | `affixPool` | Affix/con | XP p50 | Cấp cuối màn |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | `swarm` | `enemy:cuocPhi` | — | — | 150 | 3 |
| 2 | `standard` | `enemy:cuocPhi` `enemy:noTruc` | — | — | 154 | 4 |
| 3–4 | `swarm` `standard` `elite` | `enemy:cuocPhi` `enemy:noTruc` `enemy:thietGiac` | `tanKhi` `hoGiap` `tocHanh` | 1 | 179, 181 | 5, 6 |
| 5 | `boss` | `traiChuHacLam` | — | — | 260 | 7 |
| 6–7 | `swarm` `standard` `elite` | `enemy:cuocPhi` `enemy:noTruc` `enemy:thietGiac` | `tanKhi` `hoGiap` `tocHanh` | 1 | 185, 187 | 8, 8 |
| 8 | `swarm` `standard` `elite` | `enemy:dangDong` `enemy:monVe` | `tanKhi` `hoGiap` `tocHanh` `phanTach` `hoaHoan` | 1 | 481 | 9 |
| 9 | `swarm` `standard` `elite` | `enemy:dangDong` `enemy:monVe` `enemy:tanSu` | `tanKhi` `hoGiap` `tocHanh` `phanTach` `hoaHoan` | 1 | 495 | 10 |
| 10 | `boss` | `hongDangNuongTu` | — | — | 540 | 11 |
| 11–14 | `swarm` `standard` `elite` | `enemy:dangDong` `enemy:monVe` `enemy:tanSu` | `tanKhi` `hoGiap` `tocHanh` `phanTach` `hoaHoan` `lienKet` | 1 | 506, 512, 518, 523 | 12, 13, 14, 14 |
| 15 | `boss` | `songDaoHuynhDe` | — | — | 960 | 16 |
| 16 | `swarm` `standard` `elite` | `enemy:tuyetLang` | đủ 8 | 1–2 | 816 | 16 |
| 17 | `swarm` `standard` `elite` | `enemy:tuyetLang` `enemy:thuongBang` | đủ 8 | 1–2 | 948 | 17 |
| 18–19 | `swarm` `standard` `elite` | `enemy:tuyetLang` `enemy:thuongBang` `enemy:hanVu` | đủ 8 | 1–2 | 1023, 1033 | 18, 19 |
| 20 | `boss` | `hanBangTruongLao` | — | — | 1500 | 20 |
| 21–23 | `swarm` `standard` `elite` | `enemy:tuyetLang` `enemy:thuongBang` `enemy:hanVu` | đủ 8 | 1–2 | 1054, 1064, 1075 | 21, 22, 22 |
| 24 | `swarm` `standard` `elite` | `enemy:hoaBinh` `enemy:thachMon` | đủ 8 | 1–2 | 1945 | 23 |
| 25 | `boss` | `huyetMaTuongQuan` | — | — | 2200 | 24 |
| 26–29 | `swarm` `standard` `elite` | `enemy:hoaBinh` `enemy:thachMon` `enemy:voNhan` | đủ 8 | 2 | 1955, 1974, 1992, 2011 | 25, 26, 27, 28 |
| 30 | `boss` | `voDienTongSu` | — | — | 100 | 28 |

**Bàn giao T14:** XP thực mỗi con = `xpReward × MORPHOLOGY_SPECS[morph].hpWeight`, cộng dồn phần lẻ. Nếu không nhân, `swarm` cho gấp đôi và `elite` cho chưa tới một phần ba XP của `standard`.

## 5. Ngã rẽ, Nghỉ dưỡng và 9 Biến cố (T24)
### 5.1. Trình tự giữa ải
1. Hồi HP tự động: +35% Max HP sau màn thường, 100% sau Trùm.
2. Bí Kíp chọn 1/3 (sau M5, M10, M15, M20, M25).
3. Ngã rẽ (sau M2, M5, M10, M15, M20, M25): chọn nhánh, nhận thưởng ngay.
4. Biến cố nếu nhánh có `event`, rồi Nghỉ dưỡng nếu nhánh có `rest` (để hồi lại phần HP vừa trả).
5. Shop, Lò Rèn, Túi đồ theo thứ tự tùy ý, rồi vào màn kế.

Nút `rest` cho chọn một trong hai:
- **Hồi phục:** hồi thêm **25%** Max HP. Hồi máu không vượt Max HP, phần dư mất. Khóa khi đã đầy máu.
- **Tĩnh tọa:** **+5% Max HP** vĩnh viễn trong ván (HP hiện tại tăng cùng lượng), dùng được cả khi đầy máu.

### 5.2. Sáu ngã rẽ
| Sau màn | Áp cho | Nhánh | Hình thái | `nodeTypes` | Thưởng |
| --- | --- | --- | --- | --- | --- |
| M2 | M3–4 → M5 | 0: Trúc Kính | `swarm` | `gold` `forge` | +25% `goldBudget` (35g); +1 cường hóa ô thấp nhất |
|  |  | 1: Sơn Trại Tiền Đồn | `elite` | `event` `rest` | Nghỉ dưỡng |
| M5 | M6–9 → M10 | 0: Quan Đạo | `standard` | `gold` `rest` | +40% `goldBudget` (68g); Nghỉ dưỡng |
|  |  | 1: Hẻm Đèn Tắt | `elite` | `gem` `event` | 1 ngọc bậc 1 |
| M10 | M11–14 → M15 | 0: Chợ Đêm | `swarm` | `gold` `event` | +25% `goldBudget` (64g) |
|  |  | 1: Võ Quán Cũ | `elite` | `forge` `rest` | +1 cường hóa ô thấp nhất; Nghỉ dưỡng |
| M15 | M16–19 → M20 | 0: Đèo Tuyết | `standard` | `forge` `event` | +1 cường hóa ô thấp nhất |
|  |  | 1: Hang Băng | `elite` | `gem` `rest` | 1 ngọc bậc 2; Nghỉ dưỡng |
| M20 | M21–24 → M25 | 0: Bãi Lang | `swarm` | `gold` `forge` | +25% `goldBudget` (106g); +1 cường hóa ô thấp nhất |
|  |  | 1: Cổng Ma Điện | `elite` | `gem` `event` | 1 ngọc bậc 2 |
| M25 | M26–29 → M30 | 0: Hành Lang Dung Nham | `standard` | `event` `rest` | Nghỉ dưỡng |
|  |  | 1: Điện Vô Diện | `elite` | `gem` `gold` | 1 ngọc bậc 3; +25% `goldBudget` (128g) |

- `elite` luôn đi cùng thưởng khó mua bằng vàng (ngọc, Biến cố) hoặc hồi phục; `swarm`/`standard` thiên về vàng và cường hóa.
- Thưởng `event` chính là một Biến cố, nên không ghi thêm ở cột Thưởng.
- Ngọc thưởng ngẫu nhiên hành bằng RNG stream `event`.

### 5.3. Chín Biến cố
Chọn bằng RNG stream `event` từ các Biến cố đã đủ điều kiện màn, **không lặp trong một ván**. Popup hiện đủ Được/Mất trước khi chọn; kết quả của mỗi lựa chọn là cố định, chỉ món đồ, hành hoặc Bí Kíp cụ thể mới rút ngẫu nhiên.

| ID | Tên | Từ ngã rẽ | Lựa chọn 1: Mất → Được | Lựa chọn 2: Mất → Được | Từ chối |
| --- | --- | --- | --- | --- | --- |
| `thuongNhanHacThi` | Thương Nhân Hắc Thị | M10 | `muaDo` Mua món đồ giấu dưới sạp: 70% `goldBudget` (tối đa 340g) và 10% Max HP → **1 món `rare`** | `muaNgoc` Mua viên ngọc không rõ nguồn: 50% `goldBudget` (tối đa 220g) → **1 ngọc bậc 2** | `tuChoi` Từ chối |
| `tanQuyenCamThuat` | Tàn Quyển Cấm Thuật | M2 | `luyen` Luyện theo tàn quyển: 35% Max HP → **+1 cấp** | `banQuyen` Bán lại tàn quyển: không mất gì → **+20% `goldBudget`** | `tuChoi` Từ chối |
| `hoTongTieuCuc` | Hộ Tống Tiêu Cục | M2 | `duongHiem` Nhận đường hiểm: 30% Max HP → **+70% `goldBudget` (tối đa 175g)** | `duongVong` Đi đường vòng: 10% Max HP → **+30% `goldBudget`** | `tuChoi` Từ chối |
| `tyThiCaoNhan` | Tỷ Thí Cao Nhân | M2 | `tyVo` Tỷ thí toàn lực: 35% Max HP → **1 món ô `weapon`** (`uncommon` ở màn 1–15, `rare` ở màn 16–30) | `xinChiDiem` Xin chỉ điểm: 20% Max HP → **+1 cường hóa ô thấp nhất** | `tuChoi` Từ chối |
| `batQuaiTran` | Bát Quái Trận | M2 | `sinhMon` Đi cửa Sinh: 20% Max HP → **1 `huyetDan`** | `kinhMon` Đi cửa Kinh: 35% Max HP → **1 ngọc bậc 1** | `tuChoi` Từ chối |
| `suoiLinhDuoc` | Suối Linh Dược | M2 | `uongNuoc` Uống nước suối: không mất gì → **hồi 30% Max HP** (đã đầy máu thì **+30 Max HP** vĩnh viễn) | `luyenDan` Thuê luyện đan: 20% `goldBudget` → **1 `thietDan`** | `tuChoi` Từ chối |
| `homDoBiNguyen` | Hòm Đồ Bị Nguyền | M10 | `phaAn` Phá ấn mở hòm: 45% Max HP → **1 món `rare`** | `thaoDai` Tháo đai sắt quanh hòm: 25% Max HP → **+1 cường hóa ô thấp nhất** | `tuChoi` Từ chối |
| `anSiTruyenCong` | Ẩn Sĩ Truyền Công | M10 | `baiSu` Dâng lễ bái sư: 55% `goldBudget` (tối đa 240g) → **+1 cấp** | `thienDinh` Nhập định cùng ẩn sĩ: 50% Max HP → **1 Bí Kíp ngẫu nhiên** | `tuChoi` Từ chối |
| `khoBauHoangPhe` | Kho Báu Hoang Phế | M15 | `xongVao` Xông vào mật thất: 50% Max HP và 35% `goldBudget` → **1 món `legendary`** | `nhatNgoai` Nhặt vàng ngoài sảnh: 8% Max HP → **+55% `goldBudget` (tối đa 74g)** | `tuChoi` Từ chối |

Luật áp dụng:

- Vàng làm tròn `round(budgetPct × goldBudget(w))` với `w` là màn vừa xong. HP trả theo Max HP, sau bước hồi tự động.
- Khóa lựa chọn (hiện rõ lý do) nếu thiếu vàng, hoặc HP còn lại dưới 1, hoặc phần Được không áp dụng được: Đan Dược đã chạm trần vùng, mọi ô đã chạm mức cường hóa của vùng.
- Đan Dược và cường hóa nhận từ Biến cố **tính vào trần**, nhưng không làm tăng giá lần mua kế.
- `randomManual` cấp ngay 1 Bí Kíp trong kết quả Biến cố: rút bằng RNG stream `event` theo trọng số và điều kiện ở mục 7.1, không mở bảng chọn (pha `event` không sang `manual`). `gear` `legendary` tuân luật duy nhất một hiệu ứng trên người.

**Quy đổi vàng (tham chiếu):**

| Mức | M2 | M5 | M10 | M15 | M20 | M25 |
| --- | --- | --- | --- | --- | --- | --- |
| `goldBudget` | 140g | 170g | 255g | 340g | 425g | 510g |
| 20% | 28g | 34g | 51g | 68g | 85g | 102g |
| 30% | 42g | 51g | 77g | 102g | 128g | 153g |
| 35% | 49g | 59g | 89g | 119g | 149g | 179g |
| 50% | 70g | 85g | 128g | 170g | 213g | 255g |
| 55% | 77g | 94g | 140g | 187g | 234g | 281g |
| 70% | 98g | 119g | 179g | 238g | 298g | 357g |

Đối chiếu với giá Shop: đồ Hiếm 480g, ngọc B2 320g. Trần 340g và 220g giữ `thuongNhanHacThi` rẻ hơn Shop đến cuối ván, bù lại không được chọn món. Mức trả HP cao nhất là 50%: đủ đau vì chỉ hồi 35% sau màn thường, nhưng không giết hero.

## 6. Trang bị (T17, T18)
### 6.1. Bậc độ hiếm
| Bậc | Nhân chỉ số gốc | Lỗ ngọc | Dòng tái luyện | Rớt V1 → V4 | Giá | Bán (40%) |
| --- | --- | --- | --- | --- | --- | --- |
| `common` | ×1 | 0 | 0 | 70% → 10% | 100g | 40g |
| `uncommon` | ×1.25 | 1 | 1 | 25% → 35% | 240g | 96g |
| `rare` | ×1.5 | V1–2: 1 · V3–4: 2 | 1 | 5% → 38% | 480g | 192g |
| `legendary` | ×1.75 | 2 | 1 | 0% → 17% | 850g | 340g |

- Số lỗ ngọc của đồ Hiếm cố định theo vùng rơi đồ, không đổi khi sang vùng sau.
- Trị số thực = gốc × nhân bậc × (1 + cường hóa ô). Dòng ẩn, nội tại, ngọc và dòng tái luyện **không** nhân bậc hay cường hóa.
- Dòng ẩn chỉ có hiệu lực khi ô `open`. Nội tại tag chỉ có ở bậc Hiếm. Hành của món rút đều trong 5 hành lúc sinh.
- Truyền Thuyết chỉ xuất hiện từ M10; đang mặc một hiệu ứng thì mẫu đó bị loại khỏi bể rút.
- Ký hiệu bậc: C Thường, U Quý, R Hiếm, L Truyền Thuyết.
- Màu UI: Quý (`uncommon`) `#4F8DFF`; Truyền Thuyết dùng khung hai tông (viền ngoài vàng, viền trong `#E5484D`).

### 6.2. Mẫu đồ
| `defId` | Tên | Ô | Bậc | Chỉ số gốc (Thường) | Dòng ẩn | Nội tại Hiếm / hiệu ứng | Bộ | Trọng số |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `gear:thietKiem` | Thiết Kiếm | `weapon` | C/U/R | +24% `damagePct` | +5% `critChance` | +12% `single` | — | 10 |
| `gear:trucThuong` | Trúc Thương | `weapon` | C/U/R | +16% `damagePct`, +8% `attackSpeedPct` | +8% `armorPen` | +12% `aoe` | — | 10 |
| `gear:voBao` | Võ Bào | `robe` | C/U/R | +40 `maxHp` | +25 `maxHp` | +12% `zone` | — | 10 |
| `gear:giapMay` | Giáp Mây | `robe` | C/U/R | +25 `maxHp`, +5 `armor` | +4 `armor` | +12% `strike` | — | 10 |
| `gear:nonLa` | Nón Lá | `hat` | C/U/R | +5% `critChance` | +5% `damagePct` | +12% `projectile` | — | 10 |
| `gear:khanVan` | Khăn Vấn | `hat` | C/U/R | +20 `maxHp`, +4% `attackSpeedPct` | +5% `attackSpeedPct` | +12% `multi-hit` | — | 10 |
| `gear:haiCo` | Hài Cỏ | `boots` | C/U/R | +6% `moveSpeedPct` | +5% `attackSpeedPct` | +12% `dash` | — | 10 |
| `gear:giayDaTrau` | Giày Da Trâu | `boots` | C/U/R | +15 `maxHp`, +3 `armor` | +20 `maxHp` | +12% `orbit` | — | 10 |
| `gear:ngocBoi` | Ngọc Bội | `charm` | C/U/R | +9% `damagePct` | +4% `critChance` | +8% `element` | — | 10 |
| `gear:tuiThom` | Túi Thơm | `charm` | C/U/R | +6% `attackSpeedPct`, +15% `pickupRadiusPct` | +1% `lifeStealPct` | +12% `nova` | — | 10 |
| `gear:thienLoiChuy` | Thiên Lôi Chùy | `weapon` | U/R | +20% `damagePct`, +2% `critChance` | +6% `damagePct` | +12% `chain` | `thienLoi` | 5 |
| `gear:thienLoiQuan` | Thiên Lôi Quan | `hat` | U/R | +4% `critChance`, +3% `damagePct` | +4% `critChance` | +12% `zone` | `thienLoi` | 5 |
| `gear:thienLoiNgoa` | Thiên Lôi Ngoa | `boots` | U/R | +5% `attackSpeedPct`, +3% `moveSpeedPct` | +5% `attackSpeedPct` | +12% `pierce` | `thienLoi` | 5 |
| `gear:thienLoiPhu` | Thiên Lôi Phù | `charm` | U/R | +8% `damagePct` | +8% `armorPen` | +12% `chain` | `thienLoi` | 5 |
| `gear:huyenVuGiap` | Huyền Vũ Giáp | `robe` | U/R | +30 `maxHp`, +5 `armor` | +30 `maxHp` | +12% `nova` | `huyenVu` | 5 |
| `gear:huyenVuKhoi` | Huyền Vũ Khôi | `hat` | U/R | +20 `maxHp`, +3 `armor` | +4 `armor` | +12% `cone` | `huyenVu` | 5 |
| `gear:huyenVuNgoa` | Huyền Vũ Ngoa | `boots` | U/R | +4 `armor`, +3% `moveSpeedPct` | +20 `maxHp` | +12% `orbit` | `huyenVu` | 5 |
| `gear:huyenVuAn` | Huyền Vũ Ấn | `charm` | U/R | +20 `maxHp`, +5% `damagePct` | +4 `armor` | +12% `strike` | `huyenVu` | 5 |
| `gear:canLongVan` | Cán Long Văn | `weapon` | L | +22% `damagePct`, +4% `attackSpeedPct` | +6% `attackSpeedPct` | `canLongVan` | — | 1 |
| `gear:doanHonDao` | Đoạn Hồn Đao | `weapon` | L | +20% `damagePct`, +5% `critChance` | +6% `critChance` | `doanHonDao` | — | 1 |
| `gear:giapVayDong` | Giáp Vảy Đồng | `robe` | L | +28 `maxHp`, +6 `armor` | +5 `armor` | `giapVayDong` | — | 1 |
| `gear:huyetTamY` | Huyết Tằm Y | `robe` | L | +38 `maxHp` | +30 `maxHp` | `huyetTamY` | — | 1 |
| `gear:muLongHac` | Mũ Lông Hạc | `hat` | L | +5% `critChance` | +6% `damagePct` | `muLongHac` | — | 1 |
| `gear:voAnhQuan` | Vô Ảnh Quan | `hat` | L | +6% `damagePct`, +2% `critChance` | +5% `critChance` | `voAnhQuan` | — | 1 |
| `gear:ungCuoiGio` | Ủng Cưỡi Gió | `boots` | L | +6% `moveSpeedPct` | +6% `attackSpeedPct` | `ungCuoiGio` | — | 1 |
| `gear:hanBangLy` | Hàn Băng Lý | `boots` | L | +18 `maxHp`, +3% `moveSpeedPct` | +5 `armor` | `hanBangLy` | — | 1 |
| `gear:ngocBoiSongNgu` | Ngọc Bội Song Ngư | `charm` | L | +8% `damagePct` | +30 `maxHp` | `ngocBoiSongNgu` | — | 1 |
| `gear:amDuongBoi` | Âm Dương Bội | `charm` | L | +6% `damagePct`, +2% `critChance` | +6% `damagePct` | `amDuongBoi` | — | 1 |

### 6.3. Hai bộ trang bị
| `setId` | Tên | 2 món | 4 món |
| --- | --- | --- | --- |
| `thienLoi` | Thiên Lôi | +12% sát thương `chain`; +12% sát thương `zone` | khi `hit` (`chain` `zone`): giáng `strike` r58 @80%, CD 1.5s |
| `huyenVu` | Huyền Vũ | +40 `maxHp`; +6 `armor` | khi `buffCast`: khiên 20% Max HP, CD 6s; khi `shieldBreak`: choáng 0.6s quái trong 110 su, CD 6s |

- Choáng khi `shieldBreak` (`huyenVu` 4 món 0.6s, `relic:chuongNgocNut` 0.8s) không cộng dồn: lấy thời lượng dài nhất, trần 0.8s.
- Đổi hành hoặc ô bị `locked` không làm mất hiệu ứng bộ. Mỗi bộ có 4 món nên không thể đủ 4 món của hai bộ.
- `thienLoi` với Liệt Hỏa kích qua `hoaVuManThien` và `xichViemXung-a` (tag `zone`). Tia sét phụ không tự kích lại chính nó.

### 6.4. Ngọc, tái luyện, cường hóa
| Hành | Tên | Chỉ số | B1 (150g, V1+) | B2 (320g, V2+) | B3 (550g, V3+) |
| --- | --- | --- | --- | --- | --- |
| `kim` | Kim Tinh Thạch | `critChance` | +3% | +5.5% | +9% |
| `moc` | Thanh Mộc Ngọc | `lifeStealPct` | +1% | +1.8% | +3% |
| `thuy` | Lam Thủy Ngọc | `maxHp` | +25 | +45 | +75 |
| `hoa` | Xích Hỏa Ngọc | `damagePct` | +5% | +9% | +15% |
| `tho` | Hoàng Thổ Ngọc | `armor` | +4 | +7 | +12 |

**Bể dòng tái luyện** (rút đều dòng, không trùng chỉ số tái luyện hiện tại, rồi rút đều trị số trong 70% trên của khoảng; người chơi chọn Giữ cũ / Lấy mới):

| Ô | Dòng và khoảng trị số |
| --- | --- |
| `weapon` | `damagePct` +4% … +10%; `critChance` +2% … +5%; `attackSpeedPct` +3% … +8%; `armorPen` +4% … +10% |
| `robe` | `maxHp` +15 … +40; `armor` +2 … +6; `lifeStealPct` +0.5% … +1.5% |
| `hat` | `critChance` +2% … +5%; `damagePct` +3% … +7%; `maxHp` +10 … +30 |
| `boots` | `moveSpeedPct` +3% … +8%; `attackSpeedPct` +3% … +7%; `armor` +2 … +5 |
| `charm` | `damagePct` +3% … +8%; `critChance` +2% … +5%; `pickupRadiusPct` +10% … +25%; `maxHp` +10 … +30 |

**Cường hóa** theo `ENHANCE_STEPS`: +1 60g +10% · +2 110g +8% · +3 180g +7% · +4 260g +6% · +5 360g +5% · +6 480g +5% · +7 620g +5% · +8 780g +6% (tổng 2850g và +52% mỗi ô). +6 trở lên cần Vùng 3.

**Cộng hưởng +8 theo ô:**

| Ô | Hiệu ứng |
| --- | --- |
| `weapon` | +15% sát thương cho tag kiểu ra đòn (`delivery.kind`) của chiêu ô 1 |
| `robe` | +15% Max HP và +15% khiên |
| `hat` | +6% `critChance`, +0.15 sát thương chí mạng (cộng thẳng: 1.50 → 1.65) |
| `boots` | -15% `dashCooldownPct`, +10% `attackSpeedPct` |
| `charm` | -12% `buffCooldownPct`, +10% `radiusPct` |

**Giới hạn Lò Rèn:** đổi hành tối đa 3 lần mỗi món; tái luyện tối đa 5 lần mỗi món.

### 6.5. Mười hiệu ứng Truyền Thuyết
| ID | `trigger` | Tag kích hoạt | CD | Cơ chế | Tham số |
| --- | --- | --- | --- | --- | --- |
| `canLongVan` | `skillHit` | `chain` `multi-hit` | 2.5s | Mỗi lần thi triển kích tối đa 1 lần: mục tiêu trúng đòn đầu tiên nhận thêm 2 đòn/nảy, mỗi đòn 30% sát thương đòn gốc. Đòn thêm giữ tag gốc, không tự kích lại. | `extraHits` 2, `damagePct` 0.3 |
| `doanHonDao` | `crit` | `projectile` `boomerang` `strike` `nova` | — | Chí mạng nạp 1 lần: chiêu kế có tag kích hoạt được +50% phá giáp cho cả lần thi triển và gây chảy máu tổng 60% sát thương đòn trong 3s. Chảy máu không chí mạng, làm mới chứ không cộng dồn. | `charges` 1, `armorPenBonus` 0.5, `bleedSeconds` 3, `bleedTickSeconds` 0.5, `bleedDamagePct` 0.6 |
| `giapVayDong` | `shieldBreakOrBurst` | mọi tag | 8s | Khiên vỡ hoặc mất quá 25% Max HP trong 1s thì phát nova 110 su, 150% sát thương chiêu chủ động mạnh nhất đang trang bị; hồi 40% thời gian hồi của buff thủ. | `hpLossPct` 0.25, `windowSeconds` 1, `novaRadius` 110, `novaDamagePct` 1.5, `buffCooldownRefundPct` 0.4 |
| `huyetTamY` | `excessLifeSteal` | mọi tag | — | Cho sẵn 3% hút máu. Phần hồi vượt đầy máu thành Khiên Huyết, trần 30% Max HP; hết 6s không được nạp thêm thì tan. | `lifeStealPct` 0.03, `shieldMaxHpPct` 0.3, `shieldSeconds` 6 |
| `muLongHac` | `dashEnd` | mọi tag | — | Trong 4s sau khi hero lướt hoặc thi triển chiêu có tag `dash`, chiêu chủ động kế tiếp có +35% tầm và nhắm Tinh Anh/Trùm gần nhất trong tầm mới trước quái thường. | `rangePct` 0.35, `windowSeconds` 4 |
| `voAnhQuan` | `standStill` | `strike` `zone` | 4s | Đứng yên quá 1.2s thì lần kế tiếp chiêu có tag kích hoạt nổ phụ tại điểm trúng/tâm vùng, cùng bán kính, 60% sát thương (zone tính 60% tổng sát thương các tick lên 1 mục tiêu). | `stillSeconds` 1.2, `damagePct` 0.6 |
| `ungCuoiGio` | `dashThroughDanger` | mọi tag | 5s | Lướt xuyên đạn địch, hoặc ở trong vùng báo phát nổ trong vòng 0.15s tới, thì hồi ngay 100% hồi lướt và +30% tốc đánh trong 2.5s. Tối đa 1 lần mỗi cú lướt. | `graceSeconds` 0.15, `dashCooldownRefundPct` 1, `attackSpeedPct` 0.3, `hasteSeconds` 2.5 |
| `hanBangLy` | `moveAndKill` | mọi tag | — | Khi chạy để lại vệt 45 su trong 2s làm chậm 35%. Quái chết khi đang bị vệt này làm chậm sẽ nổ 60 su, 50% sát thương đòn kết liễu; nổ này không gây nổ dây chuyền. | `trailRadius` 45, `trailSeconds` 2, `speedMultiplier` 0.65, `burstRadius` 60, `burstDamagePct` 0.5 |
| `ngocBoiSongNgu` | `buffCast` | mọi tag | — | Kích buff thì thi triển miễn phí chiêu chủ động ở ô 1 với +50% bán kính, không đặt lại hồi chiêu. Chiêu không có bán kính tăng 50% cự ly nảy, cỡ đạn hoặc nửa bề rộng lướt. | `radiusPct` 0.5, `damagePct` 1 |
| `amDuongBoi` | `alternate` | mọi tag | 3s | Đòn trúng mục tiêu khác hành với mục tiêu trước, hoặc chiêu có tag chính khác chiêu trước, gây +30% sát thương và áp hiệu ứng hành vũ khí. Trị số hiệu ứng theo hành ở cuối mục 6.5. | `damagePct` 0.3, `kimArmorPenBonus` 0.2, `mocHealMaxHpPct` 0.01, `thuySpeedMultiplier` 0.75, `thuySlowSeconds` 1.5, `hoaBurnSeconds` 2, `hoaBurnTickSeconds` 0.5, `hoaBurnDamagePct` 0.3, `thoStunSeconds` 0.3 |

**Chiêu kích hoạt được ở từng phái** (ghi ID chiêu nếu cả bản gốc lẫn hai biến thể đều hợp lệ, ngược lại ghi ID biến thể):

| ID | Huyền Lôi | Liệt Hỏa |
| --- | --- | --- |
| `canLongVan` | `lienLoi` `loiTrong-a` `loiKiemTran` `lietDiaChan-b` | `hoaTienLienChau` `phiDaoHoiToan-b` `viemBocTram` `hoaVuManThien-b` `xichViemXung-b` |
| `doanHonDao` | `loiTrong` `thienTeTanLoi` | `hoaTienLienChau` `phiDaoHoiToan` `viemBocTram` `phuongHoangNietBan` |
| `voAnhQuan` | `tranPhu` `thienTeTanLoi` | `viemBocTram` `hoaVuManThien` `xichViemXung-a` `phuongHoangNietBan` |

Bảy hiệu ứng còn lại dựa vào khiên, máu, lướt, buff hoặc hành, nên cả hai phái dùng như nhau. Luật chung: sát thương do Truyền Thuyết, bộ đồ hoặc Bảo vật sinh ra **không** kích tiếp Truyền Thuyết, bộ đồ hay Bảo vật.

**`amDuongBoi` theo hành vũ khí:** `kim` +20% phá giáp cho đòn đó · `moc` hồi 1% Max HP · `thuy` chậm ×0.75 trong 1.5s · `hoa` đốt 30% sát thương đòn trong 2s, tick 0.5s · `tho` choáng 0.3s (Trùm 30%). "Tag chính" là tag kiểu ra đòn (`delivery.kind`).

## 7. Bí Kíp, Đan Dược, Bảo vật (T17, T18)
### 7.1. Bí Kíp (`manual:*`)
Sau M5, M10, M15, M20, M25 rút 3 thẻ khác nhau theo trọng số, chỉ từ thẻ chưa có và hợp lệ: `requiredTags` rỗng, hoặc có ít nhất một chiêu đã học (tính tag biến thể) mang tag đó. Thiếu thẻ hợp lệ thì bù bằng thẻ hợp tag của phái.

| ID | Tên | `requiredTags` | Trọng số | Hiệu ứng |
| --- | --- | --- | --- | --- |
| `manual:lienHoanQuyet` | Liên Hoàn Quyết | `chain` | 1 | +2 `chainTargets` cho `chain`; +12% sát thương `chain` |
| `manual:chanCoPho` | Chấn Cổ Phổ | `nova` | 1 | +15% `radiusPct` cho `nova`; +20% sát thương `nova` |
| `manual:tranDoLuc` | Trận Đồ Lục | `zone` | 1 | +25% `durationPct` cho `zone`; +10% sát thương `zone` |
| `manual:nhatKichPho` | Nhất Kích Phổ | `strike` | 1 | +22% sát thương `strike` |
| `manual:kiemLuanKinh` | Kiếm Luân Kinh | `orbit` | 1 | +1 `blades` cho `orbit`; +20% `durationPct` cho `orbit` |
| `manual:phienThienPho` | Phiến Thiên Phổ | `cone` | 1 | +20% `rangePct` cho `cone`; +20% sát thương `cone` |
| `manual:tienThuatLuc` | Tiễn Thuật Lục | `projectile` | 1 | +1 `projectiles` cho `projectile`; +1 `pierce` cho `projectile` |
| `manual:hoiPhongDao` | Hồi Phong Đao Phổ | `boomerang` | 1 | +20% `rangePct` cho `boomerang`; +20% sát thương `boomerang` |
| `manual:phaGiapLuc` | Phá Giáp Lục | `pierce` | 1 | +12% sát thương `pierce`; +10% `armorPen` |
| `manual:phiYenBo` | Phi Yến Bộ | `dash` | 1 | -15% `cooldownPct` cho `dash`; -15% `dashCooldownPct` |
| `manual:lienKichPho` | Liên Kích Phổ | `multi-hit` | 1 | +15% sát thương `multi-hit` |
| `manual:doanTamKinh` | Đoạn Tâm Kinh | `single` | 1 | +12% sát thương `single`; +5% `critChance` |
| `manual:thienDiaTran` | Thiên Địa Trận | `aoe` | 1 | +12% `radiusPct` cho `aoe`; +10% sát thương `aoe` |
| `manual:nguHanhChanGiai` | Ngũ Hành Chân Giải | `element` | 1 | +12% sát thương `element` |
| `manual:quyTucCong` | Quy Tức Công | — | 0.7 | +60 `maxHp`; +10% `waveHealPct` |
| `manual:thietBoSam` | Thiết Bố Sam | — | 0.7 | +10 `armor`; -12% `buffCooldownPct` |

### 7.2. Đan Dược
| ID | Tên | Mỗi lần | Giá đầu | Trần V1 | V2 | V3 | V4 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `lucDan` | Lực Đan | +5% `damagePct` | 120g | 2 | 3 | 3 | 3 |
| `tocDan` | Tốc Đan | +5% `attackSpeedPct` | 120g | 2 | 3 | 3 | 3 |
| `tamDan` | Tâm Đan | +3% `critChance` | 110g | 2 | 2 | 2 | 2 |
| `huyetDan` | Huyết Đan | +30 `maxHp` | 90g | 2 | 2 | 2 | 2 |
| `thietDan` | Thiết Đan | +2 `armor` | 90g | 2 | 2 | 2 | 2 |

Giá lần kế = giá trước ×1.35. Trần là **tổng đã dùng cả ván**, không phải mỗi vùng.

### 7.3. Bảo vật khởi đầu (`relic:*`)
| ID | Tên | Mở khóa | Lợi | Hại |
| --- | --- | --- | --- | --- |
| `relic:laBanLech` | La Bàn Lệch | Có sẵn | -50% `rerollCostPct` | -4% `goldIncomePct` |
| `relic:hoLoGom` | Hồ Lô Gốm | Hạ Trùm M5 | +20% `waveHealPct` | +6% `shopPricePct` |
| `relic:chuongNgocNut` | Chuông Ngọc Nứt | Hạ Trùm M10 | khi `waveStart`: khiên 35% Max HP; khi `shieldBreak`: choáng 0.8s quái trong 110 su, CD 6s | +6% `damageTakenPct` |
| `relic:tuiGioRach` | Túi Gió Rách | Hạ Trùm M15 | khi `dash`: +20% `damagePct` trong 2s | +20% `dashCooldownPct` |
| `relic:denDauCan` | Đèn Dầu Cạn | Hạ Trùm M20 | +12% `xpPct` | -12% `waveHealPct` |

Chọn đúng một khi bắt đầu ván, không đổi giữa ván. `waveHealPct` cộng điểm phần trăm vào mức hồi 35% sau màn thường.

## 8. Kiểm tra đường cong sức mạnh (tham chiếu cho T25)
| Mốc | Mục tiêu | Ước tính từ nội dung |
| --- | --- | --- |
| M1 DPS | 18 | `lienLoi` 24.4, `hoaTienLienChau` 25.3 thô; còn ~18–20 khi trúng 75–80% |
| M1 EHP | 122 | 120 HP × 1.02 giáp = 122.4 |
| M30 DPS | 1250 | Huyền Lôi ~1000, Liệt Hỏa ~1100 |
| M30 EHP | 880 | ~860 |
| Cấp cuối M30 | — | 28; đủ 4 chiêu Lv6 và khoảng 4 điểm cho buff |

Giả định M30 p50: đồ Hiếm +5, 5 `lucDan`, 4 `tocDan`, 4 `tamDan`, 4 `huyetDan`, 4 `thietDan`, 3 ngọc `hoa` B3, 2 ngọc `kim` B3, 2 ngọc `thuy` B3, Tam Tài, `quyTucCong` và `thietBoSam`, 80% đòn trúng, Trùm 42 giáp (trị số cũ; M30 nay giáp 32) với +20% phá giáp. Tổng: +162.8% sát thương, 54% chí mạng, +25% tốc đánh, 605 HP, 30 giáp, cộng ~10% EHP từ khiên buff thủ. Chưa tính buff công, Truyền Thuyết, bộ đồ và khắc hành, nên ước tính còn thấp hơn mục tiêu 12.1% (Liệt Hỏa) và 20% (Huyền Lôi); T25 phải xác nhận các nguồn đó bù đủ. Đây là phép tính tay, **không thay cho bot**. (Số đan trong giả định là trần trước T33.) Bảng thời gian mục tiêu, HP màn và ngân sách vàng vẫn do `src/contracts/powerCurve.ts` quyết định. Nội dung không đặt lại các trị số đó.

## 9. Schema và bàn giao
- Mọi file dữ liệu import kiểu từ `src/data/index.ts` và phải qua validator tương ứng. Validator trả `ValidationIssue[]` (`path`, `code`, `message`); mảng rỗng là hợp lệ.
- Kiểm từng phần: `validateSkillSpecs`, `validateEnemySpecs`, `validateEliteAffixSpecs`, `validateBossSpecs`, `validateWaveTableSpecs`, `validateRouteSpecs`, `validateEventSpecs`, `validateGearTemplateSpecs`, `validateGearSetSpecs`, `validateGemSpecs`, `validateReforgePoolSpecs`, `validateLegendaryEffectSpecs`, `validateTomeSpecs`, `validateRelicSpecs`, `validatePotionSpecs`. Khi đã đủ mọi phần, `validateContentCatalog` kiểm thêm tham chiếu chéo và độ đủ.
- `BossSpec` và `PotionSpec` trùng tên giữa `src/contracts` và `src/data`. File cần cả hai thì đặt bí danh khi import.

| Ticket | Lưu ý |
| --- | --- |
| T12, T21 | Registry T07 giữ một bộ tag, cooldown và pha cho mỗi chiêu, nên biến thể không đổi cooldown/pha. `SkillCast` chỉ có tag gốc: behavior phải dùng tag của biến thể khi gọi đòn. Kết liễu đọc HP quái; kéo dùng `moveEnemyToward`; nổ khi hết giờ chạy trong `onProjectileTick`. Sim không giảm choáng/chậm lên Trùm, behavior phải tự rút còn 30%. |
| T13 | `placeEnemy` đặt sát thương gốc theo màn, behavior tự nhân `damageMultiplier`. Quái `selfDestruct` tự chết vẫn tính tiến độ màn nhưng không cho XP. |
| T13, T22 | `spawnEnemy` tự đặt HP theo màn. Quái do Trùm gọi và con của `phanTach` phải ghi đè HP theo `hpRatio`/`childHpRatio`. |
| T14 | Nhân XP theo `hpWeight` của hình thái (mục 4). |
| T17 | `xpPct`, `goldIncomePct`, `shopPricePct`, `rerollCostPct`, `waveHealPct` áp ở vòng chạy ván; phần còn lại áp trong sim. |
| T22, T23 | Sim chưa có kênh làm chậm hero: `hanSuong` và băng của M20 chỉ gây sát thương. |
| T23 | Điều kiện trước: `src/contracts/enemies.ts` và `src/data/schema/bosses.ts` phải hỗ trợ hành riêng cho từng thân Trùm (M15). |
| T24 | `RunState` chưa lưu hiệu ứng cho màn sau, nên mọi thưởng/phạt đều áp ngay. |
| T25 | Mục tiêu tỉ lệ nhu cầu/vàng 1.18–1.35 giữ nguyên. Vàng từ ngã rẽ và Biến cố nằm trong phần chênh ~650g của GDD §5.1. |

## 10. Nhật ký thay đổi
- **T39 (cân bằng 5 lối chơi × 2 phái):**
  - Chiêu Huyền Lôi: `loiTrong` 28 → 34 (+12/cấp); `tranPhu` 10 → 13 (+5.2); `thienTeTanLoi` 88 → 76 (+26), `-b` ×1.4 → ×1.15; `lietDiaChan` 60 → 72 (+25); `thienLoiVong` 17.29 → 30 (+7.1); `loiTruongTran` 86.4 → 72 (+20.8), `-a` ×0.38 → ×0.34; `danLoiQuyNguyen` +6% sát thương, +8% tốc đánh (+1.5%/cấp).
  - Chiêu Liệt Hỏa: `viemBocTram` 23 → 20 (+6.8); `chuTuocAn` 126 → 100 (+24.5); `cuuDuongLienHoa-a` quỹ đạo 105 → 80, bán kính lưỡi 22 → 40; `nhienHuyetCong` +12% (+2.5%/cấp).
  - `hpScale` Trùm M10 0.89 → 0.86, M15 0.915 → 0.93, M20 0.58 → 0.66, M25 0.45 → 0.48; hệ số sát thương Vùng 3 đầu 0.6 → 0.54, Vùng 3 cuối 0.55 → 0.49, Vùng 4 0.18 → 0.17.
- **T37 (cây kỹ năng, tích điểm giữa màn):**
  - Lên cấp không còn mở bảng chọn trong màn; điểm được tích và cộng ở khoảng nghỉ (ngã rẽ, cửa hàng, lò rèn).
  - `POWER_ANCHORS.dpsSingleP50` M1 28 → 26 (màn đầu không còn sức mạnh giữa màn); `hpScale` Trùm M15 0.834 → 0.915 (bot dồn điểm và sàn chiêu mở đường làm Huyền Lôi M15 p90 dưới 60s); Ải 16–19 `standard` 0.78 → 0.82, `swarm` 0.53 → 0.535 (giữ p50 M16 trong 71–136s).
  - Bot cân bằng đi nhánh Hộ Pháp tới buff thủ T2 trước, nâng chiêu mở đường tối đa Lv5, rồi chọn theo ưu tiên cũ trong 4 lựa chọn ngẫu nhiên.
- **27/12/2026 — T33 (chỉnh kinh tế sau RC):**
  - Trần vàng Biến cố `duongHiem` 175g, `nhatNgoai` 74g (không phải 145g: với 145g tổ hợp xấu nhất vẫn là 721g); M5 Quan Đạo 50% → 40%. Vàng thưởng xấu nhất 885g → 650g.
  - Đan Dược tối đa 3/3/2/2/2, giá ×1.35; Đổi hành 90/150/220g; Tái luyện 70g (+30g), 70% trên của dải, không trùng chỉ số cũ.
  - Giữ cổng 60–180s / p25 ≤ 168s: `dpsSingleP50` M25 601 → 583, M30 700 → 679; `hpScale` Trùm M15 0.89 → 0.879, Trùm M30 0.60 → 0.568, màn `swarm` M11–14 0.50 → 0.51.
- **27/12/2026 — T33b (nối tiếp T33):** HP của `nhatNgoai` 15% → 8% (trần vàng 74g giữ nguyên); cổng p25 ≤ 168s → 165s; `hpScale` Trùm M15 0.879 → 0.834, Trùm M30 0.568 → 0.543.
- **27/12/2026 — T31b (cổng audit tự động `npm run test:audit`, không đổi dữ liệu game):**
  - Bot p50 chi tối đa 100% ví đã trừ tỉ lệ nhặt (tức ≤ 85% `GoldBudget`), chia theo kế hoạch nguồn chi: trang bị 41%, cường hóa 27%, ngọc 12%, thuốc 15%, tái luyện 5%, Biến cố 0%. Trước đó ví bị nhân 85% hai lần.
  - Cổng thời lượng cả ván cần ít nhất 3 seed; `test:balance` mặc định chạy seed 1–3.
  - Audit 10 seeds: chi 97.9% ví p50; DPS `p90/p25` cao nhất 1.66; lệch hai phái 3.7%; 0 chết.
- **27/12/2026 — T25b (Hội tụ hai phái 30 màn với đồ thật, 10 seeds):**
  - Hạ sát thương đầu ván không khóa của Liệt Hỏa, giữ sức mạnh ở Lv4 và tăng nhẹ ở Lv5–6: `hoaTienLienChau` CD 0.95s → 1s, gốc 12 → 9.8 (+2.6/cấp); `phiDaoHoiToan` 31 → 25 (+7.6/cấp); `viemBocTram` 28 → 23 (+7.8/cấp); `xichViemXung` 96 → 82 (+12.8/cấp). Không đụng trang bị, `ENHANCE_STEPS` hay trị số đã khóa.
  - Hội tụ `POWER_ANCHORS.dpsSingleP50` = `round(0.5 × (HL_p50 + LH_p50))` → `[28, 112, 218, 313, 441, 601, 700]` (HL/LH p50: W1 26.4/29.9, W5 97.3/125.7, W10 195.2/239.9, W15 302.3/322.8, W20 423.7/458.6, W25 576.9/624.9, W30 654.2/745.3), cập nhật `hpScale` tương ứng ở `w01_10.ts` và `w11_30.ts` (M15 Trùm 0.89, M20 Trùm 0.58 / `damageScale` 0.22, M25 Trùm 0.45, M30 Trùm 0.60).
  - Kết quả `test:balance --full` (10 seeds × 3 hồ sơ × 2 phái): 0 chết, 0 vi phạm; trung vị p50 cả ván Huyền Lôi 3000.4s, Liệt Hỏa 2862.8s (lệch 4.8% ≤ 15%); trần DPS `p90/p25` Huyền Lôi 1.66, Liệt Hỏa 1.64 (≤ 1.70).
- **26/12/2026 — T21 (Liệt Hỏa, chỉnh theo bot hai phái):**
  - Cân bằng mục 1.2: cấp 1–3 mạnh hơn và đường cong phẳng hơn (`hoaTienLienChau`, `phiDaoHoiToan`, `viemBocTram`, `hoaVuManThien`, `xichViemXung`); `hoaTienLienChau` gốc xuyên 1 và thêm tag `pierce` (vì vậy không còn +20% xuyên giáp của đòn hẹp); phi đao 560 su/s, `-a` tỏa 1.6 rad; `viemBocTram` tầm 180 (bán kính giữ 55); `hoaVuManThien` gốc r120; `phanThanQuyet` 12s / 6s, hào quang r120.
  - Sau review: đòn diện rộng giảm theo mục tiêu và ngắm tay không còn lệch hướng khiến bot p25 Liệt Hỏa chết, nên chỉnh thêm: `hoaTienLienChau` bắn dồn nhanh hơn (0.03s, `-b` 0.02s) và đạn to hơn (r14, `-a` r16, `-b` r14); `viemBocTram` 28 sát thương gốc; `hoaVuManThien` 9; `xichViemXung` 96 (+8). Giá trị đã khóa và Huyền Lôi giữ nguyên.
  - Kết quả bot (seed 1): cả hai phái qua 30/30 màn; trung vị cả ván p50 Huyền Lôi 2962.0s, Liệt Hỏa 2951.3s (lệch 0.4%, giới hạn 15%).
  - DPS thô một mục tiêu Liệt Hỏa / Huyền Lôi (build tham chiếu, không đồ mô phỏng): trung vị 1.11, khoảng 0.98–2.03, cao nhất ở M1–5. Đồ mô phỏng của bot chuẩn hóa theo DPS từng phái nên che chênh lệch này.
  - Bàn giao T25: kiểm lại bằng nhiều seed và đồ thật; bot nhạy với RNG nên các trị số trên mới được xác nhận ở seed của cổng kiểm tra.
- **26/12/2026 — T14b (v2.0 → v2.1):**
  - Tuning màn: `WaveHP` M1 -15%, M9 -22%; sát thương quái M8 +15%; `quatLua` của M10 bay nhanh +12% và bắn dày +12% (CD ÷1.12); HP Trùm M10 hệ số 0.88 → 0.85 để bù (ở 0.88 bot p25 chết). M5 không có đòn bắn đạn.
  - T17/T18: `canLongVan`, `ungCuoiGio`, `doanHonDao`, `ENHANCE_STEPS`, cộng hưởng +8 theo ô, giá `lucDan`/`tocDan`, lỗ ngọc đồ Hiếm, giới hạn Lò Rèn, trần `shieldBreak`, màu độ hiếm.
  - Đã khóa cho ticket sau (code hiện chưa đổi): T21 (chiêu và buff Liệt Hỏa), T23 (Trùm M15–M30, `hoaBinh`, mục tiêu thời gian).
