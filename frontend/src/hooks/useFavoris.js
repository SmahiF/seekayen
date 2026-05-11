// src/hooks/useFavoris.js
import { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import { useAuth } from './useAuth';

export const useFavoris = () => {
    const { user } = useAuth();
    const [favoris, setFavoris] = useState([]);
    const [loading, setLoading] = useState(true); // ← IMPORTANT : COMMENCE À TRUE

    useEffect(() => {
        if (user) {
            loadFavoris();
        } else {
            setFavoris([]);
            setLoading(false); // ← IMPORTANT
        }
    }, [user]);

    const loadFavoris = async () => {
        if (!user) {
            setLoading(false);
            return;
        }

        try {
            setLoading(true);
            console.log('🔄 Chargement favoris pour user:', user.id);

            const { data, error } = await supabase
                .from('favoris')
                .select(`
                    id,
                    produit_id,
                    date_ajout,
                    produits (
                        id,
                        nom,
                        prix,
                        image_url,
                        marque,
                        boutique_id,
                        boutiques (
                            nom
                        )
                    )
                `)
                .eq('user_id', user.id)
                .order('date_ajout', { ascending: false });

            if (error) {
                console.error('❌ Erreur Supabase:', error);
                throw error;
            }

            console.log('✅ Favoris chargés:', data?.length || 0);
            setFavoris(data || []);
        } catch (error) {
            console.error('❌ Error loading favoris:', error);
            setFavoris([]);
        } finally {
            setLoading(false);
        }
    };

    const isFavori = (produitId) => {
        if (!favoris || !Array.isArray(favoris)) return false;
        return favoris.some(f => f.produit_id === produitId);
    };

    const toggleFavori = async (produitId) => {
        if (!user) {
            console.log('❌ User non connecté');
            return { success: false, error: 'Non connecté' };
        }

        try {
            const alreadyFavoris = isFavori(produitId);
            console.log('🔄 Toggle favori:', { produitId, alreadyFavoris });

            if (alreadyFavoris) {
                // RETIRER
                const { error } = await supabase
                    .from('favoris')
                    .delete()
                    .eq('user_id', user.id)
                    .eq('produit_id', produitId);

                if (error) throw error;

                console.log('✅ Favori retiré');
                setFavoris(prev => prev.filter(f => f.produit_id !== produitId));
            } else {
                // AJOUTER
                const { error } = await supabase
                    .from('favoris')
                    .insert({
                        user_id: user.id,
                        produit_id: produitId
                    });

                if (error) throw error;

                console.log('✅ Favori ajouté');
                await loadFavoris();
            }

            return { success: true };
        } catch (error) {
            console.error('❌ Error toggling favori:', error);
            return { success: false, error: error.message };
        }
    };

    return {
        favoris: favoris || [],
        loading, // ← RETOURNER LOADING
        isFavori,
        toggleFavori,
        refreshFavoris: loadFavoris
    };
};