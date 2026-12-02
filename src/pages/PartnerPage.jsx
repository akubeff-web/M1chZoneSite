import { useEffect, useState } from 'react';
import { ExternalLink, Handshake, LogIn, Send } from 'lucide-react';
import { API_BASE, api } from '../api.js';
import { Button, Field, GuildIcon, Tile, useAction } from '../components/ui.jsx';

const FIELDS = [
  { key: 'name', label: 'Название проекта', max: 60, type: 'input' },
  { key: 'link', label: 'Ссылка на сервер или канал', max: 200, type: 'input', placeholder: 'https://discord.gg/...' },
  { key: 'audience', label: 'Размер аудитории', max: 40, type: 'input', placeholder: 'Например, 1200 участников' },
  { key: 'about', label: 'О проекте', max: 800, type: 'area', hint: 'От 20 символов: чем занимаетесь и кто у вас собирается.' },
  { key: 'offer', label: 'Что предлагаете партнёрам', max: 500, type: 'area', hint: 'От 10 символов: взаимный пиар, ивенты, ресурсы.' },
];

const loginHref = (code) => `${API_BASE}/api/auth/login?return=${encodeURIComponent(`/p/${code}`)}`;

function Summary({ form }) {
  return (
    <div className="list">
      {FIELDS.map((f) => (
        <div className="list-item" key={f.key} style={{ alignItems: 'flex-start' }}>
          <span className="faint" style={{ width: 150, flex: 'none' }}>{f.label}</span>
          <span className="grow" style={{ overflowWrap: 'anywhere', whiteSpace: 'pre-wrap' }}>{form[f.key]}</span>
        </div>
      ))}
    </div>
  );
}

function ApplyForm({ code, onDone, initial }) {
  const [busy, run] = useAction();
  const [form, setForm] = useState(initial ?? { name: '', link: '', audience: '', about: '', offer: '' });

  const submit = async (e) => {
    e.preventDefault();
    const view = await run(() => api.post(`/partners/${code}/submit`, form), 'Заявка отправлена');
    if (view) onDone(view);
  };

  return (
    <form className="stack" onSubmit={submit}>
      {FIELDS.map((f) => (
        <Field key={f.key} label={f.label}>
          {(id) =>
            f.type === 'area' ? (
              <textarea
                id={id}
                className="textarea"
                maxLength={f.max}
                value={form[f.key]}
                onChange={(e) => setForm({ ...form, [f.key]: e.target.value })}
              />
            ) : (
              <input
                id={id}
                className="input"
                maxLength={f.max}
                placeholder={f.placeholder}
                value={form[f.key]}
                onChange={(e) => setForm({ ...form, [f.key]: e.target.value })}
              />
            )
          }
        </Field>
      ))}
      <div className="tile-foot">
        <Button type="submit" variant="primary" icon={Send} busy={busy} disabled={FIELDS.some((f) => !form[f.key].trim())}>
          Отправить заявку
        </Button>
      </div>
    </form>
  );
}

function PublicPage({ view }) {
  const p = view.partner;
  return (
    <div className="bento">
      <Tile span="s12" className="big invert">
        <div className="row" style={{ gap: 16 }}>
          <GuildIcon guild={{ name: p.name, icon: view.guild.icon }} size={64} />
          <div className="stack tight" style={{ minWidth: 0 }}>
            <h1 style={{ overflowWrap: 'anywhere' }}>{p.name}</h1>
            <span className="faint">Партнёр сервера {view.guild.name}</span>
          </div>
        </div>
        <p style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{p.about}</p>
        <div className="row wrap">
          <a className="btn" href={p.link} target="_blank" rel="noopener noreferrer nofollow ugc">
            <ExternalLink className="icon" size={16} />
            Перейти к проекту
          </a>
          <span className="faint">Аудитория: {p.audience}</span>
        </div>
      </Tile>
      <Tile span="s12" icon={Handshake} title="Что предлагают партнёрам">
        <p style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{p.offer}</p>
      </Tile>
    </div>
  );
}

export default function PartnerPage({ code }) {
  const [view, setView] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    let alive = true;
    api
      .get(`/partners/${code}`)
      .then((v) => alive && setView(v))
      .catch((e) => alive && setError(e.message));
    return () => {
      alive = false;
    };
  }, [code]);

  if (error) {
    return (
      <main className="page">
        <div className="page-head"><h2>{error}</h2></div>
      </main>
    );
  }
  if (!view) return <main className="page"><div className="skeleton" /></main>;
  if (view.status === 'approved') return <main className="page"><PublicPage view={view} /></main>;

  const editable = view.isApplicant && ['new', 'rejected'].includes(view.status);

  return (
    <main className="page">
      <div className="page-head">
        <h1>Заявка на партнёрство</h1>
        <p className="muted">Сервер {view.guild.name}</p>
      </div>
      <div className="bento">
        {!view.loggedIn && (
          <Tile span="s12" icon={Handshake} title="Нужен вход">
            <p className="muted">Эту заявку открывает тот, кто её создал. Войди через Discord тем же аккаунтом.</p>
            <div className="tile-foot">
              <a className="btn primary" href={loginHref(code)}>
                <LogIn className="icon" size={16} />
                Войти через Discord
              </a>
            </div>
          </Tile>
        )}

        {view.loggedIn && !view.isApplicant && !view.canReview && (
          <Tile span="s12" icon={Handshake} title="Страница ещё не открыта">
            <p className="muted">Партнёрская страница появится здесь после одобрения заявки.</p>
          </Tile>
        )}

        {view.status === 'rejected' && view.isApplicant && (
          <Tile span="s12" title="Заявка отклонена">
            <p className="muted">Причина: {view.note || 'не указана'}. Исправь данные ниже и отправь заявку заново.</p>
          </Tile>
        )}

        {editable && (
          <Tile span="s12" icon={Handshake} title="Расскажи о проекте">
            <ApplyForm code={code} initial={view.form} onDone={setView} />
          </Tile>
        )}

        {view.status === 'submitted' && view.form && (
          <Tile span="s12" icon={Handshake} title="Заявка на рассмотрении">
            <p className="muted">
              Администрация сервера рассмотрит её на сайте. Решение придёт в тикет и в личные сообщения.
            </p>
            <Summary form={view.form} />
          </Tile>
        )}

        {view.canReview && !view.isApplicant && view.form && (
          <Tile span="s12" title={`Заявка от ${view.applicantTag}`}>
            <Summary form={view.form} />
            <div className="tile-foot">
              <a className="btn" href="/#/">Открыть панель</a>
            </div>
          </Tile>
        )}
      </div>
    </main>
  );
}
