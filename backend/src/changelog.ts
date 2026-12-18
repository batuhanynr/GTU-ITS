import { readFile } from 'node:fs/promises';
import { Router, type Request, type Response } from 'express';
import { authenticateToken, requireRole } from './middlewares/auth.js';

const roles = ['General Admin', 'Commission Chair', 'Commission Member'];
export const environment = () => {
  if (process.env.APP_ENV === 'staging') return 'staging';
  if (process.env.APP_ENV === 'local') return 'local';
  return 'production';
};
const changelogFile = new URL('./CHANGELOG.md', import.meta.url);
export const changelog = Router();

changelog.get('/environment', (_req, res) => {
  res.set('Cache-Control', 'no-store').json({ environment: environment() });
});
changelog.get(
  '/changelog',
  async (req, res, next) => {
    res.set('Cache-Control', 'no-store');
    if (environment() === 'staging') return sendChangelog(req, res);
    authenticateToken(req, res, next);
  },
  requireRole(roles),
  sendChangelog,
);
async function sendChangelog(_req: Request, res: Response) {
  const markdown = await readFile(changelogFile, 'utf8');
  res.type('text/markdown').send(markdown);
}
