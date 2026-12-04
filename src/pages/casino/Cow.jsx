import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { ChevronRight, HandCoins, Play } from 'lucide-react';
import { multText, num, reduced, sleep } from './shared.jsx';

const LANE = 112;
const START = 120; // тротуар перед первой полосой

export function CowArt({ className = '' }) {
  return (
    <svg viewBox="0 0 84 64" className={className} aria-hidden="true">
      <g className="kz-cow-legs">
        <rect className="leg a" x="17" y="40" width="7" height="17" rx="3.5" />
        <rect className="leg b" x="27" y="40" width="7" height="17" rx="3.5" />
        <rect className="leg b" x="41" y="40" width="7" height="17" rx="3.5" />
        <rect className="leg a" x="51" y="40" width="7" height="17" rx="3.5" />
      </g>
      <path d="M11 27c-6 1-8 8-5 14" fill="none" stroke="#1a1a1d" strokeWidth="2.4" strokeLinecap="round" />
      <circle cx="6" cy="42" r="2.6" fill="#1a1a1d" />
      <rect x="9" y="19" width="54" height="29" rx="14" fill="#fafafa" stroke="#1a1a1d" strokeWidth="2.4" />
      <path d="M20 21c7-1 11 4 9 10s-10 6-13 1-3-10 4-11z" fill="#1a1a1d" />
      <path d="M42 36c4-2 9 0 9 4s-5 6-9 5-4-7 0-9z" fill="#1a1a1d" />
      <ellipse cx="34" cy="47" rx="5" ry="3" fill="#f2b8c0" stroke="#1a1a1d" strokeWidth="1.6" />
      <path d="M57 9c-1-4 1-6 3-6M73 9c1-4-1-6-3-6" fill="none" stroke="#d9cfb8" strokeWidth="3" strokeLinecap="round" />
      <ellipse cx="54" cy="15" rx="5" ry="3.2" fill="#fafafa" stroke="#1a1a1d" strokeWidth="2" transform="rotate(-25 54 15)" />
      <rect x="56" y="7" width="22" height="25" rx="10" fill="#fafafa" stroke="#1a1a1d" strokeWidth="2.4" />
      <path d="M66 8c4 0 7 2 7 6-3 0-6-2-7-6z" fill="#1a1a1d" />
      <rect x="61" y="21" width="21" height="13" rx="6.5" fill="#f2b8c0" stroke="#1a1a1d" strokeWidth="2.4" />
      <circle cx="67" cy="27.5" r="1.6" fill="#1a1a1d" />
      <circle cx="75" cy="27.5" r="1.6" fill="#1a1a1d" />
      <circle className="kz-cow-eye" cx="66" cy="15.5" r="2.2" fill="#1a1a1d" />
    </svg>
  );
}

function CarArt({ shade }) {
  return (
    <div className="kz-car" style={{ '--car': shade }}>
      <i className="glass front" />
      <i className="glass back" />
      <i className="lamp l" />
      <i className="lamp r" />
    </div>
  );
}

const SHADES = ['#e8e8ec', '#9a9aa2', '#3c3c42', '#c9c9cf', '#5e5e66'];

