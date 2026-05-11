// src/pages/Favoris.jsx
import { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import { useNavigate } from 'react-router-dom';
import Navbar from '../components/Navbar';

export default function Favoris() {
    const [user, setUser] = useState(null);
    const [favoris, setFavoris] = useState([]);
    const [loading, setLoading] = useState(true);
    const navigate = useNavigate();

    useEffect(() => {
        loadUserAndFavoris();
    }, []);

    const loadUserAndFavoris = async () => {
        // 1. Charger l'utilisateur
        const { data: { user } } = await supabase.auth.getUser();
        setUser(user);

        if (!user) {
            setLoading(false);
            return;
        }

        // 2. Charger ses favoris
        const { data } = await supabase
            .from('favoris')
            .select(`
                id,
                produit_id,
                produits (
                    id,
                    nom,
                    prix,
                    image_url,
                    marque,
                    boutiques (nom)
                )
            `)
            .eq('user_id', user.id);

        setFavoris(data || []);
        setLoading(false);
    };

    const removeFavori = async (produitId) => {
        await supabase
            .from('favoris')
            .delete()
            .eq('user_id', user.id)
            .eq('produit_id', produitId);

        setFavoris(favoris.filter(f => f.produit_id !== produitId));
    };

    if (loading) {
        return (
            <div style={{ display: 'flex' }}>
                <Navbar />
                <div style={{ marginLeft: '250px', padding: '40px', width: '100%' }}>
                    Chargement...
                </div>
            </div>
        );
    }

    if (!user) {
        return (
            <div style={{ display: 'flex' }}>
                <Navbar />
                <div style={{ marginLeft: '250px', padding: '40px', textAlign: 'center' }}>
                    <h2 style={{ fontSize: '24px', marginBottom: '16px' }}>🔒 Connexion requise</h2>
                    <button
                        onClick={() => navigate('/login')}
                        style={{
                            padding: '12px 24px',
                            background: '#9333EA',
                            color: 'white',
                            border: 'none',
                            borderRadius: '8px',
                            cursor: 'pointer',
                        }}
                    >
                        Se connecter
                    </button>
                </div>
            </div>
        );
    }

    return (
        <div style={{ display: 'flex' }}>
            <Navbar />
            <div style={{ marginLeft: '250px', padding: '40px', width: 'calc(100% - 250px)' }}>
                <h1 style={{ fontSize: '32px', fontWeight: 'bold', marginBottom: '30px' }}>
                    ❤️ Mes Favoris ({favoris.length})
                </h1>

                {favoris.length === 0 ? (
                    <div style={{ textAlign: 'center', padding: '40px' }}>
                        <div style={{ fontSize: '64px', marginBottom: '16px' }}>💔</div>
                        <p style={{ fontSize: '18px', color: '#6B7280' }}>
                            Aucun favori pour l'instant
                        </p>
                    </div>
                ) : (
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: '20px' }}>
                        {favoris.map((fav) => {
                            const produit = fav.produits;
                            return (
                                <div
                                    key={fav.id}
                                    style={{
                                        background: 'white',
                                        borderRadius: '12px',
                                        padding: '16px',
                                        border: '1px solid #E5E7EB',
                                    }}
                                >
                                    {produit.image_url && (
                                        <img
                                            src={produit.image_url}
                                            alt={produit.nom}
                                            style={{
                                                width: '100%',
                                                height: '200px',
                                                objectFit: 'cover',
                                                borderRadius: '8px',
                                                marginBottom: '12px',
                                            }}
                                        />
                                    )}
                                    <h3 style={{ fontWeight: 'bold', fontSize: '16px', marginBottom: '8px' }}>
                                        {produit.nom}
                                    </h3>
                                    <p style={{ fontSize: '20px', color: '#9333EA', fontWeight: 'bold', marginBottom: '12px' }}>
                                        {produit.prix.toLocaleString('fr-DZ')} DA
                                    </p>
                                    <button
                                        onClick={() => removeFavori(produit.id)}
                                        style={{
                                            width: '100%',
                                            padding: '10px',
                                            background: '#FEE2E2',
                                            color: '#DC2626',
                                            border: 'none',
                                            borderRadius: '8px',
                                            cursor: 'pointer',
                                            fontWeight: '600',
                                        }}
                                    >
                                        💔 Retirer
                                    </button>
                                </div>
                            );
                        })}
                    </div>
                )}
            </div>
        </div>
    );
}