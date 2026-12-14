import test from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import { loginLimiter } from '../src/middlewares/rateLimit.js';

test('the login limiter blocks with 429 once the per-window attempts are used up', async () => {
    const app = express();
    app.set('trust proxy', 1);
    app.post('/login', loginLimiter, (req, res) => res.sendStatus(req.query.ok ? 200 : 401));
    const server = app.listen(0, '127.0.0.1');
    await new Promise(resolve => server.once('listening', resolve));
    const port = server.address().port;
    const hit = (suffix = '') => fetch(`http://127.0.0.1:${port}/login${suffix}`, { method: 'POST' });
    try {
        // The limit is 10; the 11th attempt from the same IP is rejected.
        assert.equal((await hit('?ok=1')).status, 200);
        for (let i = 0; i < 10; i++) assert.equal((await hit()).status, 401);
        const blocked = await hit();
        assert.equal(blocked.status, 429);
        assert.match((await blocked.json()).error, /giriş denemesi/i);
    } finally {
        server.close();
    }
});
