import { useCallback, useEffect, useRef, useState } from 'react';

const hidden = { show: false, message: '', type: '' };

export function useToast() {
    const [toast, setToast] = useState(hidden);
    const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
    useEffect(() => () => clearTimeout(timer.current), []);
    const showToast = useCallback((message: string, type = 'info') => {
        clearTimeout(timer.current);
        setToast({ show: true, message, type });
        timer.current = setTimeout(() => setToast(hidden), 4000);
    }, []);
    return { toast, showToast, dismissToast: () => setToast(hidden) };
}
