// Pure stroke helpers (no DOM), shared by live drawing and the committed layer.

/** Minimum fingertip travel (px) before a new point is added to a pen stroke. */
export const MIN_POINT_STEP = 1.5;

/**
 * When you stop drawing, your finger moves while the hand changes shape and the
 * pose takes a moment to register. Dropping the last few ms of points removes
 * that little hook at the end of every stroke.
 */
export const TRAIL_TRIM_MS = 70;

export function trimTrail(points, endTime, trimMs = TRAIL_TRIM_MS) {
    const cutoff = endTime - trimMs;
    let keep = points.length;
    while (keep > 1 && points[keep - 1].t > cutoff) keep--;
    return points.slice(0, keep);
}

/** Is this stroke big enough to keep? Filters out accidental taps for shapes. */
export function isMeaningful(stroke) {
    if (stroke.tool === 'pen') return stroke.points.length > 0;
    const [a, b] = stroke.points;
    return Boolean(a && b) && Math.hypot(b.x - a.x, b.y - a.y) > 6;
}

/** Eraser radius for a given brush size, so the size buttons also size the eraser. */
export function eraserRadius(brushSize) {
    return brushSize * 2 + 8;
}

function distanceToSegment(px, py, a, b) {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const lengthSq = dx * dx + dy * dy;
    const t = lengthSq === 0 ? 0 : Math.max(0, Math.min(1, ((px - a.x) * dx + (py - a.y) * dy) / lengthSq));
    return Math.hypot(px - (a.x + t * dx), py - (a.y + t * dy));
}

/** Does an eraser circle at (x, y) touch this stroke's line? */
export function strokeHit(stroke, x, y, radius) {
    const reach = radius + stroke.size / 2;
    const pts = stroke.points;

    if (stroke.tool === 'circle') {
        const [c, edge] = pts;
        const r = Math.hypot(edge.x - c.x, edge.y - c.y);
        return Math.abs(Math.hypot(x - c.x, y - c.y) - r) <= reach;
    }

    if (stroke.tool === 'rect') {
        const [a, b] = pts;
        const corners = [
            { x: a.x, y: a.y }, { x: b.x, y: a.y }, { x: b.x, y: b.y }, { x: a.x, y: b.y },
        ];
        return corners.some((p, i) => distanceToSegment(x, y, p, corners[(i + 1) % 4]) <= reach);
    }

    if (pts.length === 1) return Math.hypot(x - pts[0].x, y - pts[0].y) <= reach;
    for (let i = 0; i < pts.length - 1; i++) {
        if (distanceToSegment(x, y, pts[i], pts[i + 1]) <= reach) return true;
    }
    return false;
}

export function tracePath(ctx, stroke) {
    const pts = stroke.points;
    ctx.beginPath();

    if (stroke.tool === 'circle') {
        const [a, b] = pts;
        ctx.arc(a.x, a.y, Math.hypot(b.x - a.x, b.y - a.y), 0, Math.PI * 2);
        return;
    }
    if (stroke.tool === 'rect') {
        const [a, b] = pts;
        ctx.rect(Math.min(a.x, b.x), Math.min(a.y, b.y), Math.abs(b.x - a.x), Math.abs(b.y - a.y));
        return;
    }

    // Pen: curve through the midpoints between samples for a smooth line.
    ctx.moveTo(pts[0].x, pts[0].y);
    if (pts.length === 1) {
        ctx.lineTo(pts[0].x + 0.01, pts[0].y);
        return;
    }
    for (let i = 1; i < pts.length - 1; i++) {
        const mx = (pts[i].x + pts[i + 1].x) / 2;
        const my = (pts[i].y + pts[i + 1].y) / 2;
        ctx.quadraticCurveTo(pts[i].x, pts[i].y, mx, my);
    }
    const end = pts[pts.length - 1];
    ctx.lineTo(end.x, end.y);
}

/** Neon look: a blurred colored stroke with a thin bright core. */
export function drawStroke(ctx, stroke, dpr = 1) {
    if (stroke.tool !== 'pen' && stroke.points.length < 2) return;
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    tracePath(ctx, stroke);
    ctx.shadowColor = stroke.color;
    // shadowBlur ignores the canvas transform, so scale it for high-DPI screens.
    ctx.shadowBlur = stroke.size * 2.2 * dpr;
    ctx.strokeStyle = stroke.color;
    ctx.lineWidth = stroke.size;
    ctx.stroke();

    ctx.shadowBlur = 0;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.7)';
    ctx.lineWidth = Math.max(1, stroke.size * 0.35);
    ctx.stroke();
    ctx.restore();
}
