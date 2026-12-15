import { beforeAll, describe, expect, it } from 'vitest';
import { strokeHit } from './strokes.js';

// DrawingEffect draws to a canvas; tests only care about its stroke list and
// history, so give it a canvas whose 2D context accepts and ignores every call.
beforeAll(() => {
    const ctx = new Proxy({}, { get: () => () => {}, set: () => true });
    globalThis.document = { createElement: () => ({ getContext: () => ctx }) };
});

async function makeEffect() {
    const { DrawingEffect } = await import('./DrawingEffect.js');
    const effect = new DrawingEffect();
    effect.resize(800, 600, 1);
    return effect;
}

function drawLine(effect, from, to) {
    effect.onPointerDown(from.x, from.y);
    effect.onPointerMove((from.x + to.x) / 2, (from.y + to.y) / 2);
    effect.onPointerMove(to.x, to.y);
    effect.onPointerUp();
}

describe('strokeHit', () => {
    const pen = { tool: 'pen', size: 4, points: [{ x: 0, y: 0 }, { x: 100, y: 0 }] };
    const circle = { tool: 'circle', size: 4, points: [{ x: 0, y: 0 }, { x: 50, y: 0 }] };
    const rect = { tool: 'rect', size: 4, points: [{ x: 0, y: 0 }, { x: 100, y: 60 }] };

    it('hits a pen stroke near its line, not away from it', () => {
        expect(strokeHit(pen, 50, 8, 10)).toBe(true);
        expect(strokeHit(pen, 50, 30, 10)).toBe(false);
    });

    it('hits a circle on its outline, not in its empty middle', () => {
        expect(strokeHit(circle, 0, 48, 10)).toBe(true);
        expect(strokeHit(circle, 0, 0, 10)).toBe(false);
    });

    it('hits a rectangle on its edges, not in its empty middle', () => {
        expect(strokeHit(rect, 100, 30, 10)).toBe(true);
        expect(strokeHit(rect, 50, 30, 10)).toBe(false);
    });
});

describe('DrawingEffect eraser and undo', () => {
    it('erases only the strokes the eraser touches', async () => {
        const fx = await makeEffect();
        drawLine(fx, { x: 0, y: 100 }, { x: 300, y: 100 });
        drawLine(fx, { x: 0, y: 400 }, { x: 300, y: 400 });

        fx.setTool('eraser');
        drawLine(fx, { x: 150, y: 50 }, { x: 150, y: 150 });

        expect(fx.strokes).toHaveLength(1);
        expect(fx.strokes[0].points[0].y).toBe(400);
    });

    it('catches a stroke even when the eraser swipes past it quickly', async () => {
        const fx = await makeEffect();
        drawLine(fx, { x: 0, y: 300 }, { x: 600, y: 300 });
        fx.setTool('eraser');
        fx.onPointerDown(300, 0);
        fx.onPointerMove(300, 600); // one big jump straight across the line
        fx.onPointerUp();
        expect(fx.strokes).toHaveLength(0);
    });

    it('undoes an erase, putting strokes back in their original order', async () => {
        const fx = await makeEffect();
        drawLine(fx, { x: 0, y: 100 }, { x: 300, y: 100 });
        drawLine(fx, { x: 0, y: 200 }, { x: 300, y: 200 });
        drawLine(fx, { x: 0, y: 300 }, { x: 300, y: 300 });
        const original = [...fx.strokes];

        fx.setTool('eraser');
        drawLine(fx, { x: 150, y: 50 }, { x: 150, y: 350 });
        expect(fx.strokes).toHaveLength(0);

        fx.undo();
        expect(fx.strokes).toEqual(original);
    });

    it('steps back through draw, erase and clear in order', async () => {
        const fx = await makeEffect();
        drawLine(fx, { x: 0, y: 100 }, { x: 300, y: 100 });
        drawLine(fx, { x: 0, y: 400 }, { x: 300, y: 400 });
        fx.setTool('eraser');
        drawLine(fx, { x: 150, y: 50 }, { x: 150, y: 150 });
        fx.clear();

        expect(fx.strokes).toHaveLength(0);
        fx.undo(); // undo clear
        expect(fx.strokes).toHaveLength(1);
        fx.undo(); // undo erase
        expect(fx.strokes).toHaveLength(2);
        fx.undo(); // undo second line
        fx.undo(); // undo first line
        expect(fx.strokes).toHaveLength(0);
        expect(fx.getSnapshot().canUndo).toBe(false);
    });

    it('does not add an undo step for an eraser swipe that hit nothing', async () => {
        const fx = await makeEffect();
        drawLine(fx, { x: 0, y: 100 }, { x: 300, y: 100 });
        fx.setTool('eraser');
        drawLine(fx, { x: 0, y: 500 }, { x: 300, y: 500 });
        expect(fx.history).toHaveLength(1);
    });

    it('switches from eraser back to pen when a color is picked', async () => {
        const fx = await makeEffect();
        fx.setTool('eraser');
        fx.setColor('#3df5ff');
        expect(fx.getSnapshot().tool).toBe('pen');
    });
});
