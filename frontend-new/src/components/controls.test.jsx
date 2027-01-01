import { useState } from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import DateField, { parseDate } from './DateField';
import Select from './Select';

test('a dropdown works with the keyboard and skips disabled options', () => {
    const change = vi.fn();
    render(<label>Gün<Select defaultValue="a" onChange={event => change(event.target.value)}>
        <option value="a">Pazartesi</option><option value="b" disabled>Salı</option><option value="c">Çarşamba</option>
    </Select></label>);
    const field = screen.getByLabelText('Gün');
    fireEvent.keyDown(field, { key: 'ArrowDown' });
    fireEvent.keyDown(field, { key: 'ArrowDown' });
    fireEvent.keyDown(field, { key: 'Enter' });
    expect(change).toHaveBeenCalledWith('c');
    expect(field).toHaveTextContent('Çarşamba');
    expect(screen.queryByRole('listbox')).toBeNull();
});

test('a date can be typed or picked and always shows dd.mm.yyyy', () => {
    const Form = () => { const [day, set] = useState('2026-07-06');
        return <><label>Başlangıç<DateField value={day} min="2026-07-02" onChange={event => set(event.target.value)} /></label><output>{day}</output></>; };
    render(<Form />);
    const field = screen.getByLabelText('Başlangıç');
    expect(field).toHaveValue('06.07.2026');
    // A length limit would silently ignore what someone types into a filled field.
    expect(field).not.toHaveAttribute('maxlength');
    fireEvent.mouseDown(field);
    expect(field.selectionEnd - field.selectionStart).toBe(10);
    fireEvent.change(field, { target: { value: '31.02.2026' } });
    expect(screen.getByRole('status')).toBeEmptyDOMElement();
    expect(screen.queryByRole('alert')).toBeNull();
    fireEvent.blur(field);
    expect(field).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByRole('alert')).toHaveTextContent('Geçerli bir tarih yazın');
    fireEvent.change(field, { target: { value: '9.7.2026' } });
    fireEvent.blur(field);
    expect(field).toHaveValue('09.07.2026');
    fireEvent.click(screen.getByRole('button', { name: 'Takvimi aç' }));
    expect(screen.getByRole('button', { name: '1 Temmuz 2026 Çarşamba' })).toBeDisabled();
    fireEvent.keyDown(screen.getByRole('button', { name: '9 Temmuz 2026 Perşembe' }), { key: 'ArrowDown' });
    fireEvent.click(screen.getByRole('button', { name: '16 Temmuz 2026 Perşembe' }));
    expect(screen.getByRole('status')).toHaveTextContent('2026-07-16');
});

test.each([['5/7/2026', '2026-07-05'], ['2026-07-05', '2026-07-05'], ['29.02.2027', ''], ['5.7', '']])('reads %s', (text, iso) => {
    expect(parseDate(text)).toBe(iso);
});
