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
