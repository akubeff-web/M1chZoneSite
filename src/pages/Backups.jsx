import { useState } from 'react';
import { Archive, History, Send, Ticket, Trash2 } from 'lucide-react';
import { api } from '../api.js';
import { Button, Field, Modal, Select, Tile, useAction, useDraft, useToast } from '../components/ui.jsx';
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
      toast(`Канал очищен. Бэкап ${r.backupId}`);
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
        <p className="faint">Бэкапов нет. Они создаются автоматически перед каждой чисткой и при закрытии тикета.</p>
      ) : (
        <div className="list">
          {backups.map((b) => (
            <div className="list-item" key={b.id}>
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

  return (
    <Tile span="s12" icon={Ticket} title="Тикеты" onSave={save} dirty={dirty} saving={saving}>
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
      <div className="row wrap" style={{ alignItems: 'flex-end' }}>
        <div style={{ flex: '1 1 240px' }}>
          <Select label="Отправить панель с кнопкой в канал" value={panelChannel} onChange={setPanelChannel} options={textChannels(data)} />
        </div>
        <Button icon={Send} busy={sending} disabled={!panelChannel} onClick={send}>
          Отправить панель
        </Button>
      </div>
      <p className="faint">Закрытый тикет сохраняется в скрытый бэкап, затем канал удаляется. Сохрани настройки до отправки панели.</p>
    </Tile>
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
        <Tickets gid={gid} data={data} setData={setData} />
      </div>

      {restoring && <RestoreModal gid={gid} data={data} backup={restoring} onClose={() => setRestoring(null)} />}
      {purging && <PurgeModal gid={gid} data={data} setData={setData} onClose={() => setPurging(false)} />}
    </>
  );
}
