import { useEffect, useRef, useState } from 'react';
import { HandCoins, Rocket } from 'lucide-react';
import { Avatar } from '../../../components/ui.jsx';
import { multText, num } from '../shared.jsx';
import { leftOf } from './live.js';

const GRID = [1, 1.5, 2, 3, 5, 10, 20, 50];
const multAt = (ms, k) => Math.floor(Math.exp((k * ms) / 1000) * 100) / 100;
const msFor = (m, k) => (Math.log(m) / k) * 1000;

function draw(cv, t, m, k, color) {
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
  const pad = { l: 44, r: 28, t: 24, b: 28 };
  const maxT = Math.max(9000, t * 1.18);
  const maxM = Math.max(2, 1 + (m - 1) * 1.3);
  const X = (ms) => pad.l + (ms / maxT) * (w - pad.l - pad.r);
  const Y = (mm) => h - pad.b - ((mm - 1) / (maxM - 1)) * (h - pad.t - pad.b);
  ctx.font = '500 11px "Geist Mono Variable", monospace';
  ctx.fillStyle = 'rgba(244,244,245,0.4)';
  ctx.strokeStyle = 'rgba(255,255,255,0.1)';
  ctx.setLineDash([3, 5]);
  for (const gm of GRID) {
    if (gm > maxM) break;
    ctx.beginPath();
    ctx.moveTo(pad.l, Y(gm));
    ctx.lineTo(w - pad.r, Y(gm));
    ctx.stroke();
    ctx.fillText(`${gm}x`, 8, Y(gm) + 4);
  }
  ctx.setLineDash([]);
  if (t <= 0) return { x: X(0), y: Y(1), a: -0.3 };
  const pts = [];
  for (let i = 0; i <= 80; i++) {
    const tt = (t * i) / 80;
    pts.push([X(tt), Y(Math.min(m, Math.exp((k * tt) / 1000)))]);
  }
  const grad = ctx.createLinearGradient(0, Y(m), 0, h - pad.b);
  grad.addColorStop(0, color);
  grad.addColorStop(1, 'transparent');
  ctx.beginPath();
  ctx.moveTo(pts[0][0], h - pad.b);
  for (const [x, y] of pts) ctx.lineTo(x, y);
  ctx.lineTo(pts[80][0], h - pad.b);
  ctx.fillStyle = grad;
  ctx.globalAlpha = 0.2;
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.beginPath();
  pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.strokeStyle = color;
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  ctx.stroke();
  const [x2, y2] = pts[80];
  const [x1, y1] = pts[77];
  return { x: x2, y: y2, a: Math.atan2(y2 - y1, x2 - x1) };
}

