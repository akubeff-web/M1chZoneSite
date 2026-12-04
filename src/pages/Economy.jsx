import { Coins, Info, Terminal, Trophy, Users, Wallet } from 'lucide-react';
import { api } from '../api.js';
import { Avatar, Empty, LoadFailed, Tile, useLoad } from '../components/ui.jsx';

const num = (n) => n.toLocaleString('ru-RU');
// Игровые команды бота названы по-русски, служебные латиницей
const isGameCommand = (c) => /[а-яё]/i.test(c.name);

export default function Economy({ gid }) {
  const eco = useLoad(() => api.get(`/guilds/${gid}/economy`), [gid]);
  const bot = useLoad(() => api.get('/bot'), []);

  if (eco.error) return <LoadFailed text={eco.error} onRetry={eco.retry} />;
  if (!eco.data) return <div className="skel-grid">{[0, 1, 2, 3, 4].map((i) => <div className="skeleton" key={i} />)}</div>;

  const { me, top, holders, total, currency } = eco.data;
  const commands = (bot.data?.commands ?? []).filter(isGameCommand);
  const max = top[0]?.bal || 1;

  return (
    <div className="bento">
      <Tile span="s4" className="invert" icon={Wallet} title="Твой баланс">
        <span className="stat" style={{ fontSize: 40 }}>{num(me.balance)}</span>
        <span className="faint">{currency}</span>
      </Tile>
      <Tile span="s4" icon={Users} title="С мичами">
        <span className="stat">{num(holders)}</span>
        <span className="faint">участников с балансом больше нуля</span>
      </Tile>
      <Tile span="s4" icon={Coins} title="Всего на руках">
        <span className="stat">{num(total)}</span>
        <span className="faint">{currency} у всех участников</span>
      </Tile>

      <Tile span="s7" icon={Trophy} title="Топ сервера" aside={top.length > 0 && <span className="faint">{top.length} в списке</span>}>
        {top.length === 0 ? (
          <Empty icon={Trophy} title="Пока у всех ноль">
            Мичи появятся, когда участники начнут забирать ежедневную награду и играть в мини-игры.
          </Empty>
        ) : (
          <div className="list">
            {top.map((u, i) => (
              <div className="list-item" key={u.id}>
                <span className={`count ${i < 3 ? 'hot' : ''}`} style={i < 3 ? { color: 'var(--text-1)', background: 'var(--bg-3)' } : undefined}>
                  {i + 1}
                </span>
                <Avatar name={u.name ?? '?'} size={30} />
                <div className="grow">
                  <div className="ellipsis">{u.name ?? 'Вышел с сервера'}</div>
                  <div className="progress" style={{ height: 4, marginTop: 6 }}>
                    <i style={{ width: `${Math.max(2, (u.bal / max) * 100)}%` }} />
                  </div>
                </div>
                <b className="mono">{num(u.bal)}</b>
              </div>
            ))}
          </div>
        )}
      </Tile>

      <Tile span="s5" icon={Terminal} title="Команды в Discord">
        <div className="hint">
          <Info className="icon" size={16} />
          <span>Здесь только просмотр. Баланс меняется играми и командами в Discord.</span>
        </div>
        {bot.error ? (
          <p className="faint">Список команд не загрузился.</p>
        ) : !bot.data ? (
          <div className="skeleton" style={{ minHeight: 160 }} />
        ) : commands.length === 0 ? (
          <p className="faint">Бот пока не отдаёт игровых команд.</p>
        ) : (
          <div className="list">
            {commands.map((c) => (
              <div className="list-item" key={c.name}>
                <span className="mono" style={{ flex: 'none' }}>/{c.name}</span>
                <span className="faint ellipsis grow">{c.description}</span>
              </div>
            ))}
          </div>
        )}
      </Tile>
    </div>
  );
}
