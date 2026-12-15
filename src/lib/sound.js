// Tiny synth for feedback sounds. No audio files: everything is generated.
// Browsers only allow audio after a user gesture, so call `unlockAudio()`
// from a click handler (we do it on "Turn on camera").

let ctx = null;
let master = null;
let muted = false;
let lastPluckAt = 0;

export function unlockAudio() {
    if (!ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return;
        ctx = new AudioCtx();
        master = ctx.createGain();
        master.gain.value = 0.3;
        master.connect(ctx.destination);
    }
    if (ctx.state === 'suspended') ctx.resume();
}

export function setMuted(value) {
    muted = value;
}

function tone(freq, { type = 'triangle', gain = 0.2, decay = 0.5, delay = 0 } = {}) {
    if (!ctx || muted) return;
    const t = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const env = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq * 1.015, t);
    osc.frequency.exponentialRampToValueAtTime(freq, t + 0.04);
    env.gain.setValueAtTime(0.0001, t);
    env.gain.exponentialRampToValueAtTime(gain, t + 0.006);
    env.gain.exponentialRampToValueAtTime(0.0001, t + decay);
    osc.connect(env).connect(master);
    osc.start(t);
    osc.stop(t + decay + 0.05);
}

// Pentatonic, so any combination of notes sounds pleasant together.
const PENTATONIC = [0, 2, 4, 7, 9];

export function noteFrequency(step, base = 220) {
    const octave = Math.floor(step / PENTATONIC.length);
    const semitone = PENTATONIC[step % PENTATONIC.length] + octave * 12;
    return base * 2 ** (semitone / 12);
}

/** A plucked string. Rate-limited so a burst of snaps doesn't turn into noise. */
export function playPluck(step) {
    if (!ctx) return;
    const now = performance.now();
    if (now - lastPluckAt < 35) return;
    lastPluckAt = now;
    tone(noteFrequency(step), { gain: 0.16, decay: 0.7 });
    tone(noteFrequency(step) * 2, { type: 'sine', gain: 0.05, decay: 0.35 });
}

export function playWeave() {
    [0, 2, 4, 6].forEach((step, i) =>
        tone(noteFrequency(step, 330), { type: 'sine', gain: 0.07, decay: 0.9, delay: i * 0.05 }),
    );
}

export function playTick() {
    tone(1400, { type: 'sine', gain: 0.05, decay: 0.08 });
}
