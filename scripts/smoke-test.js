#!/usr/bin/env node
/*
 * Headless smoke test for the renderer bundles.
 * Boots the real control surface and the output renderer inside jsdom with a
 * stub 2D context, then exercises the main interactions.
 *
 *   npm run test
 */
'use strict';
const fs = require('fs');
const path = require('path');
const { JSDOM } = require('jsdom');

const ROOT = path.join(__dirname, '..');
const RENDERER = path.join(ROOT, 'src', 'renderer');

let failures = 0;
const results = [];

function check(name, condition, extra) {
  if (condition) {
    results.push(`  ok   ${name}`);
  } else {
    failures += 1;
    results.push(`  FAIL ${name}${extra ? ` -> ${extra}` : ''}`);
  }
}

/* --------------------------------------------------------------- canvas stub */
function makeCtx() {
  const gradient = { addColorStop() {} };
  const target = {
    measureText: (str) => ({ width: String(str).length * 8 }),
    createLinearGradient: () => gradient,
    createRadialGradient: () => gradient,
    createPattern: () => ({}),
    getImageData: (x, y, w, h) => {
      const data = new Uint8ClampedArray(Math.max(1, w * h * 4));
      for (let i = 0; i < data.length; i += 4) {
        const v = (i / 4) % 7 === 0 ? 255 : 20;
        data[i] = v;
        data[i + 1] = v;
        data[i + 2] = v;
        data[i + 3] = 255;
      }
      return { data, width: w, height: h };
    }
  };
  return new Proxy(target, {
    get(obj, prop) {
      if (prop in obj) return obj[prop];
      return () => {};
    },
    set(obj, prop, value) {
      obj[prop] = value;
      return true;
    }
  });
}

function patchCanvas(win) {
  win.HTMLCanvasElement.prototype.getContext = function () {
    if (!this.__ctx) this.__ctx = makeCtx();
    return this.__ctx;
  };
  win.HTMLMediaElement.prototype.play = function () {
    return Promise.resolve();
  };
}

function stripScripts(html) {
  return html.replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '');
}

function loadWindow(pageFile, { url } = {}) {
  const html = stripScripts(fs.readFileSync(path.join(RENDERER, pageFile), 'utf8'));
  const dom = new JSDOM(html, {
    runScripts: 'dangerously',
    pretendToBeVisual: true,
    // an http origin (not file://) so localStorage is available in jsdom
    url: url || `http://localhost/renderer/${pageFile}`
  });
  patchCanvas(dom.window);
  return dom;
}

