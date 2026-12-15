// Synthetic hand landmarks for tests and the dev-only `?demo` mode. Wrist at
// the origin, fingers pointing up (negative y), thumb on the left, sized so the
// palm (wrist → middle knuckle) is 100 units.

const EXTENDED = [-140, -165, -190]; // PIP, DIP, tip heights for a straight finger
const CURLED = [-130, -105, -80]; // folds back toward the palm

const FINGER_X = { index: -30, middle: -10, ring: 10, pinky: 30 };
const BASE = { index: 5, middle: 9, ring: 13, pinky: 17 };

/**
 * @param {object} shape which fingers are extended, plus `pinch` to bring thumb and index together
 * @param {{x?:number,y?:number,scale?:number,mirror?:boolean,rotate?:number}} at placement
 *   on screen (wrist position); `mirror` puts the thumb on the right instead;
 *   `rotate` turns the hand clockwise around the wrist (radians)
 */
export function makeHand(shape = {}, { x = 0, y = 0, scale = 1, mirror = false, rotate = 0 } = {}) {
    const raw = new Array(21);
    raw[0] = { x: 0, y: 0 };
    raw[1] = { x: -30, y: -30 };
    raw[2] = { x: -55, y: -55 };
    raw[3] = { x: -70, y: -80 };
    raw[4] = { x: -80, y: -105 };

    for (const finger of ['index', 'middle', 'ring', 'pinky']) {
        const fx = FINGER_X[finger];
        const heights = shape[finger] ? EXTENDED : CURLED;
        raw[BASE[finger]] = { x: fx, y: -100 };
        heights.forEach((h, i) => {
            raw[BASE[finger] + 1 + i] = { x: fx, y: h };
        });
    }

    if (shape.pinch) {
        // Index bends forward and the thumb tip meets it.
        raw[6] = { x: -32, y: -135 };
        raw[7] = { x: -40, y: -150 };
        raw[8] = { x: -48, y: -150 };
        raw[4] = { x: -56, y: -146 };
    }

    const sx = mirror ? -scale : scale;
    const cos = Math.cos(rotate);
    const sin = Math.sin(rotate);
    return raw.map((p) => {
        const px = p.x * sx;
        const py = p.y * scale;
        return { x: x + px * cos - py * sin, y: y + px * sin + py * cos };
    });
}

export const OPEN = { index: true, middle: true, ring: true, pinky: true };
export const POINT = { index: true };
export const FIST = {};
export const PINCH = { pinch: true, middle: true, ring: true, pinky: true };
