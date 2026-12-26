# Wuxia Man – Độc Hiệp | Phiếu sản xuất tài sản 2D/3D

T10 chuẩn bị cho mốc M5, **không phải lệnh mua gói hoặc sinh ảnh ngay**. Dùng [GDD v1.2](GDD-source-of-truth.md) §§3–5, 7–9, [kế hoạch T10–T28](rework-plan.md) và [cẩm nang thị giác](visual-style-guide.md) §§1–3. Trong danh sách Trùm, M5 nghĩa là **màn 5**; trong lịch Tripo, M5 là **mốc sản xuất**.

ID trong dấu mã theo T02 nếu đã có. Mã `H/E/Z/R` đánh số phiếu mỹ thuật, không phải ID mới trong game. GDD chưa đặt tên riêng cho từng quái thường, Bảo vật và Bí Kíp: tên làm việc, phân vai, vũ khí, thế đánh và hình pha dưới đây là **đề xuất tạo hình**. Trước khi xuất, ghép từng phiếu với dữ liệu T11/T13/T17/T21–23. Nếu khác, giữ đúng hành, đòn, tag, số pha và danh sách của dữ liệu; không biến gợi ý vẽ thành luật mới.

## 1. Cách ghép prompt

Mỗi lần tạo **một** đối tượng. Ghép `mở đầu loại tài sản + mô tả trong hàng + câu màu + hậu tố chung` vào ô prompt, **≤1.024 ký tự** (đếm Unicode NFC, gồm dấu cách). Ràng buộc âm đi vào ô `negative_prompt`. Chọn đúng một mục khi hàng có nhiều biến thể. Phần “chuyển động/pha” dùng để duyệt hoặc dựng shader, không yêu cầu Tripo tạo nhiều bản sao trong cùng mesh. Ghi lại chuỗi hoàn chỉnh và ảnh tham chiếu tự vẽ đã duyệt, không đưa tài liệu dự án vào công cụ ngoài.

**Hậu tố chung — mọi phiếu**

> Thủy Mặc Võ Hiệp nguyên bản. Khối cắt giấy rõ, ba bậc sáng tối, lụa lì và đá mực, một nét cọ khô chủ đích, điểm son nhỏ. Cách điệu có trọng lượng, khoảng âm rộng, chi tiết lớn đọc được khi thu nhỏ. Một hướng sáng trên trái.

**Ràng buộc âm — ô `negative_prompt`, ≤255 ký tự**

> sao chép, người thật, logo, chữ, watermark, khung ảnh, ảnh chụp, chibi, sci-fi, súng, neon, kính bóng, bloom, nhiễu, nền kể chuyện, nhiều góc nhìn, nhiều vật, thừa chi, tay dính thân, tự giao, vạt xuyên chân, tóc rời, dây mảnh, đế tượng, bóng vẽ sẵn

**Công cụ không có ô negative** — nối đúng câu này (≤60 ký tự) vào cuối prompt:

> Không chữ, logo, watermark, đế tượng, bóng vẽ sẵn.

**Mở đầu theo loại**

| Mã | Ghép trước mô tả |
|---|---|
| `HUM` | Một nhân vật 3D toàn thân dùng cho game isometric, một hiệp khách đơn độc giữa giang hồ, từ đỉnh đầu đến đế giày, nhìn rõ cả lưng và đỉnh vai khi xoay model. A-pose đối xứng, hai tay chếch xuống 35° so với ngang, bàn tay mở tách thân, hai chân cách nhau bằng vai, bàn chân phẳng. Trang phục thành mảng dày, tóc bó khối, không cầm vũ khí, nền trung tính. |
| `MOB` | Một quái 3D low-poly, dáng nghỉ cân bằng, nhìn từ trên vẫn phân biệt đầu, hướng tiến và vật ra đòn. Tách tay, chân và phần cần uốn bằng khoảng âm. Đạo cụ cứng liền khối bàn tay, vải ngắn, gốc chân rõ, không rig, không VFX. |
| `OBJ` | Một vật thể 3D tách nền, đúng trục, đủ độ dày ở cạnh nhìn nghiêng, màu phẳng, không bàn tay, người, sàn hay hiệu ứng. Có mặt sau hoàn chỉnh, điểm cầm hoặc chân đế hình học rõ. |
| `TILE` | Một ô nền vuông lát liền bốn cạnh, nhìn thẳng từ trên, mặt phẳng, vân thưa chạy qua mép khớp nhau; độ sáng đều, không viền khung, chân trời, đèn, vật nổi, bóng hoặc dấu nguy hiểm. |
| `REF` | Một bản tham chiếu ánh sáng kiểu isometric, PerspectiveCamera FOV dọc 30°, pitch 50° nhìn xuống, yaw 45°, sân vuông trống ở giữa, vật cao chỉ ở rìa, không nhân vật, giao diện hoặc hiệu ứng. Chỉ dùng để duyệt cảnh, không phải texture hay model giao hàng. |
| `POR` | Chân dung 2D dọc 4:5, một hiệp khách đơn độc giữa giang hồ, từ ngực trở lên, góc ba phần tư quay về tâm thẻ, giữ trọn tóc và một vai đặc trưng, mắt ở 40% chiều cao, silhouette tách nền trong suốt, đường cọ đậm ở phía tối. |
| `ICO` | Icon 2D vuông, chính diện, một hình chính và tối đa hai nét phụ, nền trong suốt, tâm quang học giữa ô, nét dày, khoảng rỗng không bít ở 24 px, không chữ, khung, số hay glow. |
| `FRAME` | Khung UI vuông rỗng tâm, viền và huy hiệu góc trên trái thành hai lớp vector độc lập, cạnh giữa kéo giãn được, góc không biến dạng, không chữ, không đồ vật. |

**Câu màu chèn vào prompt.** Chọn bộ theo hành (`primary / accent / trail / dark`) rồi điền:

> Màu {primary} chính, {accent} điểm dưới 20%, {trail} phụ, {dark} tối; dấu {hình}. Mực #101820, giấy #F0E7D3, vải #B7C4CC.

Không bake ánh sáng, đuôi chiêu hoặc quầng vào albedo. Với cảnh, thay bằng `Màu nền` và ba mã của bảng Z tương ứng.

| Hành | Bộ màu | Hình bắt buộc |
|---|---|---|
| Kim `kim` | `#FCE39A / #FFF9DD / #CEAE62 / #382D16` | Thoi rỗng, cạnh thẳng |
| Mộc `moc` | `#82E6A3 / #DAFFCF / #409A70 / #103725` | Chồi hai lá lệch, chạc Y |
| Thủy `thuy` | `#80DCFF / #E0FAFF / #478FC4 / #102B45` | Giọt rỗng, hai lượn sóng |
| Hỏa `hoa` | `#FF946F / #FFE4A3 / #D25943 / #481D21` | Lửa ba chóp lệch |
| Thổ `tho` | `#D4B0FF / #F6EAFF / #9571C1 / #302043` | Núi ba bậc có đế, sét gãy |

