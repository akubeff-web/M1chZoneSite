import { useEffect } from 'react';
import { Disc3, Rocket, Spade, Swords, Users, WifiOff } from 'lucide-react';
import { Avatar } from '../../../components/ui.jsx';
import SharedCrash from './SharedCrash.jsx';
import SharedRoulette from './SharedRoulette.jsx';
import Duels from './Duels.jsx';
import Table from './Table.jsx';

const ROOMS = [
  { id: 'crash', name: 'Общий краш', hint: 'один раунд на всех', Icon: Rocket, C: SharedCrash },
  { id: 'roulette', name: 'Общая рулетка', hint: 'раунд 15 секунд', Icon: Disc3, C: SharedRoulette },
  { id: 'duels', name: 'Дуэли', hint: '1 на 1', Icon: Swords, C: Duels },
  { id: 'table', name: 'Стол', hint: 'блэкджек до 5', Icon: Spade, C: Table },
];

export default function Friends({ live, room, setRoom, joinCode, bet, minBet, balance, betBox }) {
  const R = ROOMS.find((r) => r.id === room) ?? ROOMS[0];

  // Комната с вызовом для меня подсвечивается
  const invited = (live.duels?.open ?? []).some((d) => d.to?.id === live.me?.id);

  useEffect(() => {
    if (room !== 'table') window.history.replaceState(null, '', `#/casino/friends/${R.id}`);
  }, [room, R.id]);

  return (
    <>
      <nav className="kz-tabs kz-rooms" aria-label="Комнаты">
        {ROOMS.map((r) => (
          <button key={r.id} type="button" className="kz-tab" data-on={r.id === R.id} onClick={() => setRoom(r.id)} data-ping={r.id === 'duels' && invited}>
            <r.Icon size={18} />
            <span>{r.name}</span>
            <small>{r.hint}</small>
          </button>
        ))}
      </nav>

      <div className="kz-body">
        <div className="kz-stage-wrap">
          {live.status !== 'open' || !live.me ? (
            <div className="kz-game kz-connecting">
              <div className="kz-stage">
                {live.status === 'reconnecting' ? <WifiOff size={32} /> : <span className="kz-spinner" />}
                <p>{live.status === 'reconnecting' ? 'Связь потерялась, переподключаемся...' : 'Подключаемся к залу...'}</p>
              </div>
            </div>
          ) : (
            <R.C key={R.id} live={live} me={live.me} bet={bet} minBet={minBet} balance={balance} betBox={betBox} joinCode={joinCode} />
          )}
        </div>

        <aside className="kz-history">
          <div className="kz-history-head">
            <Users size={16} />
            <span>Сейчас на сайте</span>
            <b className="mono kz-online-count">{live.online?.length ?? 0}</b>
          </div>
          <ul className="kz-online">
            {(live.online ?? []).map((u) => (
              <li key={u.id} data-me={u.id === live.me?.id}>
                <Avatar src={u.avatar} name={u.name} size={26} />
                <span className="grow ellipsis">{u.name}</span>
                {u.id === live.me?.id ? <span className="faint">ты</span> : <i className="kz-dot" />}
              </li>
            ))}
          </ul>
          <p className="kz-note">Позови друзей на сайт: здесь видно, кто в зале, и их можно вызвать на дуэль.</p>
        </aside>
      </div>
    </>
  );
}
