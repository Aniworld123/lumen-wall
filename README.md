<div align="center">

<img src="build/icon.png" width="120" alt="LumenWall icon" />

# LumenWall

**LED Screen Controller Studio · Trung tâm điều khiển màn hình LED**

Layered scene output for LED walls, projector walls and any second display — on **Windows** and **macOS** (Linux too).

[![Platform](https://img.shields.io/badge/platform-Windows%20%7C%20macOS%20%7C%20Linux-ff6b00)](#-installation)
[![Electron](https://img.shields.io/badge/Electron-45-ff8a1e)](https://www.electronjs.org/)
[![License](https://img.shields.io/badge/license-MIT-ffb27a)](LICENSE)
[![Tests](https://img.shields.io/badge/tests-19%20checks-12a15a)](scripts/smoke-test.js)

[English](#english) · [Tiếng Việt](#tiếng-việt)

<img src="docs/screenshot-light.png" alt="LumenWall control surface" width="100%" />

</div>

---

## English

### What it is

LumenWall is a free, open-source desktop app that turns any computer display into a controllable
LED screen. Build a scene out of building blocks (text, images, video, clocks, countdowns, gradients,
a simulated LED dot-matrix, test patterns), stack them as layers, then push the result fullscreen to
one or many displays — the same workflow broadcast operators know from professional live production
software, but focused only on **screen output** and available on both Windows and macOS.

No cloud, no account, no subscription. Your configuration is a single JSON file on your machine.

### Features

| | |
|---|---|
| **Multi-output** | One fullscreen output window per display, each with its own content resolution, scaling mode and brightness. |
| **Layered scenes** | Unlimited layers per scene: text, image, video, clock, countdown, solid, gradient, LED matrix, test pattern. Reorder, blend, rotate, fade. |
| **True content resolution** | Render at 1920×1080, a custom LED processor resolution (e.g. 512×256) or a tiny 128×64 matrix — independent of the physical monitor. |
| **Scaling modes** | Fit, fill, stretch, pixel-perfect (integer scaling, no blurry pixels). |
| **LED dot-matrix layer** | Simulated pixel grid with dot pitch, unlit colour and scrolling marquee — perfect for previewing how text reads on a real LED wall. |
| **Live typography** | Per-layer font, weight, size, colour, glow, outline, alignment and four scroll directions. |
| **Clock & countdown** | Time zones, 12/24 h, dates, weekday, countdown to a date or a duration with restart. |
| **Program / Preset model** | Scenes behave like cues: recall them with keys `1`–`9` or assign a fixed scene to one specific output. |
| **Blackout & freeze** | Instant global blackout (`B`) and hold-frame freeze (`F`) for show safety. |
| **Network pixel output** | *Experimental*: stream raw RGB frames to an LED processor over the LAN with **DDP** or **Art-Net**. |
| **Bilingual UI** | English and Tiếng Việt, switchable at runtime. |
| **Two themes** | Orange & white for the office, dark "stage" theme for the booth. |
| **Portable config** | Export / import the whole show as JSON. |

<div align="center">
<img src="docs/screenshot-matrix.png" width="49%" alt="LED matrix layer" />
<img src="docs/screenshot-dark-vi.png" width="49%" alt="Dark stage theme, Vietnamese UI" />
</div>

### Installation

**Option A — prebuilt installers** (recommended)

Grab the latest file from [Releases](../../releases):

| OS | File |
|---|---|
| Windows | `LumenWall-Setup-<version>.exe` (installer) or `LumenWall-<version>.exe` (portable) |
| macOS | `LumenWall-<version>.dmg` (Intel + Apple Silicon) |
| Linux | `LumenWall-<version>.AppImage` |

> macOS: if the app is not notarised on your machine, right-click the app → **Open** the first time.

**Option B — from source** (Node.js 20+)

```bash
git clone https://github.com/Aniworld123/lumen-wall.git
cd lumen-wall
npm install
npm start
```

Build your own installers:

```bash
npm run dist:win    # Windows  (NSIS installer + portable)
npm run dist:mac    # macOS    (dmg + zip) — must be run on macOS
npm run dist:linux  # Linux    (AppImage)
```

### Quick start

1. Plug in / mirror the LED processor or the projector as an extra display.
2. Open LumenWall → the **Outputs** panel already lists one output, assigned to a display.
3. Pick a **content resolution** that matches your wall (or leave 1920 × 1080).
4. Press **ON** next to the output — a fullscreen output window opens on that display.
5. In the **Layers** strip, add a `Text` layer and type your message in the Inspector on the right.
6. Add a `Clock`, `Countdown` or `LED matrix` layer for the rest of the wall.
7. Save the arrangement as a new **Scene**, and recall it later with `1`–`9`.

### Concepts

**Program scene** — the scene currently on air. Outputs set to *Follow program* mirror it instantly.
Any output can instead be locked to a specific scene (useful for a permanent logo board).

**Layers** — drawn bottom → top. Each layer has position/size in percent, rotation, opacity and blend
mode, so the same scene renders correctly at 128×64 and at 4K.

**Content resolution** — the internal render resolution of an output. The window then scales that
canvas with the selected scaling mode. Use a *pixel-perfect* integer scale when the LED processor
expects 1:1 pixels.

**Blackout / Freeze** — blackout paints the whole output black; freeze holds the last rendered frame
(useful while editing the next cue).

### Keyboard shortcuts

| Key | Action |
|---|---|
| `B` | Blackout on / off |
| `F` | Freeze on / off |
| `G` | Toggle preview guides |
| `1` … `9` | Recall scene 1–9 |
| `Esc` | Deselect layer / leave output fullscreen |
| `I` | (on an output window) show the output name |
| double-click | (on an output window) go fullscreen |

### Network pixel output (experimental)

Open an output → **Network output**:

* **DDP** (default port `4048`) — header + raw 8-bit RGB. Best for large pixel walls; one packet carries the whole frame.
* **Art-Net** (default port `6454`) — `ArtDMX` packets, 170 RGB pixels per universe, universes increment from the configured start universe.

Frames are sampled from the rendered canvas at the configured stream size and frame rate (keep it
small: 128×64 at 20 fps is a good starting point). This is a convenience feature; verify timings with
your processor's documentation and use a dedicated network for shows.

### Configuration file

| OS | Path |
|---|---|
| Windows | `%APPDATA%\LumenWall\lumenwall-state.json` |
| macOS | `~/Library/Application Support/LumenWall/lumenwall-state.json` |
| Linux | `~/.config/LumenWall/lumenwall-state.json` |

(The exact path is also shown in **Settings → About**.)

### Project structure

```
src/
├── main/                 Electron main process
│   ├── main.js           windows, displays, IPC, power management
│   ├── preload.js        contextBridge API (no node in the renderer)
│   ├── store.js          debounced JSON persistence
│   └── net-output.js     DDP / Art-Net pixel sender
└── renderer/
    ├── control.html/.css/.js   operator surface
    ├── output.html/.css/.js    fullscreen output renderer
    └── js/
        ├── compositor.js  canvas layer engine (shared by preview + output)
        ├── scenes.js      layer factories, defaults, inspector schemas
        └── i18n.js        English / Vietnamese strings
scripts/
├── check.js              syntax + asset + brand-safety scan
└── smoke-test.js         headless jsdom test of both renderers
```

### Development

```bash
npm start          # run the app
npm run dev        # run with DevTools
npm run verify     # static checks + headless smoke tests (19 checks)
```

The renderer is plain ES5-era JavaScript on purpose: no bundler, no build step, `npm start` always
works and the output windows load instantly.

### Roadmap

- [ ] Playlist/timeline with automatic cue advance
- [ ] NDI / webcam source layer
- [ ] Multi-machine sync (one control surface, many players)
- [ ] Art-Net input to drive layers from a lighting console
- [ ] Saved output presets per venue

### Contributing

Issues and pull requests are welcome. Please run `npm run verify` before opening a PR, and keep the
UI bilingual (add the string to both `en` and `vi` in `src/renderer/js/i18n.js`).

### License

[MIT](LICENSE) © 2026 LumenWall contributors.

> LumenWall is an independent project. It is not affiliated with, endorsed by, or derived from any
> commercial broadcast software vendor.

---

## Tiếng Việt

### Giới thiệu

LumenWall là phần mềm mã nguồn mở, miễn phí, biến bất kỳ màn hình máy tính nào thành màn hình LED có
thể điều khiển được. Bạn dựng một kịch bản (scene) từ nhiều thành phần: chữ, hình ảnh, video, đồng hồ,
đếm ngược, chuyển màu, ma trận LED mô phỏng, mẫu kiểm tra — xếp chúng thành các lớp, rồi đẩy toàn màn
hình ra một hoặc nhiều màn hình. Quy trình quen thuộc của các phần mềm sự kiện chuyên nghiệp, nhưng chỉ
tập trung vào **xuất màn hình**, chạy được trên cả Windows và macOS.

Không cần tài khoản, không cloud, không phí thuê bao. Toàn bộ cấu hình là một tệp JSON trên máy bạn.

### Tính năng

| | |
|---|---|
| **Nhiều đầu ra** | Mỗi màn hình một cửa sổ xuất toàn màn hình, có độ phân giải nội dung, cách hiển thị và độ sáng riêng. |
| **Kịch bản nhiều lớp** | Không giới hạn số lớp: chữ, hình, video, đồng hồ, đếm ngược, màu đơn sắc, chuyển màu, ma trận LED, mẫu kiểm tra. Đổi thứ tự, hòa trộn, xoay, đổi độ mờ. |
| **Độ phân giải nội dung thật** | Render ở 1920×1080, ở độ phân giải bộ xử lý LED (ví dụ 512×256) hay ma trận 128×64 — độc lập với màn hình vật lý. |
| **Cách hiển thị** | Vừa khung, đầy khung, kéo giãn, hoặc đúng điểm ảnh (phóng theo số nguyên, không nhoè). |
| **Lớp ma trận LED** | Mô phỏng lưới điểm ảnh với cỡ điểm, màu LED tắt và chữ chạy — xem trước cảm giác chữ trên màn LED thật. |
| **Chữ động** | Phông, độ đậm, cỡ, màu, phát sáng, viền, căn lề và 4 hướng cuộn cho từng lớp. |
| **Đồng hồ & đếm ngược** | Múi giờ, 12/24 giờ, ngày, thứ, đếm ngược tới thời điểm hoặc theo thời lượng, có nút chạy lại. |
| **Chương trình / kịch bản** | Kịch bản như các cue: gọi bằng phím `1`–`9` hoặc gán cố định cho một đầu ra. |
| **Tắt màn hình & đóng băng** | Tắt toàn bộ đầu ra (`B`) và giữ khung hình (`F`) để an toàn khi diễn ra sự kiện. |
| **Xuất điểm ảnh qua mạng** | *Thử nghiệm*: truyền khung RGB thô tới bộ xử lý LED qua LAN bằng **DDP** hoặc **Art-Net**. |
| **Song ngữ** | Anh và Tiếng Việt, đổi ngay trong lúc chạy. |
| **Hai giao diện** | Cam & trắng cho văn phòng, tối "sân khấu" cho phòng điều khiển. |
| **Cấu hình di động** | Xuất / nhập toàn bộ chương trình dưới dạng JSON. |

### Cài đặt

**Cách A — bản cài sẵn** (khuyến nghị): tải tệp mới nhất trong mục
[Releases](../../releases) — Windows `.exe`, macOS `.dmg`, Linux `.AppImage`.

**Cách B — chạy từ mã nguồn** (Node.js 20+):

```bash
git clone https://github.com/Aniworld123/lumen-wall.git
cd lumen-wall
npm install
npm start
```

Tự tạo bộ cài:

```bash
npm run dist:win    # Windows (bộ cài NSIS + bản portable)
npm run dist:mac    # macOS (dmg + zip) — phải chạy trên máy macOS
npm run dist:linux  # Linux (AppImage)
```

### Bắt đầu nhanh

1. Cắm bộ xử lý LED hoặc máy chiếu như một màn hình phụ.
2. Mở LumenWall → bảng **Đầu ra** đã có sẵn một đầu ra gán vào màn hình.
3. Chọn **độ phân giải nội dung** đúng với màn LED (hoặc để 1920 × 1080).
4. Bấm **ON** cạnh đầu ra — cửa sổ xuất toàn màn hình mở trên màn hình đó.
5. Trong dải **Lớp**, thêm lớp `Chữ` và nhập nội dung ở bảng **Thuộc tính** bên phải.
6. Thêm lớp `Đồng hồ`, `Đếm ngược` hoặc `Ma trận LED` cho phần còn lại.
7. Lưu bố cục thành **Kịch bản** mới và gọi lại bằng phím `1`–`9`.

### Phím tắt

| Phím | Tác dụng |
|---|---|
| `B` | Bật / tắt màn hình |
| `F` | Bật / tắt đóng băng |
| `G` | Bật / tắt lưới căn chỉnh |
| `1` … `9` | Gọi kịch bản 1–9 |
| `Esc` | Bỏ chọn lớp / thoát toàn màn hình |
| `I` | (trên cửa sổ đầu ra) hiện tên đầu ra |
| nhấp đúp | (trên cửa sổ đầu ra) vào toàn màn hình |

### Xuất qua mạng (thử nghiệm)

Mở một đầu ra → **Xuất qua mạng**:

* **DDP** (cổng mặc định `4048`) — phần đầu gói + RGB 8-bit thô, phù hợp màn LED lớn.
* **Art-Net** (cổng mặc định `6454`) — gói `ArtDMX`, 170 điểm ảnh RGB mỗi universe.

Khung hình được lấy mẫu từ canvas theo kích thước và tốc độ đã đặt (nên để nhỏ: 128×64 ở 20 fps).
Đây là tính năng tiện lợi — hãy kiểm tra lại với tài liệu của bộ xử lý LED và dùng mạng riêng khi diễn.

### Tệp cấu hình

| Hệ điều hành | Đường dẫn |
|---|---|
| Windows | `%APPDATA%\LumenWall\lumenwall-state.json` |
| macOS | `~/Library/Application Support/LumenWall/lumenwall-state.json` |
| Linux | `~/.config/LumenWall/lumenwall-state.json` |

### Phát triển

```bash
npm start          # chạy ứng dụng
npm run dev        # chạy kèm DevTools
npm run verify     # kiểm tra tĩnh + 19 bài kiểm thử headless
```

Phần giao diện cố ý viết bằng JavaScript thuần, không cần bundler — `npm start` là chạy được ngay.

### Giấy phép

[MIT](LICENSE) © 2026 LumenWall contributors.

> LumenWall là dự án độc lập, không liên kết, không được bảo trợ và không bắt nguồn từ bất kỳ hãng
> phần mềm phát sóng thương mại nào.
