import { useState } from 'react';
import { Archive, History, Info, MessageSquare, Send, Ticket, Trash2 } from 'lucide-react';
import { api } from '../api.js';
import { Button, Empty, Field, Modal, Select, Tile, useAction, useDraft, useToast } from '../components/ui.jsx';
import { categories, channelName, roleOptions, textChannels } from './options.js';

const fmt = (iso) => new Date(iso).toLocaleString('ru-RU', { dateStyle: 'short', timeStyle: 'short' });

function RestoreModal({ gid, data, backup, onClose }) {
  const toast = useToast();
  const [busy, run] = useAction();
  const [channelId, setChannelId] = useState(null);

  const restore = async () => {
    const r = await run(() => api.post(`/guilds/${gid}/backups/${backup.id}/restore`, { channelId }));
    if (r) {
      toast(`Восстановлено сообщений: ${r.restored}`);
      onClose();
    }
  };

  return (
    <Modal title="Восстановить бэкап" onClose={onClose}>
      <p className="muted">
        Сообщения из #{backup.channelName} ({backup.count}) будут отправлены в выбранный канал от имени вебхука. Это
        может занять несколько минут.
      </p>
      <Select label="Куда восстановить" value={channelId} onChange={setChannelId} options={textChannels(data)} />
      <div className="row" style={{ justifyContent: 'flex-end' }}>
        <Button onClick={onClose}>Отмена</Button>
        <Button variant="primary" busy={busy} disabled={!channelId} onClick={restore}>
          Восстановить
        </Button>
      </div>
    </Modal>
  );
}

function PurgeModal({ gid, data, onClose, setData }) {
  const toast = useToast();
  const [busy, run] = useAction();
  const [channelId, setChannelId] = useState(null);
  const [confirm, setConfirm] = useState('');
  const name = channelName(data, channelId);

  const purge = async () => {
    const r = await run(() => api.post(`/guilds/${gid}/purge`, { channelId, confirm }));
    if (r) {
      toast('Канал очищен, история сохранена в бэкап');
      setData(await api.get(`/guilds/${gid}`));
      onClose();
    }
  };

  return (
    <Modal title="Очистить канал полностью" onClose={onClose}>
      <p className="muted">
        Бот сохранит все сообщения в скрытый бэкап, пересоздаст канал с теми же правами и удалит старый. Настройки панели,
        указывающие на этот канал, переедут на новый.
      </p>
      <Select
        label="Канал"
        value={channelId}
        onChange={(v) => {
          setChannelId(v);
          setConfirm('');
        }}
        options={textChannels(data)}
      />
      {name && (
        <Field label={`Для подтверждения введи название канала: ${name}`}>
          {(id) => <input id={id} className="input mono" value={confirm} onChange={(e) => setConfirm(e.target.value)} />}
        </Field>
      )}
      <div className="row" style={{ justifyContent: 'flex-end' }}>
        <Button onClick={onClose}>Отмена</Button>
        <Button variant="danger" busy={busy} disabled={!name || confirm !== name} onClick={purge}>
          Очистить
        </Button>
      </div>
    </Modal>
  );
}

function BackupList({ data, onRestore }) {
  const { backups, isAdmin } = data;
  return (
    <Tile span="s7 r2" icon={Archive} title={`Бэкапы (${backups.length})`}>
      {backups.length === 0 ? (
        <Empty icon={Archive} title="Бэкапов пока нет">
          Они появятся сами перед каждой чисткой и при закрытии тикета. Можно сделать и вручную справа.
        </Empty>
      ) : (
        <div className="list">
          {backups.map((b) => (
            <div className="list-item" key={b.id}>
              <span className="module-ico"><MessageSquare className="icon" size={16} /></span>
              <div className="grow">
                <div className="ellipsis"># {b.channelName}</div>
                <span className="faint">
                  {b.count} сообщ. · {b.reason} · {fmt(b.createdAt)}
                </span>
              </div>
              {isAdmin && (
                <Button variant="ghost" size="sm" icon={History} onClick={() => onRestore(b)}>
                  Восстановить
                </Button>
              )}
            </div>
          ))}
        </div>
      )}
    </Tile>
  );
}

function CreateBackup({ gid, data, setData }) {
  const [busy, run] = useAction();
  const [channelId, setChannelId] = useState(null);

  const create = async () => {
    const next = await run(() => api.post(`/guilds/${gid}/backups`, { channelId }), 'Бэкап создан');
    if (next) setData(next);
  };

  return (
    <Tile span="s5" icon={Archive} title="Бэкап без чистки">
      <p className="muted">Копия сообщений канала. Сам канал не трогается.</p>
      <Select label="Канал" value={channelId} onChange={setChannelId} options={textChannels(data)} />
      <div className="tile-foot">
        <Button variant="primary" size="sm" busy={busy} disabled={!channelId} onClick={create}>
          Сделать бэкап
        </Button>
      </div>
    </Tile>
  );
}

