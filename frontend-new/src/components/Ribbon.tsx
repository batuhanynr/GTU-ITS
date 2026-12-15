import { memo, useEffect, useRef } from 'react';

const turn = Math.PI * 2;

// Draw the motif once at high resolution, then repeat it along the curve.
function atomTile() {
    const tile = document.createElement('canvas');
    tile.width = tile.height = 40;
    const ctx = tile.getContext('2d')!;
    ctx.scale(0.5, 0.5);
    ctx.translate(40, 40);
    ctx.strokeStyle = ctx.fillStyle = '#fff';
    ctx.lineWidth = 4;
    for (let i = 0; i < 3; i++) {
        ctx.beginPath();
        ctx.ellipse(0, 0, 36, 13, i * Math.PI / 3, 0, turn);
        ctx.stroke();
    }
    ctx.beginPath();
    ctx.arc(0, 0, 5.5, 0, turn);
    ctx.fill();
    return tile;
}

function paint(ctx: CanvasRenderingContext2D, atom: HTMLCanvasElement, w: number, h: number, time: number) {
    ctx.clearRect(0, 0, w, h);
    const phase = time * turn;
    const drift = 0.65 * Math.sin(phase / 21);
    const pinch = 0.52 + 0.14 * Math.sin(phase / 17);
    const amplitude = 0.155 + 0.04 * Math.sin(phase / 13);

    // One shared spine and a moving waist keep the three colours in order.
    const center = (u: number) => h * (0.5 + amplitude * Math.sin(5.7 * u - 1.25 + drift)
        + 0.046 * Math.sin(9 * u + phase / 15));
    const thickness = (u: number) => h * (0.105 + 0.445 * Math.sin((u - pinch) * 3.8) ** 2);
    const y = (x: number, offset: number) => center(x / w) + offset * thickness(x / w);

    function trace(offset: number, reverse = false) {
        for (let i = 0; i <= 100; i++) {
            const x = w * (reverse ? 100 - i : i) / 100;
            ctx.lineTo(x, y(x, offset));
        }
    }

    function band(top: number, bottom: number, color: string) {
        ctx.beginPath();
        trace(top);
        trace(bottom, true);
        ctx.closePath();
        ctx.fillStyle = color;
        ctx.fill();
    }

    band(-0.46, -0.2, '#193d83');
    band(-0.18, 0.18, '#f68b12');
    band(0.2, 0.43, '#c8103e');

    // Fine lines fan out at the edges, like the original line drawing.
    ctx.lineWidth = 0.75;
    for (let i = 0; i < 9; i++) {
        ctx.strokeStyle = `rgba(22, 56, 129, ${0.68 - 0.06 * i})`;
        ctx.beginPath();
        trace(-0.47 - i * 0.014);
        ctx.stroke();
        ctx.strokeStyle = `rgba(200, 13, 55, ${0.7 - 0.06 * i})`;
        ctx.beginPath();
        trace(0.44 + i * 0.016);
        ctx.stroke();
    }

    const spacing = Math.min(29, Math.max(14, h * 0.13));
    const travel = (time * 7) % spacing;
    const rows = h > 245 ? 3 : h > 120 ? 2 : 1;
    for (let row = 0; row < rows; row++) {
        const offset = ((row + 0.5) / rows - 0.5) * 0.36;
        for (let x = travel - spacing + row % 2 * spacing / 2; x < w + spacing; x += spacing) {
            const slope = (y(x + 1, offset) - y(x - 1, offset)) / 2;
            const size = Math.min(spacing * 0.75, thickness(x / w) * 0.32 / rows / Math.hypot(1, slope));
            if (size <= 4) continue;
            ctx.save();
            ctx.globalAlpha = Math.min(1, (size - 4) / 5);
            ctx.translate(x, y(x, offset));
            ctx.rotate(Math.atan(slope) + (row % 2 ? 0.35 : -0.15));
            ctx.drawImage(atom, -size / 2, -size / 2, size, size);
            ctx.restore();
        }
    }

    // The hexagons share edges and follow the same moving waist as the atoms.
    ctx.lineWidth = 0.8;
    ctx.strokeStyle = 'rgba(255,255,255,.55)';
    ctx.fillStyle = 'rgba(255,255,255,.78)';
    const step = spacing / 4;
    ctx.beginPath();
    for (let x = travel - spacing; x < w + spacing; x += spacing) {
        for (const side of [-1, 1]) {
            ctx.moveTo(x, y(x, -0.33));
            ctx.lineTo(x + step, y(x + step, -0.33 + side * 0.087));
            ctx.lineTo(x + step * 3, y(x + step * 3, -0.33 + side * 0.087));
            ctx.lineTo(x + spacing, y(x + spacing, -0.33));
            ctx.moveTo(x + step * 2, y(x + step * 2, -0.33 + side * 0.087));
            ctx.lineTo(x + step * 2, y(x + step * 2, -0.33 + side * 0.13));
        }
    }
    ctx.stroke();
    ctx.beginPath();
    for (let x = travel - spacing; x < w + spacing; x += spacing) {
        const cy = y(x, -0.33);
        ctx.moveTo(x + 1.6, cy);
        ctx.arc(x, cy, 1.6, 0, turn);
    }
    ctx.fill();
    ctx.beginPath();
    trace(0.34);
    ctx.stroke();
}

export default memo(function Ribbon() {
    const canvas = useRef<HTMLCanvasElement>(null);

    useEffect(() => {
        const node = canvas.current;
        if (!node || !window.matchMedia) return;
        const ctx = node.getContext('2d');
        if (!ctx) return;
        const atom = atomTile();
        const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
        let visible = false;
        let frame = 0;
        let elapsed = 0;
        let previous = 0;
        let width = 0;
        let height = 0;

        const draw = (now: number) => {
            if (now - previous >= 1000 / 30 - 1) {
                elapsed += Math.min(now - previous, 80) / 1000;
                previous = now;
                paint(ctx, atom, width, height, elapsed);
            }
            frame = requestAnimationFrame(draw);
        };

        function sync() {
            cancelAnimationFrame(frame);
            if (visible && !document.hidden && !reduced.matches) {
                previous = performance.now();
                frame = requestAnimationFrame(draw);
            }
        }

        const resize = new ResizeObserver(([entry]) => {
            ({ width, height } = entry.contentRect);
            const scale = Math.min(window.devicePixelRatio, 2);
            node.width = Math.round(width * scale);
            node.height = Math.round(height * scale);
            ctx.setTransform(scale, 0, 0, scale, 0, 0);
            paint(ctx, atom, width, height, elapsed);
        });
        resize.observe(node);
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
            resize.disconnect();
            reduced.removeEventListener('change', sync);
            document.removeEventListener('visibilitychange', sync);
        };
    }, []);

    return <canvas ref={canvas} className="ribbon" aria-hidden="true" />;
});
