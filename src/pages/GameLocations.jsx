import { useEffect, useState } from 'react';
import { api } from '../api.js';
import CasinoPanel from './CasinoPanel.jsx';

// Сцены зданий: поляна снаружи → дверь → интерьер. Все сцены 320x180 игровых пикселей,
// зоны клика и спрайты позиционируются в процентах сцены.
const V = 2; // сброс кэша при замене картинок
const SW = 320;
const SH = 180;
const PL = '/game/pl';
const CROP_FILES = { wheat: 'pshenitsa', carrot: 'morkov', pumpkin: 'tykva' };
const BARN_SPRITES = { wheat: 'yashchik-pshenitsa', carrot: 'yashchik-morkov', pumpkin: 'tykvy-gorka' };

const box = (r) => ({ left: `${(r.x / SW) * 100}%`, top: `${(r.y / SH) * 100}%`, width: `${(r.w / SW) * 100}%`, height: `${(r.h / SH) * 100}%` });
const fmtTime = (ms) => {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};
const levelOf = (n) => (n >= 10 ? 3 : n >= 4 ? 2 : 1);

function useNow(step = 500) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), step);
    return () => clearInterval(id);
  }, [step]);
  return now;
}

// Кадры анимации фона (замок: флаги и факелы)
function useFrame(count, fps) {
  const [f, setF] = useState(0);
  useEffect(() => {
    if (count < 2) return undefined;
    const id = setInterval(() => setF((x) => (x + 1) % count), 1000 / fps);
    return () => clearInterval(id);
  }, [count, fps]);
  return f;
}

function Scene({ bg, frames, fps = 5, zones = [], children, bottom, title, onBack, toast }) {
  const f = useFrame(frames?.length ?? 0, fps);
  const src = frames ? frames[f] : bg;
  return (
    <div className="loc" onPointerDown={(e) => e.stopPropagation()} onWheel={(e) => e.stopPropagation()}>
      <div className="loc-stage">
        <img className="loc-bg" src={`${src}?v=${V}`} alt="" draggable={false} />
        {children}
        {zones.map((z) => (
          <button key={z.id} className="loc-zone" style={box(z)} onClick={z.onClick} data-hot={z.hot || undefined}>
            <span>{z.label}</span>
          </button>
        ))}
      </div>
      <button className="px-btn px-btn--wood loc-back" onClick={onBack}>
        <i className="px-icon px-icon--back" /> Назад
      </button>
      <span className="px-pill loc-title">{title}</span>
      {toast && <span className="px-pill loc-toast">{toast}</span>}
      {bottom && <div className="px-panel loc-bottom">{bottom}</div>}
    </div>
  );
}

function useActions(setGame) {
  const [toast, setToast] = useState('');
  const say = (text) => {
    setToast(text);
    clearTimeout(say.t);
    say.t = setTimeout(() => setToast(''), 2800);
  };
  const run = async (url, body, ok) => {
    try {
      setGame(await api.post(url, body));
      if (ok) say(ok);
    } catch (e) {
      say(e.message);
    }
  };
  return { toast, say, run };
}

const soon = (say, what) => () => say(`${what}: скоро`);
const stageOf = (p) => (p >= 1 ? 4 : p >= 0.66 ? 3 : p >= 0.33 ? 2 : 1);

