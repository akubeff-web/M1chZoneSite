import { ArrowLeft, CalendarDays, Coins, Dices, Gamepad2, Hourglass, Settings, ShieldAlert, Sparkles, Trophy, Users } from 'lucide-react';
import { api } from '../api.js';
import { Avatar, Empty, ErrorState, LoadFailed, Tile, useLoad } from '../components/ui.jsx';

const num = (n) => n.toLocaleString('ru-RU');
const date = (iso) => new Date(iso).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' });
const WARN_LIMIT = 3;

// Игра на карте пока закрыта: true вернёт кнопку в профиле и страницу #/game
export const GAME_OPEN = false;

export function GameSoon() {
  return (
    <main className="page">
      <div className="oshibka">
        <span className="pusto-ico">
          <Hourglass className="icon" size={22} />
        </span>
        <h2>Скоро...</h2>
        <p>Игра на карте сервера ещё готовится. Откроем, когда всё будет доделано.</p>
        <div className="row wrap">
          <a className="btn" href="#/">
            <ArrowLeft className="icon" size={16} />
            В профиль
          </a>
        </div>
      </div>
    </main>
  );
}

export default function Profile({ me }) {
  const { data, error, retry } = useLoad(() => (me.member ? api.get('/profile') : Promise.resolve(null)), [me.member]);

  if (!me.member) {
    return (
      <main className="page">
        <ErrorState
          title="Ты не на сервере M1ch Zone"
          text="Профиль есть только у участников сервера. Зайди на сервер в Discord и обнови страницу."
          onRetry={() => window.location.reload()}
        />
      </main>
    );
  }
  if (error) {
    return (
      <main className="page">
        <LoadFailed text={error} onRetry={retry} />
      </main>
    );
  }
  if (!data) {
    return (
      <main className="page">
        <div className="skel-grid" style={{ marginTop: 48 }}>
          {[0, 1, 2, 3, 4].map((i) => <div className="skeleton" key={i} />)}
        </div>
      </main>
    );
  }

  const { economy: e, warns, clan } = data;
  const span = Math.max(1, e.levelTo - e.levelFrom);
  const pct = Math.min(100, ((e.xp - e.levelFrom) / span) * 100);

  return (
    <main className="page">
      <section className="profile-head">
        <Avatar src={me.user.avatar} name={me.user.name} size={64} />
        <div className="grow">
          <h1 className="ellipsis">{me.user.name}</h1>
          <p className="faint">
            {data.guild.name}
            {data.joinedAt && ` · на сервере с ${date(data.joinedAt)}`}
          </p>
        </div>
        {me.admin && (
          <a className="btn" href="#/admin/overview">
            <Settings className="icon" size={16} />
            Управление сервером
          </a>
        )}
      </section>

      <div className="bento">
        <Tile span="s4" className="invert" icon={Coins} title="Баланс">
          <span className="stat" style={{ fontSize: 40 }}>{num(e.balance)}</span>
          <span className="faint">{e.currency}</span>
        </Tile>
        <Tile span="s4" icon={Sparkles} title="Уровень" aside={<span className="faint">{num(e.xp)} опыта</span>}>
          <span className="stat">{e.level}</span>
          <div className="progress" style={{ height: 6 }}>
            <i style={{ width: `${pct}%` }} />
          </div>
          <span className="faint">до {e.level + 1} уровня {num(e.levelTo - e.xp)} опыта</span>
        </Tile>
        <Tile span="s4" icon={Trophy} title="Место в топе">
          <span className="stat">{e.rank ? `#${e.rank}` : '—'}</span>
          <span className="faint">
            {e.rank ? 'по балансу на сервере' : 'появится, когда заработаешь первые мичи'}
          </span>
        </Tile>

        <Tile
          span="s6"
          icon={ShieldAlert}
          title="Варны"
          aside={<span className="faint">{warns.length} из {WARN_LIMIT}</span>}
        >
          {warns.length === 0 ? (
            <Empty icon={ShieldAlert} title="Варнов нет">
              Предупреждения от модераторов появятся здесь.
            </Empty>
          ) : (
            <div className="list">
              {warns.map((w) => (
                <div className="list-item" key={w.id}>
                  <div className="grow">
                    <div>{w.reason || 'Без причины'}</div>
                    <div className="faint">{date(w.at)}</div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Tile>

        <Tile span="s6" icon={Users} title="Клан">
          {clan ? (
            <div className="list">
              <div className="list-item">
                <b className="grow ellipsis">{clan.name}</b>
                <span className="faint">{clan.members} участн.</span>
              </div>
              <div className="list-item">
                <span className="faint grow">Лидер</span>
                <span>{clan.leaderTag}</span>
              </div>
              {clan.createdAt && (
                <div className="list-item">
                  <span className="faint grow">Создан</span>
                  <span>{date(clan.createdAt)}</span>
                </div>
              )}
            </div>
          ) : (
            <Empty icon={Users} title="Ты не в клане">
              Вступить можно по приглашению лидера клана.
            </Empty>
          )}
        </Tile>

        <Tile span="s4" icon={Dices} title="Казино">
          <span className="faint">Слоты, рулетка, краш, мины, блэкджек, кости и монетка на мичи.</span>
          <a className="btn primary" href="#/casino">
            <Dices className="icon" size={16} />
            Играть
          </a>
        </Tile>

        <Tile span="s4" icon={CalendarDays} title="Активность">
          <div className="list">
            <div className="list-item">
              <span className="faint grow">Серия ежедневной награды</span>
              <b className="mono">{e.streak}</b>
            </div>
            <div className="list-item">
              <span className="faint grow">Достижения</span>
              <b className="mono">
                {e.achievements} / {e.achievementsTotal}
              </b>
            </div>
          </div>
        </Tile>

        <Tile span="s4" icon={Gamepad2} title="Игра">
          {!GAME_OPEN ? (
            <>
              <span className="faint">Ферма, почта и казино на карте сервера.</span>
              <button type="button" className="btn" disabled>
                <Hourglass className="icon" size={16} />
                Скоро...
              </button>
            </>
          ) : data.canPlay ? (
            <>
              <span className="faint">Ферма, почта и казино на карте сервера.</span>
              <a className="btn primary" href="#/game">
                <Gamepad2 className="icon" size={16} />
                Открыть игру
              </a>
            </>
          ) : (
            <span className="faint">Игра откроется, когда у тебя будет доступ к игровому каналу.</span>
          )}
        </Tile>
      </div>
    </main>
  );
}
