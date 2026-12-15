// MediaPipe hand landmark layout (21 points per hand).
//
//          8   12  16  20      <- fingertips
//          7   11  15  19
//     4    6   10  14  18
//     3    5---9---13--17
//      2  /             /
//       1/             /
//        0------------         <- wrist

export const WRIST = 0;
export const LANDMARK_COUNT = 21;
export const FINGERTIPS = [4, 8, 12, 16, 20];

/** Tip, DIP and PIP joints per finger (thumb, index, middle, ring, pinky). */
export const FINGER_JOINTS = [
    [4, 3, 2],
    [8, 7, 6],
    [12, 11, 10],
    [16, 15, 14],
    [20, 19, 18],
];

/** Finger (0 = thumb .. 4 = pinky) that each landmark belongs to; -1 = wrist. */
export const FINGER_OF = [-1, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4];

export const HAND_CONNECTIONS = [
    [0, 1], [1, 2], [2, 3], [3, 4],
    [0, 5], [5, 6], [6, 7], [7, 8],
    [5, 9], [9, 10], [10, 11], [11, 12],
    [9, 13], [13, 14], [14, 15], [15, 16],
    [13, 17], [17, 18], [18, 19], [19, 20],
    [0, 17],
];

export function distance(a, b) {
    return Math.hypot(a.x - b.x, a.y - b.y);
}
