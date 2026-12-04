import { Hash, LogIn, Ticket, TriangleAlert, Volume2 } from 'lucide-react';
import { API_BASE } from '../api.js';

const ERRORS = {
  state: 'Сессия входа устарела. Попробуй ещё раз.',
  token: 'Discord не принял вход. Проверь Client Secret и Redirect URI.',
  user: 'Не удалось получить профиль Discord.',
};

const loginHref = `${API_BASE}/api/auth/login`;

const OKNO = [
  { cat: '├▸ ИНФО' },
  { ch: '╭▸（правила）' },
  { ch: '├▸（анонсы）', on: true },
  { ch: '╰▸（создать-тикет）' },
  { cat: '├▸ ЧАТ' },
  { ch: '╭▸（общий-чат）' },
  { ch: '├▸（клипы）' },
  { ch: '╰▸（мемы）' },
  { cat: 'ЭФИР' },
  { ch: 'Эфир #1', voice: true },
  { ch: 'Играем #1', voice: true },
  { ch: 'Создать канал', voice: true },
];

function Okno() {
  return (
    <div className="okno" aria-hidden="true">
      <div className="okno-bar">
        <i />
        <i />
        <i />
        <span>#（анонсы）</span>
      </div>
      <div className="okno-body">
        <div className="ds-side">
          <div className="ds-srv">M1ch Zone</div>
          {OKNO.map((l, i) =>
            l.cat ? (
              <div className="ds-cat" key={i}>{l.cat}</div>
            ) : (
              <div className="ds-ch" key={i} data-on={l.on} style={{ animationDelay: `${i * 40}ms` }}>
                {l.voice ? <Volume2 className="icon" size={14} /> : <Hash className="icon" size={14} />}
                <span className="ellipsis">{l.ch}</span>
              </div>
            ),
          )}
        </div>
        <div className="okno-chat">
          <div className="msg" style={{ animationDelay: '200ms' }}>
            <span className="msg-ava">
              <img src="/logo.webp" alt="" />
            </span>
            <div>
              <div className="msg-name">
                M1ch zone <span className="bot">БОТ</span> <small>сегодня в 19:02</small>
              </div>
              <div className="embed">
                <b>Стример вышел в эфир</b>
                <p>Twitch · ссылка приходит в выбранный канал</p>
                <span className="dbtn">Смотреть</span>
              </div>
            </div>
          </div>
          <div className="msg" style={{ animationDelay: '420ms' }}>
            <span className="msg-ava">
              <img src="/logo.webp" alt="" />
            </span>
            <div>
              <div className="msg-name">
                M1ch zone <span className="bot">БОТ</span> <small>сегодня в 19:05</small>
              </div>
              <div className="embed" style={{ '--c': '#4e5058' }}>
                <b>Нужна помощь?</b>
                <p>Нажми кнопку, бот откроет личный канал с поддержкой.</p>
                <span className="dbtn">
                  <Ticket className="icon" size={13} />
                  Создать тикет
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function Login() {
  const code = new URLSearchParams(window.location.search).get('error');

  return (
    <main className="page lend">
      <section className="lend-hero">
        <div>
          <h1>M1ch Zone</h1>
          <p className="lead">Бот и сайт нашего Discord-сервера. Заходи через Discord, чтобы увидеть свой профиль.</p>
          {code && (
            <div className="notice" style={{ marginTop: 24 }}>
              <TriangleAlert className="icon" size={18} />
              {ERRORS[code] ?? 'Ошибка входа.'}
            </div>
          )}
          <div className="lend-cta">
            <a className="btn primary lg" href={loginHref}>
              <LogIn className="icon" size={18} />
              Войти через Discord
            </a>
          </div>
        </div>
        <Okno />
      </section>
    </main>
  );
}
