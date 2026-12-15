import { DrawingEffect } from './drawing/DrawingEffect.js';
import { ElasticStringsEffect } from './strings/ElasticStringsEffect.js';

/**
 * Every mode in the app. To add a new effect, write a class with
 * `update(frame)` and `render(ctx, frame)` (see engine/useHandEngine.js for the
 * full shape) and register it here.
 *
 * `backdrop` is the camera brightness behind the effect (0 = black, 1 = full).
 * `needsCamera` effects show a "turn on your camera" prompt when there's no
 * picture, with `cameraReason` explaining why.
 */
export const EFFECTS = [
    {
        id: 'draw',
        name: 'Draw',
        backdrop: 0.4,
        create: () => new DrawingEffect(),
        help: [
            ['Point with your index finger', 'to draw'],
            ['Open your hand', 'to move without drawing'],
            ['Pinch thumb and index over a button', 'to press it'],
            ['Use the mouse', 'if you want: it draws too'],
            ['Keyboard', 'P pen · O circle · R rectangle · E eraser · Z undo · C clear'],
        ],
    },
    {
        id: 'strings',
        name: 'Elastic Strings',
        backdrop: 0.85,
        needsCamera: true,
        cameraReason: 'It follows both of your hands to spin the strings.',
        create: () => new ElasticStringsEffect(),
        help: [
            ['Raise both hands', 'so the camera can see them'],
            ['Touch your index fingertips together', 'to spin glowing strings'],
            ['Pull your hands apart', 'to stretch them. Too far and they snap'],
            ['Touch fingertips again', 'to re-spin any broken strings'],
        ],
    },
];
