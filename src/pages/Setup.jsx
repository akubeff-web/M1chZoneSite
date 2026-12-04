import { useEffect, useMemo, useState } from 'react';
import { Check, Eye, Hash, LayoutTemplate, Lock, RadioTower, ShieldAlert, Sparkles, TriangleAlert, Volume2 } from 'lucide-react';
import { api } from '../api.js';
import { Button, Empty, Field, LoadFailed, MultiPick, Switch, Tile, useAction, useLoad, useToast } from '../components/ui.jsx';

const MODES = [
  { id: 'add', label: 'Добавить недостающее', hint: 'Ничего не удаляет. Существующие каналы и роли остаются, бот создаёт только то, чего нет.' },
  { id: 'rebuild', label: 'Пересоздать всё', hint: 'Удаляет каналы и категории и создаёт заново по шаблону. Нужно подтверждение.', danger: true },
];

const ACCESS = {
  staff: { icon: Lock, text: 'только команда' },
  secret: { icon: Lock, text: 'только выбранные' },
  readonly: { icon: Eye, text: 'только чтение' },
  gate: { icon: Eye, text: 'виден всем' },
  verify: { icon: ShieldAlert, text: 'до подтверждения' },
};

// Стили берём из ответа API: либо явный список tpl.styles, либо ключи names у каналов
function stylesOf(tpl) {
  if (Array.isArray(tpl.styles) && tpl.styles.length) {
    return tpl.styles.map((s) => (typeof s === 'string' ? { id: s } : s));
  }
  const keys = Object.keys(tpl.categories[0]?.names ?? {});
  return keys.map((id) => ({ id }));
}

function sampleOf(tpl, style) {
  const cat = tpl.categories.find((c) => c.channels.filter((ch) => ch.type !== 'voice').length >= 2) ?? tpl.categories[0];
  if (!cat) return [];
  return [cat.names[style], ...cat.channels.slice(0, 2).map((ch) => ch.names[style])];
}

const channelCount = (tpl) => tpl.categories.reduce((n, c) => n + c.channels.length, 0);

function roleInitials(name) {
  return name.replace(/[^\p{L}\p{N}]/gu, '').slice(0, 1).toUpperCase() || '#';
}

const SELF_GROUPS = { notify: 'Уведомления', games: 'Игры' };

function RoleRow({ r, i, n }) {
  return (
    <div className="ds-role" style={{ animationDelay: `${i * 30}ms` }}>
      <span className="ava" style={{ background: r.color }}>{roleInitials(r.name)}</span>
      <div style={{ minWidth: 0 }}>
        <b className="ellipsis" style={{ color: r.color, display: 'block' }}>{r.name}</b>
        {!r.self && r.hoist === false && <span style={{ fontSize: 11, color: 'var(--ds-mute)' }}>не выделяется в списке участников</span>}
      </div>
      {n && <span className="n">{n}</span>}
    </div>
  );
}

function Preview({ tpl, style }) {
  const main = tpl.roles.filter((r) => !r.self);
  const self = tpl.roles.filter((r) => r.self);
  const groups = [...new Set(self.map((r) => r.self))];
  return (
    <div className="ds" key={`${tpl.id}-${style}`}>
      <div className="ds-side">
        <div className="ds-srv">
          <span className="ellipsis">Твой сервер</span>
        </div>
        {tpl.categories.map((cat, ci) => {
          const CatAcc = ACCESS[cat.access]?.icon;
          return (
            <div key={`${ci}-${cat.names[style]}`}>
              <div className="ds-cat" title={ACCESS[cat.access]?.text}>
                <span className="ellipsis">{cat.names[style]}</span>
                {(cat.access === 'staff' || cat.access === 'secret') && CatAcc && <CatAcc className="icon" size={12} />}
              </div>
              {cat.channels.map((ch, i) => {
                const acc = ch.access !== cat.access ? ACCESS[ch.access] : null;
                return (
                  <div className="ds-ch" key={`${i}-${ch.names[style]}`} style={{ animationDelay: `${Math.min(ci * 30 + i * 15, 400)}ms` }}>
                    {ch.stage ? (
                      <RadioTower className="icon" size={15} />
                    ) : ch.type === 'voice' ? (
                      <Volume2 className="icon" size={15} />
                    ) : (
                      <Hash className="icon" size={15} />
                    )}
                    <span className="ellipsis">{ch.names[style]}</span>
                    {acc && <span className="acc" title={acc.text}><acc.icon className="icon" size={12} /></span>}
                  </div>
                );
              })}
            </div>
          );
        })}
      </div>
      <div className="ds-roles">
        <div className="ds-rolehead">Роли · сверху самая старшая</div>
        {main.map((r, i) => <RoleRow key={r.name} r={r} i={i} n={i + 1} />)}
        {groups.map((g) => (
          <div key={g}>
            <div className="ds-rolehead">По кнопке · {SELF_GROUPS[g] ?? g}</div>
            {self.filter((r) => r.self === g).map((r, i) => <RoleRow key={r.name} r={r} i={main.length + i} />)}
          </div>
        ))}
        <div className="ds-rolehead" style={{ marginTop: 8 }}>Обозначения</div>
        {Object.entries(ACCESS).map(([k, a]) => (
          <div key={k} className="row" style={{ gap: 8, padding: '2px 6px', fontSize: 12, color: 'var(--ds-mute)' }}>
            <a.icon className="icon" size={12} />
            {a.text}
          </div>
        ))}
      </div>
    </div>
  );
}

