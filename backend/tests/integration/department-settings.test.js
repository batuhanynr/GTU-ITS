import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { context, prisma } from '../helpers/database.js';
import { transcriptPdf } from '../helpers/transcript-pdf.js';
after(() => prisma.$disconnect());

test('only admins change thresholds and previews follow the staff department', async t => {
  const c = await context(t);
  const other = await context(t);
  const admin = await c.user('General Admin', { departmentId: null });
  const chair = await c.user();
  const path = '/departments/' + c.department.id + '/rules';
  const limits = { STAJ1: 125, STAJ2: 150 };
  assert.equal((await c.request(chair, path, limits, 'PUT')).status, 403);
  assert.equal((await c.request(admin, path, { ...limits, STAJ1: -1 }, 'PUT')).status, 400);
  assert.equal((await c.request(admin, path, limits, 'PUT')).status, 200);
  assert.deepEqual((await c.request(admin, path, undefined, 'GET')).data, limits);
  const form = new FormData();
  form.append('file', new Blob([transcriptPdf('123456789')], { type: 'application/pdf' }), 'obs.pdf');
  const preview = async user => (await c.request(user, '/internship/transcript/eligibility', form)).data.eligibility.STAJ1;
  assert.equal((await preview(chair)).status, 'NOT_ELIGIBLE');
  assert.equal((await preview(await other.user())).status, 'ELIGIBLE');
});
