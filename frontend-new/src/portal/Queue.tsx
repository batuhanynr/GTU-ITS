import { useContext, useEffect, useState } from 'react';
import { ChevronRight, RefreshCw } from 'lucide-react';
import FilterHead, { TableCount, useTableFilters, type Column } from '../components/FilterHead';
import SearchField from '../components/SearchField';
import { typeName } from '../components/studentColumns';
import { matchesStudent } from '../services/matchesStudent';
import api from '../services/api';
import { CurrentUser } from '../services/currentUser';
import { date, errorText, stageNames, stageTones, type Application } from './model';
import Record from './Record';

const lastChange = (app: Application) => app.events.map((event) => event.createdAt).sort().at(-1) ?? '';
const columns: Record<string, Column<Application>> = {
  student: { label: 'Öğrenci', value: (app) => `${app.owner.name} · ${app.owner.number}` },
  company: { label: 'Staj yeri', value: (app) => app.company },
  type: { label: 'Tür', value: (app) => typeName(app.order) },
  term: { label: 'Dönem', value: (app) => app.term.name },
  stage: { label: 'Durum', value: (app) => stageNames[app.stage] },
  changed: { label: 'Son işlem', value: (app) => date(lastChange(app)) || 'Yok', sort: lastChange },
};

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
  const [query, search] = useState('');
  const listed = filter === 'pending' ? pending : apps;
  const table = useTableFilters(
    listed.filter((a) => matchesStudent({ id: a.owner.number, name: a.owner.name }, query)),
    columns,
  );
  const current = apps.find((a) => a.id === selected);
  return (
    <div>
      {!current && <h2>Öğrenci başvuruları</h2>}
      {!current && <p>Bir başvuruyu açmak için satırına tıklayın. Sütun başlıklarından sıralayıp filtreleyebilirsiniz.</p>}
      {error && <p className="error-message" role="alert">{error}</p>}
      <fieldset className="plain-fieldset" disabled={busy}>
        {current ? (
          <div className="pf">
            <button onClick={() => select('')}>Listeye dön</button>
            <Record app={current} key={current.version} staff run={run} />
          </div>
        ) : (
          <>
            <div className="filters-card filter-row">
              <div className="filter-group segments" role="group" aria-label="Başvurular">
                <button aria-pressed={filter === 'pending'} onClick={() => change('pending')}>
                  Bekleyenler ({pending.length})
                </button>
                <button aria-pressed={filter === 'all'} onClick={() => change('all')}>
                  Tümü ({apps.length})
                </button>
              </div>
              <SearchField value={query} onChange={search} />
              <button className="action" onClick={() => run()}>
                <RefreshCw size={17} aria-hidden="true" /> Yenile
              </button>
            </div>
            <div className="table-container-card">
              <div className="table-header-info">
                <h3>{filter === 'pending' ? 'İnceleme bekleyenler' : 'Tüm başvurular'}</h3>
                <TableCount shown={table.visible.length} total={listed.length} noun="başvuru" filtered={table.filtered} clear={table.clear} />
              </div>
              <table className="styled-table stack">
                <thead>
                  <tr>
                    {Object.keys(columns).map((key) => <FilterHead key={key} {...table.head(key)} />)}
                    <th aria-label="Başvuruyu aç" />
                  </tr>
                </thead>
                <tbody>
                  {table.visible.map((a) => (
                    <tr key={a.id} className="row-open">
                      <td>
                        <button className="row-link" onClick={() => select(a.id)}>{a.owner.name}</button>
                        <small>{a.owner.number}</small>
                      </td>
                      <td>{a.company}</td>
                      <td>{typeName(a.order)}</td>
                      <td>{a.term.name}</td>
                      <td><span className="pill" data-tone={stageTones[a.stage]}>{stageNames[a.stage]}</span></td>
                      <td>{date(lastChange(a)) || '—'}</td>
                      <td><ChevronRight size={18} aria-hidden="true" /></td>
                    </tr>
                  ))}
                  {!table.visible.length && (
                    <tr>
                      <td colSpan={7}>{busy ? 'Yükleniyor…' : listed.length ? 'Filtrelere uyan başvuru yok.' : 'Bu listede başvuru yok.'}</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
            {chair && (
              <details className="pf access-form"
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
