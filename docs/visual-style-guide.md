# Wuxia Man – Độc Hiệp | Cẩm nang thị giác T10

Áp dụng cho [GDD v1.2](GDD-source-of-truth.md) §§1–9 và [kế hoạch](rework-plan.md) T15 (UI M2), T19 (Túi đồ), T26 (VFX), T27 (3D). [Phiếu sản xuất](asset-prompts.md) dùng cùng mã màu, hình dấu và quy ước tỉ lệ. GDD quyết định luật; số đo bố cục, nét vẽ và ngân sách con dưới đây là quy chuẩn mỹ thuật, không thay đổi mô phỏng.

## 1. Thủy Mặc Võ Hiệp

Nhìn từ trên xuống phải nhận ra **mình ở đâu, chỗ nào sắp trúng đòn, ai ra đòn** trước khi đọc chi tiết. Nền là giấy nhuộm mực, đá và cây là mảng cọ khô; người là hình cắt giấy ba sắc độ, chiêu là một đường vận bút có đầu nặng và đuôi tơi. Dành sắc bão hòa cho thông tin. Không phủ nhiễu giấy lên chữ, mặt người hay vùng né. Không dùng quầng neon toàn cảnh, viền đen dày đều, kim loại phản chiếu như gương hoặc họa tiết vay mượn.

- Three.js WebGL2, góc nhìn kiểu isometric bằng `PerspectiveCamera` (T09 `src/render/camera/isometricCamera.ts`): FOV dọc 30°, pitch 50° nhìn xuống, yaw 45°. Trục đứng +Y, sàn XZ, `facingRadians = 0` hướng +X. Dựng mẫu đúng góc này; so cả hướng tiến về và quay lưng camera. `50 su = 1 world unit` (wu); sàn chơi từ −24 đến +24 wu mỗi trục. Không suy bán kính va chạm từ model hay CSS px.
- Dùng chiều cao Hero đứng thẳng làm chuẩn H. Hero có vùng sáng liên tục từ đỉnh đầu tới vai, tà áo chẻ chỉ hướng; quái thường 0,65–0,95 H, Trùm 1,35–1,8 H. Nhận ra vai, vũ khí và khoảng âm giữa tay với thân ngay khi thu hình còn 32 px. Tinh Anh giữ dáng gốc, thêm dấu trên vai, không phóng to hitbox.
- Một hướng sáng chính từ trên trái màn hình, bóng phẳng hai bậc, mép giấy sáng ở phía ngược lại; nếp áo lớn bám chuyển động. Đặt vật cao sau biên. Nếu chiếu đè lên đường chạy, cắt phần che bằng dither/alpha test hoặc ẩn cả cụm, không làm mờ nhiều tầng.
- Trương Cổ: vai ngang, tay áo vuông, bùa đá và đường lôi gãy. Tô Yến: vai xéo, đuôi tóc cao, hai vạt như đuôi én và lưỡi cong. Nhận ra hai người khi tắt màu, không phụ thuộc trang bị. Chân dung, icon và mesh phải lặp lại cùng hai dấu chính.

## 2. Hệ màu và độ tương phản

Mã `#RRGGBB` là **sRGB đầu ra**. Albedo/emissive khai báo sRGB, tính sáng ở linear; mask, dữ liệu và normal không chuyển gamma. So màu sau tone mapping, fog và hòa trộn, không so trực tiếp giá trị linear trong shader. UI dùng màu đặc, không để nền trận quyết định độ đọc.

### 2.1. Ngũ Hành

| Hành / ID | Primary | Emissive / accent | Trail | Dark contrast | Hình dấu và nhịp nét |
|---|---|---|---|---|---|
| Kim `kim` | `#FCE39A` | `#FFF9DD` | `#CEAE62` | `#382D16` | Thoi khoét giữa, lát cắt thẳng song song |
| Mộc `moc` | `#82E6A3` | `#DAFFCF` | `#409A70` | `#103725` | Chồi hai lá lệch, nhánh rẽ chữ Y |
| Thủy `thuy` | `#80DCFF` | `#E0FAFF` | `#478FC4` | `#102B45` | Giọt rỗng, hai lượn sóng mềm |
| Hỏa `hoa` | `#FF946F` | `#FFE4A3` | `#D25943` | `#481D21` | Lửa ba chóp lệch, tàn ngắn hướng lên |
| Thổ `tho` | `#D4B0FF` | `#F6EAFF` | `#9571C1` | `#302043` | Núi ba bậc đế ngang, vết nứt gấp khúc |

Primary là thân nét và mặt dấu. Accent chỉ ở điểm phát/va chạm, tối đa 1/5 diện tích dấu; không cần bloom. Trail dùng cho đuôi nhạt dần, không dùng cho biên trúng đòn. Dark contrast làm viền 1–2 px giữa dấu và nền sáng. **Lôi là motif của Thổ**, không phải hành thứ sáu. Màu hành nằm trong dấu; tư cách địch/ta do đường bao, độ hiếm do khung, trạng thái vòng do cạnh nối.

### 2.2. Bốn vùng và ngưỡng nền

