import { useEffect, useLayoutEffect, useRef, type ReactNode, type RefObject } from 'react';
import { createPortal } from 'react-dom';
import './controls.css';

/** A floating panel in the browser's top layer, so tables and dialogs cannot clip it. */
export default function Popup({ anchor, close, className = '', children }: {
    anchor: RefObject<HTMLElement | null>;
    close: () => void;
    className?: string;
    children: ReactNode;
}) {
    const panel = useRef<HTMLDivElement>(null);
    const latest = useRef(close);
    latest.current = close;

    useLayoutEffect(() => {
        const node = panel.current, target = anchor.current;
        if (!node || !target) return;
        node.showPopover?.(); // jsdom has no popover support
        const place = () => {
            const box = target.getBoundingClientRect(), gap = 6, edge = 8;
            const below = innerHeight - box.bottom - gap - edge, above = box.top - gap - edge;
            node.style.minWidth = `${box.width}px`;
            node.style.maxHeight = '';
            // Open upwards only when the panel does not fit below and there is more room above.
            const up = node.offsetHeight > below && above > below;
            node.style.maxHeight = `${up ? above : below}px`;
            node.style.top = `${up ? box.top - gap - node.offsetHeight : box.bottom + gap}px`;
            node.style.left = `${Math.max(edge, Math.min(box.left, innerWidth - node.offsetWidth - edge))}px`;
        };
        place();
        const resize = typeof ResizeObserver === 'undefined' ? undefined : new ResizeObserver(place);
        resize?.observe(node);
        const scrolled = (event: Event) => { if (!node.contains(event.target as Node)) place(); };
        window.addEventListener('resize', place);
        document.addEventListener('scroll', scrolled, true);
        return () => {
            resize?.disconnect();
            window.removeEventListener('resize', place);
            document.removeEventListener('scroll', scrolled, true);
        };
    }, [anchor]);

    useEffect(() => {
        const outside = (event: Event) => {
            const target = event.target as Node;
            if (!panel.current?.contains(target) && !anchor.current?.contains(target)) latest.current();
        };
        document.addEventListener('pointerdown', outside, true);
        document.addEventListener('focusin', outside);
        return () => {
            document.removeEventListener('pointerdown', outside, true);
            document.removeEventListener('focusin', outside);
        };
    }, [anchor]);

    return createPortal(
        <div ref={panel} popover="manual" className={'popup ' + className}
            onKeyDown={event => {
                if (event.key !== 'Escape') return;
                event.stopPropagation();
                close();
                anchor.current?.focus();
            }}>{children}</div>,
        document.body,
    );
}
