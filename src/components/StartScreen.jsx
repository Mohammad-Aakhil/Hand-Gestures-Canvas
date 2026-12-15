import { Camera, MousePointer2 } from 'lucide-react';

const ERROR_MESSAGES = {
    insecure: 'The camera only works on https:// or localhost. Open the app from one of those.',
    unsupported: "This browser can't use the camera. Try a recent Chrome, Edge or Firefox.",
    denied: "Camera access was blocked. Click the camera icon in your browser's address bar, allow it, then try again.",
    nocamera: 'No camera was found. Plug one in and try again.',
    busy: 'Your camera is being used by another app. Close that app and try again.',
    model: 'The hand-tracking model failed to load. Check your connection and try again.',
    unknown: 'Something went wrong starting the camera. Try again.',
};

export default function StartScreen({ status, error, onStart, onSkip }) {
    const starting = status === 'starting';
    const message = status === 'error' ? ERROR_MESSAGES[error?.kind] ?? ERROR_MESSAGES.unknown : null;

    return (
        <div className="start-screen">
            <div className="start-card glass">
                <p className="eyebrow">Hand-tracking playground</p>
                <h1>Air Canvas</h1>
                <p className="lede">Draw in the air and play with light, using just your hands and a webcam.</p>

                {message && <p className="start-error" role="alert">{message}</p>}

                <button type="button" className="primary-button" onClick={onStart} disabled={starting}>
                    <Camera size={20} />
                    {starting ? 'Starting camera…' : status === 'error' ? 'Try again' : 'Turn on camera'}
                </button>

                {status === 'error' && (
                    <button type="button" className="text-button" onClick={onSkip}>
                        <MousePointer2 size={16} /> Use the mouse instead
                    </button>
                )}

                <p className="fine-print">Everything runs in your browser. Your video never leaves this device.</p>
            </div>
        </div>
    );
}
