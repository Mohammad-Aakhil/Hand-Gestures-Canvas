import { drawSkeleton } from '../../engine/drawHands.js';
import { drawStroke, eraserRadius, isMeaningful, MIN_POINT_STEP, strokeHit, trimTrail } from './strokes.js';

// Apple's dark-mode system colors: white, blue, green, yellow, orange, pink.
export const BRUSH_COLORS = ['#f5f5f7', '#0a84ff', '#30d158', '#ffd60a', '#ff9f0a', '#ff375f'];
export const BRUSH_SIZES = [
    { id: 'small', label: 'Thin', value: 4 },
    { id: 'medium', label: 'Medium', value: 8 },
    { id: 'large', label: 'Thick', value: 16 },
];

const EXPORT_BACKGROUND = '#000000';

/**
 * Air drawing. Point your index finger to draw; any other hand shape lifts
 * the pen. The mouse works too. Exposes a tiny store (subscribe/getSnapshot)
 * so the React toolbar can show the current settings.
 *
 * Strokes are kept as vectors, and every change is an undoable history entry:
 *   { type: 'add', stroke } | { type: 'erase', removed: [{ stroke, index }] } | { type: 'clear', strokes }
 */
export class DrawingEffect {
    id = 'draw';
    cursor = 'always';

    constructor() {
        this.state = { tool: 'pen', color: BRUSH_COLORS[0], size: 8, canUndo: false, isEmpty: true };
        this.listeners = new Set();
        this.strokes = [];
        this.history = [];
        this.active = null; // stroke being drawn
        this.erasing = null; // eraser drag in progress
        this.mouse = null; // last mouse position, for the eraser outline
        this.layer = document.createElement('canvas');
        this.width = 0;
        this.height = 0;
        this.dpr = 1;
    }

    get cursorColor() {
        return this.state.tool === 'eraser' ? '#ffffff' : this.state.color;
    }

    get busy() {
        return Boolean(this.active || this.erasing);
    }

    // ---- store for React -------------------------------------------------

    subscribe = (listener) => {
        this.listeners.add(listener);
        return () => this.listeners.delete(listener);
    };

    getSnapshot = () => this.state;

    setState(patch) {
        this.state = { ...this.state, ...patch };
        this.listeners.forEach((l) => l());
    }

    setTool = (tool) => this.setState({ tool });
    setColor = (color) => this.setState({ color, tool: this.state.tool === 'eraser' ? 'pen' : this.state.tool });
    setSize = (size) => this.setState({ size });

    undo = () => {
        if (this.busy) return;
        const entry = this.history.pop();
        if (!entry) return;

        if (entry.type === 'add') {
            this.strokes.splice(this.strokes.lastIndexOf(entry.stroke), 1);
        } else if (entry.type === 'erase') {
            // Put strokes back in reverse order so each lands at its original index.
            for (const { stroke, index } of [...entry.removed].reverse()) this.strokes.splice(index, 0, stroke);
        } else if (entry.type === 'clear') {
            this.strokes = entry.strokes;
        }
        this.redrawLayer();
        this.syncHistory();
    };

    /** Clearing is undoable, since a stray pinch on the button is easy to do. */
    clear = () => {
        if (this.busy || this.strokes.length === 0) return;
        this.history.push({ type: 'clear', strokes: this.strokes });
        this.strokes = [];
        this.redrawLayer();
        this.syncHistory();
    };

    save = () => {
        const out = document.createElement('canvas');
        out.width = this.layer.width;
        out.height = this.layer.height;
        const ctx = out.getContext('2d');
        ctx.fillStyle = EXPORT_BACKGROUND;
        ctx.fillRect(0, 0, out.width, out.height);
        ctx.drawImage(this.layer, 0, 0);
        out.toBlob((blob) => {
            if (!blob) return;
            const url = URL.createObjectURL(blob);
            const link = document.createElement('a');
            link.href = url;
            link.download = `air-drawing-${new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-')}.png`;
            link.click();
            setTimeout(() => URL.revokeObjectURL(url), 1000);
        }, 'image/png');
    };

    syncHistory() {
        this.setState({ canUndo: this.history.length > 0, isEmpty: this.strokes.length === 0 });
    }

    // ---- input (shared by hand and mouse) ----------------------------------

    begin(x, y, source, t) {
        if (this.state.tool === 'eraser') {
            this.erasing = { source, last: { x, y }, removed: [] };
            this.eraseAt(x, y);
            return;
        }
        const { tool, color, size } = this.state;
        const start = { x, y, t };
        this.active = { tool, color, size, source, points: tool === 'pen' ? [start] : [start, { ...start }] };
    }

