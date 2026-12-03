# Học hỏi từ bộ phần mềm sản xuất – phát trực tiếp tham chiếu (bản 28)

Ghi chú nghiên cứu: đọc danh sách tính năng nổi bật của một bộ switcher/livestream chuyên nghiệp
(bản 28, phát hành 01/2025), rồi đối chiếu với LumenWall — **cái nào đã có, cái nào đáng làm cho màn
LED, cái nào không phù hợp**. Mục tiêu của LumenWall không phải trở thành bản sao của switcher phát
trực tiếp, mà là **bộ điều khiển màn LED** — nên nhiều tính năng ở đó chỉ để tham khảo.

Trạng thái: ✅ đã có · 🆕 vừa làm trong bản này · 🔜 đáng làm tiếp · ➖ không phù hợp / để sau

---

## 1. Đối chiếu tính năng

| Tính năng của bộ tham chiếu | Với màn LED thì thế nào | LumenWall |
|---|---|---|
| **Nhiều loại đầu vào** (máy quay, NDI, file video, DVD, file âm thanh, thiết bị âm thanh, playlist, browser, RTSP, PowerPoint, ảnh, màu) | Đúng là nhu cầu thật của người dựng LED | ✅ camera/capture, NDI bridge, ảnh, video, màu, gradient, đồng hồ, đếm ngược; 🆕 **trình duyệt web/YouTube**; 🔜 playlist nhiều mục, chụp màn hình máy tính |
| **13 hiệu ứng chuyển cảnh** (cắt, phai, zoom, wipe, slide, fly, crosszoom, cube…) | LED cần mềm mại, ít giật | ✅ đã có bộ chuyển cảnh + thời lượng; 🔜 **stinger** (video có alpha) |
| **4 nút chuyển cảnh yêu thích** | Người trực thao tác nhanh | 🔜 ghim 4 chuyển cảnh hay dùng lên thanh công cụ |
| **Tối ưu CPU/GPU, mã hoá phần cứng** | LED chạy nhiều giờ liên tục | ✅ vẽ canvas 2D nhẹ; 🔜 tăng giới hạn fps/độ phân giải tuỳ chọn |
| **100+ tiêu đề hoạt hình, bảng điểm, lower-third** | Rất đáng học: người không chuyên cần mẫu dựng sẵn | 🔜 **thư viện mẫu đồ hoạ** (lower-third, bảng điểm, chữ chạy, thông báo khẩn) |
| **GT Designer (tạo tiêu đề, nhập PSD)** | Quá nặng cho phạm vi hiện tại | ➖ (thay bằng mẫu dựng sẵn + lớp chữ tự do) |
| **Chụp màn hình desktop, kể cả máy khác trong mạng** | Hay dùng: chiếu màn hình laptop lên LED trong hội thảo | 🔜 **nguồn "Screen capture"** (Electron desktopCapturer), bản trong mạng để sau |
| **Cuộc gọi video nhiều khách (tích hợp sẵn)** | Chỉ cần khi hội nghị/hybrid | ➖ (có thể chiếu Google Meet/Zoom qua lớp Web) |
| **Tích hợp cuộc họp Zoom** | Như trên | ➖ (lớp Web đã đủ cho LED) |
| **Instant Replay 8 camera** | Không liên quan LED | ➖ |
| **Đầu vào Web Browser (chuột, cuộn, audio, HTML5)** | 🆕 LumenWall vừa có — hướng đi đúng | 🆕 iframe/webview + URL YouTube; 🔜 cho phép tương tác (cuộn/click) khi cần trình diễn |
| **Audio mixer: mute, solo, delay, VU, EQ, nén, gate** | LED thường không có loa, **nhưng** lớp video/YouTube có tiếng | 🔜 **mixer gọn**: âm lượng + mute + VU cho từng lớp; EQ/nén ➖ |
| **Hiệu ứng video trực tiếp** (màu, khử răng cưa, sắc nét, zoom/pan/rotate/crop) | Đúng nhu cầu tinh chỉnh trên LED | ✅ colour correction, crop, rotate, blend, chroma/luma key; 🔜 sharpen |
| **Layers / Input MultiView (preset đa điểm)** | Đúng | ✅ lớp tự do + kéo/đổi kích thước; 🔜 **preset bố cục** (PiP, chia đôi, ba cột) |
| **NDI đầy đủ (gửi & nhận)** | Đúng cho LED lớn | ✅ `tools/ndi-bridge.js` (không bundle SDK); 🔜 nhận NDI trực tiếp trong app |
| **Overlay channels 4→8 kênh** | ⭐ Rất đáng học: logo/bảng điểm/chữ chạy nằm trên mọi cảnh | 🆕 **4 kênh lớp phủ** (mỗi kênh một cảnh, bật/tắt, tự phai vào/ra) |
| **Touch Web Interface + nút tuỳ chỉnh** | Điều khiển bằng điện thoại | ✅ web remote + tally API + `/command`; 🔜 nút macro tự đặt |
| **Colour correction chuyên sâu + waveform/vectorscope** | Hữu ích khi cân màu cho wall | ✅ lift/gamma/gain cơ bản qua brightness/contrast/saturation; ➖ waveform (không cần cho LED) |
| **SRT in/out, nhiều đầu ra đồng thời** | LED ít dùng, nhưng "phát ra nhiều nơi" thì có | ✅ đầu ra pixel qua mạng (NDI-like) + ghi hình; 🔜 RTMP/SRT để phát kèm |
| **Telestrator / monitor từ xa bằng trình duyệt** | Vẽ lên hình khi thuyết trình | ➖ (có thể làm sau, cần bút vẽ trên preview) |
| **Ghi hình + phát trực tuyến đồng thời** | Đôi khi cần ghi lại buổi | ✅ ghi hình ra file; 🔜 ghi theo lịch |

