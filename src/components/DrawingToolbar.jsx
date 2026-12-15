import { useEffect, useSyncExternalStore } from 'react';
import { Circle, Download, Eraser, PenLine, Square, Trash2, Undo2 } from 'lucide-react';
import { BRUSH_COLORS, BRUSH_SIZES } from '../effects/drawing/DrawingEffect.js';
import IconButton from './IconButton.jsx';

const TOOLS = [
    { id: 'pen', label: 'Pen', icon: PenLine, key: 'P' },
    { id: 'circle', label: 'Circle', icon: Circle, key: 'O' },
    { id: 'rect', label: 'Rectangle', icon: Square, key: 'R' },
    { id: 'eraser', label: 'Eraser', icon: Eraser, key: 'E' },
];

/** P / O / R / E pick a tool, Z or Ctrl+Z undoes, C clears. */
function useDrawingShortcuts(effect) {
    useEffect(() => {
        const onKeyDown = (e) => {
            if (e.target instanceof Element && e.target.closest('input, textarea, select, [contenteditable="true"]')) return;
            const key = e.key.toLowerCase();

            if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && key === 'z') {
                e.preventDefault();
                effect.undo();
                return;
            }
            if (e.ctrlKey || e.metaKey || e.altKey) return;

            const tool = TOOLS.find((t) => t.key.toLowerCase() === key);
            if (tool) effect.setTool(tool.id);
            else if (key === 'z') effect.undo();
            else if (key === 'c' && !e.repeat) effect.clear();
        };
        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    }, [effect]);
}

export default function DrawingToolbar({ effect }) {
    const state = useSyncExternalStore(effect.subscribe, effect.getSnapshot);
    useDrawingShortcuts(effect);

    return (
        <div className="toolbar glass" data-hand-zone role="toolbar" aria-label="Drawing tools">
            <div className="toolbar-group">
                {TOOLS.map((t) => (
                    <IconButton
                        key={t.id}
                        icon={t.icon}
                        label={t.label}
                        shortcut={t.key}
                        active={state.tool === t.id}
                        onClick={() => effect.setTool(t.id)}
                    />
                ))}
            </div>

            <span className="toolbar-divider" />

            <div className="toolbar-group">
                {BRUSH_COLORS.map((c) => (
                    <button
                        key={c}
                        type="button"
                        className={`swatch${state.color === c ? ' is-active' : ''}`}
                        style={{ '--swatch': c }}
                        aria-label={`Color ${c}`}
                        aria-pressed={state.color === c}
                        data-hand-target
                        onClick={() => effect.setColor(c)}
                    />
                ))}
            </div>

            <span className="toolbar-divider" />

            <div className="toolbar-group">
                {BRUSH_SIZES.map((s) => (
                    <button
                        key={s.id}
                        type="button"
                        className={`size-button${state.size === s.value ? ' is-active' : ''}`}
                        aria-label={`${s.label} brush`}
                        aria-pressed={state.size === s.value}
                        data-hand-target
                        onClick={() => effect.setSize(s.value)}
                    >
                        <span style={{ width: s.value + 2, height: s.value + 2 }} />
                    </button>
                ))}
            </div>

            <span className="toolbar-divider" />

            <div className="toolbar-group">
                <IconButton icon={Undo2} label="Undo" shortcut="Z" disabled={!state.canUndo} onClick={effect.undo} />
                <IconButton icon={Trash2} label="Clear canvas" shortcut="C" disabled={state.isEmpty} onClick={effect.clear} />
                <IconButton icon={Download} label="Save as PNG" disabled={state.isEmpty} onClick={effect.save} />
            </div>
        </div>
    );
}
