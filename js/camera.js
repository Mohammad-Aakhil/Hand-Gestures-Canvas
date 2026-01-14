/**
 * Camera Module - Webcam access and MediaPipe Hands
 */

const CameraModule = (function () {
    let videoEl = null;
    let placeholderEl = null;
    let handOverlayEl = null;
    let hands = null;
    let camera = null;
    let isInitialized = false;
    let isCameraActive = false;
    let lastResults = null;
    let onResultsCallback = null;
    let lastFrameTime = 0;
    let frameLatency = 0;

    async function init(onResults) {
        onResultsCallback = onResults;
        videoEl = document.getElementById('webcamVideo');
        placeholderEl = document.getElementById('webcamPlaceholder');
        handOverlayEl = document.getElementById('handOverlay');

        if (!videoEl) {
            updateStatus('offline', 'VIDEO ELEMENT MISSING');
            return false;
        }

        updateStatus('loading', 'LOADING MEDIAPIPE...');

        try {
            await loadMediaPipe();
            await initCamera();
            isInitialized = true;
            updateStatus('online', 'AI TRACKING ENGINE ONLINE');
            return true;
        } catch (error) {
            console.error('Camera init failed:', error);
            updateStatus('offline', 'CAMERA ACCESS DENIED');
            return false;
        }
    }

    async function loadMediaPipe() {
        return new Promise((resolve, reject) => {
            if (window.Hands) { initHands(); resolve(); return; }

            const script = document.createElement('script');
            script.src = 'https://cdn.jsdelivr.net/npm/@mediapipe/hands/hands.js';
            script.crossOrigin = 'anonymous';
            script.onload = () => {
                const camScript = document.createElement('script');
                camScript.src = 'https://cdn.jsdelivr.net/npm/@mediapipe/camera_utils/camera_utils.js';
                camScript.crossOrigin = 'anonymous';
                camScript.onload = () => { initHands(); resolve(); };
                camScript.onerror = () => reject(new Error('Camera utils load failed'));
                document.head.appendChild(camScript);
            };
            script.onerror = () => reject(new Error('Hands load failed'));
            document.head.appendChild(script);
        });
    }

    function initHands() {
        hands = new Hands({ locateFile: (file) => `https://cdn.jsdelivr.net/npm/@mediapipe/hands/${file}` });
        hands.setOptions({ maxNumHands: 1, modelComplexity: 1, minDetectionConfidence: 0.7, minTrackingConfidence: 0.7 });
        hands.onResults(handleResults);
    }

    async function initCamera() {
        const stream = await navigator.mediaDevices.getUserMedia({ video: { width: 640, height: 480, facingMode: 'user' } });
        videoEl.srcObject = stream;

        return new Promise(resolve => {
            videoEl.onloadedmetadata = () => {
                if (placeholderEl) placeholderEl.style.display = 'none';
                camera = new Camera(videoEl, {
                    onFrame: async () => {
                        const now = performance.now();
                        if (lastFrameTime > 0) frameLatency = now - lastFrameTime;
                        lastFrameTime = now;
                        await hands.send({ image: videoEl });
                    },
                    width: 640, height: 480
                });
                camera.start();
                isCameraActive = true;
                resolve();
            };
        });
    }

    function handleResults(results) {
        lastResults = results;
        const latencyEl = document.getElementById('latencyDisplay');
        if (latencyEl) latencyEl.textContent = `Latency: ${Math.round(frameLatency)}ms`;
        drawHandOverlay(results);
        if (onResultsCallback) onResultsCallback(results);
    }

    function drawHandOverlay(results) {
        if (!handOverlayEl) return;
        handOverlayEl.innerHTML = '';
        if (!results.multiHandLandmarks || !results.multiHandLandmarks[0]) return;

        const lm = results.multiHandLandmarks[0];
        const rect = handOverlayEl.getBoundingClientRect();

        // Draw index fingertip
        const tip = lm[8];
        const circle = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
        circle.setAttribute('cx', rect.width - tip.x * rect.width);
        circle.setAttribute('cy', tip.y * rect.height);
        circle.setAttribute('r', '5');
        circle.setAttribute('fill', '#e60058');
        handOverlayEl.appendChild(circle);
    }

    function updateStatus(status, text) {
        const dot = document.getElementById('statusDot');
        const txt = document.getElementById('statusText');
        if (dot) { dot.classList.remove('online', 'offline', 'loading'); dot.classList.add(status); }
        if (txt) txt.textContent = text;
    }

    function getLastResults() { return lastResults; }
    function getIsCameraActive() { return isCameraActive; }
    function getIsInitialized() { return isInitialized; }
    function stop() { if (camera) { camera.stop(); isCameraActive = false; } updateStatus('offline', 'STOPPED'); }

    return { init, stop, getLastResults, getIsCameraActive, getIsInitialized, updateStatus };
})();