Ví dụ phiếu độc lập sau khi ghép, dùng làm mẫu kiểm tra mức chi tiết:

> Một quái 3D low-poly, dáng nghỉ cân bằng, nhìn từ trên vẫn phân biệt đầu, hướng tiến và vật ra đòn. Tách tay, chân và phần cần uốn bằng khoảng âm. Đạo cụ cứng liền khối bàn tay, vải ngắn, gốc chân rõ, không rig, không VFX. Xạ thủ 0,9 H, nón lá khuyết cạnh, thân thon, nỏ ngang rộng hơn vai, báng ôm cổ tay, rãnh thoi trên cánh nỏ, bóng chữ T từ đỉnh. Màu #FCE39A chính, #FFF9DD điểm dưới 20%, #CEAE62 phụ, #382D16 tối; dấu thoi rỗng, cạnh thẳng. Mực #101820, giấy #F0E7D3, vải #B7C4CC. Thủy Mặc Võ Hiệp nguyên bản. Khối cắt giấy rõ, ba bậc sáng tối, lụa lì và đá mực, một nét cọ khô chủ đích, điểm son nhỏ. Cách điệu có trọng lượng, khoảng âm rộng, chi tiết lớn đọc được khi thu nhỏ. Một hướng sáng trên trái.

## 2. Chuẩn kỹ thuật trước khi duyệt

Các mức dưới đây là **trần sản xuất đề xuất sau retopology**, tính tam giác (`tris`) sau triangulate, không phải số polygon Tripo cam kết. LOD0/LOD1 chọn một, không vẽ cả hai. Một atlas có thể dùng chung nhiều mẫu; đây không phải hạn ngạch texture cấp riêng cho từng biến thể.

| Hạng | LOD0 / LOD1 (tris mỗi mẫu) | Texture tối đa | Cấu trúc |
|---|---:|---|---|
| Hero | 10.000 / 5.000 | 1024² albedo | 1 `SkinnedMesh`, 1 primitive, ≤40 xương |
| Vũ khí cứng | 800 / 400 | 256² hoặc nằm trong atlas chủ | 1 mesh, 1 material, pivot ở chuôi |
| Quái thường, cả đạo cụ | 1.800 / 900 | 1 atlas 1024² cho 3 chủng/vùng | 1 primitive/mẫu, `InstancedMesh`, không skeleton |
| Trùm đơn | 12.000 / 6.000 | 1024² | 1 `SkinnedMesh` hoặc mesh dùng mask; ≤40 xương nếu rig |
| Song Đao | 7.000 / 3.500 mỗi thân | 1 atlas 1024² chung | 1 `SkinnedMesh`/thân, ≤32 xương/thân |
| Tile, prop nhỏ, landmark | 2 / 2; 400 / 160; 1.800 / 800 | Tile 512² lặp, 1 atlas props 1024²/vùng | Plane, cụm instance, landmark tĩnh; 1 material mỗi loại |
| VFX, dấu affix, đạn | Quad 2 hoặc hình đặc ≤64 | 1 atlas 512² dùng chung | Geometry/UV theo instance, không GLB riêng từng hiệu ứng |

- **Không gian:** glTF Y-up; `.glb` giao phải quay mặt **+X** ở pose gốc (T09, `facingRadians = 0`). Nếu dựng theo +Z, bake xoay +90° quanh +Y khi export. Sàn XZ tại y=0, tâm giữa hai chân làm root; apply transform, scale 1, không scale âm. Mẫu Hero đứng cao H=2 wu từ chân tới đỉnh đầu không tính tóc; `1 wu = 50 su`. Đây là thước dựng hình, không sửa hitbox. Vũ khí trục dài +Y, giữ một socket bàn tay. Vật tĩnh pivot giữa đáy, tile tâm sàn.
- **Topology:** silhouette trước, chi tiết sau. Xóa mặt trong thừa, cạnh non-manifold ngoài chủ ý, đỉnh trùng và đảo normal; vật đặc kín, không dựa vào double-sided. Edge loop liên tục ở vai/khuỷu/hông/gối, giữ 2–3 vòng quanh khớp. UV0 không chồng ngoài phần lặp có chủ ý; padding ≥8 texel ở 1024², bake màu phẳng/AO nhẹ, kiểm mip nhỏ. Không bake bóng chân. Một material opaque, ưu tiên roughness cố định; bỏ normal/metalness map nếu không cải thiện silhouette.
- **Rig:** chỉ Hero và Trùm cần rig. Nếu bộ rig yêu cầu T-pose, đổi riêng câu tư thế `HUM` thành “hai tay ngang vai, lòng bàn tay úp, chân song song”, không yêu cầu cả A và T. Lưu bind pose, ≤4 ảnh hưởng/đỉnh, chuẩn hóa weight, không root motion. Thử nghỉ, chạy, lấy đà, ra đòn, thu chiêu, trúng đòn và ngã. Đặt thời điểm tiếp xúc theo sim, không ngược lại. Quái nhiều chi không auto-rig.
- **Vertex-mask sau Tripo:** trên mesh đã chốt topology, tô `COLOR_0` dạng RGB chuẩn hóa [0,1] ở không gian dữ liệu, không sRGB. Đen = vùng neo; R = trọng số chi trái, G = chi phải (hai pha đối nhau), B = phần mềm như vạt, tai, đuôi. Tô từ 0 ở khớp tới 1 ở đầu chi; thân cứng và chân trụ giữ 0 nếu không bước. Với bốn chân ghép cặp chéo. Không dùng alpha để điều khiển opacity. Giữ màu vật liệu ở UV, không nhân mask vào albedo.
- Shader instance dùng thời gian/pha, hướng và trạng thái có sẵn cho nhún thân, bước đối pha, vung tay và trễ vạt. Trượt toàn thân hoặc đổi hướng ở transform, không ở mask. Vẽ thử R/G/B riêng và pose cực trị ở cả LOD, chuyển mask khi giảm lưới. Kiểm `COLOR_0`, UV, số primitive, skin và pose **sau giải nén**; không chấp nhận tay văng khỏi vũ khí, chân trượt nền hoặc mặt bị nhuộm RGB.
- **2D:** M1–M4 ưu tiên SVG tự vẽ/procedural canvas, không cần Tripo. Nếu dùng công cụ ảnh ngoài, chỉ chấp nhận công cụ miễn phí, quyền thương mại đã kiểm chứng. Icon master `viewBox 0 0 64 64`, chừa 6 đơn vị mỗi mép, nét và khe ≥5; bản 16 px giản lược chi tiết, nét ≥1,5 px. Kiểm ở 16/24/32/48/64 px. Portrait gốc 800×1000, giao WebP alpha 400×500 và thumbnail 144×180. Khung 64², góc cố định 12 px theo nine-slice hoặc SVG. Chữ, CD, số, tag, trạng thái và focus do UI ghép, không vẽ vào ảnh.

