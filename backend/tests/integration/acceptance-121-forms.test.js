import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { department, prisma } from '../helpers/acceptance.js';
after(() => prisma.$disconnect());

// Remove `todo` from a test in the pull request that implements it. CI then blocks on it.
test('admins edit the form catalogue and everyone reads the same records', { todo: '#121', timeout: 30000 }, async t => {
    const d = await department(t);
    const kod = 'TEST-' + d.prefix.slice(0, 8);
    const form = {
        ad: 'Staj defteri kapağı', baglanti: 'https://www.gtu.edu.tr/form.docx', surum: 'R1', zorunlu: true,
        teslim: 'PORTAL', dolduran: 'Öğrenci', yonerge: 'https://www.gtu.edu.tr/yonerge', bolumId: d.department.id, stajTuru: 'STAJ1',
    };
    const save = (user, data) => d.as(user)('/formlar/' + kod, { ...form, ...data }, 'PUT');
    assert.equal((await save(d.chair)).status, 403);
    assert.equal((await save(d.admin)).status, 200);
    // A catalogue link opens in the student's browser, so only https is accepted.
    assert.equal((await save(d.admin, { baglanti: 'javascript:alert(1)' })).status, 400);
    const student = await d.student('990000000001');
    for (const session of [student, d.as(d.chair), d.as(d.admin)]) {
        const list = await session('/formlar');
        assert.equal(list.status, 200);
        assert.partialDeepStrictEqual(list.data.find(item => item.kod === kod), { kod, ...form });
    }
});