Ba mẫu mỗi sàn theo thứ tự **mực sâu / màu chính / điểm sáng tối đa trong vùng đi được**. Ánh sáng và sương chỉ nhuộm cảnh, không nhuộm dấu chân, đạn, telegraph hoặc UI. Giữ ít nhất 70% mặt sàn ở màu chính hoặc tối hơn; vân ngắn, không tạo vòng tròn kín hay mũi tên giả.

| Vùng, màn, hành | Sàn | Ánh sáng, sương | Dáng cảnh, vật điểm và mối nguy |
|---|---|---|---|
| 1 · Trúc Lâm Hắc Phong · M1–7 · Thổ/Kim | `#1B302D` / `#30463C` / `#405646` | Bình minh xanh ngọc, tia xiên vàng nhạt, sương `#91AD9C` ngoài bìa | Trúc thẳng cao, đá bẹt, lá quét chéo; cổng tre gãy ở biên. Cọc tĩnh có chân đế khía và biên nguy hiểm; không rải cọc trang trí trên đường. |
| 2 · Cổ Trấn Đèn Đỏ · M8–15 · Hỏa/Mộc | `#291E2B` / `#44323D` / `#5D454B` | Trăng tím lạnh, đèn hổ phách cục bộ, khói `#926579` sau mái | Phiến đá ngang, mái cong, giá hàng thấp; cổng ngói treo đèn vuông. Bẫy hỏa có ghi lò và nét báo; đèn tĩnh không chớp đỏ. |
| 3 · Tuyết Sơn Hàn Cốc · M16–23 · Thủy/Kim | `#233446` / `#364C61` / `#435B70` | Trời bạc tán xạ, sương `#A6C3D6` sau sống núi | Mặt băng lam lì, đá vát tam giác, thông gãy, đèo hai mỏm. Tuyết trắng chỉ ngoài biên; vùng băng chậm có răng cưa hướng vào và vân sáu nhánh. |
| 4 · Ma Điện Vô Diện · M24–30 · hỗn hợp | `#211D2C` / `#392F40` / `#564351` | Ngược sáng đồng trầm, tro `#865657` quanh chân tường | Đá bazan lớn, thạch trụ vuông cụt, cửa mặt nạ rỗng. Dung nham sáng trong khe ngoài biên; không ngụ ý có sát thương nếu sim không phát hazard. |

**Kiểm tra T26.** Với độ chói tương đối sRGB `L`, tỉ lệ là `(L sáng + 0,05) / (L tối + 0,05)`. Các giá trị dưới đây là tỉ lệ tính từ primary đặc trên mẫu sàn sáng nhất, làm tròn hai chữ số, không phải phép đo thiết bị.

| Nét đặc | V1 | V2 | V3 | V4 |
|---|---:|---:|---:|---:|
| Kim | 6,29 | 6,86 | 5,59 | 7,16 |
| Mộc | 5,23 | 5,71 | 4,65 | 5,95 |
| Thủy | 5,16 | 5,62 | 4,58 | 5,87 |
| Hỏa | 3,68 | 4,02 | 3,27 | 4,19 |
| Thổ | 4,34 | 4,74 | 3,86 | 4,94 |
| Biên địch `#FF1F5A` | 2,11 | 2,30 | 1,87 | 2,40 |

Biên địch đỏ thắm tách sắc khỏi Hỏa `#FF946F` nhưng không đạt 3:1 nếu đặt trực tiếp lên sàn: **bắt buộc lót mực `#101820` cả hai phía** (4,75:1 với biên).

Yêu cầu ≥3:1 cho biên, glyph, focus và thanh trạng thái so với nền kề; ≥4,5:1 cho chữ. Nếu ánh sáng, quái hoặc VFX làm mất chuẩn: giảm sáng nền trước, thêm viền mực đặc `#101820` và lõi giấy `#FFF6DA` ở nét bắt buộc; không tăng opacity toàn vùng. Kiểm lại cả thang xám, mô phỏng protanopia, deuteranopia và tritanopia: phải gọi được hành bằng hình, nhận địch bằng ngạnh, đọc bậc bằng huy hiệu.

### 2.3. Mực UI và bốn bậc trang bị

Nền bảng `#101820`, thẻ `#1D2934`, chữ chính `#F0E7D3`, chữ phụ `#B7C4CC`, focus và CTA chính `#FFF6DA` trên mực hoặc chữ mực trên giấy. HP `#FF948E`, Khiên `#80DCFF`, EXP `#4DE3C1` (cùng màu pickup `xp`). Tăng `#76E2B0` kèm `↑ +`, giảm `#FF948E` kèm `↓ −`, không đổi `#B7C4CC` kèm `=`. Phân biệt thanh bằng tim, khiên gạch chéo và cuộn thư, không chỉ bằng màu.

Theo GDD §5.2, bậc `uncommon` là **Quý**; dùng `[QUÝ]` trên mọi màn.

| Bậc / tag | Màu khung, tag | Khung tại ô 56 px | Huy hiệu góc trên trái | Glow trên Tooltip |
|---|---|---|---|---|
| `common` `[THƯỜNG]` | Xám đá `#B7C4CC` | Đơn 1 px, góc vuông | Một đĩa tròn đặc | Không |
| `uncommon` `[QUÝ]` | Xanh lam `#73B9FF` | Kép 1 px, khe 2 px, hai chấm góc | Hai hạt tròn song song | Không |
| `rare` `[HIẾM]` | Vàng kim `#FFD05B` | Nét 2 px, vát bốn góc 6 px | Sao năm cánh | Bóng trong tĩnh 4 px, alpha 0,16 |
| `legendary` `[TRUYỀN THUYẾT]` | Tím son `#E0A0FF` | Kép 2 px, long văn ở hai vai khung | Ấn triện vuông có rãnh xoắn | Bóng trong tĩnh 8 px, alpha 0,24 |

