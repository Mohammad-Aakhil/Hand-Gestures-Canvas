// Works out whether the camera is actually showing a usable picture.
// A covered lens, a privacy shutter or a "camera off" key still gives the
// browser a stream, it's just black. A bright window behind you gives a
// picture, but your hands come out as dark silhouettes the tracker can't read.
// We sample a tiny copy of the video a few times a second to tell these apart.

const SAMPLE_EVERY_MS = 400;
const PROBE_WIDTH = 32;
const PROBE_HEIGHT = 18;
/** Brightest pixel (0-255) below this counts as a black frame. */
const DARK_THRESHOLD = 24;
/** Consecutive black samples before we call the camera blank (~1.2 s). */
const DARK_SAMPLES_TO_BLANK = 3;

// Lighting thresholds, on 0-255 luma.
const TOO_DARK_MEAN = 45;
const BLOWN_OUT = 225;
const BACKLIT_BRIGHT_SHARE = 0.12;
const BACKLIT_SUBJECT_MEAN = 80;

/**
 * Classify lighting from RGBA pixel data.
 *  'dark'    the whole picture is dim
 *  'backlit' a big blown-out area (window, lamp) while everything else is dark
 *  'ok'      otherwise
 */
export function classifyLighting(data) {
    let total = 0;
    let bright = 0;
    let restSum = 0;
    const pixels = data.length / 4;
    for (let i = 0; i < data.length; i += 4) {
        const luma = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
        total += luma;
        if (luma >= BLOWN_OUT) bright++;
        else restSum += luma;
    }
    const mean = total / pixels;
    const brightShare = bright / pixels;
    const restMean = bright < pixels ? restSum / (pixels - bright) : 255;

    if (mean < TOO_DARK_MEAN) return 'dark';
    if (brightShare > BACKLIT_BRIGHT_SHARE && restMean < BACKLIT_SUBJECT_MEAN) return 'backlit';
    return 'ok';
}

/**
 * @returns {(stream: MediaStream|null, video: HTMLVideoElement, now: number) =>
 *   { camera: 'off'|'live'|'blank'|'ended', lighting: 'ok'|'dark'|'backlit' }}
 */
export function createCameraProbe() {
    let canvas = null;
    let ctx = null;
    let lastSampleAt = -Infinity;
    let darkSamples = 0;
    let camera = 'off';
    let lighting = 'ok';
    let pendingLighting = 'ok';

    return function probe(stream, video, now) {
        if (!stream) {
            darkSamples = 0;
            camera = 'off';
            lighting = 'ok';
            return { camera, lighting };
        }

        const track = stream.getVideoTracks()[0];
        if (!track || track.readyState === 'ended') return { camera: 'ended', lighting };
        if (track.muted) return { camera: 'blank', lighting };
        if (camera === 'off') camera = 'live'; // a fresh stream: assume a picture until proven black

        if (now - lastSampleAt < SAMPLE_EVERY_MS || !video || video.readyState < 2) return { camera, lighting };
        lastSampleAt = now;

        if (!canvas) {
            canvas = document.createElement('canvas');
            canvas.width = PROBE_WIDTH;
            canvas.height = PROBE_HEIGHT;
            ctx = canvas.getContext('2d', { willReadFrequently: true });
        }
        ctx.drawImage(video, 0, 0, PROBE_WIDTH, PROBE_HEIGHT);
        const data = ctx.getImageData(0, 0, PROBE_WIDTH, PROBE_HEIGHT).data;
        let brightest = 0;
        for (let i = 0; i < data.length; i += 4) {
            brightest = Math.max(brightest, data[i], data[i + 1], data[i + 2]);
        }

        darkSamples = brightest < DARK_THRESHOLD ? darkSamples + 1 : 0;
        camera = darkSamples >= DARK_SAMPLES_TO_BLANK ? 'blank' : 'live';
        // Change the lighting verdict only after two matching samples, so tips don't flicker.
        const seen = camera === 'live' ? classifyLighting(data) : 'ok';
        if (seen === pendingLighting) lighting = seen;
        pendingLighting = seen;
        return { camera, lighting };
    };
}
