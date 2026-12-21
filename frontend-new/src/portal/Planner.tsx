import { useState, useEffect, useMemo } from 'react';
import { CalendarDays, CircleHelp, Upload, ArrowRight, ChevronDown } from 'lucide-react';
import { SampleDocuments } from './SampleDocuments';
import DocumentHelp from '../pages/DocumentHelp';
import { readTimetable, weekdays } from '../obs/schedule';
import { client, errorText, date, type Term, type Plan, type Run } from './model';

export default function Planner({
  terms,
  run,
  samples = false,
}: {
  terms: Term[];
  run: Run;
  samples?: boolean;
}) {
  const [termId, choose] = useState(terms[0]?.id);
  const term = terms.find((t) => t.id === termId);
  const [start, from] = useState(''),
    [end, to] = useState('');
  const [mode, change] = useState('BREAK');
  const [groups, load] = useState<{ day: string; codes: string[] }[]>([]);
  const [off, exclude] = useState<number[]>([]);
  const [help, show] = useState(false);
  const [error, fail] = useState('');
  const [filename, setFilename] = useState('');
  const [reading, read] = useState(false);
  const [result, set] = useState<{ key: string; plan?: Plan; error?: string }>();
  const readFile = async (file: File) => {
    setFilename('');
    read(true);
    load([]);
    exclude([]);
    fail('');
    try {
      if (/\.pdf$/i.test(file.name)) {
        const body = new FormData();
        body.append('file', file);
        const { data } = await client.post<{ classes: Plan['classes'] }>('/timetable', body);
        load(data.classes.map(({ day, codes }) => ({ day: weekdays[day - 1], codes })));
      } else {
        const rows = await readTimetable(file);
        load(rows.map(({ day, lessons }) => ({ day, codes: [...new Set(lessons.map(l => l.code))] })));
      }
      setFilename(file.name);
    } catch (err) {
      fail(errorText(err));
    } finally {
      read(false);
    }
  };
  const ready = mode === 'BREAK' || (groups.length > 0 && groups.every((g) => g.day));
  const input = useMemo(() => {
    const classes =
      mode === 'BREAK'
        ? []
        : groups.map((g) => ({
            day: weekdays.indexOf(g.day) + 1,
            codes: g.codes,
          }));
    const work = [1, 2, 3, 4, 5].filter(
      (day) => mode === 'BREAK' || (!off.includes(day) && !classes.some((c) => c.day === day)),
    );
    return { termId, mode, start, end, classes, work };
  }, [groups, mode, off, termId, start, end]);
  const key = JSON.stringify(input);
  useEffect(() => {
    if (!start || !ready) return;
    const abort = new AbortController();
    client
      .post('/calendar', { ...input, end: end || start }, { signal: abort.signal })
      .then((r) => set({ key, plan: r.data }))
      .catch((e) => {
        if (!abort.signal.aborted) set({ key, error: errorText(e) });
      });
    return () => abort.abort();
  }, [key, input, start, end, ready]);
  const plan = result?.key === key ? result.plan : undefined;
  if (!term) return <p>Tanımlı dönem yok. Komisyonla iletişime geçin.</p>;
  const bounds = { min: term.startDate.slice(0, 10), max: term.endDate.slice(0, 10) };
  return (
    <form
      className="pf-plan"
      onSubmit={(e) => {
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        run(() =>
          client.post('/applications', { ...input, company: data.get('company'), order: data.get('order') }),
        );
      }}
    >
      <h2>
        <CalendarDays /> Staj planı
      </h2>
      <div className="pf-grid">
        <label>
          Staj
          <span className="pf-select">
            <select name="order">
              <option value="STAJ1">1. Staj</option>
              <option value="STAJ2">2. Staj</option>
            </select>
            <ChevronDown size={18} aria-hidden="true" />
          </span>
        </label>
        <label>
          Firma
          <input name="company" required minLength={2} maxLength={140} placeholder="Firma adı" />
        </label>
        <label>
          Dönem
          <span className="pf-select">
            <select
              value={termId}
              onChange={(e) => {
                choose(+e.target.value);
                from('');
                to('');
              }}
            >
              {terms.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
            <ChevronDown size={18} aria-hidden="true" />
          </span>
        </label>
        <label>
          Çalışma düzeni
          <span className="pf-select">
            <select value={mode} onChange={(e) => change(e.target.value)}>
              <option value="BREAK">Tatilde · hafta içi</option>
              <option value="TERM">Dönem içinde · OBS ile</option>
            </select>
            <ChevronDown size={18} aria-hidden="true" />
          </span>
        </label>
        <label>
          Başlangıç
          <input type="date" required {...bounds} value={start} onChange={(e) => from(e.target.value)} />
        </label>
        <label>
          Bitiş
          <input
            type="date"
            required
            {...bounds}
            min={start || bounds.min}
            value={end}
            onChange={(e) => to(e.target.value)}
          />
        </label>
      </div>
      <p className="pf-bounds">
        Dönem aralığı {date(bounds.min)} – {date(bounds.max)}. Hafta sonları, resmî tatiller ve yarım günler
        sayılmaz.
      </p>
      {mode === 'TERM' && (
        <>
          <div className="pf-obs">
            <div>
              <h3>OBS ders programı</h3>
              <span aria-live="polite">
                {reading ? 'Dosya okunuyor…' : filename || 'PDF, Excel (.xlsx) veya CSV'}
              </span>
            </div>
            <label className="pf-picker">
              <Upload size={18} /> {filename ? 'Dosyayı değiştir' : 'Dosya seç'}
              <input
                type="file"
                aria-label="OBS ders programı · PDF, Excel veya CSV"
                disabled={reading}
                accept=".pdf,.xlsx,.csv"
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  e.target.value = '';
                  await readFile(file);
                }}
              />
            </label>
            <button type="button" aria-expanded={help} onClick={() => show(!help)}>
              <CircleHelp size={18} /> Nasıl indirilir?
            </button>
          </div>
          {samples && (
            <SampleDocuments
              disabled={reading}
              useFile={readFile}
              onError={(e) => fail(e.message)}
              samples={[
                { name: 'ders-programi.xlsx', label: 'Üç boş iş günü' },
                { name: 'ders-programi-cakisma.xlsx', label: 'İki boş iş günü' },
              ]}
            />
          )}
          {help && <DocumentHelp topic="Ders programı" close={() => show(false)} />}
          {error && <p role="alert">{error}</p>}
          {groups.length > 0 && (
            <>
              <p>OBS günlerini kontrol edin. Dosyadan okunan ders kodları ve günler komisyonla paylaşılır.</p>
              {groups.map((g, i) => (
                <label key={i} className="pf-row">
                  {input.classes[i].codes.join(', ')}
                  <select
                    value={g.day}
                    onChange={(e) => {
                      exclude([]);
                      load(groups.map((v, j) => (i === j ? { ...v, day: e.target.value } : v)));
                    }}
                  >
                    <option value="">Gün seçin</option>
                    {weekdays.map((d) => (
                      <option key={d} disabled={groups.some((v, j) => j !== i && v.day === d)}>
                        {d}
                      </option>
                    ))}
                  </select>
                </label>
              ))}
            </>
          )}
          {ready && (
            <>
              <h3>Çalışacağınız günler</h3>
              <div className="pf-week">
                {weekdays.slice(0, 5).map((name, i) => {
                  const day = i + 1,
                    busy = input.classes.some((c) => c.day === day);
                  return (
                    <button
                      type="button"
                      key={day}
                      disabled={busy}
                      aria-pressed={input.work.includes(day)}
                      onClick={() =>
                        exclude(off.includes(day) ? off.filter((x) => x !== day) : [...off, day])
                      }
                    >
                      {name}
                      {busy ? ' · Ders' : ''}
                    </button>
                  );
                })}
              </div>
              {input.work.length < 3 && <p role="alert">Haftada en az üç tam boş gün gerekli.</p>}
            </>
          )}
        </>
      )}
      {result?.key === key && result.error && <p role="alert">{result.error}</p>}
      {plan && input.work.length >= 3 && (
        <div className="pf-row">
          {plan.options?.length ? (
            <>
              Bitiş tarihini hesapla
              {plan.options.map((o) => (
                <button type="button" key={o.days} aria-pressed={o.end === end} onClick={() => to(o.end)}>
                  {o.days} gün · {date(o.end)}
                </button>
              ))}
            </>
          ) : (
            'Dönem sonuna kadar 20 iş günü kalmıyor.'
          )}
        </div>
      )}
      {plan && end && (
        <div className="pf-info" role="status">
          <strong>{plan.eligible.length} uygun iş günü</strong> · 20, 30 veya 40 gün seçin.
          {plan.holidays.length > 0 && (
            <p>Tatil nedeniyle sayılmayan günler · {plan.holidays.map(date).join(', ')}</p>
          )}
          {plan.shortWeeks.length > 0 && <p>Üç günden kısa haftaları komisyon inceleyecek.</p>}
          {plan.mode === 'TERM' && (
            <details open>
              <summary>Ders nedeniyle dışarıda kalan tarihler</summary>
              {plan.classDates.map(date).join(', ') || 'Yok'}
            </details>
          )}
        </div>
      )}
      <div className="pf-actions">
        <p>Bu portalda yapılan işlem Teams’e veya dekanlık sistemine otomatik iletilmez.</p>
        <button
          className="primary"
          disabled={
            reading || !plan || !end || input.work.length < 3 || ![20, 30, 40].includes(plan.eligible.length)
          }
        >
          Planı kaydet ve belgelere geç <ArrowRight size={18} />
        </button>
      </div>
    </form>
  );
}
