import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowUpDown, Bomb, Castle, Cherry, CircleDot, Coins, Dice5, Disc3, FerrisWheel, History, Rocket, Spade, User, Users, Coins as CoinIcon } from 'lucide-react';
import { api } from '../../api.js';
import { ErrorState, LoadFailed, useToast } from '../../components/ui.jsx';
import { BetBox, burst, multText, num, plural, useCountUp } from './shared.jsx';
import Slots from './Slots.jsx';
import Roulette from './Roulette.jsx';
import Coin from './Coin.jsx';
import Dice from './Dice.jsx';
import Blackjack from './Blackjack.jsx';
import Mines from './Mines.jsx';
import Crash from './Crash.jsx';
import Cow, { CowArt } from './Cow.jsx';
import Plinko from './Plinko.jsx';
import Fortune from './Fortune.jsx';
import Tower from './Tower.jsx';
import HiLo from './HiLo.jsx';
import Friends from './friends/Friends.jsx';
import { useLive } from './friends/live.js';
import './casino.css';

const CowIcon = () => <CowArt className="kz-cow-icon" />;

const GAMES = [
  { id: 'cow', name: 'Корова', hint: 'через дорогу', Icon: CowIcon, C: Cow, live: 'cow' },
  { id: 'plinko', name: 'Плинко', hint: 'до x138', Icon: CircleDot, C: Plinko },
  { id: 'wheel', name: 'Колесо', hint: 'до x10', Icon: FerrisWheel, C: Fortune },
  { id: 'tower', name: 'Башня', hint: '8 этажей', Icon: Castle, C: Tower, live: 'tower' },
  { id: 'hilo', name: 'Больше/меньше', hint: 'серия угадываний', Icon: ArrowUpDown, C: HiLo, live: 'hilo' },
  { id: 'slots', name: 'Слоты', hint: 'до x400', Icon: Cherry, C: Slots },
  { id: 'roulette', name: 'Рулетка', hint: 'до x36', Icon: Disc3, C: Roulette },
  { id: 'crash', name: 'Краш', hint: 'до x50', Icon: Rocket, C: Crash, live: 'crash' },
  { id: 'mines', name: 'Мины', hint: 'риск на выбор', Icon: Bomb, C: Mines, live: 'mines' },
  { id: 'blackjack', name: 'Блэкджек', hint: '3:2', Icon: Spade, C: Blackjack, live: 'bj' },
  { id: 'dice', name: 'Кости', hint: 'x1.9', Icon: Dice5, C: Dice },
  { id: 'coin', name: 'Монетка', hint: 'x1.94', Icon: CoinIcon, C: Coin },
];
const BET_KEY = 'mz-casino-bet';