## 3. Hai phái, hai hiệp khách

Mỗi hàng là một prompt riêng. Dùng ảnh `POR` đã duyệt làm chuẩn gương mặt, tóc, chất liệu cho `HUM`. Sau đó kiểm cùng nhận diện trên `ICO`. Render gameplay chỉ nạp phái đang chơi.

| Phiếu | Loại / hành | Mô tả chủ thể |
|---|---|---|
| H1 · Trương Cổ `huyenLoi` | `HUM` Thổ/Lôi | Nam hiệp trưởng thành, vai ngang chắc, búi tóc thấp xuyên trâm đá, áo dài mực chàm hai vạt vuông, cổ giấy sáng hình chữ V, giáp vai trái ba bậc, hai ống tay rộng bó cổ tay, một dải bùa tím gấp tia sét sau lưng. Khoảng âm chữ nhật dưới tay. |
| H1-W · kiếm lôi | `OBJ` Thổ | Kiếm thẳng bản dày dài 0,7 H, sống đá tím nhạt rãnh sét gãy, chắn tay hình núi ba bậc, cán quấn vải mực, đốc vuông, không tua rời. |
| H1-P · Trương Cổ | `POR` Thổ | Mặt chữ điền, mày ngang, mắt điềm tĩnh nhìn phải, trâm đá lộ trên búi thấp, giáp ba bậc và cổ áo giấy, nền trống phía phải cho UI. |
| H1-I · Huyền Lôi Tông | `ICO` Thổ | Đỉnh núi ba bậc bị một nét sét gãy xuyên dọc, bệ đá ngang nguyên khối. Không biến sét thành dấu hành riêng. |
| H2 · Tô Yến `lietHoa` | `HUM` Hỏa | Nữ hiệp trưởng thành, dáng gọn, tóc đuôi ngựa cao bó thành một lưỡi cong, cổ áo sáng, giáp vai phải xiên, áo ngắn đỏ gạch trên quần mực, hai tà dài lệch như đuôi én, cẳng tay quấn vải đồng. Khoảng âm tam giác. |
| H2-W · đao cánh én | `OBJ` Hỏa | Đoản đao cong dài 0,5 H, sống đồng cháy có một khuyết bán nguyệt, mũi hất cao, chắn tay như đuôi én chẻ đôi, chuôi tối một đinh son. |
| H2-P · Tô Yến | `POR` Hỏa | Mặt trái xoan, mày xếch, ánh nhìn quyết đoán sang trái, đuôi tóc cao gập ra sau, vai đồng xiên và cổ giấy, hai vạt son ở mép dưới. |
| H2-I · Liệt Hỏa Đường | `ICO` Hỏa | Cánh én âm bản giữa lửa ba chóp, đáy cong như lưỡi đao, một hạt tàn nhỏ bên phải. |

## 4. Mười hai chủng quái (T13, T23)

Mỗi hàng dùng `MOB`, một mesh riêng gồm cả đạo cụ. Cột cuối là ghi chú để gắn mask và nhận dạng lúc lấy đà; hình báo cuối cùng luôn do `TelegraphShape` của sim quyết định. Sáu giá trị `EnemyArchetype` là vai trò dùng lại, **không** phải chỉ sáu mẫu. Tên phiếu không thay thế `enemy:…` đã đăng ký.

| Phiếu / vùng | Vai trò, hành | Prompt chủ thể | Cử động để đọc đòn |
|---|---|---|---|
| E01 · V1 · Cước Phỉ | `chaser` Thổ | Sơn tặc thấp 0,8 H, khăn vấn ngang, lưng gù tam giác, hai nắm đấm bọc đá vuông lớn, đai tre vắt chéo, chân trần tách rõ | Nhún luân phiên hai nắm, cúi vai trước khi áp sát |
| E02 · V1 · Thiết Giác | `charger` Kim | Lợn rừng giáp trúc 0,7 H, nêm đầu thấp, hai nanh thoi bạc dày, dải sống lưng dựng, bốn chân mập tách đôi trước sau | Chân chéo R/G, ghìm đầu rồi lao dọc trục nanh |
| E03 · V1 · Nỏ Trúc | `ranged` Kim | Xạ thủ 0,9 H, nón lá khuyết cạnh, thân thon, nỏ ngang rộng hơn vai, báng ôm cổ tay, rãnh thoi trên cánh nỏ, bóng chữ T từ đỉnh | Nâng cả khối nỏ và tay, mũi tên rời do renderer |
| E04 · V2 · Đăng Đồng | `bomber` Hỏa | Rối gỗ 0,7 H, thân là lồng đèn tám cạnh phình to, nắp lò thấp, hai chân guốc ngắn, bấc bằng gỗ đặc, lõi đỏ kín không kính | Nhún thấp, sáng một khe bấc khi lấy đà; không bake vòng nổ |
| E05 · V2 · Tán Sư | `caster` Mộc | Thuật sĩ 0,9 H, tóc cuộn, dù giấy nửa mở hình quạt lá lệch hẳn sang trái, cán liền tay, áo dài vạt chạc Y, chân lộ rõ | Nghiêng dù theo hướng niệm, B ở chót lá |
| E06 · V2 · Môn Vệ | `guardian` Mộc | Hộ vệ 0,95 H, vai bè chữ nhật, khiên cửa gỗ bản cao lệch phải, hai mộng đầu lá, đai áo ngang, mũ tròn thấp | Xoay khiên cứng theo tay, thu vai sau mép gỗ |
| E07 · V3 · Tuyết Lang | `chaser` Thủy | Sói núi 0,65 H, đầu nhọn, bờm băng hai lượn liền khối, tai nhọn tách, lưng dài, đuôi hình giọt rủ sang một bên, bốn chân rõ | B trên đuôi, bước chéo nhanh, co chân trước khi vồ |
| E08 · V3 · Thương Băng | `charger` Kim | Võ binh 0,95 H, mũ chóp vát, hai mảng giáp trắng ngà, thương dày chĩa ngang nhô xa trước vai, đầu thương thoi rỗng, áo hẹp | Hạ thương khóa hướng, trọng tâm dồn trước, thân không kéo dài |
| E09 · V3 · Hàn Vu | `caster` Thủy | Pháp sư 0,85 H, cổ lông hình bán nguyệt lớn, mũ trùm kín, trượng băng đầu giọt rỗng cao quá đầu ở bên phải, tà sóng kép | Trượng dựng rồi hạ, B ở hai vạt, mặt sàn không dính mesh |
| E10 · V4 · Hỏa Bình | `bomber` Hỏa | Thú lò bốn chân 0,75 H, lưng là bình đồng cổ hẹp buộc hai đai, hàm ngang, khe lò ba chóp hướng trước, chân đá tách khối | Co bốn chân, khe đổi sáng; giữ cổ bình đứng |
| E11 · V4 · Vô Nhãn | `ranged` Thổ | Kẻ ném ấn 0,9 H, mặt nạ trơn dài, một vai cao có ba phiến đá bậc, một tay giữ đĩa ấn vuông sát hông, tay kia chìa về trước | Vặn vai cao, đưa ấn lên, tách projectile khi sim phát |
| E12 · V4 · Thạch Môn | `guardian` Kim | Tượng canh điện 0,95 H, hai cẳng tay như trụ đá song song, đầu thụt giữa vai, khe thoi vàng, chân đế nặng nhưng tách nhau, lưng phẳng | Khép hai trụ trước mặt rồi mở, thân giữa neo đen |

