import { Document, Packer, Paragraph, TextRun, AlignmentType } from 'docx';

// A draft petition (dilekçe) for a term-time internship of 30 or 40 working days,
// which is longer than the standard 20 and therefore needs the department's approval.
export interface PetitionData {
  name: string;
  number: string;
  department: string;
  company: string;
  order: 'STAJ1' | 'STAJ2';
  termName: string;
  start: string;
  end: string;
  days: number;
}

const orderLabel: Record<PetitionData['order'], string> = { STAJ1: 'Staj I', STAJ2: 'Staj II' };

export function buildPetition(d: PetitionData): Document {
  const body = (text: string) =>
    new Paragraph({ spacing: { after: 220 }, children: [new TextRun({ text, size: 24 })] });

  return new Document({
    sections: [
      {
        children: [
          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { after: 500 },
            children: [new TextRun({ text: `${d.department.toLocaleUpperCase('tr-TR')} BÖLÜM BAŞKANLIĞINA`, bold: true, size: 26 })],
          }),
          body(
            `${d.termName} döneminde ${d.company} firmasında ${d.days} iş günü süreli dönem içi ` +
              `${orderLabel[d.order]} yapmak istiyorum. Staj, ${d.start} – ${d.end} tarihleri arasında, ` +
              `ders programımla çakışmayan günlerde gerçekleştirilecektir.`,
          ),
          body('Gereğini bilgilerinize arz ederim.'),
          new Paragraph({
            alignment: AlignmentType.RIGHT,
            spacing: { before: 700 },
            children: [
              new TextRun({ text: d.name, size: 24 }),
              new TextRun({ text: d.number, size: 24, break: 1 }),
            ],
          }),
        ],
      },
    ],
  });
}

export function petitionBuffer(d: PetitionData): Promise<Buffer> {
  return Packer.toBuffer(buildPetition(d));
}
