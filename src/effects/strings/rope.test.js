import { describe, expect, it } from 'vitest';
import { Rope } from './rope.js';

function run(rope, seconds, fn) {
    for (let t = 0; t < seconds; t += 1 / 60) {
        fn?.(rope);
        rope.simulate(1 / 60);
    }
}

const lowestPoint = (rope) => Math.max(...rope.y);

describe('Rope', () => {
    it('keeps its ends pinned to the fingertips', () => {
        const rope = new Rope({ x: 0, y: 0 }, { x: 200, y: 0 });
        run(rope, 1, (r) => {
            r.setStart({ x: 10, y: 5 });
            r.setEnd({ x: 190, y: 5 });
        });
        expect(rope.x[0]).toBe(10);
        expect(rope.x[rope.count - 1]).toBe(190);
    });

    it('sags under gravity when the hands move closer together', () => {
        const rope = new Rope({ x: 0, y: 0 }, { x: 300, y: 0 });
        run(rope, 2, (r) => {
            r.setStart({ x: 50, y: 0 });
            r.setEnd({ x: 250, y: 0 });
        });
        expect(lowestPoint(rope)).toBeGreaterThan(40);
    });

    it('pulls nearly straight when stretched beyond its rest length', () => {
        const rope = new Rope({ x: 0, y: 0 }, { x: 200, y: 0 });
        run(rope, 2, (r) => {
            r.setStart({ x: 0, y: 0 });
            r.setEnd({ x: 600, y: 0 });
        });
        expect(lowestPoint(rope)).toBeLessThan(15);
        expect(rope.endpointDistance).toBe(600);
    });

    it('recoils into two halves after snapping', () => {
        // Woven at 200 px, stretched to 600 px, then snapped in the middle.
        const rope = new Rope({ x: 0, y: 0 }, { x: 200, y: 0 }, { segments: 14 });
        const hold = (r) => {
            r.setStart({ x: 0, y: 0 });
            r.setEnd({ x: 600, y: 0 });
        };
        run(rope, 0.5, hold);
        rope.cutAt(7);
        rope.stiffness = 0.14;
        run(rope, 0.5, hold);

        const gap = Math.hypot(rope.x[8] - rope.x[7], rope.y[8] - rope.y[7]);
        expect(gap).toBeGreaterThan(200);
    });

    it('lets a released end fall away', () => {
        const rope = new Rope({ x: 0, y: 0 }, { x: 200, y: 0 });
        rope.release('end');
        run(rope, 1, (r) => r.setStart({ x: 0, y: 0 }));
        expect(rope.y[rope.count - 1]).toBeGreaterThan(100);
    });

    it('stays stable when the tracker jumps', () => {
        const rope = new Rope({ x: 0, y: 0 }, { x: 200, y: 0 });
        run(rope, 1, (r) => {
            r.setStart({ x: Math.random() * 2000, y: Math.random() * 2000 });
            r.setEnd({ x: 200, y: 0 });
        });
        expect([...rope.x, ...rope.y].every(Number.isFinite)).toBe(true);
    });
});
