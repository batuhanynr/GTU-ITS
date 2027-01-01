import { ArrowDownAZ, ArrowUpAZ, ChevronDown, Filter, FilterX, Search } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import Popup from './Popup';

export type Column<Row> = {
    label: string;
    /** The text a person sees in the filter list. */
    value: (row: Row) => string;
    /** Used instead of the text when sorting, for example an ISO date. */
    sort?: (row: Row) => string;
};
type Sort = { key: string; down: boolean } | null;
const collator = new Intl.Collator('tr', { numeric: true });
const fold = (text: string) => text.toLocaleLowerCase('tr').replaceAll('ı', 'i');

/** Spreadsheet-style column filters and sorting. Filters reset when `scope` (for example the term) changes. */
export function useTableFilters<Row>(rows: Row[], columns: Record<string, Column<Row>>, scope?: unknown) {
    const [filters, setFilters] = useState<Record<string, string[]>>({});
    const [sort, setSort] = useState<Sort>(null);
    useEffect(() => { setFilters({}); setSort(null); }, [scope]);

    const passing = (except?: string) => rows.filter(row => Object.entries(filters)
        .every(([key, allowed]) => key === except || allowed.includes(columns[key].value(row))));
    const visible = passing();
    if (sort) {
        const { value, sort: order = value } = columns[sort.key];
        visible.sort((a, b) => collator.compare(order(a), order(b)) * (sort.down ? -1 : 1));
    }
    return {
        visible,
        filtered: Object.keys(filters).length > 0,
        clear: () => setFilters({}),
        /** Props for the header cell of one column. */
        head: (key: string) => ({
            label: columns[key].label,
            // Like a spreadsheet, list only the values that the other filters still allow.
            values: () => passing(key).map(row => ({ text: columns[key].value(row), order: (columns[key].sort ?? columns[key].value)(row) })),
            allowed: filters[key] as string[] | undefined,
            sorted: sort?.key === key ? (sort.down ? 'descending' as const : 'ascending' as const) : undefined,
            onSort: (down: boolean) => setSort(sort?.key === key && sort.down === down ? null : { key, down }),
            onFilter: (allowed?: string[]) => setFilters(({ [key]: _, ...rest }) => allowed ? { ...rest, [key]: allowed } : rest),
        }),
    };
}

type HeadProps = ReturnType<ReturnType<typeof useTableFilters>['head']>;

export default function FilterHead({ label, values, allowed, sorted, onSort, onFilter }: HeadProps) {
    const button = useRef<HTMLButtonElement>(null);
    const [open, setOpen] = useState(false);
    const close = () => { setOpen(false); button.current?.focus(); };
    return <th aria-sort={sorted}>
        <button ref={button} type="button" className="filter-head" data-filtered={Boolean(allowed)} aria-haspopup="dialog" aria-expanded={open}
            title={`${label}: sırala veya filtrele`} onClick={() => setOpen(!open)}>
            {label}
            {sorted === 'ascending' ? <ArrowDownAZ size={16} aria-hidden="true" /> : sorted === 'descending' ? <ArrowUpAZ size={16} aria-hidden="true" /> : null}
            {allowed ? <Filter size={14} aria-label="Filtre uygulandı" /> : !sorted && <ChevronDown size={16} aria-hidden="true" />}
        </button>
        {open && <Popup anchor={button} close={() => setOpen(false)} className="filter-menu">
            <Menu label={label} values={values()} allowed={allowed} sorted={sorted} onFilter={onFilter}
                onSort={down => { onSort(down); close(); }} close={close} />
        </Popup>}
    </th>;
}

function Menu({ label, values, allowed, sorted, onSort, onFilter, close }: Omit<HeadProps, 'values'> & {
    values: { text: string; order: string }[]; close: () => void;
}) {
    const [query, setQuery] = useState('');
    const search = useRef<HTMLInputElement>(null);
    useEffect(() => search.current?.focus(), []);
    const options = useMemo(() => {
        const found = new Map<string, { order: string; count: number }>();
        for (const { text, order } of values) found.set(text, { order, count: (found.get(text)?.count ?? 0) + 1 });
        return [...found].map(([text, rest]) => ({ text, ...rest })).sort((a, b) => collator.compare(a.order, b.order));
    }, [values]);
    const all = options.map(option => option.text);
    const chosen = allowed ?? all;
    const shown = options.filter(option => fold(option.text).includes(fold(query.trim())));
    const shownTexts = shown.map(option => option.text);
    const every = shownTexts.length > 0 && shownTexts.every(text => chosen.includes(text));
    // No filter is needed when every value is ticked.
    const apply = (next: string[]) => onFilter(all.every(text => next.includes(text)) ? undefined : next);

    return <div role="dialog" aria-label={`${label} sütunu`}>
        <button type="button" aria-pressed={sorted === 'ascending'} onClick={() => onSort(false)}><ArrowDownAZ size={17} aria-hidden="true" /> Artan sırala</button>
        <button type="button" aria-pressed={sorted === 'descending'} onClick={() => onSort(true)}><ArrowUpAZ size={17} aria-hidden="true" /> Azalan sırala</button>
        <label className="filter-search"><Search size={16} aria-hidden="true" />
            <input ref={search} type="search" value={query} placeholder="Değer ara" aria-label="Değer ara" onChange={event => setQuery(event.target.value)}
                // Enter keeps only the matching values, as in a spreadsheet.
                onKeyDown={event => { if (event.key === 'Enter' && shown.length) { event.preventDefault(); apply(shownTexts); close(); } }} />
        </label>
        <div className="filter-values">
            {shown.length > 0 && <label><input type="checkbox" checked={every}
                onChange={() => apply(every ? chosen.filter(text => !shownTexts.includes(text)) : [...new Set([...chosen, ...shownTexts])])} />
                <strong>{query.trim() ? 'Bulunanların tümü' : 'Tümü'}</strong></label>}
            {shown.map(({ text, count }) => <label key={text}>
                <input type="checkbox" checked={chosen.includes(text)}
                    onChange={() => apply(chosen.includes(text) ? chosen.filter(item => item !== text) : [...chosen, text])} />
                <span>{text}</span><small>{count}</small></label>)}
            {!shown.length && <p>Eşleşen değer yok.</p>}
        </div>
        <div className="filter-actions">
            <button type="button" disabled={!allowed} onClick={() => onFilter()}>Filtreyi kaldır</button>
            <button type="button" className="filter-done" onClick={close}>Tamam</button>
        </div>
    </div>;
}

/** "12 / 59 öğrenci" with a way back to the full list. */
export function TableCount({ shown, total, noun, filtered, clear }: {
    shown: number; total: number; noun: string; filtered: boolean; clear: () => void;
}) {
    return <span className="table-count">
        {filtered && <button type="button" onClick={clear}><FilterX size={16} aria-hidden="true" /> Filtreleri temizle</button>}
        <span role="status">{shown === total ? total : `${shown} / ${total}`} {noun}</span>
    </span>;
}
