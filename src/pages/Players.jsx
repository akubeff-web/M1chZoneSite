import { useState } from 'react';
import { Swords, Trash2, TriangleAlert, UserX } from 'lucide-react';
import { api } from '../api.js';
import { Avatar, Button, Field, MemberPicker, Modal, Select, Tile, useAction, useToast } from '../components/ui.jsx';
import { textChannels } from './options.js';

const fmt = (iso) => new Date(iso).toLocaleDateString('ru-RU', { dateStyle: 'short' });

const STEPS = [
  ['1', 'мут на 1 час'],
  ['2', 'мут на 24 часа'],
  ['3', 'мут на 7 дней и роль DS BANNED'],
];

function IssueWarn({ gid, setData }) {
  const toast = useToast();
  const [busy, run] = useAction();
  const [member, setMember] = useState(null);
  const [reason, setReason] = useState('');

  const send = async (mode) => {
    const r = await run(() => api.post(`/guilds/${gid}/warns`, { userId: member.id, reason, mode }));
    if (!r) return;
    setData(r.state);
    const parts = [`${member.name}: варн ${r.result.count}/3`];
    if (r.result.banned) parts.push('DS BANNED');
    toast(parts.join(', '), r.result.problems.length ? 'error' : 'ok');
    if (r.result.problems.length) toast(r.result.problems[0], 'error');
    setMember(null);
    setReason('');
  };

  return (
    <Tile span="s5" icon={TriangleAlert} title="Выдать предупреждение">
      <div className="list">
        {STEPS.map(([n, text]) => (
          <div className="list-item" key={n}>
            <span className="count">{n}</span>
            <span className="grow">{text}</span>
          </div>
        ))}
      </div>
      {member ? (
        <div className="list-item">
          <Avatar src={member.avatar} name={member.name} size={28} />
          <span className="grow ellipsis">{member.name}</span>
          <Button variant="ghost" size="sm" onClick={() => setMember(null)}>Другой</Button>
        </div>
      ) : (
        <MemberPicker gid={gid} onPick={setMember} />
      )}
      <Field label="Причина">
        {(id) => <input id={id} className="input" value={reason} maxLength={200} onChange={(e) => setReason(e.target.value)} />}
      </Field>
      <div className="tile-foot">
        <Button icon={TriangleAlert} busy={busy} disabled={!member || !reason.trim()} onClick={() => send('one')}>
          Выдать варн
        </Button>
        <Button variant="danger" icon={UserX} busy={busy} disabled={!member || !reason.trim()} onClick={() => send('three')}>
          Сразу 3 варна и DS BANNED
        </Button>
      </div>
      <p className="faint">Второй вариант доводит число варнов до трёх: мут на неделю и роль DS BANNED сразу.</p>
    </Tile>
  );
}

function WarnList({ gid, data, setData }) {
  const [busy, run] = useAction();
  const remove = async (userId, warnId) => {
    const next = await run(() => api.del(`/guilds/${gid}/warns/${userId}/${warnId}`), 'Варн снят');
    if (next) setData(next);
  };

  return (
    <Tile span="s7" icon={UserX} title={`Предупреждения (${data.warns.length})`}>
      {data.warns.length === 0 ? (
        <p className="faint">Ни у кого нет предупреждений.</p>
      ) : (
        <div className="stack">
          {data.warns.map((w) => (
            <div className="stack tight" key={w.userId}>
              <div className="row">
                <Avatar src={w.avatar} name={w.tag ?? '?'} size={30} />
                <span className="grow ellipsis">{w.tag}</span>
                {w.banned && <span className="pill on"><span className="dot danger" />DS BANNED</span>}
                <span className={`count ${w.count >= 3 ? 'hot' : ''}`}>{w.count}/3</span>
              </div>
              <div className="list">
                {w.items.map((i) => (
                  <div className="list-item" key={i.id}>
                    <div className="grow">
                      <div className="ellipsis">{i.reason}</div>
                      <span className="faint">{i.by} · {fmt(i.at)}</span>
                    </div>
                    <Button
                      variant="ghost"
                      size="sm"
                      icon={Trash2}
                      disabled={busy}
                      aria-label="Снять варн"
                      onClick={() => remove(w.userId, i.id)}
                    />
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </Tile>
  );
}

function Clans({ gid, data, setData }) {
  const [saving, runSave] = useAction();
  const [busy, run] = useAction();
  const [target, setTarget] = useState(null);
  const [channelId, setChannelId] = useState(data.clans.appChannelId);

  const save = async () => {
    const next = await runSave(() => api.put(`/guilds/${gid}/clans/config`, { channelId }), 'Канал заявок сохранён');
    if (next) setData(next);
  };
  const disband = async () => {
    const next = await run(() => api.del(`/guilds/${gid}/clans/${target.id}`), 'Клан распущен');
    if (next) {
      setData(next);
      setTarget(null);
    }
  };

  return (
    <>
      <Tile span="s5" icon={Swords} title="Заявки на кланы" onSave={save} dirty={channelId !== data.clans.appChannelId} saving={saving}>
        <Select label="Канал, куда приходят заявки" value={channelId} onChange={setChannelId} options={textChannels(data)} />
        <p className="faint">
          Игрок подаёт заявку командой /clan apply. Администратор одобряет её кнопкой: создаются роль, голосовой и
          текстовый каналы, которые видит только клан.
        </p>
      </Tile>

      <Tile span="s7" icon={Swords} title={`Кланы (${data.clans.list.length})`}>
        {data.clans.list.length === 0 ? (
          <p className="faint">Кланов пока нет.</p>
        ) : (
          <div className="list">
            {data.clans.list.map((c) => (
              <div className="list-item" key={c.id}>
                <div className="grow">
                  <div className="ellipsis">{c.name}</div>
                  <span className="faint">лидер {c.leaderTag} · {c.members} участн. · {fmt(c.createdAt)}</span>
                </div>
                <Button variant="ghost" size="sm" icon={Trash2} aria-label={`Распустить ${c.name}`} onClick={() => setTarget(c)} />
              </div>
            ))}
          </div>
        )}
      </Tile>

      {target && (
        <Modal title="Распустить клан" onClose={() => setTarget(null)}>
          <p className="muted">
            Клан «{target.name}»: роль, голосовой и текстовый каналы будут удалены вместе с перепиской чата.
          </p>
          <div className="row" style={{ justifyContent: 'flex-end' }}>
            <Button onClick={() => setTarget(null)}>Отмена</Button>
            <Button variant="danger" busy={busy} onClick={disband}>Распустить</Button>
          </div>
        </Modal>
      )}
    </>
  );
}

export default function Players(props) {
  return (
    <div className="bento">
      <IssueWarn gid={props.gid} setData={props.setData} />
      <WarnList {...props} />
      <Clans {...props} />
    </div>
  );
}
