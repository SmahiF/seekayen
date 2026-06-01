// src/lib/geo.js

const R = 6371; // Rayon de la Terre en km

/**
 * Calcule la distance entre deux points GPS (formule Haversine).
 * @returns Distance en km (arrondie à 1 décimale)
 */
export function haversineKm(lat1, lng1, lat2, lng2) {
    const toRad = (deg) => (deg * Math.PI) / 180;

    const dLat = toRad(lat2 - lat1);
    const dLng = toRad(lng2 - lng1);

    const a =
        Math.sin(dLat / 2) ** 2 +
        Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;

    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return Math.round(R * c * 10) / 10; // 1 décimale
}

/**
 * Formate une distance lisible.
 * Ex: 0.3 → "300 m" | 1.2 → "1.2 km" | 45 → "45 km"
 */
export function formatDistance(km) {
    if (km < 1) return `${Math.round(km * 1000)} m`;
    if (km < 10) return `${km.toFixed(1)} km`;
    return `${Math.round(km)} km`;
}

/**
 * Enrichit un tableau de produits avec la distance depuis userPos.
 * Trie du plus proche au plus éloigné.
 * @param {object[]} produits
 * @param {{ lat, lng } | null} userPos
 * @returns {object[]}
 */
export function enrichirAvecDistance(produits, userPos) {
    if (!userPos || !produits?.length) return produits;

    return produits
        .map((p) => {
            const bLat = p.boutique?.latitude;
            const bLng = p.boutique?.longitude;
            if (bLat == null || bLng == null) return p;
            return {
                ...p,
                _distanceKm: haversineKm(userPos.lat, userPos.lng, bLat, bLng),
            };
        })
        .sort((a, b) => {
            // Les produits sans coordonnées vont à la fin
            if (a._distanceKm == null) return 1;
            if (b._distanceKm == null) return -1;
            return a._distanceKm - b._distanceKm;
        });
}