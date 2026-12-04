import { useEffect, useRef, useState } from 'react';
import { Check, Copy, Hand, Layers, LogOut, Plus, Spade, UserPlus } from 'lucide-react';
import { Avatar } from '../../../components/ui.jsx';
import { num } from '../shared.jsx';
import { Card } from '../Blackjack.jsx';
import { leftOf } from './live.js';

const STATUS = { wait: 'ждёт', bet: 'ставка сделана', play: 'играет', stand: 'хватит', bust: 'перебор', bj: 'блэкджек', done: '' };

function TimerBar({ t, total }) {
  const ref = useRef(null);
  useEffect(() => {
    let raf;
    const tick = () => {
      if (ref.current) ref.current.style.transform = `scaleX(${t.endsIn ? leftOf(t) / total : 0})`;
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [t, total]);
  return <i className="kz-countbar" ref={ref} />;
}

export default function Table({ live, me, bet, minBet, balance, betBox, joinCode }) {
  const t = live.table;
  const [code, setCode] = useState(joinCode ?? '');
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const tried = useRef(false);

  async function run(url, body) {
    setBusy(true);
    const data = await live.act(url, body);
    if (data?.table) live.setTable(data.table);
    setBusy(false);
    return data;
  }

  // Пришёл по ссылке-приглашению: садимся за стол сам
  useEffect(() => {
    if (joinCode && !t && !tried.current && live.status === 'open') {
      tried.current = true;
      run('/michi/mp/table/join', { code: joinCode });
    }
  }, [joinCode, t, live.status]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const want = t ? `#/casino/friends/table/${t.code}` : '#/casino/friends/table';
    if (window.location.hash !== want) window.history.replaceState(null, '', want);
  }, [t]);

  if (!t) {
    return (
      <div className="kz-game">
        <div className="kz-stage kz-table-lobby">
          <Spade size={40} strokeWidth={1.4} />
          <h2>Стол блэкджека</h2>
          <p>До пяти игроков за одним столом против крупье. Создай стол и скинь друзьям ссылку.</p>
        </div>
        <div className="kz-controls">
          <button type="button" className="kz-go" disabled={busy} onClick={() => run('/michi/mp/table/create')}>
            <Plus size={18} />
            Создать стол
          </button>
          <div className="kz-join">
            <input placeholder="Код стола" value={code} maxLength={6} onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^0-9A-F]/g, ''))} />
            <button type="button" className="kz-go alt" disabled={busy || code.length !== 6} onClick={() => run('/michi/mp/table/join', { code })}>
              Сесть
            </button>
          </div>
          <p className="kz-note">Ставки 20 секунд или пока все не поставят. На ход 25 секунд, потом «хватит» само.</p>
        </div>
      </div>
    );
  }

  const seat = t.seats.find((s) => s.user.id === me.id);
  const myTurn = t.phase === 'play' && t.turn === me.id;
  const showDealer = t.phase === 'play' ? [...t.dealer, null] : t.dealer;
  const invite = `${window.location.origin}${window.location.pathname}#/casino/friends/table/${t.code}`;

  async function copy() {
    await navigator.clipboard?.writeText(invite).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }
  async function leave() {
    await run('/michi/mp/table/leave');
    live.dropTable();
  }

  return (
    <div className="kz-game">
      <div className="kz-stage kz-table-stage">
        <div className="kz-table-top">
          <span className="kz-label">Стол {t.code}</span>
          <span className="kz-table-phase">
            {t.phase === 'bets' ? (t.endsIn ? 'Ставки' : 'Ждём ставок') : t.phase === 'play' ? 'Игра' : 'Расчёт'}
            <TimerBar t={t} total={t.phase === 'bets' ? 20000 : t.phase === 'play' ? 25000 : 5000} />
          </span>
        </div>
        <div className="kz-hand">
          <span className="kz-label">
            Крупье {t.dealer.length > 0 && <b className="kz-total">{t.dealerTotal}{t.phase === 'play' ? '+' : ''}</b>}
          </span>
          <div className="kz-cards">
            {showDealer.map((c, i) => (
              <Card key={i} c={c} hidden={c === null} delay={t.phase === 'done' && i > 0 ? (i - 1) * 260 : 0} />
            ))}
          </div>
        </div>
        <div className="kz-seats">
          {t.seats.map((s) => (
            <div key={s.user.id} className="kz-seat" data-me={s.user.id === me.id} data-turn={t.turn === s.user.id} data-kind={s.payout === null ? '' : s.payout > s.bet ? 'win' : s.payout === s.bet ? 'push' : 'lose'}>
              <div className="kz-seat-cards">
                {s.cards.map((c, i) => (
                  <Card key={i} c={c} delay={i < 2 ? i * 200 : 0} />
                ))}
              </div>
              <div className="kz-seat-who">
                <Avatar src={s.user.avatar} name={s.user.name} size={26} />
                <span className="ellipsis">{s.user.name}</span>
              </div>
              <div className="kz-seat-info mono">
                {s.bet ? num(s.bet) : '–'}
                {s.cards.length > 0 && <b className="kz-total" data-bust={s.total > 21}>{s.total}</b>}
              </div>
              <span className="kz-seat-status">{s.text ?? STATUS[s.status]}</span>
              {t.turn === s.user.id && <TimerBar t={t} total={25000} />}
            </div>
          ))}
        </div>
      </div>

      <div className="kz-controls">
        {myTurn ? (
          <div className="kz-bj-actions">
            <button type="button" className="kz-go" disabled={busy} onClick={() => run('/michi/mp/table/act', { action: 'hit' })}>
              <Plus size={18} /> Взять
            </button>
            <button type="button" className="kz-go alt" disabled={busy} onClick={() => run('/michi/mp/table/act', { action: 'stand' })}>
              <Hand size={18} /> Хватит
            </button>
            <button type="button" className="kz-go alt" disabled={busy || seat.cards.length !== 2 || seat.bet > balance} onClick={() => run('/michi/mp/table/act', { action: 'double' })}>
              <Layers size={18} /> Удвоить · {num(seat.bet)}
            </button>
          </div>
        ) : t.phase === 'bets' && seat && !seat.bet ? (
          <>
            {betBox}
            <button type="button" className="kz-go" disabled={busy || bet < minBet || bet > balance} onClick={() => run('/michi/mp/table/bet', { bet })}>
              <Plus size={18} /> Поставить
            </button>
          </>
        ) : (
          <p className="kz-wait">
            {t.phase === 'bets' ? 'Ставка сделана, ждём остальных' : t.phase === 'play' ? `Ходит ${t.seats.find((s) => s.user.id === t.turn)?.user.name ?? '...'}` : 'Раздача закончилась, скоро новая'}
          </p>
        )}
        <button type="button" className="kz-go alt" onClick={copy}>
          {copied ? <Check size={18} /> : <UserPlus size={18} />}
          {copied ? 'Ссылка скопирована' : 'Позвать друга'}
          {!copied && <Copy size={14} className="faint" />}
        </button>
        <button type="button" className="kz-go alt" disabled={busy} onClick={leave}>
          <LogOut size={18} /> Встать из-за стола
        </button>
        <p className="kz-note">
          {t.seats.length} из {live.rules.seats} мест. Ушёл посреди раздачи: рука доиграется как «хватит».
        </p>
      </div>
    </div>
  );
}
