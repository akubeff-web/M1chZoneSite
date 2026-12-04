import { useState } from 'react';
import { Search, Terminal } from 'lucide-react';
import { api } from '../api.js';
import { Empty, LoadFailed, Tile, useLoad } from '../components/ui.jsx';

export default function Commands() {
  const { data: bot, error, retry } = useLoad(() => api.get('/bot'), []);
  const [query, setQuery] = useState('');

  if (error) return <LoadFailed text={error} onRetry={retry} />;
  if (!bot) return <div className="skel-grid">{[0, 1, 2, 3, 4].map((i) => <div className="skeleton" key={i} />)}</div>;

  const q = query.trim().toLowerCase().replace(/^\//, '');
  const shown = q
    ? bot.commands.filter(
        (c) => c.name.includes(q) || c.description.toLowerCase().includes(q) || c.subs.some((s) => s.name.includes(q) || s.description.toLowerCase().includes(q)),
      )
    : bot.commands;

  return (
    <div className="stack">
      <div className="dd-search solo" style={{ maxWidth: 360 }}>
        <Search className="icon" size={14} />
        <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Найти команду" aria-label="Найти команду" />
      </div>
      {shown.length === 0 ? (
        <Empty icon={Terminal} title="Ничего не нашлось">Попробуй название команды без слэша, например warn.</Empty>
      ) : (
        <div className="bento">
          {shown.map((c) => (
            <Tile key={c.name} span={c.subs.length > 3 ? 's12' : 's6'}>
              <div className="row between">
                <span className="cmd">/{c.name}</span>
                {c.subs.length > 0 && <span className="tag">{c.subs.length} подкоманд</span>}
              </div>
              <p className="muted">{c.description}</p>
              {c.subs.length > 0 && (
                <div className="list">
                  {c.subs.map((s) => (
                    <div className="list-item" key={s.name}>
                      <span className="mono" style={{ flex: 'none' }}>/{c.name} {s.name}</span>
                      <span className="faint ellipsis grow">{s.description}</span>
                    </div>
                  ))}
                </div>
              )}
            </Tile>
          ))}
        </div>
      )}
    </div>
  );
}
