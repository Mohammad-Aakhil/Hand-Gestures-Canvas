import { describe, expect, it } from 'vitest';
import { coverTransform, toScreen } from './coords.js';

describe('coverTransform + toScreen', () => {
    it('crops a 16:9 camera to fill a square screen, like object-fit: cover', () => {
        const t = coverTransform(1280, 720, 1000, 1000);
        expect(t.height).toBeCloseTo(1000);
        expect(t.width).toBeCloseTo(1777.78, 1);
        expect(t.offsetX).toBeCloseTo(-388.89, 1);
        expect(t.offsetY).toBeCloseTo(0);
    });

    it('maps the frame centre to the screen centre', () => {
        const t = coverTransform(1280, 720, 1000, 1000);
        const p = toScreen({ x: 0.5, y: 0.5 }, t);
        expect(p.x).toBeCloseTo(500);
        expect(p.y).toBeCloseTo(500);
    });

    it('mirrors horizontally to match the mirrored video', () => {
        const t = coverTransform(1280, 720, 1280, 720);
        expect(toScreen({ x: 0.1, y: 0.2 }, t).x).toBeCloseTo(1152);
        expect(toScreen({ x: 0.1, y: 0.2 }, t, false).x).toBeCloseTo(128);
    });

    it('falls back to a plain stretch before the video has a size', () => {
        const t = coverTransform(0, 0, 800, 600);
        expect(toScreen({ x: 0, y: 1 }, t)).toEqual({ x: 800, y: 600 });
    });
});
