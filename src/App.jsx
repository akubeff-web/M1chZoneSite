import { useCallback, useEffect, useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import { api } from './api.js';
import Header from './components/Header.jsx';
import Fon from './components/Fon.jsx';
import { ErrorState, ToastProvider } from './components/ui.jsx';
import Login from './pages/Login.jsx';
import Profile, { GAME_OPEN, GameSoon } from './pages/Profile.jsx';
import Guild from './pages/Guild.jsx';
import PartnerPage from './pages/PartnerPage.jsx';
import Game from './pages/Game.jsx';
import Casino from './pages/casino/Casino.jsx';

// Красивые ссылки партнёров: /p/AbC12xYz. GitHub Pages отдаёт для них 404.html, это копия index.html.
const PARTNER_PATH = /^\/p\/([A-Za-z0-9]{6,16})\/?$/;

const isRoute = (hash) => !hash || hash === '#' || hash.startsWith('#/');

function useRoute() {
  const read = () => (isRoute(window.location.hash) ? window.location.hash.replace(/^#\/?/, '').split('/').filter(Boolean) : []);
  const [parts, setParts] = useState(read);
  useEffect(() => {
    const on = () => {
      // Якоря лендинга (#vozmozhnosti) не маршруты: страницу не сбрасываем
      if (!isRoute(window.location.hash)) return;
      setParts(read());
      window.scrollTo({ top: 0, behavior: 'instant' });
    };
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);
  return parts;
}

function Loading() {
  return (
    <main className="page">
      <div className="skel-grid" style={{ marginTop: 48 }}>
        {Array.from({ length: 5 }, (_, i) => (
          <div className="skeleton" key={i} />
        ))}
      </div>
    </main>
  );
}

export default function App() {
  // undefined: идёт загрузка, null: не вошёл
  const [me, setMe] = useState(undefined);
  const [failed, setFailed] = useState(false);
  const route = useRoute();

  const loadMe = useCallback(() => {
    setFailed(false);
    setMe(undefined);
    api
      .get('/me')
      .then(setMe)
      .catch((e) => (e.status === 401 ? setMe(null) : setFailed(true)));
  }, []);
  useEffect(loadMe, [loadMe]);

  const logout = useCallback(async () => {
    await api.post('/auth/logout').catch(() => {});
    setMe(null);
    window.location.hash = '#/';
  }, []);

  const partnerCode = PARTNER_PATH.exec(window.location.pathname)?.[1];
  const inGame = GAME_OPEN && !partnerCode && route[0] === 'game';

  let page;
  if (partnerCode) page = <PartnerPage code={partnerCode} />;
  else if (failed)
    page = (
      <main className="page">
        <ErrorState
          title="Бот не отвечает"
          text="Сайт не достучался до API. Обычно бот просыпается за минуту после перезапуска. Попробуй ещё раз чуть позже."
          onRetry={loadMe}
        />
      </main>
    );
  else if (me === undefined) page = <Loading />;
  else if (me === null) page = <Login />;
  else if (inGame) page = <Game />;
  else if (route[0] === 'game') page = <GameSoon />;
  else if (route[0] === 'casino') page = <Casino me={me} />;
  else if (route[0] === 'admin' && me.admin) page = <Guild gid={me.guild.id} section={route[1] ?? 'overview'} />;
  else if (route.length)
    page = (
      <main className="page">
        <ErrorState
          title={route[0] === 'admin' ? 'Нет доступа' : 'Такой страницы нет'}
          text={route[0] === 'admin' ? 'Управление сервером открыто только тем, кому его выдали.' : 'Ссылка устарела или в ней опечатка.'}
        >
          <a className="btn" href="#/">
            <ArrowLeft className="icon" size={16} />
            В профиль
          </a>
        </ErrorState>
      </main>
    );
  else page = <Profile me={me} />;

  return (
    <ToastProvider>
      {!inGame && <Fon />}
      {!inGame && <Header user={me?.user ?? null} onLogout={logout} />}
      {page}
      {!inGame && (
        <footer className="podval">
          <div>
            <span>M1ch Zone</span>
            <button type="button" className="btn ghost sm" onClick={() => window.scrollTo({ top: 0 })}>Наверх</button>
          </div>
        </footer>
      )}
    </ToastProvider>
  );
}
