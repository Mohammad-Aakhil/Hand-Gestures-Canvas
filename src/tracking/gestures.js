import { distance } from './landmarks.js';

// Pinch thresholds are a fraction of palm size, so they work at any distance
// from the camera. Separate enter/release values stop the pinch flickering.
export const PINCH_ENTER = 0.32;
export const PINCH_RELEASE = 0.48;

// A finger counts as extended when its tip is clearly further from the wrist
// than its middle (PIP) joint.
const EXTENDED_RATIO = 1.08;

// In a fist the thumb tip often rests near the curled index tip. Requiring the
// index tip to stay out from the wrist tells a real pinch apart from a fist.
const PINCH_MIN_INDEX_REACH = 1.05;

export function palmSize(points) {
    return distance(points[0], points[9]) || 1;
}

export function pinchRatio(points) {
    return distance(points[4], points[8]) / palmSize(points);
}

function isExtended(points, tip, pip) {
    return distance(points[0], points[tip]) > distance(points[0], points[pip]) * EXTENDED_RATIO;
}

export function fingerStates(points) {
    return {
        index: isExtended(points, 8, 6),
        middle: isExtended(points, 12, 10),
        ring: isExtended(points, 16, 14),
        pinky: isExtended(points, 20, 18),
    };
}

/**
 * Classify a single frame of landmarks.
 * @returns {{pose: 'pinch'|'point'|'open'|'fist'|'other', pinching: boolean, pinchRatio: number}}
 */
export function classifyPose(points, wasPinching = false) {
    const ratio = pinchRatio(points);
    const indexReach = distance(points[0], points[8]) / palmSize(points);
    const pinching =
        indexReach > PINCH_MIN_INDEX_REACH &&
        (wasPinching ? ratio < PINCH_RELEASE : ratio < PINCH_ENTER);

    const f = fingerStates(points);
    const extendedCount = [f.index, f.middle, f.ring, f.pinky].filter(Boolean).length;

    let pose;
    if (pinching) pose = 'pinch';
    // The pinky is ignored here: many people's pinky lifts a little when pointing.
    else if (f.index && !f.middle && !f.ring) pose = 'point';
    else if (extendedCount >= 3) pose = 'open';
    else if (extendedCount === 0) pose = 'fist';
    else pose = 'other';

    return { pose, pinching, pinchRatio: ratio };
}

/** Only switch pose after the new one has held steady for `holdMs`. */
export class PoseDebouncer {
    constructor(holdMs = 60) {
        this.holdMs = holdMs;
        this.stable = 'none';
        this.candidate = null;
        this.since = 0;
    }

    update(pose, now) {
        if (pose === this.stable) {
            this.candidate = null;
            return this.stable;
        }
        if (pose !== this.candidate) {
            this.candidate = pose;
            this.since = now;
        }
        if (now - this.since >= this.holdMs) {
            this.stable = pose;
            this.candidate = null;
        }
        return this.stable;
    }

    reset() {
        this.stable = 'none';
        this.candidate = null;
    }
}
