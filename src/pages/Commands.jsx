import { useEffect, useState } from 'react';
import { api } from '../api.js';
import { Tile } from '../components/ui.jsx';

export default function Commands() {
  const [bot, setBot] = useState(null);

  useEffect(() => {
    let alive = true;
    api
      .get('/bot')
      .then((b) => alive && setBot(b))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  if (!bot) return <div className="skeleton" />;

  return (
    <div className="bento">
      {bot.commands.map((c, i) => (
        <Tile key={c.name} span={i === 0 ? 's7' : 's5'}>
          <span className="cmd">/{c.name}</span>
          <p className="muted">{c.description}</p>
          {c.subs.length > 0 && (
            <div className="list">
              {c.subs.map((s) => (
                <div className="list-item" key={s.name}>
                  <span className="mono">/{c.name} {s.name}</span>
                  <span className="faint ellipsis grow">{s.description}</span>
                </div>
              ))}
            </div>
          )}
        </Tile>
      ))}
    </div>
  );
}