function Tickets({ gid, data, setData }) {
  const [saving, runSave] = useAction();
  const [sending, runSend] = useAction();
  const { draft, patch, dirty } = useDraft(data.tickets);
  const [panelChannel, setPanelChannel] = useState(null);

  const save = async () => {
    const next = await runSave(() => api.put(`/guilds/${gid}/tickets`, draft), 'Тикеты сохранены');
    if (next) setData(next);
  };
  const send = () =>
    runSend(() => api.post(`/guilds/${gid}/tickets/panel`, { channelId: panelChannel }), 'Панель тикетов отправлена');

  const settings = (
    <Tile span="s7" icon={Ticket} title="Настройки" onSave={save} dirty={dirty} saving={saving}>
      <div className="row wrap" style={{ alignItems: 'flex-start' }}>
        <div style={{ flex: '1 1 240px' }}>
          <Select
            label="Категория для тикетов"
            value={draft.categoryId}
            onChange={(categoryId) => patch({ categoryId })}
            options={categories(data)}
            placeholder="Без категории"
          />
        </div>
        <div style={{ flex: '1 1 240px' }}>
          <Select
            label="Роль поддержки"
            value={draft.supportRoleId}
            onChange={(supportRoleId) => patch({ supportRoleId })}
            options={roleOptions(data)}
            placeholder="Только администраторы"
          />
        </div>
      </div>
      <div className="hint">
        <Info className="icon" size={16} />
        <span>Закрытый тикет сохраняется в скрытый бэкап, затем канал удаляется.</span>
      </div>
    </Tile>
  );

  const panel = (
    <Tile span="s5" icon={Send} title="Панель с кнопкой">
      <div className="wpreview">
        <span className="msg-ava">
          <img src="/logo.webp" alt="" width="34" height="34" />
        </span>
        <div style={{ minWidth: 0 }}>
          <div className="msg-name">
            M1ch zone <span className="bot">БОТ</span>
          </div>
          <div className="embed" style={{ '--c': '#4e5058' }}>
            <b>Нужна помощь?</b>
            <p>Нажми кнопку, бот откроет отдельный канал.</p>
            <span className="dbtn"><Ticket className="icon" size={13} />Создать тикет</span>
          </div>
        </div>
      </div>
      <Select label="Куда отправить" value={panelChannel} onChange={setPanelChannel} options={textChannels(data)} />
      {dirty && <p className="faint">Сначала сохрани настройки слева, иначе тикеты откроются по старым.</p>}
      <div className="tile-foot">
        <Button variant="primary" size="sm" icon={Send} busy={sending} disabled={!panelChannel || dirty} onClick={send}>
          Отправить панель
        </Button>
      </div>
    </Tile>
  );

  return (
    <>
      {settings}
      {panel}
    </>
  );
}

export default function Backups({ gid, data, setData }) {
  const [restoring, setRestoring] = useState(null);
  const [purging, setPurging] = useState(false);

  return (
    <>
      <div className="bento">
        <BackupList data={data} onRestore={setRestoring} />
        {data.isAdmin ? (
          <>
            <CreateBackup gid={gid} data={data} setData={setData} />
            <Tile span="s5" icon={Trash2} title="Полная чистка" className="danger">
              <p className="muted">Канал пересоздаётся, история сохраняется в бэкап. Действие необратимо для самого канала.</p>
              <div className="tile-foot">
                <Button variant="danger" size="sm" icon={Trash2} onClick={() => setPurging(true)}>
                  Очистить канал
                </Button>
              </div>
            </Tile>
          </>
        ) : (
          <Tile span="s5" icon={Archive} title="Нужен полный доступ">
            <p className="muted">Создание бэкапов, восстановление и чистка каналов доступны владельцу, тому, кто добавил бота, и тем, у кого полный доступ.</p>
          </Tile>
        )}
      </div>

      {restoring && <RestoreModal gid={gid} data={data} backup={restoring} onClose={() => setRestoring(null)} />}
      {purging && <PurgeModal gid={gid} data={data} setData={setData} onClose={() => setPurging(false)} />}
    </>
  );
}

export function TicketsSection({ gid, data, setData }) {
  return (
    <div className="bento">
      <Tickets gid={gid} data={data} setData={setData} />
    </div>
  );
}
