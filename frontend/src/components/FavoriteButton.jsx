// src/components/FavoriteButton.jsx
import { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import { useNavigate } from 'react-router-dom';

export default function FavoriteButton({ produitId }) {
    const [estFavori, setEstFavori] = useState(false);
    const [loading, setLoading] = useState(false);
    const navigate = useNavigate();

    // Vérifier  c'est un favori au chargement
    const checkIfFavorite = async () => {
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) return;

        const { data } = await supabase
            .from('favoris')
            .select('id')
            .eq('user_id', user.id)
            .eq('produit_id', produitId)
            .single();

        setEstFavori(!!data);
    };

    useEffect(() => {
        checkIfFavorite();
    }, [produitId]);

    const handleClick = async (e) => {
        e.stopPropagation();
        e.preventDefault();

        // 1. VÉRIFIER SI CONNECTÉ
        const { data: { user } } = await supabase.auth.getUser();

        if (!user) {
            // SI PAS CONNECTÉ → POPUP
            if (confirm('⚠️ Vous devez créer un compte pour ajouter des favoris.\n\nVoulez-vous créer un compte maintenant ?')) {
                navigate('/login');
            }
            return;
        }

        // 2. SI CONNECTÉ → TOGGLE FAVORI
        setLoading(true);

        try {
            if (estFavori) {
                // RETIRER
                await supabase
                    .from('favoris')
                    .delete()
                    .eq('user_id', user.id)
                    .eq('produit_id', produitId);

                setEstFavori(false);
            } else {
                // AJOUTER
                await supabase
                    .from('favoris')
                    .insert({
                        user_id: user.id,
                        produit_id: produitId
                    });

                setEstFavori(true);
            }
        } catch (error) {
            console.error('Erreur favori:', error);
        } finally {
            setLoading(false);
        }
    };

    return (
        <button
            onClick={handleClick}
            disabled={loading}
            title={estFavori ? 'Retirer des favoris' : 'Ajouter aux favoris'}
            style={{
                width: 36,
                height: 36,
                borderRadius: '50%',
                border: estFavori ? 'none' : '1.5px solid #e5e7eb',
                background: estFavori ? '#FEE2E2' : '#fff',
                fontSize: 18,
                cursor: loading ? 'not-allowed' : 'pointer',
                opacity: loading ? 0.5 : 1,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                transition: 'all .15s',
                boxShadow: '0 1px 4px rgba(0,0,0,.10)',
                flexShrink: 0,
            }}
        >
            {loading ? '⏳' : estFavori ? '❤️' : '🤍'}
        </button>
    );
}