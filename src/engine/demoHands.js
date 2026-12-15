import { makeHand, OPEN, POINT } from '../tracking/syntheticHands.js';

// Dev-only stand-in for the camera (open the app with `?demo`). Feeds animated
// synthetic hands into the engine so effects can be tried and screenshotted
// without a webcam or real hands.

/** Build a hand, then move it so its index fingertip lands on (tipX, tipY). */
function handWithTipAt(shape, tipX, tipY, options) {
    const points = makeHand(shape, options);
    const dx = tipX - points[8].x;
    const dy = tipY - points[8].y;
    return points.map((p) => ({ x: p.x + dx, y: p.y + dy }));
}

export function demoDetections(now, width, height, effectId) {
    const t = now / 1000;

    if (effectId === 'draw') {
        // A figure-eight, lifting the pen for a moment every few seconds.
        const pose = t % 6 < 4.6 ? POINT : OPEN;
        const tipX = width / 2 + Math.sin(t * 1.1) * width * 0.22;
        const tipY = height * 0.58 + Math.sin(t * 2.2) * height * 0.16;
        return [{ points: handWithTipAt(pose, tipX, tipY, { scale: 1.2, rotate: -0.25 }) }];
    }

    // Two sideways hands, fingers pointing at each other like in the reel:
    // touching index fingertips, drifting far apart (snap!) and back again.
    const spread = 0.5 - 0.5 * Math.cos(t * 0.8);
    const tipGap = 24 + spread * width * 0.7;
    const y = height * 0.5;
    const tilt = 0.18 * Math.sin(t * 1.3);
    return [
        {
            points: handWithTipAt(OPEN, width / 2 - tipGap / 2, y + Math.sin(t * 1.7) * 20, {
                scale: 1.3, mirror: true, rotate: Math.PI / 2 - 0.12 + tilt,
            }),
        },
        {
            points: handWithTipAt(OPEN, width / 2 + tipGap / 2, y - Math.sin(t * 1.4) * 20, {
                scale: 1.3, rotate: -Math.PI / 2 + 0.12 - tilt,
            }),
        },
    ];
}
