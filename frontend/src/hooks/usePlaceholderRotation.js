// src/hooks/usePlaceholderRotation.js
import { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';

// Fallback si la base est vide
const PLACEHOLDERS_DEFAUT = [
    'Ex: Robe d\'été fleurie…',
    'Ex: Sac à main beige…',
    'Ex: Collier doré…',
    'Ex: Chaussures à talons…',
    'Ex: Foulard en soie…',
];

export function usePlaceholderRotation() {
    const [placeholders, setPlaceholders] = useState(PLACEHOLDERS_DEFAUT);
    const [index, setIndex] = useState(0);
    const [visible, setVisible] = useState(true);

    // Charger quelques vrais noms de produits pour les placeholders
    useEffect(() => {
        const load = async () => {
            const { data } = await supabase
                .from('produits')
                .select('nom')
                .limit(8)
                .order('created_at', { ascending: false });

            if (data?.length >= 3) {
                setPlaceholders(data.map(p => `Ex: ${p.nom.slice(0, 30)}…`));
            }
        };
        load();
    }, []);

    // Rotation toutes les 3 secondes avec fondu
    useEffect(() => {
        const timer = setInterval(() => {
            setVisible(false);
            setTimeout(() => {
                setIndex(i => (i + 1) % placeholders.length);
                setVisible(true);
            }, 200);
        }, 3000);
        return () => clearInterval(timer);
    }, [placeholders.length]);

    return {
        placeholder: placeholders[index],
        visible,
    };
}