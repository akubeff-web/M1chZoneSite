import { useRef, useState } from 'react';
import { Play } from 'lucide-react';
import { multText, reduced, sleep } from './shared.jsx';

// Точки на грани: номера клеток сетки 3×3
const PIPS = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };
// Поворот куба, при котором грань с этим числом смотрит на зрителя
const FACE = { 1: [0, 0], 6: [0, 180], 3: [0, -90], 4: [0, 90], 2: [-90, 0], 5: [90, 0] };
const FACES = [
  { v: 1, t: 'translateZ(var(--half))' },
  { v: 6, t: 'rotateY(180deg) translateZ(var(--half))' },
  { v: 3, t: 'rotateY(90deg) translateZ(var(--half))' },
  { v: 4, t: 'rotateY(-90deg) translateZ(var(--half))' },
  { v: 2, t: 'rotateX(90deg) translateZ(var(--half))' },
  { v: 5, t: 'rotateX(-90deg) translateZ(var(--half))' },
];

function Cube({ cubeRef }) {
  return (
    <div className="kz-die-wrap">
      <div className="kz-die" ref={cubeRef}>
        {FACES.map((f) => (
          <div key={f.v} className="kz-die-face" style={{ transform: f.t }}>
            {Array.from({ length: 9 }, (_, i) => (
              <i key={i} data-on={PIPS[f.v].includes(i)} />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

export default function Dice({ bet, balance, minBet, rules, busy, setBusy, play, settle, betBox }) {
  const [res, setRes] = useState(null);
  const cubes = useRef([]);
  const rot = useRef([0, 1, 2, 3].map(() => [-20, 20]));

  async function roll() {
    setBusy(true);
    setRes(null);
    const data = await play('/michi/dice', { bet });
    if (!data) return setBusy(false);
    const r = data.result;
    const values = [...r.you, ...r.bot];
    const fast = reduced();

    const anims = cubes.current.map((el, i) => {
      const [fx, fy] = FACE[values[i]];
      const [cx, cy] = rot.current[i];
      // Крутим вперёд на несколько оборотов и встаём ровно на нужную грань
      const tx = cx + 720 + ((fx - cx) % 360 + 360) % 360 + (i % 2 ? 360 : 0);
      const ty = cy + 720 + ((fy - cy) % 360 + 360) % 360;
      rot.current[i] = [tx % 360, ty % 360];
      el.getAnimations().forEach((a) => a.cancel());
      return el.animate(
        [
          { transform: `translateY(0) rotateX(${cx}deg) rotateY(${cy}deg)` },
          { transform: `translateY(-70px) rotateX(${cx + (tx - cx) * 0.55}deg) rotateY(${cy + (ty - cy) * 0.55}deg)`, offset: 0.4 },
          { transform: `translateY(0) rotateX(${tx - 8}deg) rotateY(${ty}deg)`, offset: 0.82 },
          { transform: `translateY(-8px) rotateX(${tx - 3}deg) rotateY(${ty}deg)`, offset: 0.9 },
          { transform: `translateY(0) rotateX(${tx}deg) rotateY(${ty}deg)` },
        ],
        { duration: fast ? 250 : 1300 + i * 140, easing: 'cubic-bezier(0.25, 0.6, 0.3, 1)', fill: 'forwards' },
      );
    });
    await Promise.all(anims.map((a) => a.finished));

    setRes(r);
    const you = r.you[0] + r.you[1];
    const bot = r.bot[0] + r.bot[1];
    settle({ bet, payout: r.payout, notes: r.notes, label: `Кости ${you} : ${bot}` });
    await sleep(200);
    setBusy(false);
  }

  const sum = (d) => d[0] + d[1];
  const verdict = res && (sum(res.you) > sum(res.bot) ? 'win' : sum(res.you) < sum(res.bot) ? 'lose' : 'push');

  return (
    <div className="kz-game">
      <div className="kz-stage kz-dice-stage">
        {['Ты', 'Бот'].map((who, side) => (
          <div className="kz-dice-side" key={who} data-result={res ? (side === 0 ? verdict : verdict === 'win' ? 'lose' : verdict === 'lose' ? 'win' : 'push') : ''}>
            <span className="kz-label">{who}</span>
            <div className="kz-dice-pair">
              <Cube cubeRef={(el) => { cubes.current[side * 2] = el; }} />
              <Cube cubeRef={(el) => { cubes.current[side * 2 + 1] = el; }} />
            </div>
            <b className="kz-dice-sum mono">{res ? sum(side ? res.bot : res.you) : '–'}</b>
          </div>
        ))}
        <span className="kz-vs">VS</span>
      </div>

      <div className="kz-controls">
        {betBox}
        <button type="button" className="kz-go" disabled={busy || bet < minBet || bet > balance} onClick={roll}>
          <Play size={18} />
          Бросить
        </button>
        <p className="kz-note">По два кубика тебе и боту. Больше сумма: {multText(rules.dice)}. Ничья возвращает ставку.</p>
      </div>
    </div>
  );
}
