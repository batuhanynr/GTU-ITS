import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import JSZip from 'jszip';
import { minutesDocx, minutesPdf } from '../src/tutanak/document.js';

const minutes = count => ({
  department: 'Bilgisayar Mühendisliği (İngilizce)',
  meetingDate: new Date('2027-01-04'),
  chair: 'Işıl Örnek',
  members: ['Çağrı Deneme', 'Gülşen Test'],
  rows: Array.from({ length: count }, (_, i) => ({
    studentId: String(990000000000 + i),
    name: 'Şükrü Uzun İsimli Örnek Öğrenci',
    company: i ? 'Örnek A.Ş.' : 'Ğ & <Uluslararası> Yazılım Araştırma ve Geliştirme Anonim Şirketi $&',
    order: i % 2 ? 'STAJ2' : 'STAJ1',
    start: new Date('2026-07-01'), end: new Date('2026-07-28'), grade: i % 2 ? 'U' : 'S',
  })),
});

test('the faculty template is filled without leaving fields behind', async () => {
  const zip = await JSZip.loadAsync(await minutesDocx(minutes(2)));
  const xml = await zip.file('word/document.xml').async('string');
  for (const text of ['BİLGİSAYAR MÜHENDİSLİĞİ BÖLÜMÜ', '04.01.2027', 'Işıl Örnek', 'Çağrı Deneme', 'Gülşen Test',
    '990000000001', 'Ğ &amp; &lt;Uluslararası&gt; Yazılım Araştırma ve Geliştirme Anonim Şirketi $&amp;', '01.07.2026', '28.07.2026', 'Staj 2'])
    assert.ok(xml.includes(text), 'missing ' + text);
  assert.ok(!xml.includes('{{') && !xml.includes('İNGİLİZCE'));
  const table = xml.match(/<w:tbl>[\s\S]*?<\/w:tbl>/)[0];
  assert.equal(table.match(/<w:gridCol /g).length, 8);
  assert.equal(table.match(/<w:tr /g).length, 3);
  assert.match(table, /<w:tblHeader\/>/);
});

test('missing commission members leave an empty signature area', async () => {
  const zip = await JSZip.loadAsync(await minutesDocx({ ...minutes(1), chair: undefined, members: [] }));
  assert.ok(!(await zip.file('word/document.xml').async('string')).includes('{{'));
});

const soffice = spawnSync(process.env.SOFFICE_PATH || 'soffice', ['--version']).status === 0;
// CI must never skip this check silently.
test('the PDF keeps Turkish text and every row across pages', { skip: !soffice && !process.env.CI, timeout: 120000 }, async () => {
  const parse = createRequire(import.meta.url)('pdf-parse');
  // Concurrent requests must not share a LibreOffice profile or output file.
  const [one, many] = await Promise.all([1, 60].map(async count => parse(await minutesPdf(await minutesDocx(minutes(count))))));
  assert.equal(one.numpages, 1);
  assert.ok(many.numpages > 1);
  for (const text of ['BİLGİSAYAR MÜHENDİSLİĞİ', 'Işıl Örnek', 'Gülşen Test', '04.01.2027']) assert.ok(one.text.includes(text), 'missing ' + text);
  for (let i = 0; i < 60; i++) assert.ok(many.text.includes(String(990000000000 + i)), 'missing row ' + i);
});
