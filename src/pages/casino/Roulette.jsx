import { useCallback, useRef, useState } from 'react';
import { Play } from 'lucide-react';
import { multText, num, reduced, sleep } from './shared.jsx';

export const ORDER = [0, 32, 15, 19, 4, 21, 2, 25, 17, 34, 6, 27, 13, 36, 11, 30, 8, 23, 10, 5, 24, 16, 33, 1, 20, 14, 31, 9, 22, 18, 29, 7, 28, 12, 35, 3, 26];
const RED = new Set([1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36]);
const STEP = 360 / 37;
export const colorOf = (n) => (n === 0 ? 'green' : RED.has(n) ? 'red' : 'black');

const OUTSIDE = [
  { type: 'd1', label: '1–12' },
  { type: 'd2', label: '13–24' },
  { type: 'd3', label: '25–36' },
];
const EVEN_MONEY = [
  { type: 'low', label: '1–18' },
  { type: 'even', label: 'Чёт' },
  { type: 'red', label: 'Красное' },
  { type: 'black', label: 'Чёрное' },
  { type: 'odd', label: 'Нечёт' },
  { type: 'high', label: '19–36' },
];
export const HIT = {
  red: (n) => RED.has(n),
  black: (n) => n > 0 && !RED.has(n),
  even: (n) => n > 0 && n % 2 === 0,
  odd: (n) => n % 2 === 1,
  low: (n) => n >= 1 && n <= 18,
  high: (n) => n >= 19,
  d1: (n) => n >= 1 && n <= 12,
  d2: (n) => n >= 13 && n <= 24,
  d3: (n) => n >= 25,
};

const pt = (r, deg) => {
  const a = (deg * Math.PI) / 180;
  return `${(r * Math.sin(a)).toFixed(2)} ${(-r * Math.cos(a)).toFixed(2)}`;
};
const sector = (r1, r2, a0, a1) => `M${pt(r2, a0)}A${r2} ${r2} 0 0 1 ${pt(r2, a1)}L${pt(r1, a1)}A${r1} ${r1} 0 0 0 ${pt(r1, a0)}Z`;

function Wheel() {
  return (
    <svg viewBox="-170 -170 340 340" className="kz-wheel-svg" aria-hidden="true">
      <defs>
        <radialGradient id="kz-hub" cx="50%" cy="40%" r="60%">
          <stop offset="0" stopColor="#3a3a3f" />
          <stop offset="1" stopColor="#111113" />
        </radialGradient>
      </defs>
      <circle r="168" fill="#141416" />
      <circle r="152" fill="none" stroke="rgba(255,255,255,0.08)" />
      {ORDER.map((n, i) => (
        <g key={n}>
          <path d={sector(118, 150, (i - 0.5) * STEP, (i + 0.5) * STEP)} className={`kz-pocket ${colorOf(n)}`} />
          <path d={sector(98, 118, (i - 0.5) * STEP, (i + 0.5) * STEP)} fill="#0c0c0e" stroke="rgba(255,255,255,0.1)" strokeWidth="0.6" />
          <text transform={`rotate(${i * STEP}) translate(0 -134)`} className="kz-wheel-num">
            {n}
          </text>
        </g>
      ))}
      <circle r="98" fill="url(#kz-hub)" />
      <circle r="62" fill="none" stroke="rgba(255,255,255,0.08)" />
      {[0, 45, 90, 135].map((d) => (
        <rect key={d} x="-3" y="-70" width="6" height="140" rx="3" fill="#2c2c31" transform={`rotate(${d})`} />
      ))}
      <circle r="16" fill="#2c2c31" stroke="rgba(255,255,255,0.15)" />
    </svg>
  );
}

// Колесо с шариком: spin(n) крутит до кармана n и ждёт конца анимации
export function useWheelSpin() {
  const wheelRef = useRef(null);
  const orbitRef = useRef(null);
  const ballRef = useRef(null);
  const angles = useRef({ wheel: 0, ball: 0, ballR: 160 });

  const spin = useCallback(async (n, duration = 5600) => {
    if (!wheelRef.current) return;
    const a = angles.current;
    const idx = ORDER.indexOf(n);
    const wheelTo = a.wheel + 360 * 3 + Math.random() * 360;
    // Колесо по часовой, шарик против: встаёт над карманом idx, который после поворота стоит под углом wheelTo + idx*STEP
    let ballTo = wheelTo + idx * STEP;
    while (ballTo > a.ball - 360 * 5) ballTo -= 360;

    const r = (v) => `${((170 - v) / 3.4).toFixed(2)}%`;
    const dur = reduced() ? 300 : duration;
    ballRef.current.getAnimations().forEach((x) => x.cancel());
    const anims = [
      wheelRef.current.animate([{ transform: `rotate(${a.wheel}deg)` }, { transform: `rotate(${wheelTo}deg)` }], { duration: dur, easing: 'cubic-bezier(0.1, 0.55, 0.15, 1)', fill: 'forwards' }),
      orbitRef.current.animate([{ transform: `rotate(${a.ball}deg)` }, { transform: `rotate(${ballTo}deg)` }], { duration: dur, easing: 'cubic-bezier(0.15, 0.45, 0.12, 1)', fill: 'forwards' }),
      ballRef.current.animate(
        [
          { top: r(a.ballR) },
          { top: r(160), offset: 0.05 },
          { top: r(160), offset: 0.5 },
          { top: r(140), offset: 0.68 },
          { top: r(112), offset: 0.78 },
          { top: r(122), offset: 0.84 },
          { top: r(108), offset: 0.92 },
          { top: r(108) },
        ],
        { duration: dur, easing: 'ease-out', fill: 'forwards' },
      ),
    ];
    await Promise.all(anims.map((x) => x.finished)).catch(() => {});
    angles.current = { wheel: wheelTo % 360, ball: ballTo % 360, ballR: 108 };
    for (const x of anims.slice(0, 2)) {
      try {
        x.commitStyles();
      } catch {
        // элемент уже убран со страницы
      }
      x.cancel();
    }
  }, []);

  return { wheelRef, orbitRef, ballRef, spin };
}