/* ---------------- Ферма и амбар ---------------- */
function Farm({ game, setGame, go, inside, onBack }) {
  const now = useNow();
  const [crop, setCrop] = useState('wheat');
  const { toast, say, run } = useActions(setGame);
  const [beds, setBeds] = useState(null);
  useEffect(() => {
    fetch(`/game/loc/lokacii.json?v=${V}`).then((r) => r.json()).then((j) => setBeds(j.ferma.beds)).catch(() => {});
  }, []);
  const stock = game.stock;
  const cropBar = (
    <>
      {Object.entries(game.crops).map(([id, c]) => (
        <button key={id} className={`px-btn ${crop === id ? 'px-btn--green' : 'px-btn--wood'}`} onClick={() => setCrop(id)}>
          <i className="px-icon px-icon--plant" /> {c.name} {c.seedCost}
        </button>
      ))}
    </>
  );

  if (inside) {
    return (
      <Scene
        bg={`${PL}/ambar/ambar-interer.png`}
        title="Амбар"
        onBack={() => go(false)}
        toast={toast}
        bottom={cropBar}
        zones={[
          { id: 'semena', x: 98, y: 48, w: 44, h: 84, label: 'Семена', onClick: () => say('Выберите семена внизу и сажайте на грядках') },
          {
            id: 'sklad',
            x: 186,
            y: 52,
            w: 80,
            h: 102,
            label: 'Склад',
            onClick: () => say(Object.entries(stock).filter(([, n]) => n > 0).map(([id, n]) => `${game.crops[id].name} ${n}`).join(', ') || 'Склад пуст'),
          },
          { id: 'instrumenty', x: 264, y: 50, w: 56, h: 92, label: 'Инструменты', onClick: soon(say, 'Улучшения') },
          { id: 'exit', x: 138, y: 52, w: 45, h: 74, label: 'Выйти', onClick: () => go(false) },
        ]}
      >
        {[
          ['wheat', 194],
          ['carrot', 221],
          ['pumpkin', 248],
        ].map(([id, x]) =>
          stock[id] > 0 ? (
            <img key={id} className="loc-sprite" style={box({ x, y: 123, w: 24, h: 24 })} src={`${PL}/ambar/${BARN_SPRITES[id]}-${levelOf(stock[id])}.png?v=${V}`} alt="" />
          ) : null,
        )}
      </Scene>
    );
  }

  return (
    <Scene
      bg="/game/loc/lokaciya-ferma.png"
      title="Ферма"
      onBack={onBack}
      toast={toast}
      bottom={cropBar}
      zones={[{ id: 'door', x: 146, y: 68, w: 28, h: 26, label: 'В амбар', onClick: () => go(true) }]}
    >
      {beds?.map((b) => {
        const pl = game.plots[b.id];
        const total = pl ? game.crops[pl.crop].growMs : 1;
        const progress = pl ? (now - pl.plantedAt) / total : 0;
        const ready = pl && progress >= 1;
        return (
          <button
            key={b.id}
            className="loc-bed"
            data-state={!pl ? 'empty' : ready ? 'ready' : 'grow'}
            style={box(b)}
            onClick={() => (!pl ? run('/game/farm/plant', { plot: b.id, crop }) : ready ? run('/game/farm/harvest', { plot: b.id }, 'Урожай на складе') : undefined)}
          >
            {pl && <img src={`/game/loc/${CROP_FILES[pl.crop]}-${stageOf(progress)}.png?v=1`} alt="" draggable={false} />}
            <span>{!pl ? 'Посадить' : ready ? 'Собрать' : fmtTime(pl.plantedAt + total - now)}</span>
          </button>
        );
      })}
    </Scene>
  );
}

/* ---------------- Почта ---------------- */
function Post({ game, setGame, go, inside, onBack }) {
  const now = useNow(400);
  const { toast, say, run } = useActions(setGame);
  const stockCount = Object.values(game.stock).reduce((a, n) => a + n, 0);
  const ready = game.shipments.filter((s) => s.readyAt <= now);
  const pending = game.shipments.filter((s) => s.readyAt > now);
  const readySum = ready.reduce((a, s) => a + s.payout, 0);
  const send = () => run('/game/post/send', undefined, 'Грузовик увёз урожай, деньги через 2 минуты');
  const collect = () => run('/game/post/collect', undefined, 'Деньги зачислены');
  const bottom = (
    <>
      <button className="px-btn px-btn--green" disabled={!stockCount} onClick={send}>
        <i className="px-icon px-icon--truck" /> Отправить ({stockCount})
      </button>
      <button className="px-btn px-btn--green" disabled={!ready.length} onClick={collect}>
        <i className="px-icon px-icon--sell" /> Забрать {readySum || ''}
      </button>
      {pending.map((s) => (
        <span key={s.id} className="px-pill">
          <i className="px-icon px-icon--clock" /> {fmtTime(s.readyAt - now)} · {s.payout}
        </span>
      ))}
    </>
  );

  if (inside) {
    const pile = stockCount >= 10 ? ['mnogo', 215, 116, 42, 30] : stockCount >= 4 ? ['sredne', 220, 124, 32, 22] : stockCount > 0 ? ['malo', 225, 132, 22, 14] : null;
    const blink = ready.length && Math.floor(now / 400) % 2;
    return (
      <Scene
        bg={`${PL}/pochta/pochta-interer.png`}
        title="Почта"
        onBack={() => go(false)}
        toast={toast}
        bottom={bottom}
        zones={[
          { id: 'kassa', x: 87, y: 77, w: 55, h: 43, label: 'Касса: забрать деньги', onClick: collect, hot: ready.length > 0 },
          { id: 'otpravka', x: 212, y: 100, w: 60, h: 56, label: 'Отправить урожай', onClick: send, hot: stockCount > 0 },
          { id: 'doska', x: 200, y: 16, w: 72, h: 46, label: 'Посылки', onClick: () => say(pending.length ? `В пути: ${pending.length}` : ready.length ? 'Деньги ждут на кассе' : 'Посылок нет') },
          { id: 'exit', x: 6, y: 32, w: 36, h: 80, label: 'Выйти', onClick: () => go(false) },
        ]}
      >
        {pile && <img className="loc-sprite" style={box({ x: pile[1], y: pile[2], w: pile[3], h: pile[4] })} src={`${PL}/pochta/posylki-${pile[0]}.png?v=${V}`} alt="" />}
        {ready.length > 0 && <img className="loc-sprite" style={box({ x: 84, y: 75, w: 17, h: 15 })} src={`${PL}/pochta/lampa-dengi-${blink ? 2 : 1}.png?v=${V}`} alt="" />}
      </Scene>
    );
  }

  const here = stockCount > 0 || ready.length > 0;
  return (
    <Scene
      bg="/game/loc/lokaciya-pochta.png"
      title="Почта"
      onBack={onBack}
      toast={toast}
      bottom={bottom}
      zones={[{ id: 'door', x: 101, y: 72, w: 32, h: 34, label: 'Войти', onClick: () => go(true) }]}
    >
      {here && <img className="loc-sprite loc-van" style={box({ x: 192, y: 114, w: 58, h: 26 })} src="/game/loc/furgon.png?v=1" alt="" onClick={stockCount ? send : collect} />}
    </Scene>
  );
}

