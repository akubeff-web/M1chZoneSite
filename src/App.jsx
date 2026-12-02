import { useCallback, useEffect, useState } from 'react';
import { api } from './api.js';
import Header from './components/Header.jsx';
import { ToastProvider } from './components/ui.jsx';
import Login from './pages/Login.jsx';
import Servers from './pages/Servers.jsx';
import Guild from './pages/Guild.jsx';
import PartnerPage from './pages/PartnerPage.jsx';

// Красивые ссылки партнёров: /p/AbC12xYz. GitHub Pages отдаёт для них 404.html, это копия index.html.
const PARTNER_PATH = /^\/p\/([A-Za-z0-9]{6,16})\/?$/;

function useRoute() {
  const read = () => window.location.hash.replace(/^#\/?/, '').split('/').filter(Boolean);
  const [parts, setParts] = useState(read);
  useEffect(() => {
    const on = () => {
      setParts(read());
      window.scrollTo(0, 0);
    };
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);
  return parts;
}

export default function App() {
  // undefined: идёт загрузка, null: не вошёл
  const [me, setMe] = useState(undefined);
  const [failed, setFailed] = useState(false);
  const route = useRoute();

  useEffect(() => {
    api
      .get('/me')
      .then(setMe)
      .catch((e) => (e.status === 401 ? setMe(null) : setFailed(true)));
  }, []);

  const logout = useCallback(async () => {
    await api.post('/auth/logout').catch(() => {});
    setMe(null);
    window.location.hash = '#/';
  }, []);

  const partnerCode = PARTNER_PATH.exec(window.location.pathname)?.[1];

  let page;
  if (partnerCode) page = <PartnerPage code={partnerCode} />;
  else if (failed) page = <div className="page"><p className="muted">Не удалось связаться с ботом. Он запущен?</p></div>;
  else if (me === undefined) page = <div className="page"><div className="skeleton" /></div>;
  else if (me === null) page = <Login />;
  else if (route[0] === 'g' && route[1]) page = <Guild key={route[1]} gid={route[1]} section={route[2] ?? 'overview'} />;
  else page = <Servers me={me} />;

  return (
    <ToastProvider>
      <Header user={me ?? null} onLogout={logout} />
      {page}
    </ToastProvider>
  );
}
