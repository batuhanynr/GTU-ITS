import { execFile } from 'node:child_process';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { promisify } from 'node:util';
import JSZip from 'jszip';
import { AppError } from '../shared/errors.js';

// The faculty's minutes form. Names and sample values were replaced by {{FIELDS}}; the layout is unchanged.
const template = new URL('../../templates/staj-tutanagi.docx', import.meta.url);

export interface Minutes {
  department: string;
  meetingDate: Date;
  chair?: string;
  members: string[];
  rows: { studentId: string; name: string; company: string; order: 'STAJ1' | 'STAJ2'; start: Date; end: Date; grade: string }[];
}

const entities: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;' };
// Control characters are not allowed in XML and would make the document unreadable.
const escape = (text: string) => text.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').replace(/[&<>]/g, c => entities[c]);
const fill = (xml: string, values: Record<string, string>) =>
  xml.replace(/\{\{(\w+)\}\}/g, (field, key) => key in values ? escape(values[key]) : field);
const day = (date: Date) => date.toISOString().slice(0, 10).split('-').reverse().join('.');

export async function minutesDocx(minutes: Minutes): Promise<Buffer> {
  const zip = await JSZip.loadAsync(await readFile(template));
  const xml = await zip.file('word/document.xml')!.async('string');
  const row = xml.match(/<w:tr (?:(?!<\/w:tr>)[\s\S])*\{\{SIRA\}\}[\s\S]*?<\/w:tr>/)![0];
  const rows = minutes.rows.map((item, index) => fill(row, {
    SIRA: String(index + 1),
    NO: item.studentId,
    AD: item.name,
    KURUM: item.company,
    TUR: item.order === 'STAJ1' ? 'Staj 1' : 'Staj 2',
    BASLANGIC: day(item.start),
    BITIS: day(item.end),
    NOT: item.grade,
  })).join('');
  const [before, after] = xml.split(row);
  const shared = {
    // The faculty template prints the department without its teaching language.
    BOLUM: minutes.department.replace(/\s*\(İngilizce\)$/, '').toLocaleUpperCase('tr-TR'),
    TARIH: day(minutes.meetingDate),
    BASKAN: minutes.chair ?? '',
    UYE1: minutes.members[0] ?? '',
    UYE2: minutes.members[1] ?? '',
  };
  zip.file('word/document.xml', fill(before, shared) + rows + fill(after, shared));
  return zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' });
}

const run = promisify(execFile);

async function convert(docx: Buffer): Promise<Buffer> {
  const folder = await mkdtemp(join(tmpdir(), 'tutanak-'));
  try {
    await writeFile(join(folder, 'tutanak.docx'), docx);
    await run(process.env.SOFFICE_PATH || 'soffice', [
      '-env:UserInstallation=' + pathToFileURL(join(folder, 'profile')).href,
      '--headless', '--convert-to', 'pdf', '--outdir', folder, join(folder, 'tutanak.docx'),
    ], { timeout: 60_000, killSignal: 'SIGKILL' });
    // LibreOffice can exit with 0 without writing a file, so the read is the real check.
    return await readFile(join(folder, 'tutanak.pdf'));
  } catch (error) {
    console.error('Minutes PDF failed:', error);
    throw new AppError('PDF oluşturulamadı. Kayıtlar değişmedi, tekrar deneyebilirsiniz.', 503);
  } finally {
    await rm(folder, { recursive: true, force: true });
  }
}

// shortcut: one conversion at a time per process to cap memory, use a job queue if minutes start to wait.
let last: Promise<unknown> = Promise.resolve();
export function minutesPdf(docx: Buffer): Promise<Buffer> {
  const next = last.then(() => convert(docx));
  last = next.catch(() => {});
  return next;
}