/* ---------------- Казино ---------------- */
function Casino({ game, setGame, go, inside, onBack }) {
  const { toast, say } = useActions(setGame);
  const [tab, setTab] = useState(null);
  if (!inside) {
    return (
      <Scene bg={`${PL}/kazino/kazino-lokaciya.png`} title="Казино" onBack={onBack} toast={toast} zones={[{ id: 'door', x: 144, y: 68, w: 32, h: 42, label: 'Войти', onClick: () => go(true) }]} />
    );
  }
  const game4 = (id, label, r) => ({ id, label, ...r, onClick: () => setTab(id) });
  return (
    <>
      <Scene
        bg={`${PL}/kazino/kazino-interer.png`}
        title="Казино"
        onBack={() => go(false)}
        toast={toast}
        zones={[
          game4('slots', 'Слоты', { x: 104, y: 26, w: 112, h: 64 }),
          game4('roulette', 'Рулетка', { x: 10, y: 98, w: 120, h: 60 }),
          game4('blackjack', 'Блэкджек', { x: 190, y: 98, w: 120, h: 60 }),
          game4('coin', 'Монетка', { x: 140, y: 92, w: 40, h: 60 }),
          { id: 'cash', x: 222, y: 10, w: 94, h: 80, label: 'Касса', onClick: soon(say, 'Обмен') },
          { id: 'bar', x: 4, y: 12, w: 94, h: 82, label: 'Бар', onClick: soon(say, 'Бар') },
          { id: 'exit', x: 132, y: 160, w: 56, h: 20, label: 'Выйти', onClick: () => go(false) },
        ]}
      />
      {tab && <CasinoPanel key={tab} initialTab={tab} game={game} setGame={setGame} onClose={() => setTab(null)} />}
    </>
  );
}

