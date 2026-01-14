# AI Gesture Drawing Canvas - User Guide

## Getting Started

### Requirements
- Modern browser (Chrome/Edge recommended)
- Webcam for gesture control (optional - mouse works without it)

### Running the App

**Option 1: Python Server (Recommended)**
```bash
cd MVP_Gesture_Canvas
python -m http.server 8080
# Open: http://localhost:8080
```

**Option 2: VS Code Live Server**
1. Install "Live Server" extension
2. Right-click `index.html` → Open with Live Server

> ⚠️ Opening the file directly (`file://`) won't allow camera access due to browser security.

---

## How It Works

### Architecture
```
┌─────────────────────────────────────────────────┐
│                   Browser                        │
├─────────────┬─────────────┬─────────────────────┤
│  Webcam     │  MediaPipe  │   Gesture Module    │
│  Feed       │  Hands API  │   (Detection)       │
├─────────────┴─────────────┴─────────────────────┤
│              Canvas Drawing Engine               │
│  (Pen, Eraser, Shapes, Undo History)            │
└─────────────────────────────────────────────────┘
```

1. **Camera Module** captures webcam feed
2. **MediaPipe Hands** detects hand landmarks (21 points per hand)
3. **Gesture Module** interprets landmarks into actions
4. **Canvas Module** renders drawings based on mouse/gesture input

---

## Drawing Tools

| Tool | Icon | Shortcut | Description |
|------|------|----------|-------------|
| Pen | ✏️ | `P` | Freehand drawing |
| Eraser | 🧹 | `E` | Erase strokes |
| Rectangle | ⬜ | `R` | Draw rectangles |
| Circle | ⭕ | `O` | Draw circles |
| Clear | 🗑️ | `C` | Clear entire canvas |
| Undo | ↩️ | `Z` | Undo last stroke |

---

## Gesture Controls

### Supported Gestures

| Gesture | Action |
|---------|--------|
| **Index Pointer** (only index finger up) | Move cursor & draw |
| **Open Palm** (all fingers extended) | Stop drawing |
| **Pinch** (thumb + index together) | Select tool under cursor |

### Tips for Better Recognition
- Ensure good lighting on your hand
- Keep hand 1-2 feet from camera
- Face palm toward camera
- Toggle gestures with ✋ button if needed

---

## Keyboard Shortcuts

| Key | Action |
|-----|--------|
| `P` | Pen tool |
| `E` | Eraser |
| `R` | Rectangle |
| `O` | Circle |
| `C` | Clear canvas |
| `Z` | Undo |

---

## Troubleshooting

| Issue | Solution |
|-------|----------|
| Camera not working | Use `http://localhost` instead of `file://` |
| Gestures not detected | Check lighting, face palm to camera |
| Laggy tracking | Close other tabs, use Chrome |
| Status shows "OFFLINE" | Grant camera permission in browser |

---

## File Structure

```
MVP_Gesture_Canvas/
├── index.html      # Main HTML page
├── styles.css      # Styling
└── js/
    ├── main.js     # App initialization
    ├── canvas.js   # Drawing logic
    ├── toolbar.js  # Tool selection
    ├── camera.js   # Webcam & MediaPipe
    └── gestures.js # Gesture detection
```
