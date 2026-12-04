import { useEffect, useState } from 'react';
import { Bomb, Gem, HandCoins, Play } from 'lucide-react';
import { multText, num, sleep } from './shared.jsx';

const COUNTS = [1, 3, 5, 8, 12, 15];

export default function Mines({ bet, balance, minBet, rules, busy, setBusy, setLocked, play, settle, betBox, resume }) {
  const [g, setG] = useState(resume);
  const [count, setCount] = useState(resume?.count ?? 3);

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
      await sleep(view.final.boom !== undefined ? 900 : 500);
      settle({
        bet: view.bet,
        payout: view.final.payout,
        notes: view.notes,
        label: view.final.payout ? `Мины ${view.count}: ${view.opened.length} кл.` : `Мины ${view.count}: подрыв`,
      });
      setLocked(false);
    } else setLocked(true);
    setBusy(false);
  }

  const live = g && !g.final;
  const opened = new Set(g?.opened ?? []);
  const mines = new Set(g?.mines ?? []);
  const cells = rules.minesCells;

  return (
    <div className="kz-game">
      <div className="kz-stage kz-mines-stage">
        <div className="kz-mines-info">
          <div>
            <span className="kz-label">Сейчас</span>
            <b className="mono">{g ? multText(live ? g.mult : g.final.mult || 0) : 'x1'}</b>
          </div>
          <div>
            <span className="kz-label">Следующая</span>
            <b className="mono">{live ? multText(g.next) : '–'}</b>
          </div>
          <div>
            <span className="kz-label">Мин на поле</span>
            <b className="mono">{g?.count ?? count}</b>
          </div>
        </div>
        <div className="kz-mines" data-shake={g?.final?.boom !== undefined}>
          {Array.from({ length: cells }, (_, i) => {
            const isOpen = opened.has(i);
            const isMine = mines.has(i);
            const boom = g?.final?.boom === i;
            const state = boom ? 'boom' : isOpen ? 'gem' : g?.final && isMine ? 'mine' : g?.final ? 'dim' : '';
            return (
              <button
                key={`${g?.id ?? 'x'}-${i}`}
                type="button"
                className="kz-tile"
                data-state={state}
                disabled={!live || busy || isOpen}
                onClick={() => act('/michi/mines/open', { cell: i })}
                aria-label={`Клетка ${i + 1}`}
              >
                <span className="kz-tile-in">
                  {state === 'gem' && <Gem size={26} strokeWidth={1.6} />}
                  {(state === 'mine' || state === 'boom') && <Bomb size={26} strokeWidth={1.6} />}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="kz-controls">
        {live ? (
          <>
            <button type="button" className="kz-go win" disabled={busy || g.opened.length === 0} onClick={() => act('/michi/mines/cashout')}>
              <HandCoins size={18} />
              {g.opened.length ? `Забрать ${num(Math.floor(g.bet * g.mult))}` : 'Открой клетку'}
            </button>
            <p className="kz-note">
              Ставка {num(g.bet)}. Каждая открытая клетка без мины повышает множитель. Мина забирает всё.
            </p>
          </>
        ) : (
          <>
            <div className="kz-count">
              <span className="kz-label">Мин на поле</span>
              <div className="kz-seg">
                {COUNTS.filter((c) => c >= rules.minesMin && c <= rules.minesMax).map((c) => (
                  <button key={c} type="button" data-on={count === c} disabled={busy} onClick={() => setCount(c)}>
                    {c}
                  </button>
                ))}
              </div>
            </div>
            {betBox}
            <button type="button" className="kz-go" disabled={busy || bet < minBet || bet > balance} onClick={() => act('/michi/mines/start', { bet, count })}>
              <Play size={18} />
              Начать
            </button>
            <p className="kz-note">Поле 4×5. Больше мин, быстрее растёт множитель.</p>
          </>
        )}
      </div>
    </div>
  );
}
