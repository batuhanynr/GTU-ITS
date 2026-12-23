import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const origins = new Map([
  ['Yerel geliştirme', 'http://localhost:3001'],
  ['Test', 'https://gtu-its.com.tr'],
  ['Canlı', 'https://bmstaj.gtu.edu.tr'],
]);

const draft = await readFile(new URL('../docs/gtu-tes.md', import.meta.url), 'utf8');
const rows = draft.split('\n').filter(line => line.startsWith('|')).slice(2);
assert.equal(rows.length, origins.size, 'TES ortam sayısı hatalı');
for (const [label, origin] of origins) {
  const row = rows.find(line => line.startsWith(`| ${label} |`));
  assert.ok(row, `TES tablosunda eksik ortam: ${label}`);
  assert.deepEqual(row.split('|').map(cell => cell.trim()), [
    '', label, `${origin}/api/auth/gtu/start`, `${origin}/api/auth/gtu/callback`, '',
  ]);
  console.log(`${label} adresleri doğrulandı.`);
}

if (process.argv.includes('--online')) {
  for (const origin of origins.values()) {
    if (!origin.startsWith('https:')) continue;
    const response = await fetch(`${origin}/api/health`, {
      redirect: 'error',
      signal: AbortSignal.timeout(8000),
    });
    assert.equal(response.status, 200, origin);
    assert.equal((await response.json()).status, 'ok', origin);
    console.log(`${origin} API sağlık kontrolü geçti.`);
  }
}
