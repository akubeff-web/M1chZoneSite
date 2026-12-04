import { useEffect, useState } from 'react';
import { Bird, Dice5, FileText, HandFist, Scissors, Swords, X } from 'lucide-react';
import { Avatar } from '../../../components/ui.jsx';
import { num, sleep } from '../shared.jsx';

const GAMES = { coin: 'Монетка', dice: 'Кости', rps: 'Камень, ножницы, бумага' };
const RPS = { rock: { name: 'Камень', Icon: HandFist }, scissors: { name: 'Ножницы', Icon: Scissors }, paper: { name: 'Бумага', Icon: FileText } };
const SIDE = { heads: 'Орёл', tails: 'Решка' };

function RpsPick({ value, onChange }) {
  return (
    <div className="kz-seg">
      {Object.entries(RPS).map(([k, { name, Icon }]) => (
        <button key={k} type="button" data-on={value === k} onClick={() => onChange(k)} title={name}>
          <Icon size={16} /> {name}
        </button>
      ))}
    </div>
  );
}

// Показ результата: обе стороны, короткая анимация розыгрыша, потом победитель
function DuelShow({ d, me, onClose }) {
  const [stage, setStage] = useState(0);
  useEffect(() => {
    let on = true;
    (async () => {
      await sleep(1700);
      if (on) setStage(1);
    })();
    return () => {
      on = false;
    };
  }, [d.id]);

  const r = d.result;
  const won = r.winner && d[r.winner].id === me.id;
  const draw = !r.winner;
  const side = (who) => {
    const u = d[who];
    const win = stage && r.winner === who;
    return (
      <div className="kz-duelist" data-win={Boolean(win)} data-lose={Boolean(stage && r.winner && !win)}>
        <Avatar src={u.avatar} name={u.name} size={56} />
        <b className="ellipsis">{u.name}</b>
        {d.game === 'coin' && <span className="faint">{who === 'from' ? SIDE[d.fromPick] : SIDE[d.fromPick === 'heads' ? 'tails' : 'heads']}</span>}
        {d.game === 'dice' && (
          <span className="kz-duel-dice mono" data-roll={!stage}>
            {stage ? `${r[who][0]} + ${r[who][1]} = ${r[who][0] + r[who][1]}` : '? + ?'}
          </span>
        )}
        {d.game === 'rps' && (
          <span className="kz-duel-hand" data-roll={!stage} data-side={who}>
            {stage ? (() => {
              const I = RPS[r[who]].Icon;
              return <I size={40} />;
            })() : <HandFist size={40} />}
          </span>
        )}
      </div>
    );
  };

  return (
    <div className="kz-duel-show" onClick={stage ? onClose : undefined}>
      <div className="kz-duel-card" onClick={(e) => e.stopPropagation()}>
        <span className="kz-label">{GAMES[d.game]} · банк {num(d.bet * 2)}</span>
        <div className="kz-duel-vs">
          {side('from')}
          <div className="kz-duel-mid">
            {d.game === 'coin' ? (
              <div className="kz-duel-coin" data-flip={!stage} data-side={r.side}>
                {stage ? (r.side === 'heads' ? <Bird size={30} /> : <b>M1</b>) : null}
              </div>
            ) : (
              <Swords size={30} className="kz-duel-swords" />
            )}
          </div>
          {side('to')}
        </div>
        <div className="kz-duel-verdict" data-show={Boolean(stage)} data-kind={draw ? 'push' : won ? 'win' : 'lose'}>
          {stage ? (draw ? 'Ничья, ставки вернулись' : won ? `Победа, +${num(r.prize - d.bet)}` : `Поражение, −${num(d.bet)}`) : 'Разыгрываем...'}
        </div>
        {stage ? (
          <button type="button" className="kz-go alt" onClick={onClose}>
            Закрыть
          </button>
        ) : null}
      </div>
    </div>
  );
}