V1–2 có sáu mẫu, V3–4 có sáu mẫu. Nếu T11 thêm chủng, lập phiếu `E13+` với vùng, ID, vai trò, hành, dáng nhìn từ đỉnh và mask mới trước khi chốt batch. Không chỉ đổi màu mẫu cũ. Dấu hành lấy từ instance nếu khác mẫu, đặc biệt ở V4.

### Tám affix Tinh Anh (T22, T26)

Dùng `ICO` đơn sắc giấy trên đế mực, bản nhỏ 16 px trong atlas. Ghép tối đa hai dấu cạnh nhau theo thứ tự bit `affixMask`; lúc `affixTriggered` đổi hình hoặc sáng viền một lần. Dấu luôn hiện khi có affix, chuyển động chỉ khi kích hoạt. Không tạo tám bộ mesh hoặc thêm tám vòng dưới chân.

| ID / tên | Prompt icon | Dấu động trên instance |
|---|---|---|
| `tanKhi` Tản Khí | Đĩa khí vỡ ba mảnh, tâm để trống | Ba mảnh tách ra khi tản đòn rộng, không vẽ khiên kín |
| `hoGiap` Hộ Giáp | Khiên ngũ giác có hai đinh vuông | Hai nẹp vai khép vào giữa |
| `tocHanh` Tốc Hành | Hai đầu chữ V nghiêng về trước | Hai vạch ngắn sau gót theo hướng chạy |
| `phanTach` Phân Tách | Hạt lớn nứt đôi thành hai nửa bằng nhau | Nét nứt mở; hai con dùng instance thu nhỏ khi sim sinh, không cộng tiến độ `WaveHP` gốc |
| `hoaHoan` Hỏa Hoạn | Bấc cháy trên đế ngang, ba lưỡi lửa | Khe vai lóe Hỏa, biên nguy hiểm lấy từ sim |
| `hanSuong` Hàn Sương | Tinh thể sáu nhánh, tâm thoi | Cạnh áo kết băng ngắn màu Thủy |
| `lienKet` Liên Kết | Hai mắt xích vuông lồng chéo | Nét nối đứt mảnh giữa đúng cặp đang liên kết, không ngạnh đòn |
| `phanChan` Phản Chấn | Mũi tên gập ngược khỏi vách đứng | Nét bật ngược tại điểm chạm, không giả đạn mới |

## 5. Sáu trận Trùm, bảy thân (T13, T23, T27)

Dùng `HUM` cho thân; mô tả sau **Vật** là prompt `OBJ` riêng, gắn socket cứng hoặc nhập cùng mesh khi tối ưu. Duyệt silhouette P1 và P2; dùng P3 **chỉ nếu** dữ liệu có pha thứ ba. Các cue là thay tư thế, vùng nhấn và dấu, không phải đề xuất thêm đòn, ngưỡng HP hay nhịp đánh. Dẫn pha và hành từ `bossPhaseChanged` theo `enemyUid`; hình bên dưới là mẫu phối hợp với T26 khi khớp đòn.

### M5 · Trại Chủ Hắc Lâm · `traiChuHacLam` · V1 / Thổ

- **Thân:** trại chủ 1,5 H, vai đá ngang lớn hơn hông gấp đôi, tóc cột bằng đốt trúc, áo choàng ngắn xẻ vuông, đai có ba bậc núi tím. **Vật:** chùy đá đầu hộp to khắc một vết sét, cán trúc dày quấn mây.
- **P1** hạ vai cầm chùy, dấu một bậc, đọc hướng quạt `cone`. **P2** dựng chùy quá đầu, mở mảng vai thứ hai, nhấn tâm `circle`. **P3** ba bậc sáng liền, hai chân ghìm thấp. Giữ cảnh báo ≥0,75 s suốt M5.

### M10 · Hồng Đăng Nương Tử · `hongDangNuongTu` · V2 / Hỏa

- **Thân:** nữ chủ đèn 1,4 H, búi tóc vành cung, hai tay áo lụa nở hình chuông, váy đỏ sẫm rẽ trước, ba chóp lửa ở cổ, lưng là một quạt giấy gấp. **Vật:** đèn son sáu múi cứng quai bán nguyệt, lõi hổ phách kín.
- **P1** đèn thấp một bên, mép tay áo tối, chấm tâm đĩa. **P2** đèn ngang mặt, hai dải tay sáng, chỉ rõ hai mép `ring`. **P3** mở quạt lưng ba múi, không sinh đèn hoặc đạn trang trí dễ nhầm.

### M15 · Song Đao Huynh Đệ · `songDaoHuynhDe` · V2 / Mộc

- **Thân A:** người anh 1,55 H, vai bè, khăn buộc thấp, giáp lá bản rộng, một vạch giấy dọc lưng, tay thuận phải. **Vật A:** đại đao lá bè sống dày, một rãnh dọc. Dấu một vạch, trọng tâm thấp, đọc quạt rộng.
- **Thân B:** người em 1,35 H, cao gầy tương đối, tóc dựng chạc đôi, hai tà áo nhọn, hai vạch giấy song song, tay thuận trái. **Vật B:** đao lá dài hẹp hai khuyết ở sống. Dấu hai vạch, trọng tâm cao, đọc hành lang `line`.
- **P1** mỗi thân có hướng, HP và dấu riêng. **P2** dựng mép lá ngoài vai, đồng bộ vạch trên HUD theo đúng thân đổi pha; bảo toàn hai đường báo khi cắt nhau. **P3** gân lá chuyển giấy sáng, giữ mã một/hai vạch. Không ghép hai người trong một job, không giả định ai chết trước. Hai rig + Hero = **3 `SkinnedMesh`**, không skin đao.

### M20 · Hàn Băng Trưởng Lão · `hanBangTruongLao` · V3 / Thủy

- **Thân:** trưởng lão 1,6 H, râu bạc thành một dải cong, cổ áo băng cao nhọn bất đối xứng như hai ngọn núi, áo choàng lam thành tháp, gấu áo gợn hai sóng. **Vật:** trượng sẫm đầu giọt băng thủng tâm, chân đế vát.
- **P1** đầu trượng nghiêng chỉ hướng `line`. **P2** giọt dựng thẳng, hai mũi cổ áo sáng, `ring` để rỗng phần an toàn. **P3** hoa băng ba nhánh hiện trên lưng. Viền mực giữ râu tách nền tuyết.

