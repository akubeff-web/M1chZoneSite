import { useState } from 'react';
import { FileText, ShieldCheck, UserPlus, X } from 'lucide-react';
import { api } from '../api.js';
import { Field, Select, Tile, Toggle, useAction, useDraft } from '../components/ui.jsx';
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
    <Tile span="s7" icon={ShieldCheck} title="Автомодерация" onSave={save} dirty={dirty} saving={saving}>
      {RULES.map(([key, label, hint]) => (
        <Toggle key={key} label={label} hint={hint} checked={draft[key]} onChange={(v) => patch({ [key]: v })} />
      ))}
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
      <p className="faint">Модераторов с правом Manage Messages бот не проверяет.</p>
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
      <p className="faint">Удаления и правки сообщений, входы и выходы, смена ролей, срабатывания автомода.</p>
    </Tile>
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
    <Tile span="s12" icon={UserPlus} title="Приветствие и авто-роль" onSave={save} dirty={dirty} saving={saving}>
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
      <p className="faint">
        Подстановки: <span className="mono">{'{user}'}</span> <span className="mono">{'{server}'}</span>{' '}
        <span className="mono">{'{count}'}</span>
      </p>
    </Tile>
  );
}

export default function Moderation(props) {
  return (
    <div className="bento">
      <Automod {...props} />
      <Logs {...props} />
      <Welcome {...props} />
    </div>
  );
}
