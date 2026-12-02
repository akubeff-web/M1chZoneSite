import { useEffect, useState } from 'react';
import { ArrowLeft, Archive, Handshake, KeyRound, LayoutGrid, Lock, Radio, ShieldCheck, Sparkles, Swords, Terminal } from 'lucide-react';
import { api } from '../api.js';
import { GuildIcon } from '../components/ui.jsx';
import Overview from './Overview.jsx';
import Twitch from './Twitch.jsx';
import Moderation from './Moderation.jsx';
import Backups from './Backups.jsx';
import Commands from './Commands.jsx';
import Setup from './Setup.jsx';
import Secret from './Secret.jsx';
import Players from './Players.jsx';
import Access from './Access.jsx';
import Partners from './Partners.jsx';

const SECTIONS = [
  { id: 'overview', label: 'Обзор', icon: LayoutGrid, view: Overview },
  { id: 'twitch', label: 'Twitch', icon: Radio, view: Twitch },
  { id: 'moderation', label: 'Модерация', icon: ShieldCheck, view: Moderation },
  { id: 'backups', label: 'Бэкапы и тикеты', icon: Archive, view: Backups },
  { id: 'setup', label: 'Авто-настройка', icon: Sparkles, view: Setup },
  { id: 'secret', label: 'Секретные войсы', icon: Lock, view: Secret },
  { id: 'players', label: 'Варны и кланы', icon: Swords, view: Players },
  { id: 'partners', label: 'Партнёры', icon: Handshake, view: Partners },
  { id: 'commands', label: 'Команды', icon: Terminal, view: Commands },
  { id: 'access', label: 'Доступ к боту', icon: KeyRound, view: Access, owner: true },
];

export default function Guild({ gid, section }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    let alive = true;
    api
      .get(`/guilds/${gid}`)
      .then((d) => alive && setData(d))
      .catch((e) => alive && setError(e.message));
    return () => {
      alive = false;
    };
  }, [gid]);

  if (error) {
    return (
      <main className="page">
        <div className="page-head">
          <h2>{error}</h2>
          <a className="btn" href="#/" style={{ width: 'fit-content' }}>
            <ArrowLeft className="icon" size={16} />К серверам
          </a>
        </div>
      </main>
    );
  }
  if (!data) {
    return (
      <main className="page">
        <div className="skeleton" />
      </main>
    );
  }

  const sections = SECTIONS.filter((s) => !s.owner || data.isOwner);
  const current = sections.find((s) => s.id === section) ?? sections[0];
  const View = current.view;

  return (
    <main className="page">
      <div className="page-head">
        <a className="btn ghost sm" href="#/" style={{ width: 'fit-content', marginLeft: -12 }}>
          <ArrowLeft className="icon" size={16} />Серверы
        </a>
        <div className="row">
          <GuildIcon guild={data.guild} size={44} />
          <h1>{data.guild.name}</h1>
        </div>
      </div>

      <div className="guild-layout">
        <nav className="nav" aria-label="Разделы">
          {sections.map(({ id, label, icon: Icon }) => (
            <a key={id} href={`#/g/${gid}/${id}`} aria-current={id === current.id ? 'page' : undefined}>
              <Icon className="icon" size={18} />
              {label}
            </a>
          ))}
          <div className="nav-foot">
            <span>ID сервера</span>
            <span className="mono ellipsis">{data.guild.id}</span>
          </div>
        </nav>
        <View gid={gid} data={data} setData={setData} />
      </div>
    </main>
  );
}
