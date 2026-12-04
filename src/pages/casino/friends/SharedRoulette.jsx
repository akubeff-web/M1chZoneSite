import { useEffect, useMemo, useRef, useState } from 'react';
import { Plus } from 'lucide-react';
import { Avatar } from '../../../components/ui.jsx';
import { multText, num } from '../shared.jsx';
import { Board, WheelBox, colorOf, useWheelSpin } from '../Roulette.jsx';
import { leftOf } from './live.js';

const LABEL = { red: 'Красное', black: 'Чёрное', even: 'Чёт', odd: 'Нечёт', low: '1–18', high: '19–36', d1: '1–12', d2: '13–24', d3: '25–36' };
const betLabel = (b) => (b.type === 'number' ? `число ${b.pick}` : LABEL[b.type]);

export default function SharedRoulette({ live, me, bet, minBet, balance, betBox }) {
  const r = live.roulette;
  const [pick, setPick] = useState({ type: 'red', pick: null, label: 'Красное' });
  const [busy, setBusy] = useState(false);
  const [shownN, setShownN] = useState(null);
  const spinner = useWheelSpin();
  const spun = useRef(null);
  const timerRef = useRef(null);
  const barRef = useRef(null);

  // Новый раунд со спином: крутим колесо до выпавшего числа, укладываясь в оставшееся время фазы
  useEffect(() => {
    if (!r) return;
    if (r.phase === 'bets') setShownN(null);
    if (r.phase === 'spin' && spun.current !== r.id) {
      spun.current = r.id;
      setShownN(null);
      spinner.spin(r.n, Math.max(800, leftOf(r) - 300)).then(() => setShownN(r.n));
    }
    if (r.phase === 'result' && spun.current !== r.id) {
      spun.current = r.id;
      setShownN(r.n);
    }
  }, [r, spinner]);

  useEffect(() => {
    let raf;
    const tick = () => {
      if (timerRef.current && r) {
        const left = leftOf(r);
        timerRef.current.textContent =
          r.phase === 'bets' ? `Ставки ещё ${(left / 1000).toFixed(0)} с` : r.phase === 'spin' ? 'Колесо крутится' : r.phase === 'result' ? `Новый раунд через ${Math.ceil(left / 1000)} с` : 'Ждём игроков';
        if (barRef.current) barRef.current.style.transform = `scaleX(${r.phase === 'bets' ? left / 15000 : 0})`;
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [r]);

  // Фишки других игроков на поле: сколько человек поставило на клетку
  const marks = useMemo(() => {
    const m = {};
    for (const b of r?.bets ?? []) {
      const key = `${b.type}:${b.type === 'number' ? b.pick : null}`;
      m[key] = (m[key] ?? 0) + 1;
    }
    return m;
  }, [r]);

  if (!r) return null;
  const mine = r.bets.filter((b) => b.user.id === me.id);
  const mult = live.rules.roulette[pick.type];
  const done = r.phase === 'result';

  async function place() {
    setBusy(true);
    await live.act('/michi/mp/roulette/bet', { bet, type: pick.type, pick: pick.pick });
    setBusy(false);
  }

  return (
    <div className="kz-game kz-roulette">
      <div className="kz-stage kz-roulette-stage">
        <div className="kz-phase">
          <span ref={timerRef} className="mono" />
          <i className="kz-countbar" ref={barRef} />
        </div>
        <WheelBox spinner={spinner} win={shownN} />
        <div className="kz-recent">
          {r.history.map((n, i) => (
            <span key={`${r.history.length - i}-${n}`} className={colorOf(n)}>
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
        <button type="button" className="kz-go" disabled={busy || r.phase !== 'bets' || bet < minBet || bet > balance} onClick={place}>
          <Plus size={18} />
          {r.phase === 'bets' ? (mine.length ? 'Добавить ставку' : 'Поставить') : 'Ставки закрыты'}
        </button>
        <div className="kz-players">
          <span className="kz-label">Ставки раунда {r.bets.length}</span>
          {r.bets.length === 0 && <p className="kz-note">Пока никто не поставил.</p>}
          {r.bets.map((b, i) => (
            <div key={i} className="kz-player" data-kind={done ? (b.payout ? 'win' : 'lose') : ''} data-me={b.user.id === me.id}>
              <Avatar src={b.user.avatar} name={b.user.name} size={24} />
              <span className="grow ellipsis">
                {b.user.name} <span className="faint">· {betLabel(b)}</span>
              </span>
              <b className="mono">{done ? (b.payout ? `+${num(b.payout - b.bet)}` : `−${num(b.bet)}`) : num(b.bet)}</b>
            </div>
          ))}
        </div>
      </div>

      <div className="kz-board-wrap">
        <Board pick={pick} onPick={setPick} win={shownN} disabled={false} marks={marks} />
      </div>
    </div>
  );
}
