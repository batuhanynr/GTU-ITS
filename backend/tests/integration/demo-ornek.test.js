import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { department, prisma } from '../helpers/acceptance.js';
after(() => prisma.$disconnect());

// The demo sample seeds synthetic data so the running app is not empty in a presentation.
test('the demo sample seeds internships and student logins, only when demo mode is on', { timeout: 30000 }, async t => {
    const d = await department(t);

    // Off by default: the endpoint does not exist outside a demo environment.
    delete process.env.DEMO_MODE;
    assert.equal((await d.as(d.admin)('/aktarim/ornek', {})).status, 404);

    process.env.DEMO_MODE = 'true';
    process.env.APP_ENV = 'staging';
    t.after(() => { delete process.env.DEMO_MODE; delete process.env.APP_ENV; });

    const res = await d.as(d.admin)('/aktarim/ornek', {});
    assert.equal(res.status, 200);
    assert.equal(res.data.eklenen + res.data.guncellenen, 6);
    assert.equal(res.data.ogrenciler.length, 6);

    // A seeded student can log in and see their imported internship.
    const { eposta, kod } = res.data.ogrenciler[0];
    const login = await d.request(null, '/portal/login', { email: eposta, code: kod });
    assert.equal(login.status, 200);
    const list = await d.request(null, '/ogrenci/stajlar', undefined, 'GET', { Authorization: 'Bearer ' + login.data.key });
    assert.equal(list.status, 200);
    assert.ok(list.data.some(staj => String(staj.basvuruNo).startsWith('MF-2028-STJ-')));

    // Running it again is idempotent: no duplicate internships appear.
    const again = await d.as(d.admin)('/aktarim/ornek', {});
    assert.equal(again.data.eklenen, 0);
});