export default function Cow({ bet, balance, minBet, rules, busy, setBusy, setLocked, play, settle, betBox, resume }) {
  const [level, setLevel] = useState(resume?.level ?? 'medium');
  const [g, setG] = useState(resume);
  const [pos, setPos] = useState(resume?.steps ?? 0); // на какой полосе корова (0 = тротуар)
  const [hit, setHit] = useState(null); // полоса, где корову сбили
  const viewRef = useRef(null);
  const trackRef = useRef(null);
  const cowRef = useRef(null);
  const killerRef = useRef(null);

  const L = rules.cow[g && !g.final ? g.level : level];
  const lanes = L.lanes;
  const mults = useMemo(() => {
    const out = [];
    const p = (L.of - L.hit) / L.of;
    for (let i = 1; i <= lanes; i++) out.push(Math.floor((0.97 / p ** i) * 100 + 1e-9) / 100);
    return out;
  }, [L, lanes]);
  // У каждой полосы своя скорость машин, чтобы движение не выглядело синхронным
  const traffic = useMemo(() => mults.map((_, i) => ({ dur: 1.6 + ((i * 37) % 11) / 6, delay: -((i * 53) % 17) / 7, shade: SHADES[i % SHADES.length] })), [mults]);

  useEffect(() => {
    if (resume) setLocked(true);
  }, [resume, setLocked]);

  // Камера держит корову в левой трети дороги
  useLayoutEffect(() => {
    const view = viewRef.current;
    if (!view) return;
    const x = START + (pos - 0.5) * LANE;
    const shift = Math.max(0, Math.min(x - view.clientWidth * 0.35, START + lanes * LANE + 120 - view.clientWidth));
    trackRef.current.style.transform = `translateX(${-shift}px)`;
  }, [pos, lanes]);

  const cowX = (p) => (p === 0 ? START / 2 : START + (p - 0.5) * LANE);

  async function hop(to) {
    const el = cowRef.current;
    const from = cowX(pos);
    const x = cowX(to);
    el.classList.add('walking');
    await el.animate(
      [
        { transform: `translate(${from}px, 0) translate(-50%, -50%)` },
        { transform: `translate(${(from + x) / 2}px, -38px) translate(-50%, -50%) rotate(-6deg)`, offset: 0.5 },
        { transform: `translate(${x}px, 0) translate(-50%, -50%) scale(1.06, 0.92)`, offset: 0.85 },
        { transform: `translate(${x}px, 0) translate(-50%, -50%)` },
      ],
      { duration: reduced() ? 1 : 420, easing: 'cubic-bezier(0.3, 0.6, 0.4, 1)', fill: 'forwards' },
    ).finished;
    el.classList.remove('walking');
    setPos(to);
  }

  async function act(url, body) {
    setBusy(true);
    const data = await play(url, body);
    if (!data) return setBusy(false);
    const view = data.game;

    if (url.endsWith('/start')) {
      setHit(null);
      cowRef.current.getAnimations().forEach((a) => a.cancel());
      cowRef.current.style.transform = `translate(${cowX(0)}px, 0) translate(-50%, -50%)`;
      setPos(0);
      setG(view);
      setLocked(true);
      return setBusy(false);
    }

    if (url.endsWith('/step')) {
      const to = view.final ? view.final.hit ?? view.lanes : view.steps;
      await hop(to);
      if (view.final?.hit) {
        // Машина влетает в полосу сверху и сбивает корову
        setHit(view.final.hit);
        await sleep(20);
        const car = killerRef.current;
        if (car) {
          await car.animate([{ transform: 'translate(-50%, -140%)' }, { transform: 'translate(-50%, 120%)' }], {
            duration: reduced() ? 1 : 520,
            easing: 'cubic-bezier(0.5, 0, 1, 1)',
            fill: 'forwards',
          }).finished;
        }
      }
    }

    setG(view);
    if (view.final) {
      await sleep(view.final.hit ? 500 : 250);
      settle({
        bet: view.bet,
        payout: view.final.payout,
        notes: view.notes,
        label: view.final.hit ? `Корова: сбита на ${view.final.hit} полосе` : `Корова: ${view.final.mult ? multText(view.final.mult) : ''}`,
      });
      setLocked(false);
    }
    setBusy(false);
  }

  const live = g && !g.final;
  const nextMult = mults[pos] ?? null;

  return (
    <div className="kz-game">
      <div className="kz-stage kz-cow-stage" data-state={g?.final ? (g.final.hit ? 'hit' : 'safe') : live ? 'live' : ''}>
        <div className="kz-road" ref={viewRef}>
          <div className="kz-road-track" ref={trackRef} style={{ width: START + lanes * LANE + 120 }}>
            <div className="kz-sidewalk" style={{ width: START }} />
            {mults.map((m, i) => {
              const n = i + 1;
              const passed = n <= pos && !(hit === n);
              return (
                <div key={`${g?.id ?? 'x'}-${n}`} className="kz-lane" style={{ left: START + i * LANE, width: LANE }} data-passed={passed} data-next={live && n === pos + 1} data-hit={hit === n}>
                  {!passed && hit !== n && (
                    <div className="kz-traffic" style={{ animationDuration: `${traffic[i].dur}s`, animationDelay: `${traffic[i].delay}s` }}>
                      <CarArt shade={traffic[i].shade} />
                    </div>
                  )}
                  {hit === n && (
                    <div className="kz-killer" ref={killerRef}>
                      <CarArt shade="#d84b50" />
                    </div>
                  )}
                  {passed && <div className="kz-barrier" />}
                  <div className="kz-plate mono">{multText(m)}</div>
                </div>
              );
            })}
            <div className="kz-finish" style={{ left: START + lanes * LANE }}>
              <span>Луг</span>
            </div>
            <div className="kz-cow" ref={cowRef} style={{ transform: `translate(${cowX(pos)}px, 0) translate(-50%, -50%)` }} data-hit={Boolean(hit)}>
              <CowArt />
            </div>
          </div>
        </div>
        <div className="kz-cow-info">
          <div>
            <span className="kz-label">Сейчас</span>
            <b className="mono">{live ? multText(g.mult) : g?.final ? multText(g.final.mult || 0) : 'x1'}</b>
          </div>
          <div>
            <span className="kz-label">Следующая полоса</span>
            <b className="mono">{live && nextMult ? multText(nextMult) : '–'}</b>
          </div>
          <div>
            <span className="kz-label">Полоса</span>
            <b className="mono">
              {pos} / {lanes}
            </b>
          </div>
        </div>
      </div>

      <div className="kz-controls">
        {live ? (
          <>
            <button type="button" className="kz-go" disabled={busy} onClick={() => act('/michi/cow/step')}>
              <ChevronRight size={20} />
              Шаг вперёд {nextMult ? multText(nextMult) : ''}
            </button>
            <button type="button" className="kz-go win" disabled={busy || g.steps === 0} onClick={() => act('/michi/cow/cashout')}>
              <HandCoins size={18} />
              {g.steps ? `Забрать ${num(Math.floor(g.bet * g.mult))}` : 'Сделай первый шаг'}
            </button>
            <p className="kz-note">Каждая полоса повышает множитель. Если на полосе машина, ставка сгорает.</p>
          </>
        ) : (
          <>
            <div className="kz-count">
              <span className="kz-label">Сложность</span>
              <div className="kz-seg">
                {Object.entries(rules.cow).map(([k, v]) => (
                  <button key={k} type="button" data-on={level === k} disabled={busy} onClick={() => setLevel(k)}>
                    {v.name}
                  </button>
                ))}
              </div>
            </div>
            {betBox}
            <button type="button" className="kz-go" disabled={busy || bet < minBet || bet > balance} onClick={() => act('/michi/cow/start', { bet, level })}>
              <Play size={18} />
              Выпустить корову
            </button>
            <p className="kz-note">
              {rules.cow[level].lanes} полос, шанс машины {Math.round((rules.cow[level].hit / rules.cow[level].of) * 100)}% на каждой. Дошла до луга: x
              {mults.at(-1)}.
            </p>
          </>
        )}
      </div>
    </div>
  );
}
