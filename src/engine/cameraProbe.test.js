import { describe, expect, it } from 'vitest';
import { classifyLighting } from './cameraProbe.js';

/** A 32×18 RGBA frame where `paint(x, y)` returns the grey level of each pixel. */
function frame(paint) {
    const w = 32;
    const h = 18;
    const data = new Uint8ClampedArray(w * h * 4);
    for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
            const v = paint(x, y);
            data.set([v, v, v, 255], (y * w + x) * 4);
        }
    }
    return data;
}

describe('classifyLighting', () => {
    it('is happy with an evenly lit room', () => {
        expect(classifyLighting(frame((x) => 110 + (x % 5) * 10))).toBe('ok');
    });

    it('flags a dim room', () => {
        expect(classifyLighting(frame(() => 30))).toBe('dark');
    });

    it('flags a bright window behind a dark subject', () => {
        // Left third is a blown-out window; the rest (you, your hands) is in shadow.
        expect(classifyLighting(frame((x) => (x < 10 ? 245 : 45)))).toBe('backlit');
    });

    it('does not call a bright, well-lit scene backlit', () => {
        // A white wall behind you, but you are lit too.
        expect(classifyLighting(frame((x) => (x < 10 ? 240 : 150)))).toBe('ok');
    });
});
