import { useEffect, useState } from 'react';
import { LogOut, Moon, Sun } from 'lucide-react';
import { Avatar, Button } from './ui.jsx';

const ON_AT = 12;
const OFF_AT = 4;

function useScrolled() {
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    let frame = 0;
    const update = () => {
      frame = 0;
      setScrolled((was) => (was ? window.scrollY > OFF_AT : window.scrollY > ON_AT));
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      cancelAnimationFrame(frame);
    };
  }, []);
  return scrolled;
}

function useTheme() {
  const [theme, setTheme] = useState(() => document.documentElement.dataset.theme);
  const toggle = () => {
    const next = theme === 'dark' ? 'light' : 'dark';
    document.documentElement.dataset.theme = next;
    try {
      localStorage.setItem('mz-theme', next);
    } catch {
      // приватный режим: тема просто не запомнится
    }
    setTheme(next);
  };
  return [theme, toggle];
}

export default function Header({ user, onLogout }) {
  const scrolled = useScrolled();
  const [theme, toggleTheme] = useTheme();
  const [logoOk, setLogoOk] = useState(true);

  return (
    <header className="header" data-scrolled={scrolled}>
      <div className="header-inner">
        <a className="brand" href="/#/">
          {logoOk ? (
            <img className="brand-logo" src="/logo.webp" alt="" onError={() => setLogoOk(false)} />
          ) : (
            <span className="brand-mark">M1</span>
          )}
          M1ch zone
        </a>
        <span className="spacer" />
        <Button
          variant="ghost"
          icon={theme === 'dark' ? Sun : Moon}
          aria-label={theme === 'dark' ? 'Светлая тема' : 'Тёмная тема'}
          onClick={toggleTheme}
        />
        {user && (
          <>
            <Avatar src={user.avatar} name={user.name} size={32} />
            <span className="muted" style={{ maxWidth: 140 }}>
              <span className="ellipsis" style={{ display: 'block' }}>{user.name}</span>
            </span>
            <Button variant="ghost" icon={LogOut} aria-label="Выйти" onClick={onLogout} />
          </>
        )}
      </div>
    </header>
  );
}
