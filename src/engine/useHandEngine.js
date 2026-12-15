import { useCallback, useEffect, useRef, useState } from 'react';
import { HandModel } from '../tracking/HandModel.js';
import { coverTransform, toScreen } from '../tracking/coords.js';
import { openCamera, startTracking, stopStream } from '../tracking/handTracker.js';
import { HandPointer } from './handPointer.js';
import { drawPointer } from './drawHands.js';
import { demoDetections } from './demoHands.js';
import { drawDotGrid } from './dotGrid.js';
import { createCameraProbe } from './cameraProbe.js';
import { createLightBoost } from './lightBoost.js';

/** How long hands may go unfound before we offer a tip (ms). */
const TIP_DELAY_MS = { 1: 3000, 2: 4500 };

/**
 * Runs the whole frame loop outside React: read the camera, track hands,
 * then let the active effect update and draw. React only renders the UI.
 *
 * An effect is a plain object with:
 *   update(frame), render(ctx, frame)
 *   resize?(width, height, dpr), activate?(), deactivate?()
 *   onPointerDown/Move/Up?(x, y)   mouse/touch input
 *   cursor?: 'always' | 'ui' | 'none',  cursorColor?: string
 *   handsNeeded?: 1 | 2   (for the "can't find your hands" tip, default 1)
 *
 * Returns:
 *   status  'idle' | 'starting' | 'running' | 'error'   (the startup process)
 *   camera  'off' | 'live' | 'blank'   (is there actually a picture? 'blank' = covered or switched off)
 *   tip     null | 'backlit' | 'dark' | 'no-hands' | 'one-hand'   (why hands aren't being found)
 *   hasStarted  true once the camera has worked at least once
 *
 * With `demo: true`, synthetic hands replace the camera (dev only, `?demo`).
 */
