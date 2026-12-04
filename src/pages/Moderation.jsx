import { useState } from 'react';
import { FileText, Info, ShieldCheck, UserPlus, X } from 'lucide-react';
import { api } from '../api.js';
import { Field, Select, Tile, Toggle, useAction, useDraft } from '../components/ui.jsx';
import { channelName } from './options.js';
import { roleOptions, textChannels } from './options.js';

const RULES = [
  ['invites', 'Инвайты на другие серверы', 'Удаляет ссылки-приглашения'],
  ['links', 'Любые ссылки', 'Строго: удаляет все http-ссылки'],
  ['badwords', 'Запрещённые слова', 'По списку ниже'],
  ['spam', 'Спам', '6 сообщений за 5 секунд: мут на минуту'],
];

function Automod({ gid, data, setData }) {
  const [saving, run] = useAction();
  const { draft, patch, dirty } = useDraft(data.automod);
  const [word, setWord] = useState('');

  const addWord = (e) => {
    e.preventDefault();
    const w = word.trim().toLowerCase();
    if (w && !draft.words.includes(w)) patch({ words: [...draft.words, w] });
    setWord('');
  };

  const save = async () => {
    const next = await run(() => api.put(`/guilds/${gid}/automod`, draft), 'Автомодерация сохранена');
    if (next) setData(next);
  };

  return (
    <Tile
      span="s7"
      icon={ShieldCheck}
      title="Автомодерация"
      aside={<span className="faint">{RULES.filter(([k]) => draft[k]).length} из {RULES.length}</span>}
      onSave={save}
      dirty={dirty}
      saving={saving}
    >
      <div className="toggles">
        {RULES.map(([key, label, hint]) => (
          <Toggle key={key} label={label} hint={hint} checked={draft[key]} onChange={(v) => patch({ [key]: v })} />
        ))}
      </div>
      <form onSubmit={addWord}>
        <Field label={`Запрещённые слова (${draft.words.length})`}>
          {(id) => (
            <input
              id={id}
              className="input"
              value={word}
              maxLength={50}
              onChange={(e) => setWord(e.target.value)}
              placeholder="Слово и Enter"
            />
          )}
        </Field>
      </form>
      {!draft.badwords && draft.words.length > 0 && (
        <p className="faint">Список сохранится, но работать начнёт, когда включишь правило «Запрещённые слова».</p>
      )}
      {draft.words.length > 0 && (
        <div className="row wrap" style={{ gap: 8 }}>
          {draft.words.map((w) => (
            <span className="chip" key={w}>
              {w}
              <button type="button" aria-label={`Убрать ${w}`} onClick={() => patch({ words: draft.words.filter((x) => x !== w) })}>
                <X className="icon" size={14} />
              </button>
            </span>
          ))}
        </div>
      )}
      <div className="hint">
        <Info className="icon" size={16} />
        <span>Сообщения модераторов с правом Manage Messages бот не проверяет.</span>
      </div>
    </Tile>
  );
}

function Logs({ gid, data, setData }) {
  const [saving, run] = useAction();
  const { draft, patch, dirty } = useDraft({ channelId: data.logChannel });

  const save = async () => {
    const next = await run(() => api.put(`/guilds/${gid}/logs`, draft), 'Логи сохранены');
    if (next) setData(next);
  };

  return (
    <Tile span="s5" icon={FileText} title="Логи" onSave={save} dirty={dirty} saving={saving}>
      <Select
        label="Канал логов"
        value={draft.channelId}
        onChange={(channelId) => patch({ channelId })}
        options={textChannels(data)}
        placeholder="Выключены"
      />
      <div className="stack tight">
        <span className="label">Что попадёт в канал</span>
        <div className="row wrap" style={{ gap: 6 }}>
          {['удаления сообщений', 'правки', 'входы и выходы', 'смена ролей', 'автомод'].map((t) => (
            <span className="chip" key={t}>{t}</span>
          ))}
        </div>
      </div>
      {!draft.channelId && <p className="faint">Сейчас логи выключены. Выбери канал, который видят только модераторы.</p>}
    </Tile>
  );
}

function fill(text, data) {
  return text
    .replaceAll('{server}', data.guild.name)
    .replaceAll('{count}', String(data.guild.memberCount + 1));
}

function WelcomePreview({ text, data }) {
  const parts = fill(text || '', data).split('{user}');
  return (
    <div className="wpreview">
      <span className="msg-ava">
        <img src="/logo.webp" alt="" width="34" height="34" />
      </span>
      <div style={{ minWidth: 0 }}>
        <div className="msg-name">
          M1ch zone <span className="bot">БОТ</span> <small>сейчас</small>
        </div>
        <p>
          {text
            ? parts.map((p, i) => (
                <span key={i}>
                  {i > 0 && <span className="mention">@новичок</span>}
                  {p}
                </span>
              ))
            : <span className="faint">Текст пустой</span>}
        </p>
      </div>
    </div>
  );
}

function Welcome({ gid, data, setData }) {
  const [saving, run] = useAction();
  const { draft, patch, dirty } = useDraft(data.welcome);

  const save = async () => {
    const next = await run(() => api.put(`/guilds/${gid}/welcome`, draft), 'Приветствие сохранено');
    if (next) setData(next);
  };

  return (
    <Tile span="s12" icon={UserPlus} title="Сообщение и роль" onSave={save} dirty={dirty} saving={saving}>
      <div className="row wrap" style={{ alignItems: 'flex-start' }}>
        <div style={{ flex: '1 1 240px' }}>
          <Select
            label="Канал приветствий"
            value={draft.channelId}
            onChange={(channelId) => patch({ channelId })}
            options={textChannels(data)}
            placeholder="Не отправлять"
          />
        </div>
        <div style={{ flex: '1 1 240px' }}>
          <Select
            label="Авто-роль при входе"
            value={draft.roleId}
            onChange={(roleId) => patch({ roleId })}
            options={roleOptions(data, { assignableOnly: true })}
            placeholder="Не выдавать"
          />
        </div>
      </div>
      <Field label="Текст приветствия">
        {(id) => (
          <textarea
            id={id}
            className="textarea"
            value={draft.message}
            maxLength={500}
            onChange={(e) => patch({ message: e.target.value })}
          />
        )}
      </Field>
      <div className="row wrap" style={{ gap: 6 }}>
        <span className="faint">Нажми, чтобы вставить:</span>
        {[
          ['{user}', 'упоминание'],
          ['{server}', 'название сервера'],
          ['{count}', 'номер участника'],
        ].map(([k, t]) => (
          <button
            type="button"
            className="chip"
            key={k}
            style={{ cursor: 'pointer' }}
            title={t}
            onClick={() => patch({ message: `${draft.message}${draft.message.endsWith(' ') || !draft.message ? '' : ' '}${k}`.slice(0, 500) })}
          >
            <span className="mono">{k}</span>
            <span className="faint">{t}</span>
          </button>
        ))}
      </div>
      <div className="stack tight">
        <span className="label">
          Так это увидят в {draft.channelId ? `# ${channelName(data, draft.channelId) ?? 'канале'}` : 'канале (сейчас не отправляется)'}
        </span>
        <WelcomePreview text={draft.message} data={data} />
      </div>
    </Tile>
  );
}

export default function Moderation(props) {
  return (
    <div className="bento">
      <Automod {...props} />
      <Logs {...props} />
    </div>
  );
}

export function WelcomeSection(props) {
  return (
    <div className="bento">
      <Welcome {...props} />
    </div>
  );
}
