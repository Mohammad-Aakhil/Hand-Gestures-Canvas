/**
 * Toolbar Module
 * Handles toolbar button interactions and tool selection
 */

const ToolbarModule = (function () {
    // Toolbar elements
    let toolButtons = [];
    let clearButton = null;

    // Tooltip element
    let tooltipEl = null;
    let tooltipToolEl = null;
    let tooltipTimeout = null;

    /**
     * Initialize the toolbar module
     */
    function init() {
        // Get all tool buttons
        toolButtons = document.querySelectorAll('.tool-btn');
        clearButton = document.getElementById('clearBtn');
        tooltipEl = document.getElementById('gestureTooltip');
        tooltipToolEl = document.getElementById('tooltipTool');

        if (toolButtons.length === 0) {
            console.error('No tool buttons found');
            return false;
        }

        // Bind click events to tool buttons
        toolButtons.forEach(button => {
            button.addEventListener('click', handleToolClick);
        });

        // Bind clear button
        if (clearButton) {
            clearButton.addEventListener('click', handleClearClick);
        }

        // Bind keyboard shortcuts
        document.addEventListener('keydown', handleKeyDown);

        console.log('Toolbar module initialized');
        return true;
    }

    /**
     * Handle tool button click
     */
    function handleToolClick(e) {
        const button = e.currentTarget;
        const tool = button.dataset.tool;

        if (tool) {
            selectTool(tool, button);
        }
    }

    /**
     * Handle clear button click
     */
    function handleClearClick(e) {
        // Confirm before clearing (avoid accidental clears)
        if (confirm('Clear the entire canvas? This cannot be undone.')) {
            if (typeof CanvasModule !== 'undefined') {
                CanvasModule.clearCanvas();
            }
        }
    }

    /**
     * Handle keyboard shortcuts
     */
    function handleKeyDown(e) {
        // Ignore if typing in an input
        if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') {
            return;
        }

        switch (e.key.toLowerCase()) {
            case 'p':
                selectToolByName('pen');
                break;
            case 'e':
                selectToolByName('eraser');
                break;
            case 'r':
                selectToolByName('rectangle');
                break;
            case 'o':
                selectToolByName('circle');
                break;
            case 'm':
                selectToolByName('magic');
                break;
            case 'c':
                if (!e.ctrlKey && !e.metaKey) {
                    handleClearClick();
                }
                break;
            case 'z':
                if (e.ctrlKey || e.metaKey) {
                    e.preventDefault();
                    if (typeof CanvasModule !== 'undefined') {
                        CanvasModule.undo();
                    }
                } else {
                    if (typeof CanvasModule !== 'undefined') {
                        CanvasModule.undo();
                    }
                }
                break;
        }
    }

    /**
     * Select a tool by name
     * @param {string} toolName - Name of the tool to select
     */
    function selectToolByName(toolName) {
        const button = document.querySelector(`[data-tool="${toolName}"]`);
        if (button) {
            selectTool(toolName, button);
        }
    }

    /**
     * Select a tool and update UI
     * @param {string} tool - Tool name
     * @param {HTMLElement} button - Button element
     */
    function selectTool(tool, button) {
        // Remove active class from all buttons
        toolButtons.forEach(btn => {
            btn.classList.remove('active-tool');
            btn.classList.add('text-white/50');
        });

        // Add active class to selected button
        button.classList.add('active-tool');
        button.classList.remove('text-white/50');

        // Update canvas tool
        if (typeof CanvasModule !== 'undefined') {
            CanvasModule.setTool(tool);
        }

        // Show tooltip
        showTooltip(tool);

        console.log('Tool selected:', tool);
    }

    /**
     * Show the tool change tooltip
     * @param {string} toolName - Name of the tool
     */
    function showTooltip(toolName) {
        if (!tooltipEl || !tooltipToolEl) return;

        // Clear any existing timeout
        if (tooltipTimeout) {
            clearTimeout(tooltipTimeout);
        }

        // Capitalize tool name
        const displayName = toolName.charAt(0).toUpperCase() + toolName.slice(1);
        tooltipToolEl.textContent = displayName;

        // Show tooltip
        tooltipEl.classList.add('show');
        tooltipEl.style.opacity = '1';

        // Hide after 1.5 seconds
        tooltipTimeout = setTimeout(() => {
            tooltipEl.classList.remove('show');
            tooltipEl.style.opacity = '0';
        }, 1500);
    }

    /**
     * Get the bounding rectangles of all tool buttons
     * Used for gesture-based tool selection
     * @returns {Array} Array of objects with tool name and bounding rect
     */
    function getToolButtonBounds() {
        const bounds = [];

        toolButtons.forEach(button => {
            const tool = button.dataset.tool;
            const rect = button.getBoundingClientRect();
            bounds.push({
                tool,
                rect,
                element: button
            });
        });

        // Add clear button
        if (clearButton) {
            bounds.push({
                tool: 'clear',
                rect: clearButton.getBoundingClientRect(),
                element: clearButton
            });
        }

        return bounds;
    }

    /**
     * Check if a point is over a toolbar button
     * @param {number} x - Screen X coordinate
     * @param {number} y - Screen Y coordinate
     * @returns {Object|null} Tool info if over a button, null otherwise
     */
    function getToolAtPoint(x, y) {
        const bounds = getToolButtonBounds();

        for (const item of bounds) {
            const r = item.rect;
            if (x >= r.left && x <= r.right && y >= r.top && y <= r.bottom) {
                return item;
            }
        }

        return null;
    }

    /**
     * Select tool at given screen coordinates (for gesture input)
     * @param {number} x - Screen X coordinate
     * @param {number} y - Screen Y coordinate
     * @returns {boolean} True if a tool was selected
     */
    function selectToolAtPoint(x, y) {
        const toolInfo = getToolAtPoint(x, y);

        if (toolInfo) {
            if (toolInfo.tool === 'clear') {
                // Don't auto-clear from gestures - require confirmation
                console.log('Clear button detected via gesture - ignoring for safety');
                return false;
            }

            selectTool(toolInfo.tool, toolInfo.element);
            return true;
        }

        return false;
    }

    /**
     * Get current tool name
     */
    function getCurrentTool() {
        if (typeof CanvasModule !== 'undefined') {
            return CanvasModule.getTool();
        }
        return 'pen';
    }

    // Public API
    return {
        init,
        selectToolByName,
        getToolAtPoint,
        selectToolAtPoint,
        getCurrentTool,
        showTooltip
    };
})();
