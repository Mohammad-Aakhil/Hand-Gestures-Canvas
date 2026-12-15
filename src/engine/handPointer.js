import { playTick } from '../lib/sound.js';

/**
 * While the thumb is closing in for a pinch, the index fingertip drifts toward
 * it. Below this pinch ratio we stop updating the hovered button, so the
 * pinch "clicks" what you were aiming at rather than what the drift lands on.
 */
const AIM_FREEZE_RATIO = 0.6;
const CLICK_FLASH_MS = 260;

/**
 * Turns the primary hand into a pointer for the regular DOM UI:
 * hovering any element marked `data-hand-target` highlights it, and pinching
 * clicks it. Elements inside `data-hand-zone` count as UI, so drawing pauses
 * while your finger is over a toolbar.
 */
export class HandPointer {
    constructor() {
        this.primaryId = null;
        this.hoverEl = null;
        this.overUI = false;
        this.wasPinching = false;
        this.flashUntil = 0;
        this.flashAt = null;
    }

    pickPrimary(hands) {
        if (hands.length === 0) return null;
        const isActive = (h) => h.pose === 'point' || h.pose === 'pinch';
        const current = hands.find((h) => h.id === this.primaryId);
        const active = hands.find(isActive);
        const chosen = current && (isActive(current) || !active) ? current : active ?? hands[0];
        this.primaryId = chosen.id;
        return chosen;
    }

    setHover(el) {
        if (el === this.hoverEl) return;
        this.hoverEl?.classList.remove('is-hand-hover');
        el?.classList.add('is-hand-hover');
        this.hoverEl = el;
    }

    hitTest(x, y) {
        const el = document.elementFromPoint(x, y);
        const target = el?.closest('[data-hand-target]') ?? null;
        const zone = el?.closest('[data-hand-zone]') ?? target;
        return { target: target?.disabled ? null : target, overUI: Boolean(zone) };
    }

    update(hands, now) {
        const hand = this.pickPrimary(hands);
        if (!hand) {
            this.setHover(null);
            this.overUI = false;
            this.wasPinching = false;
            return { visible: false, overUI: false };
        }

        const tip = hand.points[8];
        const pinching = hand.pose === 'pinch';
        const aiming = !pinching && hand.pinchRatio > AIM_FREEZE_RATIO;
        if (aiming) {
            const hit = this.hitTest(tip.x, tip.y);
            this.setHover(hit.target);
            this.overUI = hit.overUI;
        }

        let clicked = false;
        if (pinching && !this.wasPinching && this.hoverEl) {
            this.hoverEl.click();
            playTick();
            clicked = true;
            this.flashUntil = now + CLICK_FLASH_MS;
            this.flashAt = { x: tip.x, y: tip.y };
        }
        this.wasPinching = pinching;

        return {
            visible: true,
            x: tip.x,
            y: tip.y,
            hand,
            pose: hand.pose,
            pinchRatio: hand.pinchRatio,
            overUI: this.overUI,
            hovering: Boolean(this.hoverEl),
            clicked,
            flash: now < this.flashUntil ? { ...this.flashAt, progress: 1 - (this.flashUntil - now) / CLICK_FLASH_MS } : null,
        };
    }

    dispose() {
        this.setHover(null);
    }
}
