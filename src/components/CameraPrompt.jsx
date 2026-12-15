import { Camera, CameraOff } from 'lucide-react';
import { cameraErrorMessage } from './cameraMessages.js';

/**
 * Shown over an effect that can't work without the camera (Elastic Strings).
 * `camera` is 'off' (not started) or 'blank' (on, but covered or switched off).
 */
export default function CameraPrompt({ effectName, reason, status, camera, error, onStart }) {
    const blank = camera === 'blank';
    const starting = status === 'starting';

    return (
        <div className="camera-prompt glass" data-hand-zone role="status">
            <span className="camera-prompt-icon" aria-hidden="true">
                {blank ? <CameraOff size={26} strokeWidth={1.75} /> : <Camera size={26} strokeWidth={1.75} />}
            </span>

            {blank ? (
                <>
                    <h2>Your camera picture is black</h2>
                    <p>
                        The camera is on but can&apos;t see anything. Open the lens cover or switch the camera
                        on, and {effectName} will start by itself.
                    </p>
                </>
            ) : (
                <>
                    <h2>{effectName} needs your camera</h2>
                    <p>{reason} Your video never leaves this device.</p>
                    {status === 'error' && <p className="camera-prompt-error" role="alert">{cameraErrorMessage(error)}</p>}
                    <button type="button" className="primary-button" onClick={onStart} disabled={starting} data-hand-target>
                        <Camera size={19} strokeWidth={2} />
                        {starting ? 'Starting camera…' : status === 'error' ? 'Try again' : 'Turn on camera'}
                    </button>
                </>
            )}
        </div>
    );
}
