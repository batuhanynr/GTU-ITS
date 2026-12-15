import { useState } from 'react';
import { Pause, Play } from 'lucide-react';
import './Ribbon.css';

const colors = ['#ff7110', '#ce083a', '#203a96'];

// Each half of the path has the same endpoints and tangents, so the loop is seamless.
function wave(band: number, line: number) {
    const offset = (line - 7) / 7;
    const y = 158 + band * 60 + offset * 20;
    const height = 94 + offset * 28;
    const cycle = `c 133 ${-height} 267 ${-height} 400 0 s 267 ${height} 400 0`;
    return `M 0 ${y} ${cycle} ${cycle}`;
}

export default function Ribbon() {
    const [paused, setPaused] = useState(() => localStorage.getItem('its-ribbon-paused') === 'true');
    const label = paused ? 'Animasyonu oynat' : 'Animasyonu durdur';
    return <>
        <svg className="ribbon" data-paused={paused} viewBox="0 0 800 440" preserveAspectRatio="none"
            aria-hidden="true" fill="none">
            {colors.map((color, band) =>
                <g key={color} stroke={color} className="ribbon-band">
                    {Array.from({ length: 15 }, (_, line) => (
                        <path key={line} strokeOpacity={0.38 + line * 0.04}
                            strokeWidth={line === 14 ? 3 : 1.5} d={wave(band, line)} />
                    ))}
                </g>)}
        </svg>
        <button type="button" className="ribbon-control" title={label} aria-label={label} onClick={() => {
            localStorage.setItem('its-ribbon-paused', String(!paused));
            setPaused(!paused);
        }}>
            {paused ? <Play size={17} /> : <Pause size={17} />}
        </button>
    </>;
}
