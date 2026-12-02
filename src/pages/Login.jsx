import { LogIn } from 'lucide-react';
import { API_BASE } from '../api.js';

const ERRORS = {
  state: 'Сессия входа устарела. Попробуй ещё раз.',
  token: 'Discord не принял вход. Проверь Client Secret и Redirect URI.',
  user: 'Не удалось получить профиль Discord.',
};

export default function Login() {
  const code = new URLSearchParams(window.location.search).get('error');

  return (
    <main className="page">
      <div className="hero">
        <div className="stack tight">
          <h1>Панель M1ch zone</h1>
          <p className="muted">
            Twitch-уведомления, автомодерация, логи, бэкапы и тикеты. Войди через Discord: увидишь серверы, где у тебя
            есть право Manage Server.
          </p>
        </div>
        {code && <div className="notice">{ERRORS[code] ?? 'Ошибка входа.'}</div>}
        <div>
          <a className="btn primary" href={`${API_BASE}/api/auth/login`}>
            <LogIn className="icon" size={16} />
            Войти через Discord
          </a>
        </div>
      </div>
    </main>
  );
}
