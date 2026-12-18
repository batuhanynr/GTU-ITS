import assert from 'node:assert/strict';
import test from 'node:test';
import { context } from '../helpers/database.js';

function useEnvironment(t, environment) {
  const previous = process.env.APP_ENV;
  process.env.APP_ENV = environment;
  t.after(() => {
    if (previous === undefined) delete process.env.APP_ENV;
    else process.env.APP_ENV = previous;
  });
}

test('staging exposes the shared changelog and environment label', async (t) => {
  useEnvironment(t, 'staging');
  const { request } = await context(t);
  const info = await request(null, '/environment', undefined, 'GET');
  assert.deepEqual(info.data, { environment: 'staging' });
  const notes = await request(null, '/changelog', undefined, 'GET');
  assert.equal(notes.status, 200);
  assert.match(notes.bytes.toString(), /## Yayına hazırlanan sürüm\s+[\s\S]+## v1\.0\.0-rc\.5/);
});

test('production allows only authenticated staff to read the markdown', async (t) => {
  useEnvironment(t, 'production');
  const { request, user } = await context(t);
  const get = (account) => request(account, '/changelog', undefined, 'GET');

  assert.equal((await get(null)).status, 401);
  assert.equal((await get(await user('Student'))).status, 403);
  const studentSession = await request(null, '/changelog', undefined, 'GET', {
    Authorization: 'Bearer a-student-portal-session',
  });
  assert.equal(studentSession.status, 403);

  for (const role of ['General Admin', 'Commission Chair', 'Commission Member']) {
    assert.equal((await get(await user(role))).status, 200);
  }
});
