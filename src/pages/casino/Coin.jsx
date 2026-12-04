import { useRef, useState } from 'react';
import { Bird, Play } from 'lucide-react';
import { multText, num, reduced, sleep } from './shared.jsx';

const NAME = { heads: 'Орёл', tails: 'Решка' };

export default function Coin({ bet, balance, minBet, rules, busy, setBusy, play, settle, betBox }) {
  const [side, setSide] = useState('heads');
  const [result, setResult] = useState(null);
  const coinRef = useRef(null);
  const shadowRef = useRef(null);
  const angle = useRef(0);

  async function toss() {
    setBusy(true);
    setResult(null);
    const data = await play('/michi/coin', { bet, side });
    if (!data) return setBusy(false);
    const r = data.result;

    const from = angle.current;
    const face = r.result === 'heads' ? 0 : 180;
    let to = from + 360 * 6;
    to += (face - (to % 360) + 360) % 360;
    const dur = reduced() ? 300 : 1700;
    coinRef.current.getAnimations().forEach((a) => a.cancel());
    const a = coinRef.current.animate(
      [
        { transform: `translateY(0) rotateX(${from}deg) scale(1)`, easing: 'cubic-bezier(0.2, 0.7, 0.4, 1)' },
        { transform: `translateY(-150px) rotateX(${(from + to) / 2}deg) scale(1.12)`, offset: 0.48, easing: 'cubic-bezier(0.6, 0, 0.8, 0.4)' },
        { transform: `translateY(0) rotateX(${to - 12}deg) scale(1)`, offset: 0.9 },
        { transform: `translateY(-10px) rotateX(${to - 4}deg) scale(1)`, offset: 0.95 },
        { transform: `translateY(0) rotateX(${to}deg) scale(1)` },
      ],
      { duration: dur, fill: 'forwards' },
    );
    shadowRef.current.animate(
      [{ transform: 'scale(1)', opacity: 0.5 }, { transform: 'scale(0.45)', opacity: 0.15, offset: 0.48 }, { transform: 'scale(1)', opacity: 0.5, offset: 0.9 }, { transform: 'scale(1)', opacity: 0.5 }],
      { duration: dur },
    );
    await a.finished;
    angle.current = to % 360;

    setResult(r);
    settle({ bet, payout: r.payout, notes: r.notes, label: `Монетка: ${NAME[r.result]}` });
    await sleep(200);
    setBusy(false);
  }

  return (
    <div className="kz-game">
      <div className="kz-stage kz-coin-stage">
        <div className="kz-coin-scene">
          <div className="kz-coin" ref={coinRef}>
            <div className="kz-coin-face heads">
              <Bird size={64} strokeWidth={1.4} />
              <span>Орёл</span>
            </div>
            <div className="kz-coin-face tails">
              <b>M1</b>
              <span>Решка</span>
            </div>
          </div>
          <div className="kz-coin-shadow" ref={shadowRef} />
        </div>
        <p className="kz-caption">
          {busy ? 'Летит...' : result ? `Выпал${result.result === 'tails' ? 'а' : ''} ${NAME[result.result].toLowerCase()}` : 'Угадай сторону'}
        </p>
      </div>

      <div className="kz-controls">
        <div className="kz-seg">
          {['heads', 'tails'].map((s) => (
            <button key={s} type="button" data-on={side === s} disabled={busy} onClick={() => setSide(s)}>
              {NAME[s]}
            </button>
          ))}
        </div>
        {betBox}
        <button type="button" className="kz-go" disabled={busy || bet < minBet || bet > balance} onClick={toss}>
          <Play size={18} />
          Подбросить
        </button>
        <p className="kz-note">
          Угадал сторону: {multText(rules.coin)}, выплата {num(Math.floor(bet * rules.coin))}.
        </p>
      </div>
    </div>
  );
}
