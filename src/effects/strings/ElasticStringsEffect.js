import { drawGlow } from '../../engine/glow.js';
import { playPluck, playWeave } from '../../lib/sound.js';
import { distance, FINGER_JOINTS, FINGERTIPS } from '../../tracking/landmarks.js';
import { Rope } from './rope.js';

// Monochrome on purpose: white silk threads, white points, white sparks.
// Depth comes from brightness and thickness, not color.
const THREAD = '#f5f5f7';
const GLINT = 'rgba(255, 255, 255, 0.95)';
const GLINT_CLEAR = 'rgba(255, 255, 255, 0)';

/** Index fingertips closer than this (fraction of screen width) spin new strings. */
const WEAVE_DISTANCE_RATIO = 0.16;
/**
 * How far a string can stretch beyond its woven length before it snaps, as a
 * fraction of screen width. Measured as extra length, so the longer criss-cross
 * strings are exactly as strong as the straight ones.
 */
const SNAP_STRETCH_RATIO = 0.85;
/** A string must stay over its limit this long to snap, so a tracking glitch can't break it. */
const SNAP_HOLD_MS = 120;
/**
 * Twisting a hand often makes the tracker lose it for a moment. Strings hold
 * on for this long, and reattach if a hand comes back in time.
 */
const LOST_HAND_HOLD_MS = 700;
const FADE_MS = 700;
const MAX_SPARKS = 500;
const ROPE_SEGMENTS = 18;
const SIDES = ['left', 'right'];
const CAPTION = 'ELASTIC STRINGS  ·  STRETCH TO PLAY';

const clamp01 = (v) => Math.min(1, Math.max(0, v));

function ropePath(rope) {
    const { x, y, count, cut } = rope;
    const runs = cut < 0 ? [[0, count - 1]] : [[0, cut], [cut + 1, count - 1]];
    const path = new Path2D();
    for (const [a, b] of runs) {
        path.moveTo(x[a], y[a]);
        for (let i = a + 1; i < b; i++) {
            path.quadraticCurveTo(x[i], y[i], (x[i] + x[i + 1]) / 2, (y[i] + y[i + 1]) / 2);
        }
        path.lineTo(x[b], y[b]);
    }
    return path;
}

/**
 * Two-hand elastic strings. Touch your index fingertips together to spin
 * glowing threads between matching finger joints, then pull your hands apart
 * to stretch them. Pull really far and they snap one by one, each with a pluck.
 *
 * `this.pair` remembers which tracked hand is each end:
 *   { left: handId, right: handId, last: { left: points, right: points }, missingSince: { left, right } }
 */
export class ElasticStringsEffect {
    id = 'strings';
    cursor = 'ui';
    handsNeeded = 2;

    constructor() {
        this.strings = [];
        this.sparks = [];
        this.pair = null;
        this.width = 0;
        this.height = 0;
        this.wovenAt = 0;
        this.peakTension = 0;
    }

    resize(width, height) {
        this.width = width;
        this.height = height;
    }

    deactivate() {
        this.strings = [];
        this.sparks = [];
        this.pair = null;
    }

    get weaveDistance() {
        return Math.max(90, this.width * WEAVE_DISTANCE_RATIO);
    }

    get attachedStrings() {
        return this.strings.filter((s) => s.state === 'attached');
    }

    // ---- which hand is which end ------------------------------------------

    /**
     * Keep the pair pointed at live hands. A hand that vanishes is held at its
     * last position; if a hand shows up again in time (MediaPipe often gives it
     * a new identity after a twist), the strings move over to it.
     */
    trackPair(hands, byId, now) {
        const p = this.pair;
        if (!p) return;

        for (const side of SIDES) {
            const live = byId.get(p[side]);
            if (live) {
                p.last[side] = live.points;
                p.missingSince[side] = null;
                continue;
            }

            p.missingSince[side] ??= now;
            const otherId = p[side === 'left' ? 'right' : 'left'];
            const lastWrist = p.last[side][0];
            const candidate = hands
                .filter((h) => h.id !== otherId)
                .sort((a, b) => distance(a.points[0], lastWrist) - distance(b.points[0], lastWrist))[0];

            if (candidate) {
                this.rebind(side, candidate);
            } else if (now - p.missingSince[side] > LOST_HAND_HOLD_MS) {
                this.dropSide(side, now);
                return;
            }
        }
    }

