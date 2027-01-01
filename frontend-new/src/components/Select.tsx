import { Check, ChevronDown } from 'lucide-react';
import { Children, isValidElement, useEffect, useId, useImperativeHandle, useLayoutEffect, useRef, useState, type ComponentProps, type KeyboardEvent } from 'react';
import Popup from './Popup';
import { setNativeValue } from './setNativeValue';

type Option = { value: string; label: string; disabled?: boolean };

/** Drop-in replacement for <select>. A hidden native select keeps forms and validation working. */
export default function Select({ id, className = '', children, ref, disabled, 'aria-label': label, ...props }: ComponentProps<'select'>) {
    const native = useRef<HTMLSelectElement>(null);
    const button = useRef<HTMLButtonElement>(null);
    const typed = useRef({ text: '', at: 0 });
    const list = useId();
    const [open, setOpen] = useState(false);
    const [active, setActive] = useState(0);
    const [own, setOwn] = useState('');
    useImperativeHandle(ref, () => native.current!);
    // Uncontrolled fields can be changed from outside, so read the real value after every render.
    useLayoutEffect(() => setOwn(native.current!.value));

    const options: Option[] = Children.toArray(children).filter(isValidElement<ComponentProps<'option'>>).map(({ props: option }) => {
        const text = Children.toArray(option.children).join('');
        return { value: String(option.value ?? text), label: text, disabled: option.disabled };
    });
    const value = props.value === undefined ? own : String(props.value);
    const current = options.findIndex(option => option.value === value);

    useEffect(() => {
        if (open) document.getElementById(`${list}-${active}`)?.scrollIntoView?.({ block: 'nearest' });
    }, [open, active, list]);

    const show = () => { setActive(Math.max(0, current)); setOpen(true); };
    const choose = (option?: Option) => {
        if (!option || option.disabled) return;
        setOpen(false);
        button.current?.focus();
        if (option.value !== value) setNativeValue(native.current!, option.value);
        setOwn(native.current!.value);
    };
    const move = (from: number, step: 1 | -1) => {
        let next = from;
        while (options[next]?.disabled) next += step;
        if (options[next]) setActive(next);
    };
    const keyDown = (event: KeyboardEvent) => {
        const { key } = event;
        if (key === 'Tab') return setOpen(false);
        if (key === 'Escape' && open) { event.stopPropagation(); return setOpen(false); }
        if (key === 'ArrowDown' || key === 'ArrowUp') {
            event.preventDefault();
            if (!open) return show();
            return move(active + (key === 'ArrowDown' ? 1 : -1), key === 'ArrowDown' ? 1 : -1);
        }
        if (open && (key === 'Home' || key === 'End')) {
            event.preventDefault();
            return key === 'Home' ? move(0, 1) : move(options.length - 1, -1);
        }
        if (open && (key === 'Enter' || (key === ' ' && Date.now() - typed.current.at > 600))) {
            event.preventDefault();
            return choose(options[active]);
        }
        if (key.length === 1 && key !== ' ' && !event.ctrlKey && !event.metaKey && !event.altKey) {
            // Typing jumps to the first option that starts with the typed letters.
            const text = (Date.now() - typed.current.at > 600 ? '' : typed.current.text) + key.toLocaleLowerCase('tr');
            typed.current = { text, at: Date.now() };
            if (!open) show();
            const match = options.findIndex(option => !option.disabled && option.label.toLocaleLowerCase('tr').startsWith(text));
            if (match >= 0) setActive(match);
        }
    };

    return <span className={'select ' + className}>
        <button ref={button} id={id} type="button" role="combobox" className="control" disabled={disabled}
            aria-label={label} aria-haspopup="listbox" aria-expanded={open} aria-controls={open ? list : undefined}
            aria-activedescendant={open ? `${list}-${active}` : undefined}
            value={value} onClick={() => open ? setOpen(false) : show()} onKeyDown={keyDown}>
            <span>{options[current]?.label ?? ''}</span>
            <ChevronDown size={17} aria-hidden="true" />
        </button>
        <select {...props} ref={native} disabled={disabled} className="native-field" tabIndex={-1} aria-hidden="true"
            onFocus={() => button.current?.focus()}>{children}</select>
        {open && <Popup anchor={button} close={() => setOpen(false)}>
            <ul role="listbox" id={list} className="popup-list">
                {options.map((option, index) => <li key={option.value} id={`${list}-${index}`} role="option"
                    aria-selected={index === current} aria-disabled={option.disabled} data-active={index === active}
                    onPointerMove={() => { if (!option.disabled) setActive(index); }}
                    onPointerDown={event => event.preventDefault()} onClick={() => choose(option)}>
                    <span>{option.label}</span>{index === current && <Check size={16} aria-hidden="true" />}
                </li>)}
            </ul>
        </Popup>}
    </span>;
}
