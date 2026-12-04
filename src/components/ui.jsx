import { createContext, useCallback, useContext, useEffect, useId, useMemo, useRef, useState } from 'react';
import { Check, CircleAlert, Loader, RotateCw, X } from 'lucide-react';

export { Avatar, MemberPicker, MultiPick, Select } from './Dropdown.jsx';

export function Button({ variant, size, icon: Icon, busy, children, className = '', ...rest }) {
  const cls = ['btn', variant, size, !children && 'icon-only', className].filter(Boolean).join(' ');
  return (
    <button className={cls} disabled={busy || rest.disabled} {...rest}>
      {busy ? <Loader className="icon spin" size={16} /> : Icon && <Icon className="icon" size={16} />}
      {children}
    </button>
  );
}

export function Switch({ checked, onChange, label, disabled }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      className="switch"
      onClick={() => onChange(!checked)}
    />
  );
}

export function Toggle({ label, hint, checked, onChange }) {
  return (
    <div className="toggle-row">
      <div>
        <div>{label}</div>
        {hint && <div className="faint">{hint}</div>}
      </div>
      <Switch checked={checked} onChange={onChange} label={label} />
    </div>
  );
}

export function Field({ label, children }) {
  const id = useId();
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      {typeof children === 'function' ? children(id) : children}
    </div>
  );
}

export function Tile({ icon: Icon, title, aside, span = '', className = '', children, onSave, dirty, saving }) {
  return (
    <section className={`tile ${span} ${className}`}>
      {title && (
        <div className="tile-head">
          {Icon && (
            <span className="ico">
              <Icon className="icon" size={16} />
            </span>
          )}
          <h3>{title}</h3>
          {aside}
        </div>
      )}
      {children}
      {onSave && (
        <div className="tile-foot">
          {dirty && <span className="faint" style={{ marginRight: 'auto', alignSelf: 'center' }}>Есть несохранённые изменения</span>}
          <Button variant="primary" size="sm" icon={Check} busy={saving} disabled={!dirty} onClick={onSave}>
            Сохранить
          </Button>
        </div>
      )}
    </section>
  );
}

export function GuildIcon({ guild, size = 40 }) {
  const style = { width: size, height: size, borderRadius: Math.round(size * 0.3), fontSize: size * 0.36 };
  if (guild.icon) return <img className="gicon" style={style} src={guild.icon} alt="" />;
  const initials = guild.name
    .split(/\s+/)
    .map((w) => w[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();
  return (
    <div className="gicon" style={style} aria-hidden="true">
      {initials}
    </div>
  );
}

export function Modal({ title, onClose, children }) {
  const ref = useRef(null);
  useEffect(() => {
    const prev = document.activeElement;
    ref.current?.focus();
    const onKey = (e) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      prev?.focus?.();
    };
  }, [onClose]);

  return (
    <div className="scrim" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal" role="dialog" aria-modal="true" aria-label={title} tabIndex={-1} ref={ref}>
        <div className="row between">
          <h2>{title}</h2>
          <Button variant="ghost" size="sm" icon={X} aria-label="Закрыть" onClick={onClose} />
        </div>
        {children}
      </div>
    </div>
  );
}

const ToastCtx = createContext(() => {});
export const useToast = () => useContext(ToastCtx);

export function ToastProvider({ children }) {
  const [items, setItems] = useState([]);
  const push = useCallback((text, kind = 'ok') => {
    const id = crypto.randomUUID();
    setItems((s) => [...s, { id, text, kind }]);
    setTimeout(() => setItems((s) => s.filter((t) => t.id !== id)), kind === 'error' ? 6000 : 3500);
  }, []);
  const value = useMemo(() => push, [push]);
  return (
    <ToastCtx.Provider value={value}>
      {children}
      <div className="toasts" role="status" aria-live="polite">
        {items.map((t) => (
          <div key={t.id} className={`toast ${t.kind}`}>
            {t.kind === 'error' ? <CircleAlert className="icon" size={18} /> : <Check className="icon" size={18} />}
            {t.text}
          </div>
        ))}
      </div>
    </ToastCtx.Provider>
  );
}

// Черновик формы: сравнение с серверным значением определяет, активна ли кнопка «Сохранить»
export function useDraft(source) {
  const [draft, setDraft] = useState(source);
  const key = JSON.stringify(source);
  useEffect(() => setDraft(source), [key]); // eslint-disable-line react-hooks/exhaustive-deps
  const dirty = JSON.stringify(draft) !== key;
  const patch = (p) => setDraft((d) => ({ ...d, ...p }));
  return { draft, patch, dirty };
}

// Единая обёртка вызова API: спиннер + тост с ошибкой
export function useAction() {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const run = useCallback(
    async (fn, okText) => {
      setBusy(true);
      try {
        const r = await fn();
        if (okText) toast(okText);
        return r;
      } catch (e) {
        toast(e.message, 'error');
        return undefined;
      } finally {
        setBusy(false);
      }
    },
    [toast],
  );
  return [busy, run];
}

export function Empty({ icon: Icon, title, children, action }) {
  return (
    <div className="pusto">
      {Icon && (
        <span className="pusto-ico">
          <Icon className="icon" size={22} />
        </span>
      )}
      {title && <h3>{title}</h3>}
      {children && <p>{children}</p>}
      {action}
    </div>
  );
}

export function SectionHead({ title, children, aside }) {
  return (
    <div className="sechead">
      <div>
        <h1>{title}</h1>
        {children && <p>{children}</p>}
      </div>
      {aside}
    </div>
  );
}

export function ErrorState({ title = 'Не получилось загрузить', text, onRetry, children }) {
  return (
    <div className="oshibka">
      <span className="pusto-ico">
        <CircleAlert className="icon" size={22} />
      </span>
      <h2>{title}</h2>
      {text && <p>{text}</p>}
      <div className="row wrap">
        {onRetry && (
          <Button icon={RotateCw} onClick={onRetry}>
            Повторить
          </Button>
        )}
        {children}
      </div>
    </div>
  );
}

export function LoadFailed({ text, onRetry }) {
  return (
    <Empty icon={CircleAlert} title="Не загрузилось" action={onRetry && <Button size="sm" icon={RotateCw} onClick={onRetry}>Повторить</Button>}>
      {text}
    </Empty>
  );
}

export function useLoad(load, deps) {
  const [state, setState] = useState({ data: null, error: null });
  const [tick, setTick] = useState(0);
  useEffect(() => {
    let alive = true;
    setState((s) => ({ data: s.data, error: null }));
    load()
      .then((data) => alive && setState({ data, error: null }))
      .catch((e) => alive && setState({ data: null, error: e.message || 'Ошибка запроса' }));
    return () => {
      alive = false;
    };
  }, [...deps, tick]); // eslint-disable-line react-hooks/exhaustive-deps
  const retry = useCallback(() => setTick((t) => t + 1), []);
  return { ...state, retry };
}
