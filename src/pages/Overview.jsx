import {
  Activity,
  Archive,
  ArrowRight,
  ChevronRight,
  Lightbulb,
  FileText,
  Hash,
  Radio,
  ShieldCheck,
  Terminal,
  Ticket,
  Trash2,
  UserPlus,
  Users,
} from 'lucide-react';
import { api } from '../api.js';
import { Button, GuildIcon, Tile, useLoad } from '../components/ui.jsx';
import { channelName } from './options.js';

const RULES = [
  ['invites', 'Инвайты'],
  ['links', 'Ссылки'],
  ['badwords', 'Слова'],
  ['spam', 'Спам'],
];

const fmtDate = (iso) => new Date(iso).toLocaleDateString('ru-RU', { dateStyle: 'long' });
const fmtDateTime = (iso) => new Date(iso).toLocaleString('ru-RU', { dateStyle: 'short', timeStyle: 'short' });

function fmtUptime(sec) {
  const d = Math.floor(sec / 86400);
  const h = Math.floor((sec % 86400) / 3600);
  const m = Math.floor((sec % 3600) / 60);
  if (d) return `${d} д ${h} ч`;
  if (h) return `${h} ч ${m} мин`;
  return `${m} мин`;
}


function Kpi({ icon, title, value, sub, to, dot }) {
  return (
    <Tile span="s3" icon={icon} title={title}>
      <div className="row" style={{ alignItems: 'baseline', gap: 8 }}>
        <span className="stat">{value}</span>
        {dot && <span className={`dot ${dot}`} />}
      </div>
      <p className="faint">{sub}</p>
      <a className="kpi-link" href={to}>
        Настроить <ArrowRight className="icon" size={14} />
      </a>
    </Tile>
  );
}

