import { Router } from 'express';
import { access } from 'node:fs/promises';
import { constants } from 'node:fs';
import { isAbsolute, join } from 'node:path';

export function demoEnabled() {
  return process.env.DEMO_MODE === 'true' && ['local', 'staging'].includes(process.env.APP_ENV ?? '');
}

const names = [
  'ders-programi.xlsx', 'ders-programi-cakisma.xlsx',
  'basvuru.pdf', 'transkript.pdf', 'transkript-dusuk.pdf',
  'rapor.pdf', 'rapor-2.pdf', 'rapor-taranmis.pdf',
];

function samplesDirectory() {
  const path = process.env.DEMO_SAMPLE_DIR;
  return demoEnabled() && path && isAbsolute(path) ? path : undefined;
}

export const demo = Router();
demo.use((_req, res, next) => {
  res.set('Cache-Control', 'no-store');
  next();
});
demo.get('/features', async (_req, res) => {
  const folder = samplesDirectory();
  if (!folder) return res.json({ sampleDocuments: false });
  const available = await Promise.allSettled(names.map((name) => access(join(folder, name), constants.R_OK)));
  res.json({ sampleDocuments: available.every((result) => result.status === 'fulfilled') });
});
demo.get('/samples/:name', (req, res, next) => {
  const folder = samplesDirectory();
  if (!folder || !names.includes(req.params.name)) return res.sendStatus(404);
  res.sendFile(req.params.name, { root: folder, cacheControl: false }, (err) => {
    if (err && !res.headersSent) {
      if ('statusCode' in err && err.statusCode === 404) res.sendStatus(404);
      else next(err);
    }
  });
});