/* ---------------- Здания «скоро»: поляна и интерьер уже есть, механики позже ---------------- */
const SIMPLE = {
  sarai: {
    title: 'Майнинг-сарай',
    outside: { bg: `${PL}/mayning/mayning-lokaciya-1.png`, door: { x: 140, y: 72, w: 32, h: 34 } },
    inside: {
      bg: `${PL}/mayning/mayning-interer-1.png`,
      zones: [
        { id: 'panel', x: 16, y: 56, w: 26, h: 34, label: 'Щиток: сбор монет', what: 'Майнинг' },
        { id: 's1', x: 100, y: 100, w: 30, h: 53, label: 'Слот 1: купить стойку', what: 'Стойки' },
        { id: 's2', x: 150, y: 100, w: 30, h: 53, label: 'Слот 2: купить стойку', what: 'Стойки' },
      ],
      exit: { x: 264, y: 50, w: 34, h: 60 },
      sprites: [
        { src: `${PL}/mayning/stoyka-0.png`, x: 100, y: 100, w: 30, h: 53 },
        { src: `${PL}/mayning/stoyka-0.png`, x: 150, y: 100, w: 30, h: 53 },
      ],
    },
  },
  'magazin-soon': {
    title: 'Магазин',
    outside: { bg: `${PL}/magazin/lokaciya-magazin.png`, door: { x: 124, y: 70, w: 32, h: 38 } },
    inside: {
      bg: `${PL}/magazin/interer-magazin.png`,
      zones: [
        { id: 'gpu', x: 148, y: 28, w: 70, h: 78, label: 'Видеокарты', what: 'Видеокарты' },
        { id: 'rack', x: 222, y: 14, w: 92, h: 94, label: 'Стойки', what: 'Стойки' },
        { id: 'semena', x: 10, y: 118, w: 112, h: 44, label: 'Семена', what: 'Семена в магазине' },
        { id: 'kassa', x: 194, y: 96, w: 118, h: 72, label: 'Касса', what: 'Касса' },
      ],
      exit: { x: 8, y: 46, w: 32, h: 60 },
    },
  },
  'zapravka-soon': {
    title: 'Заправка',
    outside: { bg: `${PL}/zapravka/lokaciya-zapravka.png`, door: { x: 228, y: 82, w: 20, h: 26 }, extra: [{ id: 'kolonka', x: 88, y: 74, w: 112, h: 39, label: 'Колонки', what: 'Топливо' }] },
    inside: {
      bg: `${PL}/zapravka/interer-zapravka.png`,
      zones: [
        { id: 'kanistra', x: 10, y: 110, w: 100, h: 56, label: 'Канистры', what: 'Канистры' },
        { id: 'holodilnik', x: 214, y: 20, w: 96, h: 88, label: 'Холодильник', what: 'Напитки' },
        { id: 'kassa', x: 186, y: 96, w: 126, h: 72, label: 'Касса', what: 'Касса' },
      ],
      exit: { x: 8, y: 46, w: 32, h: 60 },
    },
  },
  'zamok-klana-soon': {
    title: 'Замок клана',
    outside: { frames: [1, 2, 3, 4].map((n) => `${PL}/zamok/lokaciya-zamok-kadr-${n}.png`), door: { x: 146, y: 64, w: 28, h: 48 } },
    inside: {
      frames: [1, 2, 3, 4].map((n) => `${PL}/zamok/tronnyi-zal-kadr-${n}.png`),
      zones: [
        { id: 'kazna', x: 248, y: 98, w: 42, h: 34, label: 'Казна клана', what: 'Казна' },
        { id: 'doska', x: 234, y: 8, w: 70, h: 62, label: 'Состав клана', what: 'Состав клана' },
      ],
      exit: { x: 8, y: 24, w: 28, h: 70 },
      sprites: [{ src: `${PL}/zamok/sunduk-pustoi.png`, x: 250, y: 100, w: 38, h: 32 }],
    },
  },
};

function Simple({ id, setGame, go, inside, onBack }) {
  const cfg = SIMPLE[id];
  const { toast, say } = useActions(setGame);
  const side = inside ? cfg.inside : cfg.outside;
  const zones = inside
    ? [...cfg.inside.zones.map((z) => ({ ...z, onClick: soon(say, z.what) })), { id: 'exit', ...cfg.inside.exit, label: 'Выйти', onClick: () => go(false) }]
    : [{ id: 'door', ...cfg.outside.door, label: 'Войти', onClick: () => go(true) }, ...(cfg.outside.extra ?? []).map((z) => ({ ...z, onClick: soon(say, z.what) }))];
  return (
    <Scene bg={side.bg} frames={side.frames} title={cfg.title} onBack={inside ? () => go(false) : onBack} toast={toast} zones={zones}>
      {side.sprites?.map((s, i) => (
        <img key={i} className="loc-sprite" style={box(s)} src={`${s.src}?v=${V}`} alt="" />
      ))}
    </Scene>
  );
}

// Здание: снаружи или внутри; вход и выход идут через облака (transition)
export function Place({ id, game, setGame, onBack, transition }) {
  const [inside, setInside] = useState(false);
  const go = (v) => transition(() => setInside(v));
  const props = { game, setGame, go, inside, onBack };
  if (id === 'ferma') return <Farm {...props} />;
  if (id === 'pochta') return <Post {...props} />;
  if (id === 'kazino-soon') return <Casino {...props} />;
  if (SIMPLE[id]) return <Simple id={id} {...props} />;
  return null;
}

export const PLACE_IDS = ['ferma', 'pochta', 'kazino-soon', ...Object.keys(SIMPLE)];