// #/casino/<игра> или #/casino/friends/<комната>[/<код стола>]
function readHash() {
  const p = window.location.hash.replace(/^#\/?/, '').split('/');
  if (p[1] === 'friends') return { mode: 'friends', room: p[2] || 'crash', code: p[2] === 'table' ? p[3] : undefined };
  return { mode: 'solo', tab: GAMES.some((g) => g.id === p[1]) ? p[1] : 'cow' };
}

// Подключение к залу живёт, только пока открыт режим «С друзьями»
function FriendsLive({ onBalance, toast, ...rest }) {
  const live = useLive({ onBalance, toast });
  return <Friends live={live} {...rest} />;
}

export default function Casino({ me }) {
  const toast = useToast();
  const [state, setState] = useState(null);
  const [error, setError] = useState('');
  const [start] = useState(readHash);
  const [mode, setMode] = useState(start.mode);
  const [tab, setTab] = useState(start.tab ?? 'cow');
  const [room, setRoom] = useState(start.room ?? 'crash');
  const [balance, setBalance] = useState(0);
  const [bet, setBetRaw] = useState(() => Number(localStorage.getItem(BET_KEY)) || 100);
  const [busy, setBusy] = useState(false);
  const [locked, setLocked] = useState(false); // идёт игра из нескольких ходов: вкладки не переключаются
  const [history, setHistory] = useState([]);
  const [banner, setBanner] = useState(null);
  const serverBal = useRef(0);
  const stageRef = useRef(null);
  const bannerTimer = useRef(0);
  const shown = useCountUp(balance);

  const setBet = (v) => {
    setBetRaw(v);
    localStorage.setItem(BET_KEY, String(v));
  };

  const load = useCallback(() => {
    setError('');
    api
      .get('/michi/state')
      .then((s) => {
        setState(s);
        serverBal.current = s.balance;
        setBalance(s.balance);
        const live = s.game && GAMES.find((g) => g.live === s.game.type);
        if (live) {
          setTab(live.id);
          setLocked(true);
        }
      })
      .catch((e) => setError(e.message));
  }, []);
  useEffect(() => {
    if (me.member) load();
  }, [me.member, load]);

  useEffect(() => {
    if (mode === 'solo') window.history.replaceState(null, '', `#/casino/${tab}`);
  }, [tab, mode]);

  const liveBalance = useCallback((b) => {
    serverBal.current = b;
    setBalance(b);
  }, []);

  // Запрос к серверу. Баланс сразу показывается без будущей выплаты: она «докручивается» в settle после анимации
  const play = useCallback(
    async (url, body, method = 'post') => {
      try {
        const data = method === 'get' ? await api.get(url) : await api.post(url, body);
        serverBal.current = data.balance;
        const pending = data.result?.payout ?? (data.game?.final ? data.game.final.payout : 0);
        setBalance(data.balance - pending);
        return data;
      } catch (e) {
        toast(e.message, 'error');
        if (e.status === 409) load();
        return null;
      }
    },
    [toast, load],
  );

  const settle = useCallback(
    ({ bet: b, payout, label, notes = [] }) => {
      setBalance(serverBal.current);
      const net = payout - b;
      const item = { id: crypto.randomUUID(), game: tab, net, mult: b ? payout / b : 0, label };
      setHistory((h) => [item, ...h].slice(0, 14));
      clearTimeout(bannerTimer.current);
      setBanner(item);
      bannerTimer.current = setTimeout(() => setBanner(null), 2600);
      if (payout > b) burst(stageRef.current, { strong: payout >= b * 5, count: payout >= b * 5 ? 60 : 26 });
      for (const n of notes) toast(n);
    },
    [tab, toast],
  );

  if (!me.member) {
    return (
      <main className="page">
        <ErrorState title="Ты не на сервере M1ch Zone" text="Казино открыто участникам сервера. Зайди на сервер в Discord и обнови страницу." />
      </main>
    );
  }
  if (error) {
    return (
      <main className="page">
        <LoadFailed text={error} onRetry={load} />
      </main>
    );
  }
  if (!state) {
    return (
      <main className="page">
        <div className="kz-loading">
          <div className="skeleton" />
          <div className="skeleton" />
        </div>
      </main>
    );
  }

  const game = GAMES.find((g) => g.id === tab);
  const ctx = {
    bet,
    balance: serverBal.current,
    minBet: state.minBet,
    rules: state.rules,
    busy,
    setBusy,
    setLocked,
    play,
    settle,
    resume: state.game && state.game.type === game.live ? state.game : null,
    betBox: <BetBox bet={bet} setBet={setBet} balance={balance} minBet={state.minBet} disabled={busy || locked} />,
  };

  return (
    <main className="page kz">
      <section className="kz-head">
        <a className="kz-back" href="#/" aria-label="В профиль">
          <ArrowLeft size={18} />
        </a>
        <div className="grow">
          <h1>Казино</h1>
          <p className="faint">Ставки в мичах. Баланс общий с командами бота в Discord.</p>
        </div>
        <div className="kz-wallet" data-dir={balance > serverBal.current ? 'down' : 'up'}>
          <Coins size={18} />
          <b className="mono">{num(shown)}</b>
          <span className="faint">{plural(Math.round(shown))}</span>
        </div>
      </section>

      <div className="kz-mode" role="tablist">
        <button type="button" role="tab" data-on={mode === 'solo'} disabled={busy || locked} onClick={() => setMode('solo')}>
          <User size={16} /> Одному
        </button>
        <button type="button" role="tab" data-on={mode === 'friends'} disabled={busy || locked} onClick={() => setMode('friends')}>
          <Users size={16} /> С друзьями
        </button>
        <i className="kz-mode-thumb" data-pos={mode} />
      </div>

      {mode === 'friends' ? (
        <FriendsLive
          onBalance={liveBalance}
          toast={toast}
          room={room}
          setRoom={setRoom}
          joinCode={start.code}
          bet={bet}
          minBet={state.minBet}
          balance={balance}
          betBox={<BetBox bet={bet} setBet={setBet} balance={balance} minBet={state.minBet} disabled={false} />}
        />
      ) : (
      <>
      {state.busyInDiscord && <p className="kz-warn">У тебя не доиграна игра в Discord. Закончи её там, потом ставь здесь.</p>}

      <nav className="kz-tabs" aria-label="Игры">
        {GAMES.map((g) => (
          <button
            key={g.id}
            type="button"
            className="kz-tab"
            data-on={g.id === tab}
            disabled={(busy || locked) && g.id !== tab}
            onClick={() => setTab(g.id)}
          >
            <g.Icon size={18} />
            <span>{g.name}</span>
            <small>{g.hint}</small>
          </button>
        ))}
      </nav>

      <div className="kz-body">
        <div className="kz-stage-wrap" ref={stageRef}>
          <game.C key={tab} {...ctx} />
          {banner && (
            <div key={banner.id} className="kz-banner" data-kind={banner.net > 0 ? 'win' : banner.net < 0 ? 'lose' : 'push'}>
              <b>{banner.net > 0 ? `+${num(banner.net)}` : banner.net < 0 ? `−${num(-banner.net)}` : 'Ставка вернулась'}</b>
              <span>{banner.label}</span>
            </div>
          )}
        </div>

        <aside className="kz-history">
          <div className="kz-history-head">
            <History size={16} />
            <span>Последние ставки</span>
          </div>
          {history.length === 0 ? (
            <p className="faint kz-history-empty">Здесь появятся ставки этой сессии.</p>
          ) : (
            <ul>
              {history.map((h) => {
                const G = GAMES.find((g) => g.id === h.game);
                return (
                  <li key={h.id} data-kind={h.net > 0 ? 'win' : h.net < 0 ? 'lose' : 'push'}>
                    <G.Icon size={15} />
                    <span className="grow ellipsis">{h.label}</span>
                    <span className="mono faint">{h.mult ? multText(h.mult) : 'x0'}</span>
                    <b className="mono">{h.net > 0 ? `+${num(h.net)}` : h.net < 0 ? `−${num(-h.net)}` : '0'}</b>
                  </li>
                );
              })}
            </ul>
          )}
        </aside>
      </div>
      </>
      )}
    </main>
  );
}
