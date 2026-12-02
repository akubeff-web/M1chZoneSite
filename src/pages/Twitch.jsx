import { useState } from 'react';
import { Hash, Plus, Radio, Trash2 } from 'lucide-react';
import { api } from '../api.js';
import { Button, Field, Select, Tile, useAction, useDraft } from '../components/ui.jsx';
import { textChannels } from './options.js';

export default function Twitch({ gid, data, setData }) {
  const { twitch } = data;
  const [saving, run] = useAction();
  const [adding, runAdd] = useAction();
  const [removing, runRemove] = useAction();
  const { draft, patch, dirty } = useDraft({ channelId: twitch.channelId });
  const [login, setLogin] = useState('');

  const saveChannel = async () => {
    const next = await run(() => api.put(`/guilds/${gid}/twitch`, draft), 'Канал сохранён');
    if (next) setData(next);
  };

  const add = async (e) => {
    e.preventDefault();
    const next = await runAdd(() => api.post(`/guilds/${gid}/twitch/streamers`, { login }), 'Стример добавлен');
    if (next) {
      setData(next);
      setLogin('');
    }
  };

  const remove = async (s) => {
    const next = await runRemove(() => api.del(`/guilds/${gid}/twitch/streamers/${s.login}`), 'Стример убран');
    if (next) setData(next);
  };

  return (
    <div className="bento">
      <Tile span="s5" icon={Hash} title="Куда слать ссылки" onSave={saveChannel} dirty={dirty} saving={saving}>
        <Select
          label="Канал"
          value={draft.channelId}
          onChange={(channelId) => patch({ channelId })}
          options={textChannels(data)}
        />
        <p className="faint">Бот проверяет трансляции раз в минуту и пишет сюда, когда стример выходит в эфир.</p>
      </Tile>

      <Tile span="s7" icon={Radio} title={`Стримеры (${twitch.streamers.length})`}>
        {!twitch.enabled && (
          <div className="notice">Twitch API не настроен: добавь TWITCH_CLIENT_ID и TWITCH_CLIENT_SECRET в .env и перезапусти бота.</div>
        )}
        <form className="row" onSubmit={add}>
          <Field label="Ник или ссылка на Twitch">
            {(id) => (
              <input
                id={id}
                className="input"
                value={login}
                maxLength={100}
                onChange={(e) => setLogin(e.target.value)}
                placeholder="twitch.tv/nickname"
              />
            )}
          </Field>
          <Button
            type="submit"
            variant="primary"
            icon={Plus}
            busy={adding}
            disabled={!login.trim() || !twitch.enabled}
            style={{ alignSelf: 'flex-end' }}
          >
            Добавить
          </Button>
        </form>

        {twitch.streamers.length === 0 ? (
          <p className="faint">Пока никого. Добавь первого стримера.</p>
        ) : (
          <div className="list">
            {twitch.streamers.map((s) => (
              <div className="list-item" key={s.login}>
                <div className="grow">
                  <div className="ellipsis">{s.name}</div>
                  <span className="badge">
                    <span className={`dot ${s.live ? 'ok' : ''}`} />
                    {s.live ? 'в эфире' : 'не в эфире'}
                  </span>
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  icon={Trash2}
                  disabled={removing}
                  aria-label={`Убрать ${s.name}`}
                  onClick={() => remove(s)}
                />
              </div>
            ))}
          </div>
        )}
      </Tile>
    </div>
  );
}
