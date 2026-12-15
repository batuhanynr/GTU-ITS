import { fireEvent, render, screen } from '@testing-library/react';
import StudentPortal from '../pages/StudentPortal';
import { matchesStudent } from '../services/matchesStudent';

test('the pilot keeps files local and requires all three documents', () => {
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
        for (const label of ['Transkript', 'Staj başvuru formu', 'Ders programı']) choose(label, 'application/pdf');
        expect(screen.getByText(/4 gün dersle/)).toBeVisible();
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
