// src/components/DistanceBadge.jsx
import { formatDistance } from '../lib/geo';

/**
 * Petit badge réutilisable affiché sur les ProductCard.
 * Si distanceKm est null/undefined → rien n'est affiché.
 */
export default function DistanceBadge({ distanceKm, style = {} }) {
    if (distanceKm == null) return null;

    const isClose = distanceKm < 2;
    const isMed = distanceKm < 10;

    const couleur = isClose ? '#059669' : isMed ? '#D97706' : '#6B7280';
    const fond = isClose ? '#D1FAE5' : isMed ? '#FEF3C7' : '#F3F4F6';

    return (
        <span
            style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 4,
                fontSize: 11,
                fontWeight: 700,
                padding: '3px 8px',
                borderRadius: 99,
                background: fond,
                color: couleur,
                whiteSpace: 'nowrap',
                fontFamily: "'DM Sans', sans-serif",
                ...style,
            }}
        >
            📍 {formatDistance(distanceKm)}
        </span>
    );
}