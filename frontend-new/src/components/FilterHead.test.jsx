import { fireEvent, render, screen, within } from '@testing-library/react';
import FilterHead, { TableCount, useTableFilters } from './FilterHead';

const columns = {
    name: { label: 'Öğrenci', value: row => row.name },
    month: { label: 'Tarih', value: row => row.month, sort: row => row.start },
};
const rows = [
    { name: 'Çınar', month: 'Temmuz 2026', start: '2026-07-06' },
    { name: 'Ada', month: 'Ağustos 2026', start: '2026-08-03' },
    { name: 'İpek', month: 'Temmuz 2026', start: '2026-07-01' },
];
function Table({ scope }) {
    const table = useTableFilters(rows, columns, scope);
    return <><TableCount shown={table.visible.length} total={rows.length} noun="öğrenci" filtered={table.filtered} clear={table.clear} />
        <table><thead><tr>{Object.keys(columns).map(key => <FilterHead key={key} {...table.head(key)} />)}</tr></thead>
            <tbody>{table.visible.map(row => <tr key={row.name}><td>{row.name}</td></tr>)}</tbody></table></>;
}
const names = () => screen.getAllByRole('cell').map(cell => cell.textContent);
const open = label => { fireEvent.click(screen.getByRole('button', { name: new RegExp('^' + label) })); return within(screen.getByRole('dialog')); };

test('sorts in Turkish order and by the real date', () => {
    render(<Table />);
    fireEvent.click(open('Öğrenci').getByText('Artan sırala'));
    expect(names()).toEqual(['Ada', 'Çınar', 'İpek']);
    fireEvent.click(open('Tarih').getByText('Artan sırala'));
    expect(names()).toEqual(['İpek', 'Çınar', 'Ada']);
});

test('filters by value, combines columns and can be cleared', () => {
    render(<Table />);
    fireEvent.click(open('Tarih').getByLabelText(/Ağustos 2026/));
    expect(names()).toEqual(['Çınar', 'İpek']);
    expect(screen.getByRole('status')).toHaveTextContent('2 / 3 öğrenci');
    fireEvent.click(screen.getByText('Tamam'));
    const menu = open('Öğrenci');
    // Ada is hidden by the month filter, so it is not offered here.
    expect(menu.queryByLabelText(/Ada/)).toBeNull();
    fireEvent.change(menu.getByLabelText('Değer ara'), { target: { value: 'ipek' } });
    fireEvent.keyDown(menu.getByLabelText('Değer ara'), { key: 'Enter' });
    expect(names()).toEqual(['İpek']);
    fireEvent.click(screen.getByText('Filtreleri temizle'));
    expect(names()).toHaveLength(3);
});

test('a new term starts without filters', () => {
    const view = render(<Table scope="1" />);
    fireEvent.click(open('Tarih').getByLabelText(/Temmuz 2026/));
    expect(names()).toEqual(['Ada']);
    view.rerender(<Table scope="2" />);
    expect(names()).toHaveLength(3);
});
