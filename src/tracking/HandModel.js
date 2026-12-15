import { OneEuroFilter } from './OneEuroFilter.js';
import { classifyPose, palmSize, PoseDebouncer } from './gestures.js';
import { distance, LANDMARK_COUNT } from './landmarks.js';

// Tuned for screen pixels: steady when the hand is still, responsive on fast moves.
const FILTER_OPTIONS = { minCutoff: 1.7, beta: 0.012, dCutoff: 1.0 };

/** How long a hand is kept after the tracker loses it, so one dropped frame doesn't break a stroke. */
export const GRACE_MS = 200;

/** A detection further than this many palm widths from a known hand counts as a new hand. */
const MAX_JUMP_PALMS = 4;

/**
 * Tracking arrives at camera rate (~30 fps) but we render at 60+ fps.
 * Display points ease toward the latest filtered points so motion looks continuous.
 */
const DISPLAY_TAU = 0.028;

let nextHandId = 1;

export class Hand {
    constructor() {
        this.id = nextHandId++;
        this.filters = Array.from({ length: LANDMARK_COUNT }, () => [
            new OneEuroFilter(FILTER_OPTIONS),
            new OneEuroFilter(FILTER_OPTIONS),
        ]);
        /** Latest filtered landmark positions (screen px). */
        this.target = Array.from({ length: LANDMARK_COUNT }, () => ({ x: 0, y: 0 }));
        /** Positions to draw with: eased toward `target` every render frame. */
        this.points = Array.from({ length: LANDMARK_COUNT }, () => ({ x: 0, y: 0 }));
        this.debouncer = new PoseDebouncer();
        this.pose = 'none';
        this.pinching = false;
        this.pinchRatio = 1;
        this.palmSize = 1;
        this.handedness = '';
        this.lastSeen = -Infinity;
    }

    ingest(detection, now) {
        const restarting = now - this.lastSeen > GRACE_MS;
        if (restarting) {
            this.filters.forEach(([fx, fy]) => { fx.reset(); fy.reset(); });
            this.debouncer.reset();
            this.pinching = false;
        }

        const t = now / 1000;
        for (let i = 0; i < LANDMARK_COUNT; i++) {
            const p = detection.points[i];
            this.target[i].x = this.filters[i][0].filter(p.x, t);
            this.target[i].y = this.filters[i][1].filter(p.y, t);
            if (restarting) {
                this.points[i].x = this.target[i].x;
                this.points[i].y = this.target[i].y;
            }
        }

        const result = classifyPose(this.target, this.pinching);
        this.pinching = result.pinching;
        this.pinchRatio = result.pinchRatio;
        this.palmSize = palmSize(this.target);
        this.pose = this.debouncer.update(result.pose, now);
        this.handedness = detection.handedness ?? '';
        this.lastSeen = now;
    }

    tick(dt) {
        const k = 1 - Math.exp(-dt / DISPLAY_TAU);
        for (let i = 0; i < LANDMARK_COUNT; i++) {
            this.points[i].x += (this.target[i].x - this.points[i].x) * k;
            this.points[i].y += (this.target[i].y - this.points[i].y) * k;
        }
    }
}

/**
 * Keeps a stable identity for each hand across frames (MediaPipe doesn't),
 * smooths every landmark, and works out each hand's pose.
 */
export class HandModel {
    constructor() {
        /** @type {Hand[]} */
        this.hands = [];
    }

    /**
     * @param {{points: {x:number,y:number}[], handedness?: string}[]} detections in screen px
     * @param {number} now ms
     */
    update(detections, now) {
        const pairs = [];
        detections.forEach((d, di) => {
            this.hands.forEach((h, hi) => {
                const jump = distance(d.points[0], h.target[0]);
                if (jump <= h.palmSize * MAX_JUMP_PALMS) pairs.push([jump, di, hi]);
            });
        });
        pairs.sort((a, b) => a[0] - b[0]);

        const usedDetections = new Set();
        const usedHands = new Set();
        for (const [, di, hi] of pairs) {
            if (usedDetections.has(di) || usedHands.has(hi)) continue;
            usedDetections.add(di);
            usedHands.add(hi);
            this.hands[hi].ingest(detections[di], now);
        }

        detections.forEach((d, di) => {
            if (usedDetections.has(di)) return;
            const hand = new Hand();
            hand.ingest(d, now);
            this.hands.push(hand);
        });

        this.prune(now);
    }

    /** Advance display smoothing; call once per render frame. */
    tick(dt, now) {
        this.prune(now);
        for (const hand of this.hands) hand.tick(dt);
    }

    prune(now) {
        this.hands = this.hands.filter((h) => now - h.lastSeen <= GRACE_MS);
    }
}
