(function () {
  'use strict';

  // Paint in a 500 × 260 frame, mirrored around the spine of the car.
  const models = [
    { paint: ['#c6fffc', '#10f9e0', '#00b7b6', '#005472', '#05253e'], pipe: 112 },
    { paint: ['#fff2ae', '#ffae26', '#ff5609', '#a12108', '#430f20'], pipe: 48 },
    { paint: ['#f8dcff', '#d789ff', '#903eff', '#4913aa', '#20094d'], pipe: 139 }
  ];
  const sprites = [];

  function render(index, boost) {
    const canvas = document.createElement('canvas');
    canvas.width = 800;
    canvas.height = 416;
    const c = canvas.getContext('2d');
    c.setTransform(1.6, 0, 0, 1.6, 400, 0);
    const { paint, pipe } = models[index];
    const [ice, light, base, shade, deep] = paint;
    const black = '#050813';

    function ramp(x, y, u, v, ...colors) {
      const gradient = c.createLinearGradient(x, y, u, v);
      colors.forEach((color, i) => gradient.addColorStop(i / (colors.length - 1), color));
      return gradient;
    }
    function panel(color, path) {
      c.fillStyle = color;
      c.fill(new Path2D(path));
    }
    function line(color, width, path) {
      c.strokeStyle = color;
      c.lineWidth = width;
      c.stroke(new Path2D(path));
    }
    function oval(color, x, y, rx, ry) {
      c.beginPath();
      c.ellipse(x, y, rx, ry, 0, 0, 2 * Math.PI);
      c.fillStyle = color;
      c.fill();
    }

    const chrome = ramp(0, 209, 0, 237, '#deedff', '#556480', black, '#929db3');
    const glass = ramp(0, 18, 0, 114, '#7196be', '#273556', '#10172d', black);
    const shell = ramp(0, 78, 0, 232, light, base, shade, base, deep);
    const roof = [
      'M-1 0 Q82 0 104 13 L166 89 H-1',
      'M-1 0 C110 0 114 15 156 94 H-1',
      'M-1 0 L77 4 99 12 173 95 H-1'
    ][index];
    const haunch = [
      'M-1 115 L139 79 Q213 68 235 112 L250 148 235 214 157 230 H-1',
      'M-1 113 L142 83 C203 46 250 93 250 139 Q248 209 218 220 L148 231 H-1',
      'M-1 120 L138 90 198 59 239 97 250 130 239 205 215 224 126 235 H-1'
    ][index];

    oval('#00000088', 0, 239, 246, 20);
    for (const side of [1, -1]) {
      c.save();
      c.scale(side, 1);
      panel(ramp(154, 0, 238, 0, black, '#24283a', '#131621', black),
        'M158 146 H234 Q245 195 235 250 Q233 260 222 260 H167 Q156 260 156 248 Z');
      for (let x = 175; x < 231; x += 13) line(black, 3, `M${x} 219 l-3 39`);

      // Mirrors, canopy and recessed engine cover.
      panel(black, 'M140 83 L187 55 207 57 203 69 150 89');
      panel(light, 'M168 66 Q178 47 211 56 L205 64 187 60');
      panel(ramp(0, 0, 0, 88, ice, base, shade, deep), roof);
      panel(glass, 'M-1 15 Q74 15 89 25 L133 86 117 105 H-1');
      panel('#b5e6ff44', 'M-1 19 Q67 19 86 26 L100 46 28 36 -1 39');
      panel('#dbf8ff38', 'M72 22 L87 26 124 77 102 70');
      panel(black, 'M-1 64 L99 69 131 105 89 125 H-1');
      for (let i = 0; i < 5; i++) {
        const y = 70 + i * 10;
        panel('#34435d', `M8 ${y} L${94 + i * 5} ${y + 4} l4 5 H8`);
        line('#8499b4', 1, `M9 ${y} l${85 + i * 5} 4`);
      }
      panel(shell, haunch);
      panel(ramp(117, 88, 235, 122, deep, base, light, base, shade),
        'M88 123 L139 81 191 75 219 88 240 124 178 119');
      panel(light, 'M96 119 L143 81 191 75 206 82 160 86');
      line(ice, 2, 'M122 101 L154 83 192 76');
      panel(deep, 'M129 117 L174 91 198 93 171 112');
      panel(black, 'M141 113 L174 94 191 95 169 107');
      panel('#ffffff70', 'M204 83 L219 90 238 124 228 116');
      panel(shade, 'M245 143 L230 174 214 214 237 202');
      panel(light, 'M247 149 L235 199 210 218 229 193');

      // Carbon diffuser, air channels and strakes.
      panel(black, 'M-1 191 L150 181 199 209 236 204 243 222 156 237 108 249 H-1');
      panel('#29334b', 'M-1 211 L134 202 155 229 97 244 H-1');
      panel(black, 'M-1 214 L130 205 141 224 85 236 H-1');
      for (let x = 14; x <= 90; x += 25) {
        panel('#45516b', `M${x} 221 l10 25 -5 7 -8 -5 Z`);
        panel(black, `M${x} 221 l5 32 -8 -5 Z`);
      }
      panel(deep, 'M-1 175 L225 155 195 210 149 216 116 199 H-1');
      panel(black, 'M-1 179 L215 163 187 204 151 209 115 194 H-1');
      for (let i = 0; i < 4; i++) line('#374056', 2, `M147 ${184 + i * 6} l${51 - i * 4} -7`);
      panel(base, 'M-1 169 L211 155 158 178 110 190 -1 192');
      panel(light, 'M-1 186 L113 184 152 177 112 188 -1 189');
      line(light, 2, 'M157 231 L238 217');

      // A swept bridge, floating blade or split high wing.
      if (index === 0) {
        panel(black, 'M117 125 L132 91 149 91 144 121');
        panel('#10192a', 'M-1 89 L206 79 221 69 217 93 144 101 -1 101');
        panel(light, 'M-1 87 L201 77 221 69 210 82 -1 94');
        line(ice, 2, 'M0 87 L201 77');
      } else if (index === 1) {
        panel(deep, 'M-1 124 L180 107 227 107 208 123 -1 138');
        panel(light, 'M-1 119 L182 103 227 107 155 112 -1 124');
        line(ice, 2, 'M0 119 L182 103');
      } else {
        panel(black, 'M87 127 L108 62 124 62 113 118');
        panel('#29324b', 'M90 119 L110 63 116 63');
        panel(black, 'M10 63 L175 54 209 39 214 76 173 67 31 78');
        panel(base, 'M10 63 L175 53 209 39 191 58 19 69');
        panel(light, 'M209 39 L218 49 214 84 201 69');
        line(ice, 2, 'M13 63 L175 53');
      }

      // Distinct light signatures, with bloom baked into the sprite.
      panel(black, 'M-1 137 L212 118 239 131 217 163 110 178 -1 173');
      panel('#212840', 'M-1 140 L209 121 231 132 144 137 60 151 -1 151');
      c.shadowColor = '#ff003c';
      c.shadowBlur = 15;
      if (index === 1) {
        for (const x of [132, 186]) {
          const y = x === 132 ? 151 : 144;
          oval('#ff123c', x, y, 23, 17);
          oval('#ffdfbc', x, y, 19, 14);
          oval('#410c20', x, y, 15, 11);
        }
      } else {
        const led = index === 0
          ? 'M0 154 L93 154 133 140 223 132 206 150 156 156'
          : 'M53 164 L104 141 140 137 115 162 M147 157 L169 134 194 131 174 153 M203 149 L222 129';
        line('#ff003e', 11, led);
        c.shadowBlur = 0;
        line('#ffac90', 4, led);
        line('#fff5db', 1.6, led);
      }
      c.shadowBlur = 0;
      panel('#bbcadd', 'M-1 159 L18 153 9 166 -1 169');
      panel(deep, 'M-1 161 L11 157 -1 166');

      oval(black, pipe, 222, 25, 16);
      oval(chrome, pipe, 222, 22, 14);
      oval(boost ? '#15eaff' : black, pipe, 222, 17, 10);
      if (boost) {
        c.translate(pipe, 222);
        c.shadowColor = '#00daff';
        c.shadowBlur = 18;
        panel(ramp(0, 0, 0, 38, '#efffff', '#00deff', '#305bff00'),
          'M-17 0 Q0 -15 17 0 L13 33 6 24 0 38 -11 27');
        panel('#ffffff', 'M-12 0 Q0 -10 12 0 L1 23');
      }
      c.restore();
    }
    return canvas;
  }

  window.drawCar = function drawCar(ctx, carIndex, x, y, width, steer, boost) {
    const key = carIndex * 2 + (boost ? 1 : 0);
    if (!sprites[key]) sprites[key] = render(carIndex, boost);
    const height = width * 0.52;
    // Shear about the contact patch, keeping the tyres planted through turns.
    ctx.save();
    ctx.transform(1, 0, -0.14 * steer, 1, x, y);
    ctx.drawImage(sprites[key], -width / 2, -height, width, height);
    ctx.restore();
  };
})();
