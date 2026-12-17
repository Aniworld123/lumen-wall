/*
 * LumenWall - scene compositor
 * Canvas based layer renderer shared by the control preview and the output windows.
 * Includes layer effects (in / loop), scene transitions and live camera sources.
 * MIT License.
 */
(function () {
  'use strict';
  const LW = (window.LW = window.LW || {});

  const imageCache = new Map();   // src -> HTMLImageElement (also used for MJPEG streams)
  const videoCache = new Map();   // src -> HTMLVideoElement
  const cameraCache = new Map();  // deviceId -> { video, stream, error }
  const matrixCache = new Map();

  /* ------------------------------------------------------- camera manager *
   * Hardware is opened late and released early: a camera (or a screen capture)
   * is only started by a compositor that is allowed to capture, and anything
   * nobody has drawn for a couple of seconds is switched off again. Without
   * this the webcam light stayed on for as long as the app was open.
   */
  const cameraUse = new Map();    // cache key -> last time a frame needed it
  const cameraRetry = new Map();  // cache key -> do not retry a broken device before this
  const CAMERA_IDLE_MS = 2600;
  const CAMERA_RETRY_MS = 5000;

  function stopCameraEntry(entry) {
    if (!entry) return;
    try {
      if (entry.stream && entry.stream.getTracks) entry.stream.getTracks().forEach((t) => t.stop());
    } catch (e) {
      /* the device may already be gone */
    }
    if (entry.video) {
      try {
        entry.video.pause();
        entry.video.srcObject = null;
      } catch (e) {
        /* ignore */
      }
    }
    entry.stream = null;
    entry.video = null;
    entry.stopped = true;
  }

  const cameras = {
    /** A frame needed this device right now. */
    interest(key) {
      cameraUse.set(key || 'default', performance.now());
    },
    /** Close one device (it is reopened on the next frame that needs it). */
    release(key) {
      const k = key || 'default';
      stopCameraEntry(cameraCache.get(k));
      cameraCache.delete(k);
      cameraUse.delete(k);
    },
    /** Close everything - used when the window goes away. */
    releaseAll() {
      cameraCache.forEach((entry) => stopCameraEntry(entry));
      cameraCache.clear();
      cameraUse.clear();
      cameraRetry.clear();
    },
    /** Close devices nobody drew for a while. Returns how many were closed. */
    sweep(now) {
      const t = now == null ? performance.now() : now;
      let closed = 0;
      Array.from(cameraCache.keys()).forEach((key) => {
        const entry = cameraCache.get(key);
        if (!entry || !entry.stream) return;
        const used = cameraUse.get(key) || 0;
        if (t - used > CAMERA_IDLE_MS) {
          stopCameraEntry(entry);
          cameraCache.delete(key);
          closed += 1;
        }
      });
      return closed;
    },
    /** What is open right now (used by the control surface + the tests). */
    status() {
      return Array.from(cameraCache.entries()).map(([key, entry]) => ({
        key,
        live: !!(entry && entry.stream),
        error: (entry && entry.error) || null
      }));
    }
  };
  LW.cameras = cameras;
  if (typeof setInterval === 'function') setInterval(() => cameras.sweep(), 1000);

  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, p) => a + (b - a) * p;
  const easeOut = (p) => 1 - Math.pow(1 - p, 3);
  const easeInOut = (p) => (p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2);

  function hexToRgb(hex) {
    const h = String(hex || '#000').replace('#', '');
    const s = h.length === 3 ? h.split('').map((c) => c + c).join('') : h;
    return {
      r: parseInt(s.slice(0, 2), 16) || 0,
      g: parseInt(s.slice(2, 4), 16) || 0,
      b: parseInt(s.slice(4, 6), 16) || 0
    };
  }

  function withAlpha(hex, alpha) {
    const { r, g, b } = hexToRgb(hex);
    return `rgba(${r},${g},${b},${clamp(alpha, 0, 1)})`;
  }

  function layerBox(layer, W, H) {
    return {
      x: (layer.x == null ? 0 : layer.x) * W,
      y: (layer.y == null ? 0 : layer.y) * H,
      w: (layer.w == null ? 1 : layer.w) * W,
      h: (layer.h == null ? 1 : layer.h) * H
    };
  }

  function drawFitted(ctx, source, box, fit) {
    const sw = source.videoWidth || source.naturalWidth || source.width;
    const sh = source.videoHeight || source.naturalHeight || source.height;
    if (!sw || !sh) return;
    let w = box.w;
    let h = box.h;
    let dx = box.x;
    let dy = box.y;
    if (fit === 'contain' || fit === 'cover') {
      const scale = fit === 'contain'
        ? Math.min(box.w / sw, box.h / sh)
        : Math.max(box.w / sw, box.h / sh);
      w = sw * scale;
      h = sh * scale;
      dx = box.x + (box.w - w) / 2;
      dy = box.y + (box.h - h) / 2;
      ctx.save();
      ctx.beginPath();
      ctx.rect(box.x, box.y, box.w, box.h);
      ctx.clip();
    }
    ctx.drawImage(source, dx, dy, w, h);
    if (fit === 'contain' || fit === 'cover') ctx.restore();
  }

  /* ------------------------------------------------------------------ *
   * GPU colour / luma keyer
   * A tiny WebGL program that turns one flat colour into transparency, so
   * green-screen cameras and video files can be composited on the wall.
   * ------------------------------------------------------------------ */
  const keyers = {
    gl: null,
    program: null,
    texture: null,
    buffers: null,
    uniforms: null,
    failed: false
  };

  function initKeyer(width, height) {
    if (keyers.failed) return null;
    if (!keyers.gl) {
      const canvas = document.createElement('canvas');
      const gl = canvas.getContext('webgl', { premultipliedAlpha: true, alpha: true, antialias: false });
      if (!gl) {
        keyers.failed = true;
        return null;
      }
      const vs = `
        attribute vec2 aPos;
        varying vec2 vUv;
        void main() {
          vUv = vec2((aPos.x + 1.0) * 0.5, 1.0 - (aPos.y + 1.0) * 0.5);
          gl_Position = vec4(aPos, 0.0, 1.0);
        }`;
      const fs = `
        precision mediump float;
        varying vec2 vUv;
        uniform sampler2D uTex;
        uniform vec3 uKey;
        uniform float uTol;
        uniform float uSoft;
        uniform float uLuma;
        void main() {
          vec4 c = texture2D(uTex, vUv);
          float alpha;
          if (uLuma > 0.5) {
            float l = dot(c.rgb, vec3(0.299, 0.587, 0.114));
            alpha = smoothstep(uTol, uTol + uSoft, l);
          } else {
            float d = distance(c.rgb, uKey);
            alpha = smoothstep(uTol, uTol + uSoft, d);
            // pull a bit of the key colour out of the edges (spill suppression)
            float spill = (1.0 - alpha) * 0.0;
            c.rgb = mix(c.rgb, vec3(dot(c.rgb, vec3(0.299, 0.587, 0.114))), spill);
          }
          gl_FragColor = vec4(c.rgb * alpha * c.a, alpha * c.a);
        }`;
      const compile = (type, src) => {
        const sh = gl.createShader(type);
        gl.shaderSource(sh, src);
        gl.compileShader(sh);
        if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
          keyers.failed = true;
          return null;
        }
        return sh;
      };
      const v = compile(gl.VERTEX_SHADER, vs);
      const f = compile(gl.FRAGMENT_SHADER, fs);
      if (!v || !f) {
        keyers.failed = true;
        return null;
      }
      const program = gl.createProgram();
      gl.attachShader(program, v);
      gl.attachShader(program, f);
      gl.linkProgram(program);
      if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
        keyers.failed = true;
        return null;
      }
      gl.useProgram(program);

      const buffer = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
      const aPos = gl.getAttribLocation(program, 'aPos');
      gl.enableVertexAttribArray(aPos);
      gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);

      const texture = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);

      keyers.gl = gl;
      keyers.canvas = canvas;
      keyers.program = program;
      keyers.texture = texture;
      keyers.uniforms = {
        key: gl.getUniformLocation(program, 'uKey'),
        tol: gl.getUniformLocation(program, 'uTol'),
        soft: gl.getUniformLocation(program, 'uSoft'),
        luma: gl.getUniformLocation(program, 'uLuma'),
        tex: gl.getUniformLocation(program, 'uTex')
      };
    }
    if (keyers.canvas.width !== width || keyers.canvas.height !== height) {
      keyers.canvas.width = width;
      keyers.canvas.height = height;
    }
    return keyers;
  }

  function keyedDraw(ctx, source, box, fit, layer) {
    const w = Math.max(2, Math.round(box.w));
    const h = Math.max(2, Math.round(box.h));
    const scratchKey = 'scratch_' + w + 'x' + h;
    let scratch = imageCache.get(scratchKey);
    if (!scratch) {
      const c = document.createElement('canvas');
      c.width = w;
      c.height = h;
      scratch = { canvas: c, ctx: c.getContext('2d') };
      imageCache.set(scratchKey, scratch);
    }
    const sctx = scratch.ctx;
    // keep the letterbox transparent so it does not get keyed as black
    sctx.clearRect(0, 0, w, h);
    drawFitted(sctx, source, { x: 0, y: 0, w, h }, fit);

    const k = initKeyer(w, h);
    if (!k) {
      ctx.drawImage(scratch.canvas, box.x, box.y, box.w, box.h);
      return;
    }
    const gl = k.gl;
    const rgb = hexToRgb(layer.keyColor || '#00ff00');
    gl.viewport(0, 0, w, h);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.useProgram(k.program);
    gl.bindTexture(gl.TEXTURE_2D, k.texture);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, scratch.canvas);
    gl.uniform3f(k.uniforms.key, rgb.r / 255, rgb.g / 255, rgb.b / 255);
    gl.uniform1f(k.uniforms.tol, layer.keyTolerance == null ? 0.32 : Number(layer.keyTolerance));
    gl.uniform1f(k.uniforms.soft, layer.keySoftness == null ? 0.14 : Math.max(0.001, Number(layer.keySoftness)));
    gl.uniform1f(k.uniforms.luma, layer.keyMode === 'luma' ? 1 : 0);
    gl.uniform1i(k.uniforms.tex, 0);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    ctx.drawImage(k.canvas, box.x, box.y, box.w, box.h);
  }

  function drawPlaceholder(ctx, box, label) {
    ctx.save();
    ctx.fillStyle = '#120b05';
    ctx.fillRect(box.x, box.y, box.w, box.h);
    ctx.strokeStyle = 'rgba(255,107,0,0.45)';
    ctx.lineWidth = Math.max(1, box.h / 260);
    ctx.setLineDash([box.h / 40, box.h / 60]);
    ctx.strokeRect(box.x + 2, box.y + 2, box.w - 4, box.h - 4);
    ctx.setLineDash([]);
    const size = Math.min(box.w, box.h) * 0.09;
    ctx.fillStyle = 'rgba(255,178,122,0.85)';
    ctx.font = `700 ${Math.max(9, size)}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, box.x + box.w / 2, box.y + box.h / 2);
    ctx.restore();
  }

  /* ------------------------------------------------------------------ *
   * Individual layer painters
   * ------------------------------------------------------------------ */
  const painters = {
    solid(ctx, l, box) {
      ctx.fillStyle = l.color || '#ff6b00';
      ctx.fillRect(box.x, box.y, box.w, box.h);
    },

    gradient(ctx, l, box, now) {
      const shift = l.animate ? ((now / 1000) * (l.speed == null ? 20 : l.speed)) % 360 : 0;
      const a = (l.angle == null ? 45 : l.angle) + shift;
      const rad = (a * Math.PI) / 180;
      const cx = box.x + box.w / 2;
      const cy = box.y + box.h / 2;
      const len = (Math.abs(Math.cos(rad)) * box.w + Math.abs(Math.sin(rad)) * box.h) / 2;
      const g = ctx.createLinearGradient(
        cx - Math.cos(rad) * len, cy - Math.sin(rad) * len,
        cx + Math.cos(rad) * len, cy + Math.sin(rad) * len
      );
      g.addColorStop(0, l.from || '#ff6b00');
      g.addColorStop(1, l.to || '#ffffff');
      ctx.fillStyle = g;
      ctx.fillRect(box.x, box.y, box.w, box.h);
    },

    text(ctx, l, box, now, W, H) {
      // font size is expressed as a fraction of the canvas height so a text
      // layer looks the same no matter how tall its own box is
      const size = (l.fontSize == null ? 0.14 : l.fontSize) * (H || box.h);
      const weight = l.fontWeight || 700;
      const family = l.fontFamily || 'Inter, "Segoe UI", system-ui, -apple-system, sans-serif';
      ctx.font = `${weight} ${size}px ${family}`;
      ctx.textBaseline = 'middle';
      ctx.textAlign = 'left';
      let textValue = l.text == null ? '' : String(l.text);
      if (l.dataUrl && l.dataValue != null && l.dataValue !== '') {
        const value = String(l.dataValue);
        textValue = textValue.indexOf('{value}') >= 0
          ? textValue.split('{value}').join(value)
          : value;
      }
      const lines = textValue.split('\n');
      const lineHeight = size * (l.lineHeight || 1.15);

      if (l.background && l.background !== 'transparent') {
        ctx.fillStyle = l.background;
        ctx.fillRect(box.x, box.y, box.w, box.h);
      }

      ctx.save();
      if (l.clip !== false) {
        ctx.beginPath();
        ctx.rect(box.x, box.y, box.w, box.h);
        ctx.clip();
      }
      ctx.fillStyle = l.color || '#ffffff';
      ctx.shadowColor = l.glow ? (l.glowColor || l.color || '#ff6b00') : 'transparent';
      ctx.shadowBlur = l.glow ? size * 0.35 : 0;
      if (l.strokeWidth) {
        ctx.lineWidth = size * l.strokeWidth;
        ctx.strokeStyle = l.strokeColor || '#000000';
        ctx.lineJoin = 'round';
      }

      const align = l.align || 'center';
      const totalH = lines.length * lineHeight;
      let baseY = box.y + box.h / 2 - totalH / 2 + lineHeight / 2;
      if (l.valign === 'top') baseY = box.y + lineHeight / 2;
      if (l.valign === 'bottom') baseY = box.y + box.h - totalH + lineHeight / 2;

      const scrolling = l.scroll && l.scroll !== 'none';
      const speed = l.speed == null ? 160 : l.speed;

      lines.forEach((line, i) => {
        const drawY = baseY + i * lineHeight;
        const metrics = ctx.measureText(line);
        if (scrolling === 'left' || scrolling === 'right') {
          const gap = size * (l.gap == null ? 1.5 : l.gap);
          const span = metrics.width + gap;
          const t = (now / 1000) * speed;
          if (scrolling === 'left') {
            const off = t % span;
            for (let k = -1; k <= Math.ceil(box.w / span) + 1; k++) {
              const x = box.x + k * span - off;
              if (x > box.x + box.w) break;
              drawString(line, x, drawY);
            }
          } else {
            const off = t % span;
            for (let k = Math.ceil(box.w / span) + 1; k >= -1; k--) {
              const x = box.x + box.w - k * span + off - metrics.width;
              if (x + metrics.width < box.x) break;
              drawString(line, x, drawY);
            }
          }
        } else if (scrolling === 'up' || scrolling === 'down') {
          const span = lineHeight * (l.gap == null ? 2 : l.gap);
          const t = (now / 1000) * speed;
          const dir = scrolling === 'up' ? -1 : 1;
          const off = (t % span) * dir;
          const y = drawY + off;
          const x = alignX(line, align, box, metrics.width);
          drawString(line, x, y);
          drawString(line, x, y + span * dir);
          drawString(line, x, y - span * dir);
        } else {
          drawString(line, alignX(line, align, box, metrics.width), drawY);
        }
      });
      ctx.restore();

      function drawString(str, x, y) {
        if (l.strokeWidth) ctx.strokeText(str, x, y);
        ctx.fillText(str, x, y);
      }
    },

    clock(ctx, l, box, now, W, H) {
      const d = new Date(now);
      const opts = { hour: '2-digit', minute: '2-digit', hour12: !!l.hour12 };
      if (l.showSeconds !== false) opts.second = '2-digit';
      let time;
      try {
        time = d.toLocaleTimeString(l.locale || 'en-GB', Object.assign({ timeZone: l.timeZone || undefined }, opts));
      } catch (e) {
        time = d.toLocaleTimeString('en-GB', opts);
      }
      let sub = '';
      if (l.showDate) {
        try {
          sub = d.toLocaleDateString(l.locale || 'en-GB', {
            timeZone: l.timeZone || undefined,
            weekday: l.showWeekday ? 'long' : undefined,
            day: '2-digit',
            month: l.dateStyle === 'iso' ? '2-digit' : 'short',
            year: 'numeric'
          });
        } catch (e) {
          sub = d.toLocaleDateString();
        }
      }
      painters.text(ctx, Object.assign({}, l, {
        text: sub ? `${time}\n${sub}` : time,
        valign: 'center'
      }), box, now, W, H);
    },

    countdown(ctx, l, box, now, W, H) {
      let remain = 0;
      if (l.mode === 'duration') {
        if (l._startedAt == null) l._startedAt = now;
        remain = Math.max(0, (l.durationSec || 0) * 1000 - (now - l._startedAt));
      } else {
        const target = new Date(l.target || Date.now()).getTime();
        remain = Math.max(0, target - now);
      }
      const total = Math.floor(remain / 1000);
      const days = Math.floor(total / 86400);
      const hh = Math.floor((total % 86400) / 3600);
      const mm = Math.floor((total % 3600) / 60);
      const ss = total % 60;
      const p = (n) => String(n).padStart(2, '0');
      let text;
      if (remain === 0 && l.endText) text = l.endText;
      else if (days > 0) text = `${days}d ${p(hh)}:${p(mm)}:${p(ss)}`;
      else if (l.showHours === false) text = `${p(mm)}:${p(ss)}`;
      else text = `${p(hh)}:${p(mm)}:${p(ss)}`;
      painters.text(ctx, Object.assign({}, l, { text }), box, now, W, H);
    },

    image(ctx, l, box) {
      if (!l.src) return;
      let img = imageCache.get(l.src);
      if (!img) {
        img = new Image();
        img.crossOrigin = 'anonymous';
        img.onload = () => imageCache.set(l.src, img);
        img.onerror = () => imageCache.delete(l.src);
        img.src = l.src;
        return;
      }
      if (!img.complete || !img.naturalWidth) return;
      if (l.keyMode && l.keyMode !== 'none') keyedDraw(ctx, img, box, l.fit || 'contain', l);
      else drawFitted(ctx, img, box, l.fit || 'contain');
    },

    video(ctx, l, box, now) {
      const item = LW.advancePlaylist(l, now || performance.now());
      const src = (item && item.src) ? item.src : l.src;
      if (!src) return;
      let v = videoCache.get(src);
      if (!v) {
        v = document.createElement('video');
        v.src = src;
        v.loop = l.loop !== false;
        v.muted = l.muted !== false;
        v.playsInline = true;
        v.autoplay = true;
        v.play().catch(() => {});
        videoCache.set(src, v);
        return;
      }
      // the mixer owns the audio of every video layer
      const vol = l.volume == null ? 1 : Math.max(0, Math.min(1, Number(l.volume)));
      if (v.volume !== vol) v.volume = vol;
      const wantMuted = l.muted !== false;
      if (v.muted !== wantMuted) v.muted = wantMuted;
      if (v.paused) v.play().catch(() => {});
      if (v.readyState < 2) return;
      if (l.keyMode && l.keyMode !== 'none') keyedDraw(ctx, v, box, l.fit || 'cover', l);
      else drawFitted(ctx, v, box, l.fit || 'cover');
    },

    /*
     * Live source layer.
     *   source = 'device' -> USB capture card / webcam through getUserMedia
     *   source = 'url'    -> any MJPEG stream (e.g. the bundled NDI bridge,
     *                        IP cameras, ffmpeg restreams)
     */
    camera(ctx, l, box, now, W, H, comp) {
      const fit = l.fit || 'cover';
      const mirror = !!l.mirror;
      // thumbnails and multiview cells pass capture:false so opening the app
      // never switches the webcam on; the control surface only allows capture
      // while an LED screen is actually on
      const capture = !comp || !comp.options || comp.options.capture !== false;
      const paint = (source) => {
        if (!source) return;
        ctx.save();
        if (mirror) {
          ctx.translate(box.x * 2 + box.w, 0);
          ctx.scale(-1, 1);
        }
        if (l.keyMode && l.keyMode !== 'none') keyedDraw(ctx, source, box, fit, l);
        else drawFitted(ctx, source, box, fit);
        ctx.restore();
      };

      if (l.source === 'url') {
        if (!l.url) {
          drawPlaceholder(ctx, box, 'NETWORK SOURCE');
          return;
        }
        let img = imageCache.get(l.url);
        if (!img) {
          img = new Image();
          img.onload = () => imageCache.set(l.url, img);
          img.onerror = () => imageCache.delete(l.url);
          img.src = l.url;
          imageCache.set(l.url, img);
          drawPlaceholder(ctx, box, 'CONNECTING…');
          return;
        }
        if (!img.complete || !img.naturalWidth) {
          drawPlaceholder(ctx, box, 'CONNECTING…');
          return;
        }
        paint(img);
        return;
      }

      // desktop / window capture: a whole laptop screen on the LED
      if (l.source === 'screen') {
        const skey = `screen:${l.screenId || 'primary'}`;
        if (!capture) {
          const held = cameraCache.get(skey);
          if (held && held.video && held.video.readyState >= 2) paint(held.video);
          else drawPlaceholder(ctx, box, 'SCREEN CAPTURE OFF');
          return;
        }
        cameras.interest(skey);
        let sentry = cameraCache.get(skey);
        if (!sentry) {
          sentry = { video: null, stream: null, error: null };
          cameraCache.set(skey, sentry);
          const start = (stream) => {
            const v = document.createElement('video');
            v.srcObject = stream;
            v.muted = true;
            v.playsInline = true;
            v.autoplay = true;
            v.play().catch(() => {});
            sentry.stream = stream;
            sentry.video = v;
          };
          const constraints = l.screenId
            ? { audio: false, video: { mandatory: { chromeMediaSource: 'desktop', chromeMediaSourceId: l.screenId } } }
            : null;
          if (constraints && navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
            navigator.mediaDevices.getUserMedia(constraints).then(start).catch((err) => { sentry.error = err; });
          } else if (navigator.mediaDevices && navigator.mediaDevices.getDisplayMedia) {
            navigator.mediaDevices.getDisplayMedia({ video: true, audio: false }).then(start).catch((err) => { sentry.error = err; });
          } else {
            sentry.error = new Error('unsupported');
          }
        }
        if (!sentry.video || sentry.video.readyState < 2) {
          drawPlaceholder(ctx, box, sentry.error ? 'SCREEN UNAVAILABLE' : 'SCREEN CAPTURE…');
          return;
        }
        paint(sentry.video);
        return;
      }

      const key = l.deviceId || 'default';
      if (!capture) {
        drawPlaceholder(ctx, box, 'CAMERA OFF');
        return;
      }
      cameras.interest(key);
      let entry = cameraCache.get(key);
      if (!entry && performance.now() < (cameraRetry.get(key) || 0)) {
        drawPlaceholder(ctx, box, 'CAMERA');
        return;
      }
      if (!entry) {
        entry = { video: null, stream: null, error: null };
        cameraCache.set(key, entry);
        if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
          const constraints = {
            audio: false,
            video: l.deviceId
              ? { deviceId: { exact: l.deviceId }, width: { ideal: 1920 }, height: { ideal: 1080 } }
              : { width: { ideal: 1920 }, height: { ideal: 1080 } }
          };
          navigator.mediaDevices.getUserMedia(constraints)
            .then((stream) => {
              const v = document.createElement('video');
              v.srcObject = stream;
              v.muted = true;
              v.playsInline = true;
              v.autoplay = true;
              v.play().catch(() => {});
              entry.stream = stream;
              entry.video = v;
            })
            .catch((err) => {
              entry.error = err && err.name ? err.name : 'error';
              // drop the dead entry and back off for a few seconds instead of
              // hammering the device on every single frame
              cameraCache.delete(key);
              cameraRetry.set(key, performance.now() + CAMERA_RETRY_MS);
            });
        } else {
          entry.error = 'unsupported';
        }
      }
      if (entry.error) {
        drawPlaceholder(ctx, box, `CAMERA ${entry.error}`.toUpperCase());
        return;
      }
      if (!entry.video || entry.video.readyState < 2) {
        drawPlaceholder(ctx, box, 'CAMERA');
        return;
      }
      paint(entry.video);
    },

    /** The live frame is an <iframe> painted above the canvas by LW.WebOverlay;
     *  here we only draw a labelled box so nothing looks empty underneath. */
    web(ctx, l, box) {
      ctx.save();
      ctx.fillStyle = '#0d0a07';
      ctx.fillRect(box.x, box.y, box.w, box.h);
      const label = (LW.scenes && LW.scenes.webLabel) ? LW.scenes.webLabel(l.url) : 'WEB';
      const pad = Math.min(box.w, box.h) * 0.08;
      ctx.strokeStyle = 'rgba(255,107,0,0.55)';
      ctx.lineWidth = Math.max(1, box.h / 300);
      ctx.setLineDash([box.h / 45, box.h / 70]);
      ctx.strokeRect(box.x + pad * 0.3, box.y + pad * 0.3, box.w - pad * 0.6, box.h - pad * 0.6);
      ctx.setLineDash([]);
      // simple globe
      const r = Math.min(box.w, box.h) * 0.13;
      const cx = box.x + box.w / 2;
      const cy = box.y + box.h / 2 - r * 0.5;
      ctx.strokeStyle = 'rgba(255,138,30,0.9)';
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.moveTo(cx - r, cy);
      ctx.lineTo(cx + r, cy);
      ctx.moveTo(cx, cy - r);
      ctx.lineTo(cx, cy + r);
      ctx.stroke();
      ctx.fillStyle = 'rgba(255,178,122,0.92)';
      const size = Math.max(9, Math.min(box.w, box.h) * 0.07);
      ctx.font = `700 ${size}px system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.fillText(label, cx, cy + r * 1.5);
      ctx.restore();
    },

    pattern(ctx, l, box) {
      const kind = l.kind || 'bars';
      const x = box.x;
      const y = box.y;
      const w = box.w;
      const h = box.h;
      if (kind === 'bars') {
        const colors = ['#ffffff', '#ffe600', '#00e5ff', '#00ff5a', '#ff00c8', '#ff3b30', '#2b6bff', '#000000'];
        const bw = w / colors.length;
        colors.forEach((c, i) => {
          ctx.fillStyle = c;
          ctx.fillRect(x + i * bw, y, bw + 0.5, h);
        });
      } else if (kind === 'checker') {
        const n = l.count || 16;
        const cw = w / n;
        const ch = h / n;
        for (let i = 0; i < n; i++) {
          for (let j = 0; j < n; j++) {
            ctx.fillStyle = (i + j) % 2 ? '#ffffff' : '#111111';
            ctx.fillRect(x + i * cw, y + j * ch, cw + 0.5, ch + 0.5);
          }
        }
      } else if (kind === 'grid') {
        ctx.fillStyle = '#000000';
        ctx.fillRect(x, y, w, h);
        const n = l.count || 16;
        ctx.strokeStyle = l.color || '#ff6b00';
        ctx.lineWidth = Math.max(1, h / 400);
        for (let i = 0; i <= n; i++) {
          ctx.beginPath();
          ctx.moveTo(x + (i * w) / n, y);
          ctx.lineTo(x + (i * w) / n, y + h);
          ctx.stroke();
          ctx.beginPath();
          ctx.moveTo(x, y + (i * h) / n);
          ctx.lineTo(x + w, y + (i * h) / n);
          ctx.stroke();
        }
      } else if (kind === 'gradient') {
        painters.gradient(ctx, l, box, 0);
        return;
      } else {
        ctx.fillStyle = l.color || '#ff6b00';
        ctx.fillRect(x, y, w, h);
      }
      if (l.label) {
        const size = Math.min(w, h) * 0.12;
        ctx.font = `700 ${size}px system-ui, sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = 'rgba(0,0,0,0.65)';
        ctx.fillRect(x + w / 2 - size * 4, y + h / 2 - size * 0.8, size * 8, size * 1.6);
        ctx.fillStyle = '#ffffff';
        ctx.fillText(String(l.label), x + w / 2, y + h / 2);
      }
    },

    matrix(ctx, l, box, now) {
      const cols = clamp(Math.round(l.cols || 64), 4, 512);
      const rows = clamp(Math.round(l.rows || 32), 4, 256);
      const key = 'm' + l.id + '_' + cols + 'x' + rows;
      let mc = matrixCache.get(key);
      if (!mc) {
        const c = document.createElement('canvas');
        c.width = cols;
        c.height = rows;
        mc = { canvas: c, ctx: c.getContext('2d', { willReadFrequently: true }) };
        matrixCache.set(key, mc);
      }
      const g = mc.ctx;
      g.clearRect(0, 0, cols, rows);
      g.fillStyle = '#000000';
      g.fillRect(0, 0, cols, rows);
      g.fillStyle = '#ffffff';
      g.textBaseline = 'middle';
      const size = rows * (l.textScale || 0.72);
      g.font = `700 ${size}px "Courier New", monospace`;
      const text = String(l.text == null ? 'LUMENWALL' : l.text);
      const width = g.measureText(text).width;
      const scroll = l.scroll === false ? 0 : ((now / 1000) * (l.speed || 40)) % (width + rows);
      g.fillText(text, l.scroll === false ? (cols - width) / 2 : cols - scroll, rows / 2);

      const data = g.getImageData(0, 0, cols, rows).data;
      const cellW = box.w / cols;
      const cellH = box.h / rows;
      const radius = Math.max(0.6, Math.min(cellW, cellH) * 0.38 * (l.dotScale || 1));
      const on = l.color || '#ff6b00';
      const off = l.offColor || '#141414';
      const threshold = l.threshold == null ? 0.25 : l.threshold;
      for (let j = 0; j < rows; j++) {
        for (let i = 0; i < cols; i++) {
          const idx = (j * cols + i) * 4;
          const lum = (data[idx] * 0.299 + data[idx + 1] * 0.587 + data[idx + 2] * 0.114) / 255;
          const cx = box.x + i * cellW + cellW / 2;
          const cy = box.y + j * cellH + cellH / 2;
          ctx.beginPath();
          ctx.arc(cx, cy, radius, 0, Math.PI * 2);
          if (lum > threshold) {
            ctx.fillStyle = withAlpha(on, clamp((lum - threshold) / (1 - threshold) + 0.45, 0, 1));
          } else {
            ctx.fillStyle = off;
          }
          ctx.fill();
        }
      }
    }
  };

  function alignX(line, align, box, w) {
    if (align === 'left') return box.x;
    if (align === 'right') return box.x + box.w - w;
    return box.x + (box.w - w) / 2;
  }

  /* ------------------------------------------------------------------ *
   * Layer effects
   * ------------------------------------------------------------------ */
  function computeEffect(layer, age) {
    const out = { alpha: 1, tx: 0, ty: 0, scale: 1, wipe: null, text: null };
    const amount = layer.effectAmount == null ? 0.6 : Number(layer.effectAmount);
    const speed = layer.effectSpeed == null ? 1 : Number(layer.effectSpeed);

    const inDur = layer.effectInDur == null ? 0.7 : Number(layer.effectInDur);
    const inKind = layer.effectIn || 'none';
    if (inKind !== 'none' && inDur > 0 && age < inDur * 4) {
      const raw = clamp(age / inDur, 0, 1);
      const p = easeOut(raw);
      switch (inKind) {
        case 'fade': out.alpha *= p; break;
        case 'slideUp': out.ty += (1 - p) * 0.35; break;
        case 'slideDown': out.ty -= (1 - p) * 0.35; break;
        case 'slideLeft': out.tx += (1 - p) * 0.35; break;
        case 'slideRight': out.tx -= (1 - p) * 0.35; break;
        case 'zoom': out.scale *= lerp(0.8, 1, p); out.alpha *= p; break;
        case 'wipe': out.wipe = p; break;
        case 'rise': out.alpha *= p; out.ty += (1 - p) * 0.2; out.scale *= lerp(0.92, 1, p); break;
        default: break;
      }
    }

    const loop = layer.effectLoop || 'none';
    if (loop !== 'none') {
      const ph = age * speed * 2 * Math.PI;
      switch (loop) {
        case 'pulse': out.alpha *= 1 - amount * (0.5 - 0.5 * Math.cos(ph)); break;
        case 'blink': out.alpha *= Math.sin(ph) > 0 ? 1 : 1 - amount; break;
        case 'float': out.ty += Math.sin(ph) * amount * 0.05; break;
        case 'kenburns': out.scale *= 1 + amount * 0.18 * (0.5 + 0.5 * Math.sin(ph * 0.35)); break;
        case 'sway': out.tx += Math.sin(ph * 0.5) * amount * 0.03; break;
        case 'typewriter': out.typewriter = age * (2 + amount * 24); break;
        default: break;
      }
    }
    return out;
  }

  /* ------------------------------------------------------------------ *
   * Compositor
   * ------------------------------------------------------------------ */
  class Compositor {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d', { alpha: false });
      this.scene = null;
      // capture:false compositors (thumbnails, multiview) never touch hardware
      this.options = { blackout: false, freeze: false, brightness: 1, capture: true };
      this.width = canvas.width;
      this.height = canvas.height;
      this._raf = null;
      this._frozenAt = null;
      this._layerClock = new Map();
      this._prevCanvas = null;
      this._transition = null;
      this.overlays = []; // global overlay channels drawn above the program scene
      this.stingerScene = null; // scene used as a stinger transition
      this.layoutSlots = null;  // per-screen layout override for picture layers
      this._lastTs = 0;
      this.fps = 0;
      this._frames = 0;
      this._fpsAt = performance.now();
      this.onFrame = null;
    }

    resize(w, h) {
      this.width = Math.max(2, Math.round(w));
      this.height = Math.max(2, Math.round(h));
      if (this.canvas.width !== this.width) this.canvas.width = this.width;
      if (this.canvas.height !== this.height) this.canvas.height = this.height;
      this._transition = null;
    }

    /**
     * Switch scene, optionally with a transition.
     * @param {object} scene
     * @param {{transition?:{type:string,duration:number}}} [options]
     */
    setScene(scene, options) {
      const transition = options && options.transition;
      const changing = this.scene && scene && this.scene.id !== scene.id;
      if (changing && transition && transition.type && transition.type !== 'cut' && transition.duration > 0) {
        this._snapshot();
        this._transition = {
          type: transition.type,
          duration: Math.max(0.05, Number(transition.duration)),
          startedAt: performance.now()
        };
      } else if (changing) {
        this._transition = null;
      }
      this.scene = scene || null;
      this._layerClock.clear();
      this._frozenAt = null;
    }

    setOptions(options) {
      this.options = Object.assign({}, this.options, options);
    }

    /**
     * Global overlay channels: whole scenes that are composited on top of the
     * program scene, each with its own fade in / fade out.
     * @param {Array<{scene:object, active:boolean, duration?:number}>} list
     */
    setOverlays(list) {
      const previous = new Map(this.overlays.map((o) => [o.scene.id, o.alpha]));
      this.overlays = (list || [])
        .filter((o) => o && o.scene)
        .map((o) => ({
          scene: o.scene,
          alpha: previous.has(o.scene.id) ? previous.get(o.scene.id) : 0,
          target: o.active === false ? 0 : 1,
          duration: Math.max(0.05, Number(o.duration) || 0.35)
        }));
    }

    /**
     * Per-screen layout: [{slots}] applied to picture layers of this output only,
     * so two LED screens can compose the same scene differently.
     */
    setLayoutSlots(slots) {
      this.layoutSlots = (slots && slots.length) ? slots : null;
    }

    /** Scene played over the cut when the transition type is 'stinger'. */
    setStinger(scene) {
      this.stingerScene = scene || null;
    }

    /** How many overlay channels are actually visible right now. */
    get activeOverlayCount() {
      return this.overlays.filter((o) => o.alpha > 0.01).length;
    }

    start() {
      if (this._raf) return;
      const loop = (ts) => {
        this._raf = requestAnimationFrame(loop);
        this._draw(ts);
      };
      this._raf = requestAnimationFrame(loop);
    }

    stop() {
      if (this._raf) cancelAnimationFrame(this._raf);
      this._raf = null;
    }

    _snapshot() {
      if (!this._prevCanvas) this._prevCanvas = document.createElement('canvas');
      if (this._prevCanvas.width !== this.width) this._prevCanvas.width = this.width;
      if (this._prevCanvas.height !== this.height) this._prevCanvas.height = this.height;
      const c = this._prevCanvas.getContext('2d');
      c.clearRect(0, 0, this.width, this.height);
      try {
        c.drawImage(this.canvas, 0, 0);
      } catch (e) {
        /* ignore */
      }
    }

    _drawSceneLayers(ctx, now, W, H, sceneArg, alphaMul, useLayout) {
      const scene = sceneArg || this.scene;
      if (!scene || this.options.blackout) return;
      const mul = alphaMul == null ? 1 : alphaMul;
      const layers = (scene.layers || []).filter((l) => l.visible !== false);
      const slots = (useLayout === false) ? null : this.layoutSlots;
      let mediaIndex = -1;
      for (const layer of layers) {
        const painter = painters[layer.type];
        if (!painter) continue;

        let clock = this._layerClock.get(layer.id);
        if (!clock) {
          clock = { t0: now };
          this._layerClock.set(layer.id, clock);
        }
        const age = Math.max(0, (now - clock.t0) / 1000);
        const fx = computeEffect(layer, age);
        let paintLayer = layer;

        if (fx.typewriter != null && layer.type === 'text') {
          const chars = Math.floor(fx.typewriter);
          paintLayer = Object.assign({}, layer, {
            text: String(layer.text || '').slice(0, chars)
          });
        }

        let geometry = layer;
        if (slots && ['image', 'video', 'camera', 'web'].indexOf(layer.type) >= 0) {
          mediaIndex += 1;
          const slot = slots[mediaIndex];
          if (slot) {
            geometry = Object.assign({}, layer, { x: slot[0], y: slot[1], w: slot[2], h: slot[3], rotation: 0 });
          }
        }
        const box = layerBox(geometry, W, H);
        ctx.save();
        ctx.globalAlpha = clamp((layer.opacity == null ? 1 : layer.opacity) * fx.alpha * mul, 0, 1);

        if (layer.blend && layer.blend !== 'normal' && 'globalCompositeOperation' in ctx) {
          try { ctx.globalCompositeOperation = layer.blend; } catch (e) { /* ignore */ }
        }

        // wipe: clip to a growing rectangle
        if (fx.wipe != null) {
          ctx.beginPath();
          ctx.rect(box.x, box.y, box.w * fx.wipe, box.h);
          ctx.clip();
        }

        // crop: clip the layer to its inner rectangle
        const cropL = layer.cropL || 0;
        const cropR = layer.cropR || 0;
        const cropT = layer.cropT || 0;
        const cropB = layer.cropB || 0;
        if (cropL || cropR || cropT || cropB) {
          ctx.beginPath();
          ctx.rect(
            box.x + box.w * cropL,
            box.y + box.h * cropT,
            Math.max(1, box.w * (1 - cropL - cropR)),
            Math.max(1, box.h * (1 - cropT - cropB))
          );
          ctx.clip();
        }

        // colour correction (canvas filter, part of the saved state)
        const bright = layer.filterBrightness == null ? 1 : Number(layer.filterBrightness);
        const contrast = layer.filterContrast == null ? 1 : Number(layer.filterContrast);
        const sat = layer.filterSaturation == null ? 1 : Number(layer.filterSaturation);
        const blur = layer.filterBlur == null ? 0 : Number(layer.filterBlur);
        if (bright !== 1 || contrast !== 1 || sat !== 1 || blur > 0) {
          const parts = [];
          if (bright !== 1) parts.push(`brightness(${bright})`);
          if (contrast !== 1) parts.push(`contrast(${contrast})`);
          if (sat !== 1) parts.push(`saturate(${sat})`);
          if (blur > 0) parts.push(`blur(${blur}px)`);
          ctx.filter = parts.join(' ');
        }

        const cx = box.x + box.w / 2;
        const cy = box.y + box.h / 2;
        if (layer.rotation || fx.tx || fx.ty || fx.scale !== 1) {
          ctx.translate(cx, cy);
          if (fx.scale !== 1) ctx.scale(fx.scale, fx.scale);
          if (layer.rotation) ctx.rotate((layer.rotation * Math.PI) / 180);
          ctx.translate(-cx, -cy);
          if (fx.tx || fx.ty) ctx.translate(fx.tx * W, fx.ty * H);
        }

        try {
          painter(ctx, paintLayer, box, now, W, H, this);
        } catch (err) {
          /* keep the wall alive even if one layer fails */
        }
        ctx.restore();
      }
    }

    /** Compose the outgoing scene snapshot according to the transition kind. */
    _drawTransition(ctx, ts, W, H) {
      const tr = this._transition;
      if (!tr || !this._prevCanvas) return;
      const p = clamp((ts - tr.startedAt) / (tr.duration * 1000), 0, 1);
      const prev = this._prevCanvas;
      if (p >= 1) {
        this._transition = null;
        return;
      }
      ctx.save();
      if (tr.type === 'fade') {
        ctx.globalAlpha = 1 - p;
        ctx.drawImage(prev, 0, 0, W, H);
      } else if (tr.type === 'dip') {
        const ease = easeInOut(p);
        if (ease < 0.5) {
          // hold the outgoing frame then dip to black
          ctx.globalAlpha = 1;
          ctx.drawImage(prev, 0, 0, W, H);
          ctx.globalAlpha = 1;
          ctx.fillStyle = `rgba(0,0,0,${ease * 2})`;
          ctx.fillRect(0, 0, W, H);
        } else {
          ctx.fillStyle = `rgba(0,0,0,${(1 - ease) * 2})`;
          ctx.fillRect(0, 0, W, H);
        }
      } else if (tr.type === 'wipe') {
        ctx.beginPath();
        ctx.rect(W * easeInOut(p), 0, W, H);
        ctx.clip();
        ctx.drawImage(prev, 0, 0, W, H);
      } else if (tr.type === 'slide') {
        ctx.drawImage(prev, -W * easeInOut(p), 0, W, H);
      } else if (tr.type === 'zoom') {
        const e = easeInOut(p);
        const s = 1 + e * 0.35;
        ctx.globalAlpha = 1 - e;
        ctx.drawImage(prev, (W - W * s) / 2, (H - H * s) / 2, W * s, H * s);
      } else if (tr.type === 'stinger') {
        // the outgoing frame stays until the stinger covers the screen, the
        // stinger scene covers the middle, then it uncovers the new scene
        const half = p < 0.5;
        if (half) {
          ctx.globalAlpha = 1;
          ctx.drawImage(prev, 0, 0, W, H);
        }
        const cover = p < 0.5 ? p * 2 : 1 - (p - 0.5) * 2;
        if (this.stingerScene) {
          this._drawSceneLayers(ctx, ts, W, H, this.stingerScene, easeInOut(cover), false);
        } else {
          // no stinger scene chosen: behave like a dip so TAKE never looks broken
          ctx.globalAlpha = 1;
          ctx.fillStyle = `rgba(0,0,0,${easeInOut(cover)})`;
          ctx.fillRect(0, 0, W, H);
        }
      } else {
        ctx.globalAlpha = 1 - p;
        ctx.drawImage(prev, 0, 0, W, H);
      }
      ctx.restore();
    }

    _draw(ts) {
      const ctx = this.ctx;
      const W = this.width;
      const H = this.height;
      const o = this.options;
      if (o.freeze) {
        if (this._frozenAt == null) this._frozenAt = ts;
      } else {
        this._frozenAt = null;
      }
      const now = o.freeze && this._frozenAt != null ? this._frozenAt : ts;

      ctx.save();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.globalAlpha = 1;
      ctx.fillStyle = (this.scene && this.scene.background) || '#000000';
      ctx.fillRect(0, 0, W, H);

      this._drawSceneLayers(ctx, now, W, H);
      if (this._transition) this._drawTransition(ctx, ts, W, H);

      // overlay channels fade independently of the program transition
      if (this.overlays.length) {
        const dt = this._lastTs ? Math.min(0.25, (ts - this._lastTs) / 1000) : 0;
        for (const ov of this.overlays) {
          const step = dt / ov.duration;
          if (ov.alpha < ov.target) ov.alpha = Math.min(ov.target, ov.alpha + step);
          else if (ov.alpha > ov.target) ov.alpha = Math.max(ov.target, ov.alpha - step);
          if (ov.alpha <= 0.001) continue;
          this._drawSceneLayers(ctx, now, W, H, ov.scene, ov.alpha, false);
        }
      }
      this._lastTs = ts;

      const brightness = o.brightness == null ? 1 : o.brightness;
      if (brightness < 1) {
        ctx.globalCompositeOperation = 'source-over';
        ctx.fillStyle = `rgba(0,0,0,${clamp(1 - brightness, 0, 1)})`;
        ctx.fillRect(0, 0, W, H);
      }
      ctx.restore();

      this._frames++;
      if (ts - this._fpsAt > 500) {
        this.fps = Math.round((this._frames * 1000) / (ts - this._fpsAt));
        this._frames = 0;
        this._fpsAt = ts;
      }
      if (this.onFrame) this.onFrame(this);
    }
  }

  LW.Compositor = Compositor;

  /** The <video> element a video layer is playing from (used by the mixer). */
  /**
   * Advance a layer playlist and return the item that should be on screen now.
   * Items are { name, src | url, seconds }.
   */
  LW.advancePlaylist = function (layer, now) {
    const list = (layer && layer.playlist) || [];
    if (list.length === 0) return null;
    if (list.length === 1) {
      layer._plItem = list[0];
      return list[0];
    }
    if (!layer._plStart) {
      layer._plStart = now;
      if (typeof layer.playlistIndex !== 'number') layer.playlistIndex = 0;
    }
    let index = ((layer.playlistIndex || 0) + list.length) % list.length;
    let item = list[index];
    let guard = 0;
    let duration = Math.max(1, Number(item.seconds) || 30) * 1000;
    while (now - layer._plStart > duration && guard < list.length * 3) {
      index = (index + 1) % list.length;
      layer.playlistIndex = index;
      layer._plStart += duration;
      item = list[index];
      duration = Math.max(1, Number(item.seconds) || 30) * 1000;
      guard += 1;
    }
    layer._plItem = item;
    return item;
  };

  LW.getVideoElement = function (src) {
    return src ? videoCache.get(src) || null : null;
  };
  LW.painters = painters;

  /**
   * Live web / YouTube layers.
   *
   * The frames are real <iframe> elements placed exactly over the layer rectangle
   * of the canvas, because web content can never be drawn into a canvas.
   * They never receive pointer events and are ignored by blackout/freeze.
   */
  class WebOverlay {
    constructor(host, canvas) {
      this.host = host;
      this.canvas = canvas;
      this.frames = new Map(); // layerId -> iframe
      this.hidden = false;
      this.status = new Map(); // layerId -> 'loading' | 'live' | 'offline'
      this.lastLayers = [];
      this.lastLive = true;
      // a playlist has to advance even when nobody touches the app
      this._timer = setInterval(() => this._tick(), 400);
    }

    _tick() {
      const layers = this.lastLayers || [];
      const rotating = layers.some((l) => l.type === 'web' && (l.playlist || []).length > 1);
      if (!rotating) return;
      this.sync(layers, this.lastLive);
    }

    dispose() {
      clearInterval(this._timer);
    }

    setHidden(flag) {
      this.hidden = !!flag;
      this.frames.forEach((frame) => {
        frame.style.display = this.hidden ? 'none' : '';
      });
    }

    _frame(id) {
      let frame = this.frames.get(id);
      if (!frame) {
        // Electron ships a real browser view; a plain browser falls back to an iframe
        const useWebview = !!(window.lw && window.lw.hasWebview);
        frame = document.createElement(useWebview ? 'webview' : 'iframe');
        frame.className = 'lw-web-frame';
        if (useWebview) {
          frame.setAttribute('partition', 'persist:lumenwall-web');
          frame.setAttribute('webpreferences', 'contextIsolation=yes,nodeIntegration=no');
          frame.setAttribute('allowpopups', 'false');
        } else {
          frame.setAttribute('allow', 'autoplay; encrypted-media; picture-in-picture; fullscreen');
          frame.setAttribute('allowfullscreen', 'true');
          frame.setAttribute('referrerpolicy', 'origin');
        }
        frame.style.cssText = 'position:absolute;border:0;pointer-events:none;background:#000;transform-origin:0 0;';
        const mark = (state) => this.status.set(id, state);
        mark('loading');
        frame.addEventListener('load', () => mark('live'));
        frame.addEventListener('error', () => mark('offline'));
        if (useWebview) {
          frame.addEventListener('did-finish-load', () => mark('live'));
          frame.addEventListener('did-fail-load', () => mark('offline'));
        }
        this.host.appendChild(frame);
        this.frames.set(id, frame);
      }
      return frame;
    }

    /** @param {Array} layers @param {boolean} live */
    sync(layers, live) {
      this.lastLayers = layers || [];
      this.lastLive = live !== false;
      const list = (layers || []).filter((l) => l.type === 'web' && l.visible !== false);
      const seen = new Set();
      const canvas = this.canvas;
      if (!canvas) return;
      const hostRect = this.host.getBoundingClientRect();
      const rect = canvas.getBoundingClientRect();
      const usable = rect.width > 0 && rect.height > 0;

      list.forEach((layer) => {
        seen.add(layer.id);
        const frame = this._frame(layer.id);
        const item = LW.advancePlaylist(layer, Date.now());
        const rawUrl = (item && item.url) ? item.url : layer.url;
        const src = (LW.scenes && LW.scenes.webUrl)
          ? LW.scenes.webUrl(rawUrl, { mute: layer.muted !== false })
          : rawUrl || '';
        if (frame.dataset.src !== src) {
          frame.dataset.src = src;
          frame.src = src;
        }
        if (!usable) {
          frame.style.display = 'none';
          return;
        }
        const x = rect.left - hostRect.left + (layer.x || 0) * rect.width;
        const y = rect.top - hostRect.top + (layer.y || 0) * rect.height;
        const w = (layer.w == null ? 1 : layer.w) * rect.width;
        const h = (layer.h == null ? 1 : layer.h) * rect.height;
        frame.style.left = `${x}px`;
        frame.style.top = `${y}px`;
        frame.style.width = `${w}px`;
        frame.style.height = `${h}px`;
        frame.style.opacity = String(layer.opacity == null ? 1 : layer.opacity);
        frame.style.display = this.hidden ? 'none' : '';
        // the frame is clipped by the host, the inner page is scaled to the box
        frame.style.borderRadius = `${Math.max(0, (layer.radius || 0) * h)}px`;
      });

      this.frames.forEach((frame, id) => {
        if (seen.has(id)) return;
        frame.remove();
        this.frames.delete(id);
      });
      if (live === false) this.setHidden(true);
    }

    /** 'loading' | 'live' | 'offline' for a layer, or null when it has no frame. */
    stateOf(id) {
      return this.status.get(id) || null;
    }

    /** Force a fresh load of one web layer. */
    reload(id) {
      const frame = this.frames.get(id);
      this.status.set(id, 'loading');
      if (frame) {
        try { frame.contentWindow.location.reload(); } catch (e) { /* cross origin */ }
        const src = frame.dataset.src;
        frame.dataset.src = '';
        if (src) { frame.dataset.src = src; frame.src = src; }
      }
    }

    clear() {
      this.frames.forEach((f) => f.remove());
      this.frames.clear();
      this.status.clear();
    }
  }

  LW.WebOverlay = WebOverlay;
  LW.listCameras = function () {
    if (!navigator.mediaDevices || !navigator.mediaDevices.enumerateDevices) return Promise.resolve([]);
    return navigator.mediaDevices.enumerateDevices()
      .then((list) => list.filter((d) => d.kind === 'videoinput').map((d, i) => ({
        deviceId: d.deviceId,
        label: d.label || `Camera ${i + 1}`
      })))
      .catch(() => []);
  };
  LW.resetRuntime = function (scene) {
    if (!scene) return;
    (scene.layers || []).forEach((l) => {
      if (l.type === 'countdown') {
        l._startedAt = null;
        l._frozenRemain = null;
        l._pausedAt = null;
      }
    });
  };
  LW.hexToRgb = hexToRgb;
})();