export default function Overview({ gid, data }) {
  const { data: bot, error: botError, retry: botRetry } = useLoad(() => api.get('/bot'), []);
  const { twitch, automod, backups, logChannel, welcome, tickets, stats } = data;
  const live = twitch.streamers.filter((s) => s.live).length;
  const activeRules = RULES.filter(([k]) => automod[k]).length;
  const logName = logChannel && channelName(data, logChannel);

  const modules = [
    { id: 'twitch', icon: Radio, name: 'Twitch', on: Boolean(twitch.channelId && twitch.streamers.length), hint: twitch.enabled ? `${twitch.streamers.length} стримеров` : 'API не подключён', to: 'twitch' },
    { id: 'automod', icon: ShieldCheck, name: 'Автомодерация', on: activeRules > 0, hint: `${activeRules} из ${RULES.length} правил`, to: 'moderation' },
    { id: 'logs', icon: FileText, name: 'Логи', on: Boolean(logChannel), hint: logName ? `# ${logName}` : 'выключены', to: 'moderation' },
    { id: 'welcome', icon: UserPlus, name: 'Приветствие', on: Boolean(welcome.channelId), hint: welcome.channelId ? `# ${channelName(data, welcome.channelId) ?? 'канал удалён'}` : 'не настроено', to: 'welcome' },
    { id: 'role', icon: Users, name: 'Авто-роль', on: Boolean(welcome.roleId), hint: welcome.roleId ? (data.roles.find((r) => r.id === welcome.roleId)?.name ?? 'роль удалена') : 'не выдаётся', to: 'welcome' },
    { id: 'tickets', icon: Ticket, name: 'Тикеты', on: Boolean(tickets.categoryId || tickets.supportRoleId), hint: tickets.categoryId ? 'категория выбрана' : 'не настроены', to: 'tickets' },
    { id: 'backups', icon: Archive, name: 'Бэкапы', on: backups.length > 0, hint: `${backups.length} сохранено`, to: 'backups' },
  ];
  const done = modules.filter((m) => m.on).length;
  const next = modules.find((m) => !m.on);

  return (
    <div className="bento">
      <Tile span="s7" className="big invert">
        <div className="row" style={{ gap: 16 }}>
          <GuildIcon guild={data.guild} size={64} />
          <div className="stack tight" style={{ minWidth: 0 }}>
            <h2 className="ellipsis">{data.guild.name}</h2>
            <span className="faint">создан {fmtDate(stats.createdAt)}</span>
          </div>
        </div>
        <div className="row" style={{ alignItems: 'baseline', gap: 10 }}>
          <span className="stat" style={{ fontSize: 56 }}>
            {data.guild.memberCount.toLocaleString('ru-RU')}
          </span>
          <span className="muted">участников</span>
        </div>
        <div className="mini-stats">
          <div className="mini"><b>{stats.text}</b><span>текстовых каналов</span></div>
          <div className="mini"><b>{stats.categories}</b><span>категорий</span></div>
          <div className="mini"><b>{stats.roles}</b><span>ролей</span></div>
          <div className="mini"><b>{stats.boosts}</b><span>бустов</span></div>
        </div>
      </Tile>

      <Tile span="s5" icon={Activity} title="Бот">
        {botError ? (
          <div className="stack tight">
            <p className="faint">Статус бота не загрузился: {botError}</p>
            <div><Button size="sm" onClick={botRetry}>Повторить</Button></div>
          </div>
        ) : bot ? (
          <>
            <div className="row">
              <img className="gicon" style={{ width: 44, height: 44, borderRadius: 14 }} src={bot.avatar} alt="" />
              <div style={{ minWidth: 0 }}>
                <div className="ellipsis">{bot.tag}</div>
                <span className="badge"><span className="dot ok" />онлайн</span>
              </div>
            </div>
            <div className="mini-stats" style={{ marginTop: 0 }}>
              <div className="mini" style={{ background: 'var(--field)' }}><b>{bot.ping} мс</b><span>пинг</span></div>
              <div className="mini" style={{ background: 'var(--field)' }}><b>{fmtUptime(bot.uptimeSec)}</b><span>аптайм</span></div>
              <div className="mini" style={{ background: 'var(--field)' }}><b>{bot.guilds}</b><span>серверов</span></div>
            </div>
          </>
        ) : (
          <div className="skeleton" style={{ minHeight: 140 }} />
        )}
      </Tile>

      <Kpi icon={Radio} title="Twitch" value={twitch.streamers.length} sub={live ? `в эфире: ${live}` : twitch.enabled ? 'никого в эфире' : 'API не подключён'} to={`#/admin/twitch`} dot={live ? 'ok' : undefined} />
      <Kpi icon={ShieldCheck} title="Автомод" value={`${activeRules}/${RULES.length}`} sub={`слов в списке: ${automod.words.length}`} to={`#/admin/moderation`} dot={activeRules ? 'ok' : 'warn'} />
      <Kpi icon={FileText} title="Логи" value={logChannel ? 'Вкл.' : 'Выкл.'} sub={logName ? `# ${logName}` : 'канал не выбран'} to={`#/admin/moderation`} dot={logChannel ? 'ok' : 'warn'} />
      <Kpi icon={Archive} title="Бэкапы" value={backups.length} sub={backups[0] ? `последний ${fmtDateTime(backups[0].createdAt)}` : 'пока нет'} to={`#/admin/backups`} />

      <Tile span="s7" icon={Hash} title="Модули">
        <div className="row between">
          <span className="muted">Настроено {done} из {modules.length}</span>
          <span className="faint mono">{Math.round((done / modules.length) * 100)}%</span>
        </div>
        <div className="progress" role="progressbar" aria-valuenow={done} aria-valuemax={modules.length}>
          <i style={{ width: `${(done / modules.length) * 100}%` }} />
        </div>
        {next && (
          <a className="hint" href={`#/admin/${next.to}`}>
            <Lightbulb className="icon" size={16} />
            <span className="grow">Следующий шаг: {next.name.toLowerCase()}. {next.hint}.</span>
            <ArrowRight className="icon" size={16} />
          </a>
        )}
        <div className="list">
          {modules.map(({ id, icon: Icon, name, on, hint, to }) => (
            <a className="module" key={id} href={`#/admin/${to}`}>
              <span className="module-ico"><Icon className="icon" size={18} /></span>
              <div className="grow">
                <div>{name}</div>
                <span className="faint ellipsis" style={{ display: 'block' }}>{hint}</span>
              </div>
              <span className={`pill ${on ? 'on' : ''}`}>
                <span className={`dot ${on ? 'ok' : ''}`} />
                {on ? 'включено' : 'выключено'}
              </span>
              <ChevronRight className="icon arrow" size={16} />
            </a>
          ))}
        </div>
      </Tile>

      <div className="stack col s5">
        <Tile icon={ShieldCheck} title="Правила автомода">
          <div className="row wrap" style={{ gap: 8 }}>
            {RULES.map(([k, label]) => (
              <span key={k} className={`pill ${automod[k] ? 'on' : ''}`}>
                <span className={`dot ${automod[k] ? 'ok' : ''}`} />
                {label}
              </span>
            ))}
          </div>
        </Tile>
        <Tile icon={Terminal} title="Быстрые действия">
          <div className="quick">
            <a href={`#/admin/backups`}><Trash2 className="icon" size={18} />Чистка канала</a>
            <a href={`#/admin/backups`}><Archive className="icon" size={18} />Бэкап</a>
            <a href={`#/admin/tickets`}><Ticket className="icon" size={18} />Тикеты</a>
            <a href={`#/admin/commands`}><Terminal className="icon" size={18} />Команды</a>
          </div>
        </Tile>
      </div>

      <Tile span="s12" icon={Archive} title="Последние бэкапы">
        {backups.length === 0 ? (
          <p className="faint">Пока пусто. Бэкап создаётся сам перед каждой чисткой и при закрытии тикета.</p>
        ) : (
          <div className="timeline">
            {backups.slice(0, 5).map((b) => (
              <div className="t-item" key={b.id}>
                <span className="dot" />
                <div>
                  <div># {b.channelName} · {b.count} сообщ.</div>
                  <span className="faint">{b.reason} · {b.by} · {fmtDateTime(b.createdAt)}</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </Tile>
    </div>
  );
}
