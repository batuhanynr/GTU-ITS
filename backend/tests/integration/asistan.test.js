import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { department, importedInternship, journal, prisma } from '../helpers/acceptance.js';
after(() => prisma.$disconnect());

// #126: the assistant retrieves grounded sources, scoped by access, and says when they fall short.
const form = d => ({
    ad: 'Staj defteri kapağı', baglanti: 'https://www.gtu.edu.tr/form.docx', surum: 'R1', zorunlu: true,
    teslim: 'PORTAL', dolduran: 'Öğrenci', yonerge: 'https://www.gtu.edu.tr/yonerge', bolumId: d.department.id, stajTuru: 'STAJ1',
});

test('the student assistant answers only from own documents and the department catalogue', { timeout: 30000 }, async t => {
    process.env.ASISTAN_ENABLED = 'true';
    t.after(() => { delete process.env.ASISTAN_ENABLED; });
    const d = await department(t);
    const kod = 'FR-' + d.prefix.slice(0, 6);
    assert.equal((await d.as(d.admin)('/formlar/' + kod, form(d), 'PUT')).status, 200);
    const { student, internship } = await importedInternship(d);
    await student('/stajlar/' + internship.id + '/belgeler', journal());

    // A word from the uploaded logbook cites that document with its version and page.
    const fromDoc = await student('/asistan/ogrenci', { soru: 'Occupational health raporu nerede' });
    assert.equal(fromDoc.status, 200);
    assert.equal(fromDoc.data.yeterli, true);
    const belge = fromDoc.data.kaynaklar.find(k => k.tur === 'belge');
    assert.ok(belge, 'expected a document source');
    assert.equal(belge.surum, 1);
    assert.equal(belge.sayfa, 1);

    // A word from the catalogue cites the form link, which comes from the record, not a model.
    const fromForm = await student('/asistan/ogrenci', { soru: 'defteri kapağı formu' });
    assert.ok(fromForm.data.kaynaklar.some(k => k.tur === 'form' && k.baglanti.startsWith('https://')));

    // An unrelated question reports that the sources are not enough.
    const none = await student('/asistan/ogrenci', { soru: 'qwxzzq bulunmayan kelime' });
    assert.equal(none.data.yeterli, false);
    assert.deepEqual(none.data.kaynaklar, []);

    // Another student in another department never sees this document.
    const other = await department(t);
    const stranger = (await importedInternship(other)).student;
    const crossed = await stranger('/asistan/ogrenci', { soru: 'Occupational' });
    assert.equal(crossed.data.kaynaklar.some(k => k.tur === 'belge'), false);
});

test('the commission assistant is scoped to its department, and a disabled assistant returns 404', { timeout: 30000 }, async t => {
    const d = await department(t);
    const { student, internship } = await importedInternship(d);

    // With AI off (the default) the endpoint does not exist, even for staff.
    assert.equal((await d.as(d.chair)('/asistan/komisyon', { soru: 'Occupational' })).status, 404);

    process.env.ASISTAN_ENABLED = 'true';
    t.after(() => { delete process.env.ASISTAN_ENABLED; });
    await student('/stajlar/' + internship.id + '/belgeler', journal());
    const ans = await d.as(d.chair)('/asistan/komisyon', { soru: 'Occupational health' });
    assert.equal(ans.status, 200);
    assert.ok(ans.data.kaynaklar.some(k => k.tur === 'belge' && k.sayfa === 1));

    // A chair in another department sees nothing of this department's documents.
    const other = await department(t);
    const crossed = await other.as(other.chair)('/asistan/komisyon', { soru: 'Occupational' });
    assert.equal(crossed.data.kaynaklar.some(k => k.tur === 'belge'), false);
});
