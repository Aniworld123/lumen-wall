#!/usr/bin/env node
/*
 * LumenWall - NDI -> MJPEG bridge (optional tool)
 *
 * NDI is a licensed SDK, so it is not bundled with this project. This bridge
 * receives one NDI source on the machine that has the NDI runtime installed and
 * re-publishes it as an MJPEG stream that LumenWall's "Network stream" camera
 * layer can display on the LED wall.
 *
 *   npm i grandiose jpeg-js      # grandiose needs the NDI runtime installed
 *   node tools/ndi-bridge.js --source "STUDIO (Camera 1)" --port 8089
 *
 * In LumenWall: add a Camera layer -> Source "Network stream (MJPEG)"
 *               -> http://127.0.0.1:8089/stream.mjpg
 *
 * No NDI at hand? Generate a test pattern instead:
 *   node tools/ndi-bridge.js --test
 */
'use strict';
const http = require('http');

function parseArgs(argv) {
  const out = { port: 8089, source: '', quality: 72, fps: 15, width: 960, height: 540 };
  for (let i = 2; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--source' || a === '-s') out.source = argv[++i];
    else if (a === '--port' || a === '-p') out.port = Number(argv[++i]) || 8089;
    else if (a === '--quality' || a === '-q') out.quality = Number(argv[++i]) || 72;
    else if (a === '--fps') out.fps = Number(argv[++i]) || 15;
    else if (a === '--size') {
      const [w, h] = String(argv[++i] || '').split('x').map(Number);
      if (w && h) { out.width = w; out.height = h; }
    } else if (a === '--test') out.test = true;
    else if (a === '--list') out.list = true;
    else if (a === '--help' || a === '-h') out.help = true;
  }
  return out;
}

const args = parseArgs(process.argv);

if (args.help) {
  console.log(`LumenWall NDI bridge

  node tools/ndi-bridge.js --source "SOURCE NAME" [--port 8089] [--fps 15] [--quality 72] [--size 960x540]
  node tools/ndi-bridge.js --list          list NDI sources on the network
  node tools/ndi-bridge.js --test          serve a generated test pattern (no NDI needed)

Then in LumenWall: Camera layer > Source "Network stream (MJPEG)" > http://<this-ip>:<port>/stream.mjpg
`);
  process.exit(0);
}

let jpeg = null;
try {
  jpeg = require('jpeg-js');
} catch (err) {
  console.error('\n[jpeg-js] missing. Install the encoder first:\n\n  npm i jpeg-js\n');
  process.exit(1);
}

/* ------------------------------------------------------------------ *
 * Frame hub: every browser connection receives the newest JPEG.
 * ------------------------------------------------------------------ */
const clients = new Set();
let lastFrame = null;
let frames = 0;
let startedAt = Date.now();

function publish(rgbBuffer, width, height) {
  // jpeg-js wants RGBA, the receivers give us packed RGB
  const pixels = width * height;
  const rgba = Buffer.allocUnsafe(pixels * 4);
  for (let i = 0, j = 0; j < pixels; i += 3, j++) {
    rgba[j * 4] = rgbBuffer[i];
    rgba[j * 4 + 1] = rgbBuffer[i + 1];
    rgba[j * 4 + 2] = rgbBuffer[i + 2];
    rgba[j * 4 + 3] = 255;
  }

  let encoded;
  try {
    encoded = jpeg.encode({ data: rgba, width, height }, args.quality).data;
  } catch (err) {
    return;
  }
  lastFrame = encoded;
  frames += 1;
  clients.forEach((res) => {
    try {
      res.write(`--lumenwall\r\nContent-Type: image/jpeg\r\nContent-Length: ${encoded.length}\r\n\r\n`);
      res.write(encoded);
      res.write('\r\n');
    } catch (err) {
      clients.delete(res);
    }
  });
}

const server = http.createServer((req, res) => {
  const url = req.url.split('?')[0];
  if (url === '/stream.mjpg' || url === '/stream' || url === '/') {
    res.writeHead(200, {
      'Content-Type': 'multipart/x-mixed-replace; boundary=lumenwall',
      'Cache-Control': 'no-store',
      Pragma: 'no-cache',
      Connection: 'close'
    });
    if (lastFrame) {
      res.write(`--lumenwall\r\nContent-Type: image/jpeg\r\nContent-Length: ${lastFrame.length}\r\n\r\n`);
      res.write(lastFrame);
      res.write('\r\n');
    }
    clients.add(res);
    req.on('close', () => clients.delete(res));
    return;
  }
  if (url === '/status') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({
      ok: true,
      mode: args.test ? 'test-pattern' : 'ndi',
      source: args.source || null,
      fps: args.fps,
      clients: clients.size,
      frames,
      uptime: Math.round((Date.now() - startedAt) / 1000)
    }));
    return;
  }
  res.writeHead(404, { 'Content-Type': 'text/plain' });
  res.end('LumenWall NDI bridge — try /stream.mjpg');
});

