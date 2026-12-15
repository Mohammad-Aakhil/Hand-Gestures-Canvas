import { describe, expect, it } from 'vitest';
import { ElasticStringsEffect } from './ElasticStringsEffect.js';
import { makeHand, OPEN } from '../../tracking/syntheticHands.js';

const WIDTH = 1280;
const HEIGHT = 720;
const TOTAL_STRINGS = 15 * 2 + 20; // matching joints × 2 strands + criss-cross tips
const STEP_MS = 1000 / 60;

/** A sideways hand (fingers pointing at the other hand) with its index tip at (x, y). */
function hand(id, side, x, y, twist = 0) {
    const rotate = side === 'left' ? Math.PI / 2 + twist : -Math.PI / 2 - twist;
    const points = makeHand(OPEN, { scale: 1.3, mirror: side === 'left', rotate });
    const dx = x - points[8].x;
    const dy = y - points[8].y;
    return { id, points: points.map((p) => ({ x: p.x + dx, y: p.y + dy })) };
}

function pairAt(gap, { leftId = 1, rightId = 2, twist = 0 } = {}) {
    return [
        hand(leftId, 'left', WIDTH / 2 - gap / 2, HEIGHT / 2),
        hand(rightId, 'right', WIDTH / 2 + gap / 2, HEIGHT / 2, twist),
    ];
}

function setup() {
    const fx = new ElasticStringsEffect();
    fx.resize(WIDTH, HEIGHT);
    let now = 0;
    const run = (ms, handsAt) => {
        for (let t = 0; t < ms; t += STEP_MS) {
            now += STEP_MS;
            fx.update({ hands: handsAt(now), now, dt: STEP_MS / 1000, width: WIDTH, height: HEIGHT, tracking: true });
        }
    };
    run(100, () => pairAt(20)); // touch fingertips to weave
    return { fx, run };
}

const attached = (fx) => fx.attachedStrings.length;

describe('ElasticStringsEffect', () => {
    it('spins the full set of strings when fingertips touch', () => {
        const { fx } = setup();
        expect(attached(fx)).toBe(TOTAL_STRINGS);
    });

    it('survives a big stretch across most of the screen', () => {
        const { fx, run } = setup();
        run(1500, () => pairAt(WIDTH * 0.7));
        expect(attached(fx)).toBe(TOTAL_STRINGS);
    });

    it('survives twisting a hand while stretched', () => {
        const { fx, run } = setup();
        run(500, () => pairAt(WIDTH * 0.5));
        run(1000, (now) => pairAt(WIDTH * 0.5, { twist: Math.sin(now / 150) * 1.2 }));
        expect(attached(fx)).toBe(TOTAL_STRINGS);
    });

    it('ignores a one-frame tracking glitch that flings a hand far away', () => {
        const { fx, run } = setup();
        run(300, () => pairAt(WIDTH * 0.4));
        run(STEP_MS, () => pairAt(WIDTH * 3));
        run(300, () => pairAt(WIDTH * 0.4));
        expect(attached(fx)).toBe(TOTAL_STRINGS);
    });

    it('holds on through a short dropout and moves over to the re-found hand', () => {
        const { fx, run } = setup();
        run(300, () => pairAt(WIDTH * 0.4));
        run(400, () => [pairAt(WIDTH * 0.4)[0]]); // right hand lost for 0.4 s
        run(300, () => pairAt(WIDTH * 0.4, { rightId: 99 })); // comes back with a new id

        expect(attached(fx)).toBe(TOTAL_STRINGS);
        expect(fx.attachedStrings.every((s) => s.handB === 99)).toBe(true);
    });

    it('lets go once a hand has been gone for a while', () => {
        const { fx, run } = setup();
        run(300, () => pairAt(WIDTH * 0.4));
        run(1000, () => [pairAt(WIDTH * 0.4)[0]]);
        expect(attached(fx)).toBe(0);
    });

    it('still snaps when you really pull them apart', () => {
        const { fx, run } = setup();
        run(1500, () => pairAt(WIDTH * 1.25));
        expect(attached(fx)).toBeLessThan(TOTAL_STRINGS);
    });
});
