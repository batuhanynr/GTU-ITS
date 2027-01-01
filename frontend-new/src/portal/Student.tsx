import Select from '../components/Select';
import { useState, useEffect } from 'react';
import { ArrowLeft, LogOut, Plus } from 'lucide-react';
import ReleaseNotes, { useEnvironment } from '../components/ReleaseNotes';
import Ribbon from '../components/Ribbon';
import Planner from './Planner';
import Forms from './Forms';
import { Link, NavLink, useNavigate, useParams } from 'react-router-dom';
import Record, { documentLabels } from './Record';
import { useSampleDocuments } from './SampleDocuments';
import {
  signIn,
  date,
  openFile,
  client,
  session,
  errorText,
  stageNames,
  stageTones,
  type Account,
  type Application,
  type Term,
} from './model';

type Data = {
  owner: Account;
  terms: Term[];
  applications: Application[];
  scenarios?: { id: string; label: string }[];
};
const applicationPath = (id: string) => '/ogrenci/basvuru/' + encodeURIComponent(id);

export default function Student({ view = 'detail' }: { view?: 'detail' | 'applications' | 'documents' }) {
  const { id } = useParams();
  const navigate = useNavigate();
  const samples = useSampleDocuments();
  const environment = useEnvironment();
  const [data, set] = useState<Data>();
  const [busy, wait] = useState(false),
    [error, fail] = useState('');
  const [creating, create] = useState(false);
  useEffect(() => {
    create(false);
    fail('');
  }, [view, id]);
  const load = async () => set((await client.get('/')).data);
  const run = async (action: () => Promise<unknown>) => {
    wait(true);
    fail('');
    try {
      await action();
      if (sessionStorage.getItem(session)) await load();
    } catch (e) {
      fail(errorText(e));
    } finally {
      wait(false);
    }
  };
  useEffect(() => {
    if (sessionStorage.getItem(session)) void run(async () => {});
  }, []);
  useEffect(() => {
    if (!data || busy || creating) return;
    const refresh = () => {
      if (!document.hidden) load().catch((e) => fail(errorText(e)));
    };
    const id = setInterval(refresh, 30000);
    window.addEventListener('focus', refresh);
    return () => {
      clearInterval(id);
      window.removeEventListener('focus', refresh);
    };
  }, [data, busy, creating]);
  const current = id ? data?.applications.find((a) => a.id === id) : data?.applications[0];
  if (!data)
    return (
      <main className="entry">
        <section className="entry-brand">
          <div className="entry-brand-heading">
            <img src="/gtu-logo.png" alt="Gebze Teknik Üniversitesi" />
            <ReleaseNotes environment={environment} />
          </div>
          <h1>
            Öğrenci
            <br />
            portalı
          </h1>
          <Ribbon />
        </section>
        <div className="entry-form">
          <div className="login-box pf">
            <h2>Öğrenci girişi</h2>
            {environment === 'staging' && (
              <p className="pf-info">Test ortamı · Yalnızca örnek belgeler kullanın.</p>
            )}
            <p>Komisyonun verdiği erişim kodunu kullanın. Üniversite parolanızı girmeyin.</p>
            {error && <p role="alert">{error}</p>}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const values = Object.fromEntries(new FormData(e.currentTarget));
                run(async () => {
                  await signIn(values);
                });
              }}
            >
              <label>
                E-posta
                <input name="email" type="email" autoComplete="username" required />
              </label>
              <label>
                Erişim kodu
                <input name="code" type="password" autoComplete="current-password" required />
              </label>
              <button className="login-button" disabled={busy}>
                Giriş yap
              </button>
            </form>
            <a href="/personel">
              <ArrowLeft size={17} /> Personel girişi
            </a>
          </div>
        </div>
      </main>
    );
  return (
    <div className="portal">
      <header className="gtu-header">
        <div className="container">
          <img className="gtu-logo" src="/gtu-logo.png" alt="Gebze Teknik Üniversitesi" />
          <span className="brand-title">Öğrenci portalı</span>
          <ReleaseNotes environment={environment} />
          <button
            onClick={async () => {
              try {
                await client.post('/logout');
              } finally {
                sessionStorage.removeItem(session);
                location.replace('/ogrenci');
              }
            }}
          >
            <LogOut size={18} /> Çıkış
          </button>
        </div>
      </header>
      <nav aria-label="Öğrenci menüsü" className="student-tabs">
        <NavLink to="/ogrenci" end>Stajlarım</NavLink>
        <NavLink to="/ogrenci/basvurularim">Başvurularım</NavLink>
        <NavLink to="/ogrenci/belgelerim">Belgeler ve formlar</NavLink>
      </nav>
      <main>
        <section className={view === 'detail' ? 'student-heading' : 'student-heading plain'}>
          <h1>{{ detail: 'Stajlarım', applications: 'Başvurularım', documents: 'Belgeler ve formlar' }[view]}</h1>
          <p>
            {data.owner.name} · {data.owner.number}
          </p>
          {view === 'detail' && <Ribbon />}
        </section>
        <section className="pf">
          <div role="status" aria-live="polite">
            {data.applications
              .filter((a) => a.stage === 'REVIEW')
              .map((a) => (
                <p className="pf-info" key={a.id}>
                  Komisyon {a.company} başvurunuzu incelemeye başladı.
                </p>
              ))}
          </div>
          {data.scenarios && (
            <label className="pf-scenario">
              Test senaryosu
              <Select
                value={data.owner.id}
                disabled={busy}
                onChange={(e) => {
                  const id = e.target.value;
                  void run(async () => {
                    const response = await client.post('/demo-scenario', { id });
                    sessionStorage.setItem(session, response.data.key);
                    navigate('/ogrenci', { replace: true });
                    create(false);
                  });
                }}
              >
                {data.scenarios.map((scenario) => (
                  <option key={scenario.id} value={scenario.id}>
                    {scenario.label}
                  </option>
                ))}
              </Select>
            </label>
          )}
          {error && <p role="alert">{error}</p>}
          {view !== 'detail' ? (
            <section>
              {view === 'documents' && <h2>Yüklediğim belgeler</h2>}
              {!data.applications.length && <p>Henüz başvurunuz yok. <Link to="/ogrenci">Yeni başvuru</Link></p>}
              {data.applications.map((app) => (
                <article className="student-item" key={app.id}>
                  <h3><Link to={applicationPath(app.id)}>{app.company} · {app.term.name}</Link></h3>
                  {view === 'applications' ? (
                    <>
                      <p>{app.order === 'STAJ1' ? 'Staj 1' : 'Staj 2'} · {date(app.plan.start)} – {date(app.plan.end)}</p>
                      <span className="pill" data-tone={stageTones[app.stage]}>{stageNames[app.stage]}</span>
                    </>
                  ) : app.documents.length === 0 ? (
                    <p>Henüz belge yüklenmedi.</p>
                  ) : app.documents.map((file) => (
                    <div className="pf-row pf-file" key={file.id}>
                      <span>{documentLabels[file.kind as keyof typeof documentLabels] ?? file.kind} · {date(file.createdAt)}</span>
                      <button disabled={busy} onClick={() => run(() => openFile(file.id, false))}>
                        PDF aç
                      </button>
                    </div>
                  ))}
                </article>
              ))}
              {view === 'documents' && <Forms />}
            </section>
          ) : id && !current ? (
            <p role="alert">Başvuru bulunamadı. <Link to="/ogrenci/basvurularim">Başvurularıma dön</Link></p>
          ) : (
            <>
              {current && (
                <div className="pf-row">
                  <Select
                    aria-label="Staj dosyası"
                    value={creating ? '' : current.id}
                    onChange={(e) => {
                      navigate(applicationPath(e.target.value));
                      create(false);
                      fail('');
                    }}
                  >
                    {creating && (
                      <option disabled value="">
                        Başvurularım
                      </option>
                    )}
                    {data.applications.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.company} · {stageNames[a.stage]}
                      </option>
                    ))}
                  </Select>
                  <button
                    onClick={() => {
                      create(!creating);
                      fail('');
                    }}
                  >
                    {creating ? (
                      'Geri dön'
                    ) : (
                      <>
                        <Plus size={18} />
                        Yeni başvuru
                      </>
                    )}
                  </button>
                </div>
              )}
              <fieldset disabled={busy}>
                {!current || creating ? (
                  <Planner
                    key={data.owner.id}
                    terms={data.terms}
                    samples={samples}
                    run={(fn) =>
                      run(async () => {
                        const response = (await fn()) as { data: Application };
                        navigate(applicationPath(response.data.id));
                        create(false);
                      })
                    }
                  />
                ) : (
                  <Record key={current.id} app={current} run={run} samples={samples} />
                )}
              </fieldset>
              {current && !creating && (
                <p className="pf-foot">
                  Bu portalda yapılan işlem Teams’e veya dekanlık sistemine otomatik iletilmez.
                </p>
              )}
            </>
          )}
        </section>
      </main>
    </div>
  );
}
