import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, Search, X } from 'lucide-react';
import { api } from '../api.js';

const SEARCH_FROM = 8;

export function Avatar({ src, name = '?', size = 32 }) {
  const [failed, setFailed] = useState(false);
  const style = { width: size, height: size, borderRadius: Math.round(size * 0.32), fontSize: size * 0.4 };
  if (!src || failed) {
    return (
      <span className="gicon" style={style} aria-hidden="true">
        {name.trim().slice(0, 1).toUpperCase()}
      </span>
    );
  }
  return <img className="gicon" style={style} src={src} alt="" referrerPolicy="no-referrer" onError={() => setFailed(true)} />;
}

function useOutside(ref, open, close) {
  useEffect(() => {
    if (!open) return undefined;
    const onDown = (e) => !ref.current?.contains(e.target) && close();
    const onKey = (e) => e.key === 'Escape' && close();
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [ref, open, close]);
}

// Свой выпадающий список вместо системного <select>
export function Select({ label, value, onChange, options, placeholder = 'Не выбрано' }) {
  const labelId = useId();
  const wrap = useRef(null);
  const search = useRef(null);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const close = useCallback(() => {
    setOpen(false);
    setQuery('');
  }, []);
  useOutside(wrap, open, close);

  const items = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = q ? options.filter((o) => o.label.toLowerCase().includes(q)) : options;
    return [{ id: null, label: placeholder, empty: true }, ...list];
  }, [options, query, placeholder]);
  const selected = options.find((o) => o.id === value);

  useEffect(() => {
    if (!open) return;
    setActive(Math.max(0, items.findIndex((o) => o.id === value)));
    search.current?.focus();
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  const pick = (o) => {
    if (o.disabled) return;
    onChange(o.id);
    close();
  };

  const onKey = (e) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      if (!open) return setOpen(true);
      setActive((a) => (a + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length);
    } else if (e.key === 'Enter' && open) {
      e.preventDefault();
      if (items[active]) pick(items[active]);
    }
  };

  return (
    <div className="field" ref={wrap} onKeyDown={onKey}>
      <span className="label" id={labelId}>{label}</span>
      <div className="dd">
        <button
          type="button"
          className="dd-btn"
          aria-haspopup="listbox"
          aria-expanded={open}
          aria-labelledby={labelId}
          data-open={open}
          onClick={() => (open ? close() : setOpen(true))}
        >
          <span className={`ellipsis ${selected ? '' : 'faint'}`}>{selected?.label ?? placeholder}</span>
          <ChevronDown className="icon dd-chev" size={16} />
        </button>
        {open && (
          <div className="dd-pop">
            {options.length > SEARCH_FROM && (
              <div className="dd-search">
                <Search className="icon" size={14} />
                <input
                  ref={search}
                  value={query}
                  onChange={(e) => {
                    setQuery(e.target.value);
                    setActive(1);
                  }}
                  placeholder="Поиск"
                  aria-label="Поиск"
                />
              </div>
            )}
            <div className="dd-list" role="listbox" aria-labelledby={labelId}>
              {items.map((o, i) => (
                <button
                  type="button"
                  role="option"
                  key={o.id ?? 'none'}
                  aria-selected={o.id === value}
                  disabled={o.disabled}
                  data-active={i === active}
                  className={`dd-opt ${o.empty ? 'faint' : ''}`}
                  onMouseEnter={() => setActive(i)}
                  onClick={() => pick(o)}
                >
                  <span className="ellipsis">{o.label}</span>
                  {o.id === value && <Check className="icon" size={14} />}
                </button>
              ))}
              {items.length === 1 && query && <div className="dd-none faint">Ничего не найдено</div>}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

// Выбор нескольких каналов галочками
export function MultiPick({ label, values, onChange, options }) {
  const [query, setQuery] = useState('');
  const q = query.trim().toLowerCase();
  const shown = q ? options.filter((o) => o.label.toLowerCase().includes(q)) : options;
  const toggle = (id) => onChange(values.includes(id) ? values.filter((v) => v !== id) : [...values, id]);

  return (
    <div className="field">
      <span className="label">{label}</span>
      <div className="mp">
        <div className="dd-search">
          <Search className="icon" size={14} />
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Поиск канала" aria-label="Поиск канала" />
        </div>
        <div className="dd-list" role="listbox" aria-multiselectable="true">
          {shown.map((o) => (
            <button
              type="button"
              role="option"
              key={o.id}
              aria-selected={values.includes(o.id)}
              className="dd-opt"
              onClick={() => toggle(o.id)}
            >
              <span className="mp-box" data-on={values.includes(o.id)}>
                {values.includes(o.id) && <Check className="icon" size={12} />}
              </span>
              <span className="ellipsis">{o.label}</span>
            </button>
          ))}
          {shown.length === 0 && <div className="dd-none faint">Ничего не найдено</div>}
        </div>
      </div>
    </div>
  );
}

const DEBOUNCE_MS = 250;

// Поиск участника сервера по нику
export function MemberPicker({ gid, onPick, label = 'Участник', exclude = [] }) {
  const wrap = useRef(null);
  const [query, setQuery] = useState('');
  const [results, setResults] = useState([]);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const close = useCallback(() => setOpen(false), []);
  useOutside(wrap, open, close);

  useEffect(() => {
    const q = query.trim();
    if (!q) {
      setResults([]);
      return undefined;
    }
    let alive = true;
    setLoading(true);
    const t = setTimeout(() => {
      api
        .get(`/guilds/${gid}/members?q=${encodeURIComponent(q)}`)
        .then((r) => alive && setResults(r))
        .catch(() => alive && setResults([]))
        .finally(() => alive && setLoading(false));
    }, DEBOUNCE_MS);
    return () => {
      alive = false;
      clearTimeout(t);
    };
  }, [gid, query]);

  const list = results.filter((m) => !exclude.includes(m.id));

  return (
    <div className="field" ref={wrap}>
      <span className="label">{label}</span>
      <div className="dd">
        <div className="dd-search solo">
          <Search className="icon" size={14} />
          <input
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setOpen(true);
            }}
            onFocus={() => setOpen(true)}
            placeholder="Начни вводить ник"
            aria-label={label}
          />
          {query && (
            <button type="button" className="dd-x" aria-label="Очистить" onClick={() => setQuery('')}>
              <X className="icon" size={14} />
            </button>
          )}
        </div>
        {open && query.trim() && (
          <div className="dd-pop">
            <div className="dd-list">
              {list.map((m) => (
                <button
                  type="button"
                  key={m.id}
                  className="dd-opt member"
                  onClick={() => {
                    onPick(m);
                    setQuery('');
                    setResults([]);
                    close();
                  }}
                >
                  <Avatar src={m.avatar} name={m.name} size={26} />
                  <span className="ellipsis">{m.name}</span>
                  <span className="faint ellipsis">{m.tag}</span>
                </button>
              ))}
              {!list.length && <div className="dd-none faint">{loading ? 'Ищу…' : 'Никого не нашёл'}</div>}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
