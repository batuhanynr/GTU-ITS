import { Search } from 'lucide-react';

export default function SearchField({ value, onChange, disabled }: { value: string; onChange: (value: string) => void; disabled?: boolean }) {
    return <div className="filter-group search-field">
        <label htmlFor="student-search">Öğrenci ara</label>
        <Search size={18} aria-hidden="true" />
        <input id="student-search" type="search" placeholder="Öğrenci adı veya numarası" value={value} disabled={disabled}
            onChange={event => onChange(event.target.value)} />
    </div>;
}
