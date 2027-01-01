import { fireEvent, render, screen } from '@testing-library/react';
import { choose as pick } from './render';
import csv from '../obs/ornek-ders-programi.csv?raw';
import { readSchedule } from '../obs/schedule';
import StudentPortal from '../pages/StudentPortal';
import { matchesStudent } from '../services/matchesStudent';

test('the pilot keeps files local and requires all three documents', async () => {
    const create = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:local');
    const revoke = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
    try {
        const { unmount } = render(<StudentPortal />);
        const submit = screen.getByRole('button', { name: 'Gönderimi dene' });
        expect(submit).toBeDisabled();
        const choose = (label, type) => fireEvent.change(screen.getByLabelText(label), {
            target: { files: [new File(['test'], label, { type })] },
        });
        choose('Transkript', 'text/plain');
        expect(screen.getByRole('alert')).toHaveTextContent('PDF');
        for (const label of ['Transkript', 'Staj başvuru formu']) choose(label, 'application/pdf');
        const file = new File([csv], 'program.csv', { type: 'text/csv' });
        file.text = async () => csv;
        fireEvent.change(screen.getByLabelText('Ders programı'), { target: { files: [file] } });
        await screen.findByText('CSE396');
        expect(submit).toBeDisabled();
        const days = screen.getAllByRole('combobox');
        for (const [index, value] of ['Pazartesi', 'Salı', 'Cuma'].entries()) {
            pick(days[index], value);
        }
        expect(screen.getByText(/12 gün dersle/)).toBeVisible();
        expect(submit).toBeEnabled();
        fireEvent.click(submit);
        expect(screen.getByRole('status')).toHaveTextContent('incelemede');
        fireEvent.click(screen.getByText('Düzenle'));
        fireEvent.click(screen.getByRole('button', { name: 'Transkript kaldır' }));
        expect(screen.getByText('Gönderimi dene')).toBeDisabled();
        unmount();
        expect(revoke).toHaveBeenCalledTimes(3);
    } finally {
        create.mockRestore();
        revoke.mockRestore();
    }
});

test('Turkish search supports student numbers and dotted letters', () => {
    const student = { name: 'İpek Yılmaz', studentNumber: '230012', id: '47' };
    expect(matchesStudent(student, ' İPEK ')).toBe(true);
    expect(matchesStudent(student, 'yilmaz')).toBe(true);
    expect(matchesStudent(student, '230012')).toBe(true);
    expect(matchesStudent(student, 'ismet')).toBe(false);
});

test('OBS export retains the three unnamed blocks, including gaps and multiple classes', () => {
    const groups = readSchedule('\uFEFF' + csv);
    expect(groups.map(group => group.lessons.length)).toEqual([3, 3, 6]);
    expect(groups.every(group => !group.day)).toBe(true);
    expect(groups[2].lessons[3]).toEqual({ code: 'CSE476', start: '14:30', end: '15:20' });
    expect(readSchedule(csv.replace('CSE396', '"CSE;396"'))[0].lessons[0].code).toBe('CSE;396');
});

test('a broken timetable never produces a partial conflict result', () => {
    for (const bad of ['', 'other;export', csv.replace('14:30', '27:30'), csv.replace('CSE396', ''), csv + '\n1;2']) {
        expect(() => readSchedule(bad)).toThrow();
    }
});

test('document help opens on click, Escape closes it and restores focus', () => {
    render(<StudentPortal />);
    const button = screen.getByRole('button', { name: 'Ders programı için yardım' });
    expect(button).toHaveAttribute('aria-expanded', 'false');
    fireEvent.mouseOver(button);
    expect(screen.queryByText(/OBS’den ders programı nasıl/)).toBeNull();
    fireEvent.click(button);
    expect(screen.getByText(/OBS’den ders programı nasıl/)).toBeVisible();
    expect(screen.getByAltText(/Excel seçeneği/)).toBeVisible();
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(button).toHaveFocus();
    expect(button).toHaveAttribute('aria-expanded', 'false');
    fireEvent.click(screen.getByRole('button', { name: 'Transkript için yardım' }));
    expect(screen.getByText('Transkript nereden alınır?')).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: 'Yardımı kapat' }));
    expect(screen.queryByText('Transkript nereden alınır?')).toBeNull();
});
