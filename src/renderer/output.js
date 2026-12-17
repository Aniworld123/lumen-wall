/*
 * LumenWall - output renderer
 * One window per LED screen. Renders the assigned scene at the configured
 * content resolution and, when enabled, samples frames for network streaming.
 */
(function () {
  'use strict';

  const params = new URLSearchParams(location.search);
  const screenId = params.get('screen');

  const viewport = document.getElementById('viewport');
  const canvas = document.getElementById('stage');
  const identifyEl = document.getElementById('identify');
  const identifyLabel = document.getElementById('identifyLabel');
  const badge = document.getElementById('badge');
  const patternEl = document.getElementById('testPattern');
  const tpName = document.getElementById('tpName');
  const tpMeta = document.getElementById('tpMeta');
  const tpHint = document.getElementById('tpHint');
  let localPattern = false;
  let patternTimer = null;

  const comp = new window.LW.Compositor(canvas);
  window.LW.outputComp = comp; // exposed for the automated checks
  const webHost = document.getElementById('webHost');
  const webOverlay = (webHost && window.LW.WebOverlay) ? new window.LW.WebOverlay(webHost, canvas) : null;
  let state = null;
  let screen = null;
  let netTimer = null;
  let sampler = null;
  let samplerCtx = null;

  function findScreen(s) {
    if (!s) return null;
    return (s.screens || []).find((x) => x.id === screenId) || null;
  }

  function resolveScene(s) {
    if (!s || !state) return null;
    if (s.sceneMode === 'scene' && s.sceneId) {
      return (state.scenes || []).find((sc) => sc.id === s.sceneId) || null;
    }
    return (state.scenes || []).find((sc) => sc.id === state.activeSceneId) || (state.scenes || [])[0] || null;
  }

  function syncWeb() {
    if (!webOverlay) return;
    const scene = comp.scene || null;
    webOverlay.setHidden(!!(state && state.blackout));
    webOverlay.sync(scene ? scene.layers : [], !(state && state.blackout));
  }

  // Overlay channels ride on top of the program scene; a screen that is pinned
  // to its own scene stays clean so the two screens keep working independently.
  function syncOverlays() {
    const list = [];
    const followsProgram = !screen || screen.sceneMode !== 'scene';
    if (followsProgram) {
      (state.overlays || []).forEach((ov) => {
        const scene = (state.scenes || []).find((s) => s.id === ov.sceneId);
        if (scene) list.push({ scene, active: !!ov.active, duration: ov.duration });
      });
    }
    comp.setOverlays(list);
  }

  function applyState(next, { force = false } = {}) {
    if (!next) return;
    const previousScene = screen ? resolveScene(screen) : null;
    state = next;
    const found = findScreen(state);
    if (!found) {
      // screen was removed: show a soft standby screen instead of a hard crash
      comp.setScene(null);
      return;
    }
    screen = found;

    const scene = resolveScene(screen);
    if (scene && scene !== previousScene) {
      window.LW.resetRuntime(scene);
      const tr = state.transition;
      comp.setScene(scene, tr && tr.duration > 0 ? { transition: tr } : undefined);
    } else if (scene !== comp.scene) {
      comp.setScene(scene);
    }
    comp.setOptions({
      blackout: !!state.blackout,
      freeze: !!state.freeze,
      brightness: screen.brightness == null ? 1 : screen.brightness
    });

    const cw = Math.max(8, Math.round(screen.contentW || 1920));
    const ch = Math.max(8, Math.round(screen.contentH || 1080));
    comp.resize(cw, ch);

    syncOverlays();
    const stinger = (state.scenes || []).find((sc) => sc.id === state.stingerSceneId) || null;
    comp.setStinger(stinger);

    // a screen may compose the scene with its own layout preset
    const screenLayout = (window.LW.layouts && screen.layoutId)
      ? window.LW.layouts.list.find((l) => l.id === screen.layoutId)
      : null;
    comp.setLayoutSlots(screenLayout ? screenLayout.slots : null);

    layout(cw, ch, screen.scaling || 'fit');
    setupNetwork();
    updateBadge();
    syncWeb();
    renderPattern();
  }

  function layout(cw, ch, scaling) {
    // before the window is shown clientWidth can still be 0, so fall back to
    // the window size and finally to the content size to avoid a 0px wall
    const vw = viewport.clientWidth || window.innerWidth || cw;
    const vh = viewport.clientHeight || window.innerHeight || ch;
    let scale;
    if (scaling === 'stretch') {
      canvas.style.width = '100%';
      canvas.style.height = '100%';
      canvas.classList.remove('crisp');
      return;
    }
    if (scaling === 'pixel') {
      scale = Math.max(1, Math.floor(Math.min(vw / cw, vh / ch)));
      canvas.classList.add('crisp');
    } else if (scaling === 'cover') {
      scale = Math.max(vw / cw, vh / ch);
      canvas.classList.remove('crisp');
    } else {
      scale = Math.min(vw / cw, vh / ch);
      canvas.classList.remove('crisp');
    }
    canvas.style.width = `${Math.round(cw * scale)}px`;
    canvas.style.height = `${Math.round(ch * scale)}px`;
  }

  function updateBadge() {
    if (!screen) return;
    const net = screen.network || {};
    if (net.enabled) {
      badge.textContent = `${screen.name || 'Output'}  ·  ${net.protocol.toUpperCase()} → ${net.host}:${net.port}  ·  ${net.width}×${net.height}`;
      badge.classList.remove('hidden');
    } else {
      badge.classList.add('hidden');
    }
  }

  function setupNetwork() {
    const net = (screen && screen.network) || {};
    const shouldRun = !!(net.enabled && net.host && window.lw && window.lw.netFrame);
    if (!shouldRun) {
      if (netTimer) clearInterval(netTimer);
      netTimer = null;
      return;
    }
    const fps = Math.min(60, Math.max(1, net.fps || 20));
    if (netTimer && netTimer._fps === fps && netTimer._size === `${net.width}x${net.height}`) return;
    if (netTimer) clearInterval(netTimer);

    const w = Math.max(8, Math.round(net.width || 128));
    const h = Math.max(8, Math.round(net.height || 64));
    if (!sampler) {
      sampler = document.createElement('canvas');
      samplerCtx = sampler.getContext('2d', { willReadFrequently: true });
    }
    sampler.width = w;
    sampler.height = h;

    netTimer = setInterval(() => {
      if (!screen || !((screen.network || {}).enabled)) return;
      try {
        samplerCtx.drawImage(canvas, 0, 0, w, h);
        const image = samplerCtx.getImageData(0, 0, w, h).data;
        const rgb = new Uint8Array(w * h * 3);
        for (let i = 0, j = 0; i < image.length; i += 4, j += 3) {
          rgb[j] = image[i];
          rgb[j + 1] = image[i + 1];
          rgb[j + 2] = image[i + 2];
        }
        window.lw.netFrame({
          protocol: screen.network.protocol || 'ddp',
          host: screen.network.host,
          port: screen.network.port,
          universe: screen.network.universe || 0,
          width: w,
          height: h,
          data: rgb
        });
      } catch (err) {
        /* sampling is best effort */
      }
    }, 1000 / fps);
    netTimer._fps = fps;
    netTimer._size = `${w}x${h}`;
  }

  /* ------------------------------------------------- LED alignment pattern *
   * Painted on the wall so the operator can line the picture up with the
   * processor and prove that live frames are arriving (the bar keeps moving).
   */
  function renderPattern() {
    if (!patternEl) return;
    const wanted = localPattern || !!(screen && screen.testPattern);
    patternEl.classList.toggle('hidden', !wanted);
    if (!wanted) return;
    if (tpName) tpName.textContent = screen ? (screen.name || 'LED') : 'LED';
    if (tpMeta) {
      const w = Math.round((screen && screen.contentW) || 1920);
      const h = Math.round((screen && screen.contentH) || 1080);
      const d = screen && screen.displayId != null ? screen.displayId : '—';
      tpMeta.textContent = `${w} × ${h}  ·  display ${d}`;
    }
    if (tpHint) {
      const vi = state && state.lang === 'vi';
      tpHint.textContent = vi ? 'Mẫu căn chỉnh' : 'Align pattern';
    }
  }
  window.LW.renderPattern = renderPattern; // exposed for the automated checks

  function showIdentify() {
    identifyLabel.textContent = screen ? (screen.name || 'Output') : 'Output';
    identifyEl.classList.remove('hidden');
    setTimeout(() => identifyEl.classList.add('hidden'), 2200);
    localPattern = true;
    renderPattern();
    if (patternTimer) clearTimeout(patternTimer);
    patternTimer = setTimeout(() => {
      localPattern = false;
      renderPattern();
    }, 6000);
  }

  viewport.addEventListener('dblclick', () => {
    if (window.lw) window.lw.setFullscreen(screenId, true);
  });

  window.addEventListener('resize', () => {
    if (screen) layout(screen.contentW || 1920, screen.contentH || 1080, screen.scaling || 'fit');
  });

  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && window.lw) window.lw.setFullscreen(screenId, false);
    if (e.key.toLowerCase() === 'i') showIdentify();
  });

  /* ------------------------------------------------------------ recording */
  let recorder = null;
  let chunks = [];

  function startRecording() {
    if (recorder || !canvas.captureStream || typeof MediaRecorder === 'undefined') return;
    try {
      const fps = Math.min(60, Math.max(15, (screen && screen.contentFps) || 30));
      const stream = canvas.captureStream(fps);
      const mime = ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm']
        .find((m) => MediaRecorder.isTypeSupported(m)) || 'video/webm';
      chunks = [];
      recorder = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 12000000 });
      recorder.ondataavailable = (e) => {
        if (e.data && e.data.size) chunks.push(e.data);
      };
      recorder.onstop = async () => {
        const blob = new Blob(chunks, { type: mime });
        chunks = [];
        recorder = null;
        if (window.lw && window.lw.saveRecording) {
          try {
            const buffer = await blob.arrayBuffer();
            await window.lw.saveRecording(new Uint8Array(buffer), mime);
          } catch (err) {
            /* ignore */
          }
        }
      };
      recorder.start(1000);
    } catch (err) {
      recorder = null;
    }
  }

  function stopRecording() {
    if (recorder && recorder.state !== 'inactive') {
      try {
        recorder.stop();
      } catch (err) {
        recorder = null;
      }
    }
  }

  if (window.lw) {
    window.addEventListener('resize', () => { setTimeout(syncWeb, 60); });
    window.lw.onState((next) => applyState(next));
    if (window.lw.onRecordStart) window.lw.onRecordStart(() => startRecording());
    if (window.lw.onRecordStop) window.lw.onRecordStop(() => stopRecording());
    window.lw.onRole(() => {});
    if (window.lw.onIdentify) window.lw.onIdentify(() => showIdentify());
    window.lw.onDisplays(() => {
      if (state) applyState(state);
    });
    window.lw.getState().then((initial) => {
      applyState(initial);
      comp.start();
    });
  } else {
    comp.start();
  }
})();
