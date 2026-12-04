import { useCallback, useEffect, useRef, useState } from 'react';
import { HandCoins, Play, Rocket } from 'lucide-react';
import { api } from '../../api.js';
import { burst, multText, num, sleep } from './shared.jsx';

const multAt = (ms, k) => Math.floor(Math.exp((k * ms) / 1000) * 100) / 100;
const msFor = (m, k) => (Math.log(m) / k) * 1000;
const GRID = [1, 1.5, 2, 3, 5, 10, 20, 50];

export default function Crash({ bet, balance, minBet, rules, busy, setBusy, setLocked, play, settle, betBox, resume }) {
  const [g, setG] = useState(null);
  const [auto, setAuto] = useState('');
  const canvasRef = useRef(null);
  const rocketRef = useRef(null);
  const bigRef = useRef(null);
  const payRef = useRef(null);
  const stageRef = useRef(null);
  const clock = useRef(null); // { base, at, k, cap } пока ракета летит
  const finalRef = useRef(null);
  const settled = useRef(new Set());

  const draw = useCallback(() => {
    const cv = canvasRef.current;
    if (!cv) return;
    const dpr = window.devicePixelRatio || 1;
    const w = cv.clientWidth;
    const h = cv.clientHeight;
    if (cv.width !== Math.round(w * dpr)) {
      cv.width = Math.round(w * dpr);
      cv.height = Math.round(h * dpr);
    }
    const ctx = cv.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);

    const c = clock.current;
    const fin = finalRef.current;
    const k = c?.k ?? rules.crashK;
    let t = 0;
    if (c) t = c.base + (performance.now() - c.at);
    if (fin) t = msFor(Math.max(1, fin.mult), k);
    let m = Math.max(1, multAt(t, k));
    if (fin) m = Math.max(1, fin.mult);
    else if (c) m = Math.min(m, c.cap);

    const css = getComputedStyle(cv);
    const ink = css.getPropertyValue('--text-1').trim() || '#fff';
    const faint = css.getPropertyValue('--line-strong').trim() || 'rgba(255,255,255,.15)';
    const color = fin ? (fin.crashed ? css.getPropertyValue('--danger').trim() : css.getPropertyValue('--ok').trim()) : ink;

    const pad = { l: 44, r: 28, t: 24, b: 28 };
    const maxT = Math.max(9000, t * 1.18);
    const maxM = Math.max(2, 1 + (m - 1) * 1.3);
    const X = (ms) => pad.l + (ms / maxT) * (w - pad.l - pad.r);
    const Y = (mm) => h - pad.b - ((mm - 1) / (maxM - 1)) * (h - pad.t - pad.b);

    ctx.font = '500 11px "Geist Mono Variable", monospace';
    ctx.fillStyle = css.getPropertyValue('--text-3').trim();
    ctx.strokeStyle = faint;
    ctx.lineWidth = 1;
    ctx.setLineDash([3, 5]);
    for (const gm of GRID) {
      if (gm > maxM) break;
      const y = Y(gm);
      ctx.beginPath();
      ctx.moveTo(pad.l, y);
      ctx.lineTo(w - pad.r, y);
      ctx.stroke();
      ctx.fillText(`${gm}x`, 8, y + 4);
    }
    ctx.setLineDash([]);
    for (let s = 0; s <= maxT; s += maxT > 40000 ? 10000 : 5000) {
      ctx.fillText(`${s / 1000}с`, X(s) - 8, h - 8);
    }

    if (!c && !fin) return { x: X(0), y: Y(1), a: 0, m: 1 };

    const pts = [];
    const N = 80;
    for (let i = 0; i <= N; i++) {
      const tt = (t * i) / N;
      pts.push([X(tt), Y(Math.min(m, Math.exp((k * tt) / 1000)))]);
    }
    const grad = ctx.createLinearGradient(0, Y(m), 0, h - pad.b);
    grad.addColorStop(0, color);
    grad.addColorStop(1, 'transparent');
    ctx.beginPath();
    ctx.moveTo(pts[0][0], h - pad.b);
    for (const [x, y] of pts) ctx.lineTo(x, y);
    ctx.lineTo(pts[N][0], h - pad.b);
    ctx.closePath();
    ctx.fillStyle = grad;
    ctx.globalAlpha = 0.2;
    ctx.fill();
    ctx.globalAlpha = 1;

    ctx.beginPath();
    pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.strokeStyle = color;
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.stroke();

    const [x2, y2] = pts[N];
    const [x1, y1] = pts[N - 3];
    return { x: x2, y: y2, a: Math.atan2(y2 - y1, x2 - x1), m };
  }, [rules.crashK]);

  // Кадр: кривая на canvas, ракета и число двигаются через DOM без перерисовки React
  useEffect(() => {
    let raf;
    const frame = () => {
      const tip = draw();
      if (tip && rocketRef.current) {
        rocketRef.current.style.transform = `translate(${tip.x}px, ${tip.y}px) translate(-50%, -50%) rotate(${tip.a + Math.PI / 4}rad)`;
      }
      if (tip && bigRef.current && clock.current && !finalRef.current) {
        bigRef.current.textContent = `x${tip.m.toFixed(2)}`;
        if (payRef.current) payRef.current.textContent = num(Math.floor(clock.current.bet * tip.m));
      }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [draw]);

  const finish = useCallback(
    async (view) => {
      if (settled.current.has(view.id)) return;
      settled.current.add(view.id);
      clock.current = null;
      finalRef.current = view.final;
      setG(view);
      if (bigRef.current) bigRef.current.textContent = `x${view.final.mult.toFixed(2)}`;
      if (view.final.crashed && rocketRef.current) {
        const host = stageRef.current;
        const tip = rocketRef.current.getBoundingClientRect();
        const box = host.getBoundingClientRect();
        const probe = document.createElement('div');
        probe.className = 'kz-probe';
        probe.style.left = `${tip.left - box.left + tip.width / 2}px`;
        probe.style.top = `${tip.top - box.top + tip.height / 2}px`;
        host.appendChild(probe);
        burst(probe, { count: 22 });
        setTimeout(() => probe.remove(), 1800);
      }
      await sleep(view.final.crashed ? 700 : 300);
      settle({
        bet: view.bet,
        payout: view.final.payout,
        notes: view.notes,
        label: view.final.crashed ? `Краш на ${multText(view.final.point)}` : `Краш: забрал ${multText(view.final.mult)}`,
      });
      setLocked(false);
      setBusy(false);
    },
    [settle, setLocked, setBusy],
  );

  const fly = useCallback(
    async (view) => {
      finalRef.current = null;
      setG(view);
      if (view.final) return finish(view);
      setLocked(true);
      setBusy(true);
      clock.current = { base: view.elapsed, at: performance.now(), k: view.k, cap: Math.min(view.auto ?? view.max, view.max), bet: view.bet };
      // Долгий опрос: сервер отвечает в момент падения или автовывода
      for (;;) {
        if (settled.current.has(view.id)) return;
        const data = await api.get(`/michi/crash/wait/${view.id}`).catch(() => null);
        if (settled.current.has(view.id)) return;
        if (data?.game) return finish(data.game);
        if (!data) await sleep(1500);
      }
    },
    [finish, setLocked, setBusy],
  );

  useEffect(() => {
    if (resume) fly(resume);
  }, [resume, fly]);

  async function start() {
    setBusy(true);
    const a = auto.trim() ? Number(auto.replace(',', '.')) : null;
    const data = await play('/michi/crash/start', { bet, auto: a });
    if (!data) return setBusy(false);
    fly(data.game);
  }

  async function cashout() {
    if (!g || g.final) return;
    const data = await play('/michi/crash/cashout');
    if (data?.game) finish(data.game);
  }

  const live = g && !g.final;
  const fin = g?.final;

  return (
    <div className="kz-game">
      <div className="kz-stage kz-crash-stage" ref={stageRef} data-state={fin ? (fin.crashed ? 'crashed' : 'cashed') : live ? 'flying' : ''}>
        <canvas ref={canvasRef} className="kz-crash-canvas" />
        <div className="kz-rocket" ref={rocketRef} data-hide={Boolean(fin?.crashed)}>
          <Rocket size={26} strokeWidth={1.6} />
        </div>
        <div className="kz-crash-big">
          <b ref={bigRef} className="mono">
            x1.00
          </b>
          <span>{fin ? (fin.crashed ? `Упала на ${multText(fin.point)}` : `Забрал. Ракета упала бы на ${multText(fin.point)}`) : live ? 'Летит' : 'Ракета на старте'}</span>
        </div>
      </div>

      <div className="kz-controls">
        {live ? (
          <button type="button" className="kz-go win big" onClick={cashout}>
            <HandCoins size={20} />
            Забрать <span ref={payRef} className="mono">{num(g.bet)}</span>
          </button>
        ) : (
          <>
            {betBox}
            <label className="kz-auto">
              <span className="kz-label">Автовывод</span>
              <input
                inputMode="decimal"
                placeholder="например 2"
                value={auto}
                disabled={busy}
                onChange={(e) => setAuto(e.target.value.replace(/[^\d.,]/g, '').slice(0, 5))}
              />
              <span className="mono faint">x</span>
            </label>
            <button type="button" className="kz-go" disabled={busy || bet < minBet || bet > balance} onClick={start}>
              <Play size={18} />
              Запуск
            </button>
            <p className="kz-note">Множитель растёт, пока ракета летит. Забери до падения. Потолок x{rules.crashMax}.</p>
          </>
        )}
      </div>
    </div>
  );
}
