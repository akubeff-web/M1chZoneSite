import { useEffect, useRef, useState } from 'react';
import {
  Archive,
  ArrowLeft,
  ChevronDown,
  Coins,
  Handshake,
  KeyRound,
  LayoutGrid,
  Lock,
  Radio,
  ShieldCheck,
  Sparkles,
  Swords,
  Terminal,
  Ticket,
  UserPlus,
} from 'lucide-react';
import { api } from '../api.js';
import { ErrorState, GuildIcon, SectionHead, useLoad } from '../components/ui.jsx';
import Overview from './Overview.jsx';
import Twitch from './Twitch.jsx';
import Moderation, { WelcomeSection } from './Moderation.jsx';
import Backups, { TicketsSection } from './Backups.jsx';
import Commands from './Commands.jsx';
import Setup from './Setup.jsx';
import Secret from './Secret.jsx';
import Players from './Players.jsx';
import Access from './Access.jsx';
import Partners from './Partners.jsx';
import Economy from './Economy.jsx';

const SECTIONS = [
  { group: 'Сервер' },
  { id: 'overview', label: 'Обзор', icon: LayoutGrid, view: Overview, title: 'Обзор', desc: 'Что включено на сервере и что осталось настроить.' },
  { id: 'setup', label: 'Авто-настройка', icon: Sparkles, view: Setup, title: 'Авто-настройка', desc: 'Роли, категории и каналы по шаблону. Сначала посмотри превью, потом запускай.' },
  { id: 'welcome', label: 'Приветствие', icon: UserPlus, view: WelcomeSection, title: 'Приветствие и авто-роль', desc: 'Сообщение новичкам и роль, которую бот выдаёт при входе.' },
  { group: 'Модерация' },
  { id: 'moderation', label: 'Автомод и логи', icon: ShieldCheck, view: Moderation, title: 'Автомодерация и логи', desc: 'Правила автомода включаются по одному. Логи пишутся в выбранный канал.' },
  { id: 'players', label: 'Варны и кланы', icon: Swords, view: Players, title: 'Варны и кланы', desc: 'Предупреждения с наказаниями по нарастающей и кланы игроков.', badge: (d) => d.warns.length || null },
  { id: 'backups', label: 'Бэкапы и чистка', icon: Archive, view: Backups, title: 'Бэкапы и чистка', desc: 'Скрытые копии каналов. Перед чисткой бэкап создаётся сам.' },
  { id: 'access', label: 'Доступ к боту', icon: KeyRound, view: Access, owner: true, title: 'Доступ к боту', desc: 'Кто ещё может управлять ботом через сайт и с какими правами.' },
  { group: 'Сообщество' },
  { id: 'twitch', label: 'Twitch', icon: Radio, view: Twitch, title: 'Twitch', desc: 'Анонсы трансляций в канал сервера.', badge: (d) => d.twitch.streamers.filter((s) => s.live).length || null },
  { id: 'tickets', label: 'Тикеты', icon: Ticket, view: TicketsSection, title: 'Тикеты', desc: 'Личные каналы для обращений к поддержке сервера.' },
  { id: 'secret', label: 'Секретные войсы', icon: Lock, view: Secret, title: 'Секретные войсы', desc: 'Голосовые каналы, которые видят только выбранные люди.' },
  { id: 'partners', label: 'Партнёры', icon: Handshake, view: Partners, title: 'Партнёры', desc: 'Заявки на партнёрство и публичные страницы партнёров.', badge: (d) => d.partners.filter((p) => p.status === 'submitted').length || null },
  { id: 'economy', label: 'Экономика', icon: Coins, view: Economy, title: 'Экономика', desc: 'Мичи: валюта мини-игр в Discord. Тут видно, у кого сколько.' },
  { group: 'Справка' },
  { id: 'commands', label: 'Команды', icon: Terminal, view: Commands, title: 'Команды бота', desc: 'Что осталось в Discord: игры и экономика. Всё остальное настраивается только здесь.' },
];

function NavLinks({ gid, sections, current, data, onPick }) {
  return (
    <nav className="nav" aria-label="Разделы">
      {sections.map((s, i) => {
        if (s.group) return <div className="navgroup" key={`g${i}`}>{s.group}</div>;
        const Icon = s.icon;
        const badge = s.badge?.(data);
        return (
          <a key={s.id} href={`#/admin/${s.id}`} aria-current={s.id === current.id ? 'page' : undefined} onClick={onPick}>
            <Icon className="icon" size={17} />
            <span className="ellipsis">{s.label}</span>
            {s.soon && <span className="tag">скоро</span>}
            {badge && <span className="tag">{badge}</span>}
          </a>
        );
      })}
    </nav>
  );
}

function MobileNav({ current, ...rest }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  useEffect(() => setOpen(false), [current.id]);
  useEffect(() => {
    if (!open) return undefined;
    const onDown = (e) => !ref.current?.contains(e.target) && setOpen(false);
    const onKey = (e) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);
  const Icon = current.icon;
  return (
    <div className="mnav" ref={ref}>
      <button type="button" className="mnav-btn" aria-expanded={open} onClick={() => setOpen(!open)}>
        <Icon className="icon" size={18} />
        {current.label}
        <ChevronDown className="icon chev" size={18} />
      </button>
      {open && (
        <div className="mnav-sheet">
          <NavLinks current={current} {...rest} onPick={() => setOpen(false)} />
        </div>
      )}
    </div>
  );
}

export default function Guild({ gid, section }) {
  const { data: loaded, error, retry } = useLoad(() => api.get(`/guilds/${gid}`), [gid]);
  const [data, setData] = useState(null);
  useEffect(() => setData(loaded), [loaded]);

  if (error) {
    return (
      <main className="page">
        <ErrorState title={error} text="Возможно, у тебя больше нет доступа к управлению сервером." onRetry={retry}>
          <a className="btn" href="#/">
            <ArrowLeft className="icon" size={16} />В профиль
          </a>
        </ErrorState>
      </main>
    );
  }
  if (!data) {
    return (
      <main className="page">
        <div className="guild-layout">
          <div className="skeleton" style={{ minHeight: 420 }} />
          <div className="skel-grid">
            {Array.from({ length: 5 }, (_, i) => (
              <div className="skeleton" key={i} />
            ))}
          </div>
        </div>
      </main>
    );
  }

  const sections = SECTIONS.filter((s) => !s.owner || data.isOwner);
  const pages = sections.filter((s) => !s.group);
  const current = pages.find((s) => s.id === section) ?? pages[0];
  const View = current.view;
  const navProps = { gid, sections, current, data };

  return (
    <main className="page">
      <div className="guild-layout">
        <aside className="side">
          <a className="side-back" href="#/">
            <ArrowLeft className="icon" size={14} />
            Мой профиль
          </a>
          <div className="side-guild">
            <GuildIcon guild={data.guild} size={40} />
            <div style={{ minWidth: 0 }}>
              <b className="ellipsis">{data.guild.name}</b>
              <span className="faint">{data.guild.memberCount.toLocaleString('ru-RU')} участн.</span>
            </div>
          </div>
          <NavLinks {...navProps} />
          <div className="nav-foot">
            <span>ID сервера</span>
            <span className="mono ellipsis">{data.guild.id}</span>
          </div>
        </aside>
        <MobileNav {...navProps} />
        <div className="guild-main" key={current.id}>
          <SectionHead title={current.title}>{current.desc}</SectionHead>
          <View gid={gid} data={data} setData={setData} />
        </div>
      </div>
    </main>
  );
}
