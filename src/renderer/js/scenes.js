/* LumenWall - factories, defaults and inspector schemas */
(function () {
  'use strict';
  const LW = (window.LW = window.LW || {});

  let seq = 0;
  function uid(prefix) {
    seq += 1;
    return `${prefix || 'id'}_${Date.now().toString(36)}${seq.toString(36)}`;
  }

  const LAYER_TYPES = ['text', 'image', 'video', 'camera', 'web', 'clock', 'countdown', 'solid', 'gradient', 'matrix', 'pattern'];

  function baseLayer(type, patch) {
    return Object.assign({
      id: uid('layer'),
      type,
      name: type,
      visible: true,
      opacity: 1,
      x: 0,
      y: 0,
      w: 1,
      h: 1,
      rotation: 0,
      blend: 'normal',
      effectIn: 'none',
      effectInDur: 0.7,
      effectLoop: 'none',
      effectAmount: 0.6,
      effectSpeed: 1,
      cropL: 0,
      cropR: 0,
      cropT: 0,
      cropB: 0,
      filterBrightness: 1,
      filterContrast: 1,
      filterSaturation: 1,
      filterBlur: 0,
      keyMode: 'none',
      keyColor: '#00ff00',
      keyTolerance: 0.32,
      keySoftness: 0.14
    }, patch || {});
  }

  const builders = {
    text: () => baseLayer('text', {
      name: 'Text',
      text: 'LUMENWALL',
      fontSize: 0.16,
      fontWeight: 800,
      fontFamily: 'Inter, "Segoe UI", system-ui, sans-serif',
      color: '#ffffff',
      align: 'center',
      valign: 'middle',
      lineHeight: 1.1,
      scroll: 'none',
      speed: 160,
      glow: true,
      glowColor: '#ff6b00',
      strokeWidth: 0,
      strokeColor: '#000000',
      background: 'transparent',
      y: 0.36,
      h: 0.28
    }),
    image: () => baseLayer('image', { name: 'Image', src: '', fit: 'contain' }),
    video: () => baseLayer('video', { name: 'Video', src: '', fit: 'cover', loop: true, muted: true, volume: 1 }),
    camera: () => baseLayer('camera', {
      name: 'Camera',
      source: 'device',
      deviceId: '',
      url: 'http://127.0.0.1:8089/stream.mjpg',
      fit: 'cover',
      mirror: false
    }),
    web: () => baseLayer('web', {
      name: 'Web / YouTube',
      url: 'https://www.youtube.com/watch?v=aqz-KE-bpKQ',
      fit: 'cover',
      muted: true,
      volume: 0.8
    }),
    clock: () => baseLayer('clock', {
      name: 'Clock',
      color: '#ffffff',
      fontSize: 0.3,
      fontWeight: 700,
      align: 'center',
      valign: 'middle',
      showSeconds: true,
      showDate: true,
      showWeekday: true,
      hour12: false,
      timeZone: '',
      glow: false
    }),
    countdown: () => baseLayer('countdown', {
      name: 'Countdown',
      color: '#ff6b00',
      fontSize: 0.25,
      fontWeight: 800,
      align: 'center',
      valign: 'middle',
      mode: 'duration',
      durationSec: 300,
      target: new Date(Date.now() + 3600 * 1000).toISOString().slice(0, 16),
      showHours: true,
      endText: '00:00',
      glow: true
    }),
    solid: () => baseLayer('solid', { name: 'Solid', color: '#ff6b00' }),
    gradient: () => baseLayer('gradient', { name: 'Gradient', from: '#ff6b00', to: '#ffd9b8', angle: 45, animate: false, speed: 20 }),
    matrix: () => baseLayer('matrix', {
      name: 'LED matrix',
      text: 'LUMENWALL  •  LIVE  ',
      cols: 96,
      rows: 32,
      color: '#ff6b00',
      offColor: '#12100e',
      dotScale: 1,
      speed: 45,
      scroll: true,
      textScale: 0.75,
      y: 0.36,
      h: 0.28
    }),
    pattern: () => baseLayer('pattern', { name: 'Pattern', kind: 'bars', count: 16, label: '' })
  };

  /** Turn a pasted link into something that can be embedded in a frame. */
  function webUrl(input, opts) {
    const mute = !(opts && opts.mute === false);
    const muteArg = mute ? 'mute=1' : 'mute=0';
    const raw = String(input || '').trim();
    if (!raw) return '';
    const yt = raw.match(/(?:youtube\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/|live\/)|youtu\.be\/)([A-Za-z0-9_-]{6,})/i);
    const listMatch = raw.match(/[?&]list=([A-Za-z0-9_-]+)/i);
    if (yt) {
      const id = yt[1];
      const params = [
        'autoplay=1',
        muteArg,
        'controls=0',
        'modestbranding=1',
        'rel=0',
        'playsinline=1',
        'loop=1',
        listMatch ? `playlist=${listMatch[1]}` : `playlist=${id}`
      ];
      return `https://www.youtube.com/embed/${id}?${params.join('&')}`;
    }
    if (listMatch && /youtube\.com/i.test(raw)) {
      return `https://www.youtube.com/embed/videoseries?list=${listMatch[1]}&autoplay=1&${muteArg}&controls=0&loop=1`;
    }
    if (!/^https?:\/\//i.test(raw)) return `https://${raw}`;
    return raw;
  }

  /** Short label for the painting placeholder. */
  function webLabel(input) {
    const raw = String(input || '').trim();
    if (!raw) return 'WEB';
    try {
      const url = new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`);
      return url.hostname.replace(/^www\./, '').toUpperCase();
    } catch (e) {
      return 'WEB';
    }
  }

  function createLayer(type) {
    return (builders[type] || builders.solid)();
  }

  function createScene(name) {
    return {
      id: uid('scene'),
      name: name || 'Scene',
      background: '#080502',
      layers: []
    };
  }

  function defaultScenes() {
    const welcome = createScene('Welcome');
    welcome.background = '#0b0602';
    welcome.layers = [
      Object.assign(builders.gradient(), { from: '#2a1405', to: '#0b0602', angle: 90, id: uid('layer') }),
      Object.assign(builders.text(), {
        id: uid('layer'),
        name: 'Title',
        text: 'LUMENWALL',
        fontSize: 0.15,
        y: 0.3,
        h: 0.22,
        glow: true
      }),
      Object.assign(builders.text(), {
        id: uid('layer'),
        name: 'Subtitle',
        text: 'LED screen controller  ·  Điều khiển màn hình LED  ·  ',
        fontSize: 0.042,
        fontWeight: 600,
        y: 0.6,
        h: 0.12,
        color: '#ffb27a',
        glow: false,
        scroll: 'left',
        speed: 110
      })
    ];

    const info = createScene('Info board');
    info.background = '#000000';
    info.layers = [
      Object.assign(builders.solid(), { color: '#120a04' }),
      Object.assign(builders.text(), {
        id: uid('layer'),
        text: 'WELCOME',
        fontSize: 0.075,
        y: 0.1,
        h: 0.2,
        color: '#ff6b00'
      }),
      Object.assign(builders.clock(), {
        id: uid('layer'),
        y: 0.34,
        h: 0.34,
        fontSize: 0.3,
        color: '#ffffff',
        showDate: true
      }),
      Object.assign(builders.text(), {
        id: uid('layer'),
        text: 'Have a great show',
        fontSize: 0.035,
        y: 0.74,
        h: 0.12,
        color: '#ffb27a',
        glow: false
      })
    ];

    const timer = createScene('Countdown');
    timer.background = '#000000';
    timer.layers = [
      Object.assign(builders.gradient(), { from: '#3a1400', to: '#000000', angle: 90 }),
      Object.assign(builders.text(), {
        id: uid('layer'),
        text: 'STARTING IN',
        fontSize: 0.045,
        y: 0.18,
        h: 0.14,
        color: '#ffb27a',
        glow: false
      }),
      Object.assign(builders.countdown(), { id: uid('layer'), y: 0.32, h: 0.4, durationSec: 300 })
    ];

    const matrixScene = createScene('LED matrix');
    matrixScene.background = '#000000';
    matrixScene.layers = [Object.assign(builders.matrix(), { id: uid('layer'), y: 0, h: 1 })];

    const test = createScene('Test pattern');
    test.background = '#000000';
    test.layers = [Object.assign(builders.pattern(), { id: uid('layer'), kind: 'grid', count: 24 })];

    return [welcome, info, timer, matrixScene, test];
  }

  function defaultState() {
    const scenes = defaultScenes();
    return {
      version: 1,
      lang: 'en',
      theme: 'light',
      blackout: false,
      freeze: false,
      scenes,
      activeSceneId: scenes[0].id,
      screens: [],
      previewSceneId: scenes[0].id,
      layout: 'single',
      dual: { a: 'preview', b: 'program' },
      media: [],
      playlist: {
        items: scenes.map((sc, i) => ({
          id: uid('cue'),
          sceneId: sc.id,
          duration: [12, 10, 15, 8, 6][i] || 10,
          transition: 'fade',
          transitionDur: 0.6
        })),
        playing: false,
        index: 0,
        loop: true
      },
      webremote: { enabled: false, port: 7801, pin: '' },
      settings: {
        outputFps: 60,
        showGuides: true,
        transition: { type: 'fade', duration: 0.4 }
      }
    };
  }

  /* ------------------------------------------------------------------ *
   * Inspector schemas
   * ------------------------------------------------------------------ */
  const F = {
    text: (key, label, extra) => Object.assign({ key, type: 'text', label }, extra),
    area: (key, label, extra) => Object.assign({ key, type: 'textarea', label }, extra),
    color: (key, label) => ({ key, type: 'color', label }),
    range: (key, label, min, max, step, unit) => ({ key, type: 'range', label, min, max, step, unit }),
    num: (key, label, min, max, step) => ({ key, type: 'number', label, min, max, step }),
    select: (key, label, options) => ({ key, type: 'select', label, options }),
    check: (key, label) => ({ key, type: 'checkbox', label })
  };

  const geometry = [
    F.range('x', 'x', 0, 1, 0.005, '%'),
    F.range('y', 'y', 0, 1, 0.005, '%'),
    F.range('w', 'width', 0, 1, 0.005, '%'),
    F.range('h', 'height', 0, 1, 0.005, '%')
  ];

  const alignOpts = [
    { value: 'left', label: 'left' },
    { value: 'center', label: 'center' },
    { value: 'right', label: 'right' }
  ];
  const valignOpts = [
    { value: 'top', label: 'top' },
    { value: 'middle', label: 'middle' },
    { value: 'bottom', label: 'bottom' }
  ];
  const scrollOpts = [
    { value: 'none', label: 'none' },
    { value: 'left', label: 'scrollLeft' },
    { value: 'right', label: 'scrollRight' },
    { value: 'up', label: 'scrollUp' },
    { value: 'down', label: 'scrollDown' }
  ];

  const textFields = [
    F.check('glow', 'glow'),
    F.color('glowColor', 'color'),
    F.range('strokeWidth', 'stroke', 0, 0.12, 0.005, '%'),
    F.color('strokeColor', 'color'),
    F.check('clip', 'showHide')
  ];

  const schemas = {
    text: [
      F.area('text', 'text'),
      F.range('fontSize', 'fontSize', 0.01, 0.8, 0.005, '%'),
      F.select('fontWeight', 'fontWeight', [
        { value: 300, label: '300' }, { value: 400, label: '400' },
        { value: 600, label: '600' }, { value: 700, label: '700' }, { value: 800, label: '800' }
      ]),
      F.text('fontFamily', 'fontFamily'),
      F.color('color', 'textColor'),
      F.color('background', 'backgroundColor'),
      F.select('align', 'align', alignOpts),
      F.select('valign', 'valign', valignOpts),
      F.text('dataUrl', 'dataSource'),
      F.text('dataPath', 'dataPath'),
      F.num('dataRefresh', 'refreshSeconds', 1, 3600, 1),
      F.select('scroll', 'scroll', scrollOpts),
      F.num('speed', 'speed', 10, 800, 5),
      ...textFields
    ],
    clock: [
      F.range('fontSize', 'fontSize', 0.01, 0.8, 0.005, '%'),
      F.color('color', 'textColor'),
      F.check('showSeconds', 'showSeconds'),
      F.check('showDate', 'showDate'),
      F.check('showWeekday', 'showWeekday'),
      F.check('hour12', 'hour12'),
      F.text('timeZone', 'timeZone'),
      ...textFields
    ],
    countdown: [
      F.range('fontSize', 'fontSize', 0.01, 0.8, 0.005, '%'),
      F.color('color', 'textColor'),
      F.select('mode', 'mode', [
        { value: 'duration', label: 'duration' },
        { value: 'target', label: 'target' }
      ]),
      F.num('durationSec', 'duration', 1, 86400, 1),
      F.text('target', 'target'),
      F.text('endText', 'endText'),
      F.check('showHours', 'showSeconds'),
      ...textFields
    ],
    solid: [F.color('color', 'color')],
    gradient: [
      F.color('from', 'from'),
      F.color('to', 'to'),
      F.range('angle', 'angle', 0, 360, 1, '°'),
      F.check('animate', 'animate'),
      F.num('speed', 'speed', 0, 400, 1)
    ],
    matrix: [
      F.text('text', 'text'),
      F.num('cols', 'cols', 8, 256, 1),
      F.num('rows', 'rows', 8, 128, 1),
      F.color('color', 'dotColor'),
      F.color('offColor', 'offColor'),
      F.range('dotScale', 'dotScale', 0.3, 1.4, 0.05, '×'),
      F.check('scroll', 'scroll'),
      F.num('speed', 'speed', 0, 400, 1),
      F.range('textScale', 'fontSize', 0.2, 1.2, 0.05, '×')
    ],
    web: [
      F.text('url', 'webUrl'),
      F.select('fit', 'fit', [
        { value: 'cover', label: 'fill' },
        { value: 'contain', label: 'fit' }
      ]),
      F.check('muted', 'mute'),
      F.range('volume', 'volume', 0, 1, 0.01, '%')
    ],
    pattern: [
      F.select('kind', 'patternKind', [
        { value: 'bars', label: 'bars' },
        { value: 'checker', label: 'checker' },
        { value: 'grid', label: 'grid' },
        { value: 'gradient', label: 'from' }
      ]),
      F.num('count', 'cols', 2, 64, 1),
      F.text('label', 'label')
    ],
    camera: [
      F.select('source', 'source', [
        { value: 'device', label: 'cameraDevice' },
        { value: 'screen', label: 'screenSource' },
        { value: 'url', label: 'cameraUrl' }
      ]),
      { key: 'deviceId', type: 'device', label: 'camera' },
      { key: 'screenId', type: 'screens', label: 'screen' },
      F.text('url', 'streamUrl'),
      F.select('fit', 'fitMode', [
        { value: 'contain', label: 'contain' },
        { value: 'cover', label: 'cover' },
        { value: 'stretch', label: 'stretch' }
      ]),
      F.check('mirror', 'mirror')
    ],
    image: [
      { key: 'src', type: 'file', accept: 'image/*', label: 'source' },
      F.select('fit', 'fitMode', [
        { value: 'contain', label: 'contain' },
        { value: 'cover', label: 'cover' },
        { value: 'stretch', label: 'stretch' }
      ])
    ],
    video: [
      { key: 'src', type: 'file', accept: 'video/*', label: 'source' },
      F.select('fit', 'fitMode', [
        { value: 'contain', label: 'contain' },
        { value: 'cover', label: 'cover' },
        { value: 'stretch', label: 'stretch' }
      ]),
      F.check('loop', 'loop'),
      F.check('muted', 'muted'),
      F.range('volume', 'volume', 0, 1, 0.01, '%')
    ]
  };

  /* effects that every layer can use */
  const effectFields = [
    {
      key: 'effectIn', type: 'select', label: 'effectIn',
      options: [
        { value: 'none', label: 'none' },
        { value: 'fade', label: 'fxFade' },
        { value: 'slideUp', label: 'fxSlideUp' },
        { value: 'slideDown', label: 'fxSlideDown' },
        { value: 'slideLeft', label: 'fxSlideLeft' },
        { value: 'slideRight', label: 'fxSlideRight' },
        { value: 'zoom', label: 'fxZoom' },
        { value: 'wipe', label: 'fxWipe' },
        { value: 'rise', label: 'fxRise' }
      ]
    },
    F.range('effectInDur', 'duration', 0, 5, 0.05, 's'),
    {
      key: 'effectLoop', type: 'select', label: 'effectLoop',
      options: [
        { value: 'none', label: 'none' },
        { value: 'pulse', label: 'fxPulse' },
        { value: 'blink', label: 'fxBlink' },
        { value: 'float', label: 'fxFloat' },
        { value: 'sway', label: 'fxSway' },
        { value: 'kenburns', label: 'fxKenburns' },
        { value: 'typewriter', label: 'fxTypewriter' }
      ]
    },
    F.range('effectAmount', 'amount', 0, 1, 0.01, '%'),
    F.range('effectSpeed', 'speed', 0.1, 5, 0.1, 'x')
  ];

  /* crop, colour correction and keying - available on every layer */
  const adjustFields = [
    F.range('cropL', 'cropLeft', 0, 0.45, 0.005, '%'),
    F.range('cropR', 'cropRight', 0, 0.45, 0.005, '%'),
    F.range('cropT', 'cropTop', 0, 0.45, 0.005, '%'),
    F.range('cropB', 'cropBottom', 0, 0.45, 0.005, '%'),
    F.range('filterBrightness', 'brightness', 0, 2, 0.01, 'x'),
    F.range('filterContrast', 'contrast', 0, 2, 0.01, 'x'),
    F.range('filterSaturation', 'saturation', 0, 2, 0.01, 'x'),
    F.range('filterBlur', 'blur', 0, 20, 0.5, 'px'),
    {
      key: 'keyMode', type: 'select', label: 'keyMode',
      options: [
        { value: 'none', label: 'keyNone' },
        { value: 'chroma', label: 'keyChroma' },
        { value: 'luma', label: 'keyLuma' }
      ]
    },
    F.color('keyColor', 'keyColor'),
    F.range('keyTolerance', 'tolerance', 0, 1, 0.01, '%'),
    F.range('keySoftness', 'softness', 0.01, 0.5, 0.01, '%')
  ];

  const TRANSITIONS = ['cut', 'fade', 'dip', 'wipe', 'slide', 'zoom', 'stinger'];

  LW.scenes = { createScene, createLayer, builders, LAYER_TYPES, defaultState, uid, TRANSITIONS, webUrl, webLabel };
  LW.effectFields = effectFields;
  LW.adjustFields = adjustFields;
  LW.schemas = schemas;
  LW.geometryFields = geometry;
})();
