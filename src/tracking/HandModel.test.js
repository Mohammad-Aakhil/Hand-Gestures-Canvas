import { describe, expect, it } from 'vitest';
import { GRACE_MS, HandModel } from './HandModel.js';
import { makeHand, OPEN, POINT } from './syntheticHands.js';

const det = (shape, x, y) => ({ points: makeHand(shape, { x, y }) });

describe('HandModel', () => {
    it('keeps the same id for each hand even when MediaPipe reorders them', () => {
        const model = new HandModel();
        model.update([det(OPEN, 300, 500), det(OPEN, 900, 500)], 0);
        const leftId = model.hands.find((h) => h.target[0].x < 600).id;
        const rightId = model.hands.find((h) => h.target[0].x > 600).id;

        // Same hands, reported in the opposite order and moved slightly.
        model.update([det(OPEN, 910, 505), det(OPEN, 310, 495)], 33);
        expect(model.hands.find((h) => h.target[0].x < 600).id).toBe(leftId);
        expect(model.hands.find((h) => h.target[0].x > 600).id).toBe(rightId);
    });

    it('holds on to a hand through a brief tracking dropout', () => {
        const model = new HandModel();
        model.update([det(POINT, 400, 400)], 0);
        const id = model.hands[0].id;

        model.update([], 100);
        expect(model.hands.map((h) => h.id)).toEqual([id]);

        model.update([det(POINT, 405, 400)], 150);
        expect(model.hands[0].id).toBe(id);
    });

    it('forgets a hand once it has been gone longer than the grace period', () => {
        const model = new HandModel();
        model.update([det(POINT, 400, 400)], 0);
        model.update([], GRACE_MS + 1);
        expect(model.hands).toHaveLength(0);
    });

    it('treats a detection far away from a known hand as a new hand', () => {
        const model = new HandModel();
        model.update([det(OPEN, 100, 400)], 0);
        const first = model.hands[0].id;
        model.update([det(OPEN, 1200, 400)], 33);
        expect(model.hands.some((h) => h.id !== first)).toBe(true);
    });

    it('works out the pose after debouncing', () => {
        const model = new HandModel();
        for (let t = 0; t <= 133; t += 33) model.update([det(POINT, 400, 400)], t);
        expect(model.hands[0].pose).toBe('point');
    });
});
