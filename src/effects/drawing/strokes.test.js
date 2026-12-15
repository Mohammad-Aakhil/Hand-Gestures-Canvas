import { describe, expect, it } from 'vitest';
import { isMeaningful, trimTrail } from './strokes.js';

describe('trimTrail', () => {
    const points = [0, 16, 33, 50, 66, 83, 100].map((t, i) => ({ x: i * 10, y: 0, t }));

    it('drops the points recorded while the hand was changing shape', () => {
        const kept = trimTrail(points, 100, 40);
        expect(kept.map((p) => p.t)).toEqual([0, 16, 33, 50]);
    });

    it('always keeps at least the first point', () => {
        expect(trimTrail(points, 100, 10_000)).toHaveLength(1);
    });
});

describe('isMeaningful', () => {
    it('keeps any pen stroke, even a dot', () => {
        expect(isMeaningful({ tool: 'pen', points: [{ x: 1, y: 1 }] })).toBe(true);
    });

    it('discards shapes that are just an accidental tap', () => {
        expect(isMeaningful({ tool: 'circle', points: [{ x: 0, y: 0 }, { x: 2, y: 2 }] })).toBe(false);
        expect(isMeaningful({ tool: 'rect', points: [{ x: 0, y: 0 }, { x: 40, y: 30 }] })).toBe(true);
    });
});
