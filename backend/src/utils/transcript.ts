import { createRequire } from 'node:module';
import type { Curriculum, CurriculumCourse } from './eligibility.js';

interface TextItem {
  str: string;
  transform: number[];
}

interface PdfPage {
  getTextContent(options: { normalizeWhitespace: boolean; disableCombineTextItems: boolean }): Promise<{ items: TextItem[] }>;
}

interface Cell {
  x: number;
  text: string;
}

const pdf = createRequire(import.meta.url)('pdf-parse');
const transcriptTitle = /^\(?\s*(?:NOT DÖKÜM(?:Ü)? BELGESİ|TRANSKR[İI]PT|TRANSCRIPT)(?=$|[\s()/])/iu;
const studentNumber = /^(?:Öğrenci (?:No(?:su)?\.?|Numarası)|Student (?:No\.?|Number|ID))\s*(?:\([^)]*\)\s*)?:\s*(\d+)(?=\s|$)/iu;
const courseCode = /^([A-ZÇĞİÖŞÜ]{2,5})\s*-?\s*(\d{3,4})$/iu;

function textRows(items: TextItem[]): Cell[][] {
  const rows: { y: number; cells: Cell[] }[] = [];
  const sorted = items
    .filter(item => item.str.trim())
    .sort((a, b) => b.transform[5] - a.transform[5]);
  for (const item of sorted) {
    const [, , , , x, y] = item.transform;
    const last = rows.at(-1);
    const cell = { x, text: item.str.normalize('NFC').trim() };
    if (last && last.y - y <= 1) last.cells.push(cell);
    else rows.push({ y, cells: [cell] });
  }
  return rows.map(row => row.cells.sort((a, b) => a.x - b.x));
}

const join = (cells: Cell[]) => cells.map(cell => cell.text).join(' ');

export function parseTranscriptRows(pages: Cell[][][]): Curriculum {
  if (!pages[0]?.some(row => row.some(cell => transcriptTitle.test(cell.text)))) {
    throw new Error('Öğrenci transkripti okunamadı. GTÜ OBS üzerinden indirilen PDF’yi yükleyin.');
  }

  const id = pages[0].map(row => join(row).match(studentNumber)).find(Boolean)?.[1] ?? null;
  let completedEcts: number | null = null;
  let gpa: number | null = null;
  const courses: CurriculumCourse[] = [];
  for (const rows of pages) {
    let columns;
    for (const row of rows) {
      const text = join(row);
      if (/^(?:AGNO|GANO|CGPA)\b/i.test(text) && /(?:Tamamlanan|Toplam Dönem)\s+AKTS/iu.test(text)) {
        columns = undefined;
        // Use the last cumulative summary, including a missing value on that summary.
        const ects = text.match(/Tamamlanan\s+AKTS\s*:\s*(\d+)(?=\s|$)/iu);
        const average = text.match(/^(?:AGNO|GANO|CGPA)\s*:?\s*([0-4](?:[,.]\d+)?)(?=\s|$)/i);
        const total = ects ? Number(ects[1]) : null;
        const gradeAverage = average ? Number(average[1].replace(',', '.')) : null;
        completedEcts = Number.isSafeInteger(total) ? total : null;
        gpa = gradeAverage !== null && gradeAverage <= 4 ? gradeAverage : null;
        continue;
      }

      const nameColumn = row.find(cell => cell.text === 'Ders Adı');
      const gradeColumn = row.find(cell => cell.text === 'Harf Notu');
      if (nameColumn && gradeColumn) {
        const codeColumn = row.find(cell => cell.text === 'Ders Kodu');
        const nextAfterName = row.find(cell => cell.x > nameColumn.x);
        const nextAfterGrade = row.find(cell => cell.x > gradeColumn.x);
        if (codeColumn && nextAfterName) {
          columns = {
            code: codeColumn.x,
            name: nameColumn.x,
            endName: nextAfterName.x,
            grade: gradeColumn.x,
            endGrade: nextAfterGrade?.x ?? Infinity
          };
        }
        continue;
      }
      if (!columns) continue;

      const { code: codeX, name: nameX, endName, grade: gradeX, endGrade } = columns;
      const code = join(row.filter(cell => cell.x >= codeX - 1 && cell.x < nameX - 1)).match(courseCode);
      if (!code) continue;
      const name = join(row.filter(cell => cell.x >= nameX - 1 && cell.x < endName - 1));
      const grade = join(row.filter(cell => cell.x >= gradeX - 1 && cell.x < endGrade - 1));
      courses.push({ code: (code[1] + code[2]).toUpperCase(), name, grade: grade || null, ects: null, readable: Boolean(grade) });
    }
  }
  return { studentId: id, completedEcts, gpa, courses };
}

export async function parseTranscriptPdf(buffer: Buffer): Promise<Curriculum> {
  if (!buffer.subarray(0, 5).equals(Buffer.from('%PDF-'))) {
    throw new Error('Geçerli bir transkript PDF’si yükleyin.');
  }

  const pages: Cell[][][] = [];
  const { numpages } = await pdf(new Uint8Array(buffer), {
    pagerender: async (page: PdfPage) => {
      const { items } = await page.getTextContent({ normalizeWhitespace: true, disableCombineTextItems: true });
      pages.push(textRows(items));
      return '';
    }
  });
  if (pages.length !== numpages || pages.some(rows => rows.length === 0)) {
    throw new Error('Transkriptin tüm sayfaları okunamadı. GTÜ OBS üzerinden indirilen PDF’yi yükleyin.');
  }
  return parseTranscriptRows(pages);
}