Huy hiệu 16 px trên đế mực, không nhỏ hơn 12 px ở bản gọn. Khung và huy hiệu luôn đi cùng icon; tên bậc viết đủ trong thẻ có chữ, Tooltip và nhãn truy cập. Tắt glow trong lưới, HUD, chế độ đồ họa thấp; không rung/nhấp nháy báo độ hiếm. Focus nằm **ngoài** khung, không thay khung. Không suy bậc từ giá, hành hoặc số lỗ.

## 3. Đọc trận và VFX (T26, T27)

### 3.1. Thứ tự ưu tiên khi chồng hình

1. **Hero** — viền giấy `#FFF6DA` 2 px có lót mực, hai ngoặc hở ở chân và mũi chỉ hướng. Duy trì tâm chân khi bị vây; không dùng vòng kín như đòn địch.
2. **Telegraph và đạn địch** — biên đỏ thắm `#FF1F5A` 2 px, lót mực 1 px mỗi phía, ngạnh tam giác hướng vào phần nguy hiểm. Đạn có đầu thoi đặc lõi giấy, đuôi hai khấc chỉ chiều bay; lõi nhận diện ≥6 px, không nới vùng trúng. Ưu tiên đường báo trên bóng và VFX bạn.
3. **Trùm/Tinh Anh** — khối vai đặc trưng, Trùm có miện và vạch pha, Tinh Anh có 1–2 dấu affix liền kề theo `affixMask`; huy hiệu neo trên đầu, không vẽ quầng dưới chân. Khi đông, bỏ tên nổi trước khi bỏ dấu.
4. **Quái thường** — hai mảng sáng tối, một vật chỉ đòn, không tên/HP thường trực; nghiêng thân theo hướng đánh. Không vẽ viền giấy liên tục như Hero.
5. **VFX bạn** — đường cọ hở, đuôi thuôn, không ngạnh, không tô đĩa đặc. Đạn bạn tròn, chỉ điểm chạm được lóe accent. Cắt đuôi và giảm hạt ở vùng địch cảnh báo.
6. **Sàn và props** — ít tương phản nhất, bóng dính chân; giảm vân, tro, lá, số sát thương và trang trí trước khi giảm tín hiệu chiến đấu.

### 3.2. Ngữ pháp telegraph trên XZ

Chiếu đúng hình `TelegraphShape` theo tâm, `facingRadians` và kích thước từ sim (su → wu). Tròn trên XZ thành ellipse trên màn hình. Đặt biên thật ngay từ frame đầu; chỉ **vạch tiến độ bên trong** di chuyển theo `progress` 0→1, không làm người chơi hiểu nhầm ranh giới. Gạch xiên thưa bên nguy hiểm, để rỗng bên an toàn.

| Hình | Biên thật | Cách đọc tiến độ |
|---|---|---|
| `circle` · đĩa | Tâm + `radius`, toàn đĩa nguy hiểm, chấm giữa | Vạch nở từ tâm đến biên |
| `ring` · vành | Hai đường `innerRadius`, `outerRadius`, hai dãy ngạnh quay vào vành; lỗ giữa an toàn với đòn này | Vạch chạy từ mép trong ra ngoài, không tô lỗ |
| `cone` · quạt | Hai cạnh ở hướng ±`halfAngleRadians`, cung ngoài tại `radius` | Cung nhỏ quét từ đỉnh ra mép, không vượt cạnh |
| `line` · hành lang | Hai cạnh cách trục `halfWidth`, chặn đầu và cuối cách nhau `length` | Chữ V chạy từ nguồn tới đích; không biến thành tia mảnh |

- `windup`: hiện toàn bộ đường báo ngay khi bắt đầu, M1–5 **≥0,75 s**. `active`: tại thời điểm giải đòn, đổi vạch thành nét giấy đặc một lần. `recovery`: bỏ báo nguy ngay khi hết hitbox; dư âm co về nguồn ≤120 ms, không còn ngạnh. Với `field` còn hiệu lực, giữ biên và vân tới khi sim kết thúc. Hủy đòn thì bỏ cả vạch lẫn lóe.
- Không tự đặt thời lượng, HP đổi pha hay bán kính từ clip. Theo `WorldSnapshot` mỗi frame render và `SimEvent` (`telegraphStarted`, `telegraphResolved`, `bossPhaseChanged`, `affixTriggered`, `skillPhaseStarted`); không chờ nhịp HUD. M30 thay cả dấu và màu theo hành mới; M15 tách nguồn và hướng từng thân.
- Hiệu ứng `chain` nối đúng thứ tự nảy; `pierce` là một đường xuyên; `orbit` là vật nhỏ trên quỹ đạo hở; `zone` là góc cọ đứt; `nova` là xung tan. Thể hiện biến thể bằng đầu nét tách đôi hoặc đuôi móc theo icon A/B, không vẽ thêm mục tiêu giả. Khiên vỡ: hai nửa huy hiệu tách, không thêm mặt cầu trong suốt.

