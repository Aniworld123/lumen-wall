# Đề xuất cải thiện trải nghiệm người dùng — LumenWall

Danh sách này ưu tiên **giảm lỗi vận hành** (người không chuyên bấm nhầm) và **tăng tốc thao tác**
(ít cú click hơn), chứ không chạy theo số lượng tính năng.

Cột *Công sức*: S = nửa ngày, M = 1–2 ngày, L = 3 ngày trở lên.

---

## Nhóm 1 — An toàn khi đang lên sóng (ưu tiên cao nhất)

| # | Tính năng | Vì sao | Công sức |
|---|---|---|---|
| 1 | **Undo / Redo** (`Ctrl+Z`, `Ctrl+Shift+Z`) cho mọi thao tác với lớp và cảnh | Hiện tại xoá nhầm một lớp là mất luôn; đây là lỗi vận hành hay gặp nhất khi đang chạy sự kiện | M |
| 2 | **Khoá lớp (🔒)** — bấm vào ổ khoá trong danh sách lớp để lớp đó không bị kéo/nhấp nhầm | Lớp nền (logo, khung viền) hay bị di chuyển khi đang chỉnh lớp khác | S |
| 3 | **Xác nhận "xoá cảnh đang lên sóng"** + nút *Hoàn tác* ngay trên thông báo | Tránh màn LED đen giữa chương trình | S |
| 4 | **Chế độ khoá bàn điều khiển** (1 nút): chỉ còn SCENES, TAKE, Blackout | Khi đưa máy cho người khác bấm, không sợ họ vào inspector sửa lung tung | S |

## Nhóm 2 — Nhanh hơn khi chuẩn bị nội dung

| # | Tính năng | Vì sao | Công sức |
|---|---|---|---|
| 5 | **Kệ link đã lưu (bookmark)** cho lớp Web/YouTube: dán 1 lần, lần sau chọn trong danh sách; đổi link bằng 1 click và tự TAKE | Đêm diễn có 5–10 link YouTube/Google Slides, gõ lại link giữa chương trình là rủi ro | S |
| 6 | **Playlist cho lớp web/video**: nhiều link phát nối tiếp, tự lặp, có thời lượng từng mục | Chạy vòng quảng cáo/nhạc nền không cần người trực | M |
| 7 | **"Nhân bản sang màn kia"** và **"Copy lớp sang cảnh khác"** | Dựng 2 màn giống nhau 90 % thì chỉ sửa phần khác | S |
| 8 | **Thư viện mẫu bố cục** (lower-third, đếm ngược có logo, giá vàng, thông báo khẩn) | Người mới có kết quả đẹp trong 30 giây thay vì tự dựng | M |
| 9 | **Chuyển cảnh theo lịch**: 08:00 sáng mở "Chào ngày mới", 17:00 chuyển "Cảm ơn" | Màn LED ngoài trời/ sảnh thường chạy theo giờ, không cần người bấm | S |

## Nhóm 3 — Tin cậy & xử lý sự cố

| # | Tính năng | Vì sao | Công sức |
|---|---|---|---|
| 10 | **Trạng thái từng lớp web**: chấm xanh "Đang phát 720p", đỏ "Không tải được / video bị chặn nghe nhạc", kèm nút *Thử lại* | YouTube đôi khi chặn phát hoặc video bị xoá — hiện chỉ thấy màn đen | M |
| 11 | **Cảnh báo trước khi lên sóng**: "video này không có tiếng / độ phân giải thấp hơn màn LED / khung 16:9 không khớp 512×256" | Tránh phát hiện lỗi sau khi khán giả đã thấy | M |
| 12 | **Tự động khôi phục**: mở app là về đúng cảnh cuối, đúng màn hình, đúng vị trí cửa sổ output | Máy khởi động lại đột ngột giữa sự kiện | S |
| 13 | **Sao lưu / phục hồi toàn bộ show** thành 1 file `.lwshow` (kèm media) | Chuyển máy tính dự phòng trong 1 phút | S |

## Nhóm 4 — Đánh bóng giao diện

| # | Tính năng | Vì sao | Công sức |
|---|---|---|---|
| 14 | **Thu nhỏ/ghim inspector** và **thu gọn thanh SCREENS** | Trên laptop 13" phần xem trước đang hơi chật | S |
| 15 | **Đường an toàn (safe area)** cho bộ xử lý LED — vẽ viền 5 % | Tránh đặt chữ sát mép làm mất chữ trên màn thật | S |
| 16 | **Chế độ tối cho bàn điều khiển** (màn LED vẫn giữ nguyên) | Chạy trong phòng tối, không chói mắt người trực | S |

---

## Đề nghị làm ngay (1 phiên bản nhỏ, khoảng 1 buổi)

1 + 2 + 4 + 5 + 10 — tức là **Undo/Redo**, **khoá lớp**, **khoá bàn điều khiển**, **kệ link web**,
**trạng thái lớp web**. Đây là 5 thứ người vận hành thật sẽ cảm nhận được ngay trong đêm đầu dùng.

Các mục còn lại để dành cho những phiên bản sau, mỗi bản 2–3 mục.

---

# English summary

Priorities focus on operator safety and setup speed rather than feature count:
**Undo/Redo, layer lock, control-desk lock, saved link shelf for web/YouTube layers, and live web-layer
status badges** are the recommended next release. Then playlist rotation for web/video, layout presets,
scheduled scene switching, show backup/restore, safe-area guides and a dark control desk.
