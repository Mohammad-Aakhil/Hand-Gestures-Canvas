// Pre-rendered glow dots. Drawing a cached sprite is far cheaper than
// `shadowBlur` or a fresh radial gradient for every point on every frame.

const cache = new Map();

export function hexToRgba(hex, alpha = 1) {
    const h = hex.replace('#', '');
    const full = h.length === 3 ? h.split('').map((c) => c + c).join('') : h;
    const n = parseInt(full, 16);
    return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`;
}

export function glowSprite(color, size = 64) {
    const key = `${color}|${size}`;
    let sprite = cache.get(key);
    if (sprite) return sprite;

    sprite = document.createElement('canvas');
    sprite.width = sprite.height = size;
    const ctx = sprite.getContext('2d');
    const r = size / 2;
    const g = ctx.createRadialGradient(r, r, 0, r, r, r);
    g.addColorStop(0, 'rgba(255, 255, 255, 1)');
    g.addColorStop(0.14, hexToRgba(color, 1));
    g.addColorStop(0.38, hexToRgba(color, 0.35));
    g.addColorStop(1, hexToRgba(color, 0));
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);

    cache.set(key, sprite);
    return sprite;
}

export function drawGlow(ctx, color, x, y, radius) {
    ctx.drawImage(glowSprite(color), x - radius, y - radius, radius * 2, radius * 2);
}
