import test from 'node:test';
import assert from 'node:assert/strict';
import { parseTranscriptPdf, parseTranscriptRows } from '../src/utils/transcript.js';
import { checkInternshipEligibility } from '../src/utils/eligibility.js';
import { transcriptPdf } from './helpers/transcript-pdf.js';

const row = (...cells) => cells.map(([x, text]) => ({ x, text }));

test('the PDF reader uses the actual grade column and matches ENG401 and ENG402', async () => {
  const transcript = await parseTranscriptPdf(transcriptPdf('12345678', { ects: 119 }));
  assert.equal(transcript.studentId, '12345678');
  assert.equal(transcript.completedEcts, 119);
  assert.deepEqual(transcript.courses.map(({ code, grade }) => [code, grade]), [
    ['ENG401', 'BB'], ['ENG402', 'BB']
  ]);
  assert.equal(checkInternshipEligibility(transcript, 'STAJ1').status, 'ELIGIBLE');
  assert.equal(checkInternshipEligibility(transcript, 'STAJ2').status, 'NOT_ELIGIBLE');
});

test('the last cumulative summary is used, even when a retake lowers the total', () => {
  const columns = row([40, 'Ders Kodu'], [120, 'Ders Adı'], [410, 'AKTS'], [484, 'Harf Notu'], [530, 'Açıklama']);
  const summary = (ects, gpa) => row([40, 'AGNO'], [120, gpa], [235, `Tamamlanan AKTS :${ects}`], [345, "Toplam Dönem AKTS'si"], [450, '170,00']);
  const first = [
    row([200, 'TRANSKRİPT']), row([46, 'Öğrenci No'], [115, ':'], [121, '12345678']),
    columns,
    row([40, 'ENG401'], [120, 'İş Sağlığı ve Güvenliği I'], [420, '1'], [510, 'BB']),
    row([40, 'ENG402'], [120, 'İş Sağlığı ve Güvenliği II'], [420, '1'], [510, 'FF']),
    summary(122, '2,45')
  ];
  const second = [
    columns,
    row([40, 'ENG402'], [120, 'İş Sağlığı ve Güvenliği II'], [420, '1'], [510, 'DC']),
    summary(120, '2,00')
  ];
  const transcript = parseTranscriptRows([first, second]);
  assert.equal(transcript.completedEcts, 120);
  assert.equal(checkInternshipEligibility(transcript, 'STAJ2').status, 'ELIGIBLE');
  assert.equal(checkInternshipEligibility({ ...transcript, gpa: 1.99 }, 'STAJ2').status, 'NOT_ELIGIBLE');
  const unreadable = parseTranscriptRows([first, [...second, summary('', '2,00')]]);
  assert.equal(unreadable.completedEcts, null);
  assert.equal(checkInternshipEligibility(unreadable, 'STAJ2').status, 'MANUAL_REVIEW');
});

test('a curriculum status form is not accepted as a transcript', () => {
  assert.throws(() => parseTranscriptRows([[row([100, 'Öğrenci Müfredat Durum Formu'])]]), /transkripti okunamadı/);
});

test('a blank or unknown grade needs review while a confirmed failure blocks registration', async () => {
  const transcript = await parseTranscriptPdf(transcriptPdf('12345678', { gradeI: 'FF', gradeII: '' }));
  const result = checkInternshipEligibility(transcript, 'STAJ1');
  assert.equal(result.status, 'NOT_ELIGIBLE');
  assert.deepEqual(result.checks.ohs.map(({ status }) => status), ['FAIL', 'REVIEW']);
});