### M25 · Huyết Ma Tướng Quân · `huyetMaTuongQuan` · V4 / Hỏa

- **Thân:** tướng giáp 1,8 H, hai vai như sừng trâu xòe ngang, mũ chiến thấp, giáp đồng đen chồng bản, áo choàng đỏ gạch chia ba vạt cụt, khe lửa ở ngực. **Vật:** kích cán dày, lưỡi rìu bán nguyệt, mũi nhọn ở giữa.
- **P1** hạ kích ngang hông chỉ cung `cone`. **P2** dựng kích dọc, hai khe giáp vai mở sáng, đọc trục `line`. **P3** khe ngực ba chóp sáng, áo vén ra sau; không tô đỏ toàn sàn dung nham.

### M30 · Vô Diện Tông Sư · `voDienTongSu` · V4 / `shifting`

- **Thân:** tông sư 1,7 H, mặt nạ giấy trắng không mắt, cổ tròn đen, áo bào như giọt mực ngược, hai tay áo dài hở sườn, lưng có đĩa đá năm múi không chữ. **Vật:** ấn tròn mực với năm ô lõm để thay glyph bằng UV; một vật duy nhất.
- **P1** một vạch trên đai, dấu hành ban đầu trên ấn. **P2** hai vạch, đĩa lưng xoay một nấc, thay glyph + primary + trail cùng lúc theo hành mới. **P3** ba vạch, mặt nạ vẫn trắng, đổi dấu theo event. Không khóa thứ tự hành, không giả định năm pha. Chuẩn bị đủ năm glyph Kim/Mộc/Thủy/Hỏa/Thổ cho cùng mesh; cập nhật cả HUD. Ngạnh đỏ thắm `#FF1F5A` của địch không đổi màu theo hành.

## 6. Bốn kit môi trường (T27)

Mỗi hàng là một job hoặc một bản vẽ thủ công. `TILE` đặt trên plane 4×4 wu, lặp 12×12 cho sân 48×48 wu, không xuất 144 GLB. Kiểm seam lặp 3×3 trước khi duyệt. Props mô-đun cách bước 2 wu, landmark đặt ngoài biên ±24 wu, tránh che đường nhìn. Dùng chung hướng sáng trên trái; chỉ `REF` có fog. Sương và sáng đèn làm bằng shader/tham số cảnh, không chồng plane alpha hay thêm đèn động cho từng prop.

### Z1 · Trúc Lâm Hắc Phong (M1–7) · `#1B302D / #30463C / #405646`

| Loại | Prompt |
|---|---|
| `TILE` | Đất xanh rêu nén, nét cọ khô xiên ngắn, vài phiến đá bẹt chìm và vệt lá trúc đứt, nền giữa yên. |
| `OBJ` | Cụm ba thân trúc thẳng cao thấp lệch nhau, đốt lớn sáng một cạnh, hai tán lá hình nêm liền mảng, không lá alpha rời. |
| `OBJ` | Đá suối bẹt hai bậc, mảng rêu mịn sát đáy, ghép thành bờ thấp không giống chông. |
| `OBJ` | Đế bẫy `hazard:stake` vuông nông, ba cọc tre vát thẳng đứng, mép đế khía; đặt đúng vị trí bẫy, viền nguy hiểm tách rời. |
| `OBJ` | Cổng tre gãy lệch một đầu, xà ngang bó dây lớn, khoảng âm chữ nhật rộng làm mốc biên. |
| `REF` | Bình minh dịu vàng lục, nền tối ngọc, sương `#91AD9C` chỉ sau hàng trúc, bóng lá mềm ở bìa. |

### Z2 · Cổ Trấn Đèn Đỏ (M8–15) · `#291E2B / #44323D / #5D454B`

| Loại | Prompt |
|---|---|
| `TILE` | Đá lát chữ nhật so le tím nâu, đường ron đứt, mảng ẩm lì không phản chiếu gương, không đường đỏ liên tục. |
| `OBJ` | Giá hàng gỗ thấp một nhịp, mái vải cụp, nẹp chốt lớn, khoang tối rỗng, hai đầu phẳng để nối. |
| `OBJ` | Đèn lồng vuông đỏ gạch treo trên tay đỡ gỗ cong, nan to, lõi hổ phách tĩnh, đáy phẳng, không tua mảnh. |
| `OBJ` | Ghi lò `hazard:fire` âm sàn, bốn thanh song song, ba lỗ thoát lửa tối; không bake lửa hay báo đòn. |
| `OBJ` | Cổng phố hai cột mập mái ngói hất cong, móc treo đèn ở đầu xà, biển gỗ trống, dáng phân tầng ngang. |
| `REF` | Đêm trăng tím lạnh, hắt hổ phách sát rìa mái, khói `#926579` phía sau, mặt phố trống không điểm đỏ gây nhầm đạn. |

### Z3 · Tuyết Sơn Hàn Cốc (M16–23) · `#233446 / #364C61 / #435B70`

| Loại | Prompt |
|---|---|
| `TILE` | Băng lam xám mờ, lát đá chìm vát tam giác, bụi tuyết xanh loang thưa, không trắng tinh, không vết nứt giống tia sét. |
| `OBJ` | Thông gãy thân đen gập khuỷu, tán đặc ba tầng tam giác, mũ tuyết phẳng chỉ trên đỉnh, không lá rời. |
| `OBJ` | Phiến đá phiến nghiêng có mũ tuyết vát dài, đáy cắt thẳng ghép được thành bờ đèo. |
| `TILE` | Mẫu vân cho `hazard:ice`: sáu nhánh băng lớn lặp thưa, lam trong mực, chỉ texture, không vòng; clip theo vùng chậm thật và thêm răng cưa ở renderer. |
| `OBJ` | Một mỏm đèo nhọn hình răng cưa, chân rộng bậc đá, đỉnh phủ tuyết; đặt hai instance xoay đối nhau thành cửa núi. |
| `REF` | Ánh bạc tán xạ, sương `#A6C3D6` sau sống núi, đường chạy xanh tối, đỉnh trắng ở rất xa. |

### Z4 · Ma Điện Vô Diện (M24–30) · `#211D2C / #392F40 / #564351`

