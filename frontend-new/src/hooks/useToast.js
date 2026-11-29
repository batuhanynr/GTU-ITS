import { useCallback, useEffect, useRef, useState } from 'react';

const hidden = { show: false, message: '', type: '' };

export function useToast() {
    const [toast, setToast] = useState(hidden);
    const timer = useRef();
    useEffect(() => () => clearTimeout(timer.current), []);
    const showToast = useCallback((message, type = 'info') => {
        clearTimeout(timer.current);
        setToast({ show: true, message, type });
        timer.current = setTimeout(() => setToast(hidden), 4000);
    }, []);
    return { toast, showToast, dismissToast: () => setToast(hidden) };
}
