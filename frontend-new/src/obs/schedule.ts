import Papa from 'papaparse';

export const weekdays = ['Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi', 'Pazar'];
export type Lesson = { code: string; start: string; end: string };
export type Group = { lessons: Lesson[]; day: string };

const time = /^(?:[01]\d|2[0-3]):[0-5]\d$/;
const invalid = 'OBS’de Yazdır → Detay Yazdır → CSV yoluyla indirdiğiniz dosyayı seçin.';

export function readSchedule(text: string): Group[] {
    const { data, errors } = Papa.parse<string[]>(text.replace(/^\uFEFF/, ''), {
        delimiter: ';', skipEmptyLines: true,
    });
    const header = data.shift();
    if (errors.length || !header?.length || header.length % 5 || header.length > 35 ||
        !header.every(value => /^Text\d+$/i.test(value.trim()))) throw new Error(invalid);

    // OBS repeats a five-column block for each day, without weekday names.
    const blocks: Group[] = Array.from({ length: header.length / 5 }, () => ({ lessons: [], day: '' }));
    for (const row of data) {
        if (row.length !== header.length) throw new Error(invalid);
        blocks.forEach(({ lessons }, i) => {
            const fields = row.slice(i * 5, i * 5 + 5).map(value => value.trim());
            if (!fields.some(Boolean)) return;
            const [, code, , start, end] = fields;
            if (!code || !time.test(start) || !time.test(end) || end <= start) throw new Error(invalid);
            lessons.push({ code, start, end });
        });
    }
    const groups = blocks.filter(group => group.lessons.length);
    if (!groups.length) throw new Error('Dosyada ders bulunamadı. OBS’de doğru dönemi seçin.');
    return groups;
}

const excelError = 'Ders programı okunamadı. OBS’de Detay Yazdır menüsünden Excel dosyasını yeniden indirin.';

export function readExcelRows(rows: unknown[][]): Group[] {
    const groups: Group[] = [];
    const cell = (value: unknown) => String(value ?? '').trim();
    // OBS lays out several days side by side, then starts another band below.
    const bands = rows.flatMap((row, index) =>
        row.some(value => cell(value) === 'DERS KODU') ? [index] : []);
    for (const [band, index] of bands.entries()) {
        const endRow = band + 1 < bands.length ? bands[band + 1] - 1 : rows.length;
        rows[index].forEach((value, col) => {
            if (cell(value) !== 'DERS KODU') return;
            const title = cell(rows[index - 1]?.[col - 1]);
            const day = weekdays.find(name => name.toLocaleUpperCase('tr') === title.toLocaleUpperCase('tr'));
            if (!day || groups.some(group => group.day === day) ||
                cell(rows[index][col + 2]) !== 'BAŞ.SAAT' || cell(rows[index][col + 3]) !== 'BİT.SAAT') {
                throw new Error(excelError);
            }
            const lessons: Lesson[] = [];
            for (let i = index + 1; i < endRow; i++) {
                const fields = rows[i].slice(col - 1, col + 4).map(cell);
                if (!fields.some(Boolean)) continue;
                const [, code, , start, end] = fields;
                if (!code || !time.test(start) || !time.test(end) || end <= start) throw new Error(excelError);
                lessons.push({ code, start, end });
            }
            if (lessons.length) groups.push({ day, lessons });
        });
    }
    if (!groups.length) throw new Error(excelError);
    return groups;
}

export async function readTimetable(file: File): Promise<Group[]> {
    if (file.size > 1024 * 1024) throw new Error('Dosya boyutu 1 MB’ı geçmemeli.');
    if (/\.csv$/i.test(file.name)) return readSchedule(await file.text());
    if (!/\.xlsx$/i.test(file.name)) throw new Error('Excel (.xlsx) veya CSV dosyası seçin.');
    try {
        const { readSheet } = await import('read-excel-file/browser');
        return readExcelRows(await readSheet(file));
    } catch {
        throw new Error(excelError);
    }
}

const dateLabel = new Intl.DateTimeFormat('tr-TR', { timeZone: 'UTC', day: 'numeric', month: 'long', year: 'numeric' });

export function conflictDates(start: string, end: string, groups: Group[]) {
    const first = Date.parse(start);
    const last = Date.parse(end);
    if (!Number.isFinite(first) || !Number.isFinite(last) || first > last) return [];
    const result = [];
    for (let stamp = first; stamp <= last; stamp += 86400000) {
        const day = weekdays[(new Date(stamp).getUTCDay() + 6) % 7];
        const group = groups.find(item => item.day === day);
        if (group && day !== 'Cumartesi' && day !== 'Pazar') {
            result.push({ ...group, label: dateLabel.format(stamp) });
        }
    }
    return result;
}
