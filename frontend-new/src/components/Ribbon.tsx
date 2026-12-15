export default function Ribbon() {
    return <svg className="ribbon" viewBox="0 0 800 440" preserveAspectRatio="none" aria-hidden="true" fill="none">
        {Array.from({ length: 64 }, (_, i) => (
            <path key={i} stroke={i === 63 ? '#dd541b' : '#1559a8'} strokeOpacity={0.24 + i / 115}
                strokeWidth={i === 63 ? 3 : 1.2}
                d={`M-10 ${140 + i * 3} C280 ${70 + i * 7} 400 ${630 - i * 7} 820 ${26 + i * 2}`} />
        ))}
    </svg>;
}
