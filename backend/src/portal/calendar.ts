import { z } from 'zod';
import type { Term } from '@prisma/client';
import { BadRequestError } from '../shared/errors.js';

const date = z.string().date();
const weekday = z.number().int().min(1).max(5);
export const planInput = z.object({
  start: date,
  end: date,
  termId: z.number().int().positive(),
  mode: z.enum(['TERM', 'BREAK']),
  work: z.array(weekday).max(5),
  classes: z
    .array(
      z.object({
        day: z.number().int().min(1).max(7),
        codes: z.array(z.string().trim().min(1).max(80)).min(1).max(40),
      }),
    )
    .max(7),
});
export const applicationInput = planInput.extend({
  company: z.string().trim().min(2).max(140),
  order: z.enum(['STAJ1', 'STAJ2']),
});

// Full working days only. Exclude half-day eves too. Dates are civil, not local timestamps.
const annual = new Set(['01-01', '04-23', '05-01', '05-19', '07-15', '08-30', '10-28', '10-29']);
// Religious holidays shift each year; confirm future rows against Diyanet before the term opens.
const movable: Record<string, string[]> = {
  '2026': ['03-19', '03-20', '03-21', '03-22', '05-26', '05-27', '05-28', '05-29', '05-30'],
  '2027': ['03-08', '03-09', '03-10', '03-11', '05-15', '05-16', '05-17', '05-18', '05-19'],
  '2028': ['02-25', '02-26', '02-27', '02-28', '05-04', '05-05', '05-06', '05-07', '05-08'],
  '2029': ['02-13', '02-14', '02-15', '02-16', '04-23', '04-24', '04-25', '04-26', '04-27'],
};
const iso = (d: Date) => d.toISOString().slice(0, 10);

export function calendar(input: z.infer<typeof planInput>, term: Term) {
  const { start, end, work, classes, mode } = input;
  if (
    end < start ||
    start < iso(term.startDate) ||
    end > iso(term.endDate) ||
    Date.parse(end) - Date.parse(start) > 366 * 86400000
  )
    throw new BadRequestError('Tarihleri seçtiğiniz dönem içinde ve doğru sırada girin.');
  const busy = new Set(classes.map((c) => c.day));
  if (new Set(work).size !== work.length || busy.size !== classes.length)
    throw new BadRequestError('Her günü yalnız bir kez seçin.');
  if (mode === 'BREAK' && (work.length !== 5 || classes.length))
    throw new BadRequestError('Tatil stajında beş hafta içi günü kullanılır.');
  if (mode === 'TERM' && !classes.length)
    throw new BadRequestError('Dönem içi staj için ders programını yükleyin.');
  const classDates: string[] = [],
    eligible: string[] = [],
    conflicts: string[] = [],
    holidays: string[] = [];
  const weeks = new Map<string, number>();
  for (let t = Date.parse(start); t <= Date.parse(end); t += 86400000) {
    const d = new Date(t),
      day = d.getUTCDay() || 7,
      key = iso(d),
      md = key.slice(5);
    const dates = movable[key.slice(0, 4)];
    if (!dates) throw new BadRequestError('Bu yılın tatil takvimi henüz tanımlı değil.');
    if (day > 5) continue;
    const monday = iso(new Date(t - (day - 1) * 86400000));
    if (!weeks.has(monday)) weeks.set(monday, 0);
    if (annual.has(md) || dates.includes(md)) {
      holidays.push(key);
      continue;
    }
    if (busy.has(day)) classDates.push(key);
    if (!work.includes(day)) continue;
    if (busy.has(day)) conflicts.push(key);
    else {
      eligible.push(key);
      weeks.set(monday, weeks.get(monday)! + 1);
    }
  }
  const shortWeeks = mode === 'TERM' ? [...weeks].filter(([, n]) => n < 3).map(([m]) => m) : [];
  return { ...planInput.parse(input), eligible, conflicts, holidays, shortWeeks, classDates };
}
