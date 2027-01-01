import Petition from './Petition';
import { Review } from './Review';
import { SampleDocuments, formSamples, transcriptSamples } from './SampleDocuments';
import { useState } from 'react';
import { CircleHelp, FileText, Upload, CheckCircle2 } from 'lucide-react';
import { weekdays } from '../obs/schedule';
import DocumentHelp, { type HelpTopic } from '../pages/DocumentHelp';
import api from '../services/api';
import { client, date, openFile, stageNames, stageTones, version, type Application, type Stage, type Run } from './model';
import './portal.css';

export const documentLabels = { form: 'Staj başvuru formu', transcript: 'Transkript', report: 'Staj raporu' } as const;
const steps = ['Başvuru', 'Komisyon incelemesi', 'Onay', 'Rapor teslimi', 'Tamamlandı'];
// The step that is waiting for someone right now. A declined application stops at the review.
const currentStep: { [stage in Stage]: number } = { DRAFT: 0, CHANGES: 0, SUBMITTED: 1, REVIEW: 1, DECLINED: 1, APPROVED: 3, REPORT: 3, RECEIVED: 5 };

export default function Record({
  app,
  staff = false,
  run,
  samples = false,
}: {
  app: Application;
  staff?: boolean;
  run: Run;
  samples?: boolean;
}) {
  const [note, setNote] = useState('');
  const [help, setHelp] = useState<HelpTopic>();
  const { stage, plan, documents, events } = app;
  const edit = ['DRAFT', 'CHANGES'].includes(stage);
  const report = ['APPROVED', 'REPORT', 'RECEIVED'].includes(stage);
  const last = events.at(-1);
  const move = (next: Stage) =>
    run(() =>
      (staff ? api : client).post(
        (staff ? '/portal/staff' : '') + '/' + app.id + '/stage',
        { stage: next, note },
        version(app),
      ),
    );
  const has = (kind: string) => documents.some((d) => d.kind === kind);
  const newReport = documents.some((d) => d.kind === 'report' && !d.submitted);
  return (
    <>
      <div className="pf-row">
        <h2>
          {app.order === 'STAJ1' ? '1.' : '2.'} Staj · {app.company}
        </h2>
        <strong role="status" className="pill" data-tone={stageTones[stage]}>
          {stageNames[stage]}
        </strong>
      </div>
      <p>
        {app.term.name} · {date(plan.start)} – {date(plan.end)} · {plan.eligible.length} iş günü
      </p>
      <ol className="pf-steps" aria-label="Staj aşamaları">
        {steps.map((name, i) => (
          <li key={name} data-done={i < currentStep[stage]} data-stopped={stage === 'DECLINED' && i === 1}
            aria-current={i === currentStep[stage] ? 'step' : undefined}>
            {name}
          </li>
        ))}
      </ol>
      {!staff && plan.mode === 'TERM' && [30, 40].includes(plan.eligible.length) && (
        <Petition key={app.id} id={app.id} />
      )}
      {!staff && edit && (
        <p>
          Staj fişinizi ve transkriptinizi PDF olarak ekleyin. Dosyalarınızı yalnızca gönderdiğinizde komisyon
          görebilir.
        </p>
      )}
      {staff && (
        <p>
          {app.owner.name} · {app.owner.number} · {app.owner.email}
        </p>
      )}
      {last?.note && (
        <p className="pf-info">
          <strong>Komisyon notu</strong> · {last.note}
        </p>
      )}
      <details open={staff && plan.mode === 'TERM'}>
        <summary>Çalışma planı ve ders günleri</summary>
        <p>Staj · {plan.work.map((d) => weekdays[d - 1]).join(', ')}</p>
        {plan.classes.map((c) => (
          <p key={c.day}>
            {weekdays[c.day - 1]} · {c.codes.join(', ')}
          </p>
        ))}
        {plan.shortWeeks.length > 0 && (
          <p className="pf-info">
            Üç iş gününden kısa haftalar · {plan.shortWeeks.map(date).join(', ')}. Dönem sınırı ve tatilleri
            kontrol edin.
          </p>
        )}
        <p>Çalışma tarihleri · {plan.eligible.map(date).join(', ')}</p>
      </details>
      {report && (
        <div className="pf-info">
          <h3>Staj teslimi · Tek PDF</h3>
          Özet ve günlüğü aynı aranabilir PDF’ye ekleyin. Özetin başına staj numaranızı yazın.
          {app.order === 'STAJ2' && ' İlk stajınızın firma adını ve tarihlerini de belirtin.'} Kodları metin
          olarak ekleyin.
          <p>
            <strong>İmzalı basılı rapor ve diğer belgeler ayrıca bölüme teslim edilir.</strong> Buradaki kayıt
            yalnız dijital teslimi gösterir.
          </p>
        </div>
      )}
      {(['form', 'transcript', 'report'] as const).map((kind) => {
        const files = documents.filter((d) => d.kind === kind);
        if (kind === 'report' && !report && !files.length) return null;
        const label = documentLabels[kind];
        const enabled = !staff && (kind === 'report' ? stage === 'APPROVED' : edit);
        const upload = (file: File) =>
          run(async () => {
            const body = new FormData();
            body.append('file', file);
            await client.put('/' + app.id + '/files/' + kind, body, version(app));
          });
        return (
          <div key={kind}>
            <div className="pf-row pf-file">
              {files.length ? <CheckCircle2 color="#087253" /> : <FileText />}
              <strong>{label}</strong>
              {!staff && label !== 'Staj raporu' && (
                <button
                  className="pf-help"
                  aria-label={label + ' yardımı'}
                  onClick={() => setHelp(help === label ? undefined : label)}
                >
                  <CircleHelp size={20} />
                </button>
              )}
              {files.length > 0 && (
                <button onClick={() => run(() => openFile(files[0].id, staff))}>PDF aç</button>
              )}
              {enabled && (
                <>
                  <input
                    hidden
                    id={app.id + kind}
                    aria-label={label}
                    type="file"
                    accept="application/pdf"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      e.target.value = '';
                      void upload(file);
                    }}
                  />
                  <button onClick={() => document.getElementById(app.id + kind)?.click()}>
                    <Upload size={16} />
                    {files.length ? 'Değiştir' : 'PDF yükle'}
                  </button>
                </>
              )}
            </div>
            {files[0]?.review && <Review review={files[0].review} />}
            {enabled && samples && (
              <SampleDocuments
                useFile={upload}
                onError={(error) =>
                  void run(async () => {
                    throw error;
                  })
                }
                samples={
                  kind === 'form'
                    ? formSamples
                    : kind === 'transcript'
                      ? transcriptSamples
                      : [
                          {
                            name: app.order === 'STAJ2' ? 'rapor-2.pdf' : 'rapor.pdf',
                            label: 'Aranabilir PDF',
                          },
                          { name: 'rapor-taranmis.pdf', label: 'Taranmış PDF' },
                        ]
                }
              />
            )}
            {help === label && <DocumentHelp topic={help} close={() => setHelp(undefined)} />}
            {files.length > 1 && (
              <details>
                <summary>Önceki sürümler</summary>
                {files.slice(1).map((f) => (
                  <button key={f.id} onClick={() => run(() => openFile(f.id, staff))}>
                    {new Date(f.createdAt).toLocaleString('tr-TR')}
                  </button>
                ))}
              </details>
            )}
          </div>
        );
      })}
      {events.length > 0 && (
        <ol className="pf-history" aria-label="Başvuru geçmişi">
          {events.map((e, i) => (
            <li key={i}>
              <strong>{stageNames[e.stage]}</strong> · {new Date(e.createdAt).toLocaleString('tr-TR')}
              {e.note && e !== last && <p>{e.note}</p>}
            </li>
          ))}
        </ol>
      )}
      {staff && ['REVIEW', 'REPORT'].includes(stage) && (
        <label>
          Öğrenciye not
          <textarea
            value={note}
            maxLength={800}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Düzeltme veya ret için gerekçe yazın."
          />
        </label>
      )}
      <div className="pf-row">
        {!staff && edit && (
          <button
            className="primary"
            disabled={
              !has('form') ||
              !has('transcript') ||
              (stage === 'CHANGES' && !documents.some((d) => !d.submitted))
            }
            onClick={() => move('SUBMITTED')}
          >
            Komisyona gönder
          </button>
        )}
        {!staff && stage === 'DRAFT' && (
          <button
            onClick={() => {
              if (confirm('Taslak ve ekleri silinsin mi?'))
                run(() => client.delete('/' + app.id, version(app)));
            }}
          >
            Taslağı sil
          </button>
        )}
        {!staff && stage === 'APPROVED' && (
          <button className="primary" disabled={!newReport} onClick={() => move('REPORT')}>
            Raporu teslim et
          </button>
        )}
        {staff && stage === 'SUBMITTED' && (
          <button className="primary" onClick={() => move('REVIEW')}>
            İncelemeye başla
          </button>
        )}
        {staff && stage === 'REVIEW' && (
          <>
            <button className="primary" onClick={() => move('APPROVED')}>
              Başvuruyu onayla
            </button>
            <button disabled={!note.trim()} onClick={() => move('CHANGES')}>
              Düzeltme iste
            </button>
            <button
              disabled={!note.trim()}
              onClick={() => {
                if (confirm('Başvuruyu reddetmek istiyor musunuz?')) move('DECLINED');
              }}
            >
              Reddet
            </button>
          </>
        )}
        {staff && stage === 'REPORT' && (
          <>
            <button className="primary" onClick={() => move('RECEIVED')}>
              Dijital teslimi kaydet
            </button>
            <button disabled={!note.trim()} onClick={() => move('APPROVED')}>
              Yeni rapor iste
            </button>
          </>
        )}
      </div>
    </>
  );
}
