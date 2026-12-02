import { useState } from 'react';
import { Lock, Plus, X } from 'lucide-react';
import { api } from '../api.js';
import { Avatar, Button, MemberPicker, Select, Switch, Tile, useAction } from '../components/ui.jsx';
import { roleOptions } from './options.js';

function SecretTile({ gid, data, entry, setData }) {
  const [busy, run] = useAction();
  const [role, setRole] = useState(null);
  const base = `/guilds/${gid}/secret/${entry.id}`;

  const call = async (fn, ok) => {
    const next = await run(fn, ok);
    if (next) setData(next);
  };
  const addUser = (m) => call(() => api.post(`${base}/allow`, { type: 'user', id: m.id }));
  const addRole = () =>
    call(() => api.post(`${base}/allow`, { type: 'role', id: role }), 'Роль добавлена').then(() => setRole(null));

  return (
    <Tile span="s6" className="secret-tile" icon={Lock} title={`Секрет #${entry.number}`}>
      <div className="toggle-row" data-off={!entry.enabled}>
        <div>
          <div>{entry.enabled ? 'Включён' : 'Выключен'}</div>
          <div className="faint">
            {entry.enabled ? 'Заходят и видят только выбранные' : 'Закрыт для всех, список доступа сохранён'}
          </div>
        </div>
        <Switch
          checked={entry.enabled}
          disabled={!data.isAdmin || busy}
          label={`Секрет ${entry.number}`}
          onChange={(enabled) => call(() => api.put(`${base}/enabled`, { enabled }))}
        />
      </div>

      <div className="stack tight">
        <span className="label">Доступ ({entry.allowed.length})</span>
        {entry.allowed.length === 0 ? (
          <p className="faint">Никого. Канал виден только администраторам.</p>
        ) : (
          <div className="row wrap" style={{ gap: 8 }}>
            {entry.allowed.map((a) => (
              <span className="chip has-avatar" key={a.id}>
                {a.type === 'user' ? <Avatar src={a.avatar} name={a.name} size={20} /> : <Lock className="icon" size={12} />}
                {a.name}
                {data.isAdmin && (
                  <button type="button" aria-label={`Убрать ${a.name}`} onClick={() => call(() => api.del(`${base}/allow/${a.id}`))}>
                    <X className="icon" size={14} />
                  </button>
                )}
              </span>
            ))}
          </div>
        )}
      </div>

      {data.isAdmin && (
        <>
          <MemberPicker gid={gid} label="Добавить участника" exclude={entry.allowed.map((a) => a.id)} onPick={addUser} />
          <div className="row" style={{ alignItems: 'flex-end' }}>
            <div style={{ flex: 1 }}>
              <Select label="Или целую роль" value={role} onChange={setRole} options={roleOptions(data)} />
            </div>
            <Button icon={Plus} disabled={!role} busy={busy} onClick={addRole}>
              Добавить
            </Button>
          </div>
        </>
      )}
    </Tile>
  );
}

export default function Secret({ gid, data, setData }) {
  const [busy, run] = useAction();

  if (data.secret.length === 0) {
    const create = async () => {
      const next = await run(() => api.post(`/guilds/${gid}/secret/create`), 'Секретные войсы созданы');
      if (next) setData(next);
    };
    return (
      <div className="bento">
        <Tile icon={Lock} title="Секретные войсы">
          <p className="muted">
            Шесть голосовых каналов, которые не видит никто, кроме админов и тех, кому ты дашь доступ. Каждый можно
            выключить и включить обратно.
          </p>
          {data.isAdmin ? (
            <div className="tile-foot">
              <Button variant="primary" icon={Lock} busy={busy} onClick={create}>
                Создать 6 секретных войсов
              </Button>
            </div>
          ) : (
            <p className="faint">Создать их может тот, у кого полный доступ.</p>
          )}
        </Tile>
      </div>
    );
  }

  return (
    <div className="bento">
      <Tile span="s12">
        <p className="muted">
          Никто не видит эти каналы и тех, кто в них сидит, кроме выбранных людей. Участники с правом Administrator
          видят все каналы всегда: Discord не даёт скрыть от них. Выключенный секрет закрыт для всех, а при выключении
          сидящих в нём отключает от голоса.
        </p>
      </Tile>
      {data.secret.map((entry) => (
        <SecretTile key={entry.id} gid={gid} data={data} entry={entry} setData={setData} />
      ))}
    </div>
  );
}
