/** A round icon button that can be pressed with the mouse or a hand pinch. */
export default function IconButton({ icon, label, shortcut, active = false, disabled = false, onClick }) {
    const Icon = icon;
    return (
        <button
            type="button"
            className={`icon-button${active ? ' is-active' : ''}`}
            aria-label={label}
            aria-keyshortcuts={shortcut}
            aria-pressed={active || undefined}
            title={shortcut ? `${label} (${shortcut})` : label}
            disabled={disabled}
            data-hand-target
            onClick={onClick}
        >
            <Icon size={22} strokeWidth={2} />
        </button>
    );
}
