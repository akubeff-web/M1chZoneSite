import { useEffect, useRef, useState } from 'react';
import { X, Coins, Dices, Spade, Disc3, Cherry, Citrus, CircleDot, Bell, Layers, Minus, Plus } from 'lucide-react';
import { api } from '../api.js';

const TABS = [
  { id: 'slots', label: 'Слоты', Icon: Cherry },
  { id: 'roulette', label: 'Рулетка', Icon: Disc3 },
  { id: 'coin', label: 'Монетка', Icon: Coins },
  { id: 'blackjack', label: 'Блэкджек', Icon: Spade },
];
const SYMBOLS = { cherry: Cherry, lemon: Citrus, plum: CircleDot, bell: Bell, bar: Layers };
const RANKS = { 1: 'A', 11: 'J', 12: 'Q', 13: 'K' };
const rank = (r) => RANKS[r] ?? String(r);

const ROULETTE_BETS = [
  { type: 'color', pick: 'red', label: 'Красное', mult: 'x1.8' },
  { type: 'color', pick: 'black', label: 'Чёрное', mult: 'x1.8' },
  { type: 'parity', pick: 'even', label: 'Чёт', mult: 'x1.8' },
  { type: 'parity', pick: 'odd', label: 'Нечёт', mult: 'x1.8' },
  { type: 'half', pick: 'low', label: '1-18', mult: 'x1.8' },
  { type: 'half', pick: 'high', label: '19-36', mult: 'x1.8' },
  { type: 'dozen', pick: 1, label: '1-12', mult: 'x2.6' },
  { type: 'dozen', pick: 2, label: '13-24', mult: 'x2.6' },
  { type: 'dozen', pick: 3, label: '25-36', mult: 'x2.6' },
];

function Reel({ symbol, spin }) {
  const Icon = SYMBOLS[symbol];
  return <div className="cz-reel" data-spin={spin}>{spin ? null : symbol === 'seven' ? <b>7</b> : Icon ? <Icon size={34} /> : null}</div>;
}

function Card({ r }) {
  return <div className="cz-card">{r === null ? '?' : rank(r)}</div>;
}

