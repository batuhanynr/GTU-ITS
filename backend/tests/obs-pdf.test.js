import test from 'node:test';
import assert from 'node:assert/strict';
import { timetableRows } from '../src/portal/timetable.js';
import { parseTranscriptRows } from '../src/utils/transcript.js';
import { checkInternshipEligibility } from '../src/utils/eligibility.js';

const row = (...cells) => cells.map(([x,text]) => ({ x, text }));
test('OBS uses column positions and deduplicates repeated lessons', () => {
  const rows = [
    row([34,'123456789 ÖRNEK AD']),
    row([112,'Pazartesi'],[219,'Salı'],[302,'Çarşamba'],[398,'Perşembe'],[502,'Cuma']),
    row([93,'ELEC334(1)'],[285,'CSE495(2)']), row([285,'CSE495(2)']),
  ];
  assert.deepEqual(timetableRows(rows), {studentId: '123456789', classes: [
    {day: 1, codes: ['ELEC334']}, {day: 3, codes: ['CSE495']},
  ]});
  assert.throws(() => timetableRows(rows.slice(0,2)));
  assert.throws(() => timetableRows(rows.slice(1)));
});

test('joined OBS headers, exemption, conditional grade and an unfinished repeat', () => {
  const transcript = parseTranscriptRows([[
    row([225,'(TRANSKRİPT)']),
    row([485,'Harf NotuAKTSTekrar Durumu    KrediDers AdıDers Kodu'],[530,'Açıklama']),
    row([41,'ENG401'],[115,'Occupational Health and Safety I'],[474,'0'],[509,'EX']),
    row([41,'ENG402'],[115,'Occupational Health and Safety II'],[474,'1'],[509,'DD']),
    row([41,'ENG402'],[115,'Occupational Health and Safety II'],[313,'R / (ENG402)'],[541,'(eng)']),
    row([41,'AGNO'],[239,'Tamamlanan AKTS :126'],[345,"Toplam Dönem AKTS'si1,90"],[450,'133']),
  ]]);
  assert.equal(transcript.gpa, 1.9);
  assert.equal(checkInternshipEligibility(transcript,'STAJ1').status,'NOT_ELIGIBLE');
  assert.equal(checkInternshipEligibility({...transcript,gpa:2},'STAJ1').status,'ELIGIBLE');
  transcript.courses[1].grade = 'FF';
  assert.equal(checkInternshipEligibility({...transcript,gpa:3},'STAJ1').status,'NOT_ELIGIBLE');
});

function transcriptWithoutSafety({ page = '1 / 2', credits = 6, includeLegend = true } = {}) {
  const rows = [
    row([100,'(TRANSKRİPT)']), row([45,'Öğrenci No: 123456789']),
    row([250,'2025-2026 Güz']),
    row([485,'Harf NotuAKTSTekrar Durumu KrediDers AdıDers Kodu'],[530,'Açıklama']),
    row([41,'CSE101'],[115,'Introduction'],[425,String(credits)],[509,'BB']),
    row([439,"6,00Dönem AKTS'siANO"]),
    row([41,'AGNO'],[239,'Tamamlanan AKTS :122'],[345,"Toplam Dönem AKTS'si3,00"]),
    row([295,page]),
  ];
  const legend = [row([41,'Açıklama']), row([41,'Lisans Öğrenim Süresi'])];
  return parseTranscriptRows(includeLegend ? [rows,legend] : [rows]);
}

test('missing OHS is a failure only with a reconciled OBS course list', () => {
  const transcript = transcriptWithoutSafety();
  assert.equal(transcript.courseListVerified, true);
  assert.equal(transcript.courses[0].ects, 6);
  const result = checkInternshipEligibility(transcript, 'STAJ1');
  assert.equal(result.status, 'NOT_ELIGIBLE');
  assert.deepEqual(result.checks.ohs.map(x => x.absent), [true,true]);
  for (const options of [{page:'1 / 3'}, {credits:5}, {includeLegend:false}]) {
    const partial = transcriptWithoutSafety(options);
    assert.equal(partial.courseListVerified, false);
    assert.equal(checkInternshipEligibility(partial, 'STAJ1').status, 'MANUAL_REVIEW');
  }
});

test('an incomplete numbered transcript cannot pass on earlier safety grades', () => {
  const partial = transcriptWithoutSafety({ page: '1 / 3' });
  for (const code of ['ENG401', 'ENG402']) {
    partial.courses.push({ code, grade: 'AA', readable: true, ects: 2 });
  }
  assert.equal(checkInternshipEligibility(partial, 'STAJ1').status, 'MANUAL_REVIEW');
});

test('separate OBS columns read ECTS between local credits and weighted scores, including S', () => {
  const page = [
    row([100,'(TRANSKRİPT)']), row([45,'Öğrenci No: 123456789']),
    row([250,'2025-2026 Güz']),
    row([41,'Ders Kodu'],[115,'Ders Adı'],[313,'Tekrar Durumu'],[384,'Kredi'],[412,'AKTS'],
      [440,'Ağırlıklı Not'],[485,'Harf Notu'],[530,'Açıklama']),
    row([41,'CSE101'],[115,'Introduction'],[397,'4'],[426,'6'],[474,'18'],[509,'BB']),
    row([41,'CSE102'],[115,'In progress'],[397,'3'],[426,'5']),
    row([41,'ENG300'],[115,'Summer Practice I'],[397,'0'],[426,'3'],[474,'0'],[513,'S']),
    row([41,'ANO'],[115,'3,00'],[373,"Dönem AKTS'si"],[439,'9,00'],[496,'18,00']),
    row([41,'AGNO'],[115,'3,00'],[239,'Tamamlanan AKTS :9'],[346,"Toplam Dönem AKTS'si"],[450,'9']),
    row([292,'1 / 2']),
  ];
  const legend = [row([41,'Açıklama']), row([41,'Lisans Öğrenim Süresi'])];
  const transcript = parseTranscriptRows([page,legend]);
  assert.equal(transcript.courseListVerified, true);
  assert.deepEqual(transcript.courses.map(c => c.ects), [6,5,3]);
  page[7][3].text = '6,00';
  assert.equal(parseTranscriptRows([page,legend]).courseListVerified, false);
});
