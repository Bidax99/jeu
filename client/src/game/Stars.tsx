// Notation de 1 à 5 étoiles (cliquables ou en lecture seule).
import { useState } from 'react';

export function Stars({ value, onChange, size = 'normal' }: { value: number; onChange?: (v: number) => void; size?: 'normal' | 'small' }) {
  const [hover, setHover] = useState(0);
  const shown = hover || value;
  return (
    <div className={`stars stars--${size} ${onChange ? 'stars--edit' : ''}`} onMouseLeave={() => setHover(0)}>
      {[1, 2, 3, 4, 5].map((n) => {
        // Moitié d'étoile pour les moyennes (ex. 3,5).
        const fill = shown >= n ? 'full' : shown >= n - 0.5 ? 'half' : 'empty';
        return onChange ? (
          <button
            key={n}
            type="button"
            className={`star star--${fill}`}
            onMouseEnter={() => setHover(n)}
            onClick={() => onChange(n)}
            aria-label={`${n} étoile${n > 1 ? 's' : ''}`}
          >
            ★
          </button>
        ) : (
          <span key={n} className={`star star--${fill}`}>
            ★
          </span>
        );
      })}
    </div>
  );
}
