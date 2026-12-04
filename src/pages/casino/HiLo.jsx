import { useEffect, useState } from 'react';
import { ArrowDown, ArrowUp, HandCoins, Play, SkipForward } from 'lucide-react';
import { multText, num, sleep } from './shared.jsx';

const RANKS = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A'];
const RED = new Set(['♥', '♦']);
const pct = (p) => `${Math.round(p * 100)}%`;

function Face({ c, size = 'big', anim }) {
  return (
    <div className={`kz-hcard ${size}`} data-red={RED.has(c.s)} data-anim={anim ?? ''}>
      <span className="kz-card-corner">
        {RANKS[c.v - 1]}
        <i>{c.s}{'︎'}</i>
      </span>
      <span className="kz-card-pip">{c.s}{'︎'}</span>
      <span className="kz-card-corner flip">
        {RANKS[c.v - 1]}
        <i>{c.s}{'︎'}</i>
      </span>
    </div>
  );
}

export default function HiLo({ bet, balance, minBet, busy, setBusy, setLocked, play, settle, betBox, resume }) {
  const [g, setG] = useState(resume);
  const [flash, setFlash] = useState('');

  useEffect(() => {
    if (resume) setLocked(true);
  }, [resume, setLocked]);

  async function act(url, body) {
    setBusy(true);
    const data = await play(url, body);
    if (!data) return setBusy(false);
    const view = data.game;
    setG(view);
    setFlash(view.final?.lost ? 'lose' : body?.dir && body.dir !== 'skip' ? 'win' : '');
    if (view.final) {
      await sleep(view.final.lost ? 900 : 400);
      settle({
        bet: view.bet,
        payout: view.final.payout,
        notes: view.notes,
        label: view.final.lost ? 'Больше/меньше: не угадал' : `Больше/меньше ${multText(view.final.mult)}`,
      });
      setLocked(false);
    } else {
      setLocked(true);
      await sleep(350);
    }
    setBusy(false);
  }

  const live = g && !g.final;
  const top = g?.cards.at(-1);
  const trail = g ? g.cards.slice(0, -1).slice(-7) : [];

  return (
    <div className="kz-game">
      <div className="kz-stage kz-hilo-stage" data-flash={flash} key={g ? `${g.id}-${g.cards.length}` : 'x'}>
        <div className="kz-hilo-trail">
          {trail.map((c, i) => (
            <Face key={`${g.id}-${g.cards.length - trail.length - 1 + i}`} c={c} size="small" />
          ))}
        </div>
        <div className="kz-hilo-main">
          <div className="kz-hilo-deck">
            <div className="kz-card-back" />
          </div>
          {top ? <Face c={top} anim={g.cards.length > 1 || g.final ? 'flip' : 'deal'} /> : <div className="kz-hcard big empty">?</div>}
        </div>
        <div className="kz-hilo-mult">
          <span className="kz-label">Множитель</span>
          <b className="mono" data-kind={g?.final ? (g.final.lost ? 'lose' : 'win') : ''}>
            {g ? multText(g.final ? g.final.mult : g.mult) : 'x1'}
          </b>
        </div>
      </div>

      <div className="kz-controls">
        {live ? (
          <>
            <div className="kz-hilo-btns">
              <button type="button" className="kz-go" disabled={busy || g.chance.hi <= 0} onClick={() => act('/michi/hilo/guess', { dir: 'hi' })}>
                <ArrowUp size={18} />
                <span className="grow">Выше или так же</span>
                <small className="mono">
                  {multText(g.next.hi)} · {pct(g.chance.hi)}
                </small>
              </button>
              <button type="button" className="kz-go" disabled={busy || g.chance.lo <= 0} onClick={() => act('/michi/hilo/guess', { dir: 'lo' })}>
                <ArrowDown size={18} />
                <span className="grow">Ниже или так же</span>
                <small className="mono">
                  {multText(g.next.lo)} · {pct(g.chance.lo)}
                </small>
              </button>
              {g.canSkip && (
                <button type="button" className="kz-go alt" disabled={busy} onClick={() => act('/michi/hilo/guess', { dir: 'skip' })}>
                  <SkipForward size={18} />
                  Другая карта
                </button>
              )}
            </div>
            <button type="button" className="kz-go win" disabled={busy || !g.wins} onClick={() => act('/michi/hilo/cashout')}>
              <HandCoins size={18} />
              {g.wins ? `Забрать ${num(Math.floor(g.bet * g.mult))}` : 'Угадай хотя бы раз'}
            </button>
          </>
        ) : (
          <>
            {betBox}
            <button type="button" className="kz-go" disabled={busy || bet < minBet || bet > balance} onClick={() => act('/michi/hilo/start', { bet })}>
              <Play size={18} />
              Начать
            </button>
            <p className="kz-note">Угадывай, будет следующая карта выше или ниже. Каждое угадывание умножает выигрыш, ошибка забирает всё.</p>
          </>
        )}
      </div>
    </div>
  );
}
