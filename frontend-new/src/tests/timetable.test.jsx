import { fireEvent, render, screen } from '@testing-library/react';
import Timetable from '../obs/Timetable';
import { conflictDates, readExcelRows, readSchedule, readTimetable } from '../obs/schedule';

const columns = ['ŞB.', 'DERS KODU', 'DERSLİK KODU', 'BAŞ.SAAT', 'BİT.SAAT'];
const lesson = ['1', 'TEST101', 'Room 1', '09:00', '09:50'];
const rows = [
    ['OBS'],
    ['SALI', null, null, null, null, null, 'ÇARŞAMBA'],
    [...columns, null, ...columns],
    [...lesson, null, ...lesson],
    [null, null, null, null, null, null, '1', 'TEST102', 'Room 2', '12:00', '12:50'],
    [],
    ['CUMA'],
    columns,
    lesson,
];
const csv = '\uFEFFText1;Text2;Text3;Text4;Text5\r\n1;"TEST;101";Room;12:00;12:50\r\n';

test('reads side-by-side weekday columns and a second band below', () => {
    const groups = readExcelRows(rows);
    expect(groups.map(g => g.day)).toEqual(['Salı', 'Çarşamba', 'Cuma']);
    expect(groups[1].lessons[1]).toEqual({ code: 'TEST102', start: '12:00', end: '12:50' });
    expect(conflictDates('2026-12-08', '2026-12-15', groups).map(date => date.label))
        .toEqual(['8 Aralık 2026', '9 Aralık 2026', '11 Aralık 2026', '15 Aralık 2026']);
    expect(conflictDates('2026-12-12', '2026-12-13', [{ day: 'Cumartesi', lessons: [lesson] }])).toEqual([]);
});

test('rejects malformed workbooks and unsupported files', async () => {
    expect(() => readExcelRows([])).toThrow();
    expect(() => readExcelRows([...rows, ['1', 'TEST103', 'Room', '13:00', '12:50']])).toThrow();
    expect(() => readExcelRows([['Unknown'], columns, lesson])).toThrow();
    await expect(readTimetable(new File(['test'], 'file.txt'))).rejects.toThrow();
    await expect(readTimetable(new File([new Uint8Array(1048577)], 'file.xlsx'))).rejects.toThrow();
});

test('OBS CSV leaves the weekday blank and rejects incomplete rows', () => {
    const [group] = readSchedule(csv);
    expect(group.day).toBe('');
    expect(group.lessons[0].code).toBe('TEST;101');
    for (const value of ['', 'a;b', csv + '1;2', csv.replace('12:00', '25:20')]) {
        expect(() => readSchedule(value)).toThrow();
    }
});

test('waits for the CSV day and clears stale results on date changes and removal', async () => {
    render(<Timetable />);
    fireEvent.change(screen.getByLabelText('Başlangıç'), { target: { value: '2026-12-07' } });
    fireEvent.change(screen.getByLabelText('Bitiş'), { target: { value: '2026-12-11' } });
    const file = new File([csv], 'test.csv');
    file.text = async () => csv;
    fireEvent.change(screen.getByLabelText('Ders programı'), { target: { files: [file] } });
    const selector = await screen.findByRole('combobox');
    expect(screen.queryByText(/gün dersle/)).toBeNull();
    fireEvent.change(selector, { target: { value: 'Salı' } });
    expect(screen.getByText('8 Aralık 2026 Salı')).toBeVisible();
    fireEvent.change(screen.getByLabelText('Bitiş'), { target: { value: '2026-12-05' } });
    expect(screen.getByRole('alert')).toBeVisible();
    expect(screen.queryByText('8 Aralık 2026 Salı')).toBeNull();
    fireEvent.click(screen.getByText('Kaldır'));
    expect(screen.queryByRole('combobox')).toBeNull();
});
