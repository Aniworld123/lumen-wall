/*
 * LumenWall - layout presets.
 *
 * A preset arranges the picture layers (image, video, camera, web) of a scene
 * into a known good composition: full frame, picture in picture, split screen,
 * three columns, a small logo corner. Everything stays a normal layer afterwards,
 * so a preset is a starting point, never a cage.
 */
(function () {
  'use strict';
  const LW = (window.LW = window.LW || {});

  const MEDIA = ['image', 'video', 'camera', 'web'];

  const LAYOUTS = [
    {
      id: 'single',
      title: 'layoutSingle',
      slots: [[0, 0, 1, 1]]
    },
    {
      id: 'pip',
      title: 'layoutPip',
      slots: [
        [0, 0, 1, 1],
        [0.63, 0.06, 0.33, 0.33]
      ]
    },
    {
      id: 'split',
      title: 'layoutSplit',
      slots: [
        [0, 0, 0.5, 1],
        [0.5, 0, 0.5, 1]
      ]
    },
    {
      id: 'splitV',
      title: 'layoutSplitV',
      slots: [
        [0, 0, 1, 0.5],
        [0, 0.5, 1, 0.5]
      ]
    },
    {
      id: 'threeCols',
      title: 'layoutThree',
      slots: [
        [0, 0, 1 / 3, 1],
        [1 / 3, 0, 1 / 3, 1],
        [2 / 3, 0, 1 / 3, 1]
      ]
    },
    {
      id: 'mainPlusStrip',
      title: 'layoutMainStrip',
      slots: [
        [0, 0, 1, 0.72],
        [0.05, 0.77, 0.28, 0.18],
        [0.36, 0.77, 0.28, 0.18],
        [0.67, 0.77, 0.28, 0.18]
      ]
    }
  ];

  function mediaLayers(scene) {
    return ((scene && scene.layers) || []).filter((l) => MEDIA.indexOf(l.type) >= 0 && l.visible !== false);
  }

  /**
   * Arrange the picture layers of a scene.
   * @returns {number} how many layers were placed
   */
  function apply(scene, id) {
    const layout = LAYOUTS.find((l) => l.id === id);
    if (!scene || !layout) return 0;
    const layers = mediaLayers(scene);
    if (!layers.length) return 0;
    layers.slice(0, layout.slots.length).forEach((layer, i) => {
      const [x, y, w, h] = layout.slots[i];
      layer.x = x;
      layer.y = y;
      layer.w = w;
      layer.h = h;
      layer.rotation = 0;
    });
    return Math.min(layers.length, layout.slots.length);
  }

  LW.layouts = {
    list: LAYOUTS,
    mediaTypes: MEDIA,
    apply,
    /** Icons/decoration for the strip: a 3-letter summary of the slots. */
    describe(id) {
      const layout = LAYOUTS.find((l) => l.id === id);
      return layout ? layout.slots.length : 0;
    }
  };
})();
