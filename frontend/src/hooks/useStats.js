// src/hooks/useStats.js
import { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';

export function useStats() {
    const [stats, setStats] = useState({ produits: null, boutiques: null, wilaya: null });

    useEffect(() => {
        const load = async () => {
            const [{ count: nbProduits }, { count: nbBoutiques }] = await Promise.all([
                supabase.from('produits').select('*', { count: 'exact', head: true }),
                supabase.from('boutiques').select('*', { count: 'exact', head: true }).eq('actif', true),
            ]);
            setStats({
                produits: nbProduits ?? '—',
                boutiques: nbBoutiques ?? '—',
            });
        };
        load();
    }, []);

    return stats;
}