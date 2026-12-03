/*
 * LumenWall - ready-made graphics for LED walls.
 *
 * Each preset builds a complete scene out of the ordinary layer types, so the
 * operator can open it, change the wording and put it on air in seconds — and
 * everything stays editable (nothing here is a special case in the renderer).
 */
(function () {
  'use strict';
  const LW = (window.LW = window.LW || {});

  const ORANGE = '#ff6b00';
  const ORANGE_DEEP = '#c2410c';
  const INK = '#ffffff';

  function layer(type, patch) {
    const l = LW.scenes.createLayer(type);
    return Object.assign(l, patch);
  }

  function text(patch) {
    return layer('text', Object.assign({
      fontFamily: 'Inter, "Segoe UI", system-ui, sans-serif',
      fontWeight: 800,
      color: INK,
      align: 'left',
      valign: 'middle',
      background: 'transparent',
      lineHeight: 1.05,
      scroll: 'none',
      glow: false
    }, patch));
  }

  /* ------------------------------------------------------------------ presets */
  const PRESETS = [
    {
      id: 'lowerThird',
      icon: 'i-text',
      accent: 'linear-gradient(135deg,#ff8a1e,#c2410c)',
      title: 'lowerThird',
      build() {
        const scene = LW.scenes.createScene('Lower third');
        scene.layers = [
          layer('gradient', {
            name: 'Bar', from: ORANGE, to: ORANGE_DEEP, angle: 0,
            x: 0.04, y: 0.66, w: 0.58, h: 0.17, opacity: 0.96,
            effectIn: 'slideLeft', effectInDur: 0.5
          }),
          text({
            name: 'Name', text: 'NGUYEN VAN A', fontSize: 0.072,
            x: 0.075, y: 0.685, w: 0.52, h: 0.07, effectIn: 'fade', effectInDur: 0.5
          }),
          text({
            name: 'Role', text: 'Giám đốc kinh doanh', fontSize: 0.036,
            color: '#ffe6d2', fontWeight: 600,
            x: 0.075, y: 0.757, w: 0.52, h: 0.055, effectIn: 'fade', effectInDur: 0.7
          })
        ];
        return scene;
      }
    },
    {
      id: 'scoreboard',
      icon: 'i-grid',
      accent: 'linear-gradient(135deg,#ffb27a,#ff6b00)',
      title: 'scoreboard',
      build() {
        const scene = LW.scenes.createScene('Scoreboard');
        scene.layers = [
          layer('solid', { name: 'Board', color: '#140a04', x: 0.13, y: 0.06, w: 0.74, h: 0.2, opacity: 0.94 }),
          layer('solid', { name: 'Home bar', color: ORANGE, x: 0.13, y: 0.06, w: 0.28, h: 0.2 }),
          layer('solid', { name: 'Away bar', color: ORANGE_DEEP, x: 0.59, y: 0.06, w: 0.28, h: 0.2 }),
          text({
            name: 'Home', text: 'ĐỘI A', fontSize: 0.052, align: 'center',
            x: 0.13, y: 0.085, w: 0.28, h: 0.07
          }),
          text({
            name: 'Away', text: 'ĐỘI B', fontSize: 0.052, align: 'center',
            x: 0.59, y: 0.085, w: 0.28, h: 0.07
          }),
          text({
            name: 'Score', text: '2 - 1', fontSize: 0.11, align: 'center',
            color: '#ffffff', glow: true, glowColor: ORANGE,
            x: 0.41, y: 0.075, w: 0.18, h: 0.15
          }),
          text({
            name: 'Clock', text: '45:00', fontSize: 0.03, align: 'center',
            color: '#ffd9b8', fontWeight: 600, x: 0.41, y: 0.2, w: 0.18, h: 0.04
          })
        ];
        return scene;
      }
    },
    {
      id: 'ticker',
      icon: 'i-list',
      accent: 'linear-gradient(135deg,#1c1c1c,#ff6b00)',
      title: 'ticker',
      build() {
        const scene = LW.scenes.createScene('Ticker');
        scene.layers = [
          layer('solid', { name: 'Band', color: '#120a04', x: 0, y: 0.88, w: 1, h: 0.12, opacity: 0.92 }),
          layer('solid', { name: 'Label', color: ORANGE, x: 0, y: 0.88, w: 0.14, h: 0.12 }),
          text({
            name: 'Label text', text: 'TIN MỚI', fontSize: 0.036, align: 'center',
            x: 0, y: 0.9, w: 0.14, h: 0.08
          }),
          text({
            name: 'Ticker text',
            text: 'Chào mừng quý khách đến với chương trình hôm nay  •  Khai trương 20h tối nay  •  Giảm giá 30% toàn bộ sản phẩm  •  ',
            fontSize: 0.042, align: 'left', fontWeight: 700,
            scroll: 'left', speed: 140,
            x: 0.15, y: 0.9, w: 0.85, h: 0.08
          })
        ];
        return scene;
      }
    },
    {
      id: 'notice',
      icon: 'i-blackout',
      accent: 'linear-gradient(135deg,#ff3d00,#ffb27a)',
      title: 'notice',
      build() {
        const scene = LW.scenes.createScene('Notice');
        scene.layers = [
          layer('gradient', { name: 'Card', from: '#ff6b00', to: '#c2410c', angle: 25,
            x: 0.1, y: 0.28, w: 0.8, h: 0.44, opacity: 0.97 }),
          text({
            name: 'Title', text: 'THÔNG BÁO', fontSize: 0.075, align: 'center',
            x: 0.1, y: 0.31, w: 0.8, h: 0.09
          }),
          text({
            name: 'Body', text: 'Kính mời quý khách di chuyển về khu vực sảnh chính.\nChương trình sẽ bắt đầu sau 10 phút.',
            fontSize: 0.042, align: 'center', fontWeight: 600, lineHeight: 1.35, color: '#fff4e8',
            x: 0.13, y: 0.42, w: 0.74, h: 0.2
          })
        ];
        return scene;
      }
    },
    {
      id: 'welcome',
      icon: 'i-star',
      accent: 'linear-gradient(135deg,#ff6b00,#2a1408)',
      title: 'welcome',
      build() {
        const scene = LW.scenes.createScene('Welcome banner');
        scene.background = '#0b0603';
        scene.layers = [
          layer('gradient', { name: 'Wash', from: '#2a1408', to: '#000000', angle: 90,
            x: 0, y: 0, w: 1, h: 1, opacity: 1 }),
          text({
            name: 'Title', text: 'CHÀO MỪNG', fontSize: 0.13, align: 'center',
            glow: true, glowColor: ORANGE, x: 0, y: 0.3, w: 1, h: 0.16,
            effectIn: 'zoomIn', effectInDur: 0.8
          }),
          text({
            name: 'Subtitle', text: 'HỘI NGHỊ KHÁCH HÀNG 2027', fontSize: 0.05, align: 'center',
            color: '#ffd9b8', fontWeight: 600, x: 0, y: 0.47, w: 1, h: 0.08
          }),
          layer('clock', {
            name: 'Clock', fontSize: 0.05, showDate: true, showWeekday: false,
            showSeconds: false, color: '#ff8a1e', align: 'center',
            x: 0, y: 0.62, w: 1, h: 0.07
          })
        ];
        return scene;
      }
    },
    {
      id: 'priceBoard',
      icon: 'i-columns',
      accent: 'linear-gradient(135deg,#ffb27a,#c2410c)',
      title: 'priceBoard',
      build() {
        const scene = LW.scenes.createScene('Price board');
        const rows = [
          ['Vàng SJC 1L', '82.500.000'],
          ['Vàng nhẫn 9999', '81.200.000'],
          ['Ngoại tệ USD', '25.450']
        ];
        const built = [
          layer('solid', { name: 'Header', color: ORANGE, x: 0.06, y: 0.16, w: 0.88, h: 0.1 }),
          text({
            name: 'Title', text: 'BẢNG GIÁ HÔM NAY', fontSize: 0.055, align: 'center',
            x: 0.06, y: 0.17, w: 0.88, h: 0.08
          })
        ];
        rows.forEach((r, i) => {
          const y = 0.27 + i * 0.11;
          built.push(layer('solid', {
            name: `Row ${i + 1}`, color: i % 2 ? '#1b0f07' : '#24160c',
            x: 0.06, y, w: 0.88, h: 0.11
          }));
          built.push(text({
            name: `Label ${i + 1}`, text: r[0], fontSize: 0.04, fontWeight: 600,
            x: 0.09, y, w: 0.5, h: 0.11
          }));
          built.push(text({
            name: `Value ${i + 1}`, text: r[1], fontSize: 0.042, align: 'right',
            color: '#ffb27a', x: 0.59, y, w: 0.32, h: 0.11
          }));
        });
        built.push(text({
          name: 'Footer', text: 'Giá tham khảo — cập nhật lúc 08:00', fontSize: 0.026,
          color: '#a89584', fontWeight: 500, align: 'center',
          x: 0.06, y: 0.61, w: 0.88, h: 0.05
        }));
        scene.layers = built;
        return scene;
      }
    },
    {
      id: 'twoColumns',
      icon: 'i-columns',
      accent: 'linear-gradient(135deg,#24160c,#ff6b00)',
      title: 'twoColumns',
      build() {
        const scene = LW.scenes.createScene('Two columns');
        scene.layers = [
          layer('gradient', { name: 'Left panel', from: '#ff6b00', to: '#c2410c', angle: 20,
            x: 0, y: 0, w: 0.5, h: 1 }),
          layer('solid', { name: 'Right panel', color: '#120a04', x: 0.5, y: 0, w: 0.5, h: 1 }),
          text({
            name: 'Left title', text: 'HÔM NAY', fontSize: 0.07, align: 'center',
            x: 0, y: 0.2, w: 0.5, h: 0.1
          }),
          text({
            name: 'Left body', text: '09:00  Khai mạc\n11:30  Tiệc trưa\n18:00  Gala',
            fontSize: 0.038, align: 'center', fontWeight: 600, lineHeight: 1.5,
            x: 0.03, y: 0.34, w: 0.44, h: 0.34
          }),
          text({
            name: 'Right title', text: 'NGÀY MAI', fontSize: 0.07, align: 'center',
            color: '#ff8a1e', x: 0.5, y: 0.2, w: 0.5, h: 0.1
          }),
          text({
            name: 'Right body', text: '08:30  Đón khách\n10:00  Hội thảo\n17:00  Bế mạc',
            fontSize: 0.038, align: 'center', fontWeight: 600, lineHeight: 1.5,
            color: '#ffd9b8', x: 0.53, y: 0.34, w: 0.44, h: 0.34
          })
        ];
        return scene;
      }
    }
  ];

  LW.presets = {
    list: PRESETS,
    /** Build a fresh scene from a preset id (null when unknown). */
    build(id) {
      const preset = PRESETS.find((p) => p.id === id);
      if (!preset) return null;
      const scene = preset.build();
      scene.presetId = id;
      return scene;
    }
  };
})();
