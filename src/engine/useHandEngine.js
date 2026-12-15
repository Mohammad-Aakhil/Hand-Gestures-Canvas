import { useCallback, useEffect, useRef, useState } from 'react';
import { HandModel } from '../tracking/HandModel.js';
import { coverTransform, toScreen } from '../tracking/coords.js';
import { startTracking, stopStream } from '../tracking/handTracker.js';
import { HandPointer } from './handPointer.js';
import { drawPointer } from './drawHands.js';
import { demoDetections } from './demoHands.js';

/**
 * Runs the whole frame loop outside React: read the camera, track hands,
 * then let the active effect update and draw. React only renders the UI.
 *
 * An effect is a plain object with:
 *   update(frame), render(ctx, frame)
 *   resize?(width, height, dpr), activate?(), deactivate?()
 *   onPointerDown/Move/Up?(x, y)   mouse/touch input
 *   cursor?: 'always' | 'ui' | 'none',  cursorColor?: string
 *
 * With `demo: true`, synthetic hands replace the camera (dev only, `?demo`).
 */
export function useHandEngine({ videoRef, canvasRef, effectRef, demo = false }) {
    const [status, setStatus] = useState('idle'); // idle | starting | running | error
    const [error, setError] = useState(null);
    const runtime = useRef({ landmarker: null, stream: null, starting: false, disposed: false });

    useEffect(() => {
        const rt = runtime.current;
        rt.disposed = false;
        const model = new HandModel();
        const pointer = new HandPointer();
        let raf = 0;
        let last = performance.now();
        let lastVideoTime = -1;
        let activeEffect = null;
        let size = { width: 0, height: 0, dpr: 0 };
        let warnedDetectError = false;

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
            } else if (resized) {
                effect.resize?.(width, height, dpr);
            }

            const landmarker = rt.landmarker;
            if (demo) {
                model.update(demoDetections(now, width, height, effect.id), now);
            } else if (landmarker && video && video.readyState >= 2 && video.currentTime !== lastVideoTime) {
                lastVideoTime = video.currentTime;
                try {
                    const result = landmarker.detectForVideo(video, now);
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

            const frame = {
                now,
                time: now / 1000,
                dt,
                width,
                height,
                dpr,
                hands: model.hands,
                pointer: pointer.update(model.hands, now),
                tracking: Boolean(landmarker) || demo,
            };

            const ctx = canvas.getContext('2d');
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
            ctx.clearRect(0, 0, width, height);
            effect.update(frame);
            effect.render(ctx, frame);
            drawPointer(ctx, frame.pointer, { mode: effect.cursor ?? 'always', color: effect.cursorColor });
        };
        raf = requestAnimationFrame(loop);

        return () => {
            rt.disposed = true;
            cancelAnimationFrame(raf);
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
        if (rt.starting || rt.landmarker) return;
        rt.starting = true;
        setStatus('starting');
        setError(null);
        try {
            const { stream, landmarker } = await startTracking(videoRef.current);
            if (rt.disposed) {
                landmarker.close();
                stopStream(stream);
                return;
            }
            rt.stream = stream;
            rt.landmarker = landmarker;
            setStatus('running');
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

    return { status, error, start };
}
