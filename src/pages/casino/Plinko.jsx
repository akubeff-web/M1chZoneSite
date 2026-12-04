import { useRef, useState } from 'react';
import { CircleDot } from 'lucide-react';
import { multText, reduced } from './shared.jsx';

const RISKS = { low: 'Низкий', medium: 'Средний', high: 'Высокий' };
const TOP = 7;
const SPAN = 78;
const ROW_MS = 150;

// Оттенок лунки: чем дальше от центра и больше множитель, тем ярче; выигрышные с зелёным
function binTone(m) {
  if (m < 1) return { '--bin': `rgba(255,255,255,${0.06 + m * 0.08})`, '--bin-text': 'rgba(244,244,245,0.6)' };
  const k = Math.min(1, Math.log10(m + 1) / 2);
  return { '--bin': `rgba(${Math.round(60 + 70 * k)}, ${Math.round(150 + 60 * k)}, ${Math.round(95 + 40 * k)}, ${0.35 + 0.5 * k})`, '--bin-text': '#f4f4f5' };
}

export default function Plinko({ bet, balance, minBet, rules, busy, setBusy, play, settle, betBox }) {
  const [rows, setRows] = useState(12);
  const [risk, setRisk] = useState('medium');
  const [flying, setFlying] = useState(0);
  const boardRef = useRef(null);
  const table = rules.plinko[rows][risk];
  const sx = 100 / (rows + 2);
  const sy = SPAN / rows;
  const xAt = (rights, step) => 50 + ((2 * rights - step) * sx) / 2;

  async function drop() {
    setBusy(true);
    const sent = Date.now();
    const data = await play('/michi/plinko', { bet, rows, risk });
    if (!data) return setBusy(false);
    // Сервер принимает ставки не чаще раза в 1.2 с: держим кнопку, чтобы не ловить «Не так быстро»
    setTimeout(() => setBusy(false), Math.max(0, 1250 - (Date.now() - sent)));
    const r = data.result;
    setFlying((n) => n + 1);

    const board = boardRef.current;
    const ball = document.createElement('i');
    ball.className = 'kz-pball';
    board.appendChild(ball);

    const frames = [{ left: '50%', top: '0%' }];
    let rights = 0;
    for (let i = 0; i < r.rows; i++) {
      const y = TOP + i * sy;
      frames.push({ left: `${xAt(rights, i)}%`, top: `${y - 1.6}%`, easing: 'cubic-bezier(0.2, 0, 0.4, 1)' });
      const next = rights + r.path[i];
      frames.push({ left: `${(xAt(rights, i) + xAt(next, i + 1)) / 2}%`, top: `${y - sy * 0.3}%`, easing: 'cubic-bezier(0.5, 0, 0.9, 0.6)' });
      rights = next;
    }
    frames.push({ left: `${xAt(r.bin, r.rows)}%`, top: `${TOP + r.rows * sy + 3}%` });
    const offsets = frames.map((_, i) => i / (frames.length - 1));
    const dur = reduced() ? 300 : ROW_MS * r.rows + 350;

    // Подсвечиваем штырьки по мере пролёта
    rights = 0;
    for (let i = 0; i < r.rows; i++) {
      const peg = board.querySelector(`[data-peg="${i}-${rights + 1}"]`);
      const at = offsets[1 + i * 2] * dur;
      setTimeout(() => peg?.animate([{ transform: 'translate(-50%,-50%) scale(1.8)', background: '#fff', boxShadow: '0 0 10px #fff' }, {}], { duration: 300 }), at);
      rights += r.path[i];
    }

    // Вкладку могли переключить посреди полёта: анимация отменится, а итог всё равно засчитываем
    await ball.animate(frames.map((f, i) => ({ ...f, offset: offsets[i] })), { duration: dur, fill: 'forwards' }).finished.catch(() => {});
    ball.remove();
    board.querySelector(`[data-bin="${r.bin}"]`)?.animate(
      [{ transform: 'translate(-50%, 0)' }, { transform: 'translate(-50%, 7px)', filter: 'brightness(1.8)' }, { transform: 'translate(-50%, 0)' }],
      { duration: 320, easing: 'ease-out' },
    );
    settle({ bet, payout: r.payout, notes: r.notes, label: `Плинко ${multText(r.mult)}` });
    setFlying((n) => n - 1);
  }

  return (
    <div className="kz-game">
      <div className="kz-stage kz-plinko-stage">
        <div className="kz-plinko" ref={boardRef} key={`${rows}-${risk}`}>
          {Array.from({ length: rows }, (_, i) =>
            Array.from({ length: i + 3 }, (_, j) => (
              <i key={`${i}-${j}`} data-peg={`${i}-${j}`} className="kz-peg" style={{ left: `${50 + (j - (i + 2) / 2) * sx}%`, top: `${TOP + i * sy}%` }} />
            )),
          )}
          {table.map((m, k) => (
            <div key={k} data-bin={k} className="kz-bin mono" style={{ left: `${xAt(k, rows)}%`, width: `${sx - 0.8}%`, ...binTone(m) }}>
              {m >= 100 ? m : m >= 10 ? m : m.toFixed(m < 1 ? 2 : 1).replace(/\.0$/, '')}
            </div>
          ))}
        </div>
      </div>

      <div className="kz-controls">
        <div className="kz-count">
          <span className="kz-label">Ряды</span>
          <div className="kz-seg">
            {[8, 12, 16].map((n) => (
              <button key={n} type="button" data-on={rows === n} disabled={flying > 0} onClick={() => setRows(n)}>
                {n}
              </button>
            ))}
          </div>
        </div>
        <div className="kz-count">
          <span className="kz-label">Риск</span>
          <div className="kz-seg">
            {Object.entries(RISKS).map(([k, v]) => (
              <button key={k} type="button" data-on={risk === k} disabled={flying > 0} onClick={() => setRisk(k)}>
                {v}
              </button>
            ))}
          </div>
        </div>
        {betBox}
        <button type="button" className="kz-go" disabled={busy || bet < minBet || bet > balance} onClick={drop}>
          <CircleDot size={18} />
          Бросить шарик
        </button>
        <p className="kz-note">
          Края: {multText(table[0])}, центр: {multText(table[Math.floor(rows / 2)])}. Можно бросать несколько шариков подряд.
        </p>
      </div>
    </div>
  );
}
