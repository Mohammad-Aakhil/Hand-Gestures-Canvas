import { drawGlow } from '../../engine/glow.js';
import { playPluck, playWeave } from '../../lib/sound.js';
import { distance, FINGER_JOINTS, FINGER_OF, FINGERTIPS } from '../../tracking/landmarks.js';
import { Rope } from './rope.js';

// Per-finger colors (thumb → pinky). The hand on the left of the screen glows
// warm pink, the one on the right lime and cyan; strings blend between them.
const PALETTE = {
    left: ['#ff2e6e', '#ff4d9d', '#ff6fc8', '#ff8f7a', '#ffb35c'],
    right: ['#f4ff6b', '#b8ff5c', '#6dff8f', '#52ffd9', '#7ac8ff'],
};

/** Index fingertips closer than this (fraction of screen width) spin new strings. */
const WEAVE_DISTANCE_RATIO = 0.16;
/** Strings snap when stretched past roughly this fraction of the screen width. */
const SNAP_DISTANCE_RATIO = 0.62;
const FADE_MS = 700;
const MAX_SPARKS = 500;
const ROPE_SEGMENTS = 14;
const CAPTION = 'THE ELASTIC STRINGS EFFECT  ·  STRETCH TO PLAY';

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
 * to stretch them. Stretch too far and they snap one by one, each with a pluck.
 */
export class ElasticStringsEffect {
    id = 'strings';
    cursor = 'ui';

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

    // ---- lifecycle of strings -------------------------------------------

