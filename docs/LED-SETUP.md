# Kết nối màn hình LED · Connecting the LED screen

Tài liệu ngắn, in ra dán cạnh máy tính. Nếu vẫn không lên hình, bấm **Kết nối LED → Không thấy gì →
Sao chép** trong app rồi gửi phần chẩn đoán đó.

*A short printable page. If the wall still stays black, press **Connect LED → No, nothing yet → Copy**
inside the app and send that diagnostics block.*

---

## Tiếng Việt

### 1. Máy tính phải "thấy" màn LED là màn hình thứ hai

| Hệ điều hành | Cách làm |
|---|---|
| Windows 10 / 11 | `Win + P` → chọn **Extend** (Mở rộng). **Không** chọn Duplicate (Nhân đôi) hay Second screen only. |
| macOS | Cài đặt hệ thống → **Màn hình** → **Dùng làm: Màn hình mở rộng**. Khi dùng bộ chuyển USB-C/HDMI, rút ra cắm lại và mở app sau cùng. |

Dây: HDMI / DP / DVI từ máy tính vào **cổng vào của bộ xử lý LED** (Novastar, Colorlight, Linsn,
Huidu…), không phải cổng ra. Dây HDMI dài trên 10 m nên dùng dây có nguồn hoặc dây quang.

### 2. Trong LumenWall

1. Bấm **Kết nối LED** trên thanh trên (lần đầu mở app hộp này tự hiện).
2. **Bước 1** — chọn đúng màn hình: cái có độ phân giải của màn LED / bộ xử lý, thường là *màn hình phụ*.
3. **Bước 2** — đặt kích thước hình gửi ra LED: trùng với độ phân giải màn hình (ví dụ 1920 × 1080),
   hoặc kích thước thật của bảng nếu bộ xử lý nhận đúng cỡ đó. Bảng dài, ma trận nhỏ: nhập tay.
4. **Bước 3** — bấm **Bật màn hình LED**. Cửa sổ xuất mở toàn màn hình trên màn đã chọn và vẽ **hình
   căn chỉnh**: dải màu, thang xám, khung viền, dấu thập giữa, thanh chạy và tên màn hình.
   - Thấy hình → **Có, thấy rồi**.
   - Không thấy → **Chưa thấy gì** rồi làm theo 5 bước trong app.

### 3. Năm bước khi màn vẫn đen

1. `Win + P` → **Extend**. Nếu máy đang *Duplicate*, cửa sổ xuất mở ngay trên màn hình của bạn.
2. Trên bộ xử lý LED: chọn đúng nguồn vào (HDMI 1 / DVI / SDI) và đặt độ phân giải vào bằng bước 2.
3. Rút ra cắm lại dây, thử cổng khác, thử dây khác.
4. Đặt lại kích thước ở bước 2 đúng độ phân giải màn hình và chọn **Fit**.
5. Tắt rồi bật lại màn hình ngay trong app; vẫn đen thì bấm **Sao chép** phần chẩn đoán để gửi kèm.

### 4. Những gì app đã tự lo

* Cửa sổ xuất đang bật sẽ tự mở lại khi mở app lần sau.
* Windows đổi số màn hình sau khi khởi động lại hoặc rút cắm HDMI → app tự chuyển sang màn hình gần đúng.
* Thẻ đầu ra luôn ghi đúng trạng thái: *Đang phát trên Màn hình 2 · 1920 × 1080*, *Đang mở cửa sổ LED…*
  hoặc *Chưa lên màn hình LED*.
* Nút **Hình mẫu** trên thẻ đầu ra bật lại hình căn chỉnh bất cứ lúc nào.

---

## English

### 1. The computer must see the LED as a second screen

| OS | What to do |
|---|---|
| Windows 10 / 11 | `Win + P` → **Extend**. Never *Duplicate* or *Second screen only*. |
| macOS | System Settings → **Displays** → **Use as: Extended display**. With USB-C/HDMI adapters, re-plug and start the app last. |

Cable: HDMI / DP / DVI from the computer into the **input** of the LED processor (Novastar, Colorlight,
Linsn, Huidu…), not an output. HDMI runs over ~10 m need an active or fibre cable.

### 2. Inside LumenWall

1. Press **Connect LED** in the header (the connector opens by itself on first launch).
2. **Step 1** — pick the display: the one carrying the LED resolution / processor, usually the *extra* one.
3. **Step 2** — set the picture size sent to the wall: normally the display resolution (e.g. 1920 × 1080)
   or the true wall size if the processor maps it. Long strips and small matrices: type the numbers.
4. **Step 3** — press **Turn the LED screen on**. The output window opens fullscreen on that display and
   paints the **alignment pattern**: colour bars, grey steps, frame, centre cross, moving bar and the
   screen name.
   - You see it → **Yes, it is there**.
   - Nothing → **No, nothing yet** and follow the five steps in the app.

### 3. Five things to try when the wall stays black

1. `Win + P` → **Extend**. In *Duplicate* mode the output window lands on your own monitor.
2. On the LED processor: correct input (HDMI 1 / DVI / SDI) and the same resolution as step 2.
3. Re-seat the cable, try another port and another cable.
4. Set the size in step 2 to the display resolution and choose **Fit**.
5. Power-cycle the screen from the app; if it is still black, press **Copy** in the diagnostics block.

### 4. What the app already handles

* Output windows that were live reopen automatically on the next start.
* Displays renumbering after a reboot or an HDMI re-plug: the screen is moved to the closest display.
* Every output card tells the truth: *Live on Display 2 · 1920 × 1080*, *Opening the LED window…* or
  *Not on the wall yet*.
* The **Test pattern** button on a card brings the alignment pattern back at any time.
