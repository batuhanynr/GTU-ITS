import { useState, useEffect } from 'react';
import { ArrowLeft, LogOut, Plus } from 'lucide-react';
import ReleaseNotes, { useEnvironment } from '../components/ReleaseNotes';
import Ribbon from '../components/Ribbon';
import Planner from './Planner';
import Record from './Record';
import { useSampleDocuments } from './SampleDocuments';
import {
  signIn,
  client,
  session,
  errorText,
  stageNames,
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
export default function Student() {
  const samples = useSampleDocuments();
  const environment = useEnvironment();
  const [data, set] = useState<Data>();
  const [busy, wait] = useState(false),
    [error, fail] = useState('');
  const [selected, select] = useState('');
  const [creating, create] = useState(false);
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
  const current = data?.applications.find((a) => a.id === selected) || data?.applications[0];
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
            <a href="/">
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
      <main>
        <section className="student-heading">
          <h1>Stajlarım</h1>
          <p>
            {data.owner.name} · {data.owner.number}
          </p>
          <Ribbon />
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
              <select
                value={data.owner.id}
                disabled={busy}
                onChange={(e) => {
                  const id = e.target.value;
                  void run(async () => {
                    const response = await client.post('/demo-scenario', { id });
                    sessionStorage.setItem(session, response.data.key);
                    select('');
                    create(false);
                  });
                }}
              >
                {data.scenarios.map((scenario) => (
                  <option key={scenario.id} value={scenario.id}>
                    {scenario.label}
                  </option>
                ))}
              </select>
            </label>
          )}
          {current && (
            <div className="pf-row">
              <select
                aria-label="Staj dosyası"
                value={creating ? '' : current.id}
                onChange={(e) => {
                  select(e.target.value);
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
              </select>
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
          {error && <p role="alert">{error}</p>}
          <fieldset disabled={busy}>
            {!current || creating ? (
              <Planner
                key={data.owner.id}
                terms={data.terms}
                samples={samples}
                run={(fn) =>
                  run(async () => {
                    const response = (await fn()) as { data: Application };
                    select(response.data.id);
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
        </section>
      </main>
    </div>
  );
}