### 3.3. Ngân sách render và tải

- **≤3 lớp trong suốt tại mỗi pixel**, kể cả additive, không phải ba nhóm tùy ý chồng sprite. Mốc phân bổ: 1 bóng chân, 1 trường/đòn địch, 1 đuôi/hạt bạn. Vẽ lõi đạn, viền và ngạnh bằng geometry đặc/alpha test, dùng depth bias chống z-fighting. Fog trong shader nền. Không dùng billboard sương xếp lớp.
- Trong mỗi nhóm, dùng stencil giới hạn một lần blend/pixel hoặc gộp mask trước khi tô. Nơi nhiều đòn giao nhau giữ mọi đường biên đặc, ưu tiên phần tô sắp trúng nhất. Nếu hết chỗ: bỏ hạt → đuôi bạn → phần tô phụ; giữ biên, hướng và Hero. Bóng dùng **một `InstancedMesh`**; không shadow map động. Batch theo material/atlas, dùng pool và buffer tái sử dụng, không cấp phát trong combat.
- Tối đa **3 `SkinnedMesh` đồng thời** cho cả cảnh: Hero + hai thân Song Đao ở M15; vũ khí cứng gắn socket. Quái `InstancedMesh` dùng vertex-mask. Không tăng trần khi đổi pha, đổi LOD hoặc mặc đồ.
- **≤8 MB/vùng** là tổng file nén cần cho vùng trên mobile, không phải RAM/VRAM: `.glb` Draco hoặc Meshopt 3,0 MB + KTX2/WebP và atlas UI 2,5 MB + audio 2,0 MB + dự phòng 0,5 MB. Tính cả phần dùng chung một lần trong từng vùng, không đếm texture nhúng hai lần. Nạp theo vùng, giải phóng tài nguyên riêng khi rời, đo riêng bộ nhớ sau giải nén. Tới Title **<500 KB gzip**, không tải trước model/atlas trận.
- Kiểm trên 80 quái sống (`MAX_ACTIVE_ENEMIES = 80` mọi máy) + 100 đạn + VFX, kể cả giao nhiều vành: ≤100 draw calls/frame, p95 frame time ≤16,67 ms desktop iGPU/M1 (≥60 FPS), ≤28,57 ms mobile Snapdragon 7-series/iPhone 12 (≥35 FPS) trên máy thật. Sim 60 Hz, <4 ms/step trên Node/V8. Hạ LOD và trang trí, không hạ số quái hoặc rút ngắn cảnh báo.

### 3.4. Năm trạng thái trên thực thể (`ENTITY_FLAGS`)

Tint cộng emissive theo T09 `mobAnimation.ts`. Dấu (T26) màu giấy `#F0E7D3` trên đế mực, 12–16 px trên đầu; hiện tối đa hai dấu theo thứ tự ưu tiên của bảng, tint vẫn cộng dồn.

| Cờ | Tint thân | Dấu | Chuyển động |
|---|---|---|---|
| `stunned` | Không đổi | Ba sao đặc xếp cung | Thân ngừng nhún; sao đứng yên |
| `shielded` | Xám trắng nhạt | Khiên ngũ giác | Tĩnh; vỡ thành hai nửa khi mất |
| `burning` | Cam | Lửa ba chóp | Tint chập chờn khoảng 2 Hz; dấu tĩnh |
| `bleeding` | Đỏ sẫm | Hai giọt đặc lệch cao | Tĩnh |
| `slowed` | Lam | Hai chữ V chúc xuống | Tĩnh |

`prefers-reduced-motion` giữ tint và dấu, bỏ chập chờn.

## 4. Bố cục và tương tác (T15)

### 4.1. Khung dùng chung

- Preact + CSS đọc View Model TypeScript thuần. Đơn vị dưới đây là **CSS px**, không nhân `devicePixelRatio` vào layout. Canvas tràn `100dvw × 100dvh`; mỗi mép UI lùi `env(safe-area-inset-*, 0px)` **cộng** lề. `W × H` bên dưới là phần còn lại sau khi trừ cả bốn mép; gốc trên trái. Tính lại khi xoay, đổi thanh trình duyệt hoặc mở bàn phím; giữ lựa chọn và vị trí cuộn.
- Lưới 4 px; khoảng cách 4/8/12/16/24/32. Panel mực đặc, bo 8, viền 1, đệm 12 mobile/20 desktop. Header và footer là hàng riêng, thân `min-height: 0` cuộn dọc; không đặt nút xác nhận đè dòng cuối. Chữ dài xuống dòng, không cuộn ngang cả màn. Bảng nhiều cột chuyển thành cặp nhãn–giá trị.
- Tiêu đề dùng `Georgia, "Times New Roman", serif` đậm; nội dung `system-ui, "Segoe UI", sans-serif` 400/600, số `tabular-nums`. Cỡ/dòng: logo 40/52 (mobile 28/38), tiêu đề 24/32 (20/28), thân và nút 16/24, nhãn 14/20, số HUD 12/16. Không giả thư pháp bằng font thiếu tiếng Việt; thử “Huyền Lôi Tông”, “Phượng Hoàng Niết Bàn”, “Đổi hành”, “+1.250”. Không cắt dấu trên/dưới.
- Mọi vùng bấm ≥44×44, cách nhau ≥8, kể cả Đóng, tab, slider và nút icon. Hình nhỏ hơn được khi hit area đủ rộng. Phần chỉ báo không bắt pointer. Focus: vòng giấy 2 px, offset 2, đế mực; di chuyển theo thứ tự đọc bằng Tab/Shift+Tab, phím hướng/D-pad trong lưới, Enter/Space/A chọn, Esc/B quay lại khi cho phép. Cuộn focus vào tầm nhìn, không chỉ hover.

