import { useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { Bell, Cherry, Citrus, Gem, Grape, Play } from 'lucide-react';
import { multText, num, reduced, sleep } from './shared.jsx';

const Seven = ({ size = 40 }) => (
  <b className="kz-seven" style={{ fontSize: size * 1.1 }}>
    7
  </b>
);
const SYM = { cherry: Cherry, lemon: Citrus, grape: Grape, bell: Bell, gem: Gem, seven: Seven };
const KEYS = Object.keys(SYM);
const NAMES = { cherry: 'Вишня', lemon: 'Лимон', grape: 'Виноград', bell: 'Колокол', gem: 'Кристалл', seven: 'Семёрка' };
const rand = () => KEYS[Math.floor(Math.random() * KEYS.length)];
const randStrip = (n) => Array.from({ length: n }, rand);

function Sym({ k, size = 40 }) {
  const I = SYM[k];
  return <I size={size} strokeWidth={1.6} />;
}

// Какие барабаны дали выплату: та же логика, что на сервере
function hitsOf(reels, mult) {
  if (!mult) return [];
  const [a, b, c] = reels;
  if (a === b && b === c) return [0, 1, 2];
  if (a === b) return [0, 1];
  if (a === c) return [0, 2];
  return [1, 2];
}

export default function Slots({ bet, balance, minBet, rules, busy, setBusy, play, settle, betBox }) {
  const [strips, setStrips] = useState(() => [0, 1, 2].map(() => randStrip(3)));
  const [hits, setHits] = useState([]);
  const [last, setLast] = useState(null);
  const reelRefs = useRef([]);

  async function spin() {
    setBusy(true);
    setHits([]);
    const data = await play('/michi/slots', { bet });
    if (!data) return setBusy(false);
    const { reels, mult, payout, notes } = data.result;

    // Новая лента начинается с того, что видно сейчас, и кончается результатом в центре
    const next = strips.map((s, i) => [...s.slice(-3), ...randStrip(14 + i * 5), rand(), reels[i], rand()]);
    reelRefs.current.forEach((el) => el?.getAnimations().forEach((a) => a.cancel()));
    flushSync(() => setStrips(next));

    const fast = reduced();
    const anims = reelRefs.current.map((el, i) => {
      const cell = el.firstChild.offsetHeight;
      const y = -(next[i].length - 3) * cell;
      return el.animate(
        [
          { transform: 'translateY(0)', filter: 'blur(0px)' },
          { filter: 'blur(3px)', offset: 0.2 },
          { filter: 'blur(2px)', offset: 0.75 },
          { transform: `translateY(${y}px)`, filter: 'blur(0px)' },
        ],
        { duration: fast ? 200 : 1100 + i * 450, easing: 'cubic-bezier(0.12, 0.8, 0.28, 1.04)', fill: 'forwards' },
      );
    });
    await Promise.all(anims.map((a) => a.finished));

    setHits(hitsOf(reels, mult));
    setLast({ mult, payout });
    settle({ bet, payout, notes, label: mult ? `Слоты ${multText(mult)}` : 'Слоты, мимо' });
    await sleep(250);
    setBusy(false);
  }

  return (
    <div className="kz-game">
      <div className="kz-stage kz-slots-stage">
        <div className="kz-machine" data-win={hits.length > 0} data-jackpot={hits.length === 3}>
          {[0, 1, 2].map((i) => (
            <div className="kz-reel" key={i} data-hit={hits.includes(i)}>
              <div className="kz-strip" ref={(el) => { reelRefs.current[i] = el; }}>
                {strips[i].map((k, j) => (
                  <div className="kz-cell" key={j}>
                    <Sym k={k} />
                  </div>
                ))}
              </div>
            </div>
          ))}
          <div className="kz-payline" />
        </div>
        <p className="kz-caption">
          {busy ? 'Крутится...' : last ? (last.mult ? `Выплата ${num(last.payout)}, ${multText(last.mult)}` : 'Ничего не совпало') : 'Совпадения считаются по средней линии'}
        </p>
      </div>

      <div className="kz-controls">
        {betBox}
        <button type="button" className="kz-go" disabled={busy || bet < minBet || bet > balance} onClick={spin}>
          <Play size={18} />
          Крутить
        </button>
        <div className="kz-paytable">
          {[...rules.slots].reverse().map((s) => (
            <div key={s.key} title={NAMES[s.key]}>
              <span className="kz-pt-sym">
                <Sym k={s.key} size={16} />
                <Sym k={s.key} size={16} />
                <Sym k={s.key} size={16} />
              </span>
              <b className="mono">x{s.three}</b>
              <span className="mono faint">две x{s.two}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