    extend(x, y, t) {
        if (this.erasing) {
            this.eraseAlong(x, y);
            return;
        }
        const s = this.active;
        if (s.tool === 'pen') {
            const last = s.points[s.points.length - 1];
            if (Math.hypot(x - last.x, y - last.y) >= MIN_POINT_STEP) s.points.push({ x, y, t });
        } else {
            s.points[1] = { x, y, t };
        }
    }

    end(t) {
        if (this.erasing) {
            const { removed } = this.erasing;
            this.erasing = null;
            if (removed.length > 0) {
                this.history.push({ type: 'erase', removed });
                this.syncHistory();
            }
            return;
        }

        const s = this.active;
        this.active = null;
        if (s.tool === 'pen' && s.source === 'hand') s.points = trimTrail(s.points, t);
        if (!isMeaningful(s)) return;

        this.strokes.push(s);
        this.history.push({ type: 'add', stroke: s });
        drawStroke(this.layerContext(), s, this.dpr);
        this.syncHistory();
    }

    activeSource() {
        return this.active?.source ?? this.erasing?.source ?? null;
    }

    // ---- eraser ----------------------------------------------------------

    /** Sample along the movement so a fast swipe can't skip over a thin stroke. */
    eraseAlong(x, y) {
        const { last } = this.erasing;
        const step = eraserRadius(this.state.size) / 2;
        const n = Math.max(1, Math.ceil(Math.hypot(x - last.x, y - last.y) / step));
        for (let i = 1; i <= n; i++) {
            this.eraseAt(last.x + ((x - last.x) * i) / n, last.y + ((y - last.y) * i) / n);
        }
        this.erasing.last = { x, y };
    }

    eraseAt(x, y) {
        const radius = eraserRadius(this.state.size);
        let changed = false;
        for (let i = this.strokes.length - 1; i >= 0; i--) {
            if (!strokeHit(this.strokes[i], x, y, radius)) continue;
            this.erasing.removed.push({ stroke: this.strokes[i], index: i });
            this.strokes.splice(i, 1);
            changed = true;
        }
        if (changed) {
            this.redrawLayer();
            this.setState({ isEmpty: this.strokes.length === 0 });
        }
    }

    // ---- layer -----------------------------------------------------------

    layerContext() {
        const ctx = this.layer.getContext('2d');
        ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
        return ctx;
    }

    redrawLayer() {
        const ctx = this.layerContext();
        ctx.clearRect(0, 0, this.width, this.height);
        for (const s of this.strokes) drawStroke(ctx, s, this.dpr);
    }

    // ---- engine hooks ----------------------------------------------------

    resize(width, height, dpr) {
        this.width = width;
        this.height = height;
        this.dpr = dpr;
        this.layer.width = Math.round(width * dpr);
        this.layer.height = Math.round(height * dpr);
        this.redrawLayer();
    }

    deactivate() {
        if (this.busy) this.end(performance.now());
    }

    onPointerDown(x, y) {
        if (this.busy) return;
        this.begin(x, y, 'mouse', performance.now());
    }

    onPointerMove(x, y) {
        this.mouse = { x, y };
        if (this.activeSource() === 'mouse') this.extend(x, y, performance.now());
    }

    onPointerUp() {
        if (this.activeSource() === 'mouse') this.end(performance.now());
    }

    update(frame) {
        if (this.activeSource() === 'mouse') return;
        const p = frame.pointer;
        const wantsToDraw = p.visible && p.pose === 'point' && !p.overUI;

        if (wantsToDraw) {
            if (this.busy) this.extend(p.x, p.y, frame.now);
            else this.begin(p.x, p.y, 'hand', frame.now);
        } else if (this.busy) {
            this.end(frame.now);
        }
    }

    render(ctx, frame) {
        ctx.drawImage(this.layer, 0, 0, this.width, this.height);
        if (this.active) drawStroke(ctx, this.active, this.dpr);
        if (this.state.tool === 'eraser') this.drawEraser(ctx, frame);
        for (const hand of frame.hands) drawSkeleton(ctx, hand, { alpha: 0.28 });
    }

    drawEraser(ctx, frame) {
        const p = frame.pointer;
        const at = this.erasing?.last ?? (p.visible && !p.overUI ? p : this.mouse);
        if (!at) return;
        ctx.save();
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
        ctx.fillStyle = this.erasing ? 'rgba(255, 255, 255, 0.12)' : 'transparent';
        ctx.lineWidth = 1.5;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.arc(at.x, at.y, eraserRadius(this.state.size), 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
    }
}