| Chế độ (xét theo thứ tự) | Mép cộng thêm | Khung màn, modal và thẻ |
|---|---:|---|
| Desktop: viewport ≥1024 rộng và ≥600 cao | 24 | Màn giữa rộng `min(W,1120)`, hai cột 320 + phần còn lại, khe 24; modal giữa rộng tối đa 840, cao tối đa `min(H,760)`. Header 64, footer 64. |
| Mobile ngang: rộng > cao, không thuộc desktop | 8 | Header/footer 48. Khi W ≥504 chia 200 + khe 12 + phần còn lại; mỗi cột cuộn dọc. Modal giữa rộng `min(W,720)`, cao tối đa H. |
| Mobile dọc và còn lại, kể cả 360 px | 12 | Một cột, rộng `min(W,560)` căn giữa; header/footer 52. Modal dạng bottom sheet rộng bằng cột, cao tối đa H. 360 không tai thỏ còn 336. |

Nếu W không đủ hai cột thì xếp dọc; H <320 bỏ tranh và gộp tiêu đề phụ vào thân cuộn. Header/footer là chiều cao tối thiểu; khi phóng chữ làm thân còn <96 px, cuộn cả panel. Overlay chặn input nền, trả focus về nguồn khi đóng, hủy joystick đang giữ. Nút quay lại không xác nhận lựa chọn, không bỏ qua modal bắt buộc.

### 4.2. HUD chiến đấu

**Không có đồng hồ màn, countdown, thời gian đã trôi hoặc thanh giả thời gian.** Chỉ hiển thị `Ải n/30`, tiến độ tiêu diệt theo `1 − remainingHpRatio`, không suy từ số quái đang sống. Thời gian màn thuộc Results. CD của chiêu, buff và lướt là thông tin riêng từng ô. HUD lấy mẫu **10–15 Hz** (mặc định 12 Hz), chỉ cập nhật phần đổi; input, camera và báo đòn không bị giới hạn bởi nhịp này.

| Vùng neo | Desktop chuột/phím hoặc gamepad | Mobile dọc, mẫu 360×640 | Mobile ngang, mẫu 640×360 |
|---|---|---|---|
| Trên trái, y=0 | Khối sinh lực 280×56 | 160×44 | 196×44 |
| Trên phải | Pause 48×48 sát phải; tiến độ 224×44 căn giữa mép trên | Pause 44×44 sát phải; tiến độ chiếm khoảng giữa sinh lực và Pause, cách mỗi bên 8 (116 px tại W=336) | Pause 44×44; tiến độ 160×44 căn giữa khoảng trống |
| Dưới hàng trên | EXP cao 6, y=60, rộng W | EXP cao 4, y=48, rộng W | Như dọc |
| Ngay dưới EXP, cách 4 | Icon Truyền Thuyết 24 px bên trái; thanh Trùm 360×32 giữa | Icon 16 px, khe 4 bên trái; Trùm bên phải rộng `W−104`, cao 28 | Icon 16 px trái; Trùm 240×28 giữa |
| Sát đáy | Căn giữa: 4 ô chiêu 48, cách nhóm 16, 2 buff 48, lướt 56; khe trong nhóm 8. Hiện phím theo binding, không joystick | Joystick trái và cụm buff/lướt phải; 4 ô chiêu 28, khe 4, căn giữa hàng ngay trên hai cụm, đáy cách đáy H 120 | Hai cụm sát góc như dọc; 4 ô chiêu 32, khe 4, căn giữa sát đáy, không nằm dưới ngón tay |

