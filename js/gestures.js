/**
 * Gestures Module - Hand gesture recognition
 */

const GesturesModule = (function () {
    let cursorEl = null;
    let gestureLabel = null;
    let confidenceLabel = null;
    let gesturesEnabled = true;
    let isDrawingGesture = false;
    let lastGesture = 'none';
    let lastCursorX = 0;
    let lastCursorY = 0;
    let pinchCooldown = false;

    function init() {
        cursorEl = document.getElementById('gestureCursor');
        gestureLabel = document.getElementById('gestureLabel');
        confidenceLabel = document.getElementById('confidenceLabel');

        const toggleBtn = document.getElementById('toggleGestures');
        if (toggleBtn) {
            toggleBtn.addEventListener('click', toggleGestures);
            toggleBtn.classList.add('active');
        }

        console.log('Gestures module initialized');
        return true;
    }

    function toggleGestures() {
        gesturesEnabled = !gesturesEnabled;
        const btn = document.getElementById('toggleGestures');
        if (btn) btn.classList.toggle('active', gesturesEnabled);
        if (cursorEl) cursorEl.classList.toggle('hidden', !gesturesEnabled);
        console.log('Gestures:', gesturesEnabled ? 'enabled' : 'disabled');
    }

    function processResults(results) {
        if (!gesturesEnabled || !results.multiHandLandmarks || !results.multiHandLandmarks[0]) {
            if (cursorEl) cursorEl.classList.add('hidden');
            if (isDrawingGesture) { stopGestureDrawing(); }
            updateGestureLabel('None', 0);
            return;
        }

        const landmarks = results.multiHandLandmarks[0];
        const indexTip = landmarks[8];

        // Convert normalized coords to screen coords (mirrored)
        const x = (1 - indexTip.x) * window.innerWidth;
        const y = indexTip.y * window.innerHeight;

        updateCursor(x, y);

        const gesture = detectGesture(landmarks);
        const confidence = Math.round((results.multiHandedness?.[0]?.score || 0.9) * 100);
        updateGestureLabel(gesture, confidence);

        handleGesture(gesture, x, y);
    }

    function updateCursor(x, y) {
        if (!cursorEl) return;
        cursorEl.classList.remove('hidden');
        cursorEl.classList.add('visible');
        cursorEl.style.left = x + 'px';
        cursorEl.style.top = y + 'px';
        lastCursorX = x;
        lastCursorY = y;
    }

    function detectGesture(landmarks) {
        const thumbTip = landmarks[4];
        const indexTip = landmarks[8];
        const indexPip = landmarks[6];
        const middleTip = landmarks[12];
        const middlePip = landmarks[10];
        const ringTip = landmarks[16];
        const ringPip = landmarks[14];
        const pinkyTip = landmarks[20];
        const pinkyPip = landmarks[18];

        // Check pinch (thumb-index distance)
        const pinchDist = Math.sqrt(Math.pow(thumbTip.x - indexTip.x, 2) + Math.pow(thumbTip.y - indexTip.y, 2));
        if (pinchDist < 0.05) return 'pinch';

        // Check if fingers are extended
        const indexUp = indexTip.y < indexPip.y;
        const middleUp = middleTip.y < middlePip.y;
        const ringUp = ringTip.y < ringPip.y;
        const pinkyUp = pinkyTip.y < pinkyPip.y;

        // Open palm - all fingers extended
        if (indexUp && middleUp && ringUp && pinkyUp) return 'open_palm';

        // Index pointer - only index extended
        if (indexUp && !middleUp && !ringUp && !pinkyUp) return 'index_pointer';

        return 'none';
    }

    function handleGesture(gesture, x, y) {
        if (gesture === lastGesture && gesture !== 'index_pointer') {
            // Handle continuous gestures
            if (gesture === 'index_pointer' && isDrawingGesture) {
                CanvasModule.draw(x, y);
            }
            return;
        }

        switch (gesture) {
            case 'index_pointer':
                if (!isDrawingGesture) startGestureDrawing(x, y);
                else CanvasModule.draw(x, y);
                break;
            case 'open_palm':
                if (isDrawingGesture) stopGestureDrawing();
                break;
            case 'pinch':
                if (!pinchCooldown) handlePinch(x, y);
                break;
        }

        lastGesture = gesture;
    }

    function startGestureDrawing(x, y) {
        isDrawingGesture = true;
        CanvasModule.startDrawing(x, y);
    }

    function stopGestureDrawing() {
        isDrawingGesture = false;
        CanvasModule.stopDrawing();
    }

    function handlePinch(x, y) {
        pinchCooldown = true;
        const selected = ToolbarModule.selectToolAtPoint(x, y);
        if (selected) console.log('Tool selected via pinch');
        setTimeout(() => { pinchCooldown = false; }, 500);
    }

    function updateGestureLabel(gesture, confidence) {
        if (gestureLabel) gestureLabel.textContent = gesture.replace('_', ' ').toUpperCase();
        if (confidenceLabel) confidenceLabel.textContent = confidence + '% CONFIDENCE';
    }

    function isEnabled() { return gesturesEnabled; }
    function getCursorPosition() { return { x: lastCursorX, y: lastCursorY }; }

    return { init, processResults, isEnabled, getCursorPosition, toggleGestures };
})();
