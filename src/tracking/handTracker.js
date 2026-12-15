import { FilesetResolver, HandLandmarker } from '@mediapipe/tasks-vision';

// Both are served by this app, not a CDN. The WASM runtime comes from the
// installed npm package (see the mediapipe-wasm plugin in vite.config.js), so
// it always matches the JS version. The model lives in public/models.
const WASM_BASE = `${import.meta.env.BASE_URL}mediapipe/wasm`;
const MODEL_URL = `${import.meta.env.BASE_URL}models/hand_landmarker.task`;

export class TrackerError extends Error {
    /** @param {'insecure'|'unsupported'|'denied'|'nocamera'|'busy'|'model'|'unknown'} kind */
    constructor(kind, message, cause) {
        super(message);
        this.kind = kind;
        this.cause = cause;
    }
}

export async function openCamera(video) {
    if (!window.isSecureContext) {
        throw new TrackerError('insecure', 'Camera needs https:// or localhost');
    }
    if (!navigator.mediaDevices?.getUserMedia) {
        throw new TrackerError('unsupported', 'getUserMedia is not available');
    }

    let stream;
    try {
        stream = await navigator.mediaDevices.getUserMedia({
            audio: false,
            video: {
                facingMode: 'user',
                width: { ideal: 1280 },
                height: { ideal: 720 },
                frameRate: { ideal: 30, max: 60 },
            },
        });
    } catch (err) {
        const kind =
            err?.name === 'NotAllowedError' || err?.name === 'SecurityError' ? 'denied'
                : err?.name === 'NotFoundError' || err?.name === 'OverconstrainedError' ? 'nocamera'
                    : err?.name === 'NotReadableError' || err?.name === 'AbortError' ? 'busy'
                        : 'unknown';
        throw new TrackerError(kind, err?.message ?? 'Could not open camera', err);
    }

    video.srcObject = stream;
    try {
        await video.play();
    } catch (err) {
        stopStream(stream);
        throw new TrackerError('unknown', 'Could not play camera video', err);
    }
    return stream;
}

export function stopStream(stream) {
    stream?.getTracks().forEach((track) => track.stop());
}

export async function createHandLandmarker() {
    let fileset;
    try {
        fileset = await FilesetResolver.forVisionTasks(WASM_BASE);
    } catch (err) {
        throw new TrackerError('model', 'Hand tracking runtime failed to load', err);
    }
    const options = (delegate) => ({
        baseOptions: { modelAssetPath: MODEL_URL, delegate },
        runningMode: 'VIDEO',
        numHands: 2,
        // 0.5 (not higher) so hands in shadow or against a bright window still count.
        minHandDetectionConfidence: 0.5,
        minHandPresenceConfidence: 0.5,
        minTrackingConfidence: 0.5,
    });

    try {
        return await HandLandmarker.createFromOptions(fileset, options('GPU'));
    } catch (gpuError) {
        console.warn('GPU hand tracking unavailable, falling back to CPU.', gpuError);
        try {
            return await HandLandmarker.createFromOptions(fileset, options('CPU'));
        } catch (err) {
            throw new TrackerError('model', 'Hand tracking model failed to load', err);
        }
    }
}

/**
 * Open the camera and load the model in parallel. If either fails, whatever
 * did start is shut down again so nothing keeps running in the background.
 */
export async function startTracking(video) {
    const [camera, model] = await Promise.allSettled([openCamera(video), createHandLandmarker()]);

    if (camera.status === 'fulfilled' && model.status === 'fulfilled') {
        return { stream: camera.value, landmarker: model.value };
    }

    if (camera.status === 'fulfilled') stopStream(camera.value);
    if (model.status === 'fulfilled') model.value.close();
    if (video) video.srcObject = null;

    const reason = camera.status === 'rejected' ? camera.reason : model.reason;
    throw reason instanceof TrackerError ? reason : new TrackerError('unknown', String(reason), reason);
}
