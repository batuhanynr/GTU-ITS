import { pdfRows, type Cell } from './pdfRows.js';
import type { Curriculum, CurriculumCourse } from './eligibility.js';

const transcriptTitle = /^\(?\s*(?:NOT DÖKÜM(?:Ü)? BELGESİ|TRANSKR[İI]PT|TRANSCRIPT)(?=$|[\s()/])/iu;
const studentNumber = /^(?:Öğrenci (?:No(?:su)?\.?|Numarası)|Student (?:No\.?|Number|ID))\s*(?:\([^)]*\)\s*)?:\s*(\d+)(?=\s|$)/iu;
const courseCode = /^([A-ZÇĞİÖŞÜ]{2,5})\s*-?\s*(\d{3,4})$/iu;

const join = (cells: Cell[]) => cells.map(cell => cell.text).join(' ');

export function parseTranscriptRows(pages: Cell[][][]): Curriculum {
  if (!pages[0]?.some(row => row.some(cell => transcriptTitle.test(cell.text)))) {
    throw new Error('Öğrenci transkripti okunamadı. GTÜ OBS üzerinden indirilen PDF’yi yükleyin.');
  }

  const id = pages[0].map(row => join(row).match(studentNumber)).find(Boolean)?.[1] ?? null;
  let completedEcts: number | null = null;
  let gpa: number | null = null;
  const courses: CurriculumCourse[] = [];
  // Only infer absence from a fully reconciled, paginated OBS export.
  // A missing page, unknown layout or unreadable row must not imply a failed course.
  const last = pages.at(-1) ?? [];
  const hasLegend = last.some(r => join(r) === 'Açıklama') &&
    last.some(r => join(r).includes('Lisans Öğrenim Süresi'));
  let verified = Boolean(id && pages.length > 1 && hasLegend);
  let numbered = false;
  for (const [index, rows] of pages.entries()) {
    const isLegend = hasLegend && index === pages.length - 1;
    const count = (re: RegExp) => rows.filter(row => re.test(join(row))).length;
    const terms = count(/^\d{4}-\d{4}\s+(Güz|Bahar|Yaz|Muaf)(?:\s|$)/u);
    if (!isLegend) {
      const page = rows.map(join).find(s => /^\d+\s*\/\s*\d+$/.test(s));
      if (page) numbered = true;
      if (page?.replace(/\s/g, '') !== (index + 1) + '/' + pages.length || !terms) verified = false;
    } else if (terms || count(/Ders Kodu/)) verified = false;
    let tables = 0, summaries = 0, credits = 0, rowCount = 0;
    let semesterCredits: number | undefined;
    let columns;
    for (const row of rows) {
      const text = join(row);
      if (/^(?:AGNO|GANO|CGPA)\b/i.test(text) && /(?:Tamamlanan|Toplam Dönem)\s+AKTS/iu.test(text)) {
        if (!columns || !rowCount || semesterCredits !== credits) verified = false;
        summaries++;
        columns = undefined;
        // Use the last cumulative summary, including a missing value on that summary.
        const ects = text.match(/Tamamlanan\s+AKTS\s*:\s*(\d+)(?=\s|$)/iu);
        const average = text.match(/^(?:AGNO|GANO|CGPA)\s*:?\s*([0-4](?:[,.]\d+)?)(?=\s|$)/i);
        // Some OBS exports concatenate the GPA with the end of the semester label.
        const merged = row.find(cell => /^Toplam Dönem AKTS['’]si[0-4][,.]\d{2}$/u.test(cell.text));
        const rawGpa = average?.[1] ?? merged?.text.slice(-4);
        const total = ects ? Number(ects[1]) : null;
        const gradeAverage = rawGpa ? Number(rawGpa.replace(',', '.')) : null;
        completedEcts = Number.isSafeInteger(total) ? total : null;
        gpa = gradeAverage !== null && gradeAverage <= 4 ? gradeAverage : null;
        if (completedEcts === null || gpa === null) verified = false;
        continue;
      }

      // The OBS header can be extracted in reverse order as one cell.
      // Anchor the grade band to Harf Notu / Açıklama, never to the weighted score.
      const mergedHeader = row.find(c => /^Harf Notu\s*AKTS.*Ders Adı\s*Ders Kodu$/u.test(c.text));
      const explanation = row.find(c => c.text === 'Açıklama');
      if (mergedHeader && explanation && explanation.x > mergedHeader.x) {
        if (columns) verified = false;
        tables++;
        credits = rowCount = 0;
        semesterCredits = undefined;
        const scale = (explanation.x - mergedHeader.x) / 45;
        columns = { includePassCredits: false, creditX: mergedHeader.x - 60 * scale, scale, code: 0, name: mergedHeader.x - 380 * scale, endName: mergedHeader.x - 185 * scale,
          grade: mergedHeader.x, endGrade: explanation.x };
        continue;
      }
      const nameColumn = row.find(cell => cell.text === 'Ders Adı');
      const gradeColumn = row.find(cell => cell.text === 'Harf Notu');
      if (nameColumn && gradeColumn) {
        const ectsColumn = row.find(cell => cell.text === 'AKTS');
        const weightColumn = row.find(cell => cell.text === 'Ağırlıklı Not');
        const band = ectsColumn && weightColumn && ectsColumn.x > nameColumn.x &&
          weightColumn.x > ectsColumn.x && weightColumn.x < gradeColumn.x
          ? { creditX: (ectsColumn.x + weightColumn.x) / 2, scale: (weightColumn.x - ectsColumn.x) / 28 }
          : undefined;
        if (columns || !band) verified = false;
        tables++;
        credits = rowCount = 0;
        semesterCredits = undefined;
        const codeColumn = row.find(cell => cell.text === 'Ders Kodu');
        const nextAfterName = row.find(cell => cell.x > nameColumn.x);
        const nextAfterGrade = row.find(cell => cell.x > gradeColumn.x);
        if (codeColumn && nextAfterName) {
          columns = {
            includePassCredits: true, ...band,
            code: codeColumn.x,
            name: nameColumn.x,
            endName: nextAfterName.x,
            grade: gradeColumn.x,
            endGrade: nextAfterGrade?.x ?? Infinity
          };
        }
        continue;
      }
      if (!columns) {
        if (row[0]?.x < 90 && courseCode.test(row[0].text)) verified = false;
        continue;
      }
      const semester = text.match(/(\d+)[,.]00\s*Dönem AKTS['’]si\s*ANO/u);
      const separateTotal = /^ANO\b.*?Dönem AKTS['’]si\s+(\d+)[,.]00(?:\s|$)/u.exec(text);
      if (semester || separateTotal) {
        if (semesterCredits !== undefined) verified = false;
        semesterCredits = Number(semester?.[1] ?? separateTotal?.[1]);
        continue;
      }

      const { code: codeX, name: nameX, endName, grade: gradeX, endGrade } = columns;
      const code = join(row.filter(cell => cell.x >= codeX - 1 && cell.x < nameX - 1)).match(courseCode);
      if (!code) {
        if (row.some(c => c.x < nameX - 1 || (c.x >= gradeX && c.x < endGrade))) verified = false;
        continue;
      }
      rowCount++;
      const name = join(row.filter(cell => cell.x >= nameX - 1 && cell.x < endName - 1));
      const grade = join(row.filter(cell => cell.x >= gradeX - 1 && cell.x < endGrade - 1));
      const pendingRetake = !grade && row.some(cell => /^R\s*\//.test(cell.text));
      let ects: number | null = null;
      if (columns.creditX !== undefined && columns.scale !== undefined) {
        const { creditX, scale } = columns;
        const credit = row.find(c => Math.abs(c.x - creditX) <= 12 * scale)?.text;
        if (credit && /^\d{1,2}$/.test(credit)) ects = Number(credit);
        if (ects === null || !name || semesterCredits !== undefined) verified = false;
        // The separate-column export includes successful pass/fail credits in ANO's ECTS field.
        if (grade && (grade === 'S' ? columns.includePassCredits : !['U', 'EX'].includes(grade))) credits += ects ?? 0;
      }
      courses.push({ pendingRetake, code: (code[1] + code[2]).toUpperCase(), name, grade: grade || null, ects, readable: Boolean(grade) });
    }
    if (columns || tables !== terms || summaries !== terms) verified = false;
  }
  return { studentId: id, completedEcts, gpa, courses, courseListVerified: verified && courses.length > 0,
    ...(numbered && !verified ? { needsReview: ['transcript coverage'] } : {}) };
}

export async function parseTranscriptPdf(buffer: Buffer): Promise<Curriculum> {
  return parseTranscriptRows(await pdfRows(buffer));
}
