/*
 * LumenWall - control surface logic
 * Owns the app state, renders the operator UI and pushes changes to output windows.
 */
(function () {
  'use strict';

  const LW = window.LW;
  const i18n = LW.i18n;
  const bridge = window.lw || null;
  const LS_KEY = 'lumenwall.state.v1';

  const CONTENT_PRESETS = [
    '1920x1080', '1280x720', '3840x2160', '1366x768',
    '1024x512', '768x384', '512x256', '256x128', '128x64', 'custom'
  ];

  const TYPE_ICON = {
    text: 'i-text', image: 'i-image', video: 'i-video', camera: 'i-camera', web: 'i-globe', clock: 'i-clock',
    countdown: 'i-countdown', solid: 'i-solid', gradient: 'i-gradient',
    matrix: 'i-matrix', pattern: 'i-pattern'
  };
  const TYPE_LABEL = {
    text: 'layerText', image: 'layerImage', video: 'layerVideo', camera: 'layerCamera', web: 'layerWeb', clock: 'layerClock',
    countdown: 'layerCountdown', solid: 'layerSolid', gradient: 'layerGradient',
    matrix: 'layerMatrix', pattern: 'layerPattern'
  };

  const $ = (sel, root) => (root || document).querySelector(sel);
  const t = (key, vars) => i18n.t(key, vars);
  const uid = (p) => LW.scenes.uid(p);

  let state = null;
  let displays = [];
  let selectedLayerId = null;
  let selectedOutputId = null;
  let previewComp = null;
  let screenSources = [];
  let saveTimer = null;
  let statusTimer = null;
  let cameraDevices = [];
  let pvwComp = null;
  let webOverlay = null;
  let mvComps = new Map();
  const dualComps = { a: null, b: null };
  let dualSig = '';
  let dataTimer = null;
  let recordState = { active: false, startedAt: 0, auto: false };
  const lastFetch = new Map();
  let activeTab = 'scenes';
  let plTimer = null;
  let plRaf = null;

  /* LED connection: what the main process told us about the output windows */
  const outputStatus = new Map(); // screenId -> { open, displayId, displayLabel, displaySize, fullscreen }
  const advOpen = new Set();      // output cards showing their advanced block
  let nudgeHidden = false;
  let wiz = null;                 // { step, screenId, showHelp }
  let appInfo = null;

  /* ------------------------------------------------------------------ *
   * Boot
   * ------------------------------------------------------------------ */
  async function boot() {
    let loaded = null;
    if (bridge) {
      try {
        loaded = await bridge.getState();
      } catch (e) {
        loaded = null;
      }
    } else {
      try {
        loaded = JSON.parse(localStorage.getItem(LS_KEY) || 'null');
      } catch (e) {
        loaded = null;
      }
    }
    state = normalize(loaded);
    i18n.setLang(state.lang || 'en');
    document.body.dataset.theme = state.theme || 'light';

    await startSurface();
  }

  async function startSurface() {
    previewComp = new LW.Compositor($('#preview'));
    window.LW.__previewComp = previewComp; // exposed for the automated checks
    previewComp.start();
    if ($('#webHost') && window.LW && LW.WebOverlay && $('#preview')) {
      webOverlay = new LW.WebOverlay($('#webHost'), $('#preview'));
    }
    if ($('#pvwCanvas')) {
      pvwComp = new LW.Compositor($('#pvwCanvas'));
      pvwComp.resize(208, 116);
      pvwComp.start();
    }

    await refreshDisplays();
    ensureFirstOutput();
    healDisplayIds();
    bindChrome();
    bindOutputs();
    bindScenes();
    bindPlaylist();
    bindTabs();
    bindLayers();
    bindInspector();
    bindPvw();
    bindDual();
    bindMedia();
    bindSimpleWorkspace();
    bindScreenBar();
    bindLayerStrip();
    bindOverlayBar();
    renderOverlayBar();
    bindPresets();
    renderPresets();
    bindLayouts();
    renderLayouts();
    bindFavourites();
    renderFavourites();
    bindMacros();
    renderMacros();
    bindSafety();
    bindConnect();
    setInterval(() => {
      document.querySelectorAll('[data-web-dot]').forEach((dot) => {
        const st = (webOverlay && webOverlay.stateOf) ? webOverlay.stateOf(dot.dataset.webDot) : null;
        dot.className = `chip-dot ${st || 'loading'}`;
      });
      const box = $('#inspector .web-status');
      if (box) {
        const layer = selectedLayer();
        const st = (layer && webOverlay && webOverlay.stateOf) ? webOverlay.stateOf(layer.id) : null;
        if (st) box.className = `web-status ${st}`;
      }
      applyCameraGate();
    }, 1500);
    bindHistory();
    pushHistory();
    bindSchedule();
    renderStingerSelect();
    bindMixer();
    renderMixer();
    bindStageEditing();
    bindScreenSize();
    applyUiMode();
    bindGlobalDrop();
    bindRecord();
    startDataSources();
    bindKeyboard();
    applyCameraGate();
    window.addEventListener('beforeunload', () => {
      if (LW.cameras) LW.cameras.releaseAll();
    });

    selectedLayerId = (currentScene().layers[0] || {}).id || null;
    renderAll();
    syncPreview(true);
    applyLangLabel();

    setInterval(() => {
      const tag = $('#fpsTag');
      if (tag) tag.textContent = `${previewComp.fps} ${t('fps')}`;
    }, 600);

    document.addEventListener('lw:lang', () => {
      renderAll();
      applyLangLabel();
    });

    if (bridge) {
      bridge.onDisplays(async (list) => {
        displays = list || [];
        healDisplayIds();
        renderOutputs();
        renderScreenBar();
        renderStatus();
        refreshOutputStatus();
      });
      if (bridge.getAppInfo) bridge.getAppInfo().then((info) => { appInfo = info; }).catch(() => {});
      if (bridge.onOutputStatus) bridge.onOutputStatus((list) => setOutputStatus(list));
      refreshOutputStatus();
      setInterval(refreshOutputStatus, 4000);
      if (bridge.onRemoteCommand) {
        bridge.onRemoteCommand((cmd) => handleRemoteCommand(cmd));
      }
    }

    window.addEventListener('resize', positionGuides);
    if (typeof ResizeObserver === 'function') {
      new ResizeObserver(positionGuides).observe($('#previewWrap'));
    }

    LW.listCameras().then((list) => { cameraDevices = list; });
    listScreens().then((list) => { screenSources = list; });
    startPlaylistClock();
    if (state.uiMode !== 'pro') {
      selectedLayerId = null;
      renderLayers();
      renderInspector();
    }

    setStatus(t('saved'), 'ok');

    // first launch on a real machine: open the connector instead of leaving a
    // black wall and a wall of buttons
    if (bridge && !state.settings.connectSeen) {
      setTimeout(() => {
        if (!wiz && !state.screens.some((s) => outputStateOf(s) === 'live')) openConnectWizard();
      }, 700);
    }
  }

  function normalize(loaded) {
    let st = loaded;
    if (!st || !Array.isArray(st.scenes) || st.scenes.length === 0) {
      st = LW.scenes.defaultState();
    }
    delete st.license;
    st.lang = st.lang === 'vi' ? 'vi' : 'en';
    st.theme = st.theme === 'dark' ? 'dark' : 'light';
    st.scenes = st.scenes.map((sc, i) => {
      sc.id = sc.id || uid('scene');
      sc.name = sc.name || `Scene ${i + 1}`;
      sc.background = sc.background || '#000000';
      sc.layers = (sc.layers || []).map((l) => Object.assign({ x: 0, y: 0, w: 1, h: 1, opacity: 1, visible: true }, l, { id: l.id || uid('layer') }));
      return sc;
    });
    if (!st.scenes.find((s) => s.id === st.activeSceneId)) st.activeSceneId = st.scenes[0].id;
    if (!st.scenes.find((s) => s.id === st.previewSceneId)) st.previewSceneId = st.activeSceneId;
    st.layout = st.layout === 'dual' ? 'dual' : 'single';
    st.uiMode = st.uiMode === 'pro' ? 'pro' : 'simple';
    st.dual = Object.assign({ a: 'preview', b: 'program' }, st.dual || {});
    st.media = Array.isArray(st.media) ? st.media : [];
    st.playlist = st.playlist && Array.isArray(st.playlist.items) ? st.playlist : { items: [], playing: false, index: 0, loop: true };
    st.playlist.items = st.playlist.items.filter((it) => st.scenes.some((sc) => sc.id === it.sceneId));
    st.playlist.items = st.playlist.items.map((it) => Object.assign({
      id: uid('cue'), duration: 10, transition: 'fade', transitionDur: 0.6
    }, it, { id: it.id || uid('cue') }));
    st.playlist.index = Math.min(Math.max(0, st.playlist.index || 0), Math.max(0, st.playlist.items.length - 1));
    st.playlist.playing = false;
    st.playlist.startedAt = 0;
    st.playlist.loop = st.playlist.loop !== false;
    st.webremote = Object.assign({ enabled: false, port: 7801, pin: '' }, st.webremote || {});
    st.settings = Object.assign({ outputFps: 60, showGuides: true, connectSeen: false, cameraAlways: false, transition: { type: 'fade', duration: 0.4 } }, st.settings || {});
    st.settings.transition = Object.assign({ type: 'fade', duration: 0.4 }, st.settings.transition || {});
    st.screens = Array.isArray(st.screens) ? st.screens : [];
    st.screens = st.screens.map((s) => Object.assign({
      enabled: false,
      contentW: 1920,
      contentH: 1080,
      scaling: 'fit',
      sceneMode: 'program',
      brightness: 1,
      testPattern: false,
      network: { enabled: false, protocol: 'ddp', host: '192.168.1.100', port: 4048, width: 128, height: 64, fps: 20, universe: 0 }
    }, s, { network: Object.assign({ enabled: false, protocol: 'ddp', host: '192.168.1.100', port: 4048, width: 128, height: 64, fps: 20, universe: 0 }, s.network || {}) }));
    return st;
  }

  async function refreshDisplays() {
    if (!bridge) {
      displays = [{ id: 1, label: 'Display 1 (preview)', primary: true, size: '1920×1080', bounds: {} }];
      return;
    }
    try {
      displays = await bridge.getDisplays();
    } catch (e) {
      displays = [];
    }
  }

  function ensureFirstOutput() {
    if (state.screens.length || !displays.length) return;
    const target = displays.find((d) => !d.primary) || displays[0];
    state.screens.push(makeScreen(target));
    persist();
  }

  function makeScreen(display) {
    const n = state ? state.screens.length + 1 : 1;
    return {
      id: uid('out'),
      name: `Output ${n}`,
      displayId: display ? display.id : (displays[0] || {}).id,
      enabled: false,
      contentW: 1920,
      contentH: 1080,
      scaling: 'fit',
      sceneMode: 'program',
      sceneId: null,
      brightness: 1,
      testPattern: false,
      network: { enabled: false, protocol: 'ddp', host: '192.168.1.100', port: 4048, width: 128, height: 64, fps: 20, universe: 0 }
    };
  }

  /* -------------------------------------------------------- LED connection *
   * Everything the operator needs to get a picture on the wall lives here:
   * live truth about the output windows, a display self-repair, and a three
   * step wizard that ends with an alignment pattern on the LED itself.
   */
  const sameId = (a, b) => String(a) === String(b);

  function setOutputStatus(list) {
    outputStatus.clear();
    (list || []).forEach((o) => {
      if (o && o.screenId != null) outputStatus.set(o.screenId, o);
    });
    renderConnect();
    renderOutputs();
    renderScreenBar();
  }

  async function refreshOutputStatus() {
    if (!bridge || !bridge.getOutputStatus) return false;
    try {
      setOutputStatus(await bridge.getOutputStatus());
      return true;
    } catch (e) {
      return false;
    }
  }

  function displayOfScreen(s) {
    return displays.find((d) => sameId(d.id, s.displayId)) || null;
  }

  function displayNo(d) {
    const i = displays.findIndex((x) => sameId(x.id, d.id));
    return i >= 0 ? `${t('display')} ${i + 1}` : t('display');
  }

  // live | starting | off - the single source of truth for every LED badge
  function outputStateOf(s) {
    if (!s) return 'off';
    if (!bridge) return s.enabled ? 'live' : 'off'; // browser preview
    const o = outputStatus.get(s.id);
    if (!o || !o.open) return s.enabled ? 'starting' : 'off';
    return 'live';
  }

  function statusLine(s) {
    const st = outputStateOf(s);
    const o = outputStatus.get(s.id) || {};
    const d = (o.displayId != null && displays.find((x) => sameId(x.id, o.displayId))) || displayOfScreen(s);
    const where = d ? `${displayNo(d)}${d.size ? ' · ' + d.size : ''}` : t('display');
    if (st === 'live') return `${t('outputLive')} ${where}`;
    if (st === 'starting') return t('outputPending');
    return t('outputOff');
  }

  // Windows renumbers displays after a reboot or an HDMI re-plug: relocate the
  // screens instead of leaving the show pointing at a display that is gone.
  function healDisplayIds() {
    if (!displays.length || !state || !state.screens.length) return false;
    const used = new Set();
    state.screens.forEach((s) => {
      const hit = displays.find((d) => sameId(d.id, s.displayId));
      if (hit) used.add(hit.id);
    });
    let changed = false;
    state.screens.forEach((s) => {
      if (displays.some((d) => sameId(d.id, s.displayId))) return;
      const spare =
        displays.find((d) => !d.primary && !used.has(d.id)) ||
        displays.find((d) => !used.has(d.id)) ||
        displays[0];
      if (!spare) return;
      s.displayId = spare.id;
      used.add(spare.id);
      changed = true;
    });
    if (changed) {
      persist();
      setStatus(t('displayRemapped'), 'warn');
    }
    return changed;
  }

  // unlike persist(), this one has finished saving before it returns: the main
  // process must know the display before it opens the window
  function flushSave() {
    if (!bridge || !bridge.saveState) return Promise.resolve();
    try {
      return Promise.resolve(bridge.saveState(JSON.parse(JSON.stringify(state))));
    } catch (e) {
      return Promise.resolve();
    }
  }

  async function openLed(screenId) {
    const s = state.screens.find((x) => sameId(x.id, screenId));
    if (!s) return;
    s.enabled = true;
    healDisplayIds();
    renderOutputs(); renderScreenBar(); renderConnect(); applyCameraGate();
    await flushSave();
    if (bridge && bridge.openOutput) bridge.openOutput(s.id);
    if (bridge && bridge.placeOutput && s.displayId != null) {
      setTimeout(() => bridge.placeOutput(s.id, s.displayId), 900);
    }
    setStatus(`${s.name} · ${t('ledOn')}`, 'ok');
    setTimeout(refreshOutputStatus, 700);
    setTimeout(refreshOutputStatus, 1800);
  }

  async function closeLed(screenId) {
    const s = state.screens.find((x) => sameId(x.id, screenId));
    if (!s) return;
    s.enabled = false;
    s.testPattern = false;
    renderOutputs(); renderScreenBar(); renderConnect(); applyCameraGate();
    await flushSave();
    if (bridge && bridge.closeOutput) bridge.closeOutput(s.id);
    setStatus(`${s.name} · ${t('ledOff')}`, 'warn');
    setTimeout(refreshOutputStatus, 400);
  }

  function toggleLed(screenId) {
    const s = state.screens.find((x) => sameId(x.id, screenId));
    if (!s) return;
    if (s.enabled) closeLed(s.id);
    else openLed(s.id);
  }

  function setTestPattern(screenId, on) {
    const s = state.screens.find((x) => sameId(x.id, screenId));
    if (!s) return;
    s.testPattern = !!on;
    persist();
    renderOutputs();
    setStatus(`${s.name} · ${on ? t('testPatternOn') : t('testPatternOff')}`, 'ok');
  }

  function renderConnect() {
    if (!state) return;
    const anyLive = state.screens.some((s) => outputStateOf(s) === 'live');
    const btn = $('#btnConnect');
    if (btn) {
      btn.classList.toggle('on', anyLive);
      const dot = btn.querySelector('.conn-dot');
      if (dot) dot.className = `conn-dot ${anyLive ? 'ok' : 'warn'}`;
      const label = btn.querySelector('#connectLabel');
      if (label) label.textContent = anyLive ? t('connected') : t('connectLed');
      btn.title = anyLive ? t('connected') : t('connectLed');
    }
    const nudge = $('#connectNudge');
    if (nudge) nudge.hidden = anyLive || nudgeHidden;
    if (wiz) renderWizard();
  }

  function bindConnect() {
    const btn = $('#btnConnect');
    if (btn) btn.addEventListener('click', () => openConnectWizard());
    const go = $('#nudgeConnect');
    if (go) go.addEventListener('click', () => openConnectWizard());
    const hide = $('#nudgeHide');
    if (hide) hide.addEventListener('click', () => { nudgeHidden = true; renderConnect(); });
    renderConnect();
  }

  /* ------------------------------------------------------------- cameras *
   * Rule: the app never switches on a webcam / screen capture by itself.
   * Capture is allowed only while at least one LED screen is on, or when the
   * operator turns on "always use the camera".
   */
  function captureAllowed() {
    if (!state) return false;
    if (state.settings && state.settings.cameraAlways) return true;
    return state.screens.some((s) => !!s.enabled);
  }

  function camKeyOf(layer) {
    if (!layer) return 'default';
    return layer.source === 'screen'
      ? `screen:${layer.screenId || 'primary'}`
      : (layer.deviceId || 'default');
  }

  function camLive(layer) {
    if (!LW.cameras) return false;
    const key = camKeyOf(layer);
    return LW.cameras.status().some((c) => c.key === key && c.live);
  }

  function applyCameraGate() {
    const allow = captureAllowed();
    if (previewComp) previewComp.setOptions({ capture: allow });
    if (pvwComp) pvwComp.setOptions({ capture: allow });
    ['a', 'b'].forEach((k) => {
      const c = dualComps[k];
      if (c) c.setOptions({ capture: allow });
    });
    const open = !!(LW.cameras && LW.cameras.status().some((c) => c.live));
    const chip = $('#camChip');
    if (chip) {
      chip.hidden = !(allow && open);
      chip.textContent = t('cameraInUse');
    }
    // keep the camera block in the inspector honest while the show runs
    const line = $('#inspector .cam-block .cam-line');
    if (line) {
      const layer = selectedLayer();
      const live = !!(layer && layer.type === 'camera' && camLive(layer));
      line.innerHTML = `<span class="chip-dot ${live ? 'live' : allow ? 'loading' : 'offline'}"></span>${live ? t('cameraInUse') : allow ? t('cameraReady') : t('cameraOff')}`;
      const block = line.closest('.cam-block');
      if (block) block.classList.toggle('live', live);
      const hint = $('#inspector .cam-block .hint');
      if (hint) hint.style.display = allow || live ? 'none' : '';
    }
    return allow;
  }

  /* --------------------------------------------------------------- wizard */
  function wizardScreen() {
    if (!wiz || !state) return null;
    return state.screens.find((x) => sameId(x.id, wiz.screenId)) || state.screens[0] || null;
  }

  function ensureScreenForWizard() {
    if (state.screens.length) return state.screens[0];
    const target = displays.find((d) => !d.primary) || displays[0] || null;
    const created = makeScreen(target);
    state.screens.push(created);
    persist();
    return created;
  }

  function openConnectWizard() {
    if (!state) return;
    const s = ensureScreenForWizard();
    wiz = { step: 1, screenId: s.id, showHelp: false };
    selectedOutputId = s.id;
    if (!state.settings.connectSeen) {
      state.settings.connectSeen = true;
      persist();
    }
    renderWizard();
  }

  function closeWizard() {
    const s = wizardScreen();
    if (s && s.testPattern) {
      s.testPattern = false;
      persist();
    }
    wiz = null;
    const wrap = $('#ledWizard');
    if (wrap) wrap.remove();
    renderOutputs();
    renderScreenBar();
    renderConnect();
  }

  function wizDots(step) {
    return `<div class="wiz-dots">${[1, 2, 3]
      .map((n) => `<i class="${n === step ? 'on' : n < step ? 'done' : ''}">${n}</i>`)
      .join('')}</div>`;
  }

  function wizStepDisplays(s) {
    const many = displays.length > 1;
    const cards = displays
      .map((d, i) => `
        <button class="wiz-display ${sameId(d.id, s.displayId) ? 'on' : ''}" data-wiz="pick" data-display="${d.id}">
          <b>${t('display')} ${i + 1}</b>
          <span>${d.size || ''}</span>
          <em>${d.primary ? t('wizPrimary') : t('wizSecondary')}</em>
        </button>`)
      .join('');
    return `
      ${wizDots(1)}
      <h3>${t('wizStep1Title')}</h3>
      <p class="wiz-hint">${t('wizStep1Hint')}</p>
      <div class="wiz-displays">${cards || `<p class="hint">${t('singleDisplay')}</p>`}</div>
      ${many ? '' : `
      <div class="wiz-warn">
        <b>${t('wizExtendTitle')}</b>
        <ul>
          <li>${t('wizExtendWin')}</li>
          <li>${t('wizExtendMac')}</li>
          <li>${t('wizExtendHw')}</li>
        </ul>
      </div>`}
      <div class="wiz-foot-note">${t('displaysFound', { n: displays.length })}</div>`;
  }

  function wizStepSize(s) {
    const preset = CONTENT_PRESETS.includes(`${s.contentW}x${s.contentH}`) ? `${s.contentW}x${s.contentH}` : 'custom';
    const displayOpts = displays
      .map((d, i) => `<option value="${d.id}" ${sameId(d.id, s.displayId) ? 'selected' : ''}>${t('display')} ${i + 1} · ${d.size || ''}${d.primary ? ' *' : ''}</option>`)
      .join('');
    return `
      ${wizDots(2)}
      <h3>${t('wizStep2Title')}</h3>
      <p class="wiz-hint">${t('wizStep2Hint')}</p>
      <div class="row"><label>${t('display')}</label><select data-wiz="display">${displayOpts}</select></div>
      <div class="row"><label>${t('content')}</label>
        <select data-wiz="preset">
          ${CONTENT_PRESETS.map((p) => `<option value="${p}" ${p === preset ? 'selected' : ''}>${p === 'custom' ? t('custom') : p.replace('x', ' x ')}</option>`).join('')}
        </select>
      </div>
      <div class="row"><label>W / H</label>
        <div class="wiz-wh">
          <input type="number" data-wiz="cw" value="${s.contentW}" min="8" max="16384" />
          <input type="number" data-wiz="ch" value="${s.contentH}" min="8" max="8192" />
        </div>
      </div>
      <div class="row"><label>${t('scaling')}</label>
        <select data-wiz="scaling">
          <option value="fit" ${s.scaling === 'fit' ? 'selected' : ''}>${t('fit')}</option>
          <option value="fill" ${s.scaling !== 'fit' && s.scaling !== 'stretch' && s.scaling !== 'pixel' ? 'selected' : ''}>${t('fill')}</option>
          <option value="stretch" ${s.scaling === 'stretch' ? 'selected' : ''}>${t('stretch')}</option>
        </select>
      </div>`;
  }

  function wizStepPower(s) {
    const st = outputStateOf(s);
    const live = st === 'live';
    const help = wiz.showHelp ? `
      <div class="wiz-help">
        <b>${t('wizCheckTitle')}</b>
        <ol>
          <li>${t('wizCheck1')}</li>
          <li>${t('wizCheck2')}</li>
          <li>${t('wizCheck3')}</li>
          <li>${t('wizCheck4')}</li>
          <li>${t('wizCheck5')}</li>
        </ol>
        <div class="wiz-diag">
          <div class="wiz-diag-head">
            <b>${t('wizDiag')}</b>
            <button class="btn mini ghost" data-wiz="copy">${t('wizCopy')}</button>
          </div>
          <pre>${escapeHtml(diagText())}</pre>
        </div>
      </div>` : '';
    return `
      ${wizDots(3)}
      <h3>${t('wizStep3Title')}</h3>
      <p class="wiz-hint">${t('wizStep3Hint')}</p>
      <div class="wiz-power">
        <button class="btn ${live ? 'ghost' : 'primary'} wiz-go" data-wiz="power">
          <svg class="ico"><use href="#${live ? 'i-target' : 'i-monitor'}"/></svg>
          <span>${live ? (s.testPattern ? t('wizPatternOff') : t('wizPattern')) : t('wizOnLed')}</span>
        </button>
        <span class="wiz-state ${st}">${statusLine(s)}</span>
      </div>
      ${live ? `
      <div class="wiz-verify">
        <b>${t('wizAlignedQ')}</b>
        <div class="wiz-verify-btns">
          <button class="btn primary" data-wiz="yes">${t('wizYes')}</button>
          <button class="btn ghost" data-wiz="no">${t('wizNo')}</button>
        </div>
      </div>` : ''}
      ${help}`;
  }

  function diagText() {
    const s = wizardScreen() || {};
    const o = outputStatus.get(s.id) || {};
    const vi = state.lang === 'vi';
    return [
      `LumenWall ${(appInfo && appInfo.version) || '-'} - platform ${(bridge && bridge.platform) || 'browser'}`,
      `electron ${(bridge && bridge.versions && bridge.versions.electron) || '-'} - chrome ${(bridge && bridge.versions && bridge.versions.chrome) || '-'}`,
      `${vi ? 'man hinh' : 'displays'}: ${displays.length}`,
      ...displays.map((d, i) => `  #${i + 1} ${d.size || ''} scale ${d.scaleFactor || 1}${d.primary ? ' (primary)' : ''} ${d.label || ''}`.trimEnd()),
      `screen ${s.name || '-'}: content ${s.contentW}x${s.contentH} scaling ${s.scaling} enabled ${!!s.enabled} pattern ${!!s.testPattern}`,
      `output window: ${o.open ? `open - display ${o.displayId} - fullscreen ${!!o.fullscreen}` : 'closed'}`,
      `state: ${(appInfo && appInfo.statePath) || 'localStorage'}`
    ].join('\n');
  }

  function renderWizard() {
    if (!wiz) return;
    const s = wizardScreen();
    if (!s) { closeWizard(); return; }
    let wrap = $('#ledWizard');
    if (!wrap) {
      wrap = document.createElement('div');
      wrap.className = 'modal-wrap';
      wrap.id = 'ledWizard';
      document.body.appendChild(wrap);
      wrap.addEventListener('click', (e) => { if (e.target === wrap) closeWizard(); });
    }
    const body =
      wiz.step === 1 ? wizStepDisplays(s) :
      wiz.step === 2 ? wizStepSize(s) :
      wizStepPower(s);
    const back = `<button class="btn ghost" data-wiz="back">${t('wizBack')}</button>`;
    const next = wiz.step < 3
      ? `<button class="btn primary" data-wiz="next">${t('wizNext')}</button>`
      : `<button class="btn primary" data-wiz="done">${t('wizDone')}</button>`;
    wrap.innerHTML = `
      <div class="modal led-wiz">
        <div class="wiz-head">
          <svg class="ico"><use href="#i-monitor"/></svg>
          <h3>${t('connectLed')}</h3>
          <div class="spacer"></div>
          <button class="btn mini ghost" data-wiz="dismiss">✕</button>
        </div>
        <div class="modal-body">${body}</div>
        <div class="modal-actions">
          ${wiz.step > 1 ? back : `<button class="btn ghost" data-wiz="dismiss">${t('cancel')}</button>`}
          ${next}
        </div>
      </div>`;

    wrap.querySelectorAll('[data-wiz]').forEach((el) => {
      el.addEventListener('click', () => onWizardAction(el));
    });
    wrap.querySelectorAll('[data-wiz="display"],[data-wiz="preset"],[data-wiz="scaling"]')
      .forEach((el) => el.addEventListener('change', () => onWizardField(el)));
    wrap.querySelectorAll('[data-wiz="cw"],[data-wiz="ch"]')
      .forEach((el) => {
        el.addEventListener('change', () => onWizardField(el));
        el.addEventListener('input', () => onWizardField(el));
      });
  }

  function onWizardField(el) {
    const s = wizardScreen();
    if (!s) return;
    const key = el.dataset.wiz;
    const val = el.value;
    if (key === 'display') s.displayId = Number(val) || val;
    else if (key === 'preset') {
      if (val !== 'custom') {
        const parts = val.split('x').map(Number);
        s.contentW = parts[0];
        s.contentH = parts[1];
      }
    } else if (key === 'cw') s.contentW = Math.max(8, Number(val) || 8);
    else if (key === 'ch') s.contentH = Math.max(8, Number(val) || 8);
    else if (key === 'scaling') s.scaling = val;
    persist();
  }

  async function onWizardAction(el) {
    const act = el.dataset.wiz;
    const s = wizardScreen();
    if (!s && act !== 'dismiss') return;
    if (act === 'dismiss') { closeWizard(); return; }
    if (act === 'done') { closeWizard(); return; }
    if (act === 'back') { wiz.step = Math.max(1, wiz.step - 1); renderWizard(); return; }
    if (act === 'next') {
      wiz.step = Math.min(3, wiz.step + 1);
      renderWizard();
      if (wiz.step === 3) {
        s.testPattern = true;
        await openLed(s.id);
      }
      return;
    }
    if (act === 'pick') {
      s.displayId = Number(el.dataset.display) || el.dataset.display;
      persist();
      renderWizard();
      return;
    }
    if (act === 'power') {
      if (outputStateOf(s) === 'live') setTestPattern(s.id, !s.testPattern);
      else {
        s.testPattern = true;
        await openLed(s.id);
      }
      renderWizard();
      return;
    }
    if (act === 'yes') {
      s.testPattern = false;
      persist();
      closeWizard();
      toast(t('wizConnectedToast'));
      return;
    }
    if (act === 'no') { wiz.showHelp = true; renderWizard(); return; }
    if (act === 'copy') {
      const text = diagText();
      try {
        if (navigator.clipboard && navigator.clipboard.writeText) await navigator.clipboard.writeText(text);
        toast(t('wizCopied'));
      } catch (e) {
        toast(text.split('\n')[0]);
      }
    }
  }

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && wiz) closeWizard();
  });

  /* ------------------------------------------------------------------ *
   * Persistence
   * ------------------------------------------------------------------ */

  /* --------------------------------------------------- on-air safety tools */
  function renderSafety() {
    const lockBtn = $('#btnDeskLock');
    const banner = $('#deskLockBanner');
    const safeBtn = $('#btnSafe');
    const themeBtn = $('#btnTheme');
    if (lockBtn) lockBtn.classList.toggle('active', !!state.deskLocked);
    if (banner) banner.hidden = !state.deskLocked;
    document.body.classList.toggle('desk-locked', !!state.deskLocked);
    if (safeBtn) safeBtn.classList.toggle('active', state.settings.showGuides !== false);
    if (themeBtn) {
      themeBtn.innerHTML = `<svg class="ico"><use href="#${state.theme === 'dark' ? 'i-sun' : 'i-moon'}"/></svg>`;
    }
    applySafeArea();
  }

  function applySafeArea() {
    const pct = Number((state.settings && state.settings.safeArea) || 5);
    document.body.style.setProperty('--safe-area', `${pct}%`);
    const label = $('#safeLabel');
    if (label) label.textContent = `${pct}%`;
  }

  function setDeskLocked(locked) {
    state.deskLocked = !!locked;
    if (locked) {
      selectedLayerId = null;
      setEditing(false);
    }
    persist();
    renderSafety();
    renderLayers(); renderInspector(); syncPreview(false);
    setStatus(locked ? t('deskLocked') : t('deskUnlocked'), locked ? 'warn' : 'ok');
  }

  function bindSafety() {
    const lockBtn = $('#btnDeskLock');
    if (lockBtn) lockBtn.addEventListener('click', () => setDeskLocked(!state.deskLocked));
    const unlock = $('#deskUnlock');
    if (unlock) unlock.addEventListener('click', () => setDeskLocked(false));
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && state.deskLocked) setDeskLocked(false);
    });

    const safeBtn = $('#btnSafe');
    if (safeBtn) {
      safeBtn.addEventListener('click', () => {
        state.settings.showGuides = state.settings.showGuides === false;
        persist();
        setGuidesVisible(true);
        renderSafety();
        setStatus(`${t('safeArea')}: ${state.settings.showGuides === false ? t('off') : (state.settings.safeArea || 5) + '%'}`, 'ok');
      });
    }

    const themeBtn = $('#btnTheme');
    if (themeBtn) {
      themeBtn.addEventListener('click', () => {
        state.theme = state.theme === 'dark' ? 'light' : 'dark';
        document.body.dataset.theme = state.theme;
        persist(); renderSafety();
      });
    }
    renderSafety();
  }

  /* ------------------------------------------------------- saved link shelf */
  function ensureShelf() {
    if (!Array.isArray(state.linkShelf)) state.linkShelf = [];
    return state.linkShelf;
  }

  function shelfSectionHtml(layer) {
    if (layer.type !== 'web') return '';
    const shelf = ensureShelf();
    const chips = shelf.length
      ? shelf.map((item) => `
        <span class="shelf-chip ${item.url === layer.url ? 'active' : ''}">
          <button data-shelf-use="${item.id}" title="${escapeHtml(item.url)}">${escapeHtml(item.name)}</button>
          <button class="shelf-x" data-shelf-del="${item.id}" title="${t('remove')}">
            <svg class="ico"><use href="#i-x"/></svg>
          </button>
        </span>`).join('')
      : `<p class="hint">${t('shelfEmpty')}</p>`;
    return `<div class="insp-section">
      <h3>${t('linkShelf')}</h3>
      <div class="shelf-row">${chips}</div>
      <button class="btn" data-shelf-save style="margin-top:6px">
        <svg class="ico"><use href="#i-star"/></svg>${t('shelfSave')}</button>
      <p class="hint">${t('shelfHint')}</p>
    </div>`;
  }

  /* ------------------------------------------------------------ undo / redo */
  const HISTORY_LIMIT = 60;
  let history = [];
  let historyIndex = -1;
  let restoring = false;

  function snapshot() {
    try {
      return JSON.stringify(state);
    } catch (e) {
      return null;
    }
  }

  function pushHistory() {
    if (restoring) return;
    const snap = snapshot();
    if (!snap || history[historyIndex] === snap) return;
    history = history.slice(0, historyIndex + 1);
    history.push(snap);
    if (history.length > HISTORY_LIMIT) history.shift();
    historyIndex = history.length - 1;
    renderHistoryButtons();
  }

  function renderHistoryButtons() {
    const undoBtn = $('#btnUndo');
    const redoBtn = $('#btnRedo');
    if (undoBtn) undoBtn.disabled = historyIndex <= 0;
    if (redoBtn) redoBtn.disabled = historyIndex >= history.length - 1;
  }

  function applySnapshot(snap) {
    let parsed = null;
    try {
      parsed = JSON.parse(snap);
    } catch (e) {
      return;
    }
    if (!parsed) return;
    restoring = true;
    Object.keys(state).forEach((k) => { if (!(k in parsed)) delete state[k]; });
    Object.assign(state, parsed);
    selectedLayerId = state.scenes.some((sc) => (sc.layers || []).some((l) => l.id === selectedLayerId))
      ? selectedLayerId : null;
    persist();
    renderHeader(); renderScenes(); renderSceneStrip(); renderScreenBar(); renderOutputs();
    renderLayers(); renderInspector(); renderOverlayBar(); renderMacros();
    renderFavourites(); renderStingerSelect(); renderMixer();
    syncPreview(true);
    restoring = false;
  }

  function undo() {
    if (historyIndex <= 0) { setStatus(t('nothingToUndo'), 'warn'); return; }
    historyIndex -= 1;
    applySnapshot(history[historyIndex]);
    renderHistoryButtons();
    setStatus(t('undo'), 'ok');
  }

  function redo() {
    if (historyIndex >= history.length - 1) { setStatus(t('nothingToRedo'), 'warn'); return; }
    historyIndex += 1;
    applySnapshot(history[historyIndex]);
    renderHistoryButtons();
    setStatus(t('redo'), 'ok');
  }

  function bindHistory() {
    const undoBtn = $('#btnUndo');
    const redoBtn = $('#btnRedo');
    if (undoBtn) undoBtn.addEventListener('click', undo);
    if (redoBtn) redoBtn.addEventListener('click', redo);
    document.addEventListener('keydown', (e) => {
      const mod = e.ctrlKey || e.metaKey;
      if (!mod) return;
      const tag = (e.target && e.target.tagName) || '';
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.key === 'z' || e.key === 'Z') {
        e.preventDefault();
        if (e.shiftKey) redo(); else undo();
      } else if (e.key === 'y' || e.key === 'Y') {
        e.preventDefault();
        redo();
      }
    });
    renderHistoryButtons();
  }

  function persist() {
    if (saveTimer) clearTimeout(saveTimer);
    if (!restoring) pushHistory();
    saveTimer = setTimeout(() => {
      const plain = JSON.parse(JSON.stringify(state));
      try {
        if (bridge) bridge.saveState(plain);
        else localStorage.setItem(LS_KEY, JSON.stringify(plain));
        setStatus(t('saved'), 'ok');
      } catch (err) {
        setStatus('Save failed', 'warn');
      }
    }, 180);
  }

  function setStatus(text, kind) {
    const el = $('#statusText');
    const dot = $('.status-item .dot');
    if (el) el.textContent = text;
    if (dot) dot.className = `dot ${kind === 'warn' ? 'warn' : 'ok'}`;
    if (statusTimer) clearTimeout(statusTimer);
    statusTimer = setTimeout(() => {
      if (el) el.textContent = t('saved');
    }, 2600);
  }

  function toast(msg) {
    let el = $('.toast');
    if (!el) {
      el = document.createElement('div');
      el.className = 'toast';
      document.body.appendChild(el);
    }
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(el._t);
    el._t = setTimeout(() => el.classList.remove('show'), 2000);
  }

  /* ------------------------------------------------------------------ *
   * State helpers
   * ------------------------------------------------------------------ */
  const currentScene = () => state.scenes.find((s) => s.id === state.activeSceneId) || state.scenes[0];
  const selectedLayer = () => {
    const sc = currentScene();
    return sc ? sc.layers.find((l) => l.id === selectedLayerId) : null;
  };
  const programScreen = () => state.screens.find((s) => s.id === selectedOutputId) || state.screens[0] || null;

  // four overlay channels, always present in the show file
  function ensureOverlays() {
    if (!Array.isArray(state.overlays)) state.overlays = [];
    for (let i = state.overlays.length; i < 4; i += 1) {
      state.overlays.push({ id: uid('ov'), name: `${t('overlays')} ${i + 1}`, sceneId: null, active: false, duration: 0.35 });
    }
    state.overlays = state.overlays.slice(0, 4);
    return state.overlays;
  }

  function overlayList() {
    return ensureOverlays().map((ov) => ({
      scene: state.scenes.find((sc) => sc.id === ov.sceneId),
      active: !!ov.active,
      duration: ov.duration
    })).filter((o) => o.scene);
  }

  function renderOverlayBar() {
    const row = $('#overlayRow');
    if (!row) return;
    const overlays = ensureOverlays();
    row.innerHTML = overlays.map((ov) => {
      const on = !!ov.active && !!ov.sceneId;
      return `
      <div class="ov-card ${on ? 'on' : ''}" data-ov="${ov.id}">
        <button class="ov-power" data-ov-act="toggle" title="${t('overlayTake')}">${on ? 'ON' : 'OFF'}</button>
        <div class="ov-meta">
          <b>${escapeHtml(ov.name)}</b>
          <select data-ov-act="scene">
            <option value="">${t('overlayNone')}</option>
            ${state.scenes.map((sc) => `<option value="${sc.id}" ${sc.id === ov.sceneId ? 'selected' : ''}>${escapeHtml(sc.name)}</option>`).join('')}
          </select>
        </div>
      </div>`;
    }).join('');
  }

  function bindOverlayBar() {
    const row = $('#overlayRow');
    if (!row || row.dataset.bound) return;
    row.dataset.bound = '1';
    row.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-ov-act="toggle"]');
      if (!btn) return;
      const card = btn.closest('[data-ov]');
      const ov = ensureOverlays().find((o) => o.id === card.dataset.ov);
      if (!ov) return;
      if (!ov.sceneId) { setStatus(t('overlayNone'), 'warn'); return; }
      ov.active = !ov.active;
      persist(); renderOverlayBar(); syncPreview(false);
      setStatus(`${ov.name} ${ov.active ? 'ON' : 'OFF'}`, 'ok');
    });
    row.addEventListener('change', (e) => {
      const sel = e.target.closest('[data-ov-act="scene"]');
      if (!sel) return;
      const card = sel.closest('[data-ov]');
      const ov = ensureOverlays().find((o) => o.id === card.dataset.ov);
      if (!ov) return;
      ov.sceneId = sel.value || null;
      if (!ov.sceneId) ov.active = false;
      persist(); renderOverlayBar(); syncPreview(false);
    });
  }

  function syncPreview(force, transition) {
    if (!previewComp) return;
    const scene = currentScene();
    if (force || previewComp.scene !== scene) {
      LW.resetRuntime(scene);
      previewComp.setScene(scene, transition ? { transition } : undefined);
    }
    previewComp.setOptions({
      blackout: !!state.blackout,
      freeze: !!state.freeze,
      brightness: 1,
      capture: captureAllowed()
    });
    previewComp.setOverlays(overlayList());
    previewComp.setStinger(stingerScene());
    const screen = programScreen();
    const cw = (screen && screen.contentW) || 1920;
    const ch = (screen && screen.contentH) || 1080;
    // render at (at most) 1600 px wide, then fit the element to the available box
    const scale = Math.min(1, 1600 / cw);
    previewComp.resize(Math.round(cw * scale), Math.round(ch * scale));
    fitPreviewElement(cw, ch);
    const tag = $('#previewTag');
    if (tag) tag.textContent = `${cw} × ${ch}`;
    requestAnimationFrame(() => {
      positionGuides();
      updateSelectionBox();
    });
  }

  /** Scale the canvas element so any content aspect fills the preview box. */
  function fitPreviewElement(cw, ch) {
    const wrap = $('#previewWrap');
    const canvas = $('#preview');
    if (!wrap || !canvas || wrap.hidden) return;
    const pad = 28;
    const boxW = Math.max(120, wrap.clientWidth - pad);
    const boxH = Math.max(80, wrap.clientHeight - pad);
    const ar = cw / ch;
    let w = boxW;
    let h = w / ar;
    if (h > boxH) {
      h = boxH;
      w = h * ar;
    }
    canvas.style.width = `${Math.round(w)}px`;
    canvas.style.height = `${Math.round(h)}px`;
  }

  /** keep the safe-area guides glued to the live preview canvas */
  function positionGuides() {
    const wrap = $('#previewWrap');
    const canvas = $('#preview');
    const g = $('#guides');
    if (!wrap || !canvas || !g) return;
    const wr = wrap.getBoundingClientRect();
    const cr = canvas.getBoundingClientRect();
    if (!cr.width || !cr.height) return;
    g.style.left = `${cr.left - wr.left}px`;
    g.style.top = `${cr.top - wr.top}px`;
    g.style.width = `${cr.width}px`;
    g.style.height = `${cr.height}px`;
  }

  /* ------------------------------------------------------------------ *
   * Rendering
   * ------------------------------------------------------------------ */
  function renderAll() {
    renderOutputs();
    renderScenes();
    renderPlaylist();
    renderLayers();
    renderInspector();
    renderHeader();
    renderStatus();
    renderConnect();
    applyCameraGate();
    renderPvw();
    renderMultiview();
    renderMedia();
    renderMediaStrip();
    renderScreenBar();
    renderSceneStrip();
    renderDual();
    updateSelectionBox();
    syncPreview(false);
    setGuidesVisible(true);
  }

  function renderHeader() {
    const sc = currentScene();
    $('#programName').textContent = sc ? sc.name : '—';
    $('#btnBlackout').classList.toggle('active', !!state.blackout);
    $('#btnFreeze').classList.toggle('active', !!state.freeze);
    $('#programChip').style.opacity = state.blackout ? 0.5 : 1;
  }

  function renderStatus() {
    const dc = $('#displayCount');
    if (dc) dc.textContent = t('displaysFound', { n: displays.length });
  }

  function setGuidesVisible(v) {
    const g = $('#guides');
    if (g) g.classList.toggle('on', !!v && state.settings.showGuides !== false);
  }

  /* ---------------------------------------------------------------- outputs */
  function renderOutputs() {
    const list = $('#outputList');
    if (!list) return;
    if (!state.screens.length) {
      list.innerHTML = `<div class="empty-state" data-i18n="noOutputs">${t('noOutputs')}</div>`;
    } else {
      list.innerHTML = state.screens.map((s) => outputCard(s)).join('');
    }
    const hint = $('#displayHint');
    if (hint) {
      hint.textContent = displays.length > 1 ? '' : t('singleDisplay');
      hint.style.display = displays.length > 1 ? 'none' : 'block';
    }
  }

  function outputCard(s) {
    const on = !!s.enabled;
    const st = outputStateOf(s);
    const selected = s.id === selectedOutputId;
    const adv = advOpen.has(s.id);
    const preset = CONTENT_PRESETS.includes(`${s.contentW}x${s.contentH}`) ? `${s.contentW}x${s.contentH}` : 'custom';
    const displayOpts = displays.map((d, i) => {
      const label = `${t('display')} ${i + 1} · ${d.size || ''}${d.primary ? ' *' : ''}`;
      return `<option value="${d.id}" ${sameId(d.id, s.displayId) ? 'selected' : ''}>${escapeHtml(label)}</option>`;
    }).join('');
    const sceneOpts = [`<option value="" ${s.sceneMode === 'program' ? 'selected' : ''}>${t('followProgram')}</option>`]
      .concat(state.scenes.map((sc) => `<option value="${sc.id}" ${s.sceneMode === 'scene' && s.sceneId === sc.id ? 'selected' : ''}>${escapeHtml(sc.name)}</option>`))
      .join('');
    const net = s.network || {};
    return `
      <div class="output-card ${on ? 'on' : ''} ${st === 'live' ? 'live' : ''} ${selected ? 'selected' : ''}" data-output="${s.id}">
        <div class="oc-head">
          <span class="dot"></span>
          <input class="oc-name" data-act="name" value="${escapeHtml(s.name)}" spellcheck="false" />
          <button class="btn mini ${on ? 'primary' : 'ghost'}" data-act="toggle">${on ? 'ON' : 'OFF'}</button>
        </div>
        <div class="oc-status ${st}"><span class="oc-status-dot"></span>${escapeHtml(statusLine(s))}</div>
        <div class="oc-quick">
          <button class="btn mini ghost" data-act="wiz">
            <svg class="ico"><use href="#i-monitor"/></svg><span>${t('connectLed')}</span>
          </button>
          <button class="btn mini ghost ${s.testPattern ? 'active' : ''}" data-act="test">
            <svg class="ico"><use href="#i-target"/></svg><span>${t('testPattern')}</span>
          </button>
        </div>
        <button class="oc-more" data-act="adv">
          <span>${t('advanced')}</span>
          <svg class="ico"><use href="#${adv ? 'i-up' : 'i-down'}"/></svg>
        </button>
        <div class="oc-adv" ${adv ? '' : 'hidden'}>
          <div class="row"><label>${t('display')}</label>
            <select data-act="display">${displayOpts}</select>
          </div>
          <div class="row"><label>${t('content')}</label>
            <select data-act="preset">
              ${CONTENT_PRESETS.map((p) => `<option value="${p}" ${p === preset ? 'selected' : ''}>${p === 'custom' ? t('custom') : p.replace('x', ' x ')}</option>`).join('')}
            </select>
          </div>
          ${preset === 'custom' ? `
          <div class="row"><label>W / H</label>
            <div style="display:flex;gap:6px">
              <input type="number" data-act="cw" value="${s.contentW}" min="8" max="16384" />
              <input type="number" data-act="ch" value="${s.contentH}" min="8" max="8192" />
            </div>
          </div>` : ''}
          <div class="row"><label>${t('scaling')}</label>
            <select data-act="scaling">
              <option value="fit" ${s.scaling === 'fit' ? 'selected' : ''}>${t('fit')}</option>
              <option value="fill" ${s.scaling === 'fill' || s.scaling === 'cover' ? 'selected' : ''}>${t('fill')}</option>
              <option value="stretch" ${s.scaling === 'stretch' ? 'selected' : ''}>${t('stretch')}</option>
              <option value="pixel" ${s.scaling === 'pixel' ? 'selected' : ''}>${t('pixelPerfect')}</option>
            </select>
          </div>
          <div class="row"><label>${t('scene')}</label>
            <select data-act="scene">${sceneOpts}</select>
          </div>
          <div class="row"><label>${t('brightness')}</label>
            <input type="range" data-act="brightness" min="0" max="1" step="0.01" value="${s.brightness}" />
          </div>
          <div class="oc-actions">
            <button class="btn mini" data-act="identify"><svg class="ico"><use href="#i-target"/></svg>${t('identify')}</button>
            <button class="btn mini" data-act="net"><svg class="ico"><use href="#i-globe"/></svg>${t('networkOutput')}</button>
          </div>
          <div class="net-panel" data-net="${s.id}" style="display:none;margin-top:8px;padding-top:8px;border-top:1px dashed var(--orange-200)">
            <label class="check"><input type="checkbox" data-net-act="enabled" ${net.enabled ? 'checked' : ''}/><span>${t('netEnable')}</span></label>
            <div class="row"><label>${t('protocol')}</label>
              <select data-net-act="protocol">
                <option value="ddp" ${net.protocol === 'ddp' ? 'selected' : ''}>DDP</option>
                <option value="artnet" ${net.protocol === 'artnet' ? 'selected' : ''}>Art-Net</option>
              </select>
            </div>
            <div class="row"><label>${t('host')}</label><input type="text" data-net-act="host" value="${escapeHtml(net.host || '')}" /></div>
            <div class="row"><label>${t('port')}</label><input type="number" data-net-act="port" value="${net.port || 4048}" /></div>
            <div class="row"><label>${t('netSize')}</label>
              <div style="display:flex;gap:6px">
                <input type="number" data-net-act="width" value="${net.width}" min="8" max="1024" />
                <input type="number" data-net-act="height" value="${net.height}" min="8" max="1024" />
              </div>
            </div>
            <div class="row"><label>${t('netFps')}</label><input type="number" data-net-act="fps" value="${net.fps}" min="1" max="60" /></div>
            <p class="hint">${t('netHint')}</p>
          </div>
        </div>
      </div>`;
  }

  function bindOutputs() {
    const list = $('#outputList');
    list.addEventListener('click', (e) => {
      const card = e.target.closest('[data-output]');
      if (!card) return;
      const s = state.screens.find((x) => x.id === card.dataset.output);
      if (!s) return;
      const act = (e.target.closest('[data-act]') || {}).dataset;
      selectedOutputId = s.id;
      if (!act || !act.act) {
        renderOutputs();
        syncPreview(false);
        return;
      }
      if (act.act === 'toggle') {
        toggleLed(s.id);
      } else if (act.act === 'test') {
        setTestPattern(s.id, !s.testPattern);
      } else if (act.act === 'wiz') {
        openConnectWizard();
      } else if (act.act === 'adv') {
        if (advOpen.has(s.id)) advOpen.delete(s.id);
        else advOpen.add(s.id);
        renderOutputs();
      } else if (act.act === 'identify') {
        if (bridge) bridge.identify(s.id);
        toast(`${t('identify')}: ${s.name}`);
      } else if (act.act === 'net') {
        const panel = card.querySelector('[data-net]');
        const visible = panel.style.display !== 'none';
        panel.style.display = visible ? 'none' : 'block';
      } else {
        selectedOutputId = s.id;
        renderOutputs();
        syncPreview(false);
      }
    });

    list.addEventListener('change', (e) => {
      const card = e.target.closest('[data-output]');
      if (!card) return;
      const s = state.screens.find((x) => x.id === card.dataset.output);
      if (!s) return;
      const act = e.target.dataset.act;
      const netAct = e.target.dataset.netAct;
      const val = e.target.value;
      if (netAct) {
        s.network = s.network || {};
        if (netAct === 'enabled') s.network.enabled = e.target.checked;
        else if (['port', 'width', 'height', 'fps'].includes(netAct)) s.network[netAct] = Number(val);
        else s.network[netAct] = val;
        if (netAct === 'protocol') s.network.port = val === 'artnet' ? 6454 : 4048;
        persist();
        renderOutputs();
        return;
      }
      if (act === 'display') s.displayId = Number(val) || val;
      else if (act === 'preset') {
        if (val === 'custom') { /* keep current size, reveal inputs */ }
        else {
          const [w, h] = val.split('x').map(Number);
          s.contentW = w;
          s.contentH = h;
        }
      } else if (act === 'cw') s.contentW = Math.max(8, Number(val) || 8);
      else if (act === 'ch') s.contentH = Math.max(8, Number(val) || 8);
      else if (act === 'scaling') s.scaling = val;
      else if (act === 'scene') {
        if (val === '') { s.sceneMode = 'program'; s.sceneId = null; }
        else { s.sceneMode = 'scene'; s.sceneId = val; }
      }
      persist();
      renderOutputs();
      syncPreview(false);
    });

    list.addEventListener('input', (e) => {
      const card = e.target.closest('[data-output]');
      if (!card) return;
      const s = state.screens.find((x) => x.id === card.dataset.output);
      if (!s) return;
      const act = e.target.dataset.act;
      if (act === 'name') {
        s.name = e.target.value;
        persist();
      } else if (act === 'brightness') {
        s.brightness = Number(e.target.value);
        persist();
      }
    });
  }

  /* ----------------------------------------------------------------- scenes */
  function renderScenes() {
    setTimeout(renderOverlayBar, 0);
    setTimeout(() => { renderFavourites(); renderStingerSelect(); }, 0);
    const list = $('#sceneList');
    if (!list) return;
    list.innerHTML = state.scenes.map((sc, i) => `
      <div class="scene-item ${sc.id === state.activeSceneId ? 'active is-live' : ''} ${sc.id === state.previewSceneId ? 'is-preview' : ''}" data-scene="${sc.id}">
        <span class="sc-index">${i + 1}</span>
        <div class="sc-meta">
          <div class="sc-name">${escapeHtml(sc.name)}</div>
          <div class="sc-sub">${sc.layers.length} ${t('layers').toLowerCase()}</div>
        </div>
        <div class="sc-actions">
          <button data-sc-act="program" title="${t('assignProgram')}"><svg class="ico"><use href="#i-play"/></svg></button>
          <button data-sc-act="preview" title="${t('previewBus')}"><svg class="ico"><use href="#i-target"/></svg></button>
          <button data-sc-act="dup" title="${t('duplicateScene')}"><svg class="ico"><use href="#i-copy"/></svg></button>
          <button data-sc-act="rename" title="${t('renameScene')}"><svg class="ico"><use href="#i-text"/></svg></button>
          <button data-sc-act="del" title="${t('deleteScene')}"><svg class="ico"><use href="#i-trash"/></svg></button>
        </div>
      </div>`).join('');
  }

  function recallScene(id, transition) {
    if (!state.scenes.find((s) => s.id === id)) return;
    const tr = transition === undefined ? state.settings.transition : transition;
    state.activeSceneId = id;
    state.transition = tr && tr.duration > 0 ? { type: tr.type, duration: tr.duration } : null;
    selectedLayerId = (currentScene().layers[0] || {}).id || null;
    persist();
    renderScenes();
    renderPlaylist();
    renderLayers();
    renderInspector();
    renderHeader();
    syncPreview(true, state.transition);
  }

  function bindScenes() {
    const list = $('#sceneList');
    list.addEventListener('click', async (e) => {
      const item = e.target.closest('[data-scene]');
      if (!item) return;
      const id = item.dataset.scene;
      const actEl = e.target.closest('[data-sc-act]');
      const act = actEl ? actEl.dataset.scAct : null;
      const sc = state.scenes.find((s) => s.id === id);
      if (!sc) return;
      if (!act) { setPreview(id); return; }
      if (act === 'program') { recallScene(id); return; }
      if (act === 'preview') { setPreview(id); return; }
      if (act === 'dup') {
        const copy = JSON.parse(JSON.stringify(sc));
        copy.id = uid('scene');
        copy.name = `${sc.name} copy`;
        copy.layers.forEach((l) => { l.id = uid('layer'); });
        state.scenes.push(copy);
        persist(); renderScenes(); renderLayers(); renderInspector();
      } else if (act === 'rename') {
        const name = await askText(t('renameScene'), sc.name);
        if (name) { sc.name = name; persist(); renderScenes(); renderHeader(); }
      } else if (act === 'del') {
        if (state.scenes.length === 1) { toast('Keep at least one scene'); return; }
        const ok = await confirmDialog(t('confirmDeleteScene'));
        if (!ok) return;
        state.scenes = state.scenes.filter((s) => s.id !== id);
        if (state.activeSceneId === id) state.activeSceneId = state.scenes[0].id;
        selectedLayerId = (currentScene().layers[0] || {}).id || null;
        persist(); renderAll();
      }
    });
  }

  /* ---------------------------------------------------------- preview bus */
  function setPreview(id) {
    if (!state.scenes.find((sc) => sc.id === id)) return;
    state.previewSceneId = id;
    persist();
    renderScenes();
    renderPvw();
  }

  function renderPvw() {
    const sc = state.scenes.find((x) => x.id === state.previewSceneId) || null;
    const nameEl = $('#pvwName');
    if (nameEl) nameEl.textContent = sc ? sc.name : '—';
    if (!pvwComp) return;
    if (pvwComp.scene !== sc) pvwComp.setScene(sc);
    pvwComp.setOptions({ blackout: false, freeze: !!state.freeze, brightness: 1, capture: captureAllowed() });
  }

  function take() {
    const id = state.previewSceneId;
    if (!id) return;
    const type = ($('#takeTransition') || {}).value || state.settings.transition.type;
    recallScene(id, { type, duration: state.settings.transition.duration });
    toast(`${t('programBus')}: ${(state.scenes.find((x) => x.id === id) || {}).name || ''}`);
  }

  function bindPvw() {
    const btn = $('#btnTake');
    if (!btn) return;
    const sel = $('#takeTransition');
    if (sel) {
      sel.innerHTML = LW.scenes.TRANSITIONS
        .map((k) => `<option value="${k}" ${state.settings.transition.type === k ? 'selected' : ''}>${t(cueTransitionLabel(k))}</option>`)
        .join('');
      sel.onchange = () => {
        state.settings.transition.type = sel.value;
        persist(); renderFavourites();
      };
    }
    btn.addEventListener('click', take);
    renderPvw();
  }

  /* ----------------------------------------------------- on-screen editing */
  let drag = null;

  function screenRect() {
    const canvas = $('#preview');
    if (!canvas) return null;
    const r = canvas.getBoundingClientRect();
    if (!r.width || !r.height) return null;
    return r;
  }

  // every layer under the pointer, top-most first
  function layersAt(px, py) {
    const scene = currentScene();
    if (!scene) return [];
    const out = [];
    for (let i = scene.layers.length - 1; i >= 0; i -= 1) {
      const l = scene.layers[i];
      if (l.visible === false) continue;
      const x = l.x || 0;
      const y = l.y || 0;
      const w = l.w == null ? 1 : l.w;
      const h = l.h == null ? 1 : l.h;
      if (px >= x && px <= x + w && py >= y && py <= y + h) out.push(l);
    }
    return out;
  }

  function layerAt(px, py) {
    return layersAt(px, py)[0] || null;
  }

  function syncWebPreview() {
    if (!webOverlay) return;
    const scene = (previewComp && previewComp.scene) || currentScene();
    webOverlay.setHidden(!!state.blackout || state.layout === 'dual');
    webOverlay.sync(scene ? scene.layers : [], !state.blackout);
  }

  function updateSelectionBox() {
    syncWebPreview();
    const box = $('#selBox');
    const tip = $('#selTip');
    const overlay = $('#stageOverlay');
    const layer = selectedLayer();
    const rect = screenRect();
    const simple = state.layout !== 'dual';
    if (!box || !overlay) return;
    if (!layer || !rect || !simple) {
      if (box) box.hidden = true;
      if (tip) tip.hidden = true;
      return;
    }
    const orect = overlay.getBoundingClientRect();
    const x = (layer.x || 0) * rect.width + (rect.left - orect.left);
    const y = (layer.y || 0) * rect.height + (rect.top - orect.top);
    box.hidden = false;
    box.style.left = `${x}px`;
    box.style.top = `${y}px`;
    box.style.width = `${(layer.w == null ? 1 : layer.w) * rect.width}px`;
    box.style.height = `${(layer.h == null ? 1 : layer.h) * rect.height}px`;
    if (tip) {
      tip.hidden = false;
      tip.textContent = `${Math.round((layer.w || 0) * 100)}% × ${Math.round((layer.h || 0) * 100)}%`;
      tip.style.left = `${x + ((layer.w || 0) * rect.width) / 2}px`;
      tip.style.top = `${y}px`;
    }
  }

  function clamp(v, lo, hi) {
    return Math.min(hi, Math.max(lo, v));
  }

  function applyDrag(e) {
    if (!drag) return;
    const rect = drag.rect;
    const l = drag.layer;
    const dx = (e.clientX - drag.startX) / rect.width;
    const dy = (e.clientY - drag.startY) / rect.height;
    const o = drag.orig;

    if (drag.mode === 'move') {
      let nx = clamp(o.x + dx, -o.w + 0.05, 1 - 0.05);
      let ny = clamp(o.y + dy, -o.h + 0.05, 1 - 0.05);
      // light snapping to the frame edges and centre
      [0, 0.5 - o.w / 2, 1 - o.w].forEach((snap) => {
        if (Math.abs(nx - snap) < 0.012) nx = snap;
      });
      [0, 0.5 - o.h / 2, 1 - o.h].forEach((snap) => {
        if (Math.abs(ny - snap) < 0.012) ny = snap;
      });
      l.x = nx;
      l.y = ny;
    } else {
      const h = drag.handle;
      let x = o.x;
      let y = o.y;
      let w = o.w;
      let hh = o.h;
      if (h.indexOf('w') >= 0) {
        x = clamp(o.x + dx, o.x + o.w - 1, o.x + o.w - 0.02);
        w = o.w + (o.x - x);
      }
      if (h.indexOf('e') >= 0) w = clamp(o.w + dx, 0.02, 1 - o.x);
      if (h.indexOf('n') >= 0) {
        y = clamp(o.y + dy, o.y + o.h - 1, o.y + o.h - 0.02);
        hh = o.h + (o.y - y);
      }
      if (h.indexOf('s') >= 0) hh = clamp(o.h + dy, 0.02, 1 - o.y);

      if (e.shiftKey && o.w > 0 && o.h > 0) {
        const ratio = o.w / o.h;
        if (Math.abs(w / Math.max(hh, 0.001) - ratio) > 0.001) {
          if (h.length === 2) hh = w / ratio;
        }
      }
      l.x = x;
      l.y = y;
      l.w = w;
      l.h = hh;
    }

    updateSelectionBox();
    renderInspectorValuesOnly();
  }

  function renderInspectorValuesOnly() {
    const layer = selectedLayer();
    if (!layer) return;
    ['x', 'y', 'w', 'h'].forEach((key) => {
      const el = document.querySelector(`#inspector [data-key="${key}"]`);
      if (!el) return;
      const val = layer[key] == null ? 0 : layer[key];
      el.value = String(Math.round(val * 1000) / 10);
      const label = el.parentElement && el.parentElement.querySelector('.insp-val');
      if (label) label.textContent = `${Math.round(val * 100)}%`;
    });
  }

  function endDrag() {
    if (!drag) return;
    drag = null;
    window.removeEventListener('pointermove', applyDrag);
    persist();
    renderLayers();
    renderInspector();
    updateSelectionBox();
  }

  function bindStageEditing() {
    const canvas = $('#preview');
    const box = $('#selBox');
    if (!canvas || !box) return;

    const startDrag = (mode, e, handle) => {
      const guard = selectedLayer();
      if (guard && guard.locked) { setStatus(t('layerLocked'), 'warn'); return; }
      const layer = selectedLayer();
      const rect = screenRect();
      if (!layer || !rect) return;
      drag = {
        mode,
        handle: handle || '',
        layer,
        startX: e.clientX,
        startY: e.clientY,
        rect,
        orig: { x: layer.x || 0, y: layer.y || 0, w: layer.w == null ? 1 : layer.w, h: layer.h == null ? 1 : layer.h }
      };
      window.addEventListener('pointermove', applyDrag);
      window.addEventListener('pointerup', endDrag, { once: true });
      e.preventDefault();
    };

    canvas.addEventListener('pointerdown', (e) => {
      if (state.deskLocked) return;
      if (state.layout === 'dual' || e.button !== 0) return;
      const rect = screenRect();
      if (!rect) return;
      const px = (e.clientX - rect.left) / rect.width;
      const py = (e.clientY - rect.top) / rect.height;
      // Alt-click walks down the stack: the only reliable way to reach a layer
      // that is completely covered by another one
      if (e.altKey) {
        const stack = layersAt(px, py);
        if (stack.length) {
          const at = stack.findIndex((l) => l.id === selectedLayerId);
          const next = stack[(at + 1) % stack.length];
          selectedLayerId = next.id;
          renderLayers(); renderInspector(); updateSelectionBox();
          setStatus(`${t('pickedLayer')}: ${next.name || t(TYPE_LABEL[next.type] || 'layers')}`, 'ok');
          e.preventDefault();
          return;
        }
      }
      const hit = layerAt(px, py);
      // a pinned layer absorbs the click instead of passing it down, so nothing
      // underneath it can be dragged by accident
      if (hit && hit.locked) {
        selectedLayerId = hit.id;
        renderLayers(); renderInspector(); updateSelectionBox();
        setStatus(t('layerLocked'), 'warn');
        e.preventDefault();
        return;
      }
      if (!hit) {
        selectedLayerId = null;
        renderLayers();
        renderInspector();
        updateSelectionBox();
        return;
      }
      if (selectedLayerId !== hit.id) {
        selectedLayerId = hit.id;
        renderLayers();
        renderInspector();
      }
      updateSelectionBox();
      startDrag('move', e);
    });

    box.addEventListener('pointerdown', (e) => {
      const handle = e.target.closest('[data-handle]');
      if (!handle) return;
      e.stopPropagation();
      startDrag('resize', e, handle.dataset.handle);
    });

    // double-click fills the frame with the selected layer
    canvas.addEventListener('dblclick', (e) => {
      const rect = screenRect();
      const layer = selectedLayer();
      if (!rect || !layer) return;
      const px = (e.clientX - rect.left) / rect.width;
      const py = (e.clientY - rect.top) / rect.height;
      if (layerAt(px, py) !== layer) return;
      layer.x = 0;
      layer.y = 0;
      layer.w = 1;
      layer.h = 1;
      persist();
      renderLayers();
      renderInspector();
      updateSelectionBox();
      setStatus(t('dragHintLayer'), 'ok');
    });

    // arrow keys nudge, shift = bigger steps
    document.addEventListener('keydown', (e) => {
      if (state.deskLocked) return;
      const layer = selectedLayer();
      if (!layer) return;
      const tag = (e.target && e.target.tagName) || '';
      if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;
      const step = e.shiftKey ? 0.05 : 0.01;
      let handled = true;
      if (e.key === 'ArrowLeft') layer.x = clamp((layer.x || 0) - step, 0, 1 - (layer.w || 0));
      else if (e.key === 'ArrowRight') layer.x = clamp((layer.x || 0) + step, 0, 1 - (layer.w || 0));
      else if (e.key === 'ArrowUp') layer.y = clamp((layer.y || 0) - step, 0, 1 - (layer.h || 0));
      else if (e.key === 'ArrowDown') layer.y = clamp((layer.y || 0) + step, 0, 1 - (layer.h || 0));
      else handled = false;
      if (!handled) return;
      e.preventDefault();
      persist();
      updateSelectionBox();
      renderInspectorValuesOnly();
    });

    window.addEventListener('resize', updateSelectionBox);
    let fitTimer = null;
    window.addEventListener('resize', () => {
      clearTimeout(fitTimer);
      fitTimer = setTimeout(() => syncPreview(false), 120);
    });
  }

  /* --------------------------------------------------------- screen size */
  function screenTarget() {
    return state.screens.find((x) => x.id === selectedOutputId) || programScreen() || state.screens[0] || null;
  }

  function openSizePop() {
    const pop = $('#sizePop');
    if (!pop) return;
    const screen = screenTarget();
    if (!screen) return;
    const presetSel = $('#sizePreset');
    if (presetSel) {
      const cur = `${screen.contentW}x${screen.contentH}`;
      presetSel.innerHTML = CONTENT_PRESETS
        .map((p) => `<option value="${p}" ${p === cur ? 'selected' : ''}>${p === 'custom' ? t('custom') : p.replace('x', ' × ')}</option>`)
        .join('');
      if (!CONTENT_PRESETS.includes(cur)) presetSel.value = 'custom';
    }
    const w = $('#sizeW');
    const h = $('#sizeH');
    if (w) w.value = screen.contentW;
    if (h) h.value = screen.contentH;
    const scale = $('#sizeScaling');
    if (scale) scale.value = screen.scaling || 'fit';
    const name = $('#sizePopName');
    if (name) name.textContent = screen.name || '';
    pop.hidden = false;
    updateSelectionBox();
  }

  function applyScreenSize() {
    const screen = screenTarget();
    if (!screen) return;
    const w = Math.max(8, Math.min(16384, Number($('#sizeW').value) || 8));
    const h = Math.max(8, Math.min(8192, Number($('#sizeH').value) || 8));
    screen.contentW = w;
    screen.contentH = h;
    const scale = $('#sizeScaling');
    if (scale) screen.scaling = scale.value;
    const presetSel = $('#sizePreset');
    if (presetSel) presetSel.value = CONTENT_PRESETS.includes(`${w}x${h}`) ? `${w}x${h}` : 'custom';
    persist();
    renderOutputs();
    syncPreview(false);
    setStatus(`${t('screenSize')}: ${w} × ${h}`, 'ok');
    setTimeout(updateSelectionBox, 60);
  }

  function bindScreenSize() {
    const btn = $('#previewTag');
    const pop = $('#sizePop');
    if (!btn || !pop) return;
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      if (pop.hidden) openSizePop();
      else pop.hidden = true;
    });
    const close = $('#sizePopClose');
    if (close) close.addEventListener('click', () => { pop.hidden = true; });
    const presetSel = $('#sizePreset');
    if (presetSel) {
      presetSel.addEventListener('change', () => {
        if (presetSel.value === 'custom') {
          $('#sizeW').focus();
          return;
        }
        const [w, h] = presetSel.value.split('x');
        $('#sizeW').value = w;
        $('#sizeH').value = h;
        applyScreenSize();
      });
    }
    ['#sizeW', '#sizeH'].forEach((sel) => {
      const el = $(sel);
      if (el) el.addEventListener('change', applyScreenSize);
    });
    const scale = $('#sizeScaling');
    if (scale) scale.addEventListener('change', applyScreenSize);
    document.addEventListener('pointerdown', (e) => {
      if (pop.hidden) return;
      if (pop.contains(e.target) || btn.contains(e.target)) return;
      pop.hidden = true;
    });
  }

  /* ------------------------------------------------------- simple workspace */
  const stripComps = new Map();

  function applyUiMode() {
    const simple = state.uiMode !== 'pro';
    document.body.dataset.ui = simple ? 'simple' : 'pro';
    const label = $('#modeLabel');
    if (label) label.textContent = simple ? t('uiSimple') : t('uiPro');
    const btn = $('#btnMode');
    if (btn) btn.classList.toggle('on', simple);
    if (!simple) setEditing(false);
    else if (mvComps && mvComps.size) mvComps.forEach((c) => c.stop());
    renderSceneStrip();
    renderMediaStrip();
  }

  function setEditing(on) {
    document.body.classList.toggle('editing', !!on);
    const inspClose = $('#inspectorClose');
    if (inspClose) inspClose.addEventListener('click', () => setEditing(false));
    const back = $('#editBackdrop');
    if (back) back.hidden = !on;
  }

  function renderSceneStrip() {
    const strip = $('#sceneStrip');
    if (!strip) return;
    if (document.body.dataset.ui !== 'simple') {
      stripComps.forEach((c) => c.stop());
      return;
    }
    const sig = state.scenes.map((sc) => sc.id + ':' + sc.name).join('|');
    if (strip.dataset.signature !== sig) {
      strip.dataset.signature = sig;
      strip.innerHTML = state.scenes
        .map((sc) => `
        <div class="sc-chip" data-strip-scene="${sc.id}" title="${escapeHtml(sc.name)}">
          <canvas></canvas>
          <div class="sc-chip-name">${escapeHtml(sc.name)}</div>
        </div>`)
        .join('');
      stripComps.forEach((c) => c.stop());
      stripComps.clear();
    }

    strip.querySelectorAll('.sc-chip').forEach((chip) => {
      chip.classList.toggle('live', chip.dataset.stripScene === state.activeSceneId);
    });

    if (!window.LW || !LW.Compositor) return;
    state.scenes.slice(0, 8).forEach((scene) => {
      const chip = strip.querySelector(`[data-strip-scene="${scene.id}"]`);
      if (!chip) return;
      const canvas = chip.querySelector('canvas');
      let comp = stripComps.get(scene.id);
      if (!comp) {
        comp = new LW.Compositor(canvas);
        comp.resize(176, 99);
        stripComps.set(scene.id, comp);
      }
      if (comp.scene !== scene) comp.setScene(scene);
      // a scene thumbnail must never switch a camera on
      comp.setOptions({ blackout: false, freeze: false, brightness: 1, capture: false });
      comp.start();
    });
    stripComps.forEach((comp, id) => {
      if (id === state.activeSceneId) return;
      if (state.scenes.slice(0, 8).some((sc) => sc.id === id)) return;
      comp.stop();
    });
  }

  function renderScreenBar() {
    const row = $('#screenRow');
    if (!row || document.body.dataset.ui !== 'simple') return;
    row.innerHTML = state.screens
      .map((sc) => {
        const opts = [`<option value="" ${sc.sceneMode !== 'scene' ? 'selected' : ''}>${t('followProgram')}</option>`]
          .concat(state.scenes.map((s2) => `<option value="${s2.id}" ${sc.sceneMode === 'scene' && sc.sceneId === s2.id ? 'selected' : ''}>${escapeHtml(s2.name)}</option>`))
          .join('');
        return `
        <div class="screen-card ${sc.enabled ? 'on' : ''}" data-screen-row="${sc.id}">
          <button class="screen-power" data-screen-act="toggle">${sc.enabled ? 'ON' : 'OFF'}</button>
          <div class="screen-meta">
            <b>${escapeHtml(sc.name)}</b>
            <span>${sc.contentW} × ${sc.contentH}</span>
          </div>
          <select data-screen-act="scene">${opts}</select>
          <select class="screen-layout" data-screen-act="layout" title="${t('layouts')}">
            ${['<option value="">' + t('layoutFollowScene') + '</option>']
              .concat(LW.layouts ? LW.layouts.list.map((l) => `<option value="${l.id}" ${sc.layoutId === l.id ? 'selected' : ''}>${t(l.title)}</option>`) : [])
              .join('')}
          </select>
        </div>`;
      })
      .join('');
  }

  function bindScreenBar() {
    const row = $('#screenRow');
    if (row) {
      row.addEventListener('click', (e) => {
        const btn = e.target.closest('[data-screen-act="toggle"]');
        if (!btn) return;
        const card = btn.closest('[data-screen-row]');
        const screen = state.screens.find((x) => x.id === card.dataset.screenRow);
        if (!screen) return;
        toggleLed(screen.id);
        syncPreview(false);
      });
      row.addEventListener('change', (e) => {
        const layoutSel = e.target.closest('[data-screen-act="layout"]');
        if (layoutSel) {
          const card = layoutSel.closest('[data-screen-row]');
          const screen = state.screens.find((x) => x.id === card.dataset.screenRow);
          if (!screen) return;
          screen.layoutId = layoutSel.value || null;
          persist(); renderScreenBar(); syncPreview(false);
          setStatus(`${screen.name} · ${layoutSel.value ? t('layoutApplied') : t('layoutFollowScene')}`, 'ok');
          return;
        }
        const sel = e.target.closest('[data-screen-act="scene"]');
        if (!sel) return;
        const card = sel.closest('[data-screen-row]');
        const screen = state.screens.find((x) => x.id === card.dataset.screenRow);
        if (!screen) return;
        if (sel.value) {
          screen.sceneMode = 'scene';
          screen.sceneId = sel.value;
        } else {
          screen.sceneMode = 'program';
          screen.sceneId = '';
        }
        persist();
        renderOutputs();
        renderScreenBar();
        setStatus(t('screenIndependent'), 'ok');
      });
    }
    const add = $('#screenAdd');
    if (add) {
      add.addEventListener('click', () => {
        const target = displays.find((d) => !state.screens.some((x) => x.displayId === d.id)) || displays[0];
        const created = makeScreen(target);
        state.screens.push(created);
        selectedOutputId = created.id;
        persist();
        renderOutputs();
        renderScreenBar();
      });
    }
  }

  function renderMediaStrip() {
    const strip = $('#mediaStrip');
    if (!strip) return;
    if (document.body.dataset.ui !== 'simple') return;
    const items = state.media.slice(0, 14);
    strip.innerHTML =
      `<div class="media-tile-add" id="stripAddMedia">
         <svg class="ico"><use href="#i-plus"/></svg><span>${t('addTile')}</span>
       </div>` +
      (items.length
        ? items.map((item) => mediaCardHtml(item, { noDelete: true, noRename: true })).join('')
        : `<div class="media-strip-empty">${t('stripEmpty')}</div>`);
  }

  function bindSimpleWorkspace() {
    const modeBtn = $('#btnMode');
    if (modeBtn) {
      modeBtn.addEventListener('click', () => {
        state.uiMode = state.uiMode === 'pro' ? 'simple' : 'pro';
        persist();
        applyUiMode();
        setStatus(state.uiMode === 'pro' ? t('uiPro') : t('uiSimple'), 'ok');
      });
    }
    const editBtn = $('#btnEdit');
    if (editBtn) editBtn.addEventListener('click', () => setEditing(!document.body.classList.contains('editing')));
    const back = $('#editBackdrop');
    if (back) back.addEventListener('click', () => setEditing(false));

    const quick = $('#quickActions');
    if (quick) {
      quick.addEventListener('click', (e) => {
        const btn = e.target.closest('[data-quick]');
        if (!btn) return;
        const type = btn.dataset.quick;
        if (type === 'image' || type === 'video') {
          pickMediaFiles({ place: true });
          return;
        }
        if (type === 'web') {
          addLayerOfType('web');
          setEditing(true);
          setStatus(t('webHint'), 'ok');
          return;
        }
        addLayerOfType(type);
        if (document.body.dataset.ui === 'simple') setEditing(true);
      });
    }

    const addScene = $('#stripAddScene');
    if (addScene) {
      addScene.addEventListener('click', () => {
        const sc = LW.scenes.createScene(`${t('newScene')} ${state.scenes.length + 1}`);
        state.scenes.push(sc);
        recallScene(sc.id);
      });
    }

    // clicking a scene chip puts it straight on air
    const strip = $('#sceneStrip');
    if (strip) {
      strip.addEventListener('click', (e) => {
        const chip = e.target.closest('[data-strip-scene]');
        if (!chip) return;
        recallScene(chip.dataset.stripScene);
      });
    }

    // media strip: click adds, drag places
    const mStrip = $('#mediaStrip');
    if (mStrip) {
      mStrip.addEventListener('click', (e) => {
        if (e.target.closest('#stripAddMedia')) {
          pickMediaFiles();
          return;
        }
        const play = e.target.closest('[data-media-play]');
        if (play) {
          playMediaNow(state.media.find((m) => m.id === play.dataset.mediaPlay));
          return;
        }
        const card = e.target.closest('[data-media]');
        if (!card) return;
        addMediaLayer(state.media.find((m) => m.id === card.dataset.media));
      });
      mStrip.addEventListener('dragstart', (e) => {
        const card = e.target.closest('[data-media]');
        if (!card) return;
        e.dataTransfer.setData('text/x-lumenwall-media', card.dataset.media);
        e.dataTransfer.setData('text/plain', `lwmedia:${card.dataset.media}`);
        e.dataTransfer.effectAllowed = 'copy';
        card.classList.add('dragging');
      });
      mStrip.addEventListener('dragend', (e) => {
        const card = e.target.closest('[data-media]');
        if (card) card.classList.remove('dragging');
      });
    }
  }

  /* ------------------------------------------------------- global drop zone */
  function bindGlobalDrop() {
    const overlay = $('#dropOverlay');
    const isFileDrag = (e) => e.dataTransfer && Array.from(e.dataTransfer.types || []).indexOf('Files') >= 0;
    const reset = () => {
      if (overlay) overlay.hidden = true;
      document.body.classList.remove('dragging-files');
    };

    window.addEventListener('dragover', (e) => {
      if (!isFileDrag(e) && !hasMediaDrag(e.dataTransfer)) return;
      e.preventDefault(); // stop Chromium from navigating to the dropped file
      if (e.dataTransfer) e.dataTransfer.dropEffect = 'copy';
      document.body.classList.add('dragging-files');
      if (overlay) overlay.hidden = false;
    });

    window.addEventListener('dragleave', (e) => {
      if (e.relatedTarget) return;
      reset();
    });

    window.addEventListener('dragend', reset);

    // bubble phase: component handlers (stage, layer row, playlist) run first and stop propagation
    window.addEventListener('drop', async (e) => {
      e.preventDefault();
      reset();
      const item = mediaFromDataTransfer(e.dataTransfer);
      if (item) {
        addMediaLayer(item);
        return;
      }
      const files = Array.from((e.dataTransfer && e.dataTransfer.files) || []);
      if (!files.length) return;
      const last = await ingestFiles(files);
      if (last) addMediaLayer(last);
    });
  }

  /* ---------------------------------------------------------- dual screens */
  function sceneByRef(ref) {
    if (ref === 'preview') {
      return state.scenes.find((sc) => sc.id === state.previewSceneId) || currentScene();
    }
    if (ref === 'program') return currentScene();
    const screen = state.screens.find((x) => x.id === ref);
    if (!screen) return currentScene();
    if (screen.sceneMode === 'scene') {
      return state.scenes.find((sc) => sc.id === screen.sceneId) || currentScene();
    }
    return currentScene();
  }

  function applyLayout() {
    const dual = state.layout === 'dual';
    const single = $('#previewWrap');
    const dualEl = $('#dualStage');
    if (single) single.hidden = dual;
    if (dualEl) dualEl.hidden = !dual;
    const btn = $('#btnLayout');
    if (btn) btn.classList.toggle('on', dual);
    if (previewComp) {
      if (dual) previewComp.stop();
      else previewComp.start();
    }
    renderDual();
  }

  function fillDualSelects(force) {
    const sig = state.screens.map((x) => x.id + x.name).join('|');
    if (!force && sig === dualSig) return;
    dualSig = sig;
    const opts = [
      `<option value="preview">${t('sourcePreview')}</option>`,
      `<option value="program">${t('sourceProgram')}</option>`
    ].concat(state.screens.map((sc) => `<option value="${sc.id}">${escapeHtml(sc.name)}</option>`)).join('');
    ['A', 'B'].forEach((k) => {
      const sel = $('#dualSel' + k);
      if (!sel) return;
      sel.innerHTML = opts;
      sel.value = k === 'A' ? state.dual.a || 'preview' : state.dual.b || 'program';
      sel.onchange = () => {
        if (k === 'A') state.dual.a = sel.value;
        else state.dual.b = sel.value;
        persist();
        renderDual();
      };
    });
  }

  function renderDual() {
    const canvasA = $('#dualCanvasA');
    const canvasB = $('#dualCanvasB');
    if (!canvasA || !canvasB) return;
    fillDualSelects(false);

    const refA = state.dual.a || 'preview';
    const refB = state.dual.b || 'program';
    const label = (ref) => (ref === 'preview' ? 'PVW' : ref === 'program' ? 'PGM' : 'OUT');
    const tagA = $('#dualTagA');
    const tagB = $('#dualTagB');
    if (tagA) { tagA.textContent = label(refA); tagA.classList.toggle('live', refA === 'program'); }
    if (tagB) { tagB.textContent = label(refB); tagB.classList.toggle('live', refB === 'program'); }

    if (!window.LW || !LW.Compositor) return;
    if (!dualComps.a) { dualComps.a = new LW.Compositor(canvasA); dualComps.a.resize(640, 360); }
    if (!dualComps.b) { dualComps.b = new LW.Compositor(canvasB); dualComps.b.resize(640, 360); }

    const sceneA = sceneByRef(refA);
    const sceneB = sceneByRef(refB);
    if (dualComps.a.scene !== sceneA) dualComps.a.setScene(sceneA);
    if (dualComps.b.scene !== sceneB) dualComps.b.setScene(sceneB);

    const programOpts = { blackout: !!state.blackout, freeze: !!state.freeze, brightness: 1 };
    dualComps.a.setOptions(refA === 'program' ? programOpts : { blackout: false, freeze: !!state.freeze, brightness: 1 });
    dualComps.b.setOptions(refB === 'program' ? programOpts : { blackout: false, freeze: !!state.freeze, brightness: 1 });

    if (state.layout === 'dual') {
      dualComps.a.start();
      dualComps.b.start();
    } else {
      dualComps.a.stop();
      dualComps.b.stop();
    }
  }

  function toggleLayout() {
    state.layout = state.layout === 'dual' ? 'single' : 'dual';
    persist();
    applyLayout();
    setStatus(t(state.layout === 'dual' ? 'layoutDual' : 'layoutSingle'), 'ok');
  }

  function swapScreens() {
    const { a, b } = state.dual;
    state.dual = { a: b, b: a };
    persist();
    fillDualSelects(true);
    renderDual();
  }

  function bindDual() {
    const btn = $('#btnLayout');
    if (btn) btn.addEventListener('click', toggleLayout);
    const swap = $('#btnSwap');
    if (swap) swap.addEventListener('click', swapScreens);
    fillDualSelects(true);
    applyLayout();
  }

  /* ---------------------------------------------------------- media library */
  const mediaSel = new Set();
  let mediaQuery = '';
  let mediaSort = 'newest';

  function fmtSize(bytes) {
    const n = Number(bytes || 0);
    if (!n) return '';
    if (n < 1024 * 1024) return `${Math.max(1, Math.round(n / 1024))} KB`;
    return `${(n / (1024 * 1024)).toFixed(1)} MB`;
  }

  function mediaBaseName(item) {
    return String(item.name || 'Media').replace(/\.[^.]+$/, '');
  }

  const SORT_MODES = () => [
    ['newest', t('sortNewest')],
    ['name', t('sortName')],
    ['type', t('sortType')]
  ];

  function visibleMedia() {
    const q = mediaQuery.trim().toLowerCase();
    let list = state.media.filter((m) => !q || String(m.name).toLowerCase().indexOf(q) >= 0);
    if (mediaSort === 'name') {
      list = list.slice().sort((a, b) => String(a.name).localeCompare(String(b.name)));
    } else if (mediaSort === 'type') {
      list = list.slice().sort((a, b) => (a.type === b.type ? 0 : a.type === 'video' ? -1 : 1));
    }
    return list;
  }

  function renderMedia() {
    const grid = $('#mediaGrid');
    if (!grid) return;

    const sort = $('#mediaSort');
    if (sort) {
      const lang = state.lang || 'en';
      if (sort.dataset.lang !== lang) {
        sort.dataset.lang = lang;
        sort.innerHTML = SORT_MODES().map(([v, label]) => `<option value="${v}">${label}</option>`).join('');
      }
      sort.value = mediaSort;
    }

    const count = $('#mediaCount');
    if (count) {
      const shown = visibleMedia().length;
      const parts = [`${shown} / ${state.media.length} ${t('files')}`];
      if (mediaSel.size) parts.push(`${mediaSel.size} ${t('selected')}`);
      count.textContent = parts.join(' · ');
    }
    const delSel = $('#mediaDeleteSel');
    if (delSel) delSel.hidden = mediaSel.size === 0;

    const list = visibleMedia();
    if (!list.length) {
      grid.innerHTML = `<div class="media-empty">${state.media.length ? t('noMatch') : t('mediaEmpty')}</div>`;
      return;
    }

    grid.innerHTML = list.map((item) => mediaCardHtml(item)).join('');
    renderMediaStrip();
  }

  function mediaCardHtml(item, opts) {
    const o = opts || {};
    const thumb = item.thumb
      ? `<img src="${escapeHtml(item.thumb)}" alt="" />`
      : item.type === 'video'
        ? `<video src="${escapeHtml(item.url)}" muted preload="metadata"></video>`
        : `<img src="${escapeHtml(item.url)}" alt="" />`;
    const meta = [item.type === 'video' ? 'VIDEO' : 'IMAGE', fmtSize(item.size)].filter(Boolean).join(' · ');
    return `
      <div class="media-card ${mediaSel.has(item.id) ? 'is-selected' : ''}" data-media="${item.id}" draggable="true" title="${escapeHtml(item.name)}">
        <div class="media-thumb">${thumb}</div>
        <span class="media-kind">${meta}</span>
        <button class="media-play" data-media-play="${item.id}" title="${t('playNow')}">
          <svg class="ico"><use href="#i-play"/></svg>
        </button>
        ${o.noDelete ? '' : `<button class="media-del" data-media-del="${item.id}" title="${t('removeMedia')}">×</button>`}
        <div class="media-meta">
          <div class="media-name" ${o.noRename ? '' : `data-media-rename="${item.id}" title="${t('rename')}"`}>${escapeHtml(item.name)}</div>
        </div>
      </div>`;
  }

  function addMediaItem(item) {
    const entry = {
      id: uid('media'),
      name: item.name || 'Media',
      type: item.type === 'video' ? 'video' : 'image',
      url: item.url || '',
      path: item.path || '',
      size: Number(item.size) || 0,
      thumb: '',
      addedAt: Date.now()
    };
    state.media.unshift(entry);
    persist();
    renderMedia();
    captureThumb(entry);
    return entry;
  }

  /** Grab a poster frame for videos so the library stays readable. */
  function captureThumb(entry) {
    if (entry.type !== 'video' || !entry.url) return;
    try {
      const v = document.createElement('video');
      v.muted = true;
      v.preload = 'auto';
      v.src = entry.url;
      const done = () => {
        try {
          const canvas = document.createElement('canvas');
          canvas.width = 160;
          canvas.height = 90;
          const ctx = canvas.getContext('2d');
          ctx.drawImage(v, 0, 0, 160, 90);
          const url = canvas.toDataURL('image/jpeg', 0.6);
          const target = state.media.find((m) => m.id === entry.id);
          if (target && url) {
            target.thumb = url;
            persist();
            renderMedia();
          }
        } catch (err) {
          /* tainted canvas (file://) - the card keeps showing the video element */
        }
        v.removeAttribute('src');
      };
      v.addEventListener('loadeddata', () => {
        try { v.currentTime = Math.min(0.2, (v.duration || 1) / 3); } catch (err) { done(); }
      }, { once: true });
      v.addEventListener('seeked', done, { once: true });
      v.addEventListener('error', () => v.removeAttribute('src'), { once: true });
    } catch (err) {
      /* ignore */
    }
  }

  async function addMediaFile(file) {
    const fromDisk = !!(bridge && bridge.getFilePath && bridge.getFilePath(file));
    if (!fromDisk && file.size > 60 * 1024 * 1024) {
      toast(t('mediaTooBig'));
      return null;
    }
    const url = await fileToSrc(file);
    if (!url) return null;
    const isVideo = /^video\//.test(file.type || '') ||
      /\.(mp4|webm|mov|m4v|ogv|mkv)$/i.test(file.name || '');
    return addMediaItem({
      name: file.name || 'Media',
      type: isVideo ? 'video' : 'image',
      url,
      size: file.size || 0,
      path: (bridge && bridge.getFilePath && bridge.getFilePath(file)) || ''
    });
  }

  async function ingestFiles(files, opts) {
    let last = null;
    for (const file of files) {
      last = await addMediaFile(file);
      if (last && opts && opts.place) addMediaLayer(last, opts);
    }
    return last;
  }

  function mediaLayerFrom(item) {
    const type = item.type === 'video' ? 'video' : 'image';
    const layer = LW.scenes.createLayer(type);
    layer.name = item.name;
    layer.src = item.url;
    layer.fit = type === 'video' ? 'cover' : 'contain';
    return layer;
  }

  function addMediaLayer(item, opts) {
    if (!item) return null;
    const layer = mediaLayerFrom(item);
    const size = (opts && opts.size) || 0.8;
    layer.w = size;
    layer.h = size;
    layer.x = (opts && typeof opts.x === 'number') ? opts.x : (1 - size) / 2;
    layer.y = (opts && typeof opts.y === 'number') ? opts.y : (1 - size) / 2;
    if (layer.x + layer.w > 1) layer.x = 1 - layer.w;
    if (layer.y + layer.h > 1) layer.y = 1 - layer.h;
    currentScene().layers.push(layer);
    selectedLayerId = layer.id;
    persist();
    renderLayers();
    renderInspector();
    syncPreview(false);
    setStatus(`${t('mediaAdded')}: ${item.name}`, 'ok');
    return layer;
  }

  /** Build a scene that contains only this file, then send it on air. */
  function playMediaNow(item) {
    if (!item) return;
    const scene = LW.scenes.createScene(mediaBaseName(item));
    const layer = mediaLayerFrom(item);
    layer.x = 0;
    layer.y = 0;
    layer.w = 1;
    layer.h = 1;
    scene.layers.push(layer);
    state.scenes.push(scene);
    state.previewSceneId = scene.id;
    recallScene(scene.id, { type: state.settings.transition.type, duration: state.settings.transition.duration });
    persist();
    renderScenes();
    renderPvw();
    renderMedia();
    setStatus(`${t('playing')}: ${item.name}`, 'ok');
  }

  function addMediaCue(item) {
    if (!item) return;
    const scene = LW.scenes.createScene(mediaBaseName(item));
    const layer = mediaLayerFrom(item);
    layer.x = 0;
    layer.y = 0;
    layer.w = 1;
    layer.h = 1;
    scene.layers.push(layer);
    state.scenes.push(scene);
    state.playlist.items.push({
      id: uid('cue'),
      sceneId: scene.id,
      duration: 10,
      transition: 'fade',
      transitionDur: state.settings.transition.duration
    });
    persist();
    renderScenes();
    renderPlaylist();
    renderMultiview();
    setStatus(`${t('addedToPlaylist')}: ${item.name}`, 'ok');
  }

  /** Replace the source of an existing image/video layer. */
  function replaceLayerSource(layerId, item) {
    const scene = currentScene();
    const idx = scene.layers.findIndex((l) => l.id === layerId);
    if (idx < 0) return false;
    const layer = scene.layers[idx];
    const wanted = item.type === 'video' ? 'video' : 'image';
    if (layer.type === wanted) {
      layer.src = item.url;
      layer.name = item.name;
    } else {
      const fresh = mediaLayerFrom(item);
      Object.assign(fresh, {
        x: layer.x, y: layer.y, w: layer.w, h: layer.h,
        opacity: layer.opacity, visible: layer.visible,
        rotation: layer.rotation, blend: layer.blend
      });
      scene.layers[idx] = fresh;
      selectedLayerId = fresh.id;
    }
    persist();
    renderLayers();
    renderInspector();
    syncPreview(false);
    setStatus(`${t('replaceSource') || 'Replace source'}: ${item.name}`, 'ok');
    return true;
  }

  function mediaFromDataTransfer(dt) {
    if (!dt) return null;
    const id = dt.getData('text/x-lumenwall-media') ||
      String(dt.getData('text/plain') || '').replace(/^lwmedia:/, '');
    if (!id) return null;
    return state.media.find((m) => m.id === id) || null;
  }

  function hasMediaDrag(dt) {
    if (!dt) return false;
    const types = Array.from(dt.types || []);
    return types.indexOf('text/x-lumenwall-media') >= 0 ||
      (types.indexOf('text/plain') >= 0 && String(dt.getData('text/plain')).indexOf('lwmedia:') === 0);
  }

  async function pickMediaFiles(opts) {
    const place = !!(opts && opts.place);
    if (bridge && bridge.pickMedia) {
      try {
        const files = await bridge.pickMedia();
        const added = (files || []).map((f) => addMediaItem(f));
        if (place && added[0]) addMediaLayer(added[0]);
        if (files && files.length) setStatus(`${t('media')}: +${files.length}`, 'ok');
        return;
      } catch (err) {
        /* fall through to the browser picker */
      }
    }
    const input = document.createElement('input');
    input.type = 'file';
    input.multiple = true;
    input.accept = 'image/*,video/*';
    input.onchange = async () => {
      await ingestFiles(Array.from(input.files || []), place ? { place: true } : null);
    };
    input.click();
  }

  function removeSelectedMedia() {
    if (!mediaSel.size) return;
    state.media = state.media.filter((m) => !mediaSel.has(m.id));
    mediaSel.clear();
    persist();
    renderMedia();
    setStatus(t('mediaRemoved'), 'ok');
  }

  function bindMedia() {
    const add = $('#mediaAdd');
    if (add) add.addEventListener('click', pickMediaFiles);

    const clear = $('#mediaClear');
    if (clear) {
      clear.addEventListener('click', async () => {
        if (!state.media.length) return;
        const sure = await confirmDialog(t('confirmClearMedia'));
        if (!sure) return;
        state.media = [];
        mediaSel.clear();
        persist();
        renderMedia();
        setStatus(t('mediaRemoved'), 'ok');
      });
    }

    const delSel = $('#mediaDeleteSel');
    if (delSel) delSel.addEventListener('click', removeSelectedMedia);

    const search = $('#mediaSearch');
    if (search) {
      search.addEventListener('input', () => {
        mediaQuery = search.value;
        renderMedia();
      });
    }

    const sort = $('#mediaSort');
    if (sort) {
      sort.addEventListener('change', () => {
        mediaSort = sort.value || 'newest';
        renderMedia();
      });
    }

    const grid = $('#mediaGrid');
    if (grid) {
      grid.addEventListener('click', (e) => {
        const play = e.target.closest('[data-media-play]');
        if (play) {
          playMediaNow(state.media.find((m) => m.id === play.dataset.mediaPlay));
          return;
        }
        const del = e.target.closest('[data-media-del]');
        if (del) {
          state.media = state.media.filter((m) => m.id !== del.dataset.mediaDel);
          mediaSel.delete(del.dataset.mediaDel);
          persist();
          renderMedia();
          setStatus(t('mediaRemoved'), 'ok');
          return;
        }
        const card = e.target.closest('[data-media]');
        if (!card) return;
        const item = state.media.find((m) => m.id === card.dataset.media);
        if (!item) return;
        if (e.ctrlKey || e.metaKey) {
          if (mediaSel.has(item.id)) mediaSel.delete(item.id);
          else mediaSel.add(item.id);
          renderMedia();
          return;
        }
        addMediaLayer(item);
      });

      // rename in place
      grid.addEventListener('dblclick', (e) => {
        const nameEl = e.target.closest('[data-media-rename]');
        if (!nameEl) return;
        const id = nameEl.dataset.mediaRename;
        const item = state.media.find((m) => m.id === id);
        if (!item) return;
        const input = document.createElement('input');
        input.className = 'media-name-input';
        input.value = item.name;
        nameEl.replaceWith(input);
        input.focus();
        input.select();
        const commit = (save) => {
          if (save && input.value.trim()) item.name = input.value.trim();
          persist();
          renderMedia();
        };
        input.addEventListener('keydown', (ev) => {
          ev.stopPropagation();
          if (ev.key === 'Enter') commit(true);
          if (ev.key === 'Escape') commit(false);
        });
        input.addEventListener('blur', () => commit(true));
      });

      // drag a card out
      grid.addEventListener('dragstart', (e) => {
        const card = e.target.closest('[data-media]');
        if (!card) return;
        e.dataTransfer.setData('text/x-lumenwall-media', card.dataset.media);
        e.dataTransfer.setData('text/plain', `lwmedia:${card.dataset.media}`);
        e.dataTransfer.effectAllowed = 'copy';
        card.classList.add('dragging');
      });
      grid.addEventListener('dragend', (e) => {
        const card = e.target.closest('[data-media]');
        if (card) card.classList.remove('dragging');
      });

      // files dropped on the library itself
      const panel = $('#tabMedia');
      const dropHint = $('#mediaDrop');
      ['dragenter', 'dragover'].forEach((name) => {
        panel.addEventListener(name, (e) => {
          if (!e.dataTransfer || !Array.from(e.dataTransfer.types || []).includes('Files')) return;
          e.preventDefault();
          e.dataTransfer.dropEffect = 'copy';
          if (dropHint) dropHint.classList.add('on');
          panel.classList.add('media-panel-drag');
        });
      });
      ['dragleave', 'drop'].forEach((name) => {
        panel.addEventListener(name, (e) => {
          if (name === 'dragleave' && e.relatedTarget && panel.contains(e.relatedTarget)) return;
          if (dropHint) dropHint.classList.remove('on');
          panel.classList.remove('media-panel-drag');
        });
      });
      panel.addEventListener('drop', async (e) => {
        e.preventDefault();
        const files = Array.from((e.dataTransfer && e.dataTransfer.files) || []);
        if (files.length) await ingestFiles(files);
      });
    }

    // drop onto the stage -> place the file where it was dropped
    const stage = document.querySelector('.stage-col');
    if (stage) {
      const screenFor = () => {
        const wrap = $('#previewWrap');
        if (wrap && !wrap.hidden) return wrap;
        return $('#dualStage') || stage;
      };
      stage.addEventListener('dragover', (e) => {
        e.preventDefault();
        e.stopPropagation();
        if (e.dataTransfer) e.dataTransfer.dropEffect = 'copy';
        stage.classList.add('drag-over');
      });
      stage.addEventListener('dragleave', (e) => {
        if (e.relatedTarget && stage.contains(e.relatedTarget)) return;
        stage.classList.remove('drag-over');
      });
      stage.addEventListener('drop', async (e) => {
        e.preventDefault();
        e.stopPropagation();
        stage.classList.remove('drag-over');
        const rect = screenFor().getBoundingClientRect();
        const x = Math.min(0.9, Math.max(0, (e.clientX - rect.left) / (rect.width || 1)));
        const y = Math.min(0.9, Math.max(0, (e.clientY - rect.top) / (rect.height || 1)));
        const item = mediaFromDataTransfer(e.dataTransfer);
        if (item) {
          addMediaLayer(item, { x: x - 0.3, y: y - 0.3, size: 0.6 });
          return;
        }
        const files = Array.from((e.dataTransfer && e.dataTransfer.files) || []);
        if (files.length) await ingestFiles(files, { place: true, x: x - 0.3, y: y - 0.3, size: 0.6 });
      });
    }

    // drop onto a layer row -> replace that source
    const layerList = $('#layerList');
    if (layerList) {
      layerList.addEventListener('dragover', (e) => {
        if (!hasMediaDrag(e.dataTransfer)) return;
        e.preventDefault();
        e.stopPropagation();
        layerList.querySelectorAll('.layer-row.drop-target').forEach((r) => r.classList.remove('drop-target'));
        const row = e.target.closest('[data-layer]');
        if (row) row.classList.add('drop-target');
      });
      layerList.addEventListener('dragleave', (e) => {
        if (e.relatedTarget && layerList.contains(e.relatedTarget)) return;
        layerList.querySelectorAll('.layer-row.drop-target').forEach((r) => r.classList.remove('drop-target'));
      });
      layerList.addEventListener('drop', (e) => {
        if (!hasMediaDrag(e.dataTransfer)) return;
        e.preventDefault();
        e.stopPropagation();
        layerList.querySelectorAll('.layer-row.drop-target').forEach((r) => r.classList.remove('drop-target'));
        const item = mediaFromDataTransfer(e.dataTransfer);
        const row = e.target.closest('[data-layer]');
        if (!item) return;
        if (row) replaceLayerSource(row.dataset.layer, item);
        else addMediaLayer(item);
      });
    }

    // drop onto the playlist -> new cue
    const cueList = $('#cueList');
    if (cueList) {
      cueList.addEventListener('dragover', (e) => {
        if (!hasMediaDrag(e.dataTransfer)) return;
        e.preventDefault();
        e.stopPropagation();
        cueList.classList.add('drop-target');
      });
      cueList.addEventListener('dragleave', () => cueList.classList.remove('drop-target'));
      cueList.addEventListener('drop', (e) => {
        if (!hasMediaDrag(e.dataTransfer)) return;
        e.preventDefault();
        e.stopPropagation();
        cueList.classList.remove('drop-target');
        addMediaCue(mediaFromDataTransfer(e.dataTransfer));
      });
    }

    // the playlist tab is always visible: drop a card on it to add a cue
    const plTab = $('#panelTabs [data-tab="playlist"]');
    if (plTab) {
      plTab.addEventListener('dragover', (e) => {
        if (!hasMediaDrag(e.dataTransfer)) return;
        e.preventDefault();
        e.dataTransfer.dropEffect = 'copy';
        plTab.classList.add('drop-target');
      });
      plTab.addEventListener('dragleave', () => plTab.classList.remove('drop-target'));
      plTab.addEventListener('drop', (e) => {
        if (!hasMediaDrag(e.dataTransfer)) return;
        e.preventDefault();
        e.stopPropagation();
        plTab.classList.remove('drop-target');
        addMediaCue(mediaFromDataTransfer(e.dataTransfer));
      });
    }

    // Delete key removes the selected cards
    document.addEventListener('keydown', (e) => {
      if (activeTab !== 'media' || !mediaSel.size) return;
      if (e.key !== 'Delete' && e.key !== 'Backspace') return;
      const tag = (e.target && e.target.tagName) || '';
      if (tag === 'INPUT' || tag === 'TEXTAREA' || (e.target && e.target.isContentEditable)) return;
      e.preventDefault();
      removeSelectedMedia();
    });
  }

  /* ------------------------------------------------------------ multiview */
  function renderMultiview() {
    const grid = $('#mvGrid');
    if (!grid) return;
    const signature = state.scenes.map((sc) => sc.id + ':' + sc.name).join('|');
    if (grid.dataset.signature !== signature) {
      grid.dataset.signature = signature;
      grid.innerHTML = state.scenes.map((sc) => `
        <div class="mv-cell" data-scene="${sc.id}">
          <canvas></canvas>
          <span class="mv-badge pgm">PGM</span>
          <span class="mv-badge pvw">PVW</span>
          <span class="mv-name">${escapeHtml(sc.name)}</span>
        </div>`).join('');
      mvComps.forEach((c) => c.stop());
      mvComps = new Map();
      grid.querySelectorAll('.mv-cell').forEach((cell) => {
        const id = cell.dataset.scene;
        cell.addEventListener('click', () => setPreview(id));
        cell.addEventListener('dblclick', () => {
          setPreview(id);
          take();
        });
      });
    }

    grid.querySelectorAll('.mv-cell').forEach((cell) => {
      cell.classList.toggle('is-live', cell.dataset.scene === state.activeSceneId);
      cell.classList.toggle('is-preview', cell.dataset.scene === state.previewSceneId);
    });

    // one small compositor per thumbnail, running only while the tab is open
    if (!window.LW || !LW.Compositor) return;
    grid.querySelectorAll('.mv-cell').forEach((cell) => {
      const id = cell.dataset.scene;
      const canvas = cell.querySelector('canvas');
      const scene = state.scenes.find((x) => x.id === id) || null;
      if (!canvas || !scene) return;
      let comp = mvComps.get(id);
      if (!comp) {
        comp = new LW.Compositor(canvas);
        comp.resize(224, 126);
        mvComps.set(id, comp);
      }
      if (comp.scene !== scene) comp.setScene(scene);
      comp.setOptions({ blackout: false, freeze: false, brightness: 1, capture: false });
      if (activeTab === 'multiview') comp.start();
      else comp.stop();
    });
  }

  /* ------------------------------------------------------------ recording */
  function bindRecord() {
    const btn = $('#btnRecord');
    if (!btn) return;
    btn.addEventListener('click', async () => {
      if (!bridge) {
        toast('Recording needs the desktop app');
        return;
      }
      if (recordState.active) {
        bridge.stopRecording();
        return;
      }
      const screen = state.screens.find((s) => s.enabled) || null;
      if (!screen) {
        toast(t('recordNoOutput'));
        return;
      }
      await bridge.startRecording(screen.id);
    });

    if (bridge && bridge.onRecording) {
      bridge.onRecording((info) => {
        if (info && info.active) {
          recordState = { active: true, startedAt: Date.now(), auto: recordState.auto };
          btn.classList.add('on');
          $('#recLabel').textContent = t('recording');
        } else {
          recordState = { active: false, startedAt: 0, auto: false };
          btn.classList.remove('on');
          $('#recLabel').textContent = t('record');
          if (info && info.saved) toast(`${t('recordSaved')}: ${info.saved}`);
        }
      });
    }

    setInterval(() => {
      if (!recordState.active) return;
      const secs = Math.floor((Date.now() - recordState.startedAt) / 1000);
      const lbl = $('#recLabel');
      if (lbl) lbl.textContent = `${t('recording')} ${fmtTime(secs)}`;
    }, 1000);
  }

  /* ------------------------------------------------- scheduled recording */
  function ensureSchedule() {
    if (!state.recordSchedule) state.recordSchedule = { enabled: false, start: '20:00', minutes: 30, lastRun: '' };
    return state.recordSchedule;
  }

  function renderSchedule() {
    const sch = ensureSchedule();
    const toggle = $('#scheduleToggle');
    const start = $('#scheduleStart');
    const mins = $('#scheduleMinutes');
    const status = $('#scheduleStatus');
    if (!toggle) return;
    toggle.textContent = sch.enabled ? 'ON' : 'OFF';
    toggle.classList.toggle('on', !!sch.enabled);
    if (start) start.value = sch.start || '20:00';
    if (mins) mins.value = sch.minutes || 30;
    if (status) {
      const next = nextRunLabel(sch);
      status.textContent = sch.enabled ? `${t('nextRun')}: ${next}` : '';
    }
  }

  function nextRunLabel(sch) {
    if (!sch.start) return '—';
    const now = new Date();
    const [h, m] = String(sch.start).split(':').map(Number);
    const target = new Date(now.getFullYear(), now.getMonth(), now.getDate(), h || 0, m || 0, 0, 0);
    if (target.getTime() <= now.getTime()) target.setDate(target.getDate() + 1);
    return `${String(target.getHours()).padStart(2, '0')}:${String(target.getMinutes()).padStart(2, '0')}`;
  }

  function startScheduledRecording() {
    const screen = state.screens.find((s) => s.enabled) || null;
    if (!screen) { setStatus(t('recordNoOutput'), 'warn'); return; }
    if (!bridge) { setStatus('Recording needs the desktop app', 'warn'); return; }
    recordState.auto = true;
    bridge.startRecording(screen.id);
    setStatus(t('scheduledRecordStarted'), 'ok');
  }

  function stopScheduledRecording() {
    if (!bridge) return;
    recordState.auto = false;
    bridge.stopRecording();
    setStatus(t('scheduledRecordStopped'), 'ok');
  }

  function checkSchedule() {
    const sch = ensureSchedule();
    renderSchedule();
    if (!sch.enabled) return;
    const now = new Date();
    const [h, m] = String(sch.start || '20:00').split(':').map(Number);
    const start = new Date(now.getFullYear(), now.getMonth(), now.getDate(), h || 0, m || 0, 0, 0).getTime();
    const key = `${now.toISOString().slice(0, 10)} ${sch.start}`;
    if (!recordState.active && now.getTime() >= start && now.getTime() - start < 60000 && sch.lastRun !== key) {
      sch.lastRun = key;
      persist();
      startScheduledRecording();
    }
    if (recordState.active && recordState.auto && recordState.startedAt &&
        Date.now() - recordState.startedAt >= Math.max(1, sch.minutes || 30) * 60000) {
      stopScheduledRecording();
    }
  }

  function bindSchedule() {
    const toggle = $('#scheduleToggle');
    const start = $('#scheduleStart');
    const mins = $('#scheduleMinutes');
    const sch = ensureSchedule();
    if (toggle) {
      toggle.addEventListener('click', () => {
        const s2 = ensureSchedule();
        s2.enabled = !s2.enabled;
        persist(); renderSchedule();
        setStatus(`${t('recordSchedule')}: ${s2.enabled ? 'ON' : 'OFF'}`, 'ok');
      });
    }
    if (start) {
      start.addEventListener('change', () => {
        ensureSchedule().start = start.value || '20:00';
        ensureSchedule().lastRun = '';
        persist(); renderSchedule();
      });
    }
    if (mins) {
      mins.addEventListener('change', () => {
        ensureSchedule().minutes = Math.max(1, Number(mins.value) || 30);
        persist(); renderSchedule();
      });
    }
    renderSchedule();
    setInterval(checkSchedule, 20000);
    checkSchedule();
    void sch;
  }

  /* ---------------------------------------------------------- live data */
  function readPath(obj, path) {
    if (!path) return obj;
    return String(path).split('.').reduce((acc, part) => {
      if (acc == null) return acc;
      const match = part.match(/^([^\[]*)((\[\d+\])*)$/);
      if (!match) return acc[part];
      let value = acc[match[1] === '' ? 0 : match[1]];
      const indexes = match[2].match(/\d+/g) || [];
      indexes.forEach((i) => {
        if (value == null) return;
        value = value[Number(i)];
      });
      return value;
    }, obj);
  }

  function startDataSources() {
    if (dataTimer) return;
    dataTimer = setInterval(pollDataSources, 800);
  }

  async function pollDataSources() {
    const now = Date.now();
    for (const scene of state.scenes) {
      for (const layer of scene.layers) {
        if (!layer.dataUrl) continue;
        const every = Math.max(1, Number(layer.dataRefresh) || 5) * 1000;
        const last = lastFetch.get(layer.id) || 0;
        if (now - last < every) continue;
        lastFetch.set(layer.id, now);
        try {
          const res = await fetch(layer.dataUrl, { cache: 'no-store' });
          const text = await res.text();
          let value = text;
          const type = (res.headers.get('content-type') || '').toLowerCase();
          if (type.indexOf('json') >= 0 || /^[\[{]/.test(text.trim())) {
            try {
              const json = JSON.parse(text);
              const picked = readPath(json, layer.dataPath);
              value = picked == null ? '' : (typeof picked === 'object' ? JSON.stringify(picked) : String(picked));
            } catch (err) {
              value = text;
            }
          }
          if (layer.dataValue !== value) {
            layer.dataValue = value;
            persist();
            syncPreview(false);
          }
        } catch (err) {
          if (layer.dataValue !== t('dataBad')) {
            layer.dataValue = t('dataBad');
            persist();
          }
        }
      }
    }
  }

  /* --------------------------------------------------------------- playlist */
  const currentCue = () => state.playlist.items[state.playlist.index] || null;
  const cueScene = (cue) => state.scenes.find((sc) => sc.id === cue.sceneId) || null;

  function fmtTime(sec) {
    const s = Math.max(0, Math.floor(sec));
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  }

  function renderPlaylist() {
    const pl = state.playlist;
    const list = $('#cueList');
    if (!list) return;
    if (!pl.items.length) {
      list.innerHTML = `<div class="empty-state">${t('noCues')}</div>`;
    } else {
      list.innerHTML = pl.items.map((cue, i) => {
        const sc = cueScene(cue);
        return `<div class="cue-row ${i === pl.index ? 'active' : ''}" data-cue="${cue.id}">
          <span class="sc-index">${i + 1}</span>
          <div class="cue-main">
            <div class="cue-name">${escapeHtml(sc ? sc.name : '—')}</div>
            <div class="cue-sub">${t(cueTransitionLabel(cue.transition))} · ${cue.duration}s</div>
          </div>
          <input class="cue-dur" type="number" min="1" max="3600" step="1" value="${cue.duration}" data-cue-act="dur" title="${t('duration')}" />
          <div class="cue-actions">
            <button data-cue-act="tr" title="${t('transition')}"><svg class="ico"><use href="#i-gradient"/></svg></button>
            <button data-cue-act="up" title="${t('moveUp')}"><svg class="ico"><use href="#i-up"/></svg></button>
            <button data-cue-act="down" title="${t('moveDown')}"><svg class="ico"><use href="#i-down"/></svg></button>
            <button data-cue-act="del" title="${t('remove')}"><svg class="ico"><use href="#i-trash"/></svg></button>
          </div>
        </div>`;
      }).join('');
    }

    const playBtn = $('#plPlay');
    if (playBtn) {
      playBtn.classList.toggle('active', !!pl.playing);
      const use = playBtn.querySelector('use');
      if (use) use.setAttribute('href', pl.playing ? '#i-pause' : '#i-play');
      const lbl = $('#plPlayLabel');
      if (lbl) lbl.textContent = pl.playing ? t('pause') : t('play');
    }
    const loopBtn = $('#plLoop');
    if (loopBtn) loopBtn.classList.toggle('active', pl.loop !== false);
    const count = $('#plCount');
    if (count) count.textContent = `${pl.items.length} ${t('cue')}`;
    updatePlaylistProgress();
  }

  function cueTransitionLabel(kind) {
    return {
      cut: 'trCut', fade: 'trFade', dip: 'trDip', wipe: 'trWipe', slide: 'trSlide'
    }[kind] || 'trFade';
  }

  function updatePlaylistProgress() {
    const pl = state.playlist;
    const cue = currentCue();
    const bar = $('#plBar');
    const time = $('#plTime');
    if (!bar || !time) return;
    const dur = cue ? Number(cue.duration) || 0 : 0;
    let elapsed = 0;
    if (pl.playing && pl.startedAt) elapsed = Math.min(dur, (Date.now() - pl.startedAt) / 1000);
    bar.style.width = dur ? `${(elapsed / dur) * 100}%` : '0%';
    time.textContent = `${fmtTime(elapsed)} / ${fmtTime(dur)}`;
  }

  function startPlaylistClock() {
    if (plTimer) return;
    plTimer = setInterval(tickPlaylist, 100);
  }

  function tickPlaylist() {
    updatePlaylistProgress();
    const pl = state.playlist;
    if (!pl.playing || !pl.items.length) return;
    const cue = currentCue();
    if (!cue) return;
    if (!pl.startedAt) pl.startedAt = Date.now();
    if (Date.now() - pl.startedAt >= (Number(cue.duration) || 0) * 1000) nextCue(true);
  }

  function playCue(index) {
    const pl = state.playlist;
    if (!pl.items.length) return;
    pl.index = ((index % pl.items.length) + pl.items.length) % pl.items.length;
    const cue = currentCue();
    pl.startedAt = Date.now();
    if (cue) recallScene(cue.sceneId, { type: cue.transition, duration: cue.transitionDur });
    renderPlaylist();
  }

  function nextCue(auto) {
    const pl = state.playlist;
    if (!pl.items.length) return;
    if (pl.index >= pl.items.length - 1 && !pl.loop) {
      if (auto) {
        pl.playing = false;
        pl.startedAt = 0;
        persist();
        renderPlaylist();
        return;
      }
    }
    playCue(pl.index + 1);
  }

  function prevCue() {
    playCue(state.playlist.index - 1);
  }

  function togglePlay() {
    const pl = state.playlist;
    if (pl.playing) {
      pl.playing = false;
      pl.startedAt = 0;
      persist();
      renderPlaylist();
      return;
    }
    pl.playing = true;
    pl.startedAt = Date.now();
    playCue(pl.index);
    persist();
    renderPlaylist();
  }

  function bindPlaylist() {
    const play = $('#plPlay');
    if (!play) return;
    play.addEventListener('click', togglePlay);
    $('#plNext').addEventListener('click', () => nextCue(false));
    $('#plPrev').addEventListener('click', prevCue);
    $('#plLoop').addEventListener('click', () => {
      state.playlist.loop = state.playlist.loop === false;
      persist();
      renderPlaylist();
    });
    $('#plAdd').addEventListener('click', () => {
      state.playlist.items.push({
        id: uid('cue'),
        sceneId: state.activeSceneId,
        duration: 10,
        transition: state.settings.transition.type,
        transitionDur: state.settings.transition.duration
      });
      persist();
      renderPlaylist();
      toast(t('addToPlaylist'));
    });

    $('#cueList').addEventListener('click', (e) => {
      const row = e.target.closest('[data-cue]');
      if (!row) return;
      const items = state.playlist.items;
      const idx = items.findIndex((c) => c.id === row.dataset.cue);
      if (idx < 0) return;
      const actEl = e.target.closest('[data-cue-act]');
      const act = actEl ? actEl.dataset.cueAct : null;
      if (!act) { playCue(idx); return; }
      if (act === 'dur') return;
      if (act === 'up' && idx > 0) {
        const [c] = items.splice(idx, 1);
        items.splice(idx - 1, 0, c);
        if (state.playlist.index === idx) state.playlist.index = idx - 1;
      } else if (act === 'down' && idx < items.length - 1) {
        const [c] = items.splice(idx, 1);
        items.splice(idx + 1, 0, c);
        if (state.playlist.index === idx) state.playlist.index = idx + 1;
      } else if (act === 'del') {
        items.splice(idx, 1);
        if (state.playlist.index >= items.length) state.playlist.index = Math.max(0, items.length - 1);
      } else if (act === 'tr') {
        const order = LW.scenes.TRANSITIONS;
        const cur = order.indexOf(items[idx].transition);
        items[idx].transition = order[(cur + 1) % order.length];
      }
      persist();
      renderPlaylist();
    });

    $('#cueList').addEventListener('change', (e) => {
      if (e.target.dataset.cueAct !== 'dur') return;
      const row = e.target.closest('[data-cue]');
      if (!row) return;
      const idx = state.playlist.items.findIndex((c) => c.id === row.dataset.cue);
      if (idx < 0) return;
      state.playlist.items[idx].duration = Math.max(1, Number(e.target.value) || 1);
      persist();
      updatePlaylistProgress();
    });
  }

  function bindTabs() {
    const tabs = $('#panelTabs');
    if (!tabs) return;
    tabs.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-tab]');
      if (!btn) return;
      activeTab = btn.dataset.tab;
      tabs.querySelectorAll('.tab').forEach((b) => b.classList.toggle('active', b.dataset.tab === activeTab));
      $('#tabScenes').classList.toggle('hidden', activeTab !== 'scenes');
      $('#tabPlaylist').classList.toggle('hidden', activeTab !== 'playlist');
      $('#tabMultiview').classList.toggle('hidden', activeTab !== 'multiview');
      $('#tabMedia').classList.toggle('hidden', activeTab !== 'media');
      const add = $('#btnAddScene');
      if (add) add.style.display = activeTab === 'scenes' ? '' : 'none';
      renderMultiview();
    });
  }

  /* ----------------------------------------------------------- web remote */
  function handleRemoteCommand(cmd) {
    if (!cmd || !cmd.type) return;
    if (cmd.type === 'recall') recallScene(cmd.sceneId);
    else if (cmd.type === 'preview') setPreview(cmd.sceneId);
    else if (cmd.type === 'take') take();
    else if (cmd.type === 'record') {
      const btn = $('#btnRecord');
      if (btn) btn.click();
    }
    else if (cmd.type === 'blackout') { state.blackout = !state.blackout; persist(); renderHeader(); syncPreview(false); }
    else if (cmd.type === 'freeze') { state.freeze = !state.freeze; persist(); renderHeader(); syncPreview(false); }
    else if (cmd.type === 'playlist') {
      if (cmd.action === 'toggle') togglePlay();
      else if (cmd.action === 'next') nextCue(false);
      else if (cmd.action === 'prev') prevCue();
    } else if (cmd.type === 'macro') {
      applyMacro(cmd.id);
    } else if (cmd.type === 'output') {
      const screen = state.screens.find((x) => x.id === cmd.id);
      if (screen) { screen.enabled = !!cmd.enabled; persist(); renderOutputs(); }
    }
  }

  /* ----------------------------------------------------------------- layers */
  function renderLayers() {
    const list = $('#layerList');
    setTimeout(updateSelectionBox, 0);
    renderLayerStrip();
    setTimeout(renderMixer, 0);
    const bar = $('#addLayerBar');
    if (bar && !bar.childElementCount) {
      bar.innerHTML = LW.scenes.LAYER_TYPES.map((type) => `
        <button data-add="${type}" title="${t(TYPE_LABEL[type])}">
          <svg class="ico"><use href="#${TYPE_ICON[type]}"/></svg>${t(TYPE_LABEL[type])}
        </button>`).join('');
    }
    if (!list) return;
    const sc = currentScene();
    if (!sc.layers.length) {
      list.innerHTML = `<div class="empty-state">${t('noLayers')}</div>`;
      return;
    }
    list.innerHTML = sc.layers.slice().reverse().map((l) => `
      <div class="layer-row ${l.id === selectedLayerId ? 'selected' : ''} ${l.visible === false ? 'hidden-layer' : ''} ${l.locked ? 'locked-layer' : ''}" data-layer="${l.id}">
        <span class="l-type"><svg class="ico"><use href="#${TYPE_ICON[l.type] || 'i-solid'}"/></svg></span>
        <div class="l-meta" style="flex:1;min-width:0">
          <div class="l-name">${escapeHtml(l.name || t(TYPE_LABEL[l.type] || 'layers'))}</div>
          <div class="l-sub">${t(TYPE_LABEL[l.type] || 'layers')} · ${Math.round((l.opacity == null ? 1 : l.opacity) * 100)}%</div>
        </div>
        <div class="l-actions">
          <button data-l-act="eye" title="${t('showHide')}"><svg class="ico"><use href="#${l.visible === false ? 'i-eye-off' : 'i-eye'}"/></svg></button>
          <button data-l-act="lock" class="${l.locked ? 'on' : ''}" title="${t(l.locked ? 'unlock' : 'lock')}"><svg class="ico"><use href="#${l.locked ? 'i-lock' : 'i-unlock'}"/></svg></button>
          <button data-l-act="up" title="${t('moveUp')}"><svg class="ico"><use href="#i-up"/></svg></button>
          <button data-l-act="down" title="${t('moveDown')}"><svg class="ico"><use href="#i-down"/></svg></button>
          <button data-l-act="dup" title="${t('duplicate')}"><svg class="ico"><use href="#i-copy"/></svg></button>
          <button data-l-act="del" title="${t('remove')}"><svg class="ico"><use href="#i-trash"/></svg></button>
        </div>
      </div>`).join('');
  }

  // compact layer list for the simple workspace: every layer of the scene,
  // top-most first, each with an eye (hide) and a padlock (pin in place)
  function renderLayerStrip() {
    const box = $('#layerStrip');
    if (!box) return;
    const sc = currentScene();
    const layers = (sc && sc.layers) || [];
    if (!layers.length) {
      box.innerHTML = `<div class="layer-chip empty">${t('noLayers')}</div>`;
      return;
    }
    box.innerHTML = layers.slice().reverse().map((l) => `
      <div class="layer-chip ${l.id === selectedLayerId ? 'selected' : ''} ${l.visible === false ? 'is-hidden' : ''} ${l.locked ? 'is-locked' : ''}" data-chip="${l.id}">
        <button class="chip-main" data-chip-act="pick" title="${escapeHtml(l.name || t(TYPE_LABEL[l.type] || 'layers'))}">
          <svg class="ico"><use href="#${TYPE_ICON[l.type] || 'i-solid'}"/></svg>
          <span class="chip-name">${escapeHtml(l.name || t(TYPE_LABEL[l.type] || 'layers'))}</span>
          ${l.type === 'web' ? `<i class="chip-dot" data-web-dot="${l.id}"></i>` : ''}
        </button>
        <button class="chip-btn" data-chip-act="eye" title="${t('showHide')}"><svg class="ico"><use href="#${l.visible === false ? 'i-eye-off' : 'i-eye'}"/></svg></button>
        <button class="chip-btn" data-chip-act="lock" title="${t(l.locked ? 'unlock' : 'lock')}"><svg class="ico"><use href="#${l.locked ? 'i-lock' : 'i-unlock'}"/></svg></button>
      </div>`).join('');
  }

  function bindLayerStrip() {
    const box = $('#layerStrip');
    if (!box || box.dataset.bound) return;
    box.dataset.bound = '1';
    box.addEventListener('click', (e) => {
      const actEl = e.target.closest('[data-chip-act]');
      const chip = e.target.closest('[data-chip]');
      if (!chip) return;
      const sc = currentScene();
      const idx = sc.layers.findIndex((l) => l.id === chip.dataset.chip);
      if (idx < 0) return;
      const layer = sc.layers[idx];
      const act = actEl ? actEl.dataset.chipAct : 'pick';
      if (act === 'eye') {
        layer.visible = layer.visible === false;
        if (layer.visible === false && selectedLayerId === layer.id) selectedLayerId = null;
      } else if (act === 'lock') {
        layer.locked = !layer.locked;
        if (layer.locked) setStatus(t('layerLocked'), 'ok');
      } else {
        selectedLayerId = layer.id;
        setEditing(true);
      }
      persist();
      renderLayers(); renderInspector(); syncPreview(false);
    });
  }

  // small read/write hook for the automated checks and external tooling
  window.LW.control = {
    get state() { return state; },
    scene: () => currentScene(),
    layers: () => ((currentScene() || {}).layers || []),
    select(id) {
      selectedLayerId = id || null;
      renderLayers(); renderInspector(); updateSelectionBox();
    },
    /** debug hook: capture flags of every thumbnail compositor (must be false) */
    thumbnails: () => Array.from(stripComps.values())
      .concat(Array.from(mvComps.values()))
      .map((c) => !!(c && c.options && c.options.capture)),
    setVisible(id, on) {
      const l = ((currentScene() || {}).layers || []).find((x) => x.id === id);
      if (!l) return null;
      l.visible = !!on;
      persist(); renderLayers(); renderInspector(); syncPreview(false);
      return l;
    }
  };

  /** Screens and windows that can be captured (desktop capture). */
  function listScreens() {
    if (bridge && bridge.listScreens) return bridge.listScreens().catch(() => []);
    return Promise.resolve([]);
  }

  /* ----------------------------------------------------------------- macros */
  function ensureMacros() {
    if (!Array.isArray(state.macros)) state.macros = [];
    return state.macros;
  }

  function applyMacro(id) {
    const macro = ensureMacros().find((m) => m.id === id);
    if (!macro) return;
    if (macro.sceneId && state.scenes.some((sc) => sc.id === macro.sceneId)) {
      recallScene(macro.sceneId, { type: state.settings.transition.type, duration: state.settings.transition.duration });
    }
    (macro.overlays || []).forEach((active, i) => {
      const ov = ensureOverlays()[i];
      if (ov) ov.active = !!active && !!ov.sceneId;
    });
    persist(); renderOverlayBar(); renderMacros();
    setStatus(`${t('macroApplied')}: ${macro.name}`, 'ok');
  }

  function captureMacro() {
    const overlays = ensureOverlays();
    if (!overlays.some((o) => o.sceneId)) {
      setStatus(t('macroNeedsOverlay'), 'warn');
      return;
    }
    const sceneId = state.activeSceneId;
    const scene = state.scenes.find((sc) => sc.id === sceneId);
    const already = ensureMacros().some((m) => m.sceneId === sceneId &&
      JSON.stringify(m.overlays) === JSON.stringify(overlays.map((o) => !!o.active)));
    if (already) { setStatus(t('macroExists'), 'warn'); return; }
    ensureMacros().push({
      id: uid('macro'),
      name: `${scene ? scene.name : 'Macro'} ${ensureMacros().length + 1}`,
      sceneId,
      overlays: overlays.map((o) => !!o.active && !!o.sceneId)
    });
    persist(); renderMacros();
    setStatus(t('macroSaved'), 'ok');
  }

  function renderMacros() {
    const row = $('#macroRow');
    if (!row) return;
    const macros = ensureMacros();
    row.innerHTML = macros.map((m) => `
      <div class="macro-card" data-macro="${m.id}">
        <button class="macro-go" data-macro-act="go" title="${t('macroApply')}">
          <svg class="ico"><use href="#i-play"/></svg>
          <span>${escapeHtml(m.name)}</span>
        </button>
        <button class="macro-del" data-macro-act="del" title="${t('remove')}">
          <svg class="ico"><use href="#i-x"/></svg>
        </button>
      </div>`).join('') + `
      <button class="macro-add" id="macroAdd" title="${t('macroCapture')}">
        <svg class="ico"><use href="#i-plus"/></svg><span>${t('macroCapture')}</span>
      </button>`;
  }

  function bindMacros() {
    const row = $('#macroRow');
    if (!row || row.dataset.bound) return;
    row.dataset.bound = '1';
    row.addEventListener('click', (e) => {
      if (e.target.closest('#macroAdd')) { captureMacro(); return; }
      const card = e.target.closest('[data-macro]');
      if (!card) return;
      const act = e.target.closest('[data-macro-act]');
      if (!act) return;
      if (act.dataset.macroAct === 'go') applyMacro(card.dataset.macro);
      if (act.dataset.macroAct === 'del') {
        state.macros = ensureMacros().filter((m) => m.id !== card.dataset.macro);
        persist(); renderMacros();
      }
    });
  }

  /* --------------------------------------------------------------- layouts */
  function layoutDiagram(layout) {
    const rects = layout.slots.map(([x, y, w, h]) =>
      `<rect x="${1 + x * 30}" y="${1 + y * 18}" width="${Math.max(2, w * 30 - 1)}" height="${Math.max(2, h * 18 - 1)}" rx="1.5"/>`).join('');
    return `<svg viewBox="0 0 32 20" aria-hidden="true">${rects}</svg>`;
  }

  function renderLayouts() {
    const row = $('#layoutRow');
    if (!row || !LW.layouts) return;
    row.innerHTML = LW.layouts.list.map((l) => `
      <button class="layout-btn" data-layout="${l.id}" title="${t(l.title)}">
        ${layoutDiagram(l)}
        <span>${t(l.title)}</span>
      </button>`).join('');
  }

  function bindLayouts() {
    const row = $('#layoutRow');
    if (!row || row.dataset.bound) return;
    row.dataset.bound = '1';
    row.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-layout]');
      if (!btn) return;
      const scene = currentScene();
      const placed = LW.layouts.apply(scene, btn.dataset.layout);
      if (!placed) { setStatus(t('layoutNeedsMedia'), 'warn'); return; }
      persist(); renderLayers(); renderInspector(); syncPreview(false);
      setStatus(`${t('layoutApplied')} · ${placed}`, 'ok');
    });
  }

  /* ------------------------------------------------- favourite transitions */
  const FAVOURITES = ['cut', 'fade', 'wipe', 'slide'];
  let stingerSceneId = null;

  function renderFavourites() {
    const current = ($('#takeTransition') || {}).value || state.settings.transition.type;
    const html = FAVOURITES.map((k) => `
      <button class="fav-btn ${k === current ? 'active' : ''}" data-fav="${k}" title="${t(cueTransitionLabel(k))}">
        ${t(cueTransitionLabel(k))}
      </button>`).join('');
    ['#favRow', '#favRowDock'].forEach((sel) => {
      const row = $(sel);
      if (row) row.innerHTML = html;
    });
  }

  function renderStingerSelect() {
    const html = `<option value="">${t('stinger')}: ${t('overlayNone')}</option>` +
      state.scenes.map((sc) => `<option value="${sc.id}" ${sc.id === stingerSceneId ? 'selected' : ''}>${t('stinger')}: ${escapeHtml(sc.name)}</option>`).join('');
    ['#stingerScene', '#stingerSceneDock'].forEach((id) => {
      const sel = $(id);
      if (sel) sel.innerHTML = html;
    });
  }

  function bindFavourites() {
    ['#favRow', '#favRowDock'].forEach((selector) => {
    const row = $(selector);
    if (row && !row.dataset.bound) {
      row.dataset.bound = '1';
      row.addEventListener('click', (e) => {
        const btn = e.target.closest('[data-fav]');
        if (!btn) return;
        const sel = $('#takeTransition');
        if (sel) sel.value = btn.dataset.fav;
        state.settings.transition.type = btn.dataset.fav;
        persist(); renderFavourites();
        if (state.previewSceneId) { take(); setStatus(t('take') + ' · ' + t(cueTransitionLabel(btn.dataset.fav)), 'ok'); }
        else setStatus(t(cueTransitionLabel(btn.dataset.fav)), 'ok');
      });
    }
    });

    ['#stingerScene', '#stingerSceneDock'].forEach((selector) => {
      const sel = $(selector);
      if (!sel || sel.dataset.bound) return;
      sel.dataset.bound = '1';
      sel.onchange = () => {
        stingerSceneId = sel.value || null;
        state.stingerSceneId = stingerSceneId;
        renderStingerSelect();
        persist(); syncPreview(false);
      };
    });
  }

  function stingerScene() {
    const id = stingerSceneId || state.stingerSceneId;
    return state.scenes.find((sc) => sc.id === id) || null;
  }

  /* ------------------------------------------------------------- templates */
  function renderPresets() {
    const row = $('#presetRow');
    if (!row || !LW.presets) return;
    row.innerHTML = LW.presets.list.map((p) => `
      <button class="preset-card" data-preset="${p.id}" title="${t(p.title)}">
        <span class="preset-thumb" style="background:${p.accent}">
          <svg class="ico"><use href="#${p.icon}"/></svg>
        </span>
        <span class="preset-name">${t(p.title)}</span>
      </button>`).join('');
  }

  function bindPresets() {
    const row = $('#presetRow');
    if (!row || row.dataset.bound) return;
    row.dataset.bound = '1';
    row.addEventListener('click', (e) => {
      const card = e.target.closest('[data-preset]');
      if (!card) return;
      const scene = LW.presets && LW.presets.build(card.dataset.preset);
      if (!scene) return;
      const preset = LW.presets.list.find((p) => p.id === card.dataset.preset);
      scene.name = t(preset.title);
      scene.layers.forEach((l) => { l.id = uid('layer'); });
      state.scenes.push(scene);
      state.programSceneId = scene.id;
      selectedLayerId = null;
      persist(); renderScenes(); renderSceneStrip(); renderLayers(); renderInspector(); syncPreview(true);
      renderOverlayBar();
      setStatus(`${t('templateAdded')}: ${scene.name}`, 'ok');
    });
  }

  /* ------------------------------------------------------------ audio mixer */
  let audioCtx = null;
  const meters = new Map(); // src -> { analyser, data, level }

  function meterFor(src) {
    const video = LW.getVideoElement ? LW.getVideoElement(src) : null;
    if (!video) return null;
    if (meters.has(src)) return meters.get(src);
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return null;
      audioCtx = audioCtx || new Ctx();
      const source = audioCtx.createMediaElementSource(video);
      const analyser = audioCtx.createAnalyser();
      analyser.fftSize = 256;
      source.connect(analyser);
      analyser.connect(audioCtx.destination);
      const entry = { analyser, data: new Uint8Array(analyser.fftSize), level: 0 };
      meters.set(src, entry);
      return entry;
    } catch (err) {
      return null;
    }
  }

  /** Layers of the current scene that can make sound. */
  function audibleLayers() {
    const sc = currentScene();
    if (!sc) return [];
    return (sc.layers || []).filter((l) => {
      if (l.type === 'video') return !!l.src;
      if (l.type === 'web') return !!l.url;
      return false;
    });
  }

  function renderMixer() {
    const row = $('#mixerRow');
    if (!row) return;
    const layers = audibleLayers();
    if (!layers.length) {
      row.innerHTML = `<div class="mixer-empty">${t('mixerEmpty')}</div>`;
      return;
    }
    row.innerHTML = layers.map((l) => {
      const muted = l.muted !== false;
      const vol = Math.round((l.volume == null ? 1 : Number(l.volume)) * 100);
      const isWeb = l.type === 'web';
      return `
      <div class="mix-row ${muted ? 'muted' : ''}" data-mix="${l.id}">
        <div class="mix-head">
          <svg class="ico"><use href="#${isWeb ? 'i-globe' : 'i-video'}"/></svg>
          <span class="mix-name">${escapeHtml(l.name || t(TYPE_LABEL[l.type] || 'layers'))}</span>
          <button class="mix-mute" data-mix-act="mute" title="${t('mute')}">
            <svg class="ico"><use href="#${muted ? 'i-volume-off' : 'i-volume'}"/></svg>
          </button>
        </div>
        <div class="mix-body">
          <input type="range" min="0" max="100" step="1" value="${vol}" data-mix-act="volume" />
          <span class="mix-val">${vol}%</span>
        </div>
        ${isWeb
          ? `<div class="mix-note">${t('webAudioNote')}</div>`
          : `<div class="mix-meter" data-meter="${escapeHtml(l.src)}"><i></i></div>`}
      </div>`;
    }).join('');
  }

  function bindMixer() {
    const row = $('#mixerRow');
    if (!row || row.dataset.bound) return;
    row.dataset.bound = '1';
    row.addEventListener('input', (e) => {
      const el = e.target.closest('[data-mix-act="volume"]');
      if (!el) return;
      const id = el.closest('[data-mix]').dataset.mix;
      const layer = ((currentScene() || {}).layers || []).find((l) => l.id === id);
      if (!layer) return;
      layer.volume = Number(el.value) / 100;
      if (layer.volume > 0 && layer.muted !== false) layer.muted = false;
      const val = el.parentElement.querySelector('.mix-val');
      if (val) val.textContent = `${el.value}%`;
      const card = el.closest('.mix-row');
      if (card) card.classList.remove('muted');
      persist(); syncPreview(false); syncWebPreview();
    });
    row.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-mix-act="mute"]');
      if (!btn) return;
      const id = btn.closest('[data-mix]').dataset.mix;
      const layer = ((currentScene() || {}).layers || []).find((l) => l.id === id);
      if (!layer) return;
      layer.muted = layer.muted === false;
      persist(); renderMixer(); syncPreview(false); syncWebPreview();
    });

    // refresh the meters a few times per second
    setInterval(() => {
      row.querySelectorAll('[data-meter]').forEach((bar) => {
        const entry = meterFor(bar.dataset.meter);
        const fill = bar.firstElementChild;
        if (!entry || !fill) return;
        entry.analyser.getByteTimeDomainData(entry.data);
        let peak = 0;
        for (let i = 0; i < entry.data.length; i += 1) {
          peak = Math.max(peak, Math.abs(entry.data[i] - 128) / 128);
        }
        entry.level = entry.level * 0.7 + peak * 0.3;
        fill.style.width = `${Math.min(100, Math.round(entry.level * 140))}%`;
      });
    }, 150);
  }

  function addLayerOfType(type) {
    const layer = LW.scenes.createLayer(type);
    layer.name = t(TYPE_LABEL[layer.type] || 'layers');
    currentScene().layers.push(layer);
    selectedLayerId = layer.id;
    persist();
    renderLayers();
    renderInspector();
    syncPreview(false);
    renderSceneStrip();
    setStatus(t('layerAdded'), 'ok');
  }

  function bindLayers() {
    $('#addLayerBar').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-add]');
      if (!btn) return;
      addLayerOfType(btn.dataset.add);
    });

    $('#layerList').addEventListener('click', (e) => {
      const row = e.target.closest('[data-layer]');
      if (!row) return;
      const sc = currentScene();
      const idx = sc.layers.findIndex((l) => l.id === row.dataset.layer);
      if (idx < 0) return;
      selectedLayerId = sc.layers[idx].id;
      const actEl = e.target.closest('[data-l-act]');
      const act = actEl ? actEl.dataset.lAct : null;
      if (!act) { renderLayers(); renderInspector(); return; }
      if (act === 'eye') sc.layers[idx].visible = sc.layers[idx].visible === false;
      if (act === 'lock') {
        sc.layers[idx].locked = !sc.layers[idx].locked;
        if (sc.layers[idx].locked) setStatus(t('layerLocked'), 'ok');
      }
      if (act === 'up' && idx < sc.layers.length - 1) {
        const [l] = sc.layers.splice(idx, 1);
        sc.layers.splice(idx + 1, 0, l);
      }
      if (act === 'down' && idx > 0) {
        const [l] = sc.layers.splice(idx, 1);
        sc.layers.splice(idx - 1, 0, l);
      }
      if (act === 'dup') {
        const copy = JSON.parse(JSON.stringify(sc.layers[idx]));
        copy.id = uid('layer');
        copy.name = `${copy.name} copy`;
        sc.layers.splice(idx + 1, 0, copy);
        selectedLayerId = copy.id;
      }
      if (act === 'del') {
        sc.layers.splice(idx, 1);
        selectedLayerId = (sc.layers[sc.layers.length - 1] || {}).id || null;
      }
      persist(); renderLayers(); renderInspector(); syncPreview(false);
    });

    // drag & drop media anywhere on the layers panel
    const dropZone = $('.layers-panel');
    dropZone.addEventListener('dragover', (e) => e.preventDefault());
    dropZone.addEventListener('drop', async (e) => {
      e.preventDefault();
      const file = (e.dataTransfer.files || [])[0];
      if (!file) return;
      const isVideo = /^video\//.test(file.type);
      const layer = LW.scenes.createLayer(isVideo ? 'video' : 'image');
      layer.name = file.name.replace(/\.[^.]+$/, '');
      layer.src = await fileToSrc(file);
      currentScene().layers.push(layer);
      selectedLayerId = layer.id;
      persist(); renderLayers(); renderInspector(); syncPreview(false);
    });
  }

  /* -------------------------------------------------------------- inspector */
  function allFields(layer) {
    return [].concat(
      LW.geometryFields || [],
      LW.schemas[layer.type] || [],
      LW.effectFields || [],
      LW.adjustFields || [],
      [
        { key: 'rotation', type: 'number', label: 'rotation', min: -180, max: 180, step: 1 },
        {
          key: 'blend', type: 'select', label: 'blend',
          options: [
            { value: 'normal', label: 'normal' }, { value: 'screen', label: 'screen' },
            { value: 'lighten', label: 'lighten' }, { value: 'overlay', label: 'overlay' },
            { value: 'multiply', label: 'multiply' }, { value: 'difference', label: 'difference' }
          ]
        },
        { key: 'opacity', type: 'range', label: 'opacity', min: 0, max: 1, step: 0.01, unit: '%' }
      ]
    );
  }

  /** Live status of a web layer, with a retry button. */
  function webStatusHtml(layer) {
    if (layer.type !== 'web') return '';
    const st = (webOverlay && webOverlay.stateOf) ? webOverlay.stateOf(layer.id) : null;
    const label = st === 'live' ? t('webLive') : st === 'offline' ? t('webOffline') : t('webLoading');
    return `<div class="insp-section">
      <h3>${t('webStatus')}</h3>
      <div class="web-status ${st || 'loading'}">
        <i class="dot"></i><span>${label}</span>
        <button class="btn mini" data-web-retry>${t('retry')}</button>
      </div>
      <p class="hint">${t('webStatusHint')}</p>
    </div>`;
  }

  /** Playlist editor, shown for video and web layers. */
  function playlistSectionHtml(layer) {
    if (layer.type !== 'video' && layer.type !== 'web') return '';
    const items = layer.playlist || [];
    const rows = items.length
      ? items.map((it, i) => `
        <div class="pl-row">
          <span class="pl-name" title="${escapeHtml(it.name || it.url || it.src || '')}">${escapeHtml(it.name || it.url || it.src || '')}</span>
          <input type="number" min="1" max="3600" data-pl-sec="${i}" value="${it.seconds || 30}" />
          <button class="btn icon-only" data-pl-del="${i}" title="${t('remove')}">
            <svg class="ico"><use href="#i-x"/></svg>
          </button>
        </div>`).join('')
      : `<p class="hint">${t('playlistEmpty')}</p>`;
    return `<div class="insp-section">
      <h3>${t('playlist')}</h3>
      <div class="pl-list">${rows}</div>
      <div class="file-pick">
        <input type="text" class="pl-input" data-pl-input placeholder="${t('playlistAdd')}" />
        <button class="btn" data-pl-add-url>${t('add')}</button>
      </div>
      ${layer.type === 'video' ? `<button class="btn" data-pl-add-file style="margin-top:6px">
        <svg class="ico"><use href="#i-film"/></svg>${t('chooseFile')}</button>` : ''}
      <p class="hint">${t('playlistHint')}</p>
    </div>`;
  }

  function renderInspector() {
    const box = $('#inspector');
    setTimeout(updateSelectionBox, 0);
    const layer = selectedLayer();
    if (!layer) {
      const sc = currentScene();
      box.innerHTML = `
        <div class="insp-section">
          <h3>${t('scene')}</h3>
          <div class="field"><label>${t('name')}</label>
            <input type="text" data-scene-prop="name" value="${escapeHtml(sc.name)}" /></div>
          <div class="field"><label>${t('backgroundColor')}</label>
            <div class="swatch-row">
              <input type="color" data-scene-prop="background" value="${toHex(sc.background)}" />
              <input type="text" data-scene-prop="background" value="${escapeHtml(sc.background)}" />
            </div></div>
        </div>
        <div class="insp-section"><p class="hint">${t('selectLayer')}</p></div>`;
      bindSceneInspector();
      return;
    }

    const fields = allFields(layer);
    const groups = [
      { title: t(TYPE_LABEL[layer.type] || 'inspector'), keys: (LW.schemas[layer.type] || []).map((f) => f.key) },
      { title: t('position'), keys: ['x', 'y', 'w', 'h', 'rotation', 'blend', 'opacity'] },
      { title: t('effects'), keys: (LW.effectFields || []).map((f) => f.key) },
      { title: t('adjust'), keys: (LW.adjustFields || []).map((f) => f.key) }
    ];

    const fieldHtml = (f) => renderField(f, layer);

    box.innerHTML = `
      <div class="insp-section">
        <div class="field">
          <label>${t('name')}</label>
          <input type="text" data-key="name" value="${escapeHtml(layer.name || '')}" />
        </div>
        ${cameraStatusHtml(layer)}
      </div>
      ${groups.map((g) => {
        const list = fields.filter((f) => g.keys.includes(f.key));
        if (!list.length) return '';
        return `<div class="insp-section"><h3>${g.title}</h3>${list.map(fieldHtml).join('')}</div>`;
      }).join('')}
      ${webStatusHtml(layer)}
      ${shelfSectionHtml(layer)}
      ${playlistSectionHtml(layer)}
      <div class="insp-section">
        <h3>${t('actions')}</h3>
        <div style="display:flex;gap:8px">
          <button class="btn" data-insp-act="dup" style="flex:1"><svg class="ico"><use href="#i-copy"/></svg>${t('duplicate')}</button>
          <button class="btn" data-insp-act="del" style="flex:1"><svg class="ico"><use href="#i-trash"/></svg>${t('remove')}</button>
        </div>
      </div>`;
  }

  /** Camera layers say out loud whether the hardware is in use or parked. */
  function cameraStatusHtml(layer) {
    if (!layer || layer.type !== 'camera') return '';
    const live = camLive(layer);
    const allow = captureAllowed();
    const line = live ? t('cameraInUse') : allow ? t('cameraReady') : t('cameraOff');
    return `
      <div class="insp-section cam-block ${live ? 'live' : ''}">
        <h3>${t('cameraState')}</h3>
        <p class="cam-line"><span class="chip-dot ${live ? 'live' : allow ? 'loading' : 'offline'}"></span>${line}</p>
        ${allow || live ? '' : `<p class="hint">${t('cameraOffHint')}</p>`}
        <label class="check"><input type="checkbox" data-cam-always ${state.settings.cameraAlways ? 'checked' : ''}/><span>${t('cameraAlways')}</span></label>
      </div>`;
  }

  function renderField(f, layer) {
    const v = layer[f.key];
    const label = t(f.label);
    if (f.type === 'textarea') {
      return `<div class="field"><label>${label}</label>
        <textarea data-key="${f.key}" rows="3">${escapeHtml(v == null ? '' : v)}</textarea></div>`;
    }
    if (f.type === 'text') {
      if (f.key === 'url' && layer.type === 'camera' && layer.source !== 'url') return '';
      return `<div class="field"><label>${label}</label>
        <input type="text" data-key="${f.key}" value="${escapeHtml(v == null ? '' : v)}" /></div>`;
    }
    if (f.type === 'number') {
      return `<div class="field"><label>${label}</label>
        <input type="number" data-key="${f.key}" value="${v == null ? '' : v}" ${f.min != null ? `min="${f.min}"` : ''} ${f.max != null ? `max="${f.max}"` : ''} step="${f.step || 1}" /></div>`;
    }
    if (f.type === 'range') {
      return `<div class="field"><label>${label}<span class="val" data-val="${f.key}">${formatValue(f, v)}</span></label>
        <input type="range" data-key="${f.key}" min="${f.min}" max="${f.max}" step="${f.step || 0.01}" value="${v == null ? 0 : v}" /></div>`;
    }
    if (f.type === 'color') {
      const hex = toHex(v === 'transparent' || !v ? '#000000' : v);
      return `<div class="field"><label>${label}</label>
        <div class="swatch-row">
          <input type="color" data-key="${f.key}" value="${hex}" />
          <input type="text" data-key="${f.key}" value="${escapeHtml(v == null ? '' : v)}" />
        </div></div>`;
    }
    if (f.type === 'checkbox') {
      return `<label class="check"><input type="checkbox" data-key="${f.key}" ${v ? 'checked' : ''}/><span>${label}</span></label>`;
    }
    if (f.type === 'select') {
      return `<div class="field"><label>${label}</label>
        <select data-key="${f.key}">${(f.options || []).map((o) => `<option value="${o.value}" ${String(o.value) === String(v) ? 'selected' : ''}>${t(o.label)}</option>`).join('')}</select></div>`;
    }
    if (f.type === 'device') {
      if (layer.source && layer.source !== 'device') return '';
      const options = [`<option value="">${t('cameraDevice')}</option>`]
        .concat(cameraDevices.map((d) => `<option value="${escapeHtml(d.deviceId)}" ${layer.deviceId === d.deviceId ? 'selected' : ''}>${escapeHtml(d.label)}</option>`))
        .join('');
      return `<div class="field"><label>${label}</label>
        <div class="file-pick">
          <select data-key="${f.key}" style="flex:1">${options}</select>
          <button class="btn icon-only" data-refresh-devices data-i18n-title="refresh" title="${t('refresh')}">
            <svg class="ico"><use href="#i-loop"/></svg>
          </button>
        </div>
        ${cameraDevices.length ? '' : `<p class="hint">${t('noCameras')}</p>`}</div>`;
    }
    if (f.type === 'screens') {
      if (layer.source !== 'screen') return '';
      const options = [`<option value="">${t('screen')}</option>`]
        .concat(screenSources.map((d) => `<option value="${escapeHtml(d.id)}" ${layer.screenId === d.id ? 'selected' : ''}>${escapeHtml(d.name)}</option>`))
        .join('');
      return `<div class="field"><label>${label}</label>
        <div class="file-pick">
          <select data-key="${f.key}" style="flex:1">${options}</select>
          <button class="btn icon-only" data-refresh-screens title="${t('refresh')}">
            <svg class="ico"><use href="#i-loop"/></svg>
          </button>
        </div>
        ${screenSources.length ? '' : `<p class="hint">${t('noScreens')}</p>`}</div>`;
    }
    if (f.type === 'file') {
      const has = !!layer[f.key];
      return `<div class="field"><label>${label}</label>
        <div class="file-pick">
          <button class="btn" data-file="${f.key}" data-accept="${f.accept || ''}">
            <svg class="ico"><use href="#i-image"/></svg>${t('chooseFile')}
          </button>
          ${has ? `<button class="btn ghost" data-file-clear="${f.key}">${t('clear')}</button>` : ''}
        </div>
        ${has ? `<p class="hint" style="word-break:break-all">${escapeHtml(shorten(layer[f.key]))}</p>` : ''}
      </div>`;
    }
    return '';
  }

  function formatValue(f, v) {
    if (v == null || v === '') return '—';
    if (f.unit === '%') return `${Math.round(Number(v) * 100)}%`;
    if (f.unit === '°') return `${Math.round(Number(v))}°`;
    if (f.unit === '×') return `${Number(v).toFixed(2)}×`;
    if (f.unit === 'x') return `${Number(v).toFixed(1)}×`;
    if (f.unit === 's') return `${Number(v).toFixed(2)}s`;
    if (f.unit === 'px') return `${Number(v).toFixed(1)}px`;
    return String(v);
  }

  function bindSceneInspector() {
    const box = $('#inspector');
    box.oninput = (e) => {
      const prop = e.target.dataset.sceneProp;
      if (!prop) return;
      const sc = currentScene();
      sc[prop] = e.target.value;
      persist();
      if (prop === 'name') { renderScenes(); renderHeader(); }
    };
  }

  function bindInspector() {
    const box = $('#inspector');
    box.addEventListener('input', (e) => {
      const key = e.target.dataset.key;
      if (!key) return;
      const layer = selectedLayer();
      if (!layer) return;
      if (key === 'name') {
        layer.name = e.target.value;
        persist();
        renderLayers();
        return;
      }
      const field = allFields(layer).find((f) => f.key === key);
      if (!field) return;
      layer[key] = parseFieldValue(field, e.target);
      const valEl = box.querySelector(`[data-val="${key}"]`);
      if (valEl) valEl.textContent = formatValue(field, layer[key]);
      persist();
      if (['x', 'y', 'w', 'h', 'opacity'].includes(key)) renderLayers();
      syncPreview(false);
    });

    box.addEventListener('change', (e) => {
      // playlist item duration
      if (e.target.dataset.plSec != null) {
        const layer = selectedLayer();
        const idx = Number(e.target.dataset.plSec);
        if (layer && layer.playlist && layer.playlist[idx]) {
          layer.playlist[idx].seconds = Math.max(1, Number(e.target.value) || 30);
          layer._plStart = null;
          persist();
        }
        return;
      }
      const key = e.target.dataset.key;
      if (!key) return;
      const layer = selectedLayer();
      if (!layer) return;
      const field = allFields(layer).find((f) => f.key === key);
      if (!field) return;
      layer[key] = parseFieldValue(field, e.target);
      persist();
      if (['select', 'checkbox', 'color'].includes(field.type)) {
        renderLayers();
        renderInspector();
      }
      syncPreview(false);
    });

    box.addEventListener('click', async (e) => {
      // link shelf + web status
      const shelfSave = e.target.closest('[data-shelf-save]');
      if (shelfSave) {
        const layer = selectedLayer();
        if (layer && layer.url) {
          const url = layer.url;
          const exists = ensureShelf().some((x) => x.url === url);
          if (!exists) {
            ensureShelf().push({ id: uid('link'), name: LW.scenes.webLabel(url).slice(0, 18), url });
            persist();
          }
          renderInspector();
          setStatus(t('shelfSaved'), 'ok');
        }
        return;
      }
      const shelfUse = e.target.closest('[data-shelf-use]');
      if (shelfUse) {
        const layer = selectedLayer();
        const item = ensureShelf().find((x) => x.id === shelfUse.dataset.shelfUse);
        if (layer && item) {
          layer.url = item.url;
          layer._plStart = null;
          persist(); renderInspector(); syncPreview(false); syncWebPreview();
          setStatus(t('shelfApplied'), 'ok');
        }
        return;
      }
      const shelfDel = e.target.closest('[data-shelf-del]');
      if (shelfDel) {
        state.linkShelf = ensureShelf().filter((x) => x.id !== shelfDel.dataset.shelfDel);
        persist(); renderInspector();
        return;
      }
      if (e.target.closest('[data-web-retry]')) {
        const layer = selectedLayer();
        if (layer && webOverlay) webOverlay.reload(layer.id);
        setStatus(t('webLoading'), 'ok');
        return;
      }

      // playlist editing
      const addUrl = e.target.closest('[data-pl-add-url]');
      if (addUrl) {
        const layer = selectedLayer();
        const input = $('#inspector [data-pl-input]');
        const raw = input ? String(input.value || '').trim() : '';
        if (!layer || !raw) return;
        layer.playlist = layer.playlist || [];
        layer.playlist.push({ name: raw.length > 60 ? `${raw.slice(0, 57)}…` : raw, url: raw, seconds: 30 });
        if (!layer.url) layer.url = raw;
        persist(); renderInspector();
        setStatus(`${t('playlist')} +1`, 'ok');
        return;
      }
      const addFile = e.target.closest('[data-pl-add-file]');
      if (addFile) {
        const layer = selectedLayer();
        if (!layer) return;
        const input = document.createElement('input');
        input.type = 'file';
        input.accept = 'video/*';
        input.onchange = async () => {
          const file = input.files && input.files[0];
          if (!file) return;
          const src = await fileToSrc(file);
          layer.playlist = layer.playlist || [];
          layer.playlist.push({ name: file.name.replace(/\.[^.]+$/, ''), src, seconds: 30 });
          if (!layer.src) layer.src = src;
          persist(); renderInspector(); syncPreview(false);
          setStatus(`${t('playlist')} +1`, 'ok');
        };
        input.click();
        return;
      }
      const del = e.target.closest('[data-pl-del]');
      if (del) {
        const layer = selectedLayer();
        if (!layer || !layer.playlist) return;
        layer.playlist.splice(Number(del.dataset.plDel), 1);
        layer.playlistIndex = 0;
        layer._plStart = null;
        persist(); renderInspector();
        return;
      }

      if (e.target.closest('[data-cam-always]')) {
        state.settings.cameraAlways = !!e.target.closest('[data-cam-always]').checked;
        persist();
        applyCameraGate();
        renderInspector();
        setStatus(state.settings.cameraAlways ? t('cameraAlwaysOn') : t('cameraAuto'), 'ok');
        return;
      }
      if (e.target.closest('[data-refresh-devices]')) {
        cameraDevices = await LW.listCameras();
        renderInspector();
        return;
      }
      if (e.target.closest('[data-refresh-screens]')) {
        screenSources = await listScreens();
        renderInspector();
        return;
      }
      const fileBtn = e.target.closest('[data-file]');
      const clearBtn = e.target.closest('[data-file-clear]');
      const actBtn = e.target.closest('[data-insp-act]');
      const layer = selectedLayer();
      if (fileBtn && layer) {
        const accept = fileBtn.dataset.accept || '';
        const input = document.createElement('input');
        input.type = 'file';
        input.accept = accept;
        input.onchange = async () => {
          const file = input.files && input.files[0];
          if (!file) return;
          if (file.size > 60 * 1024 * 1024) {
            toast('File too large (max 60 MB) — use a smaller asset or a URL.');
            return;
          }
          const value = await fileToSrc(file);
          if (!value) return;
          layer[fileBtn.dataset.file] = value;
          persist(); renderInspector(); syncPreview(false);
        };
        input.click();
        return;
      }
      if (clearBtn && layer) {
        layer[clearBtn.dataset.fileClear] = '';
        persist(); renderInspector(); syncPreview(false);
        return;
      }
      if (actBtn && layer) {
        const sc = currentScene();
        const idx = sc.layers.findIndex((l) => l.id === layer.id);
        if (actBtn.dataset.inspAct === 'dup') {
          const copy = JSON.parse(JSON.stringify(layer));
          copy.id = uid('layer');
          copy.name = `${copy.name} copy`;
          sc.layers.splice(idx + 1, 0, copy);
          selectedLayerId = copy.id;
        } else if (actBtn.dataset.inspAct === 'del') {
          sc.layers.splice(idx, 1);
          selectedLayerId = (sc.layers[sc.layers.length - 1] || {}).id || null;
        }
        persist(); renderLayers(); renderInspector(); syncPreview(false);
      }
    });
  }

  function parseFieldValue(field, input) {
    if (field.type === 'checkbox') return typeof input.checked === 'boolean' ? input.checked : !!input.checked;
    if (field.type === 'range' || field.type === 'number') return Number(input.value);
    if (field.type === 'select') {
      const opt = (field.options || []).find((o) => String(o.value) === String(input.value));
      return opt ? opt.value : input.value;
    }
    return input.value;
  }

  /* ------------------------------------------------------------------ chrome */
  function bindChrome() {
    $('#btnBlackout').addEventListener('click', () => {
      state.blackout = !state.blackout;
      persist(); renderHeader(); syncPreview(false);
    });
    $('#btnFreeze').addEventListener('click', () => {
      state.freeze = !state.freeze;
      persist(); renderHeader(); syncPreview(false);
    });
    $('#langSwitch').addEventListener('click', () => {
      state.lang = state.lang === 'vi' ? 'en' : 'vi';
      i18n.setLang(state.lang);
      persist();
      applyLangLabel();
    });
    $('#btnAddOutput').addEventListener('click', () => {
      const target = displays.find((d) => !state.screens.some((s) => s.displayId === d.id)) || displays[0];
      const s = makeScreen(target);
      state.screens.push(s);
      selectedOutputId = s.id;
      persist(); renderOutputs(); syncPreview(false);
    });
    $('#btnAddScene').addEventListener('click', () => {
      const sc = LW.scenes.createScene(`${t('newScene')} ${state.scenes.length + 1}`);
      state.scenes.push(sc);
      recallScene(sc.id);
    });
    $('#btnGuides').addEventListener('click', () => {
      state.settings.showGuides = state.settings.showGuides === false;
      persist();
      setGuidesVisible(true);
    });
    $('#btnPrefs').addEventListener('click', openPrefs);
    $('#previewWrap').addEventListener('click', (e) => {
      if (e.target.id === 'preview') setGuidesVisible(true);
    });
  }

  function applyLangLabel() {
    $('#langLabel').textContent = state.lang === 'vi' ? 'VI' : 'EN';
  }

  function bindKeyboard() {
    document.addEventListener('keydown', (e) => {
      const tag = (e.target.tagName || '').toLowerCase();
      if (['input', 'textarea', 'select'].includes(tag)) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const k = e.key.toLowerCase();
      if (e.key === 'Enter') { take(); return; }
      if (k === 'd') { toggleLayout(); return; }
      if (k === 'b') { state.blackout = !state.blackout; persist(); renderHeader(); syncPreview(false); }
      else if (k === 'f') { state.freeze = !state.freeze; persist(); renderHeader(); syncPreview(false); }
      else if (k === 'p') { togglePlay(); }
      else if (k === 'n') { nextCue(false); }
      else if (k === 'g') { state.settings.showGuides = state.settings.showGuides === false; persist(); setGuidesVisible(true); renderAll(); }
      else if (/^[1-9]$/.test(k)) {
        const sc = state.scenes[Number(k) - 1];
        if (sc) recallScene(sc.id);
      } else if (e.key === 'Escape') {
        selectedLayerId = null;
        renderLayers(); renderInspector();
      }
    });
  }

  /* ------------------------------------------------------------------- modals */
  function modal({ title, body, actions }) {
    const wrap = document.createElement('div');
    wrap.className = 'modal-wrap';
    wrap.innerHTML = `
      <div class="modal">
        <h3>${escapeHtml(title)}</h3>
        <div class="modal-body">${body}</div>
        <div class="modal-actions"></div>
      </div>`;
    const actionsEl = wrap.querySelector('.modal-actions');
    (actions || []).forEach((a) => {
      const btn = document.createElement('button');
      btn.className = `btn ${a.kind || ''}`;
      btn.textContent = a.label;
      btn.onclick = () => {
        const result = a.onClick ? a.onClick(wrap) : null;
        if (result !== false) wrap.remove();
      };
      actionsEl.appendChild(btn);
    });
    document.body.appendChild(wrap);
    return wrap;
  }

  function askText(title, value) {
    return new Promise((resolve) => {
      const wrap = modal({
        title,
        body: `<input type="text" class="modal-input" value="${escapeHtml(value || '')}" />`,
        actions: [
          { label: t('cancel'), kind: 'ghost', onClick: () => resolve(null) },
          {
            label: t('ok'),
            kind: 'primary',
            onClick: (w) => resolve(w.querySelector('.modal-input').value.trim() || null)
          }
        ]
      });
      const input = wrap.querySelector('.modal-input');
      input.focus();
      input.select();
      input.onkeydown = (e) => {
        if (e.key === 'Enter') { resolve(input.value.trim() || null); wrap.remove(); }
        if (e.key === 'Escape') { resolve(null); wrap.remove(); }
      };
    });
  }

  function confirmDialog(title) {
    return new Promise((resolve) => {
      modal({
        title,
        body: '',
        actions: [
          { label: t('cancel'), kind: 'ghost', onClick: () => resolve(false) },
          { label: t('ok'), kind: 'primary', onClick: () => resolve(true) }
        ]
      });
    });
  }

  async function openPrefs() {
    const info = bridge ? await bridge.getAppInfo() : { version: '1.0.0', platform: 'browser', statePath: 'localStorage' };
    const wrap = modal({
      title: t('settings'),
      body: `
        <div class="insp-section">
          <h3>${t('language')}</h3>
          <div style="display:flex;gap:8px">
            <button class="btn ${state.lang === 'en' ? 'active' : ''}" data-set-lang="en">English</button>
            <button class="btn ${state.lang === 'vi' ? 'active' : ''}" data-set-lang="vi">Tiếng Việt</button>
          </div>
        </div>
        <div class="insp-section">
          <h3>${t('theme')}</h3>
          <div style="display:flex;gap:8px">
            <button class="btn ${state.theme === 'light' ? 'active' : ''}" data-set-theme="light">${t('themeLight')}</button>
            <button class="btn ${state.theme === 'dark' ? 'active' : ''}" data-set-theme="dark">${t('themeDark')}</button>
          </div>
        </div>
        <div class="insp-section">
          <h3>${t('sceneTransition')}</h3>
          <div style="display:flex;gap:8px">
            <select id="prefTransitionType" style="flex:1">
              ${LW.scenes.TRANSITIONS.map((k) => `<option value="${k}" ${state.settings.transition.type === k ? 'selected' : ''}>${t(cueTransitionLabel(k))}</option>`).join('')}
            </select>
            <input id="prefTransitionDur" type="number" min="0" max="3" step="0.1" value="${state.settings.transition.duration}" style="width:78px" />
          </div>
        </div>
        <div class="insp-section">
          <h3>${t('webRemote')}</h3>
          <label class="check"><input type="checkbox" id="prefRemoteEnable" ${state.webremote.enabled ? 'checked' : ''}/><span>${t('remoteEnable')}</span></label>
          <div class="row"><label>${t('remotePort')}</label><input id="prefRemotePort" type="number" min="1024" max="65535" value="${state.webremote.port}" /></div>
          <div class="row"><label>${t('remotePin')}</label><input id="prefRemotePin" type="text" maxlength="8" value="${escapeHtml(state.webremote.pin)}" placeholder="1234" /></div>
          <div id="remoteInfoBox" class="hint" style="margin-top:6px">${t('remoteStopped')}</div>
        </div>
        <div class="insp-section">
          <h3>${t('shortcuts')}</h3>
          <p class="hint">B — ${t('scBlackout')}<br>F — ${t('scFreeze')}<br>P — ${t('play')} / ${t('pause')}<br>N — ${t('next')}<br>G — ${t('scTest')}<br>1…9 — ${t('scScenes')}<br>Esc — ${t('cancel')}</p>
        </div>
        <div class="insp-section">
          <h3>${t('about')}</h3>
          <p class="hint">${t('aboutText')}<br><br>${t('version')} ${info.version} · Electron ${info.electron || '—'} · ${info.platform}</p>
        </div>
        <div class="insp-section">
          <h3>${t('exportJson')}</h3>
          <div style="display:flex;gap:8px">
            <button class="btn" data-export>${t('exportJson')}</button>
            <button class="btn" data-import>${t('importJson')}</button>
          </div>
        </div>`,
      actions: [{ label: t('ok'), kind: 'primary' }]
    });

    const trType = wrap.querySelector('#prefTransitionType');
    if (trType) trType.onchange = () => { state.settings.transition.type = trType.value; persist(); };
    const trDur = wrap.querySelector('#prefTransitionDur');
    if (trDur) trDur.onchange = () => { state.settings.transition.duration = Math.max(0, Number(trDur.value) || 0); persist(); };

    const en = wrap.querySelector('#prefRemoteEnable');
    const portEl = wrap.querySelector('#prefRemotePort');
    const pinEl = wrap.querySelector('#prefRemotePin');
    if (en) en.onchange = () => { state.webremote.enabled = en.checked; persist(); setTimeout(() => refreshRemoteInfo(wrap), 500); };
    if (portEl) portEl.onchange = () => {
      state.webremote.port = Math.min(65535, Math.max(1024, Number(portEl.value) || 7801));
      persist();
      setTimeout(() => refreshRemoteInfo(wrap), 600);
    };
    if (pinEl) pinEl.onchange = () => {
      state.webremote.pin = pinEl.value.trim().slice(0, 8);
      persist();
      setTimeout(() => refreshRemoteInfo(wrap), 600);
    };
    refreshRemoteInfo(wrap);

    wrap.querySelectorAll('[data-set-lang]').forEach((b) => {
      b.onclick = () => {
        state.lang = b.dataset.setLang;
        i18n.setLang(state.lang);
        persist(); applyLangLabel(); renderAll(); wrap.remove(); openPrefs();
      };
    });
    wrap.querySelectorAll('[data-set-theme]').forEach((b) => {
      b.onclick = () => {
        state.theme = b.dataset.setTheme;
        document.body.dataset.theme = state.theme;
        persist(); renderAll(); wrap.remove(); openPrefs();
      };
    });
    wrap.querySelector('[data-export]').onclick = async () => {
      const json = JSON.stringify(state, null, 2);
      try {
        await navigator.clipboard.writeText(json);
        toast(t('exported'));
      } catch (e) {
        const w2 = modal({
          title: t('exportJson'),
          body: `<textarea class="modal-input" rows="12" style="width:100%;font-family:monospace;font-size:11px">${escapeHtml(json)}</textarea>`,
          actions: [{ label: t('ok'), kind: 'primary' }]
        });
        w2.querySelector('textarea').select();
      }
    };
    wrap.querySelector('[data-import]').onclick = () => {
      const w2 = modal({
        title: t('importJson'),
        body: `<textarea class="modal-input" rows="12" style="width:100%;font-family:monospace;font-size:11px" placeholder='{"scenes": [...]}'></textarea>`,
        actions: [
          { label: t('cancel'), kind: 'ghost' },
          {
            label: t('ok'),
            kind: 'primary',
            onClick: (w) => {
              try {
                const parsed = JSON.parse(w.querySelector('textarea').value);
                state = normalize(parsed);
                i18n.setLang(state.lang);
                document.body.dataset.theme = state.theme;
                persist();
                selectedLayerId = (currentScene().layers[0] || {}).id || null;
                renderAll(); syncPreview(true); applyLangLabel();
                toast(t('saved'));
              } catch (err) {
                toast('Invalid JSON');
                return false;
              }
              return true;
            }
          }
        ]
      });
    };
  }

  async function refreshRemoteInfo(wrap) {
    const box = wrap.querySelector('#remoteInfoBox');
    if (!box) return;
    if (!bridge || !bridge.remoteInfo) {
      box.textContent = t('remoteStopped');
      return;
    }
    let info = null;
    try {
      info = await bridge.remoteInfo();
    } catch (e) {
      info = null;
    }
    if (!info || !info.enabled) {
      box.innerHTML = `<span style="color:var(--ink-300)">${t('remoteStopped')}</span>`;
      return;
    }
    const urls = (info.urls || []).map((u) => {
      const full = info.pin ? `${u}?pin=${encodeURIComponent(info.pin)}` : u;
      return `<div style="display:flex;gap:6px;align-items:center;margin-top:5px">
        <code style="flex:1;font-size:11px;word-break:break-all">${escapeHtml(full)}</code>
        <button class="btn mini" data-copy="${escapeHtml(full)}">${t('copy')}</button>
      </div>`;
    }).join('');
    box.innerHTML = `<b style="color:#12a15a">${t('remoteRunning')}</b> · :${info.port}<br><span>${t('remoteHint')}</span>${urls || '<br><i>No LAN address found</i>'}`;
    box.querySelectorAll('[data-copy]').forEach((b) => {
      b.onclick = () => {
        if (navigator.clipboard) navigator.clipboard.writeText(b.dataset.copy).then(() => toast(t('copiedUrl'))).catch(() => {});
      };
    });
  }

  /* ------------------------------------------------------------------ helpers */
  function escapeHtml(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function toHex(v) {
    const s = String(v || '').trim();
    if (/^#[0-9a-f]{6}$/i.test(s)) return s;
    if (/^#[0-9a-f]{3}$/i.test(s)) return '#' + s.slice(1).split('').map((c) => c + c).join('');
    return '#000000';
  }

  function shorten(v) {
    const s = String(v);
    return s.length > 68 ? `${s.slice(0, 42)}…${s.slice(-18)}` : s;
  }

  function fileToSrc(file) {
    return new Promise((resolve) => {
      try {
        if (bridge && bridge.getFilePath) {
          const p = bridge.getFilePath(file);
          if (p) {
            bridge.mediaUrl(p).then((url) => resolve(url)).catch(() => fallback());
            return;
          }
        }
      } catch (e) {
        /* fall through */
      }
      fallback();

      function fallback() {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => resolve('');
        reader.readAsDataURL(file);
      }
    });
  }

  boot();
})();
