import { useCallback, useEffect, useRef, useState } from 'react';
import { Camera, CircleQuestionMark, Volume2, VolumeX } from 'lucide-react';
import { EFFECTS } from './effects/index.js';
import { useHandEngine } from './engine/useHandEngine.js';
import { setMuted, unlockAudio } from './lib/sound.js';
import DrawingToolbar from './components/DrawingToolbar.jsx';
import HelpPanel from './components/HelpPanel.jsx';
import IconButton from './components/IconButton.jsx';
import StartScreen from './components/StartScreen.jsx';

// Dev only: `?demo` drives the effects with synthetic hands instead of a camera.
const DEMO = import.meta.env.DEV && new URLSearchParams(window.location.search).has('demo');

export default function App() {
    const videoRef = useRef(null);
    const canvasRef = useRef(null);
    // One instance per effect, kept alive so a drawing survives switching modes.
    const [instances] = useState(() => Object.fromEntries(EFFECTS.map((e) => [e.id, e.create()])));
    const [modeId, setModeId] = useState('draw');
    const [showHelp, setShowHelp] = useState(false);
    const [skippedCamera, setSkippedCamera] = useState(false);
    const [muted, setMutedState] = useState(false);

    const entry = EFFECTS.find((e) => e.id === modeId);
    const effect = instances[modeId];
    const effectRef = useRef(effect);
    useEffect(() => {
        effectRef.current = effect;
    }, [effect]);

    const { status, error, start } = useHandEngine({ videoRef, canvasRef, effectRef, demo: DEMO });

    const startCamera = useCallback(() => {
        unlockAudio();
        start();
    }, [start]);
    const closeHelp = useCallback(() => setShowHelp(false), []);
    const toggleMute = () => {
        setMuted(!muted);
        setMutedState(!muted);
    };

    const onPointerDown = (e) => {
        if (e.button !== 0 || !effect.onPointerDown) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        effect.onPointerDown(e.clientX, e.clientY);
    };
    const onPointerMove = (e) => effect.onPointerMove?.(e.clientX, e.clientY);
    const onPointerUp = (e) => effect.onPointerUp?.(e.clientX, e.clientY);

    const running = status === 'running' || DEMO;

    return (
        <div className="app">
            <video
                ref={videoRef}
                className={`backdrop${running ? ' is-live' : ''}`}
                style={{ '--backdrop': entry.backdrop }}
                playsInline
                muted
            />
            <canvas
                ref={canvasRef}
                className="stage"
                onPointerDown={onPointerDown}
                onPointerMove={onPointerMove}
                onPointerUp={onPointerUp}
                onPointerCancel={onPointerUp}
            />

            <div className="ui-layer">
                <header className="topbar">
                    <nav className="mode-switch glass" data-hand-zone aria-label="Modes">
                        {EFFECTS.map((e) => (
                            <button
                                key={e.id}
                                type="button"
                                className={`mode-button${e.id === modeId ? ' is-active' : ''}`}
                                aria-pressed={e.id === modeId}
                                data-hand-target
                                onClick={() => setModeId(e.id)}
                            >
                                {e.name}
                            </button>
                        ))}
                    </nav>

                    {modeId === 'draw' && <DrawingToolbar effect={instances.draw} />}

                    <div className="topbar-actions glass" data-hand-zone>
                        {!running && skippedCamera && (
                            <IconButton icon={Camera} label="Turn on camera" onClick={startCamera} />
                        )}
                        <IconButton
                            icon={muted ? VolumeX : Volume2}
                            label={muted ? 'Unmute sounds' : 'Mute sounds'}
                            onClick={toggleMute}
                        />
                        <IconButton icon={CircleQuestionMark} label="How to play" onClick={() => setShowHelp(true)} />
                    </div>
                </header>

                {modeId === 'draw' && (
                    <p className="gesture-hint">
                        {running
                            ? 'Point to draw  ·  Open hand to lift the pen  ·  Pinch to press buttons'
                            : 'Drawing with the mouse. Turn on the camera to draw with your hand.'}
                    </p>
                )}
            </div>

            {showHelp && <HelpPanel effect={entry} onClose={closeHelp} />}

            {!running && !skippedCamera && (
                <StartScreen
                    status={status}
                    error={error}
                    onStart={startCamera}
                    onSkip={() => setSkippedCamera(true)}
                />
            )}
        </div>
    );
}
