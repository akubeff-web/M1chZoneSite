import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { api } from '../api.js';

const fmtTime = (ms) => {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

function useNow(step = 500) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), step);
    return () => clearInterval(id);
  }, [step]);
  return now;
}

function Panel({ title, onClose, children }) {
  return (
    <div className="gp-backdrop" onPointerDown={(e) => e.stopPropagation()} onWheel={(e) => e.stopPropagation()} onClick={onClose}>
      <div className="gp" onClick={(e) => e.stopPropagation()}>
        <div className="gp-head">
          <span>{title}</span>
          <button className="gp-x" onClick={onClose} aria-label="Закрыть">
            <X size={18} />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

// Запрос с показом ошибки внутри панели
function useAction(setState) {
  const [error, setError] = useState('');
  const run = async (url, body) => {
    setError('');
    try {
      setState(await api.post(url, body));
    } catch (e) {
      setError(e.message);
    }
  };
  return [run, error];
}

export function FarmPanel({ game, setGame, onClose }) {
  const now = useNow();
  const [crop, setCrop] = useState('wheat');
  const [run, error] = useAction(setGame);
  return (
    <Panel title="Ферма" onClose={onClose}>
      <div className="gp-crops">
        {Object.entries(game.crops).map(([id, c]) => (
          <button key={id} className="gp-chip" data-on={crop === id} onClick={() => setCrop(id)}>
            {c.name} <small>{c.seedCost} → {c.price}</small>
          </button>
        ))}
      </div>
      <div className="gp-plots">
        {game.plots.map((pl, i) => {
          if (!pl) {
            return (
              <button key={i} className="gp-plot empty" onClick={() => run('/game/farm/plant', { plot: i, crop })}>
                Посадить
              </button>
            );
          }
          const left = pl.readyAt - now;
          const total = game.crops[pl.crop].growMs;
          const ready = left <= 0;
          return (
            <button key={i} className="gp-plot" data-ready={ready} disabled={!ready} onClick={() => run('/game/farm/harvest', { plot: i })}>
              <span>{game.crops[pl.crop].name}</span>
              <i style={{ width: `${Math.min(100, ((total - left) / total) * 100)}%` }} />
              <small>{ready ? 'Собрать' : fmtTime(left)}</small>
            </button>
          );
        })}
      </div>
      <p className="gp-note">Урожай копится на складе. Отправьте его на почте, деньги придут через {Math.round(game.postDelayMs / 60000)} мин.</p>
      {error && <p className="gp-err">{error}</p>}
    </Panel>
  );
}

export function PostPanel({ game, setGame, onClose }) {
  const now = useNow();
  const [run, error] = useAction(setGame);
  const stockItems = Object.entries(game.stock).filter(([, n]) => n > 0);
  const readyCount = game.shipments.filter((s) => s.readyAt <= now).length;
  return (
    <Panel title="Почта" onClose={onClose}>
      <div className="gp-block">
        <h4>Склад фермы</h4>
        {stockItems.length ? (
          <ul>{stockItems.map(([id, n]) => <li key={id}>{game.crops[id].name}: {n}</li>)}</ul>
        ) : (
          <p className="gp-note">Пусто. Соберите урожай на ферме.</p>
        )}
        <button className="gp-btn" disabled={!stockItems.length} onClick={() => run('/game/post/send')}>Отправить грузовиком</button>
      </div>
      <div className="gp-block">
        <h4>В пути</h4>
        {game.shipments.length === 0 && <p className="gp-note">Посылок нет.</p>}
        {game.shipments.map((s) => {
          const left = s.readyAt - now;
          const pct = Math.min(100, ((now - s.sentAt) / (s.readyAt - s.sentAt)) * 100);
          return (
            <div key={s.id} className="gp-ship">
              <span className="gp-van" style={{ left: `${pct}%` }} />
              <i style={{ width: `${pct}%` }} />
              <small>{left <= 0 ? `Готово: ${s.payout}` : `${fmtTime(left)} · ${s.payout}`}</small>
            </div>
          );
        })}
        <button className="gp-btn" disabled={!readyCount} onClick={() => run('/game/post/collect')}>Забрать деньги</button>
      </div>
      {error && <p className="gp-err">{error}</p>}
    </Panel>
  );
}
