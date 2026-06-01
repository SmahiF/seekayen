// src/components/FavoriteButton.jsx
import { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import { useNavigate } from 'react-router-dom';
import Modal from './Modal';

export default function FavoriteButton({ produitId }) {
    const [estFavori, setEstFavori] = useState(false);
    const [loading, setLoading] = useState(false);
    const [modalOuverte, setModalOuverte] = useState(false);
    const navigate = useNavigate();

    useEffect(() => { checkIfFavorite(); }, [produitId]);

    const checkIfFavorite = async () => {
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) return;
        const { data } = await supabase.from('favoris').select('id')
            .eq('user_id', user.id).eq('produit_id', produitId).single();
        setEstFavori(!!data);
    };

    const handleClick = async (e) => {
        e.stopPropagation();
        e.preventDefault();
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) { setModalOuverte(true); return; }
        setLoading(true);
        try {
            if (estFavori) {
                await supabase.from('favoris').delete()
                    .eq('user_id', user.id).eq('produit_id', produitId);
                setEstFavori(false);
            } else {
                await supabase.from('favoris').insert({ user_id: user.id, produit_id: produitId });
                setEstFavori(true);
            }
        } catch (err) { console.error(err); }
        finally { setLoading(false); }
    };

    return (
        <>
            <button
                onClick={handleClick}
                disabled={loading}
                title={estFavori ? 'Retirer des favoris' : 'Ajouter aux favoris'}
                style={{
                    width: 36, height: 36, borderRadius: '50%',
                    border: estFavori ? 'none' : '1.5px solid #e5e7eb',
                    background: estFavori ? '#FEE2E2' : '#fff',
                    fontSize: 18, cursor: loading ? 'not-allowed' : 'pointer',
                    opacity: loading ? 0.5 : 1,
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    transition: 'all .15s',
                    boxShadow: '0 1px 4px rgba(0,0,0,.10)', flexShrink: 0,
                }}
            >
                {loading ? '⏳' : estFavori ? '❤️' : '🤍'}
            </button>

            <Modal
                ouvert={modalOuverte}
                onFermer={() => setModalOuverte(false)}
                icone="❤️"
                titre="Enregistrez vos favoris"
                description="Créez un compte gratuit pour retrouver vos produits préférés à tout moment et comparer les prix."
                btnPrincipal="Créer un compte"
                btnSecondaire="Plus tard"
                onPrincipal={() => navigate('/login')}
            />
        </>
    );
}