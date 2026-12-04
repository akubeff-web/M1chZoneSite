import { useEffect, useState } from 'react';
import { Bomb, Gem, HandCoins, Play } from 'lucide-react';
import { multText, num, sleep } from './shared.jsx';

const multAt = (L, floors) => (floors ? Math.floor((0.97 / ((L.tiles - L.bombs) / L.tiles) ** floors) * 100 + 1e-9) / 100 : 1);

export default function Tower({ bet, balance, minBet, rules, busy, setBusy, setLocked, play, settle, betBox, resume }) {
  const [level, setLevel] = useState(resume?.level ?? 'medium');
  const [g, setG] = useState(resume);

  useEffect(() => {
    if (resume) setLocked(true);
  }, [resume, setLocked]);

  async function act(url, body) {
    setBusy(true);
    const data = await play(url, body);
    if (!data) return setBusy(false);
    const view = data.game;
    setG(view);
    if (view.final) {
      await sleep(view.final.boom !== undefined ? 900 : 450);
      settle({
        bet: view.bet,
        payout: view.final.payout,
        notes: view.notes,
        label: view.final.boom !== undefined ? `Башня: бомба на ${view.final.boom + 1} этаже` : `Башня ${multText(view.final.mult)}`,
      });
      setLocked(false);
    } else setLocked(true);
    setBusy(false);
  }

  const live = g && !g.final;
  const lv = live ? g.level : level;
  const L = rules.tower.levels[lv];
  const floors = rules.tower.floors;
  const cur = live ? g.picks.length : -1;
  const shown = g && (live || g.level === level) ? g : null;

  return (
    <div className="kz-game">
      <div className="kz-stage kz-tower-stage">
        <div className="kz-tower" data-shake={g?.final?.boom !== undefined} style={{ '--tiles': L.tiles }}>
          {Array.from({ length: floors }, (_, i) => floors - 1 - i).map((f) => {
            const picked = shown?.picks[f];
            const bombs = shown?.bombs[f] ?? [];
            const state = f === cur ? 'current' : shown && f < shown.picks.length ? 'done' : 'ahead';
            return (
              <div className="kz-floor" key={f} data-state={state}>
                <span className="kz-floor-mult mono">{multText(multAt(L, f + 1))}</span>
                <div className="kz-floor-tiles">
                  {Array.from({ length: L.tiles }, (_, t) => {
                    const isBomb = bombs.includes(t);
                    const isPick = picked === t;
                    const reveal = shown?.final || f < (shown?.picks.length ?? 0);
                    const look = isPick ? (isBomb ? 'boom' : 'gem') : reveal && isBomb && shown?.final ? 'bomb' : reveal && shown?.final ? 'dim' : '';
                    return (
                      <button
                        key={`${shown?.id ?? 'x'}-${t}`}
                        type="button"
                        className="kz-ttile"
                        data-look={look}
                        disabled={!live || busy || f !== cur}
                        onClick={() => act('/michi/tower/pick', { tile: t })}
                        aria-label={`Этаж ${f + 1}, плитка ${t + 1}`}
                      >
                        {look === 'gem' && <Gem size={22} strokeWidth={1.6} />}
                        {(look === 'boom' || look === 'bomb') && <Bomb size={22} strokeWidth={1.6} />}
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div className="kz-controls">
        {live ? (
          <>
            <div className="kz-pick">
              <span className="kz-label">Этаж {g.picks.length + 1} из {floors}</span>
              <b className="mono">Сейчас {multText(g.mult)}</b>
              <span className="mono faint">следующий {multText(g.next)}</span>
            </div>
            <button type="button" className="kz-go win" disabled={busy || !g.picks.length} onClick={() => act('/michi/tower/cashout')}>
              <HandCoins size={18} />
              {g.picks.length ? `Забрать ${num(Math.floor(g.bet * g.mult))}` : 'Выбери плитку на первом этаже'}
            </button>
            <p className="kz-note">
              На этаже {L.tiles} плитки, из них {L.bombs === 1 ? 'одна с бомбой' : `${L.bombs} с бомбами`}.
            </p>
          </>
        ) : (
          <>
            <div className="kz-count">
              <span className="kz-label">Сложность</span>
              <div className="kz-seg wrap">
                {Object.entries(rules.tower.levels).map(([k, v]) => (
                  <button key={k} type="button" data-on={level === k} disabled={busy} onClick={() => setLevel(k)}>
                    {v.name}
                  </button>
                ))}
              </div>
            </div>
            {betBox}
            <button type="button" className="kz-go" disabled={busy || bet < minBet || bet > balance} onClick={() => act('/michi/tower/start', { bet, level })}>
              <Play size={18} />
              Начать подъём
            </button>
            <p className="kz-note">Вершина башни: {multText(multAt(rules.tower.levels[level], floors))}. Забрать можно на любом этаже.</p>
          </>
        )}
      </div>
    </div>
  );
}
