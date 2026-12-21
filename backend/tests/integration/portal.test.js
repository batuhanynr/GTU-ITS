import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { context, prisma } from '../helpers/database.js';
import { transcriptPdf } from '../helpers/transcript-pdf.js';

after(() => prisma.$disconnect());

test('student application, private versions, staff review and searchable report receipt', async (t) => {
  const c = await context(t);
  const chair = await c.user(),
    member = await c.user('Commission Member');
  const other = await c.user('Commission Chair', { departmentId: null });
  const term = await c.term();
  await prisma.term.update({
    where: { id: term.id },
    data: { startDate: new Date('2027-01-01'), endDate: new Date('2027-05-31') },
  });
  const staff = (user, path, body, revision = 1) =>
    c.request(user, '/portal/staff' + path, body, body ? 'POST' : 'GET', { 'If-Match': String(revision) });
  async function account(number) {
    const email = number + '@' + c.prefix + '.test';
    const details = { email, name: 'Test Student', number };
    assert.equal((await staff(member, '/accounts', details)).status, 403);
    const provision = await staff(chair, '/accounts', details);
    assert.equal(provision.status, 201);
    const login = await c.request(null, '/portal/login', { email, code: provision.data.code });
    assert.equal(login.status, 200);
    return (path, body, revision = 1) =>
      c.request(
        null,
        '/portal/student' + path,
        body,
        body instanceof FormData ? 'PUT' : body ? 'POST' : 'GET',
        { Authorization: 'Bearer ' + login.data.key, 'If-Match': String(revision) },
      );
  }
  const a = await account('10000000001'),
    b = await account('10000000002');
  const plan = {
    company: 'Example',
    order: 'STAJ1',
    mode: 'TERM',
    termId: term.id,
    start: '2027-01-04',
    end: '2027-02-17',
    work: [1, 3, 5],
    classes: [
      { day: 2, codes: ['CSE'] },
      { day: 4, codes: ['ENG'] },
    ],
  };
  const clash = await a('/calendar', { ...plan, work: [1, 2, 3] });
  assert.ok(clash.data.conflicts.includes('2027-01-05'));
  assert.equal((await a('/applications', { ...plan, work: [1, 2, 3] })).status, 400);
  const draft = await a('/applications', plan);
  assert.equal(draft.status, 201);
  const id = '/' + draft.data.id;
  assert.equal((await a(id + '/petition')).status, 400);
  const options = (await a('/calendar', plan)).data.options;
  for (const days of [30, 40]) {
    const end = options.find(o => o.days === days).end;
    const long = await b('/applications', { ...plan, order: days === 30 ? 'STAJ1' : 'STAJ2', end });
    const petition = '/' + long.data.id + '/petition';
    assert.equal((await a(petition)).status, 404);
    const doc = await b(petition);
    assert.equal(doc.status, 200);
    assert.equal(doc.bytes.subarray(0, 2).toString(), 'PK');
    await prisma.portalApplication.update({ where: { id: long.data.id }, data: { plan: { ...long.data.plan, mode: 'BREAK' } } });
    assert.equal((await b(petition)).status, 400);
  }
  const change = (stage, revision, note = '') => staff(chair, id + '/stage', { stage, note }, revision);
  const send = (stage, revision) => a(id + '/stage', { stage }, revision);
  const pdf = transcriptPdf('1000');
  const fd = new FormData();
  fd.append('file', new Blob([pdf], { type: 'application/pdf' }), 'report.pdf');
  const upload = (kind, v) => a(id + '/files/' + kind, fd, v);
  assert.equal((await send('SUBMITTED', 1)).status, 400);
  assert.equal((await upload('form', 1)).status, 204);
  assert.equal((await upload('transcript', 1)).status, 409);
  assert.equal((await upload('transcript', 2)).status, 204);
  const file = '/files/' + (await a('')).data.applications[0].documents[0].id;
  assert.deepEqual((await a(file)).bytes, pdf);
  assert.equal((await b(file)).status, 404);
  assert.equal((await b(id + '/files/form', fd, 3)).status, 404);
  assert.equal((await staff(member, file)).status, 404);
  assert.equal((await send('SUBMITTED', 3)).status, 204);
  assert.deepEqual((await staff(member, file)).bytes, pdf);
  assert.equal((await staff(other, file)).status, 403);
  assert.equal((await send('APPROVED', 4)).status, 409);
  assert.equal((await change('REVIEW', 4)).status, 204);
  assert.equal((await change('CHANGES', 5, 'Update transcript')).status, 204);
  assert.equal((await send('SUBMITTED', 6)).status, 400);
  assert.equal((await upload('transcript', 6)).status, 204);
  assert.equal((await staff(member, '')).data.applications[0].documents.length, 2);
  assert.equal((await send('SUBMITTED', 7)).status, 204);
  assert.equal((await change('REVIEW', 8)).status, 204);
  assert.equal((await change('APPROVED', 9)).status, 204);
  assert.equal((await upload('report', 10)).status, 204);
  assert.equal((await staff(member, '')).data.applications[0].documents.length, 3);
  assert.equal((await send('REPORT', 11)).status, 204);
  assert.equal((await change('RECEIVED', 12)).status, 204);
  const final = (await a('')).data.applications[0];
  assert.equal(final.stage, 'RECEIVED');
  assert.equal(final.events.length, 8);
  assert.deepEqual(
    (await staff(member, '/files/' + final.documents.find((d) => d.kind === 'report').id)).bytes,
    pdf,
  );
  assert.equal((await a('/logout', {})).status, 204);
  assert.equal((await a(file)).status, 401);
});