    weave(left, right, now) {
        if (!this.pair || this.pair.left !== left.id || this.pair.right !== right.id) {
            this.pair = { left: left.id, right: right.id };
        }

        const existing = new Set(this.attachedStrings.map((s) => s.key));
        const snapBase = Math.max(this.width * SNAP_DISTANCE_RATIO, 260);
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
                    add(joint, joint, { finger, toFinger: finger, rank, strand, weight, width: rank === 0 ? 1.5 : 1.1 });
                }
            });
        });
        // Fainter criss-cross threads between different fingertips.
        FINGERTIPS.forEach((a, fa) => {
            FINGERTIPS.forEach((b, fb) => {
                if (fa !== fb) add(a, b, { finger: fa, toFinger: fb, rank: 0, strand: 0, weight: 0.42, width: 0.9 });
            });
        });

        if (added.length === 0) return;
        this.strings.push(...added);
        this.wovenAt = now;
        const mid = { x: (left.points[8].x + right.points[8].x) / 2, y: (left.points[8].y + right.points[8].y) / 2 };
        this.spawnSparks(mid.x, mid.y, [...PALETTE.left, ...PALETTE.right], 26, 260);
        playWeave();
    }

    makeString(left, right, ja, jb, key, snapBase, opts) {
        const rope = new Rope(left.points[ja], right.points[jb], {
            segments: ROPE_SEGMENTS,
            // The second strand is a little heavier, so the two drift apart as you move.
            gravity: opts.strand ? 950 : 650,
            damping: opts.strand ? 0.982 : 0.988,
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
            colorA: PALETTE.left[opts.finger],
            colorB: PALETTE.right[opts.toFinger],
            weight: opts.weight,
            width: opts.width,
            state: 'attached',
            // Each string gets its own breaking point so they snap one after another.
            snapLength: Math.max(rope.restLength * 1.5, snapBase * (0.88 + Math.random() * 0.24)),
            tension: 0,
            fadeStart: 0,
            phase: Math.random() * Math.PI * 2,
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
        this.spawnSparks(s.rope.x[i], s.rope.y[i], [s.colorA, s.colorB, '#ffffff'], 12, 380);
        playPluck(s.finger + s.rank * 5);
    }

    drop(s, now) {
        s.state = 'dropped';
        s.fadeStart = now;
        s.rope.stiffness = 0.2;
    }

    // ---- sparks ------------------------------------------------------------

    spawnSparks(x, y, colors, count, speed) {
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
                color: colors[i % colors.length],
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

        // A hand left the frame: let go of that end and let the string fall away.
        for (const s of this.strings) {
            if (s.state !== 'attached') continue;
            const a = byId.get(s.handA);
            const b = byId.get(s.handB);
            if (a && b) continue;
            if (!a) s.rope.release('start');
            if (!b) s.rope.release('end');
            this.drop(s, now);
        }
        if (this.pair && !(byId.has(this.pair.left) && byId.has(this.pair.right))) this.pair = null;

        // Index fingertips touching: spin (or re-spin) the strings.
        if (hands.length >= 2) {
            const [left, right] = [...hands].sort((a, b) => a.points[0].x - b.points[0].x);
            if (distance(left.points[8], right.points[8]) < this.weaveDistance) this.weave(left, right, now);
        }

        let peak = 0;
        for (const s of this.strings) {
            const a = byId.get(s.handA);
            const b = byId.get(s.handB);
            if (a && s.rope.pinStart) s.rope.setStart(a.points[s.ja]);
            if (b && s.rope.pinEnd) s.rope.setEnd(b.points[s.jb]);
            s.rope.simulate(dt);

            if (s.state === 'attached') {
                const d = s.rope.endpointDistance;
                s.tension = clamp01((d - s.rope.restLength) / (s.snapLength - s.rope.restLength));
                peak = Math.max(peak, s.tension);
                if (d > s.snapLength) this.snap(s, now);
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

        const sides = this.paletteFor(hands);
        for (const hand of hands) {
            const palette = sides.get(hand.id);
            hand.points.forEach((p, i) => {
                const finger = FINGER_OF[i];
                const isTip = FINGERTIPS.includes(i);
                drawGlow(ctx, finger < 0 ? palette[2] : palette[finger], p.x, p.y, isTip ? 13 : 8);
            });
        }

        for (const p of this.sparks) drawGlow(ctx, p.color, p.x, p.y, 2 + 5 * p.life);
        ctx.restore();

        this.drawCaption(ctx, frame);
    }

    drawString(ctx, s, now) {
        const fade = s.state === 'attached' ? 1 : 1 - (now - s.fadeStart) / FADE_MS;
        if (fade <= 0) return;

        const r = s.rope;
        const last = r.count - 1;
        const path = ropePath(r);
        const t = s.tension;
        const shimmer = 0.82 + 0.18 * Math.sin(now * 0.006 + s.phase);

        let paint = s.colorA;
        if (Math.hypot(r.x[last] - r.x[0], r.y[last] - r.y[0]) > 1) {
            paint = ctx.createLinearGradient(r.x[0], r.y[0], r.x[last], r.y[last]);
            paint.addColorStop(0, s.colorA);
            paint.addColorStop(1, s.colorB);
        }
        ctx.strokeStyle = paint;

        // Additive blending stacks overlapping strands, so each one stays fairly
        // dim on its own; bundles still glow where they cross.

        // Soft glow. Strings get thinner and brighter as they stretch.
        ctx.globalAlpha = fade * s.weight * (0.08 + 0.14 * t);
        ctx.lineWidth = s.width * 3.4 * (1 - 0.45 * t);
        ctx.stroke(path);

        // Core.
        ctx.globalAlpha = fade * s.weight * (0.42 + 0.3 * t) * shimmer;
        ctx.lineWidth = s.width * (1 - 0.5 * t) + 0.3;
        ctx.stroke(path);

        // White-hot center when close to breaking.
        if (t > 0.6) {
            ctx.strokeStyle = '#ffffff';
            ctx.globalAlpha = fade * s.weight * (t - 0.6) * 1.5;
            ctx.lineWidth = 0.6;
            ctx.stroke(path);
        }
    }

    paletteFor(hands) {
        const sides = new Map();
        if (this.pair) {
            sides.set(this.pair.left, PALETTE.left);
            sides.set(this.pair.right, PALETTE.right);
        }
        const rest = hands.filter((h) => !sides.has(h.id)).sort((a, b) => a.points[0].x - b.points[0].x);
        if (rest.length === 2) {
            sides.set(rest[0].id, PALETTE.left);
            sides.set(rest[1].id, PALETTE.right);
        } else if (rest.length === 1) {
            const h = rest[0];
            const taken = [...sides.values()];
            const side = taken.includes(PALETTE.left) ? PALETTE.right
                : taken.includes(PALETTE.right) ? PALETTE.left
                    : h.points[0].x < this.width / 2 ? PALETTE.left : PALETTE.right;
            sides.set(h.id, side);
        }
        return sides;
    }

    hint(frame) {
        if (!frame.tracking) return 'Turn on the camera to play';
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
        if (hint) {
            ctx.font = '500 17px system-ui, -apple-system, "Segoe UI", sans-serif';
            ctx.fillStyle = 'rgba(255, 255, 255, 0.94)';
            ctx.shadowColor = 'rgba(0, 0, 0, 0.7)';
            ctx.shadowBlur = 10;
            ctx.fillText(hint, width / 2, height - 64);
        }
        ctx.shadowBlur = 0;
        ctx.font = '600 11px ui-monospace, "Cascadia Mono", Consolas, monospace';
        if ('letterSpacing' in ctx) ctx.letterSpacing = '3px';
        ctx.fillStyle = 'rgba(190, 230, 255, 0.6)';
        ctx.fillText(CAPTION, width / 2, height - 30);
        ctx.restore();
    }
}
