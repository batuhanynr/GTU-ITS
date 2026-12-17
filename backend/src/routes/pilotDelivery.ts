import { Router } from 'express';
import multer from 'multer';
import { createHash, randomUUID } from 'node:crypto';
import { createRequire } from 'node:module';
import { mkdir, readFile, rename, rm, stat, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { BadRequestError } from '../shared/errors.js';
import { validatePdfSignature } from '../middlewares/pdfUpload.js';

const pdf = createRequire(import.meta.url)('pdf-parse');
const kinds = ['summary', 'journal'];
const accept = multer({ limits: { fileSize: 20 * 1024 * 1024, files: 1, fields: 0 } }).single('file');

async function metadata(path: string) {
    try {
        const info = await stat(path);
        return { size: info.size, updated: info.mtime.toISOString() };
    } catch (err) {
        if ((err as NodeJS.ErrnoException).code === 'ENOENT') return null;
        throw err;
    }
}

// This local demo has no student sign-in. A browser-specific key isolates its two files.
export function pilotDelivery(root: string) {
    const router = Router();
    router.use((req, res, next) => {
        const key = req.get('X-Pilot-Key') || '';
        if (!/^[a-f0-9-]{36}$/.test(key)) return res.sendStatus(401);
        res.set('Cache-Control', 'no-store');
        res.locals.dir = join(root, createHash('sha256').update(key).digest('hex'));
        next();
    });
    router.param('kind', (_req, res, next, kind) => {
        if (!kinds.includes(kind)) return res.sendStatus(404);
        res.locals.path = join(res.locals.dir, kind + '.pdf');
        next();
    });
    router.get('/', async (_req, res) => {
        const entries = await Promise.all(kinds.map(async kind =>
            [kind, await metadata(join(res.locals.dir, kind + '.pdf'))]));
        res.json(Object.fromEntries(entries));
    });
    router.put('/:kind', (req, res, next) => {
        accept(req, res, err => {
            if (!err) return next();
            next(new BadRequestError(err.code === 'LIMIT_FILE_SIZE'
                ? 'PDF en fazla 20 MB olabilir.' : 'Tek bir PDF dosyası seçin.'));
        });
    }, validatePdfSignature, async (req, res) => {
        if (req.file?.mimetype !== 'application/pdf') throw new BadRequestError('PDF dosyası seçin.');
        const data = req.file.buffer;
        let text: string;
        try {
            text = (await pdf(new Uint8Array(data))).text;
        } catch {
            throw new BadRequestError('PDF açılamadı. Şifresiz, okunabilir bir PDF yükleyin.');
        }
        if (!/\p{L}/u.test(text)) {
            throw new BadRequestError('Metin bulunamadı. Tarama yerine belgenizi doğrudan PDF olarak dışa aktarın.');
        }
        await mkdir(res.locals.dir, { recursive: true, mode: 0o700 });
        const tmp = join(res.locals.dir, randomUUID());
        try {
            await writeFile(tmp, data, { flag: 'wx', mode: 0o600 });
            await rename(tmp, res.locals.path);
        } finally {
            await rm(tmp, { force: true });
        }
        res.json(await metadata(res.locals.path));
    });
    router.get('/:kind', async (_req, res) => {
        if (!await metadata(res.locals.path)) return res.sendStatus(404);
        res.type('application/pdf').send(await readFile(res.locals.path));
    });
    router.delete('/:kind', async (_req, res) => {
        await rm(res.locals.path, { force: true });
        res.sendStatus(204);
    });
    return router;
}
