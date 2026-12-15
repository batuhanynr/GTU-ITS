import { memo } from 'react';

export default memo(function Ribbon() {
    return <svg className="ribbon" viewBox="0 0 800 440" preserveAspectRatio="none" aria-hidden="true" fill="none">
        {Array.from({ length: 64 }, (_, i) => (
            <path key={i} stroke={i < 35 ? '#1e3b92' : i < 51 ? '#cb103f' : '#fa7012'}
                strokeOpacity={0.35 + i / 125} strokeWidth={i === 63 || i === 0 ? 2.4 : 1.4}
                d={`M-10 ${140 + i * 3} C280 ${70 + i * 7} 400 ${630 - i * 7} 820 ${26 + i * 2}`} />
        ))}
    </svg>;
});
