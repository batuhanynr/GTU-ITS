import { createRequire } from 'node:module';

const pdf = createRequire(import.meta.url)('pdf-parse');

// Return the text of each page in order, so a document can be indexed and cited by page.
export async function pdfPages(buffer: Buffer): Promise<string[]> {
  const pages: string[] = [];
  await pdf(buffer, {
    pagerender: async (pageData: any) => {
      const content = await pageData.getTextContent();
      const text = content.items.map((item: any) => item.str).join(' ').replace(/\s+/g, ' ').trim();
      pages.push(text);
      return text;
    },
  });
  return pages;
}
