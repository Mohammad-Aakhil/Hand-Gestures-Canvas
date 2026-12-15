// The webcam is shown full-screen with `object-fit: cover` and mirrored, so part
// of the camera frame is cropped. These helpers map MediaPipe's normalized
// landmark coordinates (0..1 of the camera frame) onto that exact screen image.

export function coverTransform(srcWidth, srcHeight, dstWidth, dstHeight) {
    if (!srcWidth || !srcHeight) {
        return { width: dstWidth, height: dstHeight, offsetX: 0, offsetY: 0 };
    }
    const scale = Math.max(dstWidth / srcWidth, dstHeight / srcHeight);
    const width = srcWidth * scale;
    const height = srcHeight * scale;
    return {
        width,
        height,
        offsetX: (dstWidth - width) / 2,
        offsetY: (dstHeight - height) / 2,
    };
}

export function toScreen(landmark, transform, mirror = true) {
    const nx = mirror ? 1 - landmark.x : landmark.x;
    return {
        x: transform.offsetX + nx * transform.width,
        y: transform.offsetY + landmark.y * transform.height,
    };
}
