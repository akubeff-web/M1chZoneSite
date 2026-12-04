import { useEffect, useRef, useState } from 'react';
import { Hand, Layers, Plus, Play } from 'lucide-react';
import { num, reduced, sleep } from './shared.jsx';

const DEAL_GAP = 260;
const RED_SUIT = new Set(['♥', '♦']);

export function Card({ c, delay = 0, hidden = false }) {
  return (
    <div className="kz-card-slot" style={{ '--d': `${delay}ms` }}>
      <div className="kz-card" data-hidden={hidden}>
        <div className="kz-card-front" data-red={c ? RED_SUIT.has(c.s) : false}>
          {c && (
            <>
              <span className="kz-card-corner">
                {c.r}
                <i>{c.s}{'︎'}</i>
              </span>
              <span className="kz-card-pip">{c.s}{'︎'}</span>
              <span className="kz-card-corner flip">
                {c.r}
                <i>{c.s}{'︎'}</i>
              </span>
            </>
          )}
        </div>
        <div className="kz-card-back" />
      </div>
    </div>
  );
}

export default function Blackjack({ bet, balance, minBet, rules, busy, setBusy, setLocked, play, settle, betBox, resume }) {
  const [g, setG] = useState(resume);
  const [seen, setSeen] = useState(() => ({ player: resume?.player.length ?? 0, dealer: resume?.dealer.length ?? 0 }));
  const done = useRef(false);

  useEffect(() => {
    if (resume) setLocked(true);
  }, [resume, setLocked]);

  // Новые карты получают задержку по очереди раздачи; уже лежащие на столе не анимируются заново
  const delays = useRef({ player: [], dealer: [] });

  async function apply(view, prev) {
    const before = prev ?? { player: 0, dealer: 0 };
    const order = [];
    if (!prev) {
      // Первая раздача: игрок, крупье, игрок, крупье
      order.push(['player', 0], ['dealer', 0], ['player', 1], ['dealer', 1]);
    } else {
      for (let i = before.player; i < view.player.length; i++) order.push(['player', i]);
    }
    if (view.final) for (let i = Math.max(1, prev ? before.dealer : 2); i < view.dealer.length; i++) order.push(['dealer', i]);
    const d = { player: [...delays.current.player], dealer: [...delays.current.dealer] };
    const gap = reduced() ? 0 : DEAL_GAP;
    order.forEach(([who, i], k) => {
      d[who][i] = k * gap;
    });
    delays.current = d;
    setSeen({ player: view.player.length, dealer: view.dealer.length });
    setG(view);
    return order.length * gap + 450;
  }

  async function act(url, body) {
    setBusy(true);
    const prev = g && !g.final ? seen : null;
    const data = await play(url, body);
    if (!data) return setBusy(false);
    const view = data.game;
    if (!prev) {
      delays.current = { player: [], dealer: [] };
      done.current = false;
    }
    const wait = await apply(view, prev);
    if (view.final) {
      await sleep(wait);
      if (!done.current) {
        done.current = true;
        settle({ bet: view.bet, payout: view.final.payout, notes: view.notes, label: `Блэкджек: ${view.final.text.toLowerCase()}` });
      }
      setLocked(false);
    } else {
      setLocked(true);
      await sleep(Math.min(wait, 700));
    }
    setBusy(false);
  }

  const live = g && !g.final;
  const dealerCards = g ? (live ? [...g.dealer, null] : g.dealer) : [];

  return (
    <div className="kz-game">
      <div className="kz-stage kz-bj-stage">
        <div className="kz-shoe" aria-hidden="true">
          <div className="kz-card-back" />
        </div>
        <div className="kz-hand">
          <span className="kz-label">
            Крупье {g && <b className="kz-total">{g.dealerTotal}{live ? '+' : ''}</b>}
          </span>
          <div className="kz-cards">
            {dealerCards.map((c, i) => (
              <Card key={`${g.id}-${i}`} c={c} hidden={c === null} delay={delays.current.dealer[i] ?? 0} />
            ))}
          </div>
        </div>
        <div className="kz-bj-msg" data-kind={g?.final ? (g.final.payout > g.bet ? 'win' : g.final.payout === g.bet ? 'push' : 'lose') : ''}>
          {g?.final ? g.final.text : g ? `Ставка ${num(g.bet)}` : 'Крупье добирает до 17, блэкджек платит 3:2'}
        </div>
        <div className="kz-hand">
          <div className="kz-cards">
            {(g?.player ?? []).map((c, i) => (
              <Card key={`${g.id}-${i}`} c={c} delay={delays.current.player[i] ?? 0} />
            ))}
          </div>
          <span className="kz-label">
            Ты {g && <b className="kz-total" data-bust={g.playerTotal > 21}>{g.playerTotal}</b>}
          </span>
        </div>
      </div>

      <div className="kz-controls">
        {live ? (
          <>
            <div className="kz-bj-actions">
              <button type="button" className="kz-go" disabled={busy} onClick={() => act('/michi/bj/hit')}>
                <Plus size={18} />
                Взять
              </button>
              <button type="button" className="kz-go alt" disabled={busy} onClick={() => act('/michi/bj/stand')}>
                <Hand size={18} />
                Хватит
              </button>
              <button type="button" className="kz-go alt" disabled={busy || !g.canDouble} onClick={() => act('/michi/bj/double')}>
                <Layers size={18} />
                Удвоить · {num(g.bet)}
              </button>
            </div>
            <p className="kz-note">Удвоение: ставка ×2, одна карта и сразу вскрытие.</p>
          </>
        ) : (
          <>
            {betBox}
            <button type="button" className="kz-go" disabled={busy || bet < minBet || bet > balance} onClick={() => act('/michi/bj/deal', { bet })}>
              <Play size={18} />
              Раздать
            </button>
            <p className="kz-note">Победа x2, блэкджек x{rules.bjNatural}, ничья возвращает ставку. Брошенная раздача через 3 минуты закрывается сама.</p>
          </>
        )}
      </div>
    </div>
  );
}
