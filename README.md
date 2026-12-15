# Air Canvas

Draw in the air and play with light using your hands and a webcam. Hand tracking runs fully in the browser with [MediaPipe Hand Landmarker](https://ai.google.dev/edge/mediapipe/solutions/vision/hand_landmarker); no video leaves your device.

**Modes**

- **Draw**: point with your index finger to draw neon strokes. Open your hand to lift the pen. Pinch over a button to press it. Pen, circle, rectangle and eraser tools, colors, sizes, undo, clear and save as PNG. The mouse works too.
  Keyboard: `P` pen · `O` circle · `R` rectangle · `E` eraser · `Z` / `Ctrl+Z` undo · `C` clear.
- **Elastic Strings**: raise both hands and touch your index fingertips together to spin glowing strings between your fingers. Pull apart to stretch them; too far and they snap one by one.

## Run it

```bash
npm install
npm run dev
```

Open the URL it prints (the camera needs `localhost` or `https://`) and click **Turn on camera**.

| Command | What it does |
| --- | --- |
| `npm run dev` | Dev server with hot reload |
| `npm run build` | Production build into `dist/` |
| `npm run preview` | Serve the production build |
| `npm test` | Unit tests (gestures, smoothing, rope physics, …) |
| `npm run lint` | ESLint |

**No webcam handy?** In dev, open `http://localhost:5173/?demo` to drive every mode with animated synthetic hands.

## How it works

```
camera ─► HandLandmarker ─► HandModel ─► HandPointer ─► active effect ─► canvas
          (tasks-vision)    smoothing,    pinch-to-click    update(frame)
                            identity,     on DOM buttons    render(ctx)
                            poses
```

- `src/tracking/`: camera + model startup (`handTracker.js`), One Euro smoothing, stable hand identity across frames, and pose detection (point / open / pinch / fist) with hysteresis so gestures don't flicker.
- `src/engine/`: one `requestAnimationFrame` loop that runs outside React (`useHandEngine.js`), the hand pointer that lets a pinch click any element marked `data-hand-target`, and shared drawing helpers.
- `src/effects/`: one folder per mode. Register new ones in `src/effects/index.js`.
- `src/components/`: React UI only (top bar, toolbar, start screen, help).

The hand model (`public/models/hand_landmarker.task`) and the MediaPipe WASM runtime are served by the app itself, so nothing loads from a CDN at runtime. The runtime comes straight from the installed npm package (see the `mediapipe-wasm` plugin in `vite.config.js`), which keeps its version in step with the JS API.

## Adding an effect

```js
export class MyEffect {
  id = 'mine';
  cursor = 'ui';                    // fingertip cursor: 'always' | 'ui' | 'none'
  resize(width, height, dpr) {}
  update(frame) {}                  // frame.hands[i].points: 21 landmarks in screen px
  render(ctx, frame) {}             // frame.pointer: primary fingertip, pose, overUI
}
```

Add it to `EFFECTS` in `src/effects/index.js` with a name, a camera `backdrop` brightness and a few lines of help text.