- Khối sinh lực: dòng 1 tim + `HP hiện/tối đa`; dòng 2 thanh HP cao 8, dưới là Khiên cao 4 gạch chéo; dòng 3 `Cấp n` trái, khiên `+giá trị` phải. Không cộng khiên vào HP. Khiên vượt thang Max HP vẫn ghi đủ số. Tiến độ có nhãn ải phía trên thanh 6 px. Khi W <416 dùng hàng trên của bố cục dọc kể cả khi nằm ngang; dưới 320, sinh lực chiếm 48% W, tiến độ dùng phần còn lại trừ Pause và hai khe. Không để nhãn đè Pause.
- M15 chia hàng Trùm thành hai thanh cùng chiều, khe 8, dấu một/hai vạch và HP riêng theo `uid`; M30 đặt dấu hành hiện tại cạnh vạch pha. Thu tên thành dấu khi hẹp, giữ tên đầy đủ trong Pause. Dãy Truyền Thuyết theo thứ tự 5 ô, chỉ hiện món đang mặc; chớp viền một lần khi `legendaryTriggered`.
- Bốn ô chiêu tự thi triển là **chỉ báo**, không phải đích chạm. Hai buff chủ động và lướt là nút. Ô trống có gạch ngang; ô học có icon, cấp và dấu biến thể. CD: màn quét tối + số giây làm tròn lên, xóa số khi sẵn sàng. Buff đang chạy có cung ngoài sáng riêng, không thay số hồi. Ghi tên và mô tả đầy đủ trong Pause.
- Touch kể cả tablet rộng: thay cụm đáy desktop bằng bố cục touch theo W. Joystick cố định 112×112, tâm cách trái và dưới 56, núm 44, hành trình 34, dead zone 6. Cụm phải 112×112: lướt 56 sát góc dưới phải; buff 1 và 2 kích thước 48 lần lượt ở trên và bên trái lướt, khe 8. Khi W ≥400 đặt chiêu giữa hai cụm như ngang, nếu không thì đặt phía trên. H <360 và W <400 chuyển hàng chiêu ngay dưới hàng Trùm, giảm hình joystick còn 88, hành trình 22, giữ núm và nút.
- Touch dùng auto-aim mặc định, hỗ trợ giữ di chuyển và nhấn buff/lướt đồng thời bằng pointer riêng. Thả, `pointercancel`, mất focus hoặc Pause trả trục về 0. Desktop WASD + chuột ngắm, gamepad dùng hai cần; hiển thị gợi ý theo thiết bị cuối. Giữ vùng giữa màn quanh Hero trống, không có toast che chân.

### 4.3. Màn và luồng

`Title (⇄ Settings/Codex) → Chọn Phái → Combat (⇄ Level-Up/Pause) → Giữa ải → Combat`. Giữa ải hiển thị đúng `RunPhase` và offer, không tự thêm bước. Hạ M30 → Victory, chết → Game Over; cả hai vào Results, không Shop sau M30. Pause, Túi đồ và Debug là overlay, không tự đổi ải.

| Màn | Bố cục rộng | Khi một cột / thao tác |
|---|---|---|
| Title | Nửa trái tranh núi bằng SVG nhẹ, nửa phải cột 320: logo, Tiếp tục nếu save hợp lệ, Ván mới, Bách khoa, Cài đặt | Logo trên, nút rộng cột cao 48, khe 8; bỏ tranh trước. Chỉ hiện chức năng đã tích hợp. Xác nhận trước khi thay ván. |
| Chọn Phái | Hai thẻ bằng nhau, khe 16, chân dung 4:5, dấu hành, tên, lối đánh, dải kỹ năng; Bảo vật và Bắt đầu ở cuối | Hai hàng thẻ, chân dung 72×90 trái, chữ phải, chi tiết thẻ chọn bên dưới. Trương Cổ mở sẵn; Tô Yến khóa kèm “Hạ Trùm ải 5”. Chọn đúng một Bảo vật khi có, ghi cả đánh đổi. |
| Level-Up | Tiêu đề cấp; các thẻ bằng nhau, tối đa 3 thẻ mỗi hàng, icon 48, tên, tag, cấp cũ → mới, thay đổi và nút chọn | Xếp dọc, icon 40 trái. Theo `levelUpOffer`, tối đa 4 chiêu + 2 buff, Lv 6. Lv 4 chiêu chủ động: đặt A/B cạnh nhau khi đủ chỗ, nếu không xếp hai hàng; nêu rõ khác biệt. Chọn một lần rồi về `resumePhase`, không đóng bằng chạm ngoài. |
| Pause | Modal rộng 360: ải, phái, tóm tắt build, Tiếp tục, Túi đồ, Cài đặt, Về Title | Cột nút 48; Túi đồ trở về Pause, không chạy lại combat. Hỏi trước khi bỏ ván. |
| Settings | Modal rộng 560: nhãn trái, giá trị phải; âm lượng tổng/nhạc/SFX, chất lượng thấp/vừa/cao, auto-aim, rung màn | Nhãn trên control, slider có số; Quay lại về đúng nguồn Title hoặc Pause. Lỗi lưu hiện tại chỗ. |
| Debug / Sandbox | Ngăn phải rộng 320 thu gọn được; hitbox, telegraph, FPS/draw calls, nhảy màn, hai phái, build | Sheet riêng; đóng để xem trận, không nhập nút Debug vào HUD thường. |
| Bí Kíp | Sau M5/10/15/20/25, một trong ba thẻ như Level-Up, nêu tag cộng hưởng | Ba hàng; không thêm thẻ sau M30. |
| Path Map / Biến cố | Sau M2/5/10/15/20/25: hai nhánh song song cùng đích Trùm; ghi khoảng màn, mật độ, thưởng, Nghỉ dưỡng +25% HP nếu có | Hai thẻ dọc chung đích, chọn một. Biến cố `?`: modal 480, tách Được/Mất, lựa chọn và Từ chối; khóa click ngoài, không tự chọn. |
| Shop | Header vàng, Túi đồ, Đổi hàng kèm giá; hai tab **Trang bị & Ngọc / Chỉ số (Đan Dược)**; lưới trái và chi tiết phải | Lưới hai cột hoặc hàng đơn khi chữ lớn; Đan ghi trước → sau, số mua/trần vùng, giá kế. Footer Lò Rèn / Vào ải. |
| Forge | Chọn ô/món bên trái, kết quả và phí bên phải; **Cường hóa / Khảm ngọc / Tái luyện & Đổi hành** | Ba mục xếp dọc nếu không đủ nhãn. Ghi `+8` cộng hưởng, gắn/gỡ, xem trước vòng; tái luyện đối chiếu Giữ cũ / Lấy mới, không che quyết định bằng đóng ngoài. |
| Game Over / Victory, Results | Kết quả, ải và nguồn hạ gục nếu có; build theo bậc trái, thời gian từng màn và DPS từng chiêu phải | Tóm tắt trước, chi tiết theo mục cuộn, Chơi lại / Title cuối. M2 có Game Over, M6 bổ sung lịch sử, mốc mở khóa; không thưởng chỉ số vĩnh viễn. |
| Codex | Danh mục quái, đồ, kỹ năng, biến cố và lịch sử build trái; chi tiết phải | Danh sách → chi tiết → trở lại đúng hàng; mục chưa biết dùng bóng mực và khóa. |

