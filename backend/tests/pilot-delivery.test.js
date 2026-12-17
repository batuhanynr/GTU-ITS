import test from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import { randomUUID } from 'node:crypto';
import { mkdtemp, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { once } from 'node:events';
import { pilotDelivery } from '../src/routes/pilotDelivery.js';
import { errorMiddleware } from '../src/shared/errorMiddleware.js';
import { transcriptPdf } from './helpers/transcript-pdf.js';

test('pilot delivery keeps separate PDFs per browser and rejects invalid replacements', async t => {
    const root = await mkdtemp(join(tmpdir(), 'its-test-'));
    const server = express().use(pilotDelivery(root)).use(errorMiddleware).listen(0, '127.0.0.1');
    t.after(async () => { server.close(); await rm(root, { recursive: true }); });
    await once(server, 'listening');
    const base = 'http://127.0.0.1:' + server.address().port;
    const key = randomUUID();
    function request(path, method = 'GET', data, owner = key) {
        const body = data && new FormData();
        if (data) body.append('file', new Blob([data], { type: 'application/pdf' }), 'sample.pdf');
        return fetch(base + path, { method, headers: { 'X-Pilot-Key': owner }, body });
    }
    const pdf = transcriptPdf('1000');
    assert.equal((await request('/summary', 'PUT', pdf)).status, 200);
    assert.equal((await request('/journal', 'PUT', transcriptPdf('2000'))).status, 200);
    assert.equal((await request('/summary', 'PUT', Buffer.from('bad'))).status, 400);
    assert.equal((await request('/summary', 'PUT', Buffer.from(pdf.toString('latin1').replace(/\(.*?\) Tj/g, match => ' '.repeat(match.length)), 'latin1'))).status, 400);
    assert.equal((await request('/summary', 'GET', null, randomUUID())).status, 404);
    assert.equal((await request('/summary', 'GET', null, '')).status, 401);
    assert.equal((await request('/other', 'PUT', pdf)).status, 404);
    assert.deepEqual(Buffer.from(await (await request('/summary')).arrayBuffer()), pdf);
    assert.equal((await request('/summary', 'DELETE')).status, 204);
    const list = await (await request('/')).json();
    assert.equal(list.summary, null);
    assert.ok(list.journal.size > 0);
});
