import { useState } from 'react';
import { KeyRound, Trash2 } from 'lucide-react';
import { api } from '../api.js';
import { Avatar, Button, Empty, MemberPicker, Tile, useAction } from '../components/ui.jsx';

const fmt = (iso) => new Date(iso).toLocaleDateString('ru-RU', { dateStyle: 'short' });

const LEVELS = [
  { id: 'manager', label: 'Менеджер', hint: 'Настройки, модерация, варны, кланы, тикеты. Без разрушительных действий.' },
  { id: 'full', label: 'Полный доступ', hint: 'Всё, включая авто-настройку, чистку каналов, восстановление бэкапов и секретные войсы.' },
];
const levelLabel = (id) => LEVELS.find((l) => l.id === (id ?? 'manager')).label;

export default function Access({ gid, data, setData }) {
  const [busy, run] = useAction();
  const [level, setLevel] = useState('manager');

  if (!data.isOwner) {
    return (
      <div className="bento">
        <Tile icon={KeyRound} title="Только для владельца">
          <p className="muted">Доступ к боту выдают владелец сервера и тот, кто добавил бота.</p>
        </Tile>
      </div>
    );
  }

  const grant = async (m) => {
    const next = await run(() => api.post(`/guilds/${gid}/access`, { userId: m.id, level }), `${m.name} получил доступ`);
    if (next) setData(next);
  };
  const change = async (a) => {
    const to = a.level === 'full' ? 'manager' : 'full';
    const next = await run(() => api.put(`/guilds/${gid}/access/${a.id}`, { level: to }), 'Уровень изменён');
    if (next) setData(next);
  };
  const revoke = async (a) => {
    const next = await run(() => api.del(`/guilds/${gid}/access/${a.id}`), 'Доступ закрыт');
    if (next) setData(next);
  };

  return (
    <div className="bento">
      <Tile span="s5" icon={KeyRound} title="Выдать доступ">
        <div className="field">
          <span className="label">Уровень</span>
          <div className="seg" role="radiogroup" aria-label="Уровень доступа">
            {LEVELS.map((l) => (
              <button type="button" role="radio" key={l.id} aria-checked={level === l.id} onClick={() => setLevel(l.id)}>
                {l.label}
              </button>
            ))}
          </div>
          <p className="faint">{LEVELS.find((l) => l.id === level).hint}</p>
        </div>
        <MemberPicker gid={gid} label="Пользователь сервера" exclude={data.access.map((a) => a.id)} onPick={grant} />
        <p className="faint">
          Человек входит на сайт через свой Discord. Выдавать доступ могут только владелец сервера и тот, кто добавил
          бота. Права Administrator в Discord сами по себе больше не дают разрушительных действий.
        </p>
      </Tile>

      <Tile span="s7" icon={KeyRound} title={`Есть доступ (${data.access.length})`}>
        {data.access.length === 0 ? (
          <Empty icon={KeyRound} title="Список пуст">
            Участники с правом Manage Server и без списка заходят как менеджеры. Добавляй сюда тех, у кого этого права нет, или кому нужен полный доступ.
          </Empty>
        ) : (
          <div className="list">
            {data.access.map((a) => (
              <div className="list-item" key={a.id}>
                <Avatar src={a.avatar} name={a.name} size={34} />
                <div className="grow">
                  <div className="ellipsis">{a.name}</div>
                  <span className="faint ellipsis" style={{ display: 'block' }}>
                    {a.tag} · выдал {a.by.replace(' (панель)', '')} · {fmt(a.at)}
                  </span>
                </div>
                <span className={`pill ${a.level === 'full' ? 'on' : ''}`}>{levelLabel(a.level)}</span>
                <Button variant="ghost" size="sm" disabled={busy} onClick={() => change(a)}>
                  {a.level === 'full' ? 'Понизить' : 'Дать полный'}
                </Button>
                <Button variant="ghost" size="sm" icon={Trash2} disabled={busy} aria-label={`Закрыть доступ ${a.name}`} onClick={() => revoke(a)} />
              </div>
            ))}
          </div>
        )}
      </Tile>
    </div>
  );
}
