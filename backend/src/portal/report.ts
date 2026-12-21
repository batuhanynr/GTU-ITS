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
export function reviewJournal(text: string, eligible: string[], classDates: string[] = []) {
  const lines = text.normalize('NFC').toLocaleLowerCase('tr-TR').replace(/[^\S\n]+/g, ' ');
  const headings = [...lines.matchAll(/^ *çalışma günü *[:.-]? *(\d{1,3}) *$/gm)];
  if (!headings.length) return { kind: 'report', unreadable: true };
  const days: ReportDay[] = [];
  const unknown: number[] = [];
  const seen = new Set<number>();
  const dates = new Set<string>();
  const conflicts = new Set<string>();
  const outsidePlan = new Set<string>();
  const repeated = new Set<string>();
  let unreadableDates = 0;
  let invalidNumber = false;
  for (const [index, heading] of headings.entries()) {
    const n = Number(heading[1]);
    if (seen.has(n) || !eligible[n - 1]) invalidNumber = true;
    seen.add(n);
    const entry = lines.slice(heading.index, headings[index + 1]?.index);
    const label = /^ *(?:çalışma |staj )?tarih(?:i)? *: *([^\n]*)$/m.exec(entry)?.[1].trim();
    const turkish = label?.match(/^(\d{2})[./](\d{2})[./](\d{4})$/);
    const date = turkish ? [turkish[3], turkish[2], turkish[1]].join('-') : label;
    if (date && /^\d{4}-\d{2}-\d{2}$/.test(date) && Number.isFinite(Date.parse(date)) &&
        new Date(date).toISOString().slice(0, 10) === date) {
      if (dates.has(date)) repeated.add(date);
      dates.add(date);
      if (classDates.includes(date)) conflicts.add(date);
      else if (!eligible.includes(date)) outsidePlan.add(date);
    } else {
      unreadableDates++;
    }
    const mark = /^ *(?:firma |yetkili |şirket )?imza(?:sı)? *: *(var|yok|imzalı|imzasız) *$/m.exec(entry)?.[1];
    if (!mark) unknown.push(n);
    days.push({ date: String(n), signed: mark === 'var' || mark === 'imzalı' });
  }
  const result = checkReport(days, eligible.length);
  const unverified = new Set(unknown);
  return {
    kind: 'report', actual: result.actualDays, expected: result.expectedDays, invalidNumber,
    missing: result.unsignedDays.map(Number).filter(n => !unverified.has(n)).slice(0, 40),
    unknown: unknown.length,
    dates: {
      conflicts: [...conflicts].slice(0, 40),
      outsidePlan: [...outsidePlan].slice(0, 40),
      repeated: [...repeated].slice(0, 40),
      unreadable: unreadableDates,
    },
  };
}
