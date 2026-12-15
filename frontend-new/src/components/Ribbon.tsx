import { memo, useEffect, useRef } from 'react';

const strands = Array.from({ length: 64 }, (_, i) => i / 63);

// Slightly different periods let the crest and twist evolve without a visible reset.
function curve(t: number, seconds: number) {
    const phase = seconds * 2 * Math.PI;
    const twist = Math.sin(phase / 13 + t * 2.1);
    const swell = Math.sin(phase / 19 - t * 1.6);
    const x1 = 270 + 95 * Math.sin(phase / 23) + 34 * twist;
    const x2 = 435 + 105 * Math.sin(phase / 17 + 0.6) - 38 * swell;
    const y0 = 134 + 168 * t + 48 * Math.sin(phase / 16 + t);
    const y1 = 64 + 430 * t + 124 * twist;
    const y2 = 575 - 430 * t + 122 * swell;
    const y3 = 80 + 144 * t - 64 * Math.cos(phase / 21 + t * 1.4);
    return `M-10 ${y0} C${x1} ${y1} ${x2} ${y2} 820 ${y3}`;
}

export default memo(function Ribbon() {
    const svg = useRef<SVGSVGElement>(null);

    useEffect(() => {
        const node = svg.current;
        if (!node || !window.matchMedia) return;
        const paths = node.querySelectorAll('path');
        const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
        let visible = true;
        let frame = 0;
        let elapsed = 0;
        let previous = 0;

        function draw(now: number) {
            if (now - previous >= 1000 / 30 - 1) {
                elapsed += Math.min(now - previous, 80) / 1000;
                previous = now;
                paths.forEach((path, i) => path.setAttribute('d', curve(strands[i], elapsed)));
            }
            frame = requestAnimationFrame(draw);
        }

        function sync() {
            cancelAnimationFrame(frame);
            if (visible && !document.hidden && !reduced.matches) {
                previous = performance.now();
                frame = requestAnimationFrame(draw);
            }
        }

        const observer = new IntersectionObserver(([entry]) => {
            visible = entry.isIntersecting;
            sync();
        });
        observer.observe(node);
        reduced.addEventListener('change', sync);
        document.addEventListener('visibilitychange', sync);
        return () => {
            cancelAnimationFrame(frame);
            observer.disconnect();
            reduced.removeEventListener('change', sync);
            document.removeEventListener('visibilitychange', sync);
        };
    }, []);

    return <svg ref={svg} className="ribbon" viewBox="0 0 800 440" preserveAspectRatio="none" aria-hidden="true" fill="none">
        {strands.map((t, i) => (
            <path key={i} stroke={i < 35 ? '#1e3b92' : i < 51 ? '#cb103f' : '#fa7012'}
                strokeOpacity={0.35 + i / 125} strokeWidth={i === 63 || i === 0 ? 2.4 : 1.4}
                d={curve(t, 0)} />
        ))}
    </svg>;
});
