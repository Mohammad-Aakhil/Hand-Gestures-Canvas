import { describe, expect, it } from 'vitest';
import { OneEuroFilter } from './OneEuroFilter.js';

const OPTIONS = { minCutoff: 1.7, beta: 0.012, dCutoff: 1.0 };

function spread(values) {
    return Math.max(...values) - Math.min(...values);
}

describe('OneEuroFilter', () => {
    it('passes the first sample through unchanged', () => {
        expect(new OneEuroFilter(OPTIONS).filter(42, 0)).toBe(42);
    });

    it('damps jitter when the hand is still', () => {
        const f = new OneEuroFilter(OPTIONS);
        const raw = [];
        const out = [];
        for (let i = 0; i < 120; i++) {
            const v = 300 + (i % 2 === 0 ? 4 : -4); // ±4 px tracking noise
            raw.push(v);
            out.push(f.filter(v, i / 30));
        }
        expect(spread(out.slice(30))).toBeLessThan(spread(raw) * 0.5);
    });

    it('keeps up with fast movement', () => {
        const f = new OneEuroFilter(OPTIONS);
        let out = 0;
        for (let i = 0; i <= 15; i++) out = f.filter(i * 60, i / 30); // 1800 px/s
        expect(900 - out).toBeLessThan(60); // lags by less than one frame's travel
    });

    it('ignores repeated or out-of-order timestamps', () => {
        const f = new OneEuroFilter(OPTIONS);
        f.filter(10, 1);
        expect(f.filter(500, 1)).toBe(10);
        expect(f.filter(500, 0.5)).toBe(10);
    });
});
