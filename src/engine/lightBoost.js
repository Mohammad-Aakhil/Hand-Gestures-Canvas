// Helps the hand tracker in poor light. When the camera probe says the picture
// is dim or backlit (a bright window behind you), we hand MediaPipe a brightened
// copy of the frame instead of the raw video. Shadowed hands that still have
// some detail become readable again. In good light the video goes through
// untouched, so this costs nothing.

/** Brightening per lighting state. Backlit keeps a little headroom for the window. */
const BOOST = { dark: 'brightness(2)', backlit: 'brightness(1.7)' };
/** The tracker downsizes to ~224 px internally; 640 wide keeps the copy cheap. */
const MAX_WIDTH = 640;

export function createLightBoost() {
    let canvas = null;
    let ctx = null;
    let supported = true;

    /** @returns the image the tracker should read this frame (the video, or a brightened canvas). */
    return function boost(video, lighting) {
        const filter = BOOST[lighting];
        if (!filter || !supported) return video;

        if (!canvas) {
            canvas = document.createElement('canvas');
            ctx = canvas.getContext('2d');
            // Without canvas filters (older Safari) there's nothing to gain.
            supported = Boolean(ctx) && 'filter' in ctx;
            if (!supported) return video;
        }

        const scale = Math.min(1, MAX_WIDTH / video.videoWidth);
        const w = Math.round(video.videoWidth * scale);
        const h = Math.round(video.videoHeight * scale);
        if (canvas.width !== w || canvas.height !== h) {
            canvas.width = w;
            canvas.height = h;
        }
        ctx.filter = filter;
        ctx.drawImage(video, 0, 0, w, h);
        return canvas;
    };
}