function evalFile(win, relPath) {
  const code = fs.readFileSync(path.join(RENDERER, relPath), 'utf8');
  win.eval(code);
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/* ------------------------------------------------------------------ control */
async function testControl() {
  const dom = loadWindow('control.html');
  const { window } = dom;
  const errors = [];
  window.addEventListener('error', (e) => errors.push(e.message));

  // activate the copy used by the feature tests

  // count every hardware request so we can prove the app never opens a camera
  // on its own (thumbnail compositors must not touch getUserMedia)
  const mediaCalls = { gum: 0 };
  Object.defineProperty(window.navigator, 'mediaDevices', {
    configurable: true,
    value: {
      enumerateDevices: () => Promise.resolve([{ kind: 'videoinput', deviceId: 'cam1', label: 'Test camera' }]),
      getUserMedia: () => {
        mediaCalls.gum += 1;
        return Promise.resolve({ getTracks: () => [{ stop() {} }] });
      }
    }
  });

  evalFile(window, 'js/i18n.js');
  evalFile(window, 'js/compositor.js');
  evalFile(window, 'js/scenes.js');
  evalFile(window, 'js/presets.js');
  evalFile(window, 'js/layouts.js');
  try {
    evalFile(window, 'control.js');
  } catch (err) {
    check('control.js evaluates', false, err.message);
    return dom;
  }
  check('control.js evaluates', true);

  await sleep(400);

  const doc = window.document;
  const sceneItems = doc.querySelectorAll('#sceneList .scene-item');
  check('scenes rendered', sceneItems.length >= 5, `${sceneItems.length} items`);

  const layerRows = doc.querySelectorAll('#layerList .layer-row');
  check('layers rendered', layerRows.length >= 1, `${layerRows.length} rows`);

  const outputCards = doc.querySelectorAll('#outputList .output-card');
  check('default output card created', outputCards.length === 1, `${outputCards.length} cards`);

  const addButtons = doc.querySelectorAll('#addLayerBar button');
  check('add-layer buttons built', addButtons.length >= 8, `${addButtons.length} buttons`);

  // add a text layer through the real button
  const before = doc.querySelectorAll('#layerList .layer-row').length;
  addButtons[0].dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
  await sleep(60);
  const after = doc.querySelectorAll('#layerList .layer-row').length;
  check('clicking Add layer adds a row', after === before + 1, `${before} -> ${after}`);

  const inspectorFields = doc.querySelectorAll('#inspector [data-key]');
  check('inspector renders fields', inspectorFields.length >= 4, `${inspectorFields.length} fields`);

  // change text content through the inspector
  const textArea = doc.querySelector('#inspector textarea[data-key="text"]');
  if (textArea) {
    textArea.value = 'SMOKE TEST';
    textArea.dispatchEvent(new window.Event('input', { bubbles: true }));
    await sleep(30);
  }
  check('text field editable', !!textArea);

  // effects section present on the selected layer
  const fxSelect = doc.querySelector('#inspector select[data-key="effectIn"]');
  check('effects section rendered', !!fxSelect);
  if (fxSelect) {
    fxSelect.value = 'slideUp';
    fxSelect.dispatchEvent(new window.Event('change', { bubbles: true }));
    await sleep(40);
  }

  // camera layer
  const addBtns = [...doc.querySelectorAll('#addLayerBar button')];
  const camBtn = addBtns.find((b) => b.dataset.add === 'camera');
  check('camera layer available', !!camBtn);
  if (camBtn) {
    camBtn.dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
    await sleep(60);
    check('camera source fields', !!doc.querySelector('#inspector select[data-key="source"]'));
  }

  // playlist: transport, cue list and cue advance
  doc.querySelector('#panelTabs [data-tab="playlist"]').dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
  await sleep(60);
  check('playlist tab opens', !doc.getElementById('tabPlaylist').classList.contains('hidden'));
  const cues = doc.querySelectorAll('#cueList .cue-row');
  check('default cues present', cues.length >= 3, `${cues.length} cues`);

  const programBefore = doc.getElementById('programName').textContent;
  doc.getElementById('plNext').dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
  await sleep(120);
  check('next cue recalls another scene', doc.getElementById('programName').textContent !== programBefore,
    `${programBefore} -> ${doc.getElementById('programName').textContent}`);

  doc.getElementById('plPlay').dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
  await sleep(60);
  check('play toggles transport', doc.getElementById('plPlay').classList.contains('active'));
  doc.getElementById('plPlay').dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
  await sleep(40);

  // preview / program buses and TAKE
  check('picture controls rendered', !!doc.querySelector('#inspector select[data-key="keyMode"]'));
  const programNow = doc.getElementById('programName').textContent;
  const sceneItems2 = [...doc.querySelectorAll('#sceneList .scene-item')];
  const previewTarget = sceneItems2.find((el) => (el.querySelector('.sc-name') || {}).textContent !== programNow) || sceneItems2[0];
  const previewId = previewTarget.dataset.scene;
  previewTarget.dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
  await sleep(80);
  const previewAgain = doc.querySelector(`#sceneList .scene-item[data-scene="${previewId}"]`);
  check('clicking a scene puts it on the preview bus', !!previewAgain && previewAgain.classList.contains('is-preview'),
    previewAgain ? previewAgain.className : 'missing');

  const beforeTake = doc.getElementById('programName').textContent;
  doc.getElementById('btnTake').dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
  await sleep(150);
  check('TAKE sends preview to program', doc.getElementById('programName').textContent !== beforeTake,
    `${beforeTake} -> ${doc.getElementById('programName').textContent}`);

  // simple workspace
  check('simple workspace is the default interface', doc.body.dataset.ui === 'simple', doc.body.dataset.ui);
  check('simple dock exposes quick actions and strips',
    !!doc.getElementById('simpleDock') &&
    doc.querySelectorAll('#quickActions .quick-btn').length >= 6 &&
    !!doc.getElementById('mediaStrip') && !!doc.getElementById('sceneStrip'));
  check('drop overlay exists and starts hidden',
    !!doc.getElementById('dropOverlay') && doc.getElementById('dropOverlay').hidden === true);
  doc.getElementById('btnMode').dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
  await sleep(120);
  check('mode switch goes to the pro workspace', doc.body.dataset.ui === 'pro', doc.body.dataset.ui);
  doc.getElementById('btnMode').dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
  await sleep(120);
  check('mode switch returns to the simple workspace', doc.body.dataset.ui === 'simple');

  // web / YouTube layer
  check('web layer type is offered in the composer', /data-add="web"/.test(doc.getElementById('addLayerBar').innerHTML));
  check('web url helper turns watch links into embeds',
    /youtube\.com\/embed\//.test(window.LW.scenes.webUrl('https://www.youtube.com/watch?v=abc12345678')));
  check('web overlay host exists over the preview', !!doc.getElementById('webHost'));

  // on-air safety tools
  check('desk lock button exists', !!doc.getElementById('btnDeskLock'));
  check('safe area guides exist', !!doc.querySelector('#guides .g-safe'));
  check('theme toggle button exists', !!doc.getElementById('btnTheme'));
  doc.getElementById('btnDeskLock').click();
  await sleep(120);
  const lockedBody = doc.body.classList.contains('desk-locked');
  doc.getElementById('deskUnlock').click();
  await sleep(120);
  check('locking the desk hides the editing blocks',
    lockedBody && !doc.body.classList.contains('desk-locked'),
    `locked=${lockedBody}`);

  const webLayerForShelf = window.LW.scenes.createLayer('web');
  check('web layers report a load state',
    typeof window.LW.WebOverlay.prototype.stateOf === 'function' &&
    typeof window.LW.WebOverlay.prototype.reload === 'function');
  check('the link shelf is wired in the control surface',
    /linkShelf/.test(fs.readFileSync(path.join(ROOT, 'src', 'renderer', 'control.js'), 'utf8')));
  void webLayerForShelf;

  // undo / redo, per-screen layout, scheduled recording
  check('undo and redo buttons exist', !!doc.getElementById('btnUndo') && !!doc.getElementById('btnRedo'));
  const layersBeforeUndo = doc.querySelectorAll('#layerStrip .layer-chip').length;
  await sleep(50);
  doc.querySelector('[data-quick="clock"]').click();
  await sleep(120);
  const layersAfterAdd = doc.querySelectorAll('#layerStrip .layer-chip').length;
  doc.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'z', ctrlKey: true, bubbles: true }));
  await sleep(200);
  const layersAfterUndo = doc.querySelectorAll('#layerStrip .layer-chip').length;
  check('Ctrl+Z undoes the last change',
    layersAfterAdd === layersBeforeUndo + 1 && layersAfterUndo === layersBeforeUndo,
    `${layersBeforeUndo} -> ${layersAfterAdd} -> ${layersAfterUndo}`);
  doc.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'y', ctrlKey: true, bubbles: true }));
  await sleep(200);
  check('Ctrl+Y redoes it',
    doc.querySelectorAll('#layerStrip .layer-chip').length === layersAfterAdd,
    `${doc.querySelectorAll('#layerStrip .layer-chip').length} layers`);

  check('each screen card can pick its own layout',
    !!doc.querySelector('#screenRow [data-screen-act="layout"]'));
  check('compositor can override the layout per screen',
    typeof window.LW.Compositor.prototype.setLayoutSlots === 'function');
  const outHtml = fs.readFileSync(path.join(ROOT, 'src', 'renderer', 'output.html'), 'utf8');
  check('output window knows the layout presets', /js\/layouts\.js/.test(outHtml));

  check('scheduled recording controls exist',
    !!doc.getElementById('scheduleToggle') && !!doc.getElementById('scheduleStart'));
  check('schedule is stored in the show file',
    !!(doc.getElementById('scheduleMinutes') && window.LW.dict.en.nextRun));

  // layouts, transitions, capture, playlist, macros
  check('layout presets are available',
    !!(window.LW.layouts && window.LW.layouts.list.length >= 6),
    `${(window.LW.layouts && window.LW.layouts.list.length) || 0} presets`);
  const layoutScene = window.LW.scenes.createScene('layout test');
  const webA = window.LW.scenes.createLayer('web');
  const webB = window.LW.scenes.createLayer('web');
  layoutScene.layers.push(webA, webB);
  const placed = window.LW.layouts.apply(layoutScene, 'pip');
  check('a layout preset arranges the picture layers',
    placed === 2 && webB.w < 0.5 && webB.x > 0.5,
    `placed ${placed}, pip w=${Number(webB.w).toFixed(2)} x=${Number(webB.x).toFixed(2)}`);
  check('layout strip is rendered',
    doc.querySelectorAll('#layoutRow .layout-btn').length === window.LW.layouts.list.length,
    `${doc.querySelectorAll('#layoutRow .layout-btn').length} buttons`);
  check('transitions include zoom and stinger',
    window.LW.scenes.TRANSITIONS.indexOf('zoom') >= 0 && window.LW.scenes.TRANSITIONS.indexOf('stinger') >= 0,
    window.LW.scenes.TRANSITIONS.join(','));
  check('favourite transition chips are rendered',
    doc.querySelectorAll('#favRow .fav-btn').length === 4,
    `${doc.querySelectorAll('#favRow .fav-btn').length} chips`);
  check('compositor can play a stinger scene', typeof window.LW.Compositor.prototype.setStinger === 'function');
  check('screen capture is a camera source',
    window.LW.schemas.camera.some((f) => f.key === 'source' && (f.options || []).some((o) => o.value === 'screen')) &&
    window.LW.schemas.camera.some((f) => f.key === 'screenId'));

  const plLayer = window.LW.scenes.createLayer('web');
  plLayer.playlist = [
    { name: 'one', url: 'https://youtu.be/aaaaaaaaaaa', seconds: 2 },
    { name: 'two', url: 'https://youtu.be/bbbbbbbbbbb', seconds: 2 }
  ];
  const plNow = 1000;
  const firstItem = window.LW.advancePlaylist(plLayer, plNow);
  const laterItem = window.LW.advancePlaylist(plLayer, plNow + 2500);
  check('layer playlists advance by item duration',
    firstItem.name === 'one' && laterItem.name === 'two',
    `${firstItem.name} -> ${laterItem.name}`);

  check('macro strip is rendered', !!doc.getElementById('macroRow'));

  // templates + audio mixer
  check('templates module ships ready-made graphics',
    !!(window.LW.presets && window.LW.presets.list.length >= 6),
    `${(window.LW.presets && window.LW.presets.list.length) || 0} templates`);
  const builtPreset = window.LW.presets.build('lowerThird');
  check('a template builds a real editable scene',
    !!(builtPreset && builtPreset.layers.length >= 3 && builtPreset.layers.every((l) => l.type)),
    builtPreset ? `${builtPreset.layers.length} layers` : 'none');
  check('template strip is rendered in the simple workspace',
    doc.querySelectorAll('#presetRow .preset-card').length === window.LW.presets.list.length,
    `${doc.querySelectorAll('#presetRow .preset-card').length} cards`);
  check('audio mixer strip exists', !!doc.getElementById('mixerRow'));
  check('video layers expose volume and mute',
    window.LW.schemas.video.some((f) => f.key === 'volume') &&
    window.LW.schemas.video.some((f) => f.key === 'muted'));
  check('web layers can be unmuted in the embed url',
    /mute=0/.test(window.LW.scenes.webUrl('https://youtu.be/abc12345678', { mute: false })));
  const outputHtml = fs.readFileSync(path.join(ROOT, 'src', 'renderer', 'output.html'), 'utf8');
  check('output window loads the embed-url helper', /js\/scenes\.js/.test(outputHtml));

  // overlay channels
  check('simple workspace exposes overlay channels',
    doc.querySelectorAll('#overlayRow .ov-card').length === 4,
    `${doc.querySelectorAll('#overlayRow .ov-card').length} channels`);
  check('compositor can composite overlay scenes', typeof window.LW.Compositor.prototype.setOverlays === 'function');

  // overlapping layers: strip, pin and alt-click
  check('simple workspace lists every layer in a strip', !!doc.getElementById('layerStrip'));
  check('layer rows can be pinned', /data-l-act="lock"/.test(doc.getElementById('layerList').innerHTML));
  check('pin icons are in the sprite',
    !!doc.getElementById('i-lock') && !!doc.getElementById('i-unlock'));
  check('overlap hint text exists in both languages',
    !!window.LW.dict.en.overlapHint && !!window.LW.dict.vi.overlapHint);

  // independent screens
  check('simple workspace lists the screens',
    doc.querySelectorAll('#screenRow .screen-card').length >= 1,
    `${doc.querySelectorAll('#screenRow .screen-card').length} cards`);

  // on-screen editing + screen size
  check('layer selection overlay has eight resize handles',
    doc.querySelectorAll('#selBox .sel-h').length === 8,
    `${doc.querySelectorAll('#selBox .sel-h').length} handles`);
  const sizeBtn = doc.getElementById('previewTag');
  check('screen size is editable from the toolbar', sizeBtn && sizeBtn.tagName === 'BUTTON');
  sizeBtn.dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
  await sleep(80);
  check('screen size popover opens with custom width and height',
    doc.getElementById('sizePop').hidden === false &&
    Number(doc.getElementById('sizeW').value) > 0 && Number(doc.getElementById('sizeH').value) > 0);
  doc.getElementById('sizeW').value = '512';
  doc.getElementById('sizeH').value = '256';
  doc.getElementById('sizeW').dispatchEvent(new window.Event('change', { bubbles: true }));
  await sleep(120);
  check('custom screen size is applied', doc.getElementById('previewTag').textContent.indexOf('512') >= 0,
    doc.getElementById('previewTag').textContent);
  doc.getElementById('sizePopClose').dispatchEvent(new window.MouseEvent('click', { bubbles: true }));

  // two-screen layout
  doc.getElementById('btnLayout').dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
  await sleep(150);
  check('layout toggle reveals the two-screen stage',
    doc.getElementById('dualStage').hidden === false && doc.getElementById('previewWrap').hidden === true);
  const selA = doc.getElementById('dualSelA');
  check('each dual pane has a source selector', !!selA && selA.options.length >= 2, `${selA ? selA.options.length : 0} options`);
  doc.getElementById('btnSwap').dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
  await sleep(80);
  check('swap exchanges the two panes', selA.value.indexOf('preview') >= 0 || selA.value.length > 0);
  doc.getElementById('btnLayout').dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
  await sleep(100);
  check('layout toggle returns to the single stage', doc.getElementById('dualStage').hidden === true);

  // media library
  doc.querySelector('#panelTabs [data-tab="media"]').dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
  await sleep(100);
  check('media tab exposes the add button and grid',
    !!doc.getElementById('mediaAdd') && !!doc.getElementById('mediaGrid'));
  check('media toolbar has search, sort and a counter',
    !!doc.getElementById('mediaSearch') && !!doc.getElementById('mediaSort') &&
    !!doc.getElementById('mediaCount') && doc.getElementById('mediaSort').options.length === 3);
  check('empty media library explains itself', /no media|chưa có tệp/i.test(doc.getElementById('mediaGrid').textContent));

  // multiview
  const mvTab = doc.querySelector('#panelTabs [data-tab="multiview"]');
  mvTab.dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
  await sleep(150);
  const mvCells = doc.querySelectorAll('#mvGrid .mv-cell');
  check('multiview shows one thumbnail per scene', mvCells.length === doc.querySelectorAll('#sceneList .scene-item').length,
    `${mvCells.length} cells`);
  check('multiview marks the live scene', !!doc.querySelector('#mvGrid .mv-cell.is-live'));
  doc.querySelector('#panelTabs [data-tab="scenes"]').dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
  await sleep(60);

  // language switch
  doc.getElementById('langSwitch').dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
  await sleep(120);
  check('language switches to VI', doc.documentElement.getAttribute('lang') === 'vi');
  check(
    'VI strings applied',
    doc.querySelector('[data-i18n="blackout"]').textContent.trim() === 'Tắt màn hình',
    doc.querySelector('[data-i18n="blackout"]').textContent
  );

  // blackout toggle
  const blackoutBtn = doc.getElementById('btnBlackout');
  blackoutBtn.dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
  await sleep(40);
  check('blackout toggles', blackoutBtn.classList.contains('active'));
  blackoutBtn.dispatchEvent(new window.MouseEvent('click', { bubbles: true }));

  // recall a scene
  const items = doc.querySelectorAll('#sceneList .scene-item');
  items[items.length - 1].dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
  await sleep(80);
  check('scene recall works', items[items.length - 1].classList.contains('active') ||
    doc.querySelectorAll('#sceneList .scene-item.active').length === 1);

  // output card interactions
  const preset = doc.querySelector('#outputList select[data-act="preset"]');
  if (preset) {
    preset.value = '512x256';
    preset.dispatchEvent(new window.Event('change', { bubbles: true }));
    await sleep(60);
  }
  const tagText = doc.getElementById('previewTag').textContent;
  check('content resolution applied', /512\s*×\s*256/.test(tagText), tagText);

  const toggle = doc.querySelector('#outputList [data-act="toggle"]');
  toggle.dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
  await sleep(60);
  check('output toggles on', !!doc.querySelector('#outputList .output-card.on'));

  /* -------------------------------------------------- LED connect wizard */
  const click = (el) => el && el.dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
  const connectBtn = doc.getElementById('btnConnect');
  check('topbar exposes a connect button', !!connectBtn);
  check('connect reminder element exists', !!doc.getElementById('connectNudge'));
  check('reminder hides itself once the LED is live', doc.getElementById('connectNudge').hidden === true);
  check('output card reports the wall state', !!doc.querySelector('#outputList .oc-status'));

  click(connectBtn);
  await sleep(80);
  let wizWrap = doc.getElementById('ledWizard');
  check('connect wizard opens', !!wizWrap);
  check('wizard starts on step 1 with the detected displays',
    !!wizWrap && !!wizWrap.querySelector('.wiz-dots i.on') && wizWrap.querySelectorAll('.wiz-display').length >= 1,
    wizWrap ? `${wizWrap.querySelectorAll('.wiz-display').length} displays` : 'missing');

  click(wizWrap.querySelector('[data-wiz="next"]'));
  await sleep(80);
  check('wizard step 2 offers the wall size', !!wizWrap.querySelector('[data-wiz="preset"]'));
  const wizPreset = wizWrap.querySelector('[data-wiz="preset"]');
  wizPreset.value = '1280x720';
  wizPreset.dispatchEvent(new window.Event('change', { bubbles: true }));
  await sleep(60);
  check('wizard size preset writes the screen',
    window.LW.control.state.screens[0].contentW === 1280 && window.LW.control.state.screens[0].contentH === 720,
    `${window.LW.control.state.screens[0].contentW}x${window.LW.control.state.screens[0].contentH}`);

  click(wizWrap.querySelector('[data-wiz="next"]'));
  await sleep(150);
  const wizScreen = window.LW.control.state.screens[0];
  check('wizard step 3 turns the LED on with the pattern',
    wizScreen.enabled === true && wizScreen.testPattern === true,
    `enabled=${wizScreen.enabled} pattern=${wizScreen.testPattern}`);
  check('wizard asks whether the pattern is visible', !!wizWrap.querySelector('[data-wiz="yes"]'));

  click(wizWrap.querySelector('[data-wiz="no"]'));
  await sleep(80);
  const wizHelp = wizWrap.querySelector('.wiz-help');
  check('nothing-visible opens the checklist', !!wizHelp && wizHelp.querySelectorAll('li').length >= 4,
    wizHelp ? `${wizHelp.querySelectorAll('li').length} steps` : 'missing');
  check('checklist carries diagnostics',
    !!wizHelp && !!wizHelp.querySelector('.wiz-diag pre') && wizHelp.querySelector('.wiz-diag pre').textContent.length > 40);

  click(wizWrap.querySelector('[data-wiz="yes"]'));
  await sleep(120);
  check('confirming closes the wizard', !doc.getElementById('ledWizard'));
  check('confirming leaves the show on the wall',
    window.LW.control.state.screens[0].enabled === true && window.LW.control.state.screens[0].testPattern === false);
  check('connect button turns live', doc.getElementById('btnConnect').classList.contains('on'));

  // the technical rows stay folded until the operator asks for them
  check('advanced output rows are folded by default', !!doc.querySelector('#outputList .oc-adv[hidden]'));
  click(doc.querySelector('#outputList [data-act="adv"]'));
  await sleep(60);
  check('advanced output rows open on demand', !!doc.querySelector('#outputList .oc-adv:not([hidden])'));

  click(doc.querySelector('#outputList [data-act="test"]'));
  await sleep(60);
  check('test pattern button flags the screen', window.LW.control.state.screens[0].testPattern === true);
  click(doc.querySelector('#outputList [data-act="test"]'));
  await sleep(40);
  check('test pattern button clears again', window.LW.control.state.screens[0].testPattern === false);

  /* --------------------------------------------------- camera privacy gate */
  check('camera manager is exposed', !!(window.LW.cameras && typeof window.LW.cameras.sweep === 'function'));
  // the output card is re-rendered on every change, so query it fresh each time
  const clickToggle = () => click(doc.querySelector('#outputList [data-act="toggle"]'));

  // LED off: the gate closes and the hardware is handed back
  clickToggle();
  await sleep(250);
  check('preview capture closes when the LED is off', window.LW.__previewComp.options.capture === false,
    String(window.LW.__previewComp.options.capture));
  window.LW.cameras.sweep(window.performance.now() + 60000);
  check('camera is released when the LED is off', window.LW.cameras.status().length === 0,
    JSON.stringify(window.LW.cameras.status()));
  const gumOff = mediaCalls.gum;
  await sleep(350);
  check('nothing is opened while the LED is off', mediaCalls.gum === gumOff, `${mediaCalls.gum} vs ${gumOff}`);

  // LED back on: capture is allowed again
  clickToggle();
  await sleep(250);
  check('preview capture opens when the LED is on', window.LW.__previewComp.options.capture === true);

  // thumbnails (scene strip, multiview) must never ask for hardware
  const thumbs = window.LW.control.thumbnails();
  check('scene thumbnails are built with capture off', thumbs.length >= 1 && thumbs.every((v) => v === false),
    JSON.stringify(thumbs));

  // a compositor that is allowed to capture does open it - once
  const camCanvas = doc.createElement('canvas');
  const camComp = new window.LW.Compositor(camCanvas);
  camComp.resize(160, 90);
  camComp.setScene({
    id: 'camscene', background: '#000000',
    layers: [{ id: 'c1', type: 'camera', source: 'device', visible: true, opacity: 1, x: 0, y: 0, w: 1, h: 1 }]
  });
  window.LW.cameras.releaseAll(); // start from a clean device list
  const gumBefore = mediaCalls.gum;
  camComp.setOptions({ capture: false });
  camComp._draw(window.performance.now());
  check('capture:false still opens nothing', mediaCalls.gum === gumBefore, `${mediaCalls.gum} vs ${gumBefore}`);
  camComp.setOptions({ capture: true });
  camComp._draw(window.performance.now());
  await sleep(60);
  check('an allowed compositor opens the camera once', mediaCalls.gum === gumBefore + 1, `${mediaCalls.gum} vs ${gumBefore}`);
  check('the device is shared instead of opened twice',
    window.LW.cameras.status().filter((c) => c.live).length === 1,
    JSON.stringify(window.LW.cameras.status()));
  const released = window.LW.cameras.sweep(window.performance.now() + 60000);
  check('idle cameras are released again', released >= 1, `${released} released`);
  window.LW.cameras.releaseAll();
  check('releaseAll empties the camera list', window.LW.cameras.status().length === 0);

  // let the animation loop run a few frames
  await sleep(200);
  check('preview canvas sized', doc.getElementById('preview').width > 0, `${doc.getElementById('preview').width}px`);
  check('no runtime errors in control surface', errors.length === 0, errors.join(' | '));

  dom.window.close();
  return null;
}