function Result({ result }) {
  const rows = [
    ['Ролей создано', result.rolesCreated],
    ['Категорий', result.categories],
    ['Каналов', result.channels],
    ['Людей перенесено по войсам', result.moved],
    ['Каналов в архив', result.archived],
    ['Переименовано', result.renamed],
    ['Удалено каналов', result.deleted],
  ].filter(([, v], i) => i < 3 || v > 0);
  return (
    <Tile icon={Check} title="Готово">
      <div className="list">
        {rows.map(([k, v]) => (
          <div className="list-item" key={k}>
            <span className="grow">{k}</span>
            <b className="mono">{v}</b>
          </div>
        ))}
      </div>
      {result.errors.length > 0 && (
        <div className="notice">
          <TriangleAlert className="icon" size={18} />
          <span>{result.errors.slice(0, 5).join('. ')}</span>
        </div>
      )}
    </Tile>
  );
}

export default function Setup({ gid, data, setData }) {
  const toast = useToast();
  const { data: templates, error, retry } = useLoad(() => api.get('/setup/templates'), []);
  const [tplId, setTplId] = useState(null);
  const [mode, setMode] = useState('add');
  const [style, setStyle] = useState(null);
  const [withMessages, setWithMessages] = useState(false);
  const [keep, setKeep] = useState([]);
  const [confirm, setConfirm] = useState('');
  const [busy, run] = useAction();
  const [result, setResult] = useState(null);

  const tpl = templates?.find((t) => t.id === tplId) ?? templates?.[0];
  const styles = useMemo(() => (tpl ? stylesOf(tpl) : []), [tpl]);
  const activeStyle = styles.some((s) => s.id === style) ? style : styles[0]?.id;

  useEffect(() => {
    if (templates?.length && !tplId) setTplId(templates[0].id);
  }, [templates, tplId]);

  if (!data.isAdmin) {
    return (
      <Empty icon={Lock} title="Нужен полный доступ">
        Авто-настройка меняет роли и каналы, поэтому она есть у владельца, у того, кто добавил бота, и у тех, кому выдали
        полный доступ.
      </Empty>
    );
  }
  if (error) return <LoadFailed text={error} onRetry={retry} />;
  if (!templates) {
    return (
      <div className="skel-grid">
        {[0, 1, 2].map((i) => <div className="skeleton" key={i} />)}
      </div>
    );
  }
  if (!tpl) return <Empty icon={LayoutTemplate} title="Шаблонов нет">Бот не вернул ни одного шаблона.</Empty>;

  const rebuild = mode === 'rebuild';
  const ready = !rebuild || confirm === data.guild.name;

  const apply = async () => {
    const r = await run(() =>
      api.post(`/guilds/${gid}/setup`, { template: tpl.id, mode, style: activeStyle, withMessages, keep, confirm }),
    );
    if (!r) return;
    setData(r.state);
    setResult(r.summary);
    setConfirm('');
    setKeep([]);
    toast(r.summary.errors.length ? 'Готово, но есть проблемы' : 'Сервер настроен');
  };

  return (
    <div className="bento">
      <Tile span="s12" icon={LayoutTemplate} title="1. Шаблон">
        <div className="choices">
          {templates.map((t) => (
            <button type="button" key={t.id} className="choice" aria-pressed={t.id === tpl.id} onClick={() => setTplId(t.id)}>
              <span className="check"><Check className="icon" size={12} /></span>
              <strong style={{ paddingRight: 28 }}>{t.name}</strong>
              <span className="faint">{t.description}</span>
              <span className="swatches" aria-hidden="true">
                {t.roles.filter((r) => !r.self).map((r) => <i key={r.name} style={{ background: r.color }} />)}
              </span>
              <span className="faint mono">
                {t.roles.filter((r) => !r.self).length} ролей
                {t.roles.some((r) => r.self) && ` + ${t.roles.filter((r) => r.self).length} по кнопке`} ·{' '}
                {t.categories.length} категорий · {channelCount(t)} каналов
              </span>
            </button>
          ))}
        </div>
      </Tile>

      <Tile span="s12" icon={Sparkles} title="2. Оформление названий">
        <div className="choices">
          {styles.map((s) => (
            <button type="button" key={s.id} className="choice" aria-pressed={s.id === activeStyle} onClick={() => setStyle(s.id)}>
              <span className="check"><Check className="icon" size={12} /></span>
              {s.label && <strong>{s.label}</strong>}
              <span className="mono" style={{ lineHeight: 1.8, paddingRight: 28 }}>
                {sampleOf(tpl, s.id).map((line, i) => (
                  <span key={i} className={i === 0 ? 'faint mono' : undefined} style={{ display: 'block' }}>{line}</span>
                ))}
              </span>
            </button>
          ))}
        </div>
      </Tile>

      <Tile span="s8" icon={Eye} title="Что будет создано" aside={<span className="faint">{tpl.name}</span>}>
        <Preview tpl={tpl} style={activeStyle} />
      </Tile>

      <div className="stack col s4">
        <Tile title="3. Режим">
          <div className="stack" style={{ gap: 8 }} role="radiogroup" aria-label="Режим">
            {MODES.map((m) => (
              <button
                type="button"
                role="radio"
                key={m.id}
                aria-checked={mode === m.id}
                className={`choice ${m.danger ? 'danger' : ''}`}
                onClick={() => setMode(m.id)}
              >
                <span className="check"><Check className="icon" size={12} /></span>
                <strong style={{ paddingRight: 28 }}>{m.label}</strong>
                <span className="faint">{m.hint}</span>
              </button>
            ))}
          </div>

          {rebuild && (
            <>
              <div className="notice">
                <TriangleAlert className="icon" size={18} />
                <span>
                  Каналы удалятся вместе с историей. Бот сохранит снимок структуры в скрытый канал бэкапов. Канал
                  бэкапов и обязательные каналы Community не удаляются.
                </span>
              </div>
              <div className="toggle-row">
                <div>
                  <div>Сохранить сообщения</div>
                  <div className="faint">До 2000 последних в каждом текстовом канале</div>
                </div>
                <Switch checked={withMessages} onChange={setWithMessages} label="Сохранить сообщения" />
              </div>
              <MultiPick
                label={`Не удалять, а убрать в архив (${keep.length})`}
                values={keep}
                onChange={setKeep}
                options={data.channels
                  .filter((c) => c.kind !== 'category')
                  .map((c) => ({ id: c.id, label: `${c.kind === 'voice' ? 'голос' : 'текст'} · ${c.name}` }))}
              />
              <Field label={`Введи название сервера: ${data.guild.name}`}>
                {(id) => <input id={id} className="input" value={confirm} onChange={(e) => setConfirm(e.target.value)} autoComplete="off" />}
              </Field>
            </>
          )}

          <Button
            variant={rebuild ? 'danger' : 'primary'}
            className="lg"
            icon={Sparkles}
            busy={busy}
            disabled={!ready}
            onClick={apply}
          >
            {rebuild ? 'Пересоздать сервер' : 'Настроить сервер'}
          </Button>
          {busy && <p className="faint">Это занимает от нескольких секунд до пары минут. Не закрывай страницу.</p>}
        </Tile>

        {result && <Result result={result} />}
      </div>
    </div>
  );
}
