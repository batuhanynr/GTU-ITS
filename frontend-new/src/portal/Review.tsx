export type FileReview =
  | { kind: 'report' | 'transcript'; unreadable: true }
  | { kind: 'transcript'; mismatch: true }
  | { kind: 'transcript'; status: 'ELIGIBLE' | 'NOT_ELIGIBLE' | 'MANUAL_REVIEW';
      threshold: number; completed: number | null; ohs: string[]; missingOhs?: string[] }
  | { kind: 'report'; actual: number; expected: number; invalidNumber: boolean; missing: number[]; unknown: number;
      dates?: { conflicts: string[]; outsidePlan: string[]; repeated: string[]; unreadable: number } };

const listDates = (values: string[]) => values.map(d => d.split('-').reverse().join('.')).join(', ');

export function Review({ review }: { review: FileReview }) {
  if ('unreadable' in review) return <p className="pf-info" role="status">
    {review.kind === 'report' ? 'Günlükteki çalışma günleri okunamadı. Gün sayısı ve imzalar elle kontrol edilmeli.'
      : 'Transkript bilgileri okunamadı. Komisyon belgeyi elle kontrol etmeli.'}
  </p>;
  if ('mismatch' in review) return <p role="alert">Transkriptteki öğrenci numarası başvuruyla eşleşmiyor.</p>;
  if (review.kind === 'transcript') {
    const label = { ELIGIBLE: 'Koşullar sağlanıyor', NOT_ELIGIBLE: 'Koşullar sağlanmıyor',
      MANUAL_REVIEW: 'Komisyon kontrolü gerekiyor' }[review.status];
    const safety = review.ohs.includes('FAIL') ? 'Başarısız' : review.ohs.includes('REVIEW') ? 'Kontrol gerekli' : 'Başarılı';
    return <div role="status" className="pf-info">
      <strong>Yükleme anındaki ön kontrol · {label}</strong>
      <div>Tamamlanan AKTS · {review.completed ?? 'Okunamadı'} · Bölüm alt sınırı · {review.threshold}</div>
      <div>İSG dersleri · {safety}</div>
      {review.missingOhs?.map(level => <div key={level}>İSG {level} dersi transkriptte bulunamadı.</div>)}
    </div>;
  }
  return <div role="status" className="pf-info">
    <strong>Günlükte {review.actual} gün okundu · Onaylanan süre {review.expected} gün</strong>
    {review.actual !== review.expected && <div>Gün sayısı onaylanan süreyle uyuşmuyor.</div>}
    {review.invalidNumber && <div>Tekrarlanan veya plan dışında kalan gün numarası var.</div>}
    {review.missing.length > 0 && <div>İmza eksikliği belirtilen günler · {review.missing.join(', ')}</div>}
    {review.unknown > 0 && <div>{review.unknown} gün için imza bilgisi metinden okunamadı.</div>}
    {review.dates && <>
      {review.dates.conflicts.length > 0 && <div>Dersle çakışan günler · {listDates(review.dates.conflicts)}</div>}
      {review.dates.outsidePlan.length > 0 && <div>Plan dışı tarihler · {listDates(review.dates.outsidePlan)}</div>}
      {review.dates.repeated.length > 0 && <div>Tekrarlanan tarihler · {listDates(review.dates.repeated)}</div>}
      {review.dates.unreadable > 0 && <div>{review.dates.unreadable} günün tarihi okunamadı. Takvimi elle kontrol edin.</div>}
    </>}
    <div>Islak imzaları basılı rapordan kontrol edin.</div>
  </div>;
}