| Loại | Prompt |
|---|---|
| `TILE` | Bazan tím than bản lớn, cạnh mòn, thớ đá cọ khô hình khối, rãnh tối ngắn, tuyệt đối không có đường dung nham sáng trên sàn chơi. |
| `OBJ` | Trụ đá vuông cụt, vai giật cấp, một mảng khuyết hình mặt nạ, chân phẳng lắp theo hàng ngoài biên. |
| `OBJ` | Lan can bazan thấp một nhịp, hai đầu ghép khít, khe sâu phía ngoài có lõi đồng âm ỉ, không lửa tách rời. |
| `TILE` | Dải dung nham ngoài biên lặp dọc, mảng vảy đá đen lớn trên khe cam cháy, không đốm tròn như projectile. |
| `OBJ` | Đại môn vòm chữ nhật có mặt nạ trơn rỗng giữa hai cánh đá, năm rãnh chìm không màu, dáng đối xứng nặng. |
| `REF` | Ngược sáng đồng trầm từ khe ngoài tường, tro `#865657` ở xa, sàn mực lạnh giữ rõ cả năm hành của Tông Sư. |

## 7. Thư viện icon 2D (T15, T19, T26)

Ghép `ICO` với từng hàng trừ khi ghi `FRAME`. Cùng trục nét với model và VFX. Bản combat không chữ, bản UI đặt nhãn tiếng Việt bằng CSS. Mọi phép ghép hành/bậc/trạng thái là lớp UI tái sử dụng, không xuất hàng trăm bitmap tổ hợp.

### 7.1. Mười sáu kỹ năng

Huyền Lôi dùng bộ Thổ, Liệt Hỏa dùng bộ Hỏa. Chiêu chủ động có nền vuông vát; buff chủ động có đế tròn và hai tai ngắn do UI ghép, không nhập vào icon.

| Phái / loại | ID · tên | Prompt `ICO` |
|---|---|---|
| Huyền Lôi · chiêu | `lienLoi` Liên Lôi | Tia sét chữ Z nối ba nút đá lệch cao độ, dày nhất tại nút đầu |
| Huyền Lôi · chiêu | `loiTrong` Lôi Trống | Mặt trống tròn nhìn nghiêng, một dùi chạm giữa, hai cung xung nở |
| Huyền Lôi · chiêu | `tranPhu` Trấn Phù | Bùa chữ nhật dựng nghiêng đóng vào nền vuông đứt hai góc, dấu núi không chữ |
| Huyền Lôi · chiêu | `thienTeTanLoi` Thiên Tế Tấn Lôi | Một sét dài bổ dọc vào khe hẹp, hai mảnh đá bật ngang |
| Huyền Lôi · chiêu | `loiKiemTran` Lôi Kiếm Trận | Ba kiếm ngắn đặt tiếp tuyến trên quỹ đạo hở, tâm rỗng |
| Huyền Lôi · chiêu | `lietDiaChan` Liệt Địa Chấn | Nêm đất xòe hình quạt từ đáy, ba đường vỡ hướng ra mép cung |
| Huyền Lôi · buff | `hoTheLoiCuong` Hộ Thể Lôi Cương | Khiên đá đầu vuông ôm một nét sét đứng, chân khiên khép |
| Huyền Lôi · buff | `danLoiQuyNguyen` Dẫn Lôi Quy Nguyên | Hai móc sét đối nhau cuộn vào viên ngọc giữa, chừa khe ở đầu móc |
| Liệt Hỏa · chiêu | `hoaTienLienChau` Hỏa Tiễn Liên Châu | Ba mũi tên lửa song song so le hướng chéo lên phải, đầu dẫn lớn |
| Liệt Hỏa · chiêu | `phiDaoHoiToan` Phi Đao Hồi Toàn | Đao cong khuyết sống, một nét hồi vòng chữ U ôm đuôi cán |
| Liệt Hỏa · chiêu | `viemBocTram` Viêm Bộc Trảm | Một lát chém mảnh chéo cắt đôi hạt than, điểm nổ ngay giao tuyến |
| Liệt Hỏa · chiêu | `hoaVuManThien` Hỏa Vũ Mãn Thiên | Ba giọt lửa rơi xiên xuống hai góc bãi cháy, đầu giọt hướng xuống |
| Liệt Hỏa · chiêu | `xichViemXung` Xích Viêm Xung | Bóng én thành mũi lao ngang, hai đuôi lửa kéo thẳng về sau |
| Liệt Hỏa · chiêu | `phuongHoangNietBan` Phượng Hoàng Niết Bàn | Đôi cánh lửa mở lên từ lõi than hình trứng nứt, khoảng âm chữ V |
| Liệt Hỏa · buff | `phanThanQuyet` Phần Thân Quyết | Bóng người đứng giữa hai vạt lửa ôm sát vai, tâm sáng liền |
| Liệt Hỏa · buff | `nhienHuyetCong` Nhiên Huyết Công | Giọt máu dựng thẳng cháy ở đỉnh, một nhịp gấp khúc cắt ngang |

**24 biến thể Lv 4:** với **mỗi** 12 ID chiêu, giữ hình gốc, xuất hai lớp dấu dùng lại: `-a` đầu nét chẻ hai, `-b` đuôi móc vào trong; đặt góc trên phải. UI in A/B và mô tả từ T11, không suy cơ chế từ dấu. Không thêm biến thể cho bốn buff. Các bước `windup → active → recovery` dùng chung icon.

### 7.2. Hành, bậc, ô và trạng thái

| Bộ | Prompt cho từng file |
|---|---|
| 5 dấu hành `ICO` | **Kim:** thoi rỗng vát hai cạnh. **Mộc:** chạc Y hai lá lệch. **Thủy:** giọt rỗng trên hai lượn. **Hỏa:** ngọn lửa ba chóp lệch. **Thổ:** núi ba bậc nối bệ ngang. Dùng đúng bộ màu §1. |
| `FRAME` `common` Thường | Xám đá `#B7C4CC`, khung đơn vuông 1 px và đĩa tròn đặc. |
| `FRAME` `uncommon` Quý | Lam `#73B9FF`, hai đường 1 px cách 2 px, hai chấm góc tạo huy hiệu đôi. Nhãn `[QUÝ]` theo GDD §5.2. |
| `FRAME` `rare` Hiếm | Vàng `#FFD05B`, khung 2 px vát bốn góc 6 px, huy hiệu sao năm cánh. |
| `FRAME` `legendary` Truyền Thuyết | Tím son `#E0A0FF`, khung kép 2 px, đầu rồng cách điệu ở hai vai, triện vuông xoắn rãnh không chữ. |
| 5 ô đồ | `weapon` kiếm nghiêng có chắn tay; `robe` áo chéo cổ hai vạt; `hat` mũ quan vành gãy; `boots` cặp ủng mũi cong lệch cao độ; `charm` bội tròn có nút dây. Mỗi ô một bóng đơn sắc. |
| Vòng | `open` khóa mở + mũi tên liền; `closed` dấu trừ + nét đứt; `locked` ổ khóa × + móc ngược; Phản Xung nửa đĩa gạch chéo; Tam Tài ba hạt thành tam giác; Viên Mãn năm cánh khép kín. |
| HUD | HP tim có khe; Khiên mảng ngũ giác gạch chéo; EXP cuộn thư; Lướt gót chân hai vệt; Pause hai thanh đứng; Trùm miện ba chóp; Tinh Anh miện một chóp; joystick vòng mực hở với núm giấy. |
| Trạng thái `ICO` | `stunned` ba sao đặc xếp cung; `shielded` khiên ngũ giác; `burning` lửa ba chóp; `bleeding` hai giọt đặc lệch cao; `slowed` hai chữ V chúc xuống. Đơn sắc giấy, theo cẩm nang §3.4. |
| Pickup `xp`, `gold` | `xp` cuộn thư ngọc lam `#4DE3C1` buộc đai giấy, mép cuộn rõ; `gold` đồng tiền vàng lỗ vuông, cạnh dày. Không dùng thoi đạn địch. Ngọc và đồ rơi dùng dấu phần thưởng riêng, không tự thêm `PickupKind`. |
| Ngọc / lỗ | Vỏ bát giác rỗng là lỗ trống; đặt một trong năm dấu hành bên trong và 1/2/3 vạch đế cho B1/B2/B3, đủ 15 tổ hợp `${element}-${tier}`. |
| Đan Dược | Một bình gốm thấp và một nhãn hình: `lucDan` nắm tay, `tocDan` cánh nghiêng, `tamDan` tâm ngắm, `huyetDan` tim, `thietDan` giáp tấm. |
| Lò Rèn | Cường hóa búa trên đe và dấu cộng; Khảm viên ngọc vào hốc; Tái luyện hai mũi tên quanh búa; Đổi hành hai dấu hành nối nhau. |

