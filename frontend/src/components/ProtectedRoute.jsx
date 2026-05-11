// src/components/ProtectedRoute.jsx
import { useState, useEffect } from 'react';
import { Navigate } from 'react-router-dom';
import { supabase } from '../lib/supabase';

export default function ProtectedRoute({ children, requiredRole }) {
    const [status, setStatus] = useState('loading');

    useEffect(() => {
        const check = async () => {
            const { data: { user } } = await supabase.auth.getUser();
            if (!user) { setStatus('denied'); return; }

            // Lire le rôle depuis la table profiles
            const { data: profile } = await supabase
                .from('profiles')
                .select('role')
                .eq('id', user.id)
                .single();

            if (requiredRole === 'admin' && profile?.role === 'admin') {
                setStatus('allowed');
            } else {
                setStatus('denied');
            }
        };
        check();
    }, []);

    if (status === 'loading') return (
        <div style={{
            minHeight: '100vh', display: 'flex',
            alignItems: 'center', justifyContent: 'center',
            background: '#023047', color: '#FFB703',
            fontFamily: 'sans-serif', fontSize: 16
        }}>
            Vérification en cours...
        </div>
    );

    if (status === 'denied') return <Navigate to="/login" replace />;
    return children;
}