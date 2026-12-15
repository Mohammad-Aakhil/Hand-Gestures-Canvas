// One Euro filter (Casiez et al., 2012): heavy smoothing when the signal moves
// slowly (kills jitter), light smoothing when it moves fast (kills lag).

function smoothingFactor(cutoff, dt) {
    const r = 2 * Math.PI * cutoff * dt;
    return r / (r + 1);
}

export class OneEuroFilter {
    /**
     * @param {object} options
     * @param {number} options.minCutoff Hz. Lower = steadier when still, laggier.
     * @param {number} options.beta How quickly the cutoff rises with speed.
     * @param {number} options.dCutoff Hz cutoff used to smooth the speed estimate.
     */
    constructor({ minCutoff = 1.0, beta = 0.0, dCutoff = 1.0 } = {}) {
        this.minCutoff = minCutoff;
        this.beta = beta;
        this.dCutoff = dCutoff;
        this.reset();
    }

    reset() {
        this.value = null;
        this.speed = 0;
        this.time = null;
    }

    /** @param {number} value  @param {number} time seconds */
    filter(value, time) {
        if (this.value === null) {
            this.value = value;
            this.time = time;
            this.speed = 0;
            return value;
        }

        const dt = time - this.time;
        if (dt <= 0) return this.value;
        this.time = time;

        const rawSpeed = (value - this.value) / dt;
        this.speed += smoothingFactor(this.dCutoff, dt) * (rawSpeed - this.speed);

        const cutoff = this.minCutoff + this.beta * Math.abs(this.speed);
        this.value += smoothingFactor(cutoff, dt) * (value - this.value);
        return this.value;
    }
}
