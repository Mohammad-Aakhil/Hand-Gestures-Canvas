// A Verlet-integrated rope. Points carry momentum, so strings wobble when your
// hands move, sag under gravity when your hands come together, and pull taut
// when you stretch them. Segments only resist stretching (never compression),
// which is what makes them read as string rather than a stick.

export const SIM_STEP = 1 / 120;
const MAX_STEPS_PER_FRAME = 8;
/** Per-step speed cap (px). Stops a sudden tracking jump from exploding the rope. */
const MAX_MOVE = 60;

export class Rope {
    constructor(start, end, {
        segments = 14,
        gravity = 700,
        damping = 0.985,
        stiffness = 0.5,
        iterations = 6,
    } = {}) {
        this.segments = segments;
        this.count = segments + 1;
        this.x = new Float32Array(this.count);
        this.y = new Float32Array(this.count);
        this.px = new Float32Array(this.count);
        this.py = new Float32Array(this.count);
        for (let i = 0; i < this.count; i++) {
            const t = i / segments;
            this.x[i] = this.px[i] = start.x + (end.x - start.x) * t;
            this.y[i] = this.py[i] = start.y + (end.y - start.y) * t;
        }

        this.restLength = Math.max(Math.hypot(end.x - start.x, end.y - start.y), 20);
        this.segmentRest = this.restLength / segments;
        this.gravity = gravity;
        this.damping = damping;
        this.stiffness = stiffness;
        this.iterations = iterations;
        this.pinStart = true;
        this.pinEnd = true;
        /** Index of the segment that has been cut (-1 = intact). */
        this.cut = -1;
        this.accumulator = 0;
    }

    get endpointDistance() {
        const last = this.count - 1;
        return Math.hypot(this.x[last] - this.x[0], this.y[last] - this.y[0]);
    }

    setStart(p) {
        this.x[0] = this.px[0] = p.x;
        this.y[0] = this.py[0] = p.y;
    }

    setEnd(p) {
        const last = this.count - 1;
        this.x[last] = this.px[last] = p.x;
        this.y[last] = this.py[last] = p.y;
    }

    /** @param {'start'|'end'} which */
    release(which) {
        if (which === 'start') this.pinStart = false;
        else this.pinEnd = false;
    }

    cutAt(segment) {
        this.cut = Math.max(0, Math.min(this.segments - 1, segment));
    }

    isPinned(i) {
        return (i === 0 && this.pinStart) || (i === this.count - 1 && this.pinEnd);
    }

    /** Advance by `dt` seconds using fixed sub-steps, so the feel doesn't depend on frame rate. */
    simulate(dt) {
        this.accumulator = Math.min(this.accumulator + dt, SIM_STEP * MAX_STEPS_PER_FRAME);
        while (this.accumulator >= SIM_STEP) {
            this.step(SIM_STEP);
            this.accumulator -= SIM_STEP;
        }
    }

    step(h) {
        const { x, y, px, py, count } = this;
        const g = this.gravity * h * h;

        for (let i = 0; i < count; i++) {
            if (this.isPinned(i)) continue;
            let vx = (x[i] - px[i]) * this.damping;
            let vy = (y[i] - py[i]) * this.damping;
            const speed = Math.hypot(vx, vy);
            if (speed > MAX_MOVE) {
                vx *= MAX_MOVE / speed;
                vy *= MAX_MOVE / speed;
            }
            px[i] = x[i];
            py[i] = y[i];
            x[i] += vx;
            y[i] += vy + g;
        }

        for (let k = 0; k < this.iterations; k++) {
            for (let s = 0; s < count - 1; s++) {
                if (s === this.cut) continue;
                const i = s;
                const j = s + 1;
                const dx = x[j] - x[i];
                const dy = y[j] - y[i];
                const d = Math.hypot(dx, dy);
                if (d <= this.segmentRest || d === 0) continue;

                const wi = this.isPinned(i) ? 0 : 1;
                const wj = this.isPinned(j) ? 0 : 1;
                const w = wi + wj;
                if (w === 0) continue;

                const correction = ((d - this.segmentRest) / d) * this.stiffness;
                x[i] += dx * correction * (wi / w);
                y[i] += dy * correction * (wi / w);
                x[j] -= dx * correction * (wj / w);
                y[j] -= dy * correction * (wj / w);
            }
        }
    }
}