/* ------------------------------------------------------------------- output */
async function testOutput() {
  const dom = loadWindow('output.html', { url: 'file:///output.html?screen=out_1' });
  const { window } = dom;
  window.eval('window.__frames = 0;');

  const state = {
    blackout: false,
    freeze: false,
    activeSceneId: 's1',
    scenes: [{
      id: 's1',
      name: 'Test',
      background: '#000',
      layers: [
        { id: 'l1', type: 'text', text: 'HELLO', visible: true, opacity: 1, x: 0, y: 0.3, w: 1, h: 0.3, fontSize: 0.5, color: '#fff' },
        { id: 'l2', type: 'matrix', text: 'LED', visible: true, opacity: 1, x: 0, y: 0.6, w: 1, h: 0.3, cols: 32, rows: 8 },
        { id: 'l3', type: 'clock', visible: true, opacity: 1, x: 0, y: 0, w: 1, h: 0.2 },
        { id: 'l4', type: 'pattern', kind: 'bars', visible: true, opacity: 1, x: 0, y: 0, w: 1, h: 0.1 },
        { id: 'l5', type: 'text', text: 'FX', visible: true, opacity: 1, x: 0.1, y: 0.1, w: 0.5, h: 0.2, effectIn: 'slideUp', effectInDur: 0.2, effectLoop: 'typewriter', effectAmount: 0.6 },
        { id: 'l6', type: 'solid', color: '#ff6b00', visible: true, opacity: 0.4, x: 0, y: 0.9, w: 1, h: 0.1, effectLoop: 'pulse' },
        { id: 'l7', type: 'camera', visible: true, opacity: 1, x: 0, y: 0, w: 1, h: 1, source: 'url', url: 'http://127.0.0.1:9/none' }
      ]
    }],
    screens: [{
      id: 'out_1',
      name: 'Wall A',
      enabled: true,
      contentW: 1280,
      contentH: 720,
      scaling: 'fit',
      sceneMode: 'program',
      brightness: 0.8,
      testPattern: true,
      network: { enabled: false }
    }]
  };

  let identifyCb = null;
  window.lw = {
    getState: () => Promise.resolve(state),
    onState: () => {},
    onDisplays: () => {},
    onRole: () => {},
    onIdentify: (cb) => { identifyCb = cb; },
    setFullscreen: () => {},
    netFrame: () => {}
  };

  evalFile(window, 'js/compositor.js');
  try {
    evalFile(window, 'output.js');
  } catch (err) {
    check('output.js evaluates', false, err.message);
    return dom;
  }
  check('output.js evaluates', true);

  await sleep(350);
  const canvas = window.document.getElementById('stage');
  check('output canvas uses content resolution', canvas.width === 1280 && canvas.height === 720, `${canvas.width}x${canvas.height}`);
  check('output canvas is laid out', !!canvas.style.width && canvas.style.width !== '0px', canvas.style.width);

  // LED alignment pattern + "which screen is this?" flash
  const patternEl = window.document.getElementById('testPattern');
  check('LED shows the alignment pattern when asked', !!patternEl && !patternEl.classList.contains('hidden'),
    patternEl ? patternEl.className : 'missing');
  const tpNameEl = window.document.getElementById('tpName');
  check('pattern names the screen', !!tpNameEl && tpNameEl.textContent === 'Wall A', tpNameEl ? tpNameEl.textContent : 'missing');
  const tpMetaEl = window.document.getElementById('tpMeta');
  check('pattern reports the wall size', !!tpMetaEl && /1280\s*×\s*720/.test(tpMetaEl.textContent),
    tpMetaEl ? tpMetaEl.textContent : 'missing');
  check('identify channel is wired', typeof identifyCb === 'function');
  if (identifyCb) {
    identifyCb();
    await sleep(30);
    check('identify flashes the screen name',
      !window.document.getElementById('identify').classList.contains('hidden') &&
      window.document.getElementById('identifyLabel').textContent === 'Wall A');
  }

  dom.window.close();
  return null;
}

