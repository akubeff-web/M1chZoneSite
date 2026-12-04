import { useCallback, useRef, useState } from 'react';

// Переход «облака»: пиксельные облака наползают со всех сторон, пока не закроют экран без единой щели,
// в этот момент меняется сцена, потом облака расходятся.
const PX = 5; // размер «пикселя» облака на экране
const IN_MS = 650;
const HOLD_MS = 120;
const OUT_MS = 700;
const SHADES = ['#ffffff', '#f1f4f8', '#e2e8ef', '#cfd7e1'];

function makePuffs(w, h, seed) {
  let s = seed;
  const rand = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const puffs = [];
  const n = Math.ceil((w * h) / 900) + 40;
  for (let i = 0; i < n; i++) {
    const tx = rand() * w;
    const ty = rand() * h;
    // откуда прилетает: ближайший край
    const edge = Math.floor(rand() * 4);
    const fx = edge === 0 ? -w * 0.4 : edge === 1 ? w * 1.4 : tx + (rand() - 0.5) * w * 0.3;
    const fy = edge === 2 ? -h * 0.4 : edge === 3 ? h * 1.4 : ty + (rand() - 0.5) * h * 0.3;
    puffs.push({ tx, ty, fx, fy, r: 10 + rand() * 18, delay: rand() * 0.35, shade: Math.floor(rand() * SHADES.length) });
  }
  return puffs;
}

const ease = (t) => 1 - Math.pow(1 - Math.min(1, Math.max(0, t)), 3);

export function useCloudTransition() {
  const [active, setActive] = useState(false);
  const canvasRef = useRef(null);
  const busy = useRef(false);

  const run = useCallback((onMiddle) => {
    if (busy.current) return;
    busy.current = true;
    setActive(true);
    requestAnimationFrame(() => {
      const cv = canvasRef.current;
      if (!cv) {
        onMiddle();
        busy.current = false;
        setActive(false);
        return;
      }
      const w = Math.ceil(window.innerWidth / PX);
      const h = Math.ceil(window.innerHeight / PX);
      cv.width = w;
      cv.height = h;
      const ctx = cv.getContext('2d');
      const puffs = makePuffs(w, h, (Date.now() % 100000) + 7);
      const start = performance.now();
      let swapped = false;

      const draw = (k, out) => {
        ctx.clearRect(0, 0, w, h);
        // при полном покрытии заливаем всё целиком: гарантированно ни одной щели
        if (k >= 0.999) {
          ctx.fillStyle = SHADES[1];
          ctx.fillRect(0, 0, w, h);
        }
        for (const p of puffs) {
          const local = ease((k - p.delay * (out ? 0 : 1)) / (1 - p.delay));
          const x = p.fx + (p.tx - p.fx) * local;
          const y = p.fy + (p.ty - p.fy) * local;
          const r = p.r * (0.6 + 0.6 * local);
          // пиксельный круг: тень снизу-справа, тело, светлая кромка сверху-слева
          ctx.fillStyle = SHADES[3];
          disc(ctx, x + 2, y + 2, r);
          ctx.fillStyle = SHADES[p.shade % 3];
          disc(ctx, x, y, r);
          ctx.fillStyle = SHADES[0];
          disc(ctx, x - r * 0.3, y - r * 0.3, r * 0.45);
        }
      };

      const frame = (now) => {
        const t = now - start;
        if (t < IN_MS) {
          draw(t / IN_MS, false);
        } else if (t < IN_MS + HOLD_MS) {
          draw(1, false);
          if (!swapped) {
            swapped = true;
            onMiddle();
          }
        } else if (t < IN_MS + HOLD_MS + OUT_MS) {
          draw(1 - (t - IN_MS - HOLD_MS) / OUT_MS, true);
        } else {
          busy.current = false;
          setActive(false);
          return;
        }
        requestAnimationFrame(frame);
      };
      requestAnimationFrame(frame);
    });
  }, []);

  const overlay = active ? <canvas ref={canvasRef} className="game-clouds" /> : null;
  return { run, overlay };
}

function disc(ctx, cx, cy, r) {
  const x0 = Math.round(cx), y0 = Math.round(cy), rr = Math.round(r);
  for (let dy = -rr; dy <= rr; dy++) {
    const half = Math.round(Math.sqrt(Math.max(0, r * r - dy * dy)));
    ctx.fillRect(x0 - half, y0 + dy, half * 2 + 1, 1);
  }
}
