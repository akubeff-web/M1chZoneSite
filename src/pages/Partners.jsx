import { useState } from 'react';
import { Check, Copy, ExternalLink, Handshake, Trash2, X } from 'lucide-react';
import { api } from '../api.js';
import { Button, Empty, Field, Modal, Tile, useAction, useToast } from '../components/ui.jsx';

const STATUS = {
  submitted: { label: 'На рассмотрении', dot: 'warn' },
  approved: { label: 'Одобрен', dot: 'ok' },
  rejected: { label: 'Отклонён', dot: 'danger' },
};
const fmt = (iso) => (iso ? new Date(iso).toLocaleDateString('ru-RU', { dateStyle: 'short' }) : '');

function PartnerCard({ gid, partner, setData }) {
  const toast = useToast();
  const [busy, run] = useAction();
  const [rejecting, setRejecting] = useState(false);
  const [note, setNote] = useState('');
  const st = STATUS[partner.status];
  const f = partner.form;

  const review = async (decision) => {
    const next = await run(
      () => api.post(`/guilds/${gid}/partners/${partner.code}/review`, { decision, note }),
      decision === 'approve' ? 'Партнёр одобрен' : 'Заявка отклонена',
    );
    if (next) {
      setData(next);
      setRejecting(false);
    }
  };
  const remove = async () => {
    const next = await run(() => api.del(`/guilds/${gid}/partners/${partner.code}`), 'Партнёр удалён');
    if (next) setData(next);
  };
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(partner.link);
      toast('Ссылка скопирована');
    } catch {
      toast('Не удалось скопировать ссылку', 'error');
    }
  };

  return (
    <Tile span="s6">
      <div className="row between">
        <div style={{ minWidth: 0 }}>
          <h3 className="ellipsis">{f?.name}</h3>
          <span className="faint">{partner.applicantTag} · {fmt(partner.submittedAt)}</span>
        </div>
        <span className="badge"><span className={`dot ${st.dot}`} />{st.label}</span>
      </div>

      <div className="stack tight">
        <p style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{f?.about}</p>
        <p className="muted" style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>Предлагают: {f?.offer}</p>
        <span className="faint">Аудитория: {f?.audience}</span>
        {partner.note && <span className="faint">Причина отказа: {partner.note}</span>}
      </div>

      <div className="tile-foot" style={{ justifyContent: 'space-between', flexWrap: 'wrap' }}>
        <div className="row">
          <a className="btn sm" href={f?.link} target="_blank" rel="noopener noreferrer nofollow ugc">
            <ExternalLink className="icon" size={14} />Проект
          </a>
          <Button size="sm" icon={Copy} onClick={copy}>Ссылка</Button>
        </div>
        <div className="row">
          {partner.status === 'submitted' ? (
            <>
              <Button size="sm" variant="danger" icon={X} onClick={() => setRejecting(true)}>Отклонить</Button>
              <Button size="sm" variant="primary" icon={Check} busy={busy} onClick={() => review('approve')}>Одобрить</Button>
            </>
          ) : (
            <Button size="sm" variant="ghost" icon={Trash2} busy={busy} onClick={remove}>Удалить</Button>
          )}
        </div>
      </div>

      {rejecting && (
        <Modal title="Отклонить заявку" onClose={() => setRejecting(false)}>
          <Field label="Причина (необязательно, увидит автор)">
            {(id) => <input id={id} className="input" maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} />}
          </Field>
          <div className="row" style={{ justifyContent: 'flex-end' }}>
            <Button onClick={() => setRejecting(false)}>Отмена</Button>
            <Button variant="danger" busy={busy} onClick={() => review('reject')}>Отклонить</Button>
          </div>
        </Modal>
      )}
    </Tile>
  );
}

export default function Partners({ gid, data, setData }) {
  const list = data.partners;
  const pending = list.filter((p) => p.status === 'submitted');
  const rest = list.filter((p) => p.status !== 'submitted');

  return (
    <div className="bento">
      <Tile span="s12" icon={Handshake} title="Как это работает" aside={<span className="faint">на рассмотрении: {pending.length} · всего: {list.length}</span>}>
        <p className="muted">
          Заявки приходят из тикетов: игрок нажимает «Стать партнёром», бот отправляет ему личную ссылку на сайт, и
          заявка заполняется там. Одобренный партнёр получает роль и публичную страницу по этой же ссылке.
        </p>
      </Tile>

      {list.length === 0 && (
        <Tile span="s12">
          <Empty icon={Handshake} title="Заявок пока нет">
            Первая появится, когда кто-то нажмёт «Стать партнёром» в тикете и заполнит форму по ссылке от бота.
          </Empty>
        </Tile>
      )}
      {[...pending, ...rest].map((p) => (
        <PartnerCard key={p.code} gid={gid} partner={p} setData={setData} />
      ))}
    </div>
  );
}
