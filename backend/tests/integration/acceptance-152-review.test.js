import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { department, importedInternship, journal, prisma } from '../helpers/acceptance.js';
after(() => prisma.$disconnect());

// Remove `todo` from a test in the pull request that implements it. CI then blocks on it.
const todo = '#119 and #152';
const blocked = result => assert.ok([403, 404].includes(result.status), 'expected 403 or 404, got ' + result.status);

test('a logbook goes through correction, grading and an answered appeal on one record', { todo, timeout: 30000 }, async t => {
    const d = await department(t);
    const { student, internship } = await importedInternship(d);
    const staff = d.as(d.chair);
    const path = '/stajlar/' + internship.id;
    const current = async () => (await student('/ogrenci/stajlar')).data.find(item => item.id === internship.id);
    assert.equal(internship.durum, 'DEFTER_BEKLENIYOR');

    const first = await student(path + '/belgeler', journal());
    assert.equal(first.status, 201);
    assert.equal(first.data.surum, 1);
    assert.equal((await current()).durum, 'INCELEMEDE');

    // The student must always see why a correction was requested.
    assert.equal((await staff(path + '/duzeltme', { gerekce: ' ' })).status, 400);
    assert.equal((await staff(path + '/duzeltme', { gerekce: 'Günlük tarihleri eksik.' })).status, 200);
    const correction = await current();
    assert.equal(correction.durum, 'DUZELTME');
    assert.equal(correction.gerekce, 'Günlük tarihleri eksik.');

    const second = await student(path + '/belgeler', journal('2000'));
    assert.equal(second.data.surum, 2);
    assert.deepEqual((await current()).belgeler.map(item => item.surum).toSorted(), [1, 2]);
    assert.equal((await student('/belgeler/' + first.data.id)).status, 200);

    assert.equal((await staff(path + '/not', { not: 'U' })).status, 400);
    assert.equal((await staff(path + '/not', { not: 'A', gerekce: 'x' })).status, 400);
    assert.equal((await staff(path + '/not', { not: 'U', gerekce: 'Çalışma günleri yetersiz.', ozelNot: 'KOMISYONA-OZEL' })).status, 200);
    const graded = await student('/ogrenci/stajlar');
    assert.equal(graded.data.find(item => item.id === internship.id).not, 'U');
    assert.doesNotMatch(graded.bytes.toString(), /KOMISYONA-OZEL/);

    assert.equal((await student(path + '/itiraz', { gerekce: '' })).status, 400);
    assert.equal((await student(path + '/itiraz', { gerekce: 'Eksik günler ikinci dosyada.' })).status, 201);
    assert.equal((await current()).durum, 'ITIRAZ');
    assert.equal((await staff(path + '/itiraz/yanit', { yanit: 'Günler doğrulandı.', not: 'S' })).status, 200);
    const closed = await current();
    assert.equal(closed.not, 'S');
    assert.equal(closed.itirazlar[0].yanit, 'Günler doğrulandı.');
    // The previous grade stays readable after the appeal changes it.
    assert.deepEqual(closed.gecmis.filter(item => item.not).map(item => item.not), ['U', 'S']);
});

test('the commission queue counts only its own department', { todo, timeout: 30000 }, async t => {
    const [d, other] = [await department(t), await department(t)];
    const mine = await importedInternship(d);
    await importedInternship(other);
    const queue = async () => (await d.as(d.chair)('/komisyon/stajlar')).data;
    assert.deepEqual((await queue()).stajlar.map(item => item.id), [mine.internship.id]);
    assert.deepEqual((await queue()).sayilar, { DEFTER_BEKLENIYOR: 1, INCELEMEDE: 0, DUZELTME: 0, ITIRAZ: 0, TUTANAGA_HAZIR: 0 });
    await mine.student('/stajlar/' + mine.internship.id + '/belgeler', journal());
    assert.equal((await queue()).sayilar.INCELEMEDE, 1);
    await d.as(d.chair)('/stajlar/' + mine.internship.id + '/not', { not: 'S' });
    assert.equal((await queue()).sayilar.TUTANAGA_HAZIR, 1);
});

test('another student or department cannot read or change the internship', { todo, timeout: 30000 }, async t => {
    const [d, other] = [await department(t), await department(t)];
    const { student, internship } = await importedInternship(d);
    const stranger = (await importedInternship(other)).student;
    const path = '/stajlar/' + internship.id;
    const file = await student(path + '/belgeler', journal());
    assert.equal(file.status, 201);
    assert.equal((await d.as(d.chair)('/belgeler/' + file.data.id)).status, 200);
    for (const session of [stranger, other.as(other.chair)]) blocked(await session('/belgeler/' + file.data.id));
    blocked(await stranger(path + '/belgeler', journal()));
    blocked(await stranger(path + '/itiraz', { gerekce: 'x' }));
    for (const [step, body] of [['duzeltme', { gerekce: 'x' }], ['not', { not: 'S' }], ['itiraz/yanit', { yanit: 'x' }]])
        blocked(await other.as(other.chair)(`${path}/${step}`, body));
    const own = (await student('/ogrenci/stajlar')).data[0];
    assert.equal(own.durum, 'INCELEMEDE');
    assert.equal(own.belgeler.length, 1);
});

test('a file that is not a PDF is rejected', { todo, timeout: 30000 }, async t => {
    const d = await department(t);
    const { student, internship } = await importedInternship(d);
    const form = new FormData();
    form.set('tur', 'DEFTER');
    form.set('file', new Blob(['not a pdf'], { type: 'application/pdf' }), 'defter.pdf');
    assert.equal((await student('/stajlar/' + internship.id + '/belgeler', form)).status, 400);
    assert.equal((await student('/ogrenci/stajlar')).data[0].belgeler.length, 0);
});

test('physical receipt is recorded apart from the upload', { todo: '#122', timeout: 30000 }, async t => {
    const d = await department(t);
    const { student, internship } = await importedInternship(d);
    const own = async () => (await student('/ogrenci/stajlar')).data[0];
    await student('/stajlar/' + internship.id + '/belgeler', journal());
    assert.equal((await own()).fizikselTeslim, null);
    assert.equal((await d.as(d.chair)('/stajlar/' + internship.id + '/fiziksel-teslim', {})).status, 200);
    assert.ok(!Number.isNaN(Date.parse((await own()).fizikselTeslim)));
});
