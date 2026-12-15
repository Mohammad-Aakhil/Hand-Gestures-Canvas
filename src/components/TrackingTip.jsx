import { Hand, Moon, Sun } from 'lucide-react';

const TIPS = {
    backlit: {
        icon: Sun,
        title: 'Bright light behind you',
        text: 'Your hands are in shadow. Face the window or a lamp, or close the curtain behind you.',
    },
    dark: {
        icon: Moon,
        title: "It's too dark to see your hands",
        text: 'Turn on a light or move closer to one.',
    },
    'no-hands': {
        icon: Hand,
        title: "Can't find your hands yet",
        text: 'Hold them up, palms facing the camera, about an arm’s length away.',
    },
    'one-hand': {
        icon: Hand,
        title: 'Only one hand in view',
        text: 'Keep both hands up, palms facing the camera, about an arm’s length away.',
    },
};

/** A small guiding tip shown when the tracker can't find hands for a few seconds. */
export default function TrackingTip({ tip }) {
    const content = TIPS[tip];
    if (!content) return null;
    const Icon = content.icon;
    return (
        <div className="tracking-tip glass" role="status" aria-live="polite">
            <span className="tracking-tip-icon" aria-hidden="true">
                <Icon size={18} strokeWidth={1.9} />
            </span>
            <span>
                <strong>{content.title}</strong>
                <span>{content.text}</span>
            </span>
        </div>
    );
}