### 4.4. Nhịp phản hồi

Nhấn đổi nền trong 80 ms; chọn hiện dấu kiểm trong 120 ms; modal trượt 12 px và hiện trong 160 ms, đóng 120 ms. Mất HP giữ đoạn hụt 200 ms, số thật cập nhật ngay; hồi phục dùng dấu `+`. Khi command bị từ chối, giữ lựa chọn, giải thích cạnh nút, không phát hiệu ứng thành công. Không rung liên tục, không chớp toàn màn. `prefers-reduced-motion`: bỏ rung, trượt, hạt và glow động, giữ chữ, vạch tiến độ, biên nguy hiểm và thời điểm giải đòn. Không khóa input chờ animation.

## 5. Túi đồ, Shared Item Tooltip và vòng Ngũ Hành (T19)

### 5.1. Một nguồn hiển thị món

Tra `instanceId → GearInstance → defId` và `slotEnhance[slot]`. Dùng cùng component ở Shop, Túi đồ, trang bị đang mặc, Forge, so sánh, Results và lịch sử. Codex chỉ có định nghĩa thì ghi “Mẫu”, không bịa cấp hay lỗ đã khảm. Không đổi màu sau mua/bán, đổi hành, tái luyện, tải lại hoặc chuyển màn.

- **Túi đồ:** từ Shop hoặc Pause. Header Quay lại / Túi đồ / vàng. Desktop: vòng và tóm tắt bộ trong cột 320; phải là lọc theo ô, hành, bậc, Đang mặc, tiếp đến lưới `auto-fill` ô ≥64, khe 8. Ngang dùng cột 200 cho vòng; nếu thiếu chỗ chuyển sang dọc. Dọc: vòng → tóm tắt → Lọc → lưới; ở W=336, đệm 12 hai bên còn 312, năm ô 56 và bốn khe 8. Giảm số cột thay vì thu đích bấm. Trống ghi “Chưa có vật phẩm” hoặc “Không khớp bộ lọc” kèm Xóa lọc.
- **Ô:** icon giữa; badge bậc trên trái, dấu hành trên phải, `+n` dưới phải, dấu kiểm đang mặc dưới trái. Ở kích thước 44, chuyển `+n` và Đang mặc xuống chi tiết. Footer theo món chọn: Mặc/Tháo, So sánh, Đưa vào Forge. Nếu sai pha (ví dụ từ Pause), vẫn cho xem và so, khóa thao tác không hợp lệ kèm lý do. Không tự vào Forge giữa trận.
- **Desktop:** hover/focus mở bản đọc sau 180 ms, click/Enter ghim. Rộng 320, cách nguồn 8, ưu tiên bên phải, lật trái rồi kẹp vào khung an toàn. So sánh ghim hai cột 320 cách 12 nếu W ≥652, nếu không dùng một cột. Chiều cao tối đa H, nội dung cuộn. Esc hoặc nút Đóng bỏ ghim, trả focus.
- **Touch:** chạm chọn, **nhấn giữ 400 ms** mở chi tiết và chặn click nối tiếp; hủy giữ nếu di chuyển >8 px, bắt đầu cuộn hoặc `pointercancel`. Có nút Chi tiết 44 cho người không giữ được. Sheet rộng `min(W,560)`, tối đa 85% H (ngang H <400 dùng H), tay nắm có vùng kéo cao 44. **Vuốt xuống ≥64 px** từ tay nắm hoặc khi thân đã cuộn về đầu để đóng; dưới ngưỡng trả về. Có Đóng và Back; không truyền chạm xuống món hay nút Mua. Giữ bộ lọc, ô chọn, cuộn và nguồn mở.

**Thứ tự trong Tooltip:** đầu và nút Đóng cố định, thân cuộn, hành động riêng phía dưới. Không cắt tên Truyền Thuyết, không ẩn dòng bất lợi.

