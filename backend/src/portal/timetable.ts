import { pdfRows, type Cell } from '../utils/pdfRows.js';
import { BadRequestError } from '../shared/errors.js';

const weekdays = ['Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma'];
const invalid = () => new BadRequestError('Günler veya ders kodları okunamadı. OBS haftalık program PDF’sini seçin.');

export function timetableRows(rows: Cell[][]) {
  const studentId = rows.flat().map(c => c.text.match(/^(\d{6,15})\s+\D/u)?.[1]).find(Boolean);
  const header = rows.findIndex(row => weekdays.every(day => row.some(c => c.text === day)));
  if (!studentId || header < 0) throw invalid();
  const centers = weekdays.map(day => rows[header].find(c => c.text === day)!.x);
  if (centers.some((x, i) => i && x <= centers[i - 1])) throw invalid();
  const codes = weekdays.map(() => new Set<string>());
  for (const row of rows.slice(header + 1)) {
    for (const { x, text } of row) {
      const course = text.match(/^([A-ZÇĞİÖŞÜ]{2,6})\s*(\d{3,4})\s*\(\d+\)$/u);
      if (!course) continue;
      const distances = centers.map(center => Math.abs(center - x));
      const day = distances.indexOf(Math.min(...distances));
      if (distances[day] > (centers[4] - centers[0]) / 8) throw invalid();
      codes[day].add(course[1] + course[2]);
    }
  }
  const classes = codes.map((set, i) => ({ day: i + 1, codes: [...set] })).filter(c => c.codes.length);
  if (!classes.length) throw invalid();
  return { studentId, classes };
}

export async function parseTimetablePdf(buffer: Buffer) {
  const pages = await pdfRows(buffer).catch(() => { throw invalid(); });
  return timetableRows(pages.flat());
}
