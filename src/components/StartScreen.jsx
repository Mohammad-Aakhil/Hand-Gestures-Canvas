import { Camera } from 'lucide-react';
import { cameraErrorMessage } from './cameraMessages.js';

export default function StartScreen({ status, error, onStart, onSkip }) {
    const starting = status === 'starting';
    const message = status === 'error' ? cameraErrorMessage(error) : null;

    return (
        <div className="start-screen">
            <div className="start-card">
                <p className="eyebrow">Hand-tracking playground</p>
                <h1>Air Canvas</h1>
                <p className="lede">Draw in the air and play with light. Just your hands and a webcam.</p>

                {message && <p className="start-error" role="alert">{message}</p>}

                <button type="button" className="primary-button" onClick={onStart} disabled={starting}>
                    <Camera size={19} strokeWidth={2} />
                    {starting ? 'Starting camera…' : status === 'error' ? 'Try again' : 'Turn on camera'}
                </button>

                <button type="button" className="text-button" onClick={onSkip}>
                    Continue without camera
                </button>

                <p className="fine-print">Everything runs in your browser. Your video never leaves this device.</p>
            </div>
        </div>
    );
}