Nét khung tính ở ô 56 px. Không bake glow: Tooltip thêm bóng trong theo cẩm nang §2.3. Icon đồ mặc giữ nguyên khung, thêm dấu kiểm riêng.

### 7.3. Hai bộ và mười Truyền Thuyết

Hai huy hiệu bộ: `thienLoi` **Thiên Lôi** — sét nối hai nút trên ô trận vuông (`chain/zone`); `huyenVu` **Huyền Vũ** — mai rùa sáu cạnh ôm khiên. Xuất hai dấu mốc độc lập hai/chùm bốn đinh; UI hiển thị số món thực. Mỗi dòng dưới tạo một icon dùng lại cho đồ, HUD và lần kích hoạt; ghép `FRAME legendary` bên ngoài, không khóa theo phái.

| Ô | ID · tên | Prompt `ICO` và dấu kích hoạt |
|---|---|---|
| Vũ khí | `canLongVan` Cán Long Văn | Cán kiếm chạm vảy rồng quấn ba hạt sáng, ba nhịp nảy dọc cán |
| Vũ khí | `doanHonDao` Đoạn Hồn Đao | Đao đen cắt qua nửa giáp, một giọt đỏ ở mũi, lóe cạnh xuyên |
| Áo | `giapVayDong` Giáp Vảy Đồng | Ba vảy đồng hình khiên nứt giữa, xung hở bung từ đường nứt |
| Áo | `huyetTamY` Huyết Tằm Y | Áo dệt kén đỏ ôm tim nhỏ, mép tim khép thành khiên |
| Mũ | `muLongHac` Mũ Lông Hạc | Mũ thấp cài lông hạc trắng nghiêng tới trước, tâm ngắm ở đầu lông |
| Mũ | `voAnhQuan` Vô Ảnh Quan | Mũ thẳng có bóng lệch âm bản, dấu nổ thứ hai sau vành |
| Ủng | `ungCuoiGio` Ủng Cưỡi Gió | Gót nhấc khỏi luồng gió xoắn, hai vạch tốc phía sau |
| Ủng | `hanBangLy` Hàn Băng Lý | Ủng đế tinh thể, dải băng gãy thành ba mảnh sau gót |
| Bội | `ngocBoiSongNgu` Ngọc Bội Song Ngư | Hai cá ngọc quay đầu đối nhau quanh hạt giữa, hai cung đồng tâm mở |
| Bội | `amDuongBoi` Âm Dương Bội | Đĩa hai nửa sáng tối hình phẩy, hai hạt đổi chỗ theo cộng hưởng |

### 7.4. Bảo vật, Bí Kíp, đường đi và Biến cố

Trong các gạch đầu dòng dưới, prompt chỉ lấy hình của đúng một mẫu hoặc ID; không ghép cả đoạn và ghi chú luật.

- **Bảo vật khởi đầu** `relic:…`: nền hộp gỗ mở nhìn ba phần tư, vật chính nhô khỏi miệng hộp, góc dưới có hai đĩa cân lệch gợi đánh đổi. Ba mẫu hình đề xuất, mỗi mẫu một `ICO`: **R1** la bàn đồng kim lệch có nắp mở; **R2** hồ lô gốm thắt nút dây đỏ; **R3** chuông ngọc nứt có chốt vuông. Chọn mẫu phù hợp cho từng ID thật; nếu cần thêm, thay vật chính bằng hình của hiệu ứng T11, giữ hộp và đĩa cân. Mẫu khóa dùng bóng và ổ khóa rời. Một Bảo vật mở sẵn, không gán chỉ số từ tranh.
- **Bí Kíp** `manual:…`: quyển chỉ khâu hé mở, dấu tag chính dập trên bìa. Mỗi ID có một glyph theo tag: `chain` nút nối, `multi-hit` ba vạch, `aoe` cung nở, `single` chấm đơn, `strike` vết bổ, `projectile` mũi tên, `boomerang` móc hồi, `zone` bốn góc, `orbit` vệ tinh, `pierce` xuyên tấm, `dash` gót chân, `cone` quạt, `nova` tia tỏa, `element` dấu hành. Dùng thêm dấu phụ nếu cùng tag, không tạo tag mới.
- **Path Map:** năm node thật `gold` tiền lỗ vuông, `forge` đe, `gem` ngọc bát giác, `event` thẻ mực trống để UI đặt `?`, `rest` chén trà hai làn hơi. Ba dấu mật độ: `swarm` cụm nhiều chấm, `standard` ba bóng ngang, `elite` một miện có hai đinh. Đích `boss` dùng miện Trùm, không thêm `RouteNodeType`. Trạng thái hiện tại vòng hở, đã chọn dấu kiểm, bỏ qua nét đứt; dùng lại sau M2/5/10/15/20/25, dẫn tới M5/10/15/20/25/30.

