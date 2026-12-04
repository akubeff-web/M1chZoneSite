import { useState } from 'react';
import { ExternalLink, Hash, Info, Plus, Radio, Trash2, TriangleAlert } from 'lucide-react';
import { api } from '../api.js';
import { Avatar, Button, Empty, Field, Select, Tile, useAction, useDraft } from '../components/ui.jsx';
import { textChannels } from './options.js';

export default function Twitch({ gid, data, setData }) {
  const { twitch } = data;
  const [saving, run] = useAction();
  const [adding, runAdd] = useAction();
  const [removing, runRemove] = useAction();
  const { draft, patch, dirty } = useDraft({ channelId: twitch.channelId });
  const [login, setLogin] = useState('');
  const live = twitch.streamers.filter((s) => s.live).length;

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
        {!twitch.channelId && twitch.streamers.length > 0 && (
          <div className="notice">
            <TriangleAlert className="icon" size={18} />
            <span>Стримеры добавлены, но канал не выбран: анонсы никуда не уходят.</span>
          </div>
        )}
      </Tile>

      <Tile
        span="s7"
        icon={Radio}
        title={`Стримеры (${twitch.streamers.length})`}
        aside={live > 0 && <span className="badge"><span className="dot ok live" />в эфире: {live}</span>}
      >
        {twitch.mode === 'gql' && (
          <div className="hint">
            <Info className="icon" size={16} />
            <span>
              Работает без ключей, через публичный API сайта Twitch. Twitch может его поменять, поэтому для надёжности
              добавь TWITCH_CLIENT_ID и TWITCH_CLIENT_SECRET: бот сам переключится на официальный API.
            </span>
          </div>
        )}
        {!twitch.enabled && (
          <div className="notice">
            <TriangleAlert className="icon" size={18} />
            <span>Twitch API не подключён: добавь TWITCH_CLIENT_ID и TWITCH_CLIENT_SECRET в настройки бота и перезапусти его.</span>
          </div>
        )}
        <form className="row" style={{ alignItems: 'flex-end' }} onSubmit={add}>
          <div className="grow">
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
          </div>
          <Button
            type="submit"
            variant="primary"
            icon={Plus}
            busy={adding}
            disabled={!login.trim() || !twitch.enabled}
          >
            Добавить
          </Button>
        </form>

        {twitch.streamers.length === 0 ? (
          <Empty icon={Radio} title="Список пуст">
            Впиши ник или вставь ссылку вида twitch.tv/nickname. Анонс придёт, когда стример запустит трансляцию.
          </Empty>
        ) : (
          <div className="list">
            {twitch.streamers.map((s) => (
              <div className="list-item" key={s.login}>
                <Avatar name={s.name} size={34} />
                <div className="grow">
                  <div className="ellipsis">{s.name}</div>
                  <span className="badge">
                    <span className={`dot ${s.live ? 'ok live' : ''}`} />
                    {s.live ? 'в эфире' : 'не в эфире'}
                  </span>
                </div>
                <a
                  className="btn ghost sm icon-only"
                  href={`https://twitch.tv/${s.login}`}
                  target="_blank"
                  rel="noreferrer"
                  aria-label={`Открыть ${s.name} на Twitch`}
                >
                  <ExternalLink className="icon" size={16} />
                </a>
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
