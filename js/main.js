/**
 * Main Application Entry Point
 */

(function () {
    'use strict';

    async function init() {
        console.log('AI Gesture Canvas initializing...');

        // Phase 1: Initialize Canvas (mouse drawing)
        if (!CanvasModule.init()) {
            console.error('Canvas init failed');
            return;
        }

        // Phase 2: Initialize Toolbar
        if (!ToolbarModule.init()) {
            console.error('Toolbar init failed');
            return;
        }

        // Phase 3: Initialize Gestures module
        if (!GesturesModule.init()) {
            console.error('Gestures init failed');
            return;
        }

        // Phase 4: Initialize Camera and MediaPipe
        const cameraReady = await CameraModule.init(onHandResults);

        if (!cameraReady) {
            console.warn('Camera not available - mouse-only mode');
            CameraModule.updateStatus('offline', 'MOUSE MODE ONLY');
        }

        console.log('AI Gesture Canvas ready!');
    }

    function onHandResults(results) {
        GesturesModule.processResults(results);
    }

    // Initialize when DOM is ready
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
})();
