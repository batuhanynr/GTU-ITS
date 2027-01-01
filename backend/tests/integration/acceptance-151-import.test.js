import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { department, prisma } from '../helpers/acceptance.js';
after(() => prisma.$disconnect());

// Remove `todo` from a test in the pull request that implements it. CI then blocks on it.
const todo = undefined;

test('a second import updates the record and keeps its grade', { todo, timeout: 30000 }, async t => {
    const d = await department(t);
    const row = d.row();
    const first = await d.load([row]);
    assert.equal(first.status, 200);
    assert.equal(first.data.eklenen, 1);
    assert.equal(first.data.guncellenen, 0);
    const before = await prisma.internship.findFirstOrThrow({ where: { studentId: row.ogrenciNo } });
    await prisma.internship.update({ where: { id: before.id }, data: { grade: 'S' } });

    const second = await d.load([{ ...row, bitis: '2028-06-29' }]);
    assert.equal(second.data.eklenen, 0);
    assert.equal(second.data.guncellenen, 1);
    const all = await prisma.internship.findMany({ where: { studentId: row.ogrenciNo } });
    assert.equal(all.length, 1);
    assert.equal(all[0].id, before.id);
    assert.equal(all[0].grade, 'S');
    assert.equal(all[0].endDate.toISOString().slice(0, 10), '2028-06-29');
});

test('incomplete or unknown rows are held for review and do not stop the run', { todo, timeout: 30000 }, async t => {
    const d = await department(t);
    const good = d.row();
    const held = [
        d.row({ basvuruNo: null }),
        d.row({ ogrenciNo: 'eşleşmedi' }),
        d.row({ tur: 'STAJ (ÖZEL)' }),
        d.row({ durum: 'BİLİNMEYEN DURUM' }),
    ];
    const result = await d.load([...held, good]);
    assert.equal(result.status, 200);
    assert.equal(result.data.eklenen, 1);
    assert.equal(result.data.incelenecek.length, held.length);
    assert.ok(result.data.incelenecek.every(item => item.sebep));
    const student = await d.student(good.ogrenciNo);
    assert.deepEqual((await student('/ogrenci/stajlar')).data.map(item => item.basvuruNo), [good.basvuruNo]);

    const last = await d.as(d.admin)('/aktarim/son');
    assert.equal(last.status, 200);
    assert.equal(last.data.eklenen, 1);
    assert.equal(last.data.incelenecek.length, held.length);
    assert.ok(!Number.isNaN(Date.parse(last.data.tarih)));
});

test('an empty approved duration does not reject the internship', { todo, timeout: 30000 }, async t => {
    const d = await department(t);
    const result = await d.load([d.row({ talepEdilenSure: null, onaylananSure: null })]);
    assert.equal(result.status, 200);
    assert.equal(result.data.eklenen, 1);
});

test('national ID and phone never reach an answer', { todo, timeout: 30000 }, async t => {
    const d = await department(t);
    const row = d.row({ tcKimlikNo: '10000000146', telefon: '05551112233' });
    const result = await d.load([row]);
    assert.equal(result.status, 200);
    const student = await d.student(row.ogrenciNo);
    const list = await student('/ogrenci/stajlar');
    assert.equal(list.status, 200);
    for (const answer of [result, list, await d.as(d.admin)('/aktarim/son')])
        assert.doesNotMatch(answer.bytes.toString(), /10000000146|05551112233/);
});

test('each department sees its own commission, without academic titles', { todo, timeout: 30000 }, async t => {
    // The signature names come only from the import here, so no local commission users exist.
    const [d, other] = [await department(t), await department(t)];
    for (const x of [d, other]) await prisma.user.delete({ where: { id: x.chair.id } });
    const people = (x, name) => ['Başkan', 'Üye', 'Üye'].map((gorev, i) => ({
        bolum: x.department.name, adSoyad: `${i ? 'Dr. Öğr. Üyesi' : 'Prof. Dr.'} ${name} ${i}`, eposta: `${name}${i}@${x.prefix}.test`.toLowerCase(), gorev,
    }));
    const result = await d.load([], [...people(d, 'Deniz'), ...people(other, 'Ada')]);
    assert.equal(result.status, 200);
    const list = await d.as(d.admin)(`/tutanak?termId=${d.term.id}&departmentId=${d.department.id}`);
    assert.equal(list.status, 200);
    assert.equal(list.data.chair, 'Deniz 0');
    assert.deepEqual(list.data.members.toSorted(), ['Deniz 1', 'Deniz 2']);
});

test('only an admin can run the import or read its result', { todo, timeout: 30000 }, async t => {
    const d = await department(t);
    assert.equal((await d.as(d.chair)('/aktarim', { stajlar: [], komisyon: [] })).status, 403);
    assert.equal((await d.as(d.chair)('/aktarim/son')).status, 403);
    assert.equal((await d.as(null)('/aktarim/son')).status, 401);
});