export default function Duels({ live, me, bet, minBet, balance, betBox }) {
  const [game, setGame] = useState('coin');
  const [side, setSide] = useState('heads');
  const [hand, setHand] = useState('rock');
  const [to, setTo] = useState('');
  const [busy, setBusy] = useState(false);
  const [answer, setAnswer] = useState({}); // id вызова -> выбор в КНБ
  const { open = [], log = [] } = live.duels ?? {};
  const others = (live.online ?? []).filter((u) => u.id !== me.id);
  const fee = Math.round((live.rules?.duelFee ?? 0.05) * 100);

  async function create() {
    setBusy(true);
    await live.act('/michi/mp/duel/create', { bet, game, pick: game === 'coin' ? side : game === 'rps' ? hand : null, to: to || null });
    setBusy(false);
  }
  const accept = (d) => live.act('/michi/mp/duel/accept', { id: d.id, pick: d.game === 'rps' ? answer[d.id] ?? 'rock' : null });
  const cancel = (d) => live.act('/michi/mp/duel/cancel', { id: d.id });

  return (
    <div className="kz-game">
      <div className="kz-stage kz-duels-stage">
        <div className="kz-duels">
          <span className="kz-label">Открытые вызовы</span>
          {open.length === 0 && <p className="kz-empty">Вызовов пока нет. Брось свой: его увидят все на сайте.</p>}
          {open.map((d) => {
            const mineD = d.from.id === me.id;
            const forMe = !d.to || d.to.id === me.id;
            return (
              <div key={d.id} className="kz-duel" data-mine={mineD}>
                <Avatar src={d.from.avatar} name={d.from.name} size={36} />
                <div className="grow">
                  <b className="ellipsis">{d.from.name}</b>
                  <span className="faint">
                    {GAMES[d.game]}
                    {d.game === 'coin' && `, за ним ${SIDE[d.fromPick].toLowerCase()}`}
                    {d.to && ` · для ${d.to.id === me.id ? 'тебя' : d.to.name}`}
                  </span>
                </div>
                <b className="mono kz-duel-bet">{num(d.bet)}</b>
                {mineD ? (
                  <button type="button" className="kz-icon-btn" onClick={() => cancel(d)} aria-label="Отменить вызов">
                    <X size={16} />
                  </button>
                ) : forMe ? (
                  <div className="kz-duel-accept">
                    {d.game === 'rps' && <RpsPick value={answer[d.id] ?? 'rock'} onChange={(v) => setAnswer((a) => ({ ...a, [d.id]: v }))} />}
                    <button type="button" className="kz-go sm" disabled={d.bet > balance} onClick={() => accept(d)}>
                      <Swords size={16} /> Принять
                    </button>
                  </div>
                ) : (
                  <span className="faint">не тебе</span>
                )}
              </div>
            );
          })}
          {log.length > 0 && (
            <>
              <span className="kz-label" style={{ marginTop: 12 }}>
                Последние дуэли
              </span>
              {log.map((d) => {
                const w = d.result.winner ? d[d.result.winner] : null;
                return (
                  <div key={d.id} className="kz-duel past">
                    <Avatar src={d.from.avatar} name={d.from.name} size={24} />
                    <span className="faint">vs</span>
                    <Avatar src={d.to.avatar} name={d.to.name} size={24} />
                    <span className="grow ellipsis">{w ? `${w.name} забрал ${num(d.result.prize)}` : 'ничья'}</span>
                    <span className="faint">{GAMES[d.game]}</span>
                  </div>
                );
              })}
            </>
          )}
        </div>
      </div>

      <div className="kz-controls">
        <div className="kz-count">
          <span className="kz-label">Игра</span>
          <div className="kz-seg wrap">
            {Object.entries(GAMES).map(([k, v]) => (
              <button key={k} type="button" data-on={game === k} onClick={() => setGame(k)}>
                {k === 'dice' && <Dice5 size={15} />}
                {k === 'rps' ? 'КНБ' : v}
              </button>
            ))}
          </div>
        </div>
        {game === 'coin' && (
          <div className="kz-count">
            <span className="kz-label">Твоя сторона</span>
            <div className="kz-seg">
              {Object.entries(SIDE).map(([k, v]) => (
                <button key={k} type="button" data-on={side === k} onClick={() => setSide(k)}>
                  {v}
                </button>
              ))}
            </div>
          </div>
        )}
        {game === 'rps' && (
          <div className="kz-count">
            <span className="kz-label">Твой ход, соперник его не увидит</span>
            <RpsPick value={hand} onChange={setHand} />
          </div>
        )}
        <label className="kz-select">
          <span className="kz-label">Соперник</span>
          <select value={to} onChange={(e) => setTo(e.target.value)}>
            <option value="">Любой, кто примет</option>
            {others.map((u) => (
              <option key={u.id} value={u.id}>
                {u.name}
              </option>
            ))}
          </select>
        </label>
        {betBox}
        <button type="button" className="kz-go" disabled={busy || bet < minBet || bet > balance} onClick={create}>
          <Swords size={18} />
          Бросить вызов
        </button>
        <p className="kz-note">Победитель забирает банк минус {fee}%. Ничья возвращает ставки. Непринятый вызов через 10 минут возвращается.</p>
      </div>

      {live.duelShow && <DuelShow d={live.duelShow} me={me} onClose={live.closeDuel} />}
    </div>
  );
}