1. Icon + khung + badge, tên, tag bậc, ô, dấu và tên hành, Đang mặc, cấp **của ô** (giữ khi thay món).
2. Chỉ số gốc đã áp bậc; tách phần cường hóa và cộng hưởng `+8`. Dòng ẩn ghi giá trị có hiệu lực, tỉ lệ `0/50/100%`, trạng thái và ô trước gây ra.
3. Từng lỗ rỗng/đã khảm kèm hành, B1–B3; dòng phụ đã tái luyện nếu có. Thường 0 lỗ, Quý 1, Hiếm 1–2, Truyền Thuyết 2. Đọc số thực từ instance.
4. Nội tại theo tag hoặc khối long văn ghi nguyên hiệu ứng Truyền Thuyết, điều kiện và CD theo dữ liệu; báo trùng bản đang mặc. Bộ **Thiên Lôi** (`chain/zone`) hoặc **Huyền Vũ** (phòng thủ/khiên): `n/4`, hai hàng mốc 2/4 món riêng, kiểm hoặc vòng rỗng. Đổi hành và Phản Xung không tắt set.
5. So cùng ô: **Đang mặc → Đang xem**, chênh lệch có dấu và chữ tăng/giảm theo lợi ích (CD thấp hơn là tốt). Dọc dùng từng dòng cũ → mới, không đặt hai Tooltip tràn màn. So cả mất hiệu ứng, mốc bộ, ô kế và thưởng vòng bằng kết quả xem trước, không sửa state. Cuối cùng giá mua/bán hoặc phí nếu đúng ngữ cảnh.

### 5.2. Vòng 5 ô

Vòng vuông cạnh 288 desktop/dọc, 200 ngang, không vượt bề rộng cột. Tâm từng ô ở góc −90° + `i × 72°` trong hệ màn hình (Y xuống), bán kính `(cạnh − cỡ ô)/2 − 4`. Ô 56 khi cạnh ≥260, còn lại 44. Theo chiều kim đồng hồ từ đỉnh: **Vũ khí `weapon` → Áo `robe` → Mũ `hat` → Ủng `boots` → Bội `charm` → Vũ khí**. Tab theo cùng thứ tự. Ô trống hiện bóng loại đồ và “Trống”, không giả hành. Cạnh có mũi tên từ `prev` đến `slot`; trạng thái thuộc **ô nhận**. Không sắp xếp lại theo hành.

- **Tương Sinh:** Kim → Thủy → Mộc → Hỏa → Thổ → Kim. **Tương Khắc:** Kim → Mộc → Thổ → Thủy → Hỏa → Kim. Chú giải có chữ và hình. Hành cùng loại, quan hệ ngược không thỏa điều kiện hoặc thiếu món không tự tạo Sinh/Khắc.
- Đọc `RingEvaluation.slots`, `hiddenStatScale`, `openCount`, `lockedCount`, `bonus` từ rules, không tính bản thứ hai trong CSS. Viền trạng thái nằm trên cạnh nối, không đè khung bậc. Khi chọn ô, in câu giải thích dưới vòng, ví dụ “Vũ khí Kim khắc Áo Mộc · Áo khóa · dòng ẩn Vũ khí còn 50%” nếu Vũ khí đang mở.

| Trạng thái | Cạnh và dấu | Kết quả cần ghi |
|---|---|---|
| `open` · Mở | Nét liền `#76E2B0`, mũi tên và khóa mở | `prev` sinh ô này: 100% dòng ẩn, +1 ô mở. Nếu bị ô sau phản xung, vẫn mở nhưng ghi `½ · 50%`. |
| `closed` · Đóng | Nét đứt `#B7C4CC`, dấu trừ | Dòng ẩn 0%, không phạt. |
| `locked` · Khóa / Phản Xung | Nét gãy `#FF948E`, dấu × và ổ khóa; móc ngược chỉ `prev` | `prev` khắc ô này: 0% ở ô nhận; chỉ giảm một nửa dòng ẩn `prev` nếu `prev` đang mở. Không lan thêm, không trừ stat gốc. |

Giữa vòng ghi `n/5` và số khóa. Dưới vòng đặt hai huy hiệu: **Tam Tài** ba chấm, **Viên Mãn** vòng năm cánh. Khi không khóa, mở 3–4 ô: Tam Tài `+5%` sát thương; 5/5: Viên Mãn **thay thế**, `+12%` sát thương và giảm nửa phạt bị khắc (gây `0,85 → 0,925`, nhận `1,20 → 1,10`). Không cộng dồn. Dưới 3: ghi số ô còn thiếu. Có bất kỳ khóa nào: gạch cả hai huy hiệu, ghi “Phản Xung · tạm tắt thưởng vòng” dù đủ ô mở.

### 5.3. Điểm nghiệm thu bằng tay

- T15: 360×640, 640×360 có inset, 1280×720; xoay khi mở modal, điều khiển chỉ bàn phím/gamepad hoặc hai ngón. Không tràn ngang, không mất dấu tiếng Việt, thấy HP, đủ sáu ô và đường né, không có timer màn.
- T19: xem cùng món trước/sau mua, Pause, thay món, so và tải lại. Thử chuỗi `Kim–Thủy–Mộc–Hỏa–Thổ` từ Vũ khí (5 mở); đổi Áo thành Mộc (Kim khắc Mộc, Vũ khí còn 50%, tắt thưởng). Kiểm cả cạnh Bội → Vũ khí, nhiều khóa, trống và vuốt khi đang cuộn.
- T26/T27: người chơi thử trên bốn nền, tắt màu và giảm hiệu ứng; phân biệt đạn Hỏa bạn với địch, lỗ an toàn của vành, hai nguồn M15 và đổi hành M30. Dùng Debug kiểm biên so hitbox, số lớp, draw calls, tải và p95; không chấp nhận chỉ xem ảnh dựng.