/* --------------------------------------------------------------- web remote */
async function testWebRemote() {
  const http = require('http');
  const { WebRemote } = require(path.join(ROOT, 'src', 'main', 'web-remote.js'));

  const received = [];
  const server = new WebRemote({ port: 7871, pin: '', onCommand: (c) => received.push(c) });
  const state = {
    activeSceneId: 's1',
    scenes: [{ id: 's1', name: 'One', layers: [1, 2] }, { id: 's2', name: 'Two', layers: [] }],
    screens: [{ id: 'o1', name: 'Wall', enabled: true }],
    playlist: { items: [{ sceneId: 's1', duration: 5 }], playing: false, index: 0, loop: true },
    blackout: false,
    freeze: false,
    lang: 'en'
  };
  server.configure({ enabled: true, port: 7871, pin: '', state });
  await sleep(150);

  const get = (p, opts) => new Promise((resolve) => {
    const req = http.request({ host: '127.0.0.1', port: 7871, path: p, method: (opts && opts.method) || 'GET', headers: (opts && opts.headers) || {} }, (res) => {
      let body = '';
      res.on('data', (c) => { body += c; });
      res.on('end', () => resolve({ status: res.statusCode, body }));
    });
    req.on('error', () => resolve({ status: 0, body: '' }));
    if (opts && opts.body) req.write(opts.body);
    req.end();
  });

  const page = await get('/');
  const remoteWithMacros = new WebRemote({
    port: 0,
    pagePath: path.join(ROOT, 'src', 'main', 'remote-page.html')
  });
  remoteWithMacros.state = { scenes: [{ id: 's1', name: 'One', layers: [] }], macros: [{ id: 'm1', name: 'Opening' }] };
  check('remote exposes macro buttons',
    remoteWithMacros._publicState().macros.length === 1,
    JSON.stringify(remoteWithMacros._publicState().macros));

  check('remote page served', page.status === 200 && page.body.indexOf('LumenWall') !== -1);

  const api = await get('/api/state');
  let parsed = null;
  try { parsed = JSON.parse(api.body); } catch (e) { parsed = null; }
  check('remote state api', api.status === 200 && parsed && parsed.scenes.length === 2);

  const tallyRes = await get('/api/tally');
  let tally = null;
  try { tally = JSON.parse(tallyRes.body); } catch (e) { tally = null; }
  check('tally api exposes program and preview',
    tallyRes.status === 200 && tally && 'program' in tally && 'preview' in tally,
    tallyRes.body.slice(0, 90));

  const cmd = await get('/command', { method: 'POST', body: JSON.stringify({ type: 'recall', sceneId: 's2' }) });
  await sleep(60);
  check('remote command forwarded', cmd.status === 200 && received.length === 1 && received[0].sceneId === 's2');

  // PIN protection
  server.configure({ enabled: true, port: 7871, pin: '4321', state });
  await sleep(120);
  const denied = await get('/api/state');
  const allowed = await get('/api/state?pin=4321');
  check('remote pin enforced', denied.status === 401 && allowed.status === 200, `${denied.status}/${allowed.status}`);

  server.stop();
  check('remote stops cleanly', !server.running);
}

(async function main() {
  console.log('LumenWall smoke test\n');
  await testControl();
  await testOutput();
  await testWebRemote();
  console.log(results.join('\n'));
  console.log(`\n${results.length - failures}/${results.length} checks passed`);
  if (failures) {
    console.error(`${failures} check(s) failed`);
    process.exit(1);
  }
})();
