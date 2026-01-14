/**
 * Canvas Drawing Module
 * Handles all drawing operations on the HTML5 canvas
 * Supports: Pen, Eraser, Rectangle, Circle tools
 */

const CanvasModule = (function() {
    // Canvas elements and context
    let canvas = null;
    let ctx = null;
    
    // Drawing state
    let isDrawing = false;
    let lastX = 0;
    let lastY = 0;
    
    // Shape drawing state
    let shapeStartX = 0;
    let shapeStartY = 0;
    let savedImageData = null;
    
    // Current tool settings
    let currentTool = 'pen';
    const STROKE_COLOR = '#ffffff';
    const ERASER_COLOR = '#060613'; // Background color
    const STROKE_WIDTH = 3;
    const ERASER_WIDTH = 20;
    
    // Undo history
    let history = [];
    const MAX_HISTORY = 50;
    
    /**
     * Initialize the canvas module
     */
    function init() {
        canvas = document.getElementById('drawingCanvas');
        if (!canvas) {
            console.error('Canvas element not found');
            return false;
        }
        
        ctx = canvas.getContext('2d');
        
        // Set canvas size to window size
        resizeCanvas();
        
        // Bind mouse events
        bindMouseEvents();
        
        // Bind window resize
        window.addEventListener('resize', resizeCanvas);
        
        console.log('Canvas module initialized');
        return true;
    }
    
    /**
     * Resize canvas to match window dimensions
     */
    function resizeCanvas() {
        const oldImageData = canvas.width > 0 && canvas.height > 0 
            ? ctx.getImageData(0, 0, canvas.width, canvas.height) 
            : null;
        
        canvas.width = window.innerWidth;
        canvas.height = window.innerHeight;
        
        // Restore drawing after resize
        if (oldImageData) {
            ctx.putImageData(oldImageData, 0, 0);
        }
        
        // Update canvas size display
        const sizeDisplay = document.getElementById('canvasSize');
        if (sizeDisplay) {
            sizeDisplay.textContent = `Canvas ${canvas.width}x${canvas.height}`;
        }
        
        // Set default styles
        setDefaultStyles();
    }
    
    /**
     * Set default canvas drawing styles
     */
    function setDefaultStyles() {
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.strokeStyle = STROKE_COLOR;
        ctx.lineWidth = STROKE_WIDTH;
    }
    
    /**
     * Bind mouse event listeners to canvas
     */
    function bindMouseEvents() {
        canvas.addEventListener('mousedown', handleMouseDown);
        canvas.addEventListener('mousemove', handleMouseMove);
        canvas.addEventListener('mouseup', handleMouseUp);
        canvas.addEventListener('mouseout', handleMouseUp);
        
        // Touch support
        canvas.addEventListener('touchstart', handleTouchStart, { passive: false });
        canvas.addEventListener('touchmove', handleTouchMove, { passive: false });
        canvas.addEventListener('touchend', handleTouchEnd);
    }
    
    /**
     * Handle mouse down event
     */
    function handleMouseDown(e) {
        const rect = canvas.getBoundingClientRect();
        const x = e.clientX - rect.left;
        const y = e.clientY - rect.top;
        
        startDrawing(x, y);
    }
    
    /**
     * Handle mouse move event
     */
    function handleMouseMove(e) {
        if (!isDrawing) return;
        
        const rect = canvas.getBoundingClientRect();
        const x = e.clientX - rect.left;
        const y = e.clientY - rect.top;
        
        draw(x, y);
    }
    
    /**
     * Handle mouse up event
     */
    function handleMouseUp(e) {
        if (!isDrawing) return;
        
        const rect = canvas.getBoundingClientRect();
        const x = e.clientX - rect.left;
        const y = e.clientY - rect.top;
        
        stopDrawing(x, y);
    }
    
    /**
     * Handle touch start event
     */
    function handleTouchStart(e) {
        e.preventDefault();
        const touch = e.touches[0];
        const rect = canvas.getBoundingClientRect();
        const x = touch.clientX - rect.left;
        const y = touch.clientY - rect.top;
        
        startDrawing(x, y);
    }
    
    /**
     * Handle touch move event
     */
    function handleTouchMove(e) {
        e.preventDefault();
        if (!isDrawing) return;
        
        const touch = e.touches[0];
        const rect = canvas.getBoundingClientRect();
        const x = touch.clientX - rect.left;
        const y = touch.clientY - rect.top;
        
        draw(x, y);
    }
    
    /**
     * Handle touch end event
     */
    function handleTouchEnd(e) {
        stopDrawing(lastX, lastY);
    }
    
    /**
     * Start drawing at given coordinates
     * @param {number} x - X coordinate
     * @param {number} y - Y coordinate
     */
    function startDrawing(x, y) {
        isDrawing = true;
        lastX = x;
        lastY = y;
        
        // Save state before drawing for undo
        saveToHistory();
        
        // For shapes, save the starting point and current canvas state
        if (currentTool === 'rectangle' || currentTool === 'circle') {
            shapeStartX = x;
            shapeStartY = y;
            savedImageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        }
        
        // For pen/eraser, start the path
        if (currentTool === 'pen' || currentTool === 'eraser') {
            ctx.beginPath();
            ctx.moveTo(x, y);
            
            // Draw a dot for single clicks
            ctx.lineTo(x + 0.1, y + 0.1);
            ctx.stroke();
        }
    }
    
    /**
     * Continue drawing to given coordinates
     * @param {number} x - X coordinate
     * @param {number} y - Y coordinate
     */
    function draw(x, y) {
        if (!isDrawing) return;
        
        switch (currentTool) {
            case 'pen':
                drawPen(x, y);
                break;
            case 'eraser':
                drawEraser(x, y);
                break;
            case 'rectangle':
                previewRectangle(x, y);
                break;
            case 'circle':
                previewCircle(x, y);
                break;
            case 'magic':
                // Magic tool acts like pen for now
                drawPen(x, y);
                break;
        }
        
        lastX = x;
        lastY = y;
    }
    
    /**
     * Draw with pen tool
     */
    function drawPen(x, y) {
        ctx.strokeStyle = STROKE_COLOR;
        ctx.lineWidth = STROKE_WIDTH;
        ctx.lineTo(x, y);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(x, y);
    }
    
    /**
     * Draw with eraser tool
     */
    function drawEraser(x, y) {
        ctx.strokeStyle = ERASER_COLOR;
        ctx.lineWidth = ERASER_WIDTH;
        ctx.lineTo(x, y);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(x, y);
    }
    
    /**
     * Preview rectangle while dragging
     */
    function previewRectangle(x, y) {
        // Restore the saved image data to clear previous preview
        ctx.putImageData(savedImageData, 0, 0);
        
        // Draw rectangle preview
        ctx.strokeStyle = STROKE_COLOR;
        ctx.lineWidth = STROKE_WIDTH;
        ctx.strokeRect(
            shapeStartX,
            shapeStartY,
            x - shapeStartX,
            y - shapeStartY
        );
    }
    
    /**
     * Preview circle while dragging
     */
    function previewCircle(x, y) {
        // Restore the saved image data to clear previous preview
        ctx.putImageData(savedImageData, 0, 0);
        
        // Calculate radius from start point to current point
        const radius = Math.sqrt(
            Math.pow(x - shapeStartX, 2) + Math.pow(y - shapeStartY, 2)
        );
        
        // Draw circle preview
        ctx.strokeStyle = STROKE_COLOR;
        ctx.lineWidth = STROKE_WIDTH;
        ctx.beginPath();
        ctx.arc(shapeStartX, shapeStartY, radius, 0, Math.PI * 2);
        ctx.stroke();
    }
    
    /**
     * Stop drawing
     * @param {number} x - Final X coordinate
     * @param {number} y - Final Y coordinate
     */
    function stopDrawing(x, y) {
        if (!isDrawing) return;
        
        // Finalize shapes
        if (currentTool === 'rectangle') {
            ctx.putImageData(savedImageData, 0, 0);
            ctx.strokeStyle = STROKE_COLOR;
            ctx.lineWidth = STROKE_WIDTH;
            ctx.strokeRect(
                shapeStartX,
                shapeStartY,
                x - shapeStartX,
                y - shapeStartY
            );
        } else if (currentTool === 'circle') {
            ctx.putImageData(savedImageData, 0, 0);
            const radius = Math.sqrt(
                Math.pow(x - shapeStartX, 2) + Math.pow(y - shapeStartY, 2)
            );
            ctx.strokeStyle = STROKE_COLOR;
            ctx.lineWidth = STROKE_WIDTH;
            ctx.beginPath();
            ctx.arc(shapeStartX, shapeStartY, radius, 0, Math.PI * 2);
            ctx.stroke();
        }
        
        isDrawing = false;
        ctx.beginPath();
        savedImageData = null;
    }
    
    /**
     * Save current canvas state to history
     */
    function saveToHistory() {
        const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        history.push(imageData);
        
        // Limit history size
        if (history.length > MAX_HISTORY) {
            history.shift();
        }
    }
    
    /**
     * Undo last drawing action
     */
    function undo() {
        if (history.length === 0) return;
        
        const previousState = history.pop();
        ctx.putImageData(previousState, 0, 0);
    }
    
    /**
     * Clear the entire canvas
     */
    function clearCanvas() {
        // Save state before clearing for undo
        saveToHistory();
        
        ctx.fillStyle = ERASER_COLOR;
        ctx.fillRect(0, 0, canvas.width, canvas.height);
    }
    
    /**
     * Set the current drawing tool
     * @param {string} tool - Tool name ('pen', 'eraser', 'rectangle', 'circle', 'magic')
     */
    function setTool(tool) {
        currentTool = tool;
        console.log('Tool changed to:', tool);
        
        // Update cursor style
        if (tool === 'eraser') {
            canvas.style.cursor = 'cell';
        } else {
            canvas.style.cursor = 'crosshair';
        }
    }
    
    /**
     * Get current tool
     */
    function getTool() {
        return currentTool;
    }
    
    /**
     * Check if currently drawing
     */
    function getIsDrawing() {
        return isDrawing;
    }
    
    /**
     * External drawing API for gesture input
     */
    function externalStartDrawing(x, y) {
        startDrawing(x, y);
    }
    
    function externalDraw(x, y) {
        draw(x, y);
    }
    
    function externalStopDrawing() {
        stopDrawing(lastX, lastY);
    }
    
    // Public API
    return {
        init,
        setTool,
        getTool,
        clearCanvas,
        undo,
        getIsDrawing,
        startDrawing: externalStartDrawing,
        draw: externalDraw,
        stopDrawing: externalStopDrawing
    };
})();