export function WheelBox({ spinner, win }) {
  return (
    <div className="kz-wheel-box">
      <div className="kz-wheel" ref={spinner.wheelRef}>
        <Wheel />
      </div>
      <div className="kz-orbit" ref={spinner.orbitRef}>
        <i className="kz-ball" ref={spinner.ballRef} />
      </div>
      <div className="kz-wheel-result" data-color={win === null || win === undefined ? '' : colorOf(win)} key={win ?? 'none'}>
        {win ?? ''}
      </div>
    </div>
  );
}

const NUMBERS = [];
for (let r = 0; r < 3; r++) for (let c = 0; c < 12; c++) NUMBERS.push({ n: 3 * (c + 1) - r, r, c });

// Поле ставок. marks: { 'type:pick' -> подпись } для фишек других игроков
export function Board({ pick, onPick, win, disabled, marks = {} }) {
  const isOn = (type, n = null) => pick && pick.type === type && pick.pick === n;
  const lit = (type, n) => win !== null && win !== undefined && (type === 'number' ? n === win : HIT[type](win));
  const chip = (type, n = null) => marks[`${type}:${n}`] && <span className="kz-chip-mark">{marks[`${type}:${n}`]}</span>;
  const choose = (type, n, label) => !disabled && onPick({ type, pick: n, label });
  return (
    <div className="kz-board" data-busy={disabled}>
      <button type="button" className="kz-num green zero" data-on={isOn('number', 0)} data-lit={lit('number', 0)} onClick={() => choose('number', 0, 'число 0')}>
        0{chip('number', 0)}
      </button>
      {NUMBERS.map(({ n, r, c }) => (
        <button
          type="button"
          key={n}
          className={`kz-num ${colorOf(n)}`}
          style={{ gridRow: r + 1, gridColumn: c + 2 }}
          data-on={isOn('number', n)}
          data-lit={lit('number', n)}
          onClick={() => choose('number', n, `число ${n}`)}
        >
          {n}
          {chip('number', n)}
        </button>
      ))}
      {OUTSIDE.map((o, i) => (
        <button type="button" key={o.type} className="kz-out" style={{ gridRow: 4, gridColumn: `${2 + i * 4} / span 4` }} data-on={isOn(o.type)} data-lit={lit(o.type)} onClick={() => choose(o.type, null, o.label)}>
          {o.label}
          {chip(o.type)}
        </button>
      ))}
      {EVEN_MONEY.map((o, i) => (
        <button
          type="button"
          key={o.type}
          className={`kz-out ${o.type === 'red' ? 'red' : o.type === 'black' ? 'black' : ''}`}
          style={{ gridRow: 5, gridColumn: `${2 + i * 2} / span 2` }}
          data-on={isOn(o.type)}
          data-lit={lit(o.type)}
          onClick={() => choose(o.type, null, o.label)}
        >
          {o.label}
          {chip(o.type)}
        </button>
      ))}
    </div>
  );
}

export default function Roulette({ bet, balance, minBet, rules, busy, setBusy, play, settle, betBox }) {
  const [pick, setPick] = useState({ type: 'red', pick: null, label: 'Красное' });
  const [recent, setRecent] = useState([]);
  const [win, setWin] = useState(null);
  const spinner = useWheelSpin();
  const mult = rules.roulette[pick.type];

  async function spin() {
    setBusy(true);
    setWin(null);
    const data = await play('/michi/roulette', { bet, type: pick.type, pick: pick.pick });
    if (!data) return setBusy(false);
    const { n, payout, notes } = data.result;
    await spinner.spin(n);
    setWin(n);
    setRecent((s) => [n, ...s].slice(0, 12));
    settle({ bet, payout, notes, label: `Рулетка: ${n}, ${pick.label}` });
    await sleep(200);
    setBusy(false);
  }

  return (
    <div className="kz-game kz-roulette">
      <div className="kz-stage kz-roulette-stage">
        <WheelBox spinner={spinner} win={win} />
        <div className="kz-recent">
          {recent.map((n, i) => (
            <span key={`${n}-${recent.length - i}`} className={colorOf(n)}>
              {n}
            </span>
          ))}
        </div>
      </div>

      <div className="kz-controls">
        <div className="kz-row">
          {betBox}
          <div className="kz-pick">
            <span className="kz-label">Ставка на</span>
            <b>{pick.label}</b>
            <span className="mono faint">
              {multText(mult)} · выплата {num(Math.floor(bet * mult))}
            </span>
          </div>
        </div>
        <button type="button" className="kz-go" disabled={busy || bet < minBet || bet > balance} onClick={spin}>
          <Play size={18} />
          Крутить
        </button>
      </div>

      <div className="kz-board-wrap">
        <Board pick={pick} onPick={setPick} win={win} disabled={busy} />
      </div>
    </div>
  );
}
