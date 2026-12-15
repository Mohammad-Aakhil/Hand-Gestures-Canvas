// Dot-matrix backdrop shown while the camera is off. The base grid is drawn
// once per size into an offscreen canvas; each frame only the few dots near
// the pointer are redrawn brighter, so it costs almost nothing.

const GAP = 26;
const DOT_RADIUS = 1;
const BASE_ALPHA = 0.16;
const HALO_RADIUS = 150;
const HALO_ALPHA = 0.7;

let cache = { canvas: null, width: 0, height: 0, dpr: 0 };

function gridOrigin(size) {
    return (size % GAP) / 2;
}

function buildGrid(width, height, dpr) {
    const canvas = cache.canvas ?? document.createElement('canvas');
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = `rgba(255, 255, 255, ${BASE_ALPHA})`;
    ctx.beginPath();
    for (let x = gridOrigin(width); x <= width; x += GAP) {
        for (let y = gridOrigin(height); y <= height; y += GAP) {
            ctx.moveTo(x + DOT_RADIUS, y);
            ctx.arc(x, y, DOT_RADIUS, 0, Math.PI * 2);
        }
    }
    ctx.fill();
    cache = { canvas, width, height, dpr };
}

/** @param {{x:number,y:number}|null} focus where to light the grid up (pointer or fingertip) */
export function drawDotGrid(ctx, width, height, dpr, focus) {
    if (cache.width !== width || cache.height !== height || cache.dpr !== dpr) buildGrid(width, height, dpr);
    ctx.drawImage(cache.canvas, 0, 0, width, height);
    if (!focus) return;

    const ox = gridOrigin(width);
    const oy = gridOrigin(height);
    const x0 = ox + Math.ceil((focus.x - HALO_RADIUS - ox) / GAP) * GAP;
    const y0 = oy + Math.ceil((focus.y - HALO_RADIUS - oy) / GAP) * GAP;

    ctx.save();
    ctx.fillStyle = '#ffffff';
    for (let x = x0; x <= focus.x + HALO_RADIUS; x += GAP) {
        for (let y = y0; y <= focus.y + HALO_RADIUS; y += GAP) {
            const k = 1 - Math.hypot(x - focus.x, y - focus.y) / HALO_RADIUS;
            if (k <= 0) continue;
            ctx.globalAlpha = k * k * HALO_ALPHA;
            ctx.beginPath();
            ctx.arc(x, y, DOT_RADIUS + k * 0.9, 0, Math.PI * 2);
            ctx.fill();
        }
    }
    ctx.restore();
}