    rebind(side, hand) {
        const p = this.pair;
        p[side] = hand.id;
        p.last[side] = hand.points;
        p.missingSince[side] = null;
        for (const s of this.attachedStrings) {
            if (side === 'left') s.handA = hand.id;
            else s.handB = hand.id;
        }
    }

    /** A hand has been gone too long: let go of that end and let the strings fall away. */
    dropSide(side, now) {
        for (const s of this.attachedStrings) {
            s.rope.release(side === 'left' ? 'start' : 'end');
            s.state = 'dropped';
            s.fadeStart = now;
            s.rope.stiffness = 0.2;
        }
        this.pair = null;
    }

    anchor(side) {
        return this.pair.last[side];
    }

    // ---- lifecycle of strings -------------------------------------------

    weave(left, right, now) {
        if (!this.pair || this.pair.left !== left.id || this.pair.right !== right.id) {
            this.pair = {
                left: left.id,
                right: right.id,
                last: { left: left.points, right: right.points },
                missingSince: { left: null, right: null },
            };
        }

        const existing = new Set(this.attachedStrings.map((s) => s.key));
        const snapBase = Math.max(this.width * SNAP_STRETCH_RATIO, 320);
        const added = [];
        const add = (ja, jb, opts) => {
            const key = `${ja}-${jb}-${opts.strand}`;
            if (!existing.has(key)) added.push(this.makeString(left, right, ja, jb, key, snapBase, opts));
        };

        // Matching joints (tip↔tip, DIP↔DIP, PIP↔PIP), two strands each for a fuller bundle.
        FINGER_JOINTS.forEach((joints, finger) => {
            joints.forEach((joint, rank) => {
                for (const strand of [0, 1]) {
                    const weight = (rank === 0 ? 1 : 0.75) * (strand ? 0.7 : 1);
                    add(joint, joint, { finger, toFinger: finger, rank, strand, weight, width: rank === 0 ? 1.7 : 1.3 });
                }
            });
        });
        // Fainter criss-cross threads between different fingertips.
        FINGERTIPS.forEach((a, fa) => {
            FINGERTIPS.forEach((b, fb) => {
                if (fa !== fb) add(a, b, { finger: fa, toFinger: fb, rank: 0, strand: 0, weight: 0.42, width: 1 });
            });
        });

        if (added.length === 0) return;
        this.strings.push(...added);
        this.wovenAt = now;
        const mid = { x: (left.points[8].x + right.points[8].x) / 2, y: (left.points[8].y + right.points[8].y) / 2 };
        this.spawnSparks(mid.x, mid.y, 26, 260);
        playWeave();
    }

    makeString(left, right, ja, jb, key, snapBase, opts) {
        const rope = new Rope(left.points[ja], right.points[jb], {
            segments: ROPE_SEGMENTS,
            // Taut-ish elastic: stiff, well damped, light sag. The second strand
            // is a little heavier so the two drift apart as you move.
            gravity: opts.strand ? 600 : 420,
            damping: opts.strand ? 0.986 : 0.99,
            stiffness: 0.7,
            iterations: 8,
        });
        return {
            key,
            rope,
            handA: left.id,
            handB: right.id,
            ja,
            jb,
            finger: opts.finger,
            rank: opts.rank,
            weight: opts.weight,
            width: opts.width,
            state: 'attached',
            // Each string gets its own breaking point so they snap one after another.
            snapStretch: snapBase * (0.92 + Math.random() * 0.16),
            overSince: null,
            tension: 0,
            fadeStart: 0,
            sheenPhase: Math.random(),
            sheenSpeed: (0.18 + Math.random() * 0.16) / 1000, // string lengths per ms
            sheenReverse: Math.random() < 0.5,
        };
    }

