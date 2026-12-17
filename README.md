<div align="center">

<img src="assets/icon.png" width="120" alt="LumenWall icon" />

# LumenWall

**LED Screen Controller Studio · Trung tâm điều khiển màn hình LED**

Preview/program switching, layered scenes with effects, chroma key, playlist automation,
live camera/NDI sources, program recording and a phone remote — for LED walls, projector walls and
any second display. **Windows**, **macOS** and **Linux**.

[![Platform](https://img.shields.io/badge/platform-Windows%20%7C%20macOS%20%7C%20Linux-ff6b00)](#-installation)
[![Electron](https://img.shields.io/badge/Electron-45-ff8a1e)](https://www.electronjs.org/)
[![License](https://img.shields.io/badge/license-MIT-ffb27a)](LICENSE)
[![Tests](https://img.shields.io/badge/tests-129%20checks-12a15a)](scripts/smoke-test.js)

[English](#english) · [Tiếng Việt](#tiếng-việt)

<img src="docs/screenshot-simple.png" alt="LumenWall simple workspace" width="100%" />
<sub><b>Simple workspace (default)</b> — one big LED screen, your photos and videos in a strip underneath, drag one onto the screen to show it.</sub>

</div>

---

## English

### What it is

LumenWall is a free, open-source desktop app that turns any computer display into a controllable
LED screen. Build a scene out of building blocks (text, images, video, live camera, clocks,
countdowns, gradients, a simulated LED dot-matrix, test patterns), stack them as layers with
effects, then push the result fullscreen to one or many displays — the workflow broadcast operators
know from professional live production software, focused only on **screen output** and available on
both Windows and macOS.

No cloud, no account, no subscription. Your show is a single JSON file on your machine.

### Features

| | |
|---|---|
| **Camera privacy gate** | A webcam / screen capture only opens while an LED screen is on; thumbnails never touch hardware, streams are released the moment the wall goes off, and a *Camera in use* chip plus an inspector block show the truth. Opt out with **Always use the camera**. |
| **Connect LED wizard** | **Connect LED** in the header: pick the display, set the wall size, press one button — the output opens fullscreen and paints an alignment pattern; the "can you see it?" branch walks through a five-step checklist with copyable diagnostics. |
| **Multi-output** | One fullscreen output window per display, each with its own content resolution, scaling mode and brightness. |
| **Layered scenes** | Text, image, video, **live camera**, clock, countdown, solid, gradient, LED matrix, test pattern. Reorder, blend, rotate, fade. |
| **Direct editing on the screen** | Click anything on the preview to select it, drag to move, drag the eight handles to resize (Shift keeps the aspect), double-click to fill the frame, arrow keys to nudge. A live `62% × 61%` badge shows the size. |
| **Any screen shape** | Click the `1920 × 1080` chip above the screen to type **any** width and height — 512×256 processors, 3000×600 strips, 128×64 matrices — plus the scaling mode, in Simple and Pro alike. |
| **Simple workspace** | The default interface keeps it to one big screen with big buttons: add a photo/video, add text, switch scene, drag a file onto the screen. No panels to learn — switch to **Pro** for the full studio when you need it. |
| **Drop anything, anywhere** | Drag files from Finder/Explorer onto the window — a full-screen "drop here" target appears and the file lands on the LED screen. Dragging works from the media strip or the library too. |
| **Desk lock** | One button turns the desk into an operator panel: only scenes, TAKE and blackout stay on screen, canvas editing and shortcuts are off. `Esc` unlocks. |
| **Web layer status + saved links** | A green/amber/red dot on every web layer ("Playing / Loading / Cannot load", with **Retry**), plus a shelf of saved links you can drop onto a layer without retyping on air. |
| **Safe area + dark desk** | Optional guides with an adjustable safe area (5 % by default) for LED processors, and a one-tap dark theme for the control desk — the wall itself is untouched. |
| **Undo / redo** | Every change to the show can be stepped back with `Ctrl+Z` / `Ctrl+Shift+Z` (or the arrows in the header) — 60 steps of history, so a mis-click on air is never final. |
| **Per-screen layouts** | Each LED screen can compose the same scene with its own layout preset (PiP on the side screen, full frame on the main wall) without touching the other one. |
| **Scheduled recording** | Pick a start time and a length once; the recording starts and stops by itself every day. |
| **Layout presets** | Six one-tap compositions for the picture layers: full frame, **PiP**, split, top/bottom, three columns, main + strip. The layers stay ordinary layers afterwards. |
| **More transitions, four favourites** | Cut, fade, dip, wipe, slide, **zoom** and a scene-based **stinger**; four favourite buttons sit in the simple workspace and take the queued scene with the transition you picked. |
| **Screen capture** | A camera layer can capture a whole screen or a single window (Electron desktop capture) — put a laptop's presentation on the wall without extra hardware. |
| **Layer playlists** | A video or web layer can rotate through a list of clips or links, each with its own duration, looping forever — a sponsor loop with no operator. |
| **Macros + phone buttons** | Save the current look (scene + overlay channels) as a macro, recall it with one tap on the desk **or from the phone remote**. |
| **Graphics templates** | Seven ready-made layouts — lower third, scoreboard, news ticker, notice, welcome banner, price board, two columns. Tap one and it becomes a normal, fully editable scene (or an overlay channel). |
| **Audio mixer** | A mixer strip for every video and web layer: volume, mute and a live level meter for videos; YouTube layers can be unmuted (the embed switches to `mute=0`) while keeping the LED picture full-frame. |
| **Overlay channels** | Four overlay channels ride on top of the program: point a channel at any scene (logo, scoreboard, ticker, an emergency notice) and switch it on — it fades in over whatever is live, independent of the program transition. Screens pinned to their own scene stay clean. |
| **Layers that never trap you** | Every layer of the scene sits in one strip with an eye (hide) and a padlock (pin). Alt-click walks down the stack to reach a fully covered layer, and a pinned layer absorbs clicks instead of letting the layer behind it jump. |
| **Built-in browser · YouTube on the LED** | Add a **Web / YouTube** layer, paste any YouTube link (`watch`, `shorts`, `live`, `youtu.be`, playlists) or any web page address — it plays full-frame on the LED, muted, looped and without YouTube controls or branding. |
| **Two independent LED screens** | Each LED screen is a real, separate output with its own ON/OFF switch, size and scene: Output 1 can run the program while Output 2 shows a countdown, or each can run its own playlist. |
| **Two-screen layout** | Switch the stage to a **PREVIEW \| PROGRAM** pair (or any two LED outputs) with one click — each pane has its own source selector and a swap button, exactly like a hardware switcher. |
| **Media library** | A proper asset manager: search, sort, rename, multi-select delete, size badges and video posters. Click a card to place it, drag it onto the stage, onto a layer row or onto the playlist tab, or press ▶ to play it instantly. |
| **Preview / program switching** | Separate PVW and PGM buses: click a scene to preview it (thumbnail + full inspection), then **TAKE** it to air with the transition of your choice. Program is always safe. |
| **Multiview** | A thumbnail wall of every scene with live preview and PGM/PVW badges — click to preview, double-click to take it to air. |
| **Chroma / luma key** | GPU (WebGL) colour keyer on image, video and camera layers, with key colour, tolerance, softness and spill suppression — drop a presenter over a background without external tools. |
| **Colour correction & crop** | Per-layer brightness, contrast, saturation and blur, plus independent crop on every side. |
| **Live data text** | Point any text layer at a JSON or plain-text URL; pick the field (`a.b[0].c`) and a refresh rate. Great for scores, prices, queue numbers and sensor readouts. |
| **Program recording** | Record the program output to a `.webm` file straight from the render canvas, with a recording timer in the toolbar. |
| **Layer effects** | Entrance animations (fade, slide, zoom, wipe, rise) plus continuous animation (pulse, blink, float, sway, Ken Burns, typewriter). |
| **Scene transitions** | Cross fade, dip to black, wipe or slide between scenes — also driven automatically by the playlist. |
| **Playlist / timeline** | Cue list with per-cue duration, transition and loop. Auto-advance, next/prev, progress bar, total time. |
| **Live camera & NDI** | USB capture cards / webcams through `getUserMedia`, or any MJPEG network stream — including the bundled NDI bridge. |
| **Phone web remote** | Built-in HTTP + SSE server with a touch UI: scenes, playlist transport, blackout, freeze, outputs. Optional PIN. |
| **True content resolution** | Render at 1920×1080, a custom LED processor resolution (e.g. 512×256) or a tiny 128×64 matrix — independent of the physical monitor. |
| **Scaling modes** | Fit, fill, stretch, pixel-perfect (integer scaling, no blurry pixels). |
| **LED dot-matrix layer** | Simulated pixel grid with dot pitch, unlit colour and scrolling marquee — preview how text reads on a real wall. |
| **Clock & countdown** | Time zones, 12/24 h, dates, weekday, countdown to a date or a duration with restart. |
| **Program / Preset model** | Scenes behave like cues: recall them with keys `1`–`9` or assign a fixed scene to one specific output. |
| **Blackout & freeze** | Instant global blackout (`B`) and hold-frame freeze (`F`) for show safety. |
| **Network pixel output** | *Experimental*: stream raw RGB frames to an LED processor over the LAN with **DDP** or **Art-Net**. |
| **Bilingual UI** | English and Tiếng Việt, switchable at runtime. |
| **Two themes** | Orange & white for the office, dark "stage" theme for the booth. |

<div align="center">
<img src="docs/screenshot-playlist.png" width="49%" alt="Playlist with cues and auto advance" />
<img src="docs/screenshot-effects.png" width="49%" alt="Layer effects inspector" />
</div>

<div align="center">
<img src="docs/screenshot-multiview.png" width="49%" alt="Multiview thumbnails with PGM/PVW badges" />
<img src="docs/screenshot-chroma-key.png" width="49%" alt="Chroma key over a gradient" />
</div>

<div align="center">
<img src="docs/screenshot-live-source.png" width="49%" alt="Live MJPEG/NDI source on an output" />
<img src="docs/screenshot-remote-vi.png" width="24%" alt="Phone web remote (Vietnamese)" />
<img src="docs/screenshot-remote-en.png" width="24%" alt="Phone web remote (English)" />
</div>

### Installation

**Option A — prebuilt installers** (recommended)

Grab the latest file from [Releases](../../releases):

| OS | File |
|---|---|
| Windows | `LumenWall-Setup-<version>.exe` (installer) or `LumenWall-<version>.exe` (portable) |
| macOS | `LumenWall-<version>.dmg` (Apple Silicon and Intel) |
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

1. Plug the LED processor / projector in over HDMI, DP or DVI and set the computer to **Extend**.
2. Open LumenWall → press **Connect LED** in the header (on first launch the connector opens by itself).
3. Pick the display the LED is on, confirm the wall size, press **Turn the LED screen on** — the wall
   shows a colour pattern so you can see it really works.
4. Click **Yes, it is there** → the show is on the wall.
5. In the **Layers** strip, add a `Text` layer and type your message in the Inspector on the right.
6. Open **Effects** in the Inspector to add an entrance animation or a pulse.
7. Switch the left panel to **Playlist**, add your scenes as cues, press **Play**.
8. Open **Settings → Web remote**, enable it and open the shown address on your phone.

### Connecting the LED screen (three steps)

This is the part that used to be hidden inside the pro panels, so it now has a front door:

* **Connect LED** in the header — always visible, with a red dot while no wall is live and a green dot
  when the show is on the wall. A reminder pill under the header does the same while nothing is on air.
* **Step 1 — choose the screen.** The connector lists every display the computer sees, with its
  resolution and which one is the operator's main screen. If only one display is found it explains,
  in plain words, how to switch Windows (`Win + P` → *Extend*) and macOS (Displays → *Extended*) to a
  second screen, and to check the cable and the input on the processor.
* **Step 2 — the wall size.** Presets for 1920 × 1080 / 1280 × 720 / 4K and free width × height for
  long strips and small matrices, plus fit / fill / stretch.
* **Step 3 — turn it on and check.** One big button opens the output window on that display **and**
  paints an alignment pattern: colour bars, grey steps, a frame, a centre cross, a moving bar (proof of
  live frames) and the screen name + size. Answer the question *"Do you see the colour pattern on the
  LED?"* — **Yes** keeps the show, **No** opens a five-step checklist (extend mode, processor input,
  cable, resolution, power cycle) together with a **diagnostics** block you can copy in one click.

The desk also shows the truth instead of a guess: every output card has a status line —
**Live on Display 2 · 1920 × 1080**, *Opening the LED window…* or *Not on the wall yet* — and the
technical rows (content, scaling, per-screen scene, brightness, network output) stay folded behind
**Advanced settings** until you need them. Press **Test pattern** on any card to flash the alignment
pattern on that wall at any time.

Two robustness details worth knowing:

* Output windows that were live when the app was closed come back automatically on the next start.
* If Windows renumbers the displays (reboot, unplugged HDMI), the saved display id no longer exists —
  LumenWall notices and moves the screen to the closest display instead of silently opening it on the
  operator's own monitor.

<div align="center">
<img src="docs/screenshot-connect-step1.png" width="90%" alt="Connect LED, step 1: pick the display" />
<img src="docs/screenshot-connect-live.png" width="90%" alt="Connect LED, step 3: the wall is live" />
<img src="docs/screenshot-connect-help.png" width="90%" alt="Nothing visible: checklist and diagnostics" />
<img src="docs/screenshot-led-pattern.png" width="90%" alt="The alignment pattern on the LED wall" />
</div>

A printable version of the same checklist lives in [`docs/LED-SETUP.md`](docs/LED-SETUP.md).

### Concepts

**Program scene** — the scene currently on air. Outputs set to *Follow program* mirror it instantly.
Any output can instead be locked to a specific scene (useful for a permanent logo board).

**Layers** — drawn bottom → top. Each layer has position/size in percent, rotation, opacity, blend
mode and effects, so the same scene renders correctly at 128×64 and at 4K.

**Effects** — *Entrance* animates a layer when its scene is recalled; *Animation* loops forever
(pulse, blink, float, sway, Ken Burns, typewriter). Both are pure canvas, so preview and output match.

**Playlist** — the show runner. Each cue points at a scene and carries a duration and a transition.
When it is playing, cues advance by themselves and stop or loop at the end.

**Live sources** — `Camera` layer with *Camera / capture card* (any UVC device, e.g. HDMI capture)
or *Network stream (MJPEG)* for IP cameras, ffmpeg restreams and the bundled NDI bridge.

**Content resolution** — the internal render resolution of an output. The window scales that canvas
with the selected scaling mode. Use *pixel-perfect* integer scaling when the LED processor expects
1:1 pixels.

### Kết nối màn hình LED (3 bước)

Đây là phần trước đây bị giấu trong các bảng nâng cao, nên giờ nó có cửa chính:

* **Kết nối LED** trên thanh trên — luôn hiện, chấm đỏ khi chưa có màn nào chạy và chấm xanh khi hình
  đã ra màn LED. Thêm một dải nhắc ngay dưới thanh trên khi chưa có gì lên sóng.
* **Bước 1 — chọn màn hình.** Hộp kết nối liệt kê mọi màn hình máy tính đang thấy, kèm độ phân giải và
  đâu là màn hình chính của người vận hành. Nếu chỉ thấy 1 màn hình, app hướng dẫn bằng lời lẽ đơn giản
  cách chuyển Windows (`Win + P` → *Extend*) và macOS (Màn hình → *Mở rộng*), cùng việc kiểm tra dây và
  cổng vào trên bộ xử lý.
* **Bước 2 — kích thước màn.** Có sẵn 1920 × 1080 / 1280 × 720 / 4K và ô nhập rộng × cao tuỳ ý cho bảng
  dài hay ma trận nhỏ, kèm chế độ fit / fill / stretch.
* **Bước 3 — bật và kiểm tra.** Một nút lớn mở cửa sổ xuất trên màn đó **và** vẽ hình căn chỉnh: dải
  màu, thang xám, khung viền, dấu thập giữa, thanh chạy (chứng minh hình đang động) cùng tên và kích
  thước màn hình. Trả lời câu hỏi *"Bạn có thấy hình màu trên màn LED chưa?"* — **Có** là giữ nguyên,
  **Không** sẽ mở danh sách 5 bước kiểm tra (chế độ mở rộng, cổng vào của bộ xử lý, dây, độ phân giải,
  tắt bật lại) kèm phần **chẩn đoán** sao chép được bằng một cú nhấp.
* Bàn điều khiển hiển thị đúng thực tế thay vì phỏng đoán: mỗi thẻ đầu ra có dòng trạng thái
  **Đang phát trên Màn hình 2 · 1920 × 1080**, *Đang mở cửa sổ LED…* hoặc *Chưa lên màn hình LED* — còn
  các mục kỹ thuật (nội dung, scaling, kịch bản riêng, độ sáng, xuất qua mạng) nằm gọn trong
  **Thiết lập nâng cao** cho đến khi bạn cần. Nút **Hình mẫu** trên mỗi thẻ bật hình căn chỉnh bất cứ lúc nào.

Hai điểm bền bỉ đáng biết:

* Cửa sổ xuất đang bật khi tắt app sẽ tự mở lại ở lần khởi động sau.
* Nếu Windows đổi số màn hình (khởi động lại, rút cắm HDMI), mã màn hình đã lưu không còn tồn tại —
  LumenWall nhận ra và chuyển sang màn hình gần đúng thay vì lặng lẽ mở trên màn hình của bạn.

Bản danh sách kiểm tra in được nằm ở [`docs/LED-SETUP.md`](docs/LED-SETUP.md).

### Playlist / timeline

| Control | Action |
|---|---|
| ▶ / ⏸ | Start or pause the show (key `P`) |
| ⏮ / ⏭ | Previous / next cue (key `N` for next) |
| loop button | Loop the whole list or stop after the last cue |
| duration field | Seconds the cue stays on air |
| transition button | Cycle cut / cross fade / dip / wipe / slide for that cue |

### Live camera, capture cards and NDI

**Capture card / webcam** — add a `Camera` layer → Source *Camera / capture card* → pick the device.
The app asks macOS/Windows for camera permission the first time.

**NDI** — NDI is a licensed SDK and is *not* bundled. The optional bridge in `tools/` re-publishes an
NDI source as MJPEG that the `Camera` layer understands:

```bash
npm i grandiose jpeg-js          # grandiose needs the NDI runtime installed on this machine
node tools/ndi-bridge.js --list  # find sources
node tools/ndi-bridge.js --source "STUDIO (Camera 1)" --port 8089 --fps 15
```

Then, in LumenWall: `Camera` layer → Source **Network stream (MJPEG)** →
`http://127.0.0.1:8089/stream.mjpg`

No NDI runtime at hand? `node tools/ndi-bridge.js --test` serves a generated test pattern so you can
check the whole path first.

### Camera privacy: the webcam only opens while the wall is on

Opening LumenWall never switches a webcam on. The rule is one line, and it is enforced in the renderer:

* **Capture is allowed only while at least one LED screen is on.** Turn every screen off and the camera
  (or the screen-capture layer) is released within a couple of seconds — the LED of the webcam goes dark.
* **Thumbnails never touch hardware.** Scene-strip cards and multiview cells render with `capture:false`,
  so a camera layer sitting in a background scene cannot wake the device while you are editing.
* **One device, shared** by the preview, the preview bus and the dual panes; nothing is opened twice.
* **A switched-off layer says so**: the stage shows `CAMERA OFF`, the inspector gets a **CAMERA** block at
  the top (*Camera is off* / *Camera in use* / *Camera on standby*), and a **Camera in use** chip appears
  above the stage whenever the hardware is really open.
* **Opt in if you want the camera at the desk**: tick **Always use the camera** in that inspector block
  and the device stays available even with the LED screens off.

Every stream is stopped on switch-off, on scene change, when the layer is deleted and when the app
closes; a broken device is retried at most every 5 seconds instead of on every frame.

<div align="center">
<img src="docs/screenshot-camera-off.png" width="49%" alt="No LED on: the camera is off and says so" />
<img src="docs/screenshot-camera-live.png" width="49%" alt="LED on: the camera is in use" />
</div>

### Phone web remote

Settings → **Web remote** → enable, pick a port (default `7801`) and an optional access code.

* The server listens on `0.0.0.0`, so the phone just needs to be on the same Wi-Fi.
* The remote shows the current program, a scene grid, playlist transport, blackout/freeze and
  output on/off switches — updates arrive instantly over Server-Sent Events.
* Add the address to your phone's home screen for a full-screen app feel.
* If the page does not load, allow the app through your firewall (Windows asks on first run).

### Automation & tally API

The same HTTP server is a small control API, handy for Stream Deck-style pads, Bitfocus-style
controllers, lighting desks, or your own scripts:

| Request | Effect |
|---|---|
| `GET /api/state` | Full public state (scenes, outputs, playlist, blackout, freeze, preview) |
| `GET /api/tally` | Compact tally: `{program, preview, blackout, freeze, scenes, outputs}` |
| `GET /api/ping` | `{ok:true, name:'LumenWall', pinRequired}` |
| `GET /events` | Server-Sent Events stream pushed on every change |
| `POST /command` | `{type:'recall',sceneId}` · `{type:'preview',sceneId}` · `{type:'take'}` · `{type:'blackout'}` · `{type:'freeze'}` · `{type:'playlist',action:'toggle\|next\|prev'}` · `{type:'output',id,enabled}` · `{type:'record'}` |

```bash
# take whatever is on the preview bus to air
curl -X POST http://192.168.1.20:7801/command -H 'content-type: application/json' -d '{"type":"take"}'

# poll tally every second (add ?pin=1234 when the remote is protected)
curl http://192.168.1.20:7801/api/tally
```

When an access code is set, send it as `?pin=` or an `x-lumenwall-pin` header. The API is plain HTTP on
your local network — do not expose the port to the internet.

### Keyboard shortcuts

| Key | Action |
|---|---|
| `B` | Blackout on / off |
| `F` | Freeze on / off |
| `P` | Play / pause the playlist |
| `N` | Next cue |
| `G` | Toggle preview guides |
| `1` … `9` | Recall scene 1–9 |
| `Enter` | TAKE preview to program |
| `D` | Two-screen layout on / off |
| `Esc` | Deselect layer / leave output fullscreen |
| `I` | (on an output window) show the output name |
| double-click | (on an output window) go fullscreen |

### Simple workspace (default)

LumenWall opens in a stripped-down workspace built around one question: *what should the LED screen
show now?*

* **One big screen** in the middle — that is exactly what the LED wall is playing.
* **Photo / video · Text · Clock · Countdown · Colour** — the five big buttons add something to the
  screen immediately.
* **Scenes** strip: click a card and it goes on air instantly.
* **Media** strip: your photos and videos. **Drag one onto the screen** (or click it) to show it, or
  drag a file straight from Finder/Explorer onto the window — while you drag, the app shows a big
  "drop here" target, and the file is added to the library as well.
* **Edit** (bottom right) slides in the full inspector for the selected layer; close it with a click
  outside.
* Press **Simple / Pro** in the top bar to switch to the full studio (outputs, layers, playlist,
  multiview, media manager). The choice is remembered.

<div align="center">
<img src="docs/screenshot-simple.png" width="49%" alt="Simple workspace" />
<img src="docs/screenshot-simple-edit.png" width="49%" alt="Simple workspace with the inspector open" />
</div>

### Moving and resizing on the screen

Everything is editable right on the preview — no sliders required:

* **Click** a layer on the screen to select it (orange box, eight handles).
* **Drag the box** to move it; the edges snap to the frame edges and centre.
* **Drag a handle** to resize; hold **Shift** while dragging a corner to keep the photo/video aspect.
* **Double-click** the layer to fill the whole frame; **arrow keys** nudge it (hold Shift for bigger steps).
* The badge above the box shows the live size in percent, and the inspector follows along.

Photos and videos you drag in arrive at 80 % and centre themselves, so they are immediately resizable.

### Screen size and shape

The chip in the top-left of the screen (`1920 × 1080`) is a button: click it to type **any** content
size — LED processor resolutions like 512 × 256, long strips like 3000 × 600, tiny matrices like
128 × 64 — and pick how the content maps to the physical output (fit, fill, stretch, pixel perfect).
The preview always scales to fit your window, so a small canvas still fills the screen area.

<div align="center">
<img src="docs/screenshot-resize.png" width="49%" alt="Resizing a layer on the screen" />
<img src="docs/screenshot-screen-size.png" width="49%" alt="Custom screen size" />
</div>

### Two-screen layout

Press the layout button in the stage toolbar (shortcut `D`) to turn the stage into two panes:
**PREVIEW** on the left, **PROGRAM** on the right. Each pane has a source dropdown so you can show
anything in either half — the preview bus, the program bus, or a specific LED output — and the middle
button swaps the two sides. The choice is saved with the show, so the app reopens in the layout you
were using.

<div align="center">
<img src="docs/screenshot-dual-screen.png" width="70%" alt="Two-screen layout with preview and program" />
</div>

### YouTube and web pages on the LED

Add a **Web / YouTube** layer from the quick bar (or the Pro layer menu) and paste a link into
**Link (YouTube or web page)**:

* `https://www.youtube.com/watch?v=…`, `youtu.be/…`, `/shorts/…`, `/live/…` and playlist links are
  recognised and rewritten to a clean embed URL — muted autoplay, controls and suggestions hidden,
  looping forever, so the LED never shows a pause screen or a "related videos" wall.
* Any other address (`https://vnexpress.net`, a dashboard, a Google Slides link, a Grafana board)
  is shown as a page. **Fit** decides whether it fills the frame or is letterboxed.
* The layer moves, resizes, fades and keys like any other layer — drag it on the screen to put a
  video in a corner and keep a text or clock layer over it.
* In the desktop app the page runs in a real embedded browser view with its own cache, so a login
  persists between restarts. If you only have limited bandwidth, lower the video quality in the
  YouTube URL by using the `?v=` form and choosing a small resolution on YouTube first.

<div align="center">
<img src="docs/screenshot-web-screens.png" width="80%" alt="YouTube layer playing on the LED screen, with two independent LED screens below" />
</div>

### Overlapping layers: find, hide and pin them

Layers stack, so the one you want to fix is often buried under another. Three things make that easy:

* **The LAYERS strip** in the simple workspace lists every layer of the scene, top-most first.
  Tap a chip to select and edit that layer, press the **eye** to hide it, press the **padlock** to
  pin it in place.
* **Alt + click on the screen** walks down the stack — click once to pick the top layer, again for
  the one under it, and so on. The status line tells you which layer you landed on.
* **Pinned layers absorb clicks.** A pinned background never slides when you aim for the logo on
  top of it, and it never swallows the click so something behind it jumps instead: you get a
  "Layer pinned" hint and nothing moves. Unpin it (or use the strip) to edit it again.

The inspector is a side panel, not a modal window — while you are editing one layer you can still
hide, pin and pick the others, or switch the scene underneath.

<div align="center">
<img src="docs/screenshot-layers.png" width="90%" alt="Layer strip with eye and padlock buttons under the screen" />
</div>

### On-air safety: desk lock, web layer status, saved links, safe area, dark desk

**Desk lock** — the shield button in the header hides every editing panel and turns the canvas
read-only; what stays is the SCENES strip, the preview/TAKE bar and blackout/freeze. Hand the laptop to
someone else without worrying. Press `Esc` (or **Unlock** in the banner) to get it back.

**Web layer status** — every web/YouTube layer has a dot in the LAYERS strip and a status block in the
inspector: **Playing** (green), **Loading…** (amber) or **Cannot load** (red) with a **Retry** button,
so a blocked or mistyped link is visible before the audience notices.

**Saved links** — press **Save this link** once and the URL joins the shelf; afterwards a single tap on
a chip puts that link on the layer. Removal is one tap too.

**Safe area** — the target button in the header shows the guides with a dashed safe area (default 5 %,
adjustable) and its percentage, so nothing important ends up outside the LED processor's visible area.

**Dark desk** — the moon button switches the control surface to the dark theme instantly (it is also in
Settings); the LED output is never affected.

<div align="center">
<img src="docs/screenshot-safety.png" width="90%" alt="Safe area guides, saved links and web layer status" />
<img src="docs/screenshot-desk-lock.png" width="90%" alt="Control desk locked: only scenes, TAKE and blackout" />
</div>

### Undo / redo, per-screen layouts and scheduled recording

**Undo / redo** — `Ctrl+Z` steps back, `Ctrl+Shift+Z` (or `Ctrl+Y`) steps forward, and the two arrows in
the header do the same with the mouse. Sixty steps are kept, so deleting a layer, dragging something
off-position or applying the wrong layout during a show is always recoverable.

**Per-screen layouts** — every screen card has a layout picker next to its scene selector. Leave it on
*Scene layout* to follow the scene, or pick a preset to compose that output differently: the main wall
full frame and the side screen showing the same pictures as a PiP, for example. The override lives on
the screen, so switching scenes does not lose it.

> **Note:** The layout override applies to that screen's *output window*, not to the control preview.

### Scheduled recording

The **Scheduled recording** strip starts and stops the recording by itself:

* **ON / OFF** arms the schedule; **Start** is the time of day, **Minutes** the length.
* One run per day; the next run time is shown next to the controls.
* Scheduled runs are marked in the status line so you know why recording started.

<div align="center">
<img src="docs/screenshot-schedule-undo.png" width="90%" alt="Scheduled recording strip and undo/redo buttons" />
<img src="docs/screenshot-screen-layout.png" width="90%" alt="One screen composing the scene as a PiP while the scene itself is split" />
</div>

### Layouts, transitions, capture, playlists and macros

**Layouts** — tap a preset to arrange the picture layers of the scene: *Full frame*, *PiP*, *Split*,
*Top / bottom*, *Three columns*, *Main + strip*. Only picture layers (image, video, camera, web) move;
text and graphics stay where they are.

**Transitions** — the transition list now has **zoom** and **stinger**. A stinger plays a whole scene
over the cut (`Stinger: <scene>` next to the favourite buttons), so you can build a branded wipe out of
your own layers. The four favourite buttons take the queued scene to air with that transition in one
tap.

**Screen capture** — add a camera layer, set **Source → Screen capture**, refresh and pick the screen or
window. The LED shows that desktop live (useful for presentations, dashboards, Zoom windows).

**Layer playlists** — select a video or web layer and use the **Playlist** section in the inspector:
paste links (web) or add clips (video), set a duration per item. The layer rotates through them and
reloads the page or clip at the right moment; add one link and nothing changes.

**Macros** — set the look you want (scene + overlay channels), then press **Save current look** in the
MACROS strip. The macro appears as a button on the desk and on the phone remote, and recalls the whole
look in one tap.

<div align="center">
<img src="docs/screenshot-macros-layouts.png" width="90%" alt="Transitions, macros, layouts, overlays and templates in the simple workspace" />
</div>

### Graphics templates

The **TEMPLATES** strip is the fastest way to get something on the wall that looks designed:

| Template | What you get |
|---|---|
| **Lower third** | Orange bar with a name and a job title, slides in from the left. |
| **Scoreboard** | Two team panels and a big score with a match clock. |
| **News ticker** | Bottom band with an orange label and endlessly scrolling text. |
| **Notice** | Centred card for announcements — change the two lines of text. |
| **Welcome banner** | Big glowing title, subtitle and live clock for conferences. |
| **Price board** | Header plus three price rows, right-aligned values. |
| **Two columns** | Split frame — today on the left, tomorrow on the right. |

A template is copied as a **new scene** made of ordinary layers (text, solid, gradient, clock), so you
can drag it, retype the words, change the colours, or point an **overlay channel** at it and keep it on
top of everything.

### Audio mixer

The **AUDIO** strip lists every layer of the current scene that can make sound:

* **Volume** — a slider per layer (0–100 %), applied to the video element live.
* **Mute** — the speaker button. Video layers start muted, so nothing surprises you on air.
* **Level meter** — a live VU bar for video files, measured with the Web Audio API.
* **Web / YouTube layers** — the mute button rewrites the embed URL (`mute=1` ↔ `mute=0`); audio inside
  the page is controlled by the page itself, and a short note says so.

<div align="center">
<img src="docs/screenshot-templates-mixer.png" width="90%" alt="Templates strip and audio mixer in the simple workspace" />
</div>

### Overlay channels (logo, scoreboard, ticker on top of everything)

A layer belongs to one scene. An **overlay channel** does not: it puts a whole scene **on top of the
program**, so a logo, a scoreboard, a running ticker or an emergency notice can stay on the wall while
you keep switching scenes underneath.

* The **OVERLAYS** bar has four channels. Pick a scene for a channel and press **ON** — it fades in
  over the live picture (0.35 s by default) and stays there.
* Press **OFF** and it fades out. The fade is independent of the program transition, so you can take
  a scene and keep the logo up.
* Only the **layers** of the overlay scene are drawn, never its background, so any existing scene can
  be reused as an overlay.
* Screens that are pinned to their **own** scene ignore the overlays — the two LED screens keep
  working independently.
* Channels are stored in the show file and come back when you reopen the app.

<div align="center">
<img src="docs/screenshot-overlays.png" width="90%" alt="Overlay channels under the screen" />
</div>

### Two independent LED screens

The **SCREENS** bar under the stage lists every LED output as a card:

* **ON / OFF** — black out just that screen without touching the other one.
* **Output name, `W × H`** — click the size chip to give each screen its own resolution.
* **Scene selector** — *Follow program* keeps the screen on air with the program, or pick a specific
  scene so that screen shows something completely different (Output 1 live, Output 2 countdown,
  a third screen a sponsor loop).
* **Add screen** creates another virtual output; each one opens its own fullscreen window that you
  can drag to any monitor or LED processor.

Everything is saved with the show file, so the two screens come back exactly as you left them.


### Media library

The **Media** tab is where your stills and clips live.

**Managing the library**

* **Add images / videos** opens a native multi-select picker; you can also drop files straight onto the
  library tab (a dashed "drop files here" zone appears while you drag).
* Every card shows a poster (video frames are captured automatically), the type and the file size.
* **Search** filters by name, **sort** switches between newest, name and type, and the counter under the
  toolbar always shows how many files are listed and selected.
* **Double-click a name** to rename it in place. **Ctrl / ⌘ + click** selects several cards, then
  **Delete selected** (or the `Delete` key) removes them; the bin button empties the whole library after
  a confirmation.

**Using the files**

* **Click a card** — places it on the current scene as an image or video layer.
* **▶ on the card** — builds a scene from that file and puts it straight on air.
* **Drag a card onto the stage** — the layer is placed and sized exactly where you dropped it.
* **Drag a card onto a layer row** — replaces that layer's source, keeping position, opacity and effects.
* **Drag a card onto the Playlist tab** — creates a scene from the file and appends it as a cue.
* **Drag files from Finder/Explorer onto the stage** — adds them to the library and to the scene in one go.

Files are referenced by path (no copying, no cloud); videos loop by default and can be cropped,
keyed and colour corrected like any other layer.

<div align="center">
<img src="docs/screenshot-media-library.png" width="70%" alt="Media library with thumbnails" />
</div>

### Preview, program and TAKE

The scene list has two buses. **Click** a scene to load it into the preview bus (orange outline,
thumbnail in the bar under the canvas); **right-side ▶ button** puts a scene straight to program
without a transition. Press **TAKE** (or `Enter`) to send the preview to air using the transition
selected next to the button. This is the classic switcher workflow: build and check the next look
while the audience still sees the current one.

### Keying, colour and crop

Select any image, video or camera layer → **Picture** in the inspector:

* **Keying** — `Chroma key` removes a green/blue background, `Luma key` removes dark (or bright)
  areas. Tune **Tolerance** for how much of the hue is removed and **Softness** for the edge feather.
  The keyer runs on the GPU (WebGL shader) and falls back to an un-keyed draw on machines without
  WebGL.
* **Colour** — brightness, contrast, saturation and blur, applied to that layer only.
* **Crop** — trim any side independently, e.g. to hide burned-in logos or to make a source fit a
  different aspect ratio.

### Live data in text layers

Add a text layer and fill **Live data URL** with any endpoint returning JSON or plain text, plus the
**JSON field path** (e.g. `data.home.score` or `items[0].price`) and a **Refresh** interval. The
layer text becomes the fetched value; use `{value}` inside the layer text to place it inside a
sentence ("Home **{value}**"). If a request fails the layer shows a short error instead of stale data.

### Recording the program

Press **Record** in the toolbar (an output must be enabled). LumenWall captures the program canvas at
the output's content frame rate and writes a WebM file when you stop; a save dialog lets you pick the
destination (defaults to your Videos folder). Recording is local — no streaming service involved.

<div align="center">
<img src="docs/screenshot-keying.png" width="60%" alt="Keying and colour controls" />
</div>

### Network pixel output (experimental)

Open an output → **Network output**:

* **DDP** (default port `4048`) — header + raw 8-bit RGB. Best for large pixel walls.
* **Art-Net** (default port `6454`) — `ArtDMX` packets, 170 RGB pixels per universe.

Frames are sampled from the rendered canvas at the configured stream size and frame rate (keep it
small: 128×64 at 20 fps is a good starting point). Verify timings with your processor's
documentation and use a dedicated network for shows.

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
├── main/                      Electron main process
│   ├── main.js                windows, displays, IPC, permissions, power management
│   ├── preload.js             contextBridge API (no node in the renderer)
│   ├── store.js               debounced JSON persistence
│   ├── net-output.js          DDP / Art-Net pixel sender
│   ├── web-remote.js          dependency-free HTTP + SSE phone remote
│   └── remote-page.html       the touch UI served to phones
└── renderer/
    ├── control.html/.css/.js  operator surface (scenes, playlist, inspector)
    ├── output.html/.css/.js   fullscreen output renderer
    └── js/
        ├── compositor.js      canvas engine: layers, effects, transitions, live sources
        ├── scenes.js          layer factories, defaults, inspector schemas
        └── i18n.js            English / Vietnamese strings
tools/
└── ndi-bridge.js              optional NDI → MJPEG bridge (also serves a test pattern)
scripts/
├── check.js                   syntax + asset + brand-safety scan
└── smoke-test.js              31 headless checks (jsdom + real HTTP remote server)
```

### Studying other production software

`docs/FEATURE-STUDY.md` compares LumenWall with a professional live-production suite: what is already
covered, what is worth borrowing for LED walls, and what deliberately stays out of scope.

### Development

```bash
npm start          # run the app
npm run dev        # run with DevTools
npm run verify     # static checks + headless smoke tests (31 checks)
npm run bridge     # NDI bridge / test pattern helper
```

The renderer is plain JavaScript on purpose: no bundler, no build step, `npm start` always works and
output windows load instantly.

### Roadmap

- [x] Layer effects and scene transitions
- [x] Playlist with automatic cue advance
- [x] Camera / capture card / NDI sources
- [x] Phone web remote
- [x] Preview/program buses with TAKE
- [x] Chroma/luma key, colour correction, crop, live data text, program recording
- [x] Multiview and a tally/automation HTTP API
- [x] Two-screen stage layout and a media library with drag & drop
- [x] Media manager: search, sort, rename, multi-select, posters and cross-panel drag
- [x] Simple workspace with a drop-anywhere target
- [x] On-screen move/resize handles and fully custom screen size
- [ ] Audio mixer for embedded media sound
- [ ] Stream output (RTMP/SRT) from the program bus
- [ ] Multi-machine sync (one control surface, many players)
- [ ] Art-Net input to drive layers from a lighting console
- [ ] Saved output presets per venue
- [ ] Timeline view with overlapping cues

### Contributing

Issues and pull requests are welcome. Please run `npm run verify` before opening a PR, and keep the
UI bilingual (add the string to both `en` and `vi` in `src/renderer/js/i18n.js`).

### License

[MIT](LICENSE) © 2026 LumenWall contributors.

> LumenWall is an independent project. It is not affiliated with, endorsed by, or derived from any
> commercial broadcast software vendor. NDI is a trademark of its respective owner; NDI support here
> is an optional, user-installed bridge.

---

## Tiếng Việt

### Giới thiệu

LumenWall là phần mềm mã nguồn mở, miễn phí, biến bất kỳ màn hình máy tính nào thành màn hình LED có
thể điều khiển được. Bạn dựng kịch bản từ nhiều thành phần — chữ, hình ảnh, video, **camera trực tiếp**,
đồng hồ, đếm ngược, chuyển màu, ma trận LED mô phỏng, mẫu kiểm tra — xếp thành các lớp có hiệu ứng, rồi
đẩy toàn màn hình ra một hoặc nhiều màn hình. Đúng quy trình của phần mềm sự kiện chuyên nghiệp, nhưng
chỉ tập trung vào **xuất màn hình**, chạy trên cả Windows và macOS.

Không cần tài khoản, không cloud, không phí thuê bao. Toàn bộ chương trình là một tệp JSON trên máy bạn.

### Tính năng

| | |
|---|---|
| **Kiểm soát camera** | Webcam / chụp màn hình chỉ mở khi có màn LED đang bật; ảnh thu nhỏ không đụng phần cứng, luồng hình được nhả ngay khi tắt màn, kèm chip *Camera đang dùng* và khối CAMERA trong bảng Thuộc tính. Muốn khác thì tích **Luôn dùng camera**. |
| **Trợ lý kết nối LED** | Nút **Kết nối LED** trên thanh trên: chọn màn hình, đặt kích thước, bấm một nút — cửa sổ xuất mở toàn màn hình kèm hình căn chỉnh; nhánh "bạn có thấy không?" dẫn tiếp danh sách 5 bước kiểm tra và phần chẩn đoán sao chép được. |
| **Nhiều đầu ra** | Mỗi màn hình một cửa sổ xuất toàn màn hình, có độ phân giải nội dung, cách hiển thị và độ sáng riêng. |
| **Kịch bản nhiều lớp** | Chữ, hình, video, **camera trực tiếp**, đồng hồ, đếm ngược, màu đơn sắc, chuyển màu, ma trận LED, mẫu kiểm tra. |
| **Sửa trực tiếp trên màn hình** | Bấm vào bất cứ thứ gì trên khung hình để chọn, kéo để di chuyển, kéo 8 nút để đổi kích thước (giữ Shift để giữ tỉ lệ), bấm đúp để phủ kín, phím mũi tên để dịch. Có nhãn `62% × 61%` hiện kích thước liên tục. |
| **Khung chiếu mọi kích thước** | Bấm chip `1920 × 1080` phía trên màn hình để nhập **bất kỳ** chiều rộng/cao — bộ xử lý 512×256, màn dài 3000×600, ma trận 128×64 — kèm chế độ hiển thị, dùng được ở cả hai giao diện. |
| **Giao diện Dễ dùng** | Mặc định chỉ có một màn hình lớn với các nút to: thêm ảnh/video, thêm chữ, đổi kịch bản, kéo tệp vào màn hình. Không cần học bảng điều khiển — bấm **Chuyên nghiệp** khi cần bản đầy đủ. |
| **Thả ở đâu cũng được** | Kéo tệp từ Finder/Explorer vào cửa sổ — hiện khung "thả vào đây" toàn màn hình và tệp vào thẳng màn hình LED. Kéo từ dải thư viện hoặc tab Thư viện cũng được. |
| **Khoá bàn điều khiển** | Một nút biến bàn điều khiển thành panel vận hành: chỉ còn cảnh, TAKE và tắt màn hình, mọi chỉnh sửa và phím tắt bị khoá. Bấm `Esc` để mở. |
| **Trạng thái lớp web + kệ link** | Chấm xanh/vàng/đỏ trên từng lớp web ("Đang phát / Đang tải / Không tải được", kèm **Thử lại**), và kệ link đã lưu để gán vào lớp mà không phải gõ lại khi đang lên sóng. |
| **Đường an toàn + giao diện tối** | Đường an toàn tuỳ chỉnh (mặc định 5 %) cho bộ xử lý LED, và nút đổi giao diện tối cho bàn điều khiển — màn LED không đổi. |
| **Hoàn tác / làm lại** | Mọi thay đổi trong show đều lùi được bằng `Ctrl+Z` / `Ctrl+Shift+Z` (hoặc mũi tên trên thanh trên) — 60 bước, bấm nhầm lúc đang lên sóng cũng không mất. |
| **Bố cục riêng cho từng màn** | Mỗi màn LED có thể dựng cùng một cảnh theo bố cục riêng (màn phụ PiP, màn chính đầy khung) mà không ảnh hưởng màn kia. |
| **Ghi hình theo lịch** | Đặt giờ bắt đầu và số phút một lần; máy tự ghi và tự dừng mỗi ngày. |
| **Bố cục dựng sẵn** | Sáu bố cục một chạm cho các lớp hình: đầy khung, **PiP**, chia đôi, trên/dưới, ba cột, chính + dải. Sau đó các lớp vẫn là lớp bình thường. |
| **Thêm chuyển cảnh, 4 nút yêu thích** | Cắt, pha, dip, wipe, slide, **zoom** và **stinger** dùng cảnh; bốn nút yêu thích nằm ngay giao diện Dễ dùng, bấm là đưa cảnh đang chờ lên sóng với kiểu đó. |
| **Chụp màn hình** | Lớp camera có thể chụp cả màn hình hoặc một cửa sổ (desktop capture của Electron) — chiếu laptop lên màn LED không cần thiết bị thêm. |
| **Danh sách phát cho lớp** | Lớp video hoặc web tự luân phiên danh sách clip/link, mỗi mục một thời lượng, lặp vô hạn — chạy vòng quảng cáo không cần người trực. |
| **Macro + nút trên điện thoại** | Lưu trạng thái đang chiếu (cảnh + kênh lớp phủ) thành macro, gọi lại bằng một lần bấm trên bàn điều khiển **hoặc trên điện thoại**. |
| **Mẫu đồ hoạ** | Bảy bố cục dựng sẵn — thanh tên dưới, bảng điểm, chữ chạy, thông báo, banner chào mừng, bảng giá, hai cột. Bấm một mẫu là thành cảnh bình thường, sửa được toàn bộ (hoặc dùng làm kênh lớp phủ). |
| **Mixer âm thanh** | Thanh mixer cho từng lớp video và web: âm lượng, tắt tiếng, đồng hồ đo mức cho video; lớp YouTube có thể bật tiếng (link nhúng chuyển sang `mute=0`) mà hình vẫn đầy khung LED. |
| **Kênh lớp phủ** | Bốn kênh phủ nằm trên chương trình: gán mỗi kênh một cảnh (logo, bảng điểm, chữ chạy, thông báo khẩn) rồi bật — lớp phủ phai vào trên nội dung đang lên sóng, độc lập với chuyển cảnh. Màn đã ghim cảnh riêng vẫn sạch. |
| **Lớp không còn "bẫy" người dùng** | Mọi lớp của cảnh nằm trong một thanh: con mắt để ẩn, ổ khoá để ghim. Giữ Alt và bấm để chọn lớp bị che, lớp đã ghim thì chặn click để lớp bên dưới không nhảy theo. |
| **Trình duyệt tích hợp · YouTube trên LED** | Thêm lớp **Web / YouTube**, dán link YouTube bất kỳ (`watch`, `shorts`, `live`, `youtu.be`, playlist) hoặc địa chỉ trang web — phát đầy khung trên LED, tắt tiếng, lặp vô hạn, không nút điều khiển, không logo. |
| **Hai màn LED độc lập** | Mỗi màn LED là một đầu ra riêng: có công tắc ON/OFF, kích thước và cảnh riêng. Output 1 chạy chương trình trong khi Output 2 chiếu đếm ngược, hoặc mỗi màn chạy playlist của nó. |
| **Giao diện hai màn hình** | Chuyển khung hình thành cặp **XEM TRƯỚC \| CHƯƠNG TRÌNH** (hoặc hai đầu ra LED bất kỳ) bằng một nút — mỗi bên có ô chọn nguồn riêng và nút đổi chỗ. |
| **Thư viện ảnh / video** | Quản lý tệp đầy đủ: tìm kiếm, sắp xếp, đổi tên, chọn nhiều để xoá, hiện dung lượng và ảnh đại diện của video. Bấm để đưa vào kịch bản, kéo vào khung hình / vào một lớp / vào tab Playlist, hoặc bấm ▶ để phát ngay. |
| **Chuyển nguồn xem trước / lên sóng** | Hai bus PVW và PGM: bấm kịch bản để xem trước (có ảnh thu nhỏ), rồi **TAKE** để đưa lên sóng với chuyển cảnh tuỳ chọn. |
| **Đa cửa sổ (multiview)** | Tường ảnh thu nhỏ của mọi kịch bản kèm nhãn PGM/PVW trực tiếp — bấm để xem trước, bấm đúp để lên sóng. |
| **Tách nền chroma / luma** | Key màu bằng GPU (WebGL) cho lớp hình, video và camera: màu key, dung sai, độ mềm và khử viền xanh — đưa người dẫn lên phông nền mà không cần phần mềm khác. |
| **Chỉnh màu & cắt khung** | Độ sáng, tương phản, độ bão hoà, làm mờ riêng từng lớp; cắt từng cạnh độc lập. |
| **Chữ lấy dữ liệu trực tiếp** | Gắn lớp chữ với URL JSON hoặc văn bản, chọn trường (`a.b[0].c`) và chu kỳ làm mới — dùng cho tỉ số, giá, số thứ tự, cảm biến. |
| **Ghi hình chương trình** | Ghi đầu ra chương trình ra tệp `.webm` trực tiếp từ canvas render, có đồng hồ đếm khi ghi. |
| **Hiệu ứng lớp** | Hiệu ứng xuất hiện (mờ dần, trượt, phóng to, lau, nổi lên) và chuyển động lặp (nhấp nháy, chớp tắt, bồng bềnh, lắc lư, Ken Burns, đánh máy). |
| **Chuyển cảnh** | Chuyển mờ, mờ về đen, lau, trượt giữa các kịch bản — playlist cũng tự chạy các chuyển cảnh này. |
| **Danh sách phát (playlist)** | Danh sách cue với thời lượng, chuyển cảnh và lặp. Tự chuyển cue, cue trước/sau, thanh tiến trình, tổng thời lượng. |
| **Camera & NDI** | Card thu hình / webcam qua `getUserMedia`, hoặc luồng MJPEG qua mạng — kể cả cầu nối NDI kèm sẵn. |
| **Điều khiển bằng điện thoại** | Máy chủ HTTP + SSE tích hợp: chọn kịch bản, chạy playlist, tắt màn hình, đóng băng, bật/tắt đầu ra. Có mã PIN. |
| **Độ phân giải nội dung thật** | Render ở 1920×1080, độ phân giải bộ xử lý LED (512×256) hay ma trận 128×64 — độc lập với màn hình vật lý. |
| **Cách hiển thị** | Vừa khung, đầy khung, kéo giãn, hoặc đúng điểm ảnh (phóng số nguyên, không nhoè). |
| **Lớp ma trận LED** | Mô phỏng lưới điểm ảnh với cỡ điểm, màu LED tắt và chữ chạy. |
| **Đồng hồ & đếm ngược** | Múi giờ, 12/24 giờ, ngày, thứ, đếm ngược tới thời điểm hoặc theo thời lượng. |
| **Chương trình / kịch bản** | Gọi kịch bản bằng phím `1`–`9` hoặc gán cố định cho một đầu ra. |
| **Tắt màn hình & đóng băng** | Tắt toàn bộ đầu ra (`B`), giữ khung hình (`F`). |
| **Xuất điểm ảnh qua mạng** | *Thử nghiệm*: truyền RGB thô tới bộ xử lý LED bằng **DDP** hoặc **Art-Net**. |
| **Song ngữ & hai giao diện** | Anh / Việt đổi ngay khi chạy; giao diện cam–trắng và giao diện tối cho phòng điều khiển. |

### Cài đặt

**Cách A — bản cài sẵn**: tải tệp mới nhất trong [Releases](../../releases) — Windows `.exe`,
macOS `.dmg`, Linux `.AppImage`.

**Cách B — chạy từ mã nguồn** (Node.js 20+):

```bash
git clone https://github.com/Aniworld123/lumen-wall.git
cd lumen-wall
npm install
npm start
```

Tự tạo bộ cài: `npm run dist:win`, `npm run dist:mac` (phải chạy trên macOS), `npm run dist:linux`.

### Bắt đầu nhanh

1. Cắm bộ xử lý LED / máy chiếu bằng HDMI, DP hoặc DVI và đặt máy tính ở chế độ **Mở rộng** (Extend).
2. Mở LumenWall → bấm **Kết nối LED** trên thanh trên (lần đầu mở app, hộp kết nối tự hiện ra).
3. Chọn màn hình đang cắm LED, xác nhận kích thước màn, bấm **Bật màn hình LED** — màn LED hiện hình
   màu để bạn thấy nó chạy thật.
4. Bấm **Có, thấy rồi** → hình đã ra màn LED.
5. Trong dải **Lớp**, thêm lớp `Chữ` và nhập nội dung ở bảng **Thuộc tính**.
6. Mở mục **Hiệu ứng** trong bảng Thuộc tính để thêm chuyển động.
7. Chuyển bảng trái sang **Danh sách phát**, thêm các kịch bản thành cue rồi bấm **Chạy**.
8. Mở **Cài đặt → Điều khiển qua web**, bật lên và mở địa chỉ hiển thị trên điện thoại.

### Playlist / timeline

| Nút | Tác dụng |
|---|---|
| ▶ / ⏸ | Chạy hoặc tạm dừng chương trình (phím `P`) |
| ⏮ / ⏭ | Cue trước / cue sau (phím `N` cho cue sau) |
| nút lặp | Lặp toàn bộ danh sách hoặc dừng ở cue cuối |
| ô thời lượng | Số giây cue giữ trên màn hình |
| nút chuyển cảnh | Đổi kiểu: cắt / chuyển mờ / mờ về đen / lau / trượt |

### Camera, card thu hình và NDI

**Card thu hình / webcam** — thêm lớp `Camera` → Nguồn *Camera / card thu hình* → chọn thiết bị.
Lần đầu macOS/Windows sẽ hỏi quyền truy cập camera.

**NDI** — NDI là SDK có bản quyền nên **không** đi kèm dự án. Cầu nối trong `tools/` sẽ chuyển một
nguồn NDI thành luồng MJPEG để lớp `Camera` hiển thị:

```bash
npm i grandiose jpeg-js          # grandiose cần bộ NDI runtime trên máy này
node tools/ndi-bridge.js --list  # liệt kê nguồn
node tools/ndi-bridge.js --source "STUDIO (Camera 1)" --port 8089 --fps 15
```

Sau đó trong LumenWall: lớp `Camera` → Nguồn **Luồng mạng (MJPEG)** →
`http://127.0.0.1:8089/stream.mjpg`

Chưa có NDI? Chạy `node tools/ndi-bridge.js --test` để phát mẫu kiểm tra và thử toàn bộ đường truyền.

### Quyền riêng tư camera: camera chỉ mở khi màn LED đang bật

Mở LumenWall không bao giờ tự bật webcam. Quy tắc chỉ một dòng và được thi hành ngay trong renderer:

* **Chỉ cho phép lấy hình khi có ít nhất một màn LED đang bật.** Tắt hết màn là camera (hoặc lớp chụp
  màn hình) được nhả ra sau vài giây — đèn webcam tắt.
* **Ảnh thu nhỏ không đụng tới phần cứng.** Thẻ kịch bản trong dải và ô multiview render với
  `capture:false`, nên lớp camera nằm trong kịch bản khác không thể bật thiết bị khi bạn đang dựng bài.
* **Một thiết bị dùng chung** cho khung xem trước, bus xem trước và hai khung hình — không mở hai lần.
* **Lớp bị tắt thì nói rõ**: khung hình hiện `CAMERA OFF`, bảng Thuộc tính có khối **CAMERA** ở trên cùng
  (*Camera đang tắt* / *Camera đang dùng* / *Camera chờ*), và chip **Camera đang dùng** hiện phía trên
  khung hình khi phần cứng thật sự mở.
* **Muốn dùng camera ngay tại bàn**: tích **Luôn dùng camera** trong khối đó, thiết bị sẽ luôn sẵn sàng
  dù màn LED đang tắt.

Mọi luồng hình đều được dừng khi tắt màn, khi đổi kịch bản, khi xoá lớp và khi đóng app; thiết bị lỗi chỉ
được thử lại mỗi 5 giây thay vì thử lại ở mọi khung hình.

### Điều khiển bằng điện thoại

Cài đặt → **Điều khiển qua web** → bật, chọn cổng (mặc định `7801`), đặt mã truy cập nếu cần.

* Máy chủ lắng nghe trên `0.0.0.0`, điện thoại chỉ cần chung mạng Wi-Fi.
* Điện thoại hiển thị chương trình hiện tại, lưới kịch bản, điều khiển playlist, tắt màn hình, đóng
  băng và bật/tắt từng đầu ra — cập nhật tức thời qua Server-Sent Events.
* Thêm địa chỉ vào màn hình chính của điện thoại để dùng như ứng dụng toàn màn hình.
* Nếu không mở được, hãy cho phép ứng dụng đi qua tường lửa (Windows sẽ hỏi lần đầu).

### API điều khiển & tally

Cùng máy chủ HTTP đó là một API điều khiển nhỏ, dùng cho bàn phím Stream Deck, bộ điều khiển dạng
Bitfocus, bàn ánh sáng hoặc script riêng:

| Yêu cầu | Tác dụng |
|---|---|
| `GET /api/state` | Toàn bộ trạng thái công khai (kịch bản, đầu ra, playlist, tắt màn hình, đóng băng, xem trước) |
| `GET /api/tally` | Tally gọn: `{program, preview, blackout, freeze, scenes, outputs}` |
| `GET /api/ping` | `{ok:true, name:'LumenWall', pinRequired}` |
| `GET /events` | Luồng Server-Sent Events mỗi khi có thay đổi |
| `POST /command` | `{type:'recall',sceneId}` · `{type:'preview',sceneId}` · `{type:'take'}` · `{type:'blackout'}` · `{type:'freeze'}` · `{type:'playlist',action:'toggle\|next\|prev'}` · `{type:'output',id,enabled}` · `{type:'record'}` |

```bash
# đưa phần đang xem trước lên sóng
curl -X POST http://192.168.1.20:7801/command -H 'content-type: application/json' -d '{"type":"take"}'

# đọc tally mỗi giây (thêm ?pin=1234 nếu có mã truy cập)
curl http://192.168.1.20:7801/api/tally
```

Khi đặt mã truy cập, gửi kèm `?pin=` hoặc header `x-lumenwall-pin`. API là HTTP thường trong mạng LAN —
đừng mở cổng ra internet.

### Phím tắt

| Phím | Tác dụng |
|---|---|
| `B` | Bật / tắt màn hình |
| `F` | Bật / tắt đóng băng |
| `P` | Chạy / tạm dừng playlist |
| `N` | Cue tiếp theo |
| `G` | Bật / tắt lưới căn chỉnh |
| `1` … `9` | Gọi kịch bản 1–9 |
| `Enter` | TAKE phần xem trước lên sóng |
| `D` | Bật / tắt giao diện hai màn hình |
| `Esc` | Bỏ chọn lớp / thoát toàn màn hình |
| `I` | (trên cửa sổ đầu ra) hiện tên đầu ra |
| nhấp đúp | (trên cửa sổ đầu ra) vào toàn màn hình |

### Giao diện Dễ dùng (mặc định)

LumenWall mở ra ở giao diện gọn, xoay quanh một câu hỏi: *bây giờ màn hình LED chiếu gì?*

* **Một màn hình lớn** ở giữa — đúng những gì màn LED đang phát.
* **Ảnh / video · Chữ · Đồng hồ · Đếm ngược · Màu nền** — năm nút lớn, bấm là thêm ngay lên màn hình.
* Dải **Kịch bản**: bấm một thẻ là lên sóng ngay.
* Dải **Media**: ảnh và video của bạn. **Kéo một tệp vào màn hình** (hoặc bấm vào nó) để chiếu, hoặc
  kéo tệp từ Finder/Explorer thả vào cửa sổ — khi kéo, app hiện khung "thả vào đây" lớn và tệp cũng
  được thêm vào thư viện.
* Nút **Chỉnh sửa** (góc dưới phải) mở bảng thuộc tính của lớp đang chọn; bấm ra ngoài để đóng.
* Bấm **Dễ dùng / Chuyên nghiệp** trên thanh trên cùng để chuyển sang bản đầy đủ (đầu ra, lớp,
  playlist, đa cửa sổ, quản lý thư viện). Lựa chọn được ghi nhớ.

<div align="center">
<img src="docs/screenshot-simple.png" width="49%" alt="Giao diện dễ dùng" />
<img src="docs/screenshot-simple-edit.png" width="49%" alt="Giao diện dễ dùng với bảng chỉnh sửa" />
</div>

### Di chuyển và đổi kích thước ngay trên màn hình

Mọi thứ chỉnh được trực tiếp trên khung hình, không cần thanh trượt:

* **Bấm** vào lớp trên màn hình để chọn (khung cam, 8 nút nắm).
* **Kéo khung** để di chuyển; cạnh tự bám vào mép và tâm khung.
* **Kéo nút nắm** để đổi kích thước; giữ **Shift** khi kéo góc để giữ tỉ lệ ảnh/video.
* **Bấm đúp** để phủ kín khung; **phím mũi tên** để dịch (giữ Shift dịch bước lớn hơn).
* Nhãn phía trên khung hiện kích thước theo %, bảng thuộc tính cập nhật theo.

Ảnh/video kéo vào sẽ ở 80% và tự canh giữa, nên đổi kích thước được ngay.

### Kích thước & hình dạng khung chiếu

Chip ở góc trên trái màn hình (`1920 × 1080`) là một nút: bấm vào để nhập **bất kỳ** kích thước nội
dung — độ phân giải bộ xử lý LED như 512 × 256, màn dài 3000 × 600, ma trận 128 × 64 — và chọn cách
ánh xạ ra đầu ra thật (vừa khung, đầy khung, kéo giãn, đúng điểm ảnh). Khung xem trước luôn tự phóng
to cho vừa cửa sổ, nên nội dung nhỏ vẫn hiển thị lớn.

<div align="center">
<img src="docs/screenshot-resize.png" width="49%" alt="Đổi kích thước lớp trên màn hình" />
<img src="docs/screenshot-screen-size.png" width="49%" alt="Kích thước khung chiếu tuỳ chỉnh" />
</div>

### Giao diện hai màn hình

Bấm nút bố cục trên thanh công cụ khung hình (phím tắt `D`) để tách thành hai khung:
**XEM TRƯỚC** bên trái, **CHƯƠNG TRÌNH** bên phải. Mỗi khung có ô chọn nguồn — có thể hiển thị bus
xem trước, bus chương trình hoặc một đầu ra LED cụ thể — nút ở giữa đổi chỗ hai bên. Lựa chọn được
lưu cùng show, mở lại app vẫn giữ đúng bố cục.

<div align="center">
<img src="docs/screenshot-dual-screen.png" width="70%" alt="Giao diện hai màn hình xem trước và chương trình" />
</div>

### YouTube và trang web trên màn LED

Thêm lớp **Web / YouTube** từ thanh nút nhanh (hoặc menu lớp ở giao diện Pro) rồi dán link vào ô
**Liên kết (YouTube hoặc trang web)**:

* Link `https://www.youtube.com/watch?v=…`, `youtu.be/…`, `/shorts/…`, `/live/…` và link playlist
  được nhận diện và tự đổi sang địa chỉ nhúng gọn — tự phát, tắt tiếng, ẩn nút điều khiển và danh
  sách gợi ý, lặp vô hạn, nên màn LED không bao giờ dừng ở màn hình chờ hay hiện "video liên quan".
* Mọi địa chỉ khác (`https://vnexpress.net`, bảng điều khiển, link Google Slides, Grafana…) hiển thị
  như một trang web. Mục **Fit** quyết định lấp đầy khung hay để viền đen.
* Lớp này di chuyển, đổi kích thước, mờ dần, tách nền như mọi lớp khác — kéo trên màn hình để đặt
  video vào một góc và giữ lớp chữ hoặc đồng hồ nằm trên.
* Trong app desktop, trang web chạy trong một trình duyệt nhúng thật với bộ nhớ riêng, nên đăng nhập
  vẫn còn sau khi mở lại app. Nếu mạng yếu, hãy chọn chất lượng thấp hơn trên YouTube trước.

<div align="center">
<img src="docs/screenshot-web-screens.png" width="80%" alt="Lớp YouTube đang chiếu trên màn LED, bên dưới là hai màn LED độc lập" />
</div>

### Các lớp chồng nhau: tìm, ẩn và ghim

Các lớp xếp chồng lên nhau nên lớp cần sửa thường bị lớp khác che mất. Ba cách xử lý:

* **Thanh LỚP** trong giao diện Dễ dùng liệt kê mọi lớp của cảnh, lớp trên cùng đứng trước.
  Bấm vào tên lớp để chọn và sửa, bấm **con mắt** để ẩn, bấm **ổ khoá** để ghim cố định.
* **Giữ Alt và bấm lên màn hình** để đi xuống từng lớp — bấm một lần chọn lớp trên cùng, bấm tiếp
  chọn lớp nằm dưới, cứ thế. Dòng trạng thái cho biết đang chọn lớp nào.
* **Lớp đã ghim sẽ chặn click.** Lớp nền ghim cố định không bị trượt khi bạn nhắm vào logo nằm trên,
  và cũng không "nhường" click cho lớp bên dưới: app báo "Lớp đã ghim" và không có gì di chuyển.
  Bỏ ghim (hoặc dùng thanh LỚP) để sửa lại.

Bảng thuộc tính là một panel bên phải, không phải cửa sổ chặn — đang sửa một lớp vẫn ẩn/ghim/chọn
được các lớp khác, hoặc đổi cảnh bên dưới.

<div align="center">
<img src="docs/screenshot-layers.png" width="90%" alt="Thanh lớp với nút ẩn và ghim dưới màn hình" />
</div>

### An toàn khi lên sóng: khoá bàn, trạng thái lớp web, kệ link, đường an toàn, giao diện tối

**Khoá bàn điều khiển** — nút hình khiên trên thanh trên ẩn mọi bảng chỉnh sửa và khoá luôn khung
hình; chỉ còn thanh CẢNH, thanh TAKE và tắt/đóng băng màn hình. Đưa laptop cho người khác bấm mà
không sợ vào sửa lung tung. Bấm `Esc` (hoặc **Mở khoá** trên banner) để trở lại.

**Trạng thái lớp web** — mỗi lớp web/YouTube có một chấm trong thanh LỚP và một khối trạng thái trong
bảng thuộc tính: **Đang phát** (xanh), **Đang tải…** (vàng), **Không tải được** (đỏ) kèm nút **Thử
lại** — link bị chặn hoặc gõ sai sẽ lộ ra trước khi khán giả thấy.

**Kệ link đã lưu** — bấm **Lưu link này** một lần, sau đó chỉ cần bấm vào chip là link được nạp vào
lớp. Xoá cũng một lần bấm.

**Đường an toàn** — nút hình tâm trên thanh trên bật các đường dóng, gồm khung nét đứt an toàn (mặc
định 5 %, chỉnh được) và nhãn phần trăm, để không đặt chữ ra ngoài vùng hiển thị của bộ xử lý LED.

**Giao diện tối** — nút mặt trăng đổi ngay bàn điều khiển sang nền tối (cũng có trong Cài đặt); màn
LED không hề bị ảnh hưởng.

<div align="center">
<img src="docs/screenshot-safety.png" width="90%" alt="Đường an toàn, kệ link và trạng thái lớp web" />
<img src="docs/screenshot-desk-lock.png" width="90%" alt="Bàn điều khiển đã khoá: chỉ còn cảnh, TAKE và tắt màn hình" />
</div>

### Hoàn tác, bố cục riêng từng màn và ghi hình theo lịch

**Hoàn tác / làm lại** — `Ctrl+Z` lùi một bước, `Ctrl+Shift+Z` (hoặc `Ctrl+Y`) tiến một bước, hai mũi
tên trên thanh trên làm điều tương tự bằng chuột. Giữ 60 bước, nên xoá nhầm lớp, kéo lệch vị trí hay
áp sai bố cục giữa buổi diễn đều lấy lại được.

**Bố cục riêng cho từng màn** — mỗi thẻ màn hình có ô chọn bố cục cạnh ô chọn cảnh. Để *Theo cảnh* thì
màn đi theo bố cục của cảnh; chọn một bố cục thì riêng màn đó dựng khác đi — ví dụ màn chính đầy khung,
màn phụ hiển thị cùng các hình đó dưới dạng PiP. Lựa chọn lưu trên màn nên đổi cảnh không mất.

> **Lưu ý:** bố cục riêng áp cho *cửa sổ đầu ra* của màn đó, không áp cho khung xem trước trong app.

### Ghi hình theo lịch

Thanh **Ghi hình theo lịch** tự bắt đầu và tự dừng ghi hình:

* **ON / OFF** bật lịch; **Bắt đầu** là giờ trong ngày, **Số phút** là thời lượng.
* Mỗi ngày một lần; giờ chạy kế tiếp hiện ngay cạnh các ô điều khiển.
* Lần ghi theo lịch được ghi rõ trong dòng trạng thái để bạn biết vì sao máy ghi.

<div align="center">
<img src="docs/screenshot-schedule-undo.png" width="90%" alt="Thanh ghi hình theo lịch và hai nút hoàn tác / làm lại" />
<img src="docs/screenshot-screen-layout.png" width="90%" alt="Một màn dựng cảnh theo bố cục PiP trong khi cảnh gốc đang chia đôi" />
</div>

### Bố cục, chuyển cảnh, chụp màn hình, danh sách phát và macro

**Bố cục** — bấm một mẫu để sắp xếp các lớp hình của cảnh: *Đầy khung*, *PiP*, *Chia đôi*,
*Trên / dưới*, *Ba cột*, *Chính + dải*. Chỉ các lớp hình (ảnh, video, camera, web) di chuyển; chữ và
đồ hoạ giữ nguyên.

**Chuyển cảnh** — danh sách có thêm **zoom** và **stinger**. Stinger phát cả một cảnh lên trên điểm
cắt (`Stinger: <cảnh>` cạnh bốn nút yêu thích), nên bạn tự dựng được hiệu ứng chuyển có thương hiệu
từ chính các lớp của mình. Bốn nút yêu thích đưa cảnh đang chờ lên sóng với kiểu đó bằng một lần bấm.

**Chụp màn hình** — thêm lớp camera, chọn **Nguồn → Chụp màn hình**, bấm làm mới rồi chọn màn hình
hoặc cửa sổ. Màn LED chiếu trực tiếp desktop đó (hợp cho thuyết trình, bảng số liệu, cửa sổ Zoom).

**Danh sách phát cho lớp** — chọn lớp video hoặc web và dùng mục **Danh sách phát** trong bảng thuộc
tính: dán link (web) hoặc thêm clip (video), đặt thời lượng từng mục. Lớp tự luân phiên và nạp lại
đúng thời điểm; chỉ có một mục thì không có gì thay đổi.

**Macro** — dựng trạng thái mong muốn (cảnh + các kênh lớp phủ) rồi bấm **Lưu trạng thái hiện tại**
trong thanh MACRO. Macro hiện thành nút trên bàn điều khiển và trên điện thoại, gọi lại toàn bộ trạng
thái bằng một lần bấm.

<div align="center">
<img src="docs/screenshot-macros-layouts.png" width="90%" alt="Chuyển cảnh, macro, bố cục, lớp phủ và mẫu đồ hoạ trong giao diện Dễ dùng" />
</div>

### Mẫu đồ hoạ

Thanh **MẪU ĐỒ HOẠ** là cách nhanh nhất để có nội dung trông "có thiết kế" trên màn:

| Mẫu | Bạn nhận được |
|---|---|
| **Thanh tên dưới** | Thanh màu cam + tên + chức danh, trượt vào từ trái. |
| **Bảng điểm** | Hai khối tên đội, tỉ số lớn và đồng hồ trận đấu. |
| **Chữ chạy** | Băng dưới đáy có nhãn cam và dòng chữ chạy liên tục. |
| **Thông báo** | Khung giữa màn cho thông báo — chỉ cần sửa hai dòng chữ. |
| **Banner chào mừng** | Tiêu đề lớn phát sáng, dòng phụ và đồng hồ thời gian thực. |
| **Bảng giá** | Dòng tiêu đề + ba dòng giá, số căn phải. |
| **Hai cột** | Chia đôi khung — hôm nay bên trái, ngày mai bên phải. |

Mẫu được nhân bản thành **cảnh mới** gồm toàn lớp bình thường (chữ, màu, gradient, đồng hồ), nên bạn
kéo được, sửa chữ, đổi màu, hoặc gán vào **kênh lớp phủ** để nó nằm trên mọi cảnh khác.

### Mixer âm thanh

Thanh **ÂM THANH** liệt kê mọi lớp trong cảnh hiện tại có thể phát tiếng:

* **Âm lượng** — thanh trượt từng lớp (0–100 %), áp dụng trực tiếp lên video.
* **Tắt tiếng** — nút loa. Lớp video mặc định tắt tiếng để không gây bất ngờ khi lên sóng.
* **Đồng hồ đo** — thanh VU chạy theo âm thanh thật của video (Web Audio API).
* **Lớp Web / YouTube** — nút tắt tiếng đổi link nhúng (`mute=1` ↔ `mute=0`); tiếng bên trong trang do
  trang tự quản lý, app có ghi chú ngay dưới.

<div align="center">
<img src="docs/screenshot-templates-mixer.png" width="90%" alt="Thanh mẫu đồ hoạ và mixer âm thanh trong giao diện Dễ dùng" />
</div>

### Kênh lớp phủ (logo, bảng điểm, chữ chạy nằm trên tất cả)

Một lớp thì thuộc về một cảnh. **Kênh lớp phủ** thì không: nó đặt **cả một cảnh lên trên chương
trình**, nên logo, bảng điểm, chữ chạy hay thông báo khẩn có thể nằm trên màn trong khi bạn vẫn đổi
cảnh bên dưới.

* Thanh **LỚP PHỦ** có bốn kênh. Chọn cảnh cho kênh rồi bấm **ON** — lớp phủ phai vào (mặc định
  0.35 giây) và giữ nguyên.
* Bấm **OFF** để phai ra. Hiệu ứng phai độc lập với chuyển cảnh của chương trình, nên vẫn lên sóng
  cảnh mới mà logo không mất.
* Chỉ **các lớp** của cảnh phủ được vẽ, không vẽ nền — nên cảnh có sẵn dùng lại được làm lớp phủ.
* Màn đã ghim **cảnh riêng** sẽ bỏ qua lớp phủ — hai màn LED vẫn độc lập với nhau.
* Các kênh được lưu trong file show và tự phục hồi khi mở lại app.

<div align="center">
<img src="docs/screenshot-overlays.png" width="90%" alt="Các kênh lớp phủ dưới khung hình" />
</div>

### Hai màn LED độc lập

Thanh **MÀN HÌNH** dưới khung hình liệt kê mọi đầu ra LED dưới dạng thẻ:

* **ON / OFF** — tắt riêng một màn, màn còn lại vẫn chạy bình thường.
* **Tên màn, `W × H`** — bấm vào ô kích thước để đặt độ phân giải riêng cho từng màn.
* **Ô chọn cảnh** — *Theo chương trình* để màn chạy đúng nội dung đang lên sóng, hoặc chọn một cảnh
  cụ thể để màn đó chiếu nội dung hoàn toàn khác (Output 1 chiếu live, Output 2 đếm ngược, màn thứ ba
  chạy vòng quảng cáo).
* **Thêm màn hình** tạo thêm một đầu ra ảo; mỗi màn mở cửa sổ toàn màn hình riêng, kéo sang bất kỳ
  monitor hay bộ xử lý LED nào.

Tất cả được lưu trong file show, mở lại app hai màn hiện đúng như cũ.


### Thư viện ảnh / video

Tab **Thư viện** là nơi chứa ảnh và clip.

**Quản lý thư viện**

* **Thêm ảnh / video** mở hộp chọn tệp của hệ điều hành (chọn nhiều tệp); cũng có thể kéo tệp thả
  thẳng vào tab Thư viện — khung "thả tệp vào đây" hiện ra khi bạn đang kéo.
* Mỗi thẻ hiện ảnh đại diện (video được tự chụp khung hình), loại tệp và dung lượng.
* **Tìm kiếm** theo tên, **sắp xếp** theo mới nhất / tên / loại; dòng đếm dưới thanh công cụ cho biết
  đang hiển thị bao nhiêu tệp và đang chọn bao nhiêu.
* **Bấm đúp vào tên** để đổi tên tại chỗ. **Ctrl / ⌘ + bấm** để chọn nhiều thẻ rồi bấm
  **Xoá mục đã chọn** (hoặc phím `Delete`); nút thùng rác xoá cả thư viện sau khi xác nhận.

**Dùng tệp**

* **Bấm vào thẻ** — đưa tệp vào kịch bản hiện tại thành lớp ảnh hoặc video.
* **Nút ▶ trên thẻ** — tạo kịch bản từ tệp và đưa lên sóng ngay.
* **Kéo thẻ vào khung hình** — lớp được đặt đúng vị trí và kích thước chỗ bạn thả.
* **Kéo thẻ vào một lớp** — thay nguồn lớp đó, giữ nguyên vị trí, độ mờ và hiệu ứng.
* **Kéo thẻ vào tab Playlist** — tạo kịch bản từ tệp và thêm thành cue.
* **Kéo tệp từ Finder/Explorer vào khung hình** — vừa thêm vào thư viện vừa thêm vào kịch bản.

Tệp được tham chiếu theo đường dẫn (không copy, không cloud); video tự lặp và có thể cắt khung, tách
nền, chỉnh màu như mọi lớp khác.

<div align="center">
<img src="docs/screenshot-media-library.png" width="70%" alt="Thư viện ảnh và video" />
</div>

### Xem trước, lên sóng và phím TAKE

Danh sách kịch bản có hai bus. **Bấm** một kịch bản để đưa vào bus xem trước (viền cam, ảnh thu nhỏ
dưới khung hình); nút **▶** đưa thẳng lên sóng không chuyển cảnh. Bấm **TAKE** (hoặc `Enter`) để đưa
phần xem trước lên sóng với chuyển cảnh đã chọn.

### Tách nền, chỉnh màu và cắt khung

Chọn lớp hình, video hoặc camera → mục **Hình ảnh** trong bảng thuộc tính:

* **Tách nền** — `Chroma key` xoá phông xanh lá/dương, `Luma key` xoá vùng tối (hoặc sáng). Chỉnh
  **Dung sai** và **Độ mềm** để khớp viền. Bộ key chạy trên GPU, máy không có WebGL sẽ tự vẽ bình thường.
* **Màu** — độ sáng, tương phản, độ bão hoà, làm mờ cho riêng lớp đó.
* **Cắt khung** — cắt từng cạnh để bỏ logo có sẵn hoặc đổi tỉ lệ nguồn.

### Chữ lấy dữ liệu trực tiếp

Thêm lớp chữ, điền **URL dữ liệu trực tiếp** (JSON hoặc văn bản), **đường dẫn trường JSON**
(ví dụ `data.home.score`) và **chu kỳ làm mới**. Nội dung lớp sẽ là giá trị lấy về; dùng `{value}`
trong nội dung để chèn vào câu ("Đội nhà **{value}**").

### Ghi hình chương trình

Bấm **Ghi hình** trên thanh công cụ (cần bật ít nhất một đầu ra). LumenWall ghi canvas chương trình
theo khung hình/giây của đầu ra và lưu tệp WebM khi bạn dừng; hộp thoại lưu cho phép chọn nơi lưu.

### Xuất qua mạng (thử nghiệm)

Mở một đầu ra → **Xuất qua mạng**: **DDP** (cổng `4048`) hoặc **Art-Net** (cổng `6454`, 170 điểm ảnh
RGB mỗi universe). Nên để kích thước nhỏ (128×64 ở 20 fps) và dùng mạng riêng khi diễn.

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
npm run verify     # kiểm tra tĩnh + 31 bài kiểm thử headless
npm run bridge     # cầu nối NDI / mẫu kiểm tra
```

### Giấy phép

[MIT](LICENSE) © 2026 LumenWall contributors.

> LumenWall là dự án độc lập, không liên kết, không được bảo trợ và không bắt nguồn từ bất kỳ hãng
> phần mềm phát sóng thương mại nào. NDI là thương hiệu của chủ sở hữu tương ứng; phần hỗ trợ NDI ở
> đây chỉ là cầu nối tùy chọn do người dùng tự cài đặt.
