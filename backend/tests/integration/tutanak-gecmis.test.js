import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { context, prisma } from '../helpers/database.js';
after(() => prisma.$disconnect());

// Past minutes are readable only by the department's own staff.
test('past minutes are listed for the department, with the commission that signed them', { timeout: 30000 }, async t => {
    const c = await context(t);
    const chair = await c.user('Commission Chair', { name: 'Örnek Başkan' });
    const member = await c.user('Commission Member', { name: 'Örnek Üye' });
    const term = await c.term();
    const body = c.body(term.id);
    t.after(() => prisma.minutesRecord.deleteMany({ where: { departmentId: c.department.id } }));

    const id = (await c.request(chair, '/internship/create', body)).data.internship.id;
    await c.request(chair, '/grade-internship', { internshipId: id, grade: 'S' });
    const path = '/tutanak/gecmis?departmentId=' + c.department.id;

    // No minutes yet.
    assert.deepEqual((await c.request(member, path, undefined, 'GET')).data, []);

    const gen = await c.request(chair, '/tutanak', { termId: term.id, departmentId: c.department.id, meetingDate: '2028-08-01', internshipIds: [id], format: 'docx' });
    assert.equal(gen.status, 200);

    const list = await c.request(member, path, undefined, 'GET');
    assert.equal(list.status, 200);
    assert.equal(list.data.length, 1);
    assert.equal(list.data[0].baskan, 'Örnek Başkan');
    assert.deepEqual(list.data[0].uyeler, ['Örnek Üye']);
    assert.equal(list.data[0].stajSayisi, 1);

    // Another department's staff cannot read them, and an anonymous caller is refused.
    const other = await context(t);
    const outsider = await other.user();
    assert.equal((await other.request(outsider, path, undefined, 'GET')).status, 403);
    assert.equal((await c.request(null, path, undefined, 'GET')).status, 401);
});