    snap(s, now) {
        s.state = 'snapped';
        s.fadeStart = now;
        const cut = Math.floor(s.rope.segments / 2) + Math.round((Math.random() - 0.5) * 4);
        s.rope.cutAt(cut);
        // Softer, more damped constraints after the cut, so each half visibly
        // springs back toward its hand instead of instantly curling up.
        s.rope.stiffness = 0.08;
        s.rope.damping = 0.96;
        const i = s.rope.cut;
        this.spawnSparks(s.rope.x[i], s.rope.y[i], 12, 380);
        playPluck(s.finger + s.rank * 5);
    }

    // ---- sparks ------------------------------------------------------------

    spawnSparks(x, y, count, speed) {
        for (let i = 0; i < count && this.sparks.length < MAX_SPARKS; i++) {
            const angle = Math.random() * Math.PI * 2;
            const v = speed * (0.35 + Math.random() * 0.65);
            this.sparks.push({
                x,
                y,
                vx: Math.cos(angle) * v,
                vy: Math.sin(angle) * v - 60,
                life: 1,
                decay: 1 / (0.45 + Math.random() * 0.45),
            });
        }
    }

    updateSparks(dt) {
        const drag = Math.exp(-2.2 * dt);
        for (const p of this.sparks) {
            p.vx *= drag;
            p.vy = p.vy * drag + 620 * dt;
            p.x += p.vx * dt;
            p.y += p.vy * dt;
            p.life -= p.decay * dt;
        }
        this.sparks = this.sparks.filter((p) => p.life > 0);
    }

    // ---- frame -------------------------------------------------------------

    update(frame) {
        const { hands, now, dt } = frame;
        const byId = new Map(hands.map((h) => [h.id, h]));

        this.trackPair(hands, byId, now);

        // Index fingertips touching: spin (or re-spin) the strings.
        if (hands.length >= 2) {
            const paired = this.pair && byId.has(this.pair.left) && byId.has(this.pair.right);
            const [left, right] = paired
                ? [byId.get(this.pair.left), byId.get(this.pair.right)]
                : [...hands].sort((a, b) => a.points[0].x - b.points[0].x);
            if (distance(left.points[8], right.points[8]) < this.weaveDistance) this.weave(left, right, now);
        }

        const handMissing = Boolean(this.pair && (this.pair.missingSince.left || this.pair.missingSince.right));
        let peak = 0;
        for (const s of this.strings) {
            if (s.state === 'attached') {
                s.rope.setStart(this.anchor('left')[s.ja]);
                s.rope.setEnd(this.anchor('right')[s.jb]);
            } else {
                // Broken strings stay tied to whichever hand is still around.
                const a = byId.get(s.handA);
                const b = byId.get(s.handB);
                if (a && s.rope.pinStart) s.rope.setStart(a.points[s.ja]);
                if (b && s.rope.pinEnd) s.rope.setEnd(b.points[s.jb]);
            }
            s.rope.simulate(dt);

            if (s.state !== 'attached') continue;
            const stretch = s.rope.endpointDistance - s.rope.restLength;
            s.tension = clamp01(stretch / s.snapStretch);
            peak = Math.max(peak, s.tension);

            // Never snap while a hand is being held after a tracking dropout.
            if (stretch > s.snapStretch && !handMissing) {
                s.overSince ??= now;
                if (now - s.overSince >= SNAP_HOLD_MS) this.snap(s, now);
            } else {
                s.overSince = null;
            }
        }
        this.peakTension = peak;

        this.strings = this.strings.filter((s) => s.state === 'attached' || now - s.fadeStart < FADE_MS);
        this.updateSparks(dt);
    }

    render(ctx, frame) {
        const { now, hands } = frame;
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';

        for (const s of this.strings) this.drawString(ctx, s, now);
        ctx.globalAlpha = 1;

        for (const hand of hands) {
            hand.points.forEach((p, i) => drawGlow(ctx, THREAD, p.x, p.y, FINGERTIPS.includes(i) ? 10 : 6));
        }

        for (const p of this.sparks) drawGlow(ctx, THREAD, p.x, p.y, 2 + 4 * p.life);
        ctx.restore();

        this.drawCaption(ctx, frame);
    }

