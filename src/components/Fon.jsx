import { memo, useEffect, useRef } from 'react';

// Дым считается на маленькой сетке и растягивается на весь экран, точки даёт CSS-маска
const CELL = 8;
const FPS = 24;
const SPEED = 0.00004;

function makeNoise(seed = 1337) {
  const perm = new Uint8Array(512);
  const p = Array.from({ length: 256 }, (_, i) => i);
  let s = seed;
  for (let i = 255; i > 0; i -= 1) {
    s = (s * 16807) % 2147483647;
    const j = s % (i + 1);
    [p[i], p[j]] = [p[j], p[i]];
  }
  for (let i = 0; i < 512; i += 1) perm[i] = p[i & 255];
  const fade = (t) => t * t * (3 - 2 * t);
  const val = (x, y) => perm[(perm[x & 255] + y) & 511] / 255;
  return (x, y) => {
    const xi = Math.floor(x);
    const yi = Math.floor(y);
    const u = fade(x - xi);
    const v = fade(y - yi);
    const a = val(xi, yi);
    const b = val(xi + 1, yi);
    const c = val(xi, yi + 1);
    const d = val(xi + 1, yi + 1);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  };
}

const noise = makeNoise();

function fbm(x, y) {
  return noise(x, y) * 0.55 + noise(x * 2.03, y * 2.03) * 0.3 + noise(x * 4.01, y * 4.01) * 0.15;
}

function smokeColor() {
  return document.documentElement.dataset.theme === 'light' ? [20, 20, 24] : [255, 255, 255];
}

function Fon() {
  const ref = useRef(null);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas.getContext('2d');
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let w = 0;
    let h = 0;
    let img = null;
    let frame = 0;
    let last = 0;

    const resize = () => {
      w = Math.ceil(window.innerWidth / CELL);
      h = Math.ceil(window.innerHeight / CELL);
      canvas.width = w;
      canvas.height = h;
      img = ctx.createImageData(w, h);
    };

    const draw = (now) => {
      const t = now * SPEED;
      const [r, g, b] = smokeColor();
      const data = img.data;
      const scale = 3.2 / Math.max(w, h);
      for (let y = 0; y < h; y += 1) {
        const fy = y / h;
        // К низу и к центру дым редеет, чтобы не мешать тексту
        const fall = 0.5 + 0.5 * (1 - fy) ** 1.4;
        for (let x = 0; x < w; x += 1) {
          const px = x * scale;
          const py = y * scale;
          const qx = fbm(px + t, py - t * 0.6);
          const qy = fbm(px - t * 0.8 + 5.2, py + t + 1.3);
          let d = fbm(px + qx * 2.2 + t * 0.5, py + qy * 2.2 - t * 0.3);
          d = Math.max(0, d - 0.34) / 0.66;
          const edge = Math.abs(x / w - 0.5) * 2;
          const a = d * d * fall * (0.7 + 0.3 * edge);
          const i = (y * w + x) * 4;
          data[i] = r;
          data[i + 1] = g;
          data[i + 2] = b;
          data[i + 3] = Math.min(255, a * 520);
        }
      }
      ctx.putImageData(img, 0, 0);
    };

    const loop = (now) => {
      frame = requestAnimationFrame(loop);
      if (document.hidden || now - last < 1000 / FPS) return;
      last = now;
      draw(now);
    };

    resize();
    draw(performance.now());
    if (!still) frame = requestAnimationFrame(loop);

    const onResize = () => {
      resize();
      draw(performance.now());
    };
    const themeWatch = new MutationObserver(() => draw(performance.now()));
    themeWatch.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    window.addEventListener('resize', onResize);
    return () => {
      cancelAnimationFrame(frame);
      themeWatch.disconnect();
      window.removeEventListener('resize', onResize);
    };
  }, []);

  return (
    <div className="fon" aria-hidden="true">
      <div className="fon-svet" />
      <canvas className="fon-dym" ref={ref} />
      <div className="fon-zerno" />
    </div>
  );
}

export default memo(Fon);
