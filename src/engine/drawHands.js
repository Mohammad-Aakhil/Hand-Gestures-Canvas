import { HAND_CONNECTIONS } from '../tracking/landmarks.js';

export function drawSkeleton(ctx, hand, { color = '#ffffff', alpha = 0.35, joints = true } = {}) {
    const p = hand.points;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineWidth = 1.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    for (const [a, b] of HAND_CONNECTIONS) {
        ctx.moveTo(p[a].x, p[a].y);
        ctx.lineTo(p[b].x, p[b].y);
    }
    ctx.stroke();
    if (joints) {
        for (const pt of p) {
            ctx.beginPath();
            ctx.arc(pt.x, pt.y, 2.5, 0, Math.PI * 2);
            ctx.fill();
        }
    }
    ctx.restore();
}

/**
 * The fingertip cursor. The ring shrinks as thumb and index close, so you can
 * see a pinch "click" coming, and it fills in when the pinch lands.
 * @param {'always'|'ui'|'none'} mode when to show it
 */
export function drawPointer(ctx, pointer, { mode = 'always', color = '#ffffff' } = {}) {
    if (pointer.flash) {
        const { x, y, progress } = pointer.flash;
        ctx.save();
        ctx.globalAlpha = 1 - progress;
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(x, y, 14 + progress * 26, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
    }

    if (!pointer.visible || mode === 'none') return;
    if (mode === 'ui' && !pointer.overUI) return;

    const closeness = Math.min(1, Math.max(0, (pointer.pinchRatio - 0.32) / 0.6));
    const radius = 6 + closeness * 12;
    const pinching = pointer.pose === 'pinch';
    const drawing = pointer.pose === 'point' && !pointer.overUI;

    ctx.save();
    ctx.lineWidth = 2;
    ctx.strokeStyle = pointer.hovering ? '#ffffff' : 'rgba(255, 255, 255, 0.8)';
    ctx.fillStyle = drawing ? color : '#ffffff';
    ctx.shadowColor = drawing ? color : 'rgba(255, 255, 255, 0.8)';
    ctx.shadowBlur = 12;

    ctx.beginPath();
    if (drawing) {
        ctx.arc(pointer.x, pointer.y, 5, 0, Math.PI * 2);
        ctx.fill();
    } else {
        ctx.arc(pointer.x, pointer.y, radius, 0, Math.PI * 2);
        if (pinching) ctx.fill();
        else ctx.stroke();
    }
    ctx.restore();
}
