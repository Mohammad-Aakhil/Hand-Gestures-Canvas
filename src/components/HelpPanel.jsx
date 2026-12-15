import { useEffect } from 'react';
import { X } from 'lucide-react';

export default function HelpPanel({ effect, onClose }) {
    useEffect(() => {
        const onKey = (e) => e.key === 'Escape' && onClose();
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [onClose]);

    return (
        <div className="help-backdrop" onClick={onClose}>
            <div
                className="help-card glass"
                role="dialog"
                aria-modal="true"
                aria-label={`${effect.name} help`}
                data-hand-zone
                onClick={(e) => e.stopPropagation()}
            >
                <header>
                    <h2>{effect.name}</h2>
                    <button type="button" className="icon-button" aria-label="Close help" data-hand-target onClick={onClose}>
                        <X size={20} />
                    </button>
                </header>
                <ul>
                    {effect.help.map(([action, result]) => (
                        <li key={action}>
                            <strong>{action}</strong> {result}
                        </li>
                    ))}
                </ul>
                <p className="fine-print">Pinch your thumb and index finger over any button to press it.</p>
            </div>
        </div>
    );
}
