import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from '../api.js';
import { Place, PLACE_IDS } from './GameLocations.jsx';
import '../pixel-ui.css';
import { useCloudTransition } from './CloudTransition.jsx';

const ASSET_V = 4; // сброс кэша браузера при смене карты
const MAP_RATIO = 16 / 9;
const MIN_ZOOM = 1.4; // относительно «чтобы закрыть весь экран»
const MAX_ZOOM = 4;

// Камера: карта больше экрана, тянется мышью, колесо приближает к курсору
function useCamera() {
  const [cam, setCam] = useState(null); // { zoom, x, y }
  const drag = useRef(null);

  const size = (zoom) => {
    const w = Math.max(window.innerWidth, window.innerHeight * MAP_RATIO) * zoom;
    return { w, h: w / MAP_RATIO };
  };
  const clamp = (zoom, x, y) => {
    const { w, h } = size(zoom);
    return { zoom, x: Math.min(0, Math.max(window.innerWidth - w, x)), y: Math.min(0, Math.max(window.innerHeight - h, y)) };
  };

  useEffect(() => {
    const { w, h } = size(1.8);
    setCam(clamp(1.8, (window.innerWidth - w) / 2, (window.innerHeight - h) / 2));
    const onResize = () => setCam((c) => (c ? clamp(c.zoom, c.x, c.y) : c));
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const onPointerDown = useCallback((e) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { px: e.clientX, py: e.clientY };
  }, []);
  const onPointerMove = useCallback((e) => {
    const d = drag.current;
    if (!d) return;
    if (e.buttons === 0) {
      drag.current = null; // кнопку отпустили вне окна: не «залипаем»
      return;
    }
    const dx = e.clientX - d.px, dy = e.clientY - d.py;
    d.px = e.clientX;
    d.py = e.clientY;
    setCam((c) => (c ? clamp(c.zoom, c.x + dx, c.y + dy) : c));
  }, []);
  const onPointerUp = useCallback(() => {
    drag.current = null;
  }, []);
  const onWheel = useCallback((e) => {
    setCam((c) => {
      if (!c) return c;
      const next = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, c.zoom * (e.deltaY < 0 ? 1.12 : 1 / 1.12)));
      const k = next / c.zoom;
      return clamp(next, e.clientX - (e.clientX - c.x) * k, e.clientY - (e.clientY - c.y) * k);
    });
  }, []);

  return { cam, size, handlers: { onPointerDown, onPointerMove, onPointerUp, onPointerCancel: onPointerUp, onLostPointerCapture: onPointerUp, onWheel } };
}

const MAP_PX = { w: 768, h: 432 }; // размер карты в игровых пикселях

const PLAYABLE = PLACE_IDS;
const LABELS = {
  ferma: 'Ферма',
  pochta: 'Почта',
  sarai: 'Майнинг',
  'kazino-soon': 'Казино',
  'zamok-klana-soon': 'Замок клана',
  'magazin-soon': 'Магазин',
  'zapravka-soon': 'Заправка',
};

// Анимированные слои поверх карты (птицы, туман, эффекты): кадры меняются по своему fps
function MapAnim() {
  const [layers, setLayers] = useState([]);
  const [t, setT] = useState(0);
  useEffect(() => {
    fetch(`/game/anim/anim.json?v=${ASSET_V}`)
      .then((r) => r.json())
      .then((j) => {
        setLayers(j.layers);
        j.layers.forEach((l) => l.frames.forEach((f) => (new Image().src = `/game/anim/${f}?v=${ASSET_V}`)));
      })
      .catch(() => {});
    const start = performance.now();
    const id = setInterval(() => setT(performance.now() - start), 1000 / 12);
    return () => clearInterval(id);
  }, []);
  return layers.map((l) => (
    <img key={l.id} className="game-anim" src={`/game/anim/${l.frames[Math.floor((t / 1000) * l.fps) % l.frames.length]}?v=${ASSET_V}`} alt="" draggable={false} />
  ));
}

const fmt = (n) => new Intl.NumberFormat('ru-RU').format(n);

