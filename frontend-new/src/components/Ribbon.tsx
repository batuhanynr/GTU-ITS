import { memo, useEffect, useRef } from 'react';

const turn = Math.PI * 2;

// Unit coordinates stay fixed while the cloth bends underneath the print.
const orbits = [-0.25, Math.PI / 3 - 0.25, 2 * Math.PI / 3 - 0.25].map(angle =>
    Array.from({ length: 44 }, (_, i) => {
        const x = Math.cos(turn * i / 44);
        const y = Math.sin(turn * i / 44) * 0.36;
        return [x * Math.cos(angle) - y * Math.sin(angle), x * Math.sin(angle) + y * Math.cos(angle)];
    }));
const joint = Array.from({ length: 6 }, (_, i) =>
    [0.23 * Math.cos(turn * i / 6), 0.23 * Math.sin(turn * i / 6)]);

// Sample the weave once per frame. A negative span turns the fabric over,
// so the printed motifs and both selvedges cross at the same moving fold.
function paint(ctx: CanvasRenderingContext2D, w: number, h: number, time: number) {
    if (!w || !h) return;
    ctx.clearRect(0, 0, w, h);
    const phase = time * turn;
    const drift = 0.65 * Math.sin(phase / 21);
    const pinch = 0.48 + 0.10 * Math.sin(phase / 17);
    const amplitude = 0.15 + 0.04 * Math.sin(phase / 13);
    const steps = 160;
    const spine = new Float32Array(steps + 1);
    const span = new Float32Array(steps + 1);
    const depth = new Float32Array(steps + 1);
    const shade = ctx.createLinearGradient(0, 0, w, 0);
    const light = ctx.createLinearGradient(0, 0, w, 0);
    for (let i = 0; i <= steps; i++) {
        const u = i / steps;
        spine[i] = h * (0.50 + amplitude * Math.sin(5.7 * u - 1.25 + drift)
            + 0.045 * Math.sin(9 * u + phase / 15));
        const angle = (pinch - u) * 5.6 + 0.19 * Math.sin(phase / 11 + u * 8);
        const sine = Math.sin(angle);
        const width = h * (0.50 + 0.055 * Math.cos(phase / 15 + u * 4));
        span[i] = width * sine;
        // The folded edge has a finite radius even when it faces the viewer.
        const edge = Math.cos(angle);
        depth[i] = width * Math.hypot(sine, 0.62 * edge ** 4);
        if (i % 4 === 0) {
            shade.addColorStop(u, `rgba(23,12,48,${0.56 * edge ** 8})`);
            light.addColorStop(u, `rgba(255,255,255,${0.26 * Math.exp(-(((sine - 0.22) / 0.25) ** 2))})`);
        }
    }

    // Project each strip around its own centre so the near face occludes the far one.
    let axis = 0;
    function project(i: number, offset: number) {
        return spine[i] + axis * span[i] + (offset - axis) * depth[i];
    }

    function y(x: number, offset: number) {
        const pos = Math.max(0, Math.min(steps, x / w * steps));
        const i = Math.min(steps - 1, Math.floor(pos));
        return project(i, offset) * (1 - pos + i) + project(i + 1, offset) * (pos - i);
    }

    function trace(offset: number, reverse = false) {
        for (let i = 0; i <= steps; i++) {
            const k = reverse ? steps - i : i;
            ctx.lineTo(w * k / steps, project(k, offset));
        }
    }

    function band(top: number, bottom: number, color: string | CanvasGradient) {
        ctx.beginPath();
        trace(top);
        trace(bottom, true);
        ctx.closePath();
        ctx.fillStyle = color;
        ctx.fill();
    }

    const spacing = Math.max(26, Math.min(65, h * 0.245));
    const travel = (time * 7) % spacing;

    axis = 0.325;
    band(0.21, 0.44, '#c8103e');
    band(0.347, 0.357, '#fff6f7');
    band(0.21, 0.44, shade);
    for (let i = 0; i < 7; i++) {
        ctx.strokeStyle = `rgba(200,13,55,${0.7 - 0.08 * i})`;
        ctx.lineWidth = 0.75;
        ctx.beginPath();
        trace(0.45 + i * 0.016);
        ctx.stroke();
    }

    axis = 0;
    // A staggered repeat extends past both cut edges of the gold strip.
    band(-0.19, 0.19, '#fa9012');
    ctx.save();
    ctx.clip();
    ctx.strokeStyle = 'rgba(255,255,255,.94)';
    ctx.fillStyle = '#fff';
    ctx.lineWidth = Math.max(1, spacing * 0.029);
    const radius = spacing * 0.43;
    const rise = radius / (0.53 * h);
    const pitch = 1.72 * rise;
    const shift = 0.055 * Math.sin(phase / 18);
    ctx.beginPath();
    for (let row = -1; row <= 1; row++) {
        const offset = row * pitch + shift;
        for (let x = travel - 2 * spacing + Math.abs(row) * spacing / 2; x < w + radius; x += spacing) {
            for (const orbit of orbits) {
                const first = x + radius * orbit[0][0];
                ctx.moveTo(first, y(first, offset + orbit[0][1] * rise));
                for (const [dx, dy] of orbit) {
                    const px = x + dx * radius;
                    ctx.lineTo(px, y(px, offset + dy * rise));
                }
                ctx.closePath();
            }
        }
    }
    ctx.stroke();
    ctx.beginPath();
    for (let x = travel - spacing; x < w + radius; x += spacing) {
        const cy = y(x, shift);
        ctx.moveTo(x + radius * 0.13, cy);
        ctx.arc(x, cy, radius * 0.13, 0, turn);
    }
    ctx.fill();
    ctx.restore();

    band(-0.19, 0.19, shade);

    axis = -0.345;
    // The upper wing of the GTÜ mark has solid blue cells with white joints.
    band(-0.48, -0.21, '#103778');
    ctx.save();
    ctx.clip();
    const step = spacing / 3;
    const cell = step / (h * 0.53);
    ctx.fillStyle = 'rgba(255,255,255,.95)';
    ctx.strokeStyle = 'rgba(255,255,255,.65)';
    ctx.lineWidth = Math.max(0.8, step * 0.066);
    ctx.beginPath();
    for (let row = -2; row <= 1; row++) {
        const offset = -0.345 + (row + 0.35) * cell * 0.86;
        for (let x = travel - 2 * spacing + (row % 2) * step / 2; x < w + step; x += step) {
            ctx.moveTo(x, y(x, offset));
            ctx.lineTo(x + step / 2, y(x + step / 2, offset + cell * 0.86));
        }
    }
    ctx.stroke();
    ctx.beginPath();
    for (let row = -2; row <= 2; row++) {
        const offset = -0.345 + (row + 0.35) * cell * 0.86;
        for (let x = travel - 2 * spacing + (row % 2) * step / 2; x < w + step; x += step) {
            ctx.moveTo(x + step * joint[0][0], y(x + step * joint[0][0], offset));
            for (const [dx, dy] of joint) {
                const px = x + step * dx;
                ctx.lineTo(px, y(px, offset + cell * dy));
            }
            ctx.closePath();
        }
    }
    ctx.fill();
    ctx.restore();

    band(-0.48, -0.21, light);
    ctx.lineWidth = 0.75;
    for (let i = 0; i < 7; i++) {
        ctx.strokeStyle = `rgba(22,56,129,${0.68 - 0.08 * i})`;
        ctx.beginPath();
        trace(-0.49 - i * 0.014);
        ctx.stroke();
    }
}

export default memo(function Ribbon() {
    const canvas = useRef<HTMLCanvasElement>(null);

    useEffect(() => {
        const node = canvas.current;
        if (!node || !window.matchMedia) return;
        const ctx = node.getContext('2d');
        if (!ctx) return;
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
                paint(ctx, width, height, elapsed);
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
            paint(ctx, width, height, elapsed);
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