---

## 2. Đã làm ngay trong bản này: kênh lớp phủ (overlay channels)

Là tính năng đáng học nhất và cũng vừa với kiến trúc hiện tại:

* 4 kênh, mỗi kênh gắn **một cảnh** — bật ON là cả cảnh đó nằm **trên** chương trình đang chạy.
* Có **phai vào / phai ra** riêng (mặc định 0.35 s), không phụ thuộc chuyển cảnh của chương trình.
* Chỉ vẽ **các lớp**, không vẽ nền của cảnh phủ → dùng được làm logo, bảng điểm, chữ chạy, thông báo.
* Chỉ áp dụng cho màn đang **theo chương trình**; màn đã ghim cảnh riêng vẫn sạch (giữ tính độc lập
  của hai màn LED).
* Lưu trong file show, tự phục hồi khi mở lại.

Cách dùng: thanh **LỚP PHỦ (OVERLAYS)** dưới khung hình → chọn cảnh cho kênh → bấm ON/OFF.

---

## 3. Thứ tự đề nghị cho các bản sau

1. **Mixer âm thanh gọn** (âm lượng + mute + VU cho lớp video/web) — cần cho YouTube.
2. **Thư viện mẫu đồ hoạ** (lower-third, bảng điểm, chữ chạy, thông báo khẩn) — giúp người mới.
3. **Preset bố cục** (PiP, chia đôi, ba cột, logo góc) — dựng nhanh trên LED.
4. **Nguồn Screen capture** (chiếu màn hình laptop).
5. **Stinger + 4 nút chuyển cảnh yêu thích**.
6. **Playlist nhiều mục cho lớp video/web** và **ghi hình theo lịch**.
7. **Nút macro tự đặt trên web remote** (đổi cảnh + bật lớp phủ + chạy nhạc bằng 1 nút).

Ghi chú bản quyền: chỉ học **ý tưởng tính năng**, không sao chép giao diện, tài nguyên đồ hoạ hay
mã nguồn của sản phẩm tham chiếu; không dùng tên thương hiệu trong repo.