export default function Game() {
  const [state, setState] = useState({ status: 'loading' });
  const [shown, setShown] = useState(false); // карта появляется после чёрного экрана
  const { cam, size, handlers } = useCamera();
  const [game, setGame] = useState(null);
  const [buildings, setBuildings] = useState([]);
  const [open, setOpenRaw] = useState(null); // id здания с открытой панелью
  const clouds = useCloudTransition();
  const setOpen = (id) => clouds.run(() => setOpenRaw(id));

  useEffect(() => {
    let alive = true;
    api
      .get('/game/access')
      .then((data) => alive && setState({ status: 'ok', ...data }))
      .catch((e) => alive && setState({ status: e.status === 403 ? 'denied' : 'error' }));
    const img = new Image();
    img.src = `/game/karta.png?v=${ASSET_V}`;
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    if (state.status !== 'ok') return undefined;
    const timer = setTimeout(() => setShown(true), 900);
    return () => clearTimeout(timer);
  }, [state.status]);

  useEffect(() => {
    if (state.status !== 'ok') return undefined;
    api.get('/game/state').then(setGame).catch(() => {});
    fetch(`/game/zdaniya.json?v=${ASSET_V}`)
      .then((r) => (r.ok ? r.json() : []))
      .then((j) => setBuildings((j.zdaniya ?? []).map((b) => ({ ...b, id: b.name, label: LABELS[b.name] ?? b.name }))))
      .catch(() => {});
    const id = setInterval(() => api.get('/game/state').then(setGame).catch(() => {}), 15000);
    return () => clearInterval(id);
  }, [state.status]);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key !== 'Escape') return;
      if (open) setOpen(null);
      else window.location.hash = '#/';
    };
    window.addEventListener('keydown', onKey);
    document.body.classList.add('in-game');
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.classList.remove('in-game');
    };
  }, [open]);

  if (state.status !== 'ok') {
    return (
      <div className="game game-black">
        {state.status === 'loading' ? (
          <span className="game-dot" />
        ) : (
          <div className="game-msg">
            <p>{state.status === 'denied' ? 'Игра доступна участникам игрового канала.' : 'Не удалось запустить игру. Попробуйте ещё раз.'}</p>
            <a className="game-pill" href="/#/">Назад</a>
          </div>
        )}
      </div>
    );
  }

  const { user } = state;
  const balance = game?.balance ?? state.balance;
  return (
    <div className="game">
      <div className="game-viewport" {...handlers}>
        {cam && (
          <div
            className="game-map"
            data-shown={shown}
            style={{ width: size(cam.zoom).w, height: size(cam.zoom).h, transform: `translate(${cam.x}px, ${cam.y}px)`, backgroundImage: `url(/game/karta.png?v=${ASSET_V})` }}
          >
            <MapAnim />
            {buildings
              .map((b) => (
                <button
                  key={b.id}
                  className="game-spot"
                  data-soon={!PLAYABLE.includes(b.id)}
                  style={{ left: `${(b.x / MAP_PX.w) * 100}%`, top: `${(b.y / MAP_PX.h) * 100}%`, width: `${(b.w / MAP_PX.w) * 100}%`, height: `${(b.h / MAP_PX.h) * 100}%` }}
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={() => PLAYABLE.includes(b.id) && setOpen(b.id)}
                >
                  <span>{b.label}</span>
                </button>
              ))}
          </div>
        )}
      </div>
      {open && game && <Place key={open} id={open} game={game} setGame={setGame} onBack={() => setOpen(null)} transition={clouds.run} />}
      {clouds.overlay}
      <div className="game-hud" data-shown={shown}>
        <a className="px-avatar px-avatar--server" href="/#/" title="Выйти из игры (Esc)">
          <img src="/logo.webp" alt="M1" />
        </a>
        <span className="px-pill game-brand">M1ch zone</span>
        <span className="game-spacer" />
        <div className="game-right">
          <span className="px-avatar">
            <img src={user.avatar} alt="" />
          </span>
          <span className="px-pill">{user.name}</span>
          <span className="px-pill px-pill--money">
            <i className="px-coin px-coin--24 px-coin--spin" />
            {fmt(balance)}
          </span>
        </div>
      </div>
    </div>
  );
}
