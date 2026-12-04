import { useMemo, useRef, useState } from 'react';
import { Play } from 'lucide-react';
import { multText, reduced, sleep } from './shared.jsx';

// Цвет сектора по множителю: пустые тёмные, дальше светлее, x10 золотистый
const FILL = { 0: '#18181b', 1.5: '#3a3a40', 2: '#6b6b73', 3: '#a5a5ad', 5: '#e8e8ec', 10: '#e8d9a8' };
const TEXT = { 0: 'rgba(244,244,245,0.25)', 1.5: '#f4f4f5', 2: '#f4f4f5', 3: '#111113', 5: '#111113', 10: '#3b2f0b' };

const pt = (r, deg) => {
  const a = (deg * Math.PI) / 180;
  return `${(r * Math.sin(a)).toFixed(2)} ${(-r * Math.cos(a)).toFixed(2)}`;
};

export default function Fortune({ bet, balance, minBet, rules, busy, setBusy, play, settle, betBox }) {
  const segs = rules.wheel;
  const step = 360 / segs.length;
  const wheelRef = useRef(null);
  const pointerRef = useRef(null);
  const angle = useRef(0);
  const [win, setWin] = useState(null);
  const legend = useMemo(() => {
    const c = {};
    for (const m of segs) c[m] = (c[m] ?? 0) + 1;
    return Object.entries(c)
      .map(([m, n]) => ({ m: Number(m), n }))
      .sort((a, b) => b.m - a.m);
  }, [segs]);

  async function spin() {
    setBusy(true);
    setWin(null);
    const data = await play('/michi/wheel', { bet });
    if (!data) return setBusy(false);
    const r = data.result;

    const from = angle.current;
    const jitter = (Math.random() - 0.5) * step * 0.7;
    let to = -r.index * step + jitter;
    while (to < from + 360 * 5) to += 360;
    const dur = reduced() ? 300 : 5200;
    wheelRef.current.getAnimations().forEach((a) => a.cancel());
    const a = wheelRef.current.animate([{ transform: `rotate(${from}deg)` }, { transform: `rotate(${to}deg)` }], {
      duration: dur,
      easing: 'cubic-bezier(0.12, 0.6, 0.12, 1)',
      fill: 'forwards',
    });
    // Язычок цепляет сектора: часто в начале, реже к концу
    if (!reduced()) {
      pointerRef.current.animate(
        Array.from({ length: 24 }, (_, i) => ({ transform: `rotate(${i % 2 ? -18 : 0}deg)`, offset: (i / 23) ** 2.2 })),
        { duration: dur },
      );
    }
    await a.finished;
    angle.current = to % 360;
    a.commitStyles?.();
    a.cancel();

    setWin(r.index);
    settle({ bet, payout: r.payout, notes: r.notes, label: `Колесо ${multText(r.mult)}` });
    await sleep(200);
    setBusy(false);
  }

  return (
    <div className="kz-game">
      <div className="kz-stage kz-fortune-stage">
        <div className="kz-fortune">
          <div className="kz-fortune-pointer" ref={pointerRef} />
          <div className="kz-fortune-wheel" ref={wheelRef}>
            <svg viewBox="-160 -160 320 320" aria-hidden="true">
              <circle r="158" fill="#0c0c0e" stroke="rgba(255,255,255,0.12)" strokeWidth="2" />
              {segs.map((m, i) => {
                const a0 = (i - 0.5) * step;
                const a1 = (i + 0.5) * step;
                return (
                  <g key={i} className="kz-fseg" data-win={win === i}>
                    <path d={`M0 0L${pt(148, a0)}A148 148 0 0 1 ${pt(148, a1)}Z`} fill={FILL[m]} stroke="#0c0c0e" strokeWidth="0.8" />
                    {m > 0 && (
                      <text transform={`rotate(${i * step}) translate(0 -128) rotate(90)`} fill={TEXT[m]} className="kz-fseg-text">
                        {m}
                      </text>
                    )}
                  </g>
                );
              })}
              {Array.from({ length: segs.length }, (_, i) => (
                <circle key={i} cx={pt(152, (i + 0.5) * step).split(' ')[0]} cy={pt(152, (i + 0.5) * step).split(' ')[1]} r="2" fill="rgba(255,255,255,0.5)" />
              ))}
              <circle r="44" fill="#141416" stroke="rgba(255,255,255,0.14)" strokeWidth="2" />
            </svg>
          </div>
          <div className="kz-fortune-hub mono" key={win ?? 'x'} data-on={win !== null}>
            {win === null ? 'M1' : multText(segs[win])}
          </div>
        </div>
      </div>

      <div className="kz-controls">
        {betBox}
        <button type="button" className="kz-go" disabled={busy || bet < minBet || bet > balance} onClick={spin}>
          <Play size={18} />
          Крутить колесо
        </button>
        <div className="kz-paytable">
          {legend.map(({ m, n }) => (
            <div key={m}>
              <span className="kz-swatch" style={{ background: FILL[m] }} />
              <span className="grow">{m ? multText(m) : 'Пусто'}</span>
              <span className="mono faint">
                {n} из {segs.length}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
