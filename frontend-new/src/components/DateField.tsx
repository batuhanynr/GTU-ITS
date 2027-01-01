import { CalendarDays, ChevronLeft, ChevronRight } from 'lucide-react';
import { useEffect, useId, useImperativeHandle, useLayoutEffect, useRef, useState, type ComponentProps, type KeyboardEvent } from 'react';
import Popup from './Popup';
import { setNativeValue } from './setNativeValue';

const toText = (iso: string) => iso.split('-').reverse().join('.');
const shift = (iso: string, days: number) => {
    const day = new Date(iso + 'T00:00:00Z');
    day.setUTCDate(day.getUTCDate() + days);
    return day.toISOString().slice(0, 10);
};
const shiftMonth = (iso: string, months: number) => {
    const [year, month, day] = iso.split('-').map(Number);
    const last = new Date(Date.UTC(year, month + months, 0)).getUTCDate();
    return new Date(Date.UTC(year, month - 1 + months, Math.min(day, last))).toISOString().slice(0, 10);
};
const todayIso = () => new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Istanbul' });
const monthName = new Intl.DateTimeFormat('tr-TR', { month: 'long', year: 'numeric', timeZone: 'UTC' });
const dayName = new Intl.DateTimeFormat('tr-TR', { day: 'numeric', month: 'long', year: 'numeric', weekday: 'long', timeZone: 'UTC' });

/** Reads 5.7.2026, 05/07/2026 or 2026-07-05. Returns '' for anything that is not a real date. */
export function parseDate(text: string) {
    const turkish = text.trim().match(/^(\d{1,2})[./-](\d{1,2})[./-](\d{4})$/);
    const iso = turkish ? `${turkish[3]}-${turkish[2].padStart(2, '0')}-${turkish[1].padStart(2, '0')}` : text.trim();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return '';
    const date = new Date(iso + 'T00:00:00Z');
    return !isNaN(+date) && date.toISOString().startsWith(iso) ? iso : '';
}

/** Drop-in replacement for <input type="date">: always dd.mm.yyyy, typed or picked. */
export default function DateField({ id, className = '', ref, disabled, 'aria-label': label, ...props }: Omit<ComponentProps<'input'>, 'type'>) {
    const native = useRef<HTMLInputElement>(null);
    const field = useRef<HTMLInputElement>(null);
    const [open, setOpen] = useState(false);
    const [draft, setDraft] = useState<string | null>(null);
    const [own, setOwn] = useState('');
    const [left, setLeft] = useState(false);
    const message = useId();
    useImperativeHandle(ref, () => native.current!);
    // Uncontrolled fields can be changed from outside, so read the real value after every render.
    useLayoutEffect(() => setOwn(native.current!.value));
    const value = props.value === undefined ? own : String(props.value);

    const set = (iso: string) => {
        if (iso !== native.current!.value) setNativeValue(native.current!, iso);
        setOwn(native.current!.value);
    };
    const type = (text: string) => {
        const iso = parseDate(text);
        setDraft(text);
        setLeft(false);
        field.current!.setCustomValidity(text && !iso ? 'Tarihi gg.aa.yyyy biçiminde yazın.' : '');
        set(iso);
    };
    const pick = (iso: string) => {
        setDraft(null);
        field.current!.setCustomValidity('');
        set(iso);
        setOpen(false);
        field.current!.focus();
    };
    // Wait until the person leaves the field, so a half-typed date is not called wrong.
    const wrong = left && Boolean(draft) && !value;

    return <span className={'date-field ' + className}>
        <input ref={field} id={id} type="text" inputMode="numeric" autoComplete="off" placeholder="gg.aa.yyyy"
            aria-label={label} aria-invalid={wrong || undefined} disabled={disabled} value={draft ?? toText(value)}
            // The first click selects the old date, so typing replaces it.
            onMouseDown={event => {
                if (document.activeElement === field.current) return;
                event.preventDefault();
                field.current!.focus();
                field.current!.select();
            }}
            onChange={event => type(event.target.value)} aria-describedby={wrong ? message : undefined}
            onBlur={() => { setLeft(true); if (!draft || value) setDraft(null); }}
            onKeyDown={event => { if (event.key === 'ArrowDown') { event.preventDefault(); setOpen(true); } }} />
        <button type="button" className="control" aria-label="Takvimi aç" aria-expanded={open} disabled={disabled}
            onClick={() => setOpen(!open)}><CalendarDays size={18} aria-hidden="true" /></button>
        <input {...props} ref={native} type="date" disabled={disabled} className="native-field" tabIndex={-1} aria-hidden="true"
            onFocus={() => field.current?.focus()} />
        {wrong && <span id={message} role="alert" className="date-error">Geçerli bir tarih yazın (gg.aa.yyyy).</span>}
        {open && <Popup anchor={field} close={() => setOpen(false)} className="calendar">
            <Calendar value={value} min={String(props.min ?? '')} max={String(props.max ?? '')} pick={pick} />
        </Popup>}
    </span>;
}

function Calendar({ value, min, max, pick }: { value: string; min: string; max: string; pick: (iso: string) => void }) {
    const today = todayIso();
    const allowed = (iso: string) => (!min || iso >= min) && (!max || iso <= max);
    const [day, setDay] = useState(() => value || (min && today < min ? min : max && today > max ? max : today));
    const grid = useRef<HTMLDivElement>(null);
    const keyboard = useRef(true);
    useEffect(() => {
        if (keyboard.current) grid.current?.querySelector<HTMLElement>('[tabindex="0"]')?.focus();
    }, [day]);

    const first = day.slice(0, 8) + '01';
    // Weeks start on Monday.
    const start = shift(first, -((new Date(first).getUTCDay() + 6) % 7));
    const days = Array.from({ length: 42 }, (_, index) => shift(start, index));
    const turn = (months: number) => { keyboard.current = false; setDay(shiftMonth(day, months)); };
    const keyDown = (event: KeyboardEvent) => {
        const steps: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 };
        const next = steps[event.key] ? shift(day, steps[event.key])
            : event.key === 'PageUp' ? shiftMonth(day, -1) : event.key === 'PageDown' ? shiftMonth(day, 1) : '';
        if (!next) return;
        event.preventDefault();
        keyboard.current = true;
        setDay(next);
    };

    return <>
        <div className="calendar-head">
            <button type="button" aria-label="Önceki ay" onClick={() => turn(-1)}><ChevronLeft size={18} aria-hidden="true" /></button>
            <strong aria-live="polite">{monthName.format(new Date(day))}</strong>
            <button type="button" aria-label="Sonraki ay" onClick={() => turn(1)}><ChevronRight size={18} aria-hidden="true" /></button>
        </div>
        <div className="calendar-grid" aria-hidden="true">{['Pt', 'Sa', 'Ça', 'Pe', 'Cu', 'Ct', 'Pz'].map(name => <span key={name}>{name}</span>)}</div>
        <div className="calendar-grid" ref={grid} onKeyDown={keyDown}>
            {days.map(iso => <button key={iso} type="button" tabIndex={iso === day ? 0 : -1} disabled={!allowed(iso)}
                aria-label={dayName.format(new Date(iso))} aria-pressed={iso === value} aria-current={iso === today ? 'date' : undefined}
                data-outside={iso.slice(0, 7) !== day.slice(0, 7)} onClick={() => pick(iso)}>{Number(iso.slice(8))}</button>)}
        </div>
        {allowed(today) && <button type="button" className="calendar-today" onClick={() => pick(today)}>Bugün</button>}
    </>;
}
