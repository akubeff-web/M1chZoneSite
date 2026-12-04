import { useCallback, useEffect, useRef, useState } from 'react';
import { API_BASE, api } from '../../../api.js';

// Подписка на живое казино. Сервер шлёт снимки состояния, клиент их только показывает.
// at: момент получения снимка (performance.now), от него считаются таймеры и полёт ракеты
export function useLive({ onBalance, toast }) {
  const [s, setS] = useState({ status: 'connecting' });
  const [duelShow, setDuelShow] = useState(null);
  const cb = useRef({ onBalance, toast });
  cb.current = { onBalance, toast };

  useEffect(() => {
    const es = new EventSource(`${API_BASE}/api/michi/live`, { withCredentials: true });
    const stamp = (x) => (x ? { ...x, at: performance.now() } : x);
    const on = (name, fn) => es.addEventListener(name, (e) => fn(JSON.parse(e.data)));

    on('hello', (d) => {
      setS({ status: 'open', me: d.me, online: d.online, crash: stamp(d.crash), roulette: stamp(d.roulette), duels: d.duels, table: stamp(d.table), rules: d.rules });
      cb.current.onBalance(d.balance);
    });
    on('online', (d) => setS((x) => ({ ...x, online: d })));
    on('crash', (d) => setS((x) => ({ ...x, crash: stamp(d) })));
    on('roulette', (d) => setS((x) => ({ ...x, roulette: stamp(d) })));
    on('duels', (d) => setS((x) => ({ ...x, duels: d })));
    on('table', (d) => setS((x) => ({ ...x, table: stamp(d) })));
    on('balance', (d) => cb.current.onBalance(d.balance));
    on('notes', (list) => list.forEach((n) => cb.current.toast(n)));
    on('duel-result', (d) => setDuelShow(d));
    on('duel-invite', (d) => cb.current.toast(`${d.from.name} вызывает тебя на дуэль на ${d.bet.toLocaleString('ru-RU')}`));
    es.onopen = () => setS((x) => (x.status === 'open' ? x : { ...x, status: x.me ? 'open' : 'connecting' }));
    es.onerror = () => setS((x) => ({ ...x, status: 'reconnecting' }));
    return () => es.close();
  }, []);

  const act = useCallback(async (url, body) => {
    try {
      const data = await api.post(url, body);
      if (typeof data?.balance === 'number') cb.current.onBalance(data.balance);
      return data;
    } catch (e) {
      cb.current.toast(e.message, 'error');
      return null;
    }
  }, []);

  // Стол мог закрыться: после выхода снимок стола убираем сами
  const dropTable = useCallback(() => setS((x) => ({ ...x, table: null })), []);
  const setTable = useCallback((t) => setS((x) => ({ ...x, table: t ? { ...t, at: performance.now() } : null })), []);

  return { ...s, act, duelShow, closeDuel: () => setDuelShow(null), dropTable, setTable };
}

// Сколько осталось до конца фазы, мс
export const leftOf = (x) => (x ? Math.max(0, x.endsIn - (performance.now() - x.at)) : 0);
