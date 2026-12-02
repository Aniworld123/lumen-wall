/*
 * LumenWall - scene compositor
 * Canvas based layer renderer shared by the control preview and the output windows.
 * MIT License.
 */
(function () {
  'use strict';
  const LW = (window.LW = window.LW || {});

  const imageCache = new Map();
  const videoCache = new Map();
  const matrixCache = new Map();

  function clamp(v, a, b) {
    return Math.min(b, Math.max(a, v));
  }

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
    const x = (layer.x == null ? 0 : layer.x) * W;
    const y = (layer.y == null ? 0 : layer.y) * H;
    const w = (layer.w == null ? 1 : layer.w) * W;
    const h = (layer.h == null ? 1 : layer.h) * H;
    return { x, y, w, h };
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
      const lines = String(l.text == null ? '' : l.text).split('\n');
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
              drawString(ctx, line, x, drawY);
            }
          } else {
            const off = t % span;
            for (let k = Math.ceil(box.w / span) + 1; k >= -1; k--) {
              const x = box.x + box.w - k * span + off - metrics.width;
              if (x + metrics.width < box.x) break;
              drawString(ctx, line, x, drawY);
            }
          }
        } else if (scrolling === 'up' || scrolling === 'down') {
          const span = lineHeight * (l.gap == null ? 2 : l.gap);
          const t = (now / 1000) * speed;
          const dir = scrolling === 'up' ? -1 : 1;
          const off = (t % span) * dir;
          const y = scrolling === 'up'
            ? drawY + off
            : drawY - off;
          const x = alignX(ctx, line, box, align, metrics.width);
          drawString(ctx, line, x, y);
          const y2 = y + span * dir;
          drawString(ctx, line, x, y2);
          drawString(ctx, line, x, y - span * dir);
        } else {
          drawString(ctx, line, alignX(ctx, line, box, align, metrics.width), drawY);
        }
      });
      ctx.restore();

      function drawString(c, str, x, y) {
        if (l.strokeWidth) c.strokeText(str, x, y);
        c.fillText(str, x, y);
      }
    },

    clock(ctx, l, box, now, W, H) {
      const d = new Date(now);
      const opts = {
        hour: '2-digit',
        minute: '2-digit',
        hour12: !!l.hour12
      };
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
      if (l.paused && l._pausedAt) remain = l._frozenRemain || remain;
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
      drawFitted(ctx, img, box, l.fit || 'contain');
    },

    video(ctx, l, box) {
      if (!l.src) return;
      let v = videoCache.get(l.src);
      if (!v) {
        v = document.createElement('video');
        v.src = l.src;
        v.loop = l.loop !== false;
        v.muted = l.muted !== false;
        v.playsInline = true;
        v.autoplay = true;
        v.play().catch(() => {});
        videoCache.set(l.src, v);
        return;
      }
      if (v.paused) v.play().catch(() => {});
      if (v.readyState < 2) return;
      drawFitted(ctx, v, box, l.fit || 'cover');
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

  function alignX(ctx, line, box, align, w) {
    if (align === 'left') return box.x;
    if (align === 'right') return box.x + box.w - w;
    return box.x + (box.w - w) / 2;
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
   * Compositor
   * ------------------------------------------------------------------ */
  class Compositor {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d', { alpha: false });
      this.scene = null;
      this.options = { blackout: false, freeze: false, brightness: 1, guides: false };
      this.width = canvas.width;
      this.height = canvas.height;
      this._raf = null;
      this._frozenAt = null;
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
    }

    setScene(scene) {
      this.scene = scene || null;
      this._frozenAt = null;
    }

    setOptions(options) {
      this.options = Object.assign({}, this.options, options);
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

      if (this.scene && !o.blackout) {
        const layers = (this.scene.layers || []).filter((l) => l.visible !== false);
        for (const layer of layers) {
          const painter = painters[layer.type];
          if (!painter) continue;
          ctx.save();
          ctx.globalAlpha = layer.opacity == null ? 1 : layer.opacity;
          if (layer.blend && layer.blend !== 'normal' && 'globalCompositeOperation' in ctx) {
            try { ctx.globalCompositeOperation = layer.blend; } catch (e) { /* ignore */ }
          }
          const box = layerBox(layer, W, H);
          if (layer.rotation) {
            ctx.translate(box.x + box.w / 2, box.y + box.h / 2);
            ctx.rotate((layer.rotation * Math.PI) / 180);
            ctx.translate(-(box.x + box.w / 2), -(box.y + box.h / 2));
          }
          try {
            painter(ctx, layer, box, now, W, H, this);
          } catch (err) {
            /* keep the wall alive even if one layer fails */
          }
          ctx.restore();
        }
      }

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
  LW.painters = painters;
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
