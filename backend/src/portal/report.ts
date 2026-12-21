// Validate a submitted internship report (logbook) against the approved internship:
// every working day must be present and signed by the company, and the number of days
// must match the approved day count. Batuhan surfaces the discrepancies in the UI.

export interface ReportDay {
  date: string;
  signed: boolean;
}

export interface ReportCheckResult {
  valid: boolean;
  expectedDays: number;
  actualDays: number;
  countMatches: boolean;
  unsignedDays: string[];
}

export function checkReport(days: ReportDay[], expectedDays: number): ReportCheckResult {
  const actualDays = days.length;
  const countMatches = actualDays === expectedDays;
  const unsignedDays = days.filter(day => !day.signed).map(day => day.date);
  return {
    valid: countMatches && unsignedDays.length === 0,
    expectedDays,
    actualDays,
    countMatches,
    unsignedDays,
  };
}

// Read numbered journal entries, not the dates on the cover. Printed labels alone
// say nothing about handwriting. Only explicit text declarations can be classified.
export function reviewJournal(text: string, eligible: string[]) {
  const lines = text.normalize('NFC').toLocaleLowerCase('tr-TR').replace(/[^\S\n]+/g, ' ');
  const headings = [...lines.matchAll(/^ *çalışma günü *[:.-]? *(\d{1,3}) *$/gm)];
  if (!headings.length) return { kind: 'report', unreadable: true };
  const days: ReportDay[] = [];
  const unknown: number[] = [];
  const seen = new Set<number>();
  let invalidNumber = false;
  for (const [index, heading] of headings.entries()) {
    const n = Number(heading[1]);
    if (seen.has(n) || !eligible[n - 1]) invalidNumber = true;
    seen.add(n);
    const entry = lines.slice(heading.index, headings[index + 1]?.index);
    const mark = /^ *(?:firma |yetkili )?imza *: *(var|yok|imzalı|imzasız) *$/m.exec(entry)?.[1];
    if (!mark) unknown.push(n);
    days.push({ date: String(n), signed: mark === 'var' || mark === 'imzalı' });
  }
  const result = checkReport(days, eligible.length);
  const unverified = new Set(unknown);
  return {
    kind: 'report', actual: result.actualDays, expected: result.expectedDays, invalidNumber,
    missing: result.unsignedDays.map(Number).filter(n => !unverified.has(n)).slice(0, 40),
    unknown: unknown.length,
  };
}
