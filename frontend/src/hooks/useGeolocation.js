// src/hooks/useGeolocation.js
import { useState, useEffect, useCallback } from 'react';

export const GEOLOCATION_STATUS = {
    IDLE: 'idle',
    LOADING: 'loading',
    SUCCESS: 'success',
    DENIED: 'denied',
    UNAVAILABLE: 'unavailable',
};

export function useGeolocation() {
    const [status, setStatus] = useState(GEOLOCATION_STATUS.IDLE);
    const [position, setPosition] = useState(null); // { lat, lng }
    const [error, setError] = useState(null);

    const request = useCallback(() => {
        if (!navigator.geolocation) {
            setStatus(GEOLOCATION_STATUS.UNAVAILABLE);
            setError("Géolocalisation non supportée par ce navigateur.");
            return;
        }

        setStatus(GEOLOCATION_STATUS.LOADING);
        setError(null);

        navigator.geolocation.getCurrentPosition(
            (pos) => {
                setPosition({ lat: pos.coords.latitude, lng: pos.coords.longitude });
                setStatus(GEOLOCATION_STATUS.SUCCESS);
            },
            (err) => {
                setStatus(err.code === 1
                    ? GEOLOCATION_STATUS.DENIED
                    : GEOLOCATION_STATUS.UNAVAILABLE
                );
                setError(err.code === 1
                    ? "Localisation refusée. Activez-la pour voir les distances."
                    : "Impossible d'obtenir votre position."
                );
            },
            { enableHighAccuracy: true, timeout: 8000, maximumAge: 300_000 }
        );
    }, []);

    // Demande automatique au montage
    useEffect(() => { request(); }, [request]);

    return { status, position, error, retry: request };
}