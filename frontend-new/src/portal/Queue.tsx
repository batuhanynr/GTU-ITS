import { useContext, useEffect, useState } from 'react';
import { ChevronRight } from 'lucide-react';
import api from '../services/api';
import { CurrentUser } from '../services/currentUser';
import { errorText, stageNames, stageTones, type Application } from './model';
import Record from './Record';

export default function Queue() {
  const chair = useContext(CurrentUser)?.role.name === 'Commission Chair';
  const [apps, set] = useState<Application[]>([]);
  const [error, fail] = useState(''),
    [busy, wait] = useState(false);
  const [code, show] = useState(''),
    [filter, change] = useState('pending');
  const [selected, select] = useState('');
  async function run(action?: () => Promise<unknown>) {
    wait(true);
    fail('');
    try {
      await action?.();
      set((await api.get('/portal/staff')).data.applications);
    } catch (e) {
      fail(errorText(e));
    } finally {
      wait(false);
    }
  }
  useEffect(() => {
    void run();
  }, []);
  const pending = apps.filter((a) => ['REVIEW', 'SUBMITTED', 'REPORT'].includes(a.stage));
  const visible = filter === 'pending' ? pending : apps;
  const current = apps.find((a) => a.id === selected);
  return (
    <div className="pf">
      <h2>Öğrenci başvuruları</h2>
      {error && <p role="alert">{error}</p>}
      <fieldset disabled={busy}>
        {current ? (
          <>
            <button onClick={() => select('')}>Listeye dön</button>
            <Record app={current} key={current.version} staff run={run} />
          </>
        ) : (
          <>
            <div className="pf-row">
              <button aria-pressed={filter === 'pending'} onClick={() => change('pending')}>
                Bekleyenler ({pending.length})
              </button>
              <button aria-pressed={filter === 'all'} onClick={() => change('all')}>
                Tümü ({apps.length})
              </button>
              <button onClick={() => run()}>Yenile</button>
            </div>
            {visible.map((a) => (
              <button className="pf-item" key={a.id} onClick={() => select(a.id)}>
                <span>
                  <strong>{a.owner.name}</strong>
                  <small>{a.owner.number}</small>
                </span>
                <span>
                  {a.company}
                  <small>{a.order === 'STAJ1' ? 'Staj 1' : 'Staj 2'} · {a.term.name}</small>
                </span>
                <span className="pill" data-tone={stageTones[a.stage]}>{stageNames[a.stage]}</span>
                <ChevronRight size={18} aria-hidden="true" />
              </button>
            ))}
            {!visible.length && !busy && !error && <p>Bu listede başvuru yok.</p>}
            {chair && (
              <details
                onToggle={(e) => {
                  if (!e.currentTarget.open) show('');
                }}
              >
                <summary>Öğrenci erişimi oluştur</summary>
                {code ? (
                  <>
                    <p>
                      Bu kodu yalnızca ilgili öğrenciyle güvenli bir kanalda paylaşın. Kapatınca tekrar
                      gösterilmez.
                    </p>
                    <code>{code}</code>
                    <button onClick={() => show('')}>Kapat</button>
                  </>
                ) : (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      const body = Object.fromEntries(new FormData(e.currentTarget));
                      run(async () => show((await api.post('/portal/staff/accounts', body)).data.code));
                    }}
                  >
                    <div className="pf-grid">
                      <label>
                        Ad soyad
                        <input name="name" required minLength={2} />
                      </label>
                      <label>
                        Öğrenci numarası
                        <input name="number" required pattern="[0-9]{6,15}" />
                      </label>
                      <label>
                        E-posta
                        <input type="email" name="email" required />
                      </label>
                    </div>
                    <button className="primary">Kod oluştur</button>
                  </form>
                )}
              </details>
            )}
          </>
        )}
      </fieldset>
    </div>
  );
}
