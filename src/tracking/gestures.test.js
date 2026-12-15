import { describe, expect, it } from 'vitest';
import { classifyPose, PINCH_ENTER, PINCH_RELEASE, pinchRatio, PoseDebouncer } from './gestures.js';
import { FIST, makeHand, OPEN, PINCH, POINT } from './syntheticHands.js';

describe('classifyPose', () => {
    it('recognises the basic poses', () => {
        expect(classifyPose(makeHand(OPEN)).pose).toBe('open');
        expect(classifyPose(makeHand(POINT)).pose).toBe('point');
        expect(classifyPose(makeHand(FIST)).pose).toBe('fist');
        expect(classifyPose(makeHand(PINCH)).pose).toBe('pinch');
    });

    it('still points when the pinky lifts a little', () => {
        expect(classifyPose(makeHand({ index: true, pinky: true })).pose).toBe('point');
    });

    it('checks pinch before pointing (the old bug drew instead of selecting)', () => {
        const pinchWithOthersCurled = makeHand({ pinch: true });
        expect(classifyPose(pinchWithOthersCurled).pose).toBe('pinch');
    });

    it('does not mistake a fist with the thumb near the index for a pinch', () => {
        const fist = makeHand(FIST);
        fist[4] = { x: -30, y: -85 }; // thumb tip resting on the curled index tip
        expect(classifyPose(fist).pose).not.toBe('pinch');
    });

    it('works the same at any distance from the camera', () => {
        for (const scale of [0.4, 1, 3]) {
            expect(classifyPose(makeHand(PINCH, { scale, x: 500, y: 400 })).pose).toBe('pinch');
            expect(classifyPose(makeHand(POINT, { scale, x: 500, y: 400 })).pose).toBe('point');
        }
    });

    it('uses hysteresis so a pinch near the threshold does not flicker', () => {
        const hand = makeHand(PINCH);
        const index = hand[8];
        const palm = 100;
        const between = ((PINCH_ENTER + PINCH_RELEASE) / 2) * palm;
        hand[4] = { x: index.x - between, y: index.y };
        expect(pinchRatio(hand)).toBeGreaterThan(PINCH_ENTER);
        expect(pinchRatio(hand)).toBeLessThan(PINCH_RELEASE);

        expect(classifyPose(hand, false).pinching).toBe(false);
        expect(classifyPose(hand, true).pinching).toBe(true);
    });
});

describe('PoseDebouncer', () => {
    it('ignores a pose that only flickers for one frame', () => {
        const d = new PoseDebouncer(60);
        d.update('point', 0);
        expect(d.update('point', 100)).toBe('point');
        expect(d.update('open', 133)).toBe('point');
        expect(d.update('point', 166)).toBe('point');
    });

    it('switches once the new pose holds long enough', () => {
        const d = new PoseDebouncer(60);
        d.update('point', 0);
        d.update('point', 100);
        d.update('open', 133);
        d.update('open', 166);
        expect(d.update('open', 199)).toBe('open');
    });
});