export default function CasinoPanel({ game, setGame, onClose, initialTab = 'slots' }) {
  const [tab, setTab] = useState(initialTab);
  const [casino, setCasino] = useState(game?.casino ?? null);
  const [result, setResult] = useState(null);
  const [bet, setBet] = useState(25);
  const [pick, setPick] = useState(ROULETTE_BETS[0]);
  const [side, setSide] = useState('heads');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [now, setNow] = useState(Date.now());
  const readyAt = useRef(0);

  useEffect(() => {
    api.get('/game/casino/state').then(apply).catch((e) => setError(e.message));
    const id = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(id);
  }, []);

  function apply(res) {
    setCasino(res.casino);
    setGame(res);
    readyAt.current = Date.now() + res.casino.nextBetIn;
    if (res.result) setResult(res.result);
  }

  async function act(url, body) {
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      apply(await api.post(`/game/casino/${url}`, body));
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  if (!casino) return null;
  const hand = casino.hand;
  const inHand = Boolean(hand);
  const maxBet = Math.min(casino.maxBet, game.balance);
  const cooling = now < readyAt.current;
  const canBet = !busy && !cooling && !inHand && bet >= casino.minBet && bet <= maxBet;
  const setBetClamped = (v) => setBet(Math.max(casino.minBet, Math.min(casino.maxBet, Math.round(Number(v) || casino.minBet))));
  const fresh = result?.game === tab ? result : null;
  const winText = (r) => (r.profit > 0 ? `Выигрыш +${r.profit}` : r.profit === 0 ? 'Ставка возвращена' : `Проигрыш ${r.profit}`);

  return (
    <div className="cz-backdrop" onPointerDown={(e) => e.stopPropagation()} onWheel={(e) => e.stopPropagation()} onClick={onClose}>
      <div className="cz" onClick={(e) => e.stopPropagation()}>
        <div className="cz-head">
          <span>Казино</span>
          <span className="cz-balance"><Coins size={15} /> {game.balance}</span>
          <button className="cz-x" onClick={onClose} aria-label="Закрыть"><X size={18} /></button>
        </div>

        <div className="cz-tabs">
          {TABS.map(({ id, label, Icon }) => (
            <button key={id} className="cz-tab" data-on={tab === id} onClick={() => setTab(id)}>
              <Icon size={16} /> {label}
            </button>
          ))}
        </div>

        <div className="cz-table">
          {tab === 'slots' && (
            <>
              <div className="cz-reels">
                {[0, 1, 2].map((i) => <Reel key={i} symbol={fresh?.reels?.[i]} spin={busy} />)}
              </div>
              <p className="cz-note">Три одинаковых: вишня x{casino.rules.slots.triple[0]}, лимон x{casino.rules.slots.triple[1]}, слива x{casino.rules.slots.triple[2]}, колокол x{casino.rules.slots.triple[3]}, бар x{casino.rules.slots.triple[4]}, семёрка x{casino.rules.slots.triple[5]}. Две вишни: x{casino.rules.slots.twoCherries}.</p>
            </>
          )}

          {tab === 'roulette' && (
            <>
              <div className="cz-wheel" data-color={fresh?.color}>{fresh ? fresh.number : '0'}</div>
              <div className="cz-grid">
                {ROULETTE_BETS.map((b) => (
                  <button key={b.label} className="cz-chip" data-on={pick.label === b.label} onClick={() => setPick(b)}>
                    {b.label} <small>{b.mult}</small>
                  </button>
                ))}
              </div>
              <p className="cz-note">Ноль забирает любую ставку. Точное число платит x{casino.rules.roulette.number}, выбрать его можно ниже.</p>
              <div className="cz-row">
                <input className="cz-input" type="number" min="0" max="36" placeholder="Число 0-36" onChange={(e) => e.target.value !== '' && setPick({ type: 'number', pick: Number(e.target.value), label: `№${e.target.value}` })} />
                <span className="cz-note">Ваша ставка: {pick.label}</span>
              </div>
            </>
          )}

          {tab === 'coin' && (
            <>
              <div className="cz-coin" data-spin={busy}>{fresh ? (fresh.side === 'heads' ? 'О' : 'Р') : '?'}</div>
              <div className="cz-row">
                <button className="cz-chip" data-on={side === 'heads'} onClick={() => setSide('heads')}>Орёл</button>
                <button className="cz-chip" data-on={side === 'tails'} onClick={() => setSide('tails')}>Решка</button>
              </div>
              <p className="cz-note">Шанс {Math.round(casino.rules.coin.chance * 100)}%, выплата x{casino.rules.coin.mult}.</p>
            </>
          )}

          {tab === 'blackjack' && (
            <>
              {(() => {
                const h = inHand ? hand : result?.game === 'blackjack' ? result.hand : null;
                return h ? (
                  <div className="cz-bj">
                    <div className="cz-hand"><small>Крупье</small><div>{h.dealer.map((r, i) => <Card key={i} r={r} />)}{inHand && <Card r={null} />}</div></div>
                    <div className="cz-hand"><small>Вы: {h.playerTotal}</small><div>{h.player.map((r, i) => <Card key={i} r={r} />)}</div></div>
                  </div>
                ) : <p className="cz-note">Крупье берёт до 17. Ничья проигрыш. Блэкджек платит как обычный выигрыш, удвоения и сплита нет.</p>;
              })()}
              {inHand && (
                <div className="cz-row">
                  <button className="cz-btn" disabled={busy} onClick={() => act('blackjack/hit')}>Ещё</button>
                  <button className="cz-btn" disabled={busy} onClick={() => act('blackjack/stand')}>Хватит</button>
                </div>
              )}
            </>
          )}
        </div>

        {fresh && !inHand && (
          <div className="cz-result" data-win={fresh.profit > 0} data-lose={fresh.profit < 0}>
            {winText(fresh)}
            {fresh.clipped && <small>{fresh.profit > 0 ? 'Часть выигрыша не засчитана: дневной лимит' : 'Выигрыш не засчитан: дневной лимит'}</small>}
          </div>
        )}

        {!inHand && (
          <div className="cz-bet">
            <button className="cz-step" onClick={() => setBetClamped(bet - 5)} aria-label="Меньше"><Minus size={16} /></button>
            <input className="cz-input" type="number" value={bet} min={casino.minBet} max={casino.maxBet} onChange={(e) => setBetClamped(e.target.value)} />
            <button className="cz-step" onClick={() => setBetClamped(bet + 5)} aria-label="Больше"><Plus size={16} /></button>
            {[10, 50, 100].map((v) => <button key={v} className="cz-chip" onClick={() => setBetClamped(v)}>{v}</button>)}
          </div>
        )}
        {!inHand && (
          <button
            className="cz-btn cz-go"
            disabled={!canBet}
            onClick={() => {
              if (tab === 'slots') act('slots', { bet });
              if (tab === 'roulette') act('roulette', { bet, type: pick.type, pick: pick.pick });
              if (tab === 'coin') act('coin', { bet, pick: side });
              if (tab === 'blackjack') act('blackjack/deal', { bet });
            }}
          >
            <Dices size={16} /> {cooling ? 'Подождите' : tab === 'blackjack' ? 'Раздать' : 'Ставка'} {bet}
          </button>
        )}

        <p className="cz-note">
          Ставка {casino.minBet}-{casino.maxBet}. Выигрыш в сутки засчитывается до {casino.winLimit}, сейчас осталось {casino.winRoom}. Он входит в общий суточный потолок фермы.
          {casino.winRoom === 0 && ' Лимит исчерпан: новые выигрыши не засчитываются.'}
        </p>
        {error && <p className="cz-err">{error}</p>}
      </div>
    </div>
  );
}