| Biến cố | Prompt `ICO` |
|---|---|
| `thuongNhanHacThi` Thương Nhân Hắc Thị | Túi tiền dưới nón rộng vành che nửa trên |
| `tanQuyenCamThuat` Tàn Quyển Cấm Thuật | Cuộn giấy rách chéo, khóa son không chữ |
| `hoTongTieuCuc` Hộ Tống Tiêu Cục | Xe hai bánh nghiêng, cờ tam giác trên hòm |
| `tyThiCaoNhan` Tỷ Thí Cao Nhân | Hai kiếm gỗ bắt chéo, nút giao bằng hạt giấy |
| `batQuaiTran` Bát Quái Trận | Tám đoạn đá rời bao quanh lỗ tròn mực |
| `suoiLinhDuoc` Suối Linh Dược | Dòng nước rót qua lá vào chén thấp |
| `homDoBiNguyen` Hòm Đồ Bị Nguyền | Rương đóng quấn xích, ổ khóa hình mắt nhắm |
| `anSiTruyenCong` Ẩn Sĩ Truyền Công | Hai bàn tay đối nhau truyền một hạt sáng |
| `khoBauHoangPhe` Kho Báu Hoang Phế | Rương mở nghiêng dưới vòm đá gãy, ba đồng tiền lộ ra |

## 8. Checklist Tripo Pro và bàn giao

### Trước ngày mua

- [ ] M1–M4: dùng placeholder, SVG/canvas và tối đa **200 credits đang có** cho prototype nội bộ. Không mặc định prototype có quyền phát hành hoặc được cấp quyền hồi tố. Chưa mua Pro, chưa sinh hàng loạt.
- [ ] T27 phụ thuộc T09, T10, T21, T23. Phong duyệt bảng đối chiếu phiếu → ID dữ liệu, đủ hai Hero, hai vũ khí, 12+ quái, sáu Trùm/bảy thân, đạo cụ và bốn kit vùng. Tách rõ phần procedural, phần tự vẽ và phần phải sinh; cộng số job, lượt sửa, credits và thời gian xuất theo giá hiện hành. Khóa danh sách 20–25+ tài sản trước khi nâng gói.
- [ ] Xác nhận quyền thương mại, quyền dùng ảnh đầu vào, tải/chỉnh sửa và phân phối trong game theo điều khoản tại ngày tạo. **Chỉ Phong nâng Tripo Pro ngay trước T27 (mốc M5)**, dự toán GDD khoảng 520.000 VND cho một tháng. Lưu bằng chứng trước khi tạo bản phát hành. Không mua thêm công cụ ảnh hay âm thanh.

### Thứ tự batch và điểm dừng

1. **Mẫu chuẩn:** H1 + kiếm, E03, một tile và trúc Z1. So chiều cao, hướng, màu, dáng ở 32 px; thử từ export đến load lại, rig Hero và mask quái. Nếu mất mask hoặc vượt ngân sách, sửa quy trình trước khi nhân rộng.
2. **Nhóm rủi ro:** H2 + đao, E02 bốn chân, hai thân M15 cùng vũ khí và M30 đổi glyph. Kiểm chung Hero + M15, atlas và số skin. Khóa tỉ lệ đầu, tay áo, vật liệu và trục socket.
3. **Theo vùng:** V1 phần còn lại + M5 → V2 + M10 → V3 + M20 → V4 + M25. Bổ sung tile, props, hazard và landmark từng kit trước khi chuyển vùng. Dùng lại mẫu đã duyệt, không sinh lại M15/M30. Chốt dung lượng từng gói với T28.
4. **Đồng bộ 2D:** ghép ảnh và icon đã duyệt với model cuối, kiểm dấu hành, bậc, affix, Bảo vật và icon kỹ năng trong HUD/Tooltip. T26 nhận pivot, vùng mask, màu và thời điểm tiếp xúc; không nhúng VFX vào model. Dành lượt cuối cho lỗi topology, silhouette và quyền sử dụng.

### Xuất, nén và kiểm thử T27

- [ ] Lưu bản nguồn và phiên bản sửa riêng. Xuất `.glb` từ Tripo hoặc chuyển qua công cụ DCC để chỉnh tỉ lệ, retopology, UV, rig, mask, LOD và atlas. Đặt tên ổn định `z01-e03-no-truc-lod0.glb`, `boss-m15-a-lod1.glb`, `skill-lienLoi.svg` theo cùng quy ước loại–ID–biến thể. Không dựa vào tên ngẫu nhiên từ dịch vụ.
- [ ] Tối ưu offline: bỏ camera, đèn, animation thừa và texture trùng; nén hình học bằng **Draco hoặc Meshopt** theo decoder được T09/T27 hỗ trợ, không nén nối tiếp cả hai. Chuyển texture sang KTX2 có mipmap hoặc WebP. Đối chiếu số tris, UV, joints/weights, `COLOR_0`, material và hướng gốc +X sau khi mở lại bằng loader Three.js WebGL2 thật. Không giả định dịch vụ xuất sẵn mọi định dạng.
- [ ] Mỗi vùng ≤8 MB file nén, tính cả tài sản chung cần dùng, không đếm đôi ảnh nhúng: GLB 3,0 + texture/atlas UI 2,5 + audio 2,0 + dự phòng 0,5 MB. Ghi số byte thực từng file và tổng; theo dõi RAM/VRAM sau decode riêng, giải phóng vùng cũ. Title <500 KB gzip gồm cả phần tải ban đầu, lazy-load model và decoder.
- [ ] Kiểm trên máy thật theo cẩm nang §3.3: 80 quái + 100 đạn + VFX, `InstancedMesh` cho quái, đạn và một batch blob shadow, không shadow map động; ≤3 `SkinnedMesh`, ≤3 lớp trong suốt/pixel, ≤100 draw calls/frame, p95 đạt ≥60 FPS desktop và ≥35 FPS mobile. Không đổi giới hạn quái để đạt số đo.

### Hồ sơ nguồn gốc cho từng tài sản

- [ ] Tại T27, lưu hồ sơ Tripo trong `assets-provenance/tripo/`; 2D tự vẽ, procedural hoặc công cụ miễn phí cũng phải có hồ sơ trong `assets-provenance/`. Không đưa biên lai có dữ liệu cá nhân, token hoặc thông tin thanh toán chưa che vào repo.
- [ ] Mỗi hàng hồ sơ gồm mã phiếu, ID game, đường dẫn file giao và biến thể, tác giả/người thao tác, nguồn hoặc URL, công cụ/model/phiên bản, ngày tạo và export, job ID/seed nếu có, prompt đầy đủ và nguồn/quyền của từng ảnh tham chiếu.
- [ ] Ghi loại giấy phép, URL và bản điều khoản có ngày, quyền thương mại và nghĩa vụ ghi công, gói tại thời điểm sinh, đường dẫn biên lai Pro đã che dữ liệu nhạy cảm; ghi riêng nguồn tự tạo và thay đổi thủ công. Thiếu bằng chứng thì giữ ngoài build, thay bằng tài sản có quyền rõ ràng.
- [ ] Ghi chuỗi chuyển đổi, người duyệt, số tris/LOD, texture, codec, kích thước, vùng dùng và checksum file cuối. Cùng T28 đối chiếu **100%** file phát hành với `assets-provenance/ASSETS-LICENSES.md`, kể cả atlas dẫn lại các nguồn thành phần. Audio chỉ CC0/Public Domain/tự tạo, không Suno hay ElevenLabs.
