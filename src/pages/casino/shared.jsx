import { useEffect, useRef, useState } from 'react';
import { Minus, Plus } from 'lucide-react';

export const num = (n) => Math.round(n).toLocaleString('ru-RU');
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export const multText = (m) => `x${Number(m).toFixed(2).replace(/\.?0+$/, '')}`;
export const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export function plural(n) {
  const a = Math.abs(n) % 100;
  const b = a % 10;
  if (a > 10 && a < 20) return 'мичей';
  if (b === 1) return 'мич';
  if (b >= 2 && b <= 4) return 'мича';
  return 'мичей';
}

// Плавно докручивает число к новому значению: баланс не прыгает, а «пересчитывается»
export function useCountUp(value, ms = 700) {
  const [shown, setShown] = useState(value);
  const from = useRef(value);
  useEffect(() => {
    const start = performance.now();
    const a = from.current;
    if (a === value) return undefined;
    let raf;
    const step = (t) => {
      const k = Math.min(1, (t - start) / ms);
      const v = a + (value - a) * (1 - (1 - k) ** 3);
      from.current = v;
      setShown(v);
      if (k < 1) raf = requestAnimationFrame(step);
      else from.current = value;
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [value, ms]);
  return shown;
}

// Ставка: поле, шаги, половина, удвоение, весь баланс
export function BetBox({ bet, setBet, balance, minBet, disabled }) {
  const [text, setText] = useState(String(bet));
  useEffect(() => setText(String(bet)), [bet]);
  const clamp = (v) => Math.max(minBet, Math.floor(Number(v) || minBet));
  const commit = (v) => setBet(clamp(v));
  const step = Math.max(10, 10 ** Math.max(1, String(bet).length - 2));
  const over = bet > balance;

  return (
    <div className="kz-bet" data-over={over}>
      <div className="kz-bet-top">
        <span className="kz-label">Ставка</span>
        {over && <span className="kz-label bad">больше баланса</span>}
      </div>
      <div className="kz-bet-field">
        <button type="button" className="kz-step" disabled={disabled || bet <= minBet} onClick={() => commit(bet - step)} aria-label="Меньше">
          <Minus size={16} />
        </button>
        <input
          inputMode="numeric"
          value={text}
          disabled={disabled}
          onChange={(e) => setText(e.target.value.replace(/\D/g, '').slice(0, 13))}
          onBlur={() => commit(text)}
          onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
          aria-label="Ставка"
        />
        <button type="button" className="kz-step" disabled={disabled} onClick={() => commit(bet + step)} aria-label="Больше">
          <Plus size={16} />
        </button>
      </div>
      <div className="kz-bet-quick">
        <button type="button" disabled={disabled} onClick={() => commit(bet / 2)}>½</button>
        <button type="button" disabled={disabled} onClick={() => commit(bet * 2)}>×2</button>
        <button type="button" disabled={disabled} onClick={() => commit(minBet)}>мин</button>
        <button type="button" disabled={disabled || balance < minBet} onClick={() => commit(balance)}>всё</button>
      </div>
    </div>
  );
}

// Вспышка частиц из точки: только на заметных выигрышах
export function burst(host, { count = 28, strong = false } = {}) {
  if (!host || reduced()) return;
  const box = host.getBoundingClientRect();
  for (let i = 0; i < count; i++) {
    const p = document.createElement('i');
    p.className = 'kz-spark';
    const size = 4 + Math.random() * (strong ? 7 : 4);
    p.style.width = `${size}px`;
    p.style.height = `${size * (Math.random() < 0.5 ? 1 : 2.2)}px`;
    p.style.left = `${box.width / 2}px`;
    p.style.top = `${box.height / 2}px`;
    host.appendChild(p);
    const ang = Math.random() * Math.PI * 2;
    const dist = (strong ? 160 : 100) + Math.random() * (strong ? 180 : 90);
    const dx = Math.cos(ang) * dist;
    const dy = Math.sin(ang) * dist - 40;
    const rot = (Math.random() - 0.5) * 720;
    p.animate(
      [
        { transform: 'translate(-50%, -50%) scale(0.4) rotate(0deg)', opacity: 1 },
        { transform: `translate(calc(-50% + ${dx * 0.7}px), calc(-50% + ${dy * 0.7}px)) scale(1) rotate(${rot / 2}deg)`, opacity: 1, offset: 0.55 },
        { transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy + 120}px)) scale(0.8) rotate(${rot}deg)`, opacity: 0 },
      ],
      { duration: 1100 + Math.random() * 500, easing: 'cubic-bezier(0.2, 0.7, 0.3, 1)' },
    ).onfinish = () => p.remove();
  }
}
