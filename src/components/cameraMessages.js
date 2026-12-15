/** Plain-language explanation for each way starting the camera can fail. */
export const CAMERA_ERRORS = {
    insecure: 'The camera only works on https:// or localhost. Open the app from one of those.',
    unsupported: "This browser can't use the camera. Try a recent Chrome, Edge or Firefox.",
    denied: "Camera access was blocked. Click the camera icon in your browser's address bar, allow it, then try again.",
    nocamera: 'No camera was found. Plug one in and try again.',
    busy: 'Your camera is being used by another app. Close that app and try again.',
    model: 'The hand-tracking model failed to load. Check your connection and try again.',
    unknown: 'Something went wrong starting the camera. Try again.',
};

export function cameraErrorMessage(error) {
    return CAMERA_ERRORS[error?.kind] ?? CAMERA_ERRORS.unknown;
}