/* ------------------------------------------------------------------ *
 * Test pattern generator (no NDI required)
 * ------------------------------------------------------------------ */
function startTestPattern() {
  const { width, height } = args;
  const buf = Buffer.alloc(width * height * 3);
  const start = Date.now();
  console.log(`[bridge] serving generated test pattern at ${width}x${height} @ ${args.fps}fps`);

  setInterval(() => {
    const t = (Date.now() - start) / 1000;
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const i = (y * width + x) * 3;
        const bars = Math.floor((x / width) * 8);
        const wave = Math.sin((x / width) * 6 + t * 2) * 0.5 + 0.5;
        const step = ((y / height) * 8 + t * 0.6) % 1;
        const isBar = step < 0.5;
        const pal = [[255, 255, 255], [255, 230, 0], [0, 229, 255], [0, 255, 90], [255, 0, 200], [255, 59, 48], [43, 107, 255], [10, 10, 10]];
        const c = pal[bars % pal.length];
        const k = isBar ? 1 : 0.25 + wave * 0.35;
        buf[i] = Math.min(255, c[0] * k);
        buf[i + 1] = Math.min(255, c[1] * k);
        buf[i + 2] = Math.min(255, c[2] * k);
      }
    }
    // moving block so you can see the latency
    const bx = Math.floor(((t * 0.18) % 1) * (width - 80));
    for (let y = height - 90; y < height - 10; y++) {
      for (let x = bx; x < bx + 80; x++) {
        const i = (y * width + x) * 3;
        buf[i] = 255;
        buf[i + 1] = 107;
        buf[i + 2] = 0;
      }
    }
    publish(buf, width, height);
  }, 1000 / args.fps);
}

/* ------------------------------------------------------------------ *
 * NDI receiver
 * ------------------------------------------------------------------ */
async function startNdi() {
  let grandiose;
  try {
    grandiose = require('grandiose');
  } catch (err) {
    console.error(`
[grandiose] missing — NDI support needs the optional native dependency:

  npm i grandiose jpeg-js

It also requires the NDI runtime (NDI SDK / "NDI Tools") to be installed on this
machine. If you only want to check that the layer works, run:

  node tools/ndi-bridge.js --test
`);
    process.exit(1);
  }

  const Finder = grandiose.Finder || (grandiose.default && grandiose.default.Finder);
  const Receiver = grandiose.Receiver || (grandiose.default && grandiose.default.Receiver);
  const finder = new Finder();

  if (args.list) {
    console.log('Searching for NDI sources…\n');
    finder.on('source', (source) => console.log(` - ${source.name}  (${source.urlAddress || ''})`));
    finder.find();
    setTimeout(() => process.exit(0), 6000);
    return;
  }

  if (!args.source) {
    console.error('No --source given. Run with --list to see the available NDI sources.');
    process.exit(1);
  }

  console.log(`[bridge] searching for NDI source "${args.source}"…`);
  finder.on('source', async (source) => {
    if (String(source.name).indexOf(args.source) === -1) return;
    console.log(`[bridge] connecting to ${source.name}`);
    try {
      const receiver = new Receiver({ source, colorFormat: 'RGBA' });
      await receiver.connect();
      let last = 0;
      receiver.on('video', (video) => {
        const now = Date.now();
        if (now - last < 1000 / args.fps) return;
        last = now;
        const { data, xres, yres } = video;
        const rgba = Buffer.isBuffer(data) ? data : Buffer.from(data.buffer || data);
        // grandiose hands us RGBA already when colorFormat is RGBA
        const rgb = Buffer.allocUnsafe(xres * yres * 3);
        for (let i = 0, j = 0; i < rgba.length; i += 4, j += 3) {
          rgb[j] = rgba[i];
          rgb[j + 1] = rgba[i + 1];
          rgb[j + 2] = rgba[i + 2];
        }
        publish(rgb, xres, yres);
      });
      receiver.on('error', (err) => console.error('[ndi] receiver error', err.message));
    } catch (err) {
      console.error('[ndi] connect failed', err.message);
    }
  });
  finder.find();
}

server.listen(args.port, '0.0.0.0', () => {
  console.log(`[bridge] http://0.0.0.0:${args.port}/stream.mjpg`);
  if (args.test) startTestPattern();
  else startNdi();
});

setInterval(() => {
  if (!args.test) return;
  const fps = (frames / Math.max(1, (Date.now() - startedAt) / 1000)).toFixed(1);
  if (clients.size) console.log(`[bridge] ${clients.size} client(s) · ${fps} fps`);
}, 15000);
