export function transcriptPdf(studentId, { ects = 120, gradeI = 'BB', gradeII = 'BB' } = {}) {
  // Use WinAnsi for Ö and map unused bytes to the two other Turkish glyphs.
  const line = (x, y, value) => {
    const text = String(value).replace(/ğ/g, '\\200').replace(/ı/g, '\\201');
    return `BT /F1 10 Tf ${x} ${y} Td (${text}) Tj ET\n`;
  };
  const content = [
    [250, 780, 'TRANSCRIPT'],
    [40, 740, 'Öğrenci No'], [115, 740, ':'], [121, 740, studentId],
    [40, 710, 'Ders Kodu'], [120, 710, 'Ders Adı'], [320, 710, 'Kredi'],
    [484, 710, 'Harf Notu'], [530, 710, 'Açıklama'],
    [40, 692, 'ENG401'], [120, 692, 'Occupational Health and Safety I'], [510, 692, gradeI],
    [40, 676, 'ENG402'], [120, 676, 'Occupational Health and Safety II'], [510, 676, gradeII],
    [40, 650, 'AGNO'], [120, 650, '2,70'], [240, 650, `Tamamlanan AKTS :${ects}`]
  ].map(args => line(...args)).join('');

  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Count 1 /Kids [3 0 R] >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding << /Type /Encoding /BaseEncoding /WinAnsiEncoding /Differences [128 /gbreve /dotlessi] >> >>',
    `<< /Length ${Buffer.byteLength(content, 'latin1')} >>\nstream\n${content}endstream`
  ];
  let pdf = '%PDF-1.4\n';
  const offsets = ['0000000000 65535 f \n'];
  objects.forEach((object, index) => {
    offsets.push(`${String(Buffer.byteLength(pdf, 'latin1')).padStart(10, '0')} 00000 n \n`);
    pdf += `${index + 1} 0 obj\n${object}\nendobj\n`;
  });
  const xref = Buffer.byteLength(pdf, 'latin1');
  return Buffer.from(`${pdf}xref\n0 ${offsets.length}\n${offsets.join('')}trailer\n<< /Size ${offsets.length} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`, 'latin1');
}
