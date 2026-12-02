import { ArrowUpRight, Plus, Users } from 'lucide-react';
import { GuildIcon } from '../components/ui.jsx';

export default function Servers({ me }) {
  const [first, ...rest] = me.guilds;

  return (
    <main className="page">
      <div className="page-head">
        <h1>Серверы</h1>
        <p className="muted">Выбери сервер, которым хочешь управлять.</p>
      </div>

      <div className="bento">
        {first && (
          <a className="tile big link s8" href={`#/g/${first.id}`}>
            <GuildIcon guild={first} size={64} />
            <div className="stack tight">
              <h2>{first.name}</h2>
              <span className="badge">
                <Users className="icon" size={14} />
                {first.memberCount.toLocaleString('ru-RU')} участников
              </span>
            </div>
            <ArrowUpRight className="icon" size={20} style={{ position: 'absolute', top: 20, right: 20 }} />
          </a>
        )}

        <a className={`tile link ${first ? 's4' : 's12'}`} href={me.inviteUrl} target="_blank" rel="noreferrer">
          <Plus className="icon" size={20} />
          <div className="stack tight">
            <h3>Добавить бота</h3>
            <p className="faint">Откроется окно приглашения Discord. Роль бота потом подними выше выдаваемых им ролей.</p>
          </div>
        </a>

        {rest.map((g) => (
          <a key={g.id} className="tile link s4" href={`#/g/${g.id}`}>
            <GuildIcon guild={g} size={40} />
            <div className="stack tight">
              <h3 className="ellipsis">{g.name}</h3>
              <span className="faint">{g.memberCount.toLocaleString('ru-RU')} участников</span>
            </div>
          </a>
        ))}
      </div>

      {!first && (
        <p className="muted" style={{ marginTop: 24 }}>
          Серверов пока нет: бот должен быть на сервере, а у тебя должно быть право Manage Server.
        </p>
      )}
    </main>
  );
}