export function useHandEngine({ videoRef, canvasRef, effectRef, demo = false }) {
    const [status, setStatus] = useState('idle');
    const [error, setError] = useState(null);
    const [camera, setCamera] = useState('off');
    const [tip, setTip] = useState(null);
    const [hasStarted, setHasStarted] = useState(false);
    const runtime = useRef({ landmarker: null, stream: null, starting: false, disposed: false });

    useEffect(() => {
        const rt = runtime.current;
        rt.disposed = false;
        const model = new HandModel();
        const pointer = new HandPointer();
        const probeCamera = createCameraProbe();
        const boostLight = createLightBoost();
        let raf = 0;
        let last = performance.now();
        let lastVideoTime = -1;
        let activeEffect = null;
        let size = { width: 0, height: 0, dpr: 0 };
        let warnedDetectError = false;
        let cameraState = 'off';
        let lighting = 'ok';
        let tipState = null;
        let lookingSince = null; // when we started waiting for enough hands
        let foundHands = false; // have we seen enough hands since the camera went live?
        let mouse = null;
        const onMouseMove = (e) => {
            mouse = { x: e.clientX, y: e.clientY };
        };
        const onMouseLeave = () => {
            mouse = null;
        };
        window.addEventListener('pointermove', onMouseMove);
        document.addEventListener('pointerleave', onMouseLeave);

        const loop = (now) => {
            raf = requestAnimationFrame(loop);
            const canvas = canvasRef.current;
            const video = videoRef.current;
            const effect = effectRef.current;
            if (!canvas || !effect) return;

            const dt = Math.min((now - last) / 1000, 0.05);
            last = now;

            const width = window.innerWidth;
            const height = window.innerHeight;
            const dpr = Math.min(window.devicePixelRatio || 1, 2);
            const resized = width !== size.width || height !== size.height || dpr !== size.dpr;
            if (resized) {
                canvas.width = Math.round(width * dpr);
                canvas.height = Math.round(height * dpr);
                size = { width, height, dpr };
            }
            if (effect !== activeEffect) {
                activeEffect?.deactivate?.();
                activeEffect = effect;
                effect.resize?.(width, height, dpr);
                effect.activate?.();
                lookingSince = null; // a new effect may need a different number of hands
                foundHands = false;
            } else if (resized) {
                effect.resize?.(width, height, dpr);
            }

            // Is the camera really showing something? Report changes to React.
            const probed = probeCamera(rt.stream, video, now);
            let nextCamera = probed.camera;
            lighting = probed.lighting;
            if (nextCamera === 'ended') {
                // Unplugged or taken by another app: stop it so it can be turned on again.
                stopStream(rt.stream);
                rt.stream = null;
                if (video) video.srcObject = null;
                nextCamera = 'off';
                setStatus('idle');
            }
            if (nextCamera !== cameraState) {
                cameraState = nextCamera;
                setCamera(nextCamera);
            }

            const landmarker = rt.landmarker;
            if (demo) {
                model.update(demoDetections(now, width, height, effect.id), now);
            } else if (landmarker && rt.stream && video && video.readyState >= 2 && video.currentTime !== lastVideoTime) {
                lastVideoTime = video.currentTime;
                try {
                    // In dim or backlit rooms the tracker reads a brightened copy of the frame.
                    const result = landmarker.detectForVideo(boostLight(video, lighting), now);
                    const t = coverTransform(video.videoWidth, video.videoHeight, width, height);
                    const detections = result.landmarks.map((points, i) => ({
                        points: points.map((p) => toScreen(p, t)),
                        handedness: result.handedness?.[i]?.[0]?.categoryName,
                    }));
                    model.update(detections, now);
                } catch (err) {
                    if (!warnedDetectError) console.error('Hand detection failed:', err);
                    warnedDetectError = true;
                }
            }
            model.tick(dt, now);

            // Hands not showing up? Work out a helpful tip instead of leaving people guessing.
            // The clock is read after detection, so a slow first frame (model warm-up) doesn't count.
            const clock = performance.now();
            let nextTip = null;
            if (!demo && landmarker && cameraState === 'live') {
                const needed = effect.handsNeeded ?? 1;
                if (model.hands.length >= needed) {
                    lookingSince = null;
                    foundHands = true;
                } else {
                    lookingSince ??= clock;
                    if (clock - lookingSince > (TIP_DELAY_MS[needed] ?? 3000)) {
                        if (lighting !== 'ok') nextTip = lighting;
                        // Only nag about posture until hands have worked once; after that
                        // people may simply have put their hands down.
                        else if (!foundHands) nextTip = needed >= 2 && model.hands.length === 1 ? 'one-hand' : 'no-hands';
                    }
                }
            } else {
                lookingSince = null;
                foundHands = false;
            }
            if (nextTip !== tipState) {
                tipState = nextTip;
                setTip(nextTip);
            }

            const frame = {
                now,
                time: now / 1000,
                dt,
                width,
                height,
                dpr,
                hands: model.hands,
                pointer: pointer.update(model.hands, now),
                tracking: Boolean(landmarker && rt.stream) || demo,
                camera: cameraState,
                tip: tipState,
            };

            const ctx = canvas.getContext('2d');
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
            ctx.clearRect(0, 0, width, height);
            // No camera picture to show: draw the dot-matrix backdrop instead.
            if (cameraState !== 'live') {
                const focus = frame.pointer.visible ? frame.pointer : mouse;
                drawDotGrid(ctx, width, height, dpr, focus);
            }
            effect.update(frame);
            effect.render(ctx, frame);
            drawPointer(ctx, frame.pointer, { mode: effect.cursor ?? 'always', color: effect.cursorColor });
        };
        raf = requestAnimationFrame(loop);

        return () => {
            rt.disposed = true;
            cancelAnimationFrame(raf);
            window.removeEventListener('pointermove', onMouseMove);
            document.removeEventListener('pointerleave', onMouseLeave);
            activeEffect?.deactivate?.();
            pointer.dispose();
            rt.landmarker?.close();
            stopStream(rt.stream);
            rt.landmarker = null;
            rt.stream = null;
        };
    }, [canvasRef, videoRef, effectRef, demo]);

    const start = useCallback(async () => {
        const rt = runtime.current;
        if (rt.starting || rt.stream) return;
        rt.starting = true;
        setStatus('starting');
        setError(null);
        try {
            let { landmarker } = rt;
            let stream;
            if (landmarker) {
                // The model is already loaded; only the camera needs reopening.
                stream = await openCamera(videoRef.current);
            } else {
                ({ stream, landmarker } = await startTracking(videoRef.current));
            }
            if (rt.disposed) {
                landmarker.close();
                stopStream(stream);
                return;
            }
            rt.stream = stream;
            rt.landmarker = landmarker;
            setStatus('running');
            setHasStarted(true);
        } catch (err) {
            console.error('Could not start hand tracking:', err);
            if (!rt.disposed) {
                setError(err);
                setStatus('error');
            }
        } finally {
            rt.starting = false;
        }
    }, [videoRef]);

    return { status, error, camera, tip, hasStarted, start };
}