export default function SharedCrash({ live, me, bet, minBet, balance, betBox }) {
  const c = live.crash;
  const [auto, setAuto] = useState('');
  const [busy, setBusy] = useState(false);
  const cvRef = useRef(null);
  const rocketRef = useRef(null);
  const bigRef = useRef(null);
  const subRef = useRef(null);
  const barRef = useRef(null);
  const cRef = useRef(c);
  cRef.current = c;

  useEffect(() => {
    let raf;
    const frame = () => {
      const x = cRef.current;
      if (x && cvRef.current) {
        let t = 0;
        let m = 1;
        let color = '#f4f4f5';
        if (x.phase === 'fly') {
          t = x.elapsed + (performance.now() - x.at);
          m = Math.min(multAt(t, x.k), x.max);
        } else if (x.phase === 'boom') {
          m = Math.min(x.point, x.max);
          t = msFor(Math.max(1, m), x.k);
          color = '#ef6b6f';
        }
        const tip = draw(cvRef.current, t, m, x.k, color);
        rocketRef.current.style.transform = `translate(${tip.x}px, ${tip.y}px) translate(-50%, -50%) rotate(${tip.a + Math.PI / 4}rad)`;
        const left = leftOf(x);
        if (x.phase === 'bets') {
          bigRef.current.textContent = `${(left / 1000).toFixed(1)} с`;
          subRef.current.textContent = 'до взлёта, ставки открыты';
          barRef.current.style.transform = `scaleX(${left / 8000})`;
        } else if (x.phase === 'fly') {
          bigRef.current.textContent = `x${m.toFixed(2)}`;
          subRef.current.textContent = 'летит';
          barRef.current.style.transform = 'scaleX(0)';
        } else if (x.phase === 'boom') {
          bigRef.current.textContent = `x${m.toFixed(2)}`;
          subRef.current.textContent = `упала, новый раунд через ${Math.ceil(left / 1000)} с`;
          barRef.current.style.transform = 'scaleX(0)';
        } else {
          bigRef.current.textContent = '...';
          subRef.current.textContent = 'ждём игроков';
        }
      }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, []);

  if (!c) return null;
  const mine = c.bets.find((b) => b.user.id === me.id);
  const canBet = c.phase === 'bets' && !mine;

  async function place() {
    setBusy(true);
    await live.act('/michi/mp/crash/bet', { bet, auto: auto.trim() ? Number(auto.replace(',', '.')) : null });
    setBusy(false);
  }
  async function cashout() {
    setBusy(true);
    await live.act('/michi/mp/crash/cashout');
    setBusy(false);
  }

  return (
    <div className="kz-game">
      <div className="kz-stage kz-crash-stage" data-state={c.phase === 'boom' ? 'crashed' : c.phase === 'fly' ? 'flying' : ''} key={c.phase === 'boom' ? c.id : 'x'}>
        <canvas ref={cvRef} className="kz-crash-canvas" />
        <div className="kz-rocket" ref={rocketRef} data-hide={c.phase === 'boom'}>
          <Rocket size={26} strokeWidth={1.6} />
        </div>
        <div className="kz-crash-big">
          <b ref={bigRef} className="mono">
            ...
          </b>
          <span ref={subRef} />
          <i className="kz-countbar" ref={barRef} />
        </div>
        <div className="kz-crash-hist">
          {c.history.map((m, i) => (
            <span key={`${c.history.length - i}-${m}`} data-hi={m >= 2} className="mono">
              {multText(m)}
            </span>
          ))}
        </div>
      </div>

      <div className="kz-controls">
        {c.phase === 'fly' && mine && !mine.cashed ? (
          <button type="button" className="kz-go win big" disabled={busy} onClick={cashout}>
            <HandCoins size={20} />
            Забрать
          </button>
        ) : (
          <>
            {betBox}
            <label className="kz-auto">
              <span className="kz-label">Автовывод</span>
              <input inputMode="decimal" placeholder="например 2" value={auto} onChange={(e) => setAuto(e.target.value.replace(/[^\d.,]/g, '').slice(0, 5))} />
              <span className="mono faint">x</span>
            </label>
            <button type="button" className="kz-go" disabled={busy || !canBet || bet < minBet || bet > balance} onClick={place}>
              <Rocket size={18} />
              {mine ? 'Ставка в раунде' : c.phase === 'bets' ? 'Поставить' : 'Ставка в следующем раунде'}
            </button>
          </>
        )}
        <div className="kz-players">
          <span className="kz-label">В раунде {c.bets.length}</span>
          {c.bets.length === 0 && <p className="kz-note">Пока никто не поставил.</p>}
          {c.bets.map((b) => (
            <div key={b.user.id} className="kz-player" data-kind={b.cashed ? 'win' : c.phase === 'boom' ? 'lose' : ''}>
              <Avatar src={b.user.avatar} name={b.user.name} size={24} />
              <span className="grow ellipsis">{b.user.name}</span>
              <span className="mono faint">{num(b.bet)}</span>
              <b className="mono">{b.cashed ? `${multText(b.cashed)} +${num(b.payout - b.bet)}` : c.phase === 'boom' ? `−${num(b.bet)}` : b.auto ? `авто ${multText(b.auto)}` : '...'}</b>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
