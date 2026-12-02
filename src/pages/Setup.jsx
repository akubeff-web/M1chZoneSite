import { useEffect, useState } from 'react';
import { Hash, Lock, Sparkles, TriangleAlert, Volume2 } from 'lucide-react';
import { api } from '../api.js';
import { Button, Field, MultiPick, Switch, Tile, useAction, useToast } from '../components/ui.jsx';

const MODES = [
  { id: 'add', label: 'Добавить недостающее', hint: 'Ничего не удаляет. Существующие каналы остаются.' },
  { id: 'rebuild', label: 'Пересоздать всё', hint: 'Удаляет каналы и категории, создаёт заново по шаблону.' },
];

const STYLE_OPTIONS = [
  { id: 'sharp', label: 'Острые' },
  { id: 'round', label: 'Закруглённые' },
];

function TemplatePreview({ tpl, style }) {
  return (
    <div className="stack">
      <div className="row wrap" style={{ gap: 8 }}>
        {tpl.roles.map((r) => (
          <span className="chip" key={r.name}>
            <span className="dot" style={{ background: r.color }} />
            {r.name}
          </span>
        ))}
      </div>
      <div className="tree">
        {tpl.categories.map((cat) => (
          <div key={cat.names.sharp} className="tree-cat">
            <div className="tree-title">
              {cat.names[style]}
              {(cat.access === 'staff' || cat.access === 'secret') && <Lock className="icon" size={13} />}
            </div>
            {cat.channels.map((ch) => (
              <div className="tree-ch" key={ch.names.sharp}>
                {ch.type === 'voice' ? <Volume2 className="icon" size={15} /> : <Hash className="icon" size={15} />}
                <span className="ellipsis">{ch.names[style]}</span>
                {ch.access === 'readonly' && <span className="faint">только чтение</span>}
                {ch.access === 'gate' && <span className="faint">виден всем</span>}
                {ch.access === 'verify' && <span className="faint">до подтверждения</span>}
                {(ch.access === 'staff' || ch.access === 'secret') && <Lock className="icon" size={13} />}
              </div>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

export default function Setup({ gid, data, setData }) {
  const toast = useToast();
  const [templates, setTemplates] = useState(null);
  const [tplId, setTplId] = useState(null);
  const [mode, setMode] = useState('add');
  const [style, setStyle] = useState('round');
  const [withMessages, setWithMessages] = useState(false);
  const [keep, setKeep] = useState([]);
  const [confirm, setConfirm] = useState('');
  const [busy, run] = useAction();
  const [result, setResult] = useState(null);

  useEffect(() => {
    let alive = true;
    api
      .get('/setup/templates')
      .then((t) => {
        if (!alive) return;
        setTemplates(t);
        setTplId(t[0]?.id ?? null);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  if (!data.isAdmin) {
    return (
      <div className="bento">
        <Tile icon={Sparkles} title="Нужен полный доступ">
          <p className="muted">Авто-настройка меняет роли и каналы, поэтому доступна владельцу, тому, кто добавил бота, и тем, у кого полный доступ.</p>
        </Tile>
      </div>
    );
  }
  if (!templates) return <div className="skeleton" />;

  const tpl = templates.find((t) => t.id === tplId);
  const rebuild = mode === 'rebuild';
  const ready = !rebuild || confirm === data.guild.name;

  const apply = async () => {
    const r = await run(() => api.post(`/guilds/${gid}/setup`, { template: tplId, mode, style, withMessages, keep, confirm }));
    if (!r) return;
    setData(r.state);
    setResult(r.summary);
    setConfirm('');
    setKeep([]);
    toast(r.summary.errors.length ? 'Готово, есть проблемы' : 'Сервер настроен');
  };

  return (
    <div className="bento">
      <Tile span="s12" icon={Sparkles} title="Шаблон">
        <div className="choices">
          {templates.map((t) => (
            <button
              type="button"
              key={t.id}
              className="choice"
              aria-pressed={t.id === tplId}
              onClick={() => setTplId(t.id)}
            >
              <strong>{t.name}</strong>
              <span className="faint">{t.description}</span>
              <span className="faint mono">
                {t.roles.length} ролей · {t.categories.length} категорий ·{' '}
                {t.categories.reduce((n, c) => n + c.channels.length, 0)} каналов
              </span>
            </button>
          ))}
        </div>
      </Tile>

      <Tile span="s7" title="Что будет создано">
        <div className="seg" role="radiogroup" aria-label="Оформление названий">
          {STYLE_OPTIONS.map((o) => (
            <button type="button" role="radio" key={o.id} aria-checked={style === o.id} onClick={() => setStyle(o.id)}>
              {o.label}
            </button>
          ))}
        </div>
        {tpl && <TemplatePreview tpl={tpl} style={style} />}
      </Tile>

      <div className="stack col s5">
        <Tile title="Режим">
          <div className="seg" role="radiogroup" aria-label="Режим">
            {MODES.map((m) => (
              <button
                type="button"
                role="radio"
                key={m.id}
                aria-checked={mode === m.id}
                onClick={() => setMode(m.id)}
              >
                {m.label}
              </button>
            ))}
          </div>
          <p className="faint">{MODES.find((m) => m.id === mode).hint}</p>

          {rebuild && (
            <>
              <div className="notice">
                <TriangleAlert className="icon" size={18} />
                <span>
                  Каналы будут удалены вместе с историей. Бот сохранит снимок структуры в скрытый канал бэкапов. Канал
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
              <Field label={`Для подтверждения введи название сервера: ${data.guild.name}`}>
                {(id) => <input id={id} className="input" value={confirm} onChange={(e) => setConfirm(e.target.value)} />}
              </Field>
            </>
          )}

          <div className="tile-foot">
            <Button variant={rebuild ? 'danger' : 'primary'} icon={Sparkles} busy={busy} disabled={!tpl || !ready} onClick={apply}>
              {rebuild ? 'Пересоздать сервер' : 'Настроить сервер'}
            </Button>
          </div>
          {busy && <p className="faint">Это занимает от нескольких секунд до пары минут. Не закрывай страницу.</p>}
        </Tile>

        {result && (
          <Tile title="Результат">
            <div className="list">
              <div className="list-item"><span className="grow">Ролей создано</span><b>{result.rolesCreated}</b></div>
              <div className="list-item"><span className="grow">Категорий</span><b>{result.categories}</b></div>
              <div className="list-item"><span className="grow">Каналов</span><b>{result.channels}</b></div>
              {result.moved > 0 && <div className="list-item"><span className="grow">Людей перенесено по войсам</span><b>{result.moved}</b></div>}
              {result.archived > 0 && <div className="list-item"><span className="grow">Каналов в архив</span><b>{result.archived}</b></div>}
              {result.renamed > 0 && <div className="list-item"><span className="grow">Переименовано</span><b>{result.renamed}</b></div>}
              {result.deleted > 0 && <div className="list-item"><span className="grow">Удалено каналов</span><b>{result.deleted}</b></div>}
            </div>
            {result.errors.length > 0 && (
              <div className="notice">
                <TriangleAlert className="icon" size={18} />
                <span>{result.errors.slice(0, 5).join('. ')}</span>
              </div>
            )}
          </Tile>
        )}
      </div>
    </div>
  );
}
