import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import JSZip from 'jszip';
import { context, prisma } from '../helpers/database.js';
after(() => prisma.$disconnect());

test('minutes contain exactly the selected graded internships of one department', { timeout: 30000 }, async t => {
    const c = await context(t);
    const chair = await c.user('Commission Chair', { name: 'Örnek Başkan' });
    const member = await c.user('Commission Member', { name: 'Örnek Üye' });
    const term = await c.term();
    const body = c.body(term.id);
    const create = async (user, context, data) => (await context.request(user, '/internship/create', data)).data.internship.id;
    const graded = await create(chair, c, body);
    await c.request(chair, '/grade-internship', { internshipId: graded, grade: 'S' });
    const second = body.companyName + 'B';
    c.companies.push(second);
    const ungraded = await create(chair, c, { ...body, internshipType: 'STAJ2', companyName: second });
    const o = await context(t);
    const outsider = await o.user();
    const otherTerm = await o.term();
    const other = await create(outsider, o, o.body(otherTerm.id));
    await prisma.internship.update({ where: { id: other }, data: { grade: 'S' } });

    const reported = async id => (await prisma.internship.findUnique({ where: { id } })).isReported;
    const payload = { termId: term.id, departmentId: c.department.id, meetingDate: '2028-08-01', internshipIds: [graded], format: 'docx' };
    const print = (user, data) => c.request(user, '/tutanak', { ...payload, ...data });
    const path = '/tutanak?termId=' + term.id + '&departmentId=' + c.department.id;

    // #78: ungraded internships are neither offered nor printed.
    const list = await c.request(member, path, undefined, 'GET');
    assert.equal(list.status, 200);
    assert.deepEqual(list.data.internships.map(item => item.id), [graded]);
    assert.equal(list.data.chair, 'Örnek Başkan');
    assert.deepEqual(list.data.members, ['Örnek Üye']);
    assert.equal((await print(chair, { internshipIds: [graded, ungraded] })).status, 409);
    assert.equal((await print(chair, { internshipIds: [graded, other] })).status, 409);

    for (const bad of [{ meetingDate: '2028-02-31' }, { meetingDate: undefined }, { internshipIds: [] }])
        assert.equal((await print(chair, bad)).status, 400);
    assert.equal((await print(outsider)).status, 403);
    assert.equal((await c.request(outsider, path, undefined, 'GET')).status, 403);
    assert.equal((await c.request(null, path, undefined, 'GET')).status, 401);

    // A preview and a failed PDF leave the internship unreported.
    assert.equal((await print(chair, { preview: true })).status, 200);
    process.env.SOFFICE_PATH = '/nonexistent/soffice';
    t.after(() => { delete process.env.SOFFICE_PATH; });
    assert.equal((await print(chair, { format: 'pdf' })).status, 503);
    assert.equal(await reported(graded), false);

    const final = await print(member);
    assert.equal(final.status, 200);
    assert.equal(await reported(graded), true);
    const xml = await (await JSZip.loadAsync(final.bytes)).file('word/document.xml').async('string');
    for (const text of [body.studentId, body.companyName, 'Örnek Başkan', 'Örnek Üye', '01.08.2028']) assert.ok(xml.includes(text), 'missing ' + text);
    assert.ok(!xml.includes(second));
    // #36: reported internships can be printed again.
    assert.equal((await print(member)).status, 200);
});
