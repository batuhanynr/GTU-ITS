import { createRequire } from 'node:module';
interface TextItem {
  str: string;
  transform: number[];
}

interface PdfPage {
  getTextContent(options: { normalizeWhitespace: boolean; disableCombineTextItems: boolean }): Promise<{ items: TextItem[] }>;
}

export interface Cell {
  x: number;
  text: string;
}

const pdf = createRequire(import.meta.url)('pdf-parse');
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

export async function pdfRows(buffer: Buffer): Promise<Cell[][][]> {
  if (!buffer.subarray(0, 5).equals(Buffer.from('%PDF-'))) {
    throw new Error('Geçerli bir PDF yükleyin.');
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
    throw new Error('PDF dosyasının tüm sayfaları okunamadı. GTÜ OBS üzerinden indirilen PDF’yi yükleyin.');
  }
  return pages;
}