    drawString(ctx, s, now) {
        const fade = s.state === 'attached' ? 1 : 1 - (now - s.fadeStart) / FADE_MS;
        if (fade <= 0) return;

        const r = s.rope;
        const last = r.count - 1;
        const x0 = r.x[0];
        const y0 = r.y[0];
        const x1 = r.x[last];
        const y1 = r.y[last];
        const hasLength = Math.hypot(x1 - x0, y1 - y0) > 1;
        const path = ropePath(r);
        const t = s.tension;

        ctx.strokeStyle = THREAD;

        // Additive blending stacks overlapping strands, so each one stays fairly
        // dim on its own; bundles still glow where they cross.

        // Faint halo.
        ctx.globalAlpha = fade * s.weight * (0.05 + 0.08 * t);
        ctx.lineWidth = s.width * 3.6;
        ctx.stroke(path);

        // Thread. Stretching brightens it and only thins it a little, so it reads strong.
        ctx.globalAlpha = fade * s.weight * (0.4 + 0.3 * t);
        ctx.lineWidth = s.width * (1 - 0.2 * t) + 0.3;
        ctx.stroke(path);

        // Sheen: a glint of light sliding along the string, like light on silk.
        if (hasLength) {
            const travel = (now * s.sheenSpeed + s.sheenPhase) % 1;
            const at = s.sheenReverse ? 1 - travel : travel;
            const spread = 0.09;
            const sheen = ctx.createLinearGradient(x0, y0, x1, y1);
            sheen.addColorStop(0, GLINT_CLEAR);
            sheen.addColorStop(clamp01(at - spread), GLINT_CLEAR);
            sheen.addColorStop(clamp01(at), GLINT);
            sheen.addColorStop(clamp01(at + spread), GLINT_CLEAR);
            sheen.addColorStop(1, GLINT_CLEAR);
            ctx.strokeStyle = sheen;
            ctx.globalAlpha = fade * s.weight * (0.55 + 0.3 * t);
            ctx.lineWidth = Math.max(0.8, s.width * 0.6);
            ctx.stroke(path);
        }

        // Brighter core as a warning when a string is close to its limit.
        if (t > 0.75) {
            ctx.strokeStyle = '#ffffff';
            ctx.globalAlpha = fade * s.weight * (t - 0.75) * 2.4;
            ctx.lineWidth = 0.7;
            ctx.stroke(path);
        }
    }

    hint(frame) {
        // No usable camera: the app shows a "turn on your camera" prompt instead.
        if (!frame.tracking || frame.camera === 'blank') return '';
        // A lighting or posture tip is showing; don't talk over it.
        if (frame.tip) return '';
        if (this.attachedStrings.length > 0) {
            return frame.now - this.wovenAt < 4000 && this.peakTension < 0.12 ? 'Now pull your hands apart slowly' : '';
        }
        if (frame.hands.length === 0) return 'Raise both hands in front of the camera';
        if (frame.hands.length === 1) return 'Now show your other hand';
        return 'Touch your index fingertips together';
    }

    drawCaption(ctx, frame) {
        const { width, height } = frame;
        const hint = this.hint(frame);
        ctx.save();
        ctx.textAlign = 'center';
        const font = '-apple-system, BlinkMacSystemFont, "SF Pro Text", "Segoe UI", system-ui, sans-serif';
        if (hint) {
            ctx.font = `500 17px ${font}`;
            ctx.fillStyle = '#f5f5f7';
            ctx.shadowColor = 'rgba(0, 0, 0, 0.6)';
            ctx.shadowBlur = 8;
            ctx.fillText(hint, width / 2, height - 64);
        }
        ctx.shadowBlur = 0;
        ctx.font = `500 11px ${font}`;
        if ('letterSpacing' in ctx) ctx.letterSpacing = '1.5px';
        ctx.fillStyle = 'rgba(245, 245, 247, 0.45)';
        ctx.fillText(CAPTION, width / 2, height - 30);
        ctx.restore();
    }
}
