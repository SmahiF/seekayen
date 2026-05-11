import { useState } from 'react'
import { supabase } from '../lib/supabase'
import { useNavigate } from 'react-router-dom'
import '../styles/seekayen.css'

export default function BoutiqueLogin() {
    const navigate = useNavigate()
    const [email, setEmail] = useState('')
    const [password, setPassword] = useState('')
    const [loading, setLoading] = useState(false)
    const [error, setError] = useState('')

    const handleLogin = async () => {
        setLoading(true)
        setError('')
        const { data, error: authError } = await supabase.auth.signInWithPassword({ email, password })
        if (authError) { setError(authError.message); setLoading(false); return }

        const { data: boutique } = await supabase
            .from('boutiques').select('statut').eq('user_id', data.user.id).single()

        if (!boutique) {
            setError('Compte boutique introuvable')
            await supabase.auth.signOut(); setLoading(false); return
        }
        if (boutique.statut !== 'active') {
            setError('Votre compte est en attente de validation')
            await supabase.auth.signOut(); setLoading(false); return
        }
        navigate('/boutique-dashboard')
    }

    return (
        <div className="sk-auth-bg">
            <div style={{ width: '100%', maxWidth: 420 }}>

                {/* Back link */}
                <a href="/" style={{ display: 'inline-flex', alignItems: 'center', gap: 6, color: 'rgba(255,255,255,.65)', fontSize: 13, textDecoration: 'none', marginBottom: 20 }}>
                    ← Retour au site
                </a>

                <div className="sk-auth-card">
                    <div className="sk-auth-logo">
                        <div className="sk-auth-logo-mark">🏪</div>
                        <h1 className="sk-auth-title">Espace Boutique</h1>
                        <p className="sk-auth-sub">Connectez-vous pour gérer vos produits</p>
                    </div>

                    {error && (
                        <div className="sk-alert sk-alert-error">
                            <span>⚠</span> {error}
                        </div>
                    )}

                    <div className="sk-input-wrap">
                        <label className="sk-label">Email</label>
                        <input
                            type="email"
                            className="sk-input"
                            placeholder="boutique@exemple.com"
                            value={email}
                            onChange={e => setEmail(e.target.value)}
                        />
                    </div>

                    <div className="sk-input-wrap" style={{ marginBottom: 24 }}>
                        <label className="sk-label">Mot de passe</label>
                        <input
                            type="password"
                            className="sk-input"
                            placeholder="••••••••"
                            value={password}
                            onChange={e => setPassword(e.target.value)}
                            onKeyPress={e => e.key === 'Enter' && handleLogin()}
                        />
                    </div>

                    <button
                        onClick={handleLogin}
                        disabled={loading}
                        className="sk-btn sk-btn-primary sk-btn-lg sk-btn-full"
                    >
                        {loading ? 'Connexion en cours...' : 'Se connecter'}
                    </button>

                    <div style={{ display: 'flex', alignItems: 'center', gap: 12, margin: '20px 0' }}>
                        <div style={{ flex: 1, height: 1, background: 'var(--sk-border)' }} />
                        <span style={{ fontSize: 12, color: 'var(--sk-faint)' }}>ou</span>
                        <div style={{ flex: 1, height: 1, background: 'var(--sk-border)' }} />
                    </div>

                    <div style={{ background: 'var(--sk-surface)', borderRadius: 'var(--sk-radius-md)', padding: '16px', textAlign: 'center' }}>
                        <p style={{ fontSize: 13, color: 'var(--sk-muted)', marginBottom: 10 }}>Pas encore partenaire ?</p>
                        <button onClick={() => navigate('/inscription-boutique')} className="sk-btn sk-btn-teal sk-btn-full">
                            Inscrire ma boutique
                        </button>
                    </div>
                </div>
            </div>
        </div>
    )
}