import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { context, prisma } from '../helpers/database.js';
after(() => prisma.$disconnect());

// #153: each final document keeps its own commission, so a later change never rewrites old minutes.
test('a final tutanak stores its commission and a later change leaves it alone', { timeout: 30000 }, async t => {
    const c = await context(t);
    const chair = await c.user('Commission Chair', { name: 'Eski Başkan' });
    const member = await c.user('Commission Member', { name: 'Eski Üye' });
    const term = await c.term();
    const body = c.body(term.id);
    const id = (await c.request(chair, '/internship/create', body)).data.internship.id;
    await c.request(chair, '/grade-internship', { internshipId: id, grade: 'S' });

    // A preview must not leave a record behind.
    const payload = { termId: term.id, departmentId: c.department.id, meetingDate: '2028-08-01', internshipIds: [id], format: 'docx' };
    assert.equal((await c.request(chair, '/tutanak', { ...payload, preview: true })).status, 200);
    assert.equal(await prisma.minutesRecord.count({ where: { departmentId: c.department.id } }), 0);

    assert.equal((await c.request(member, '/tutanak', payload)).status, 200);
    const record = await prisma.minutesRecord.findFirst({ where: { departmentId: c.department.id }, orderBy: { id: 'desc' } });
    assert.equal(record.chair, 'Eski Başkan');
    assert.deepEqual(record.members, ['Eski Üye']);
    assert.deepEqual(record.internshipIds, [id]);
    assert.equal(record.termId, term.id);

    // Renaming or removing the member never rewrites the stored minutes.
    await prisma.user.update({ where: { id: member.id }, data: { name: 'Yeni Üye' } });
    const again = await prisma.minutesRecord.findUnique({ where: { id: record.id } });
    assert.deepEqual(again.members, ['Eski Üye']);

    t.after(() => prisma.minutesRecord.deleteMany({ where: { departmentId: c.department.id } }));
});
