import { useState } from 'react';
import { supabase } from '../lib/supabase';
import { useNavigate } from 'react-router-dom';
import '../styles/seekayen.css';

export default function Login() {
  const navigate = useNavigate();
  const [isLogin, setIsLogin] = useState(true);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');






  const handleLogin = async () => {
    if (!email || !password) { setError('Email et mot de passe obligatoires'); return; }
    setLoading(true); setError('');

    const { data, error: authError } = await supabase.auth.signInWithPassword({ email, password });
    if (authError) { setError(authError.message); setLoading(false); return; }

    // Lire le rôle depuis profiles
    const { data: profile } = await supabase
      .from('profiles')
      .select('role')
      .eq('id', data.user.id)
      .single();

    if (profile?.role === 'admin') {
      navigate('/admin');
    } else {
      navigate('/');
    }
  };


  const handleSignup = async () => {
    if (!email || !password) {
      setError('Email et mot de passe obligatoires');
      return;
    }

    if (password.length < 6) {
      setError('Mot de passe minimum 6 caractères');
      return;
    }

    if (password !== confirmPassword) {
      setError('Les mots de passe ne correspondent pas');
      return;
    }

    setLoading(true);
    setError('');

    const { error: authError } = await supabase.auth.signUp({
      email,
      password
    });

    if (authError) {
      setError(authError.message);
      setLoading(false);
      return;
    }

    setSuccess('✅ Compte créé ! Vous pouvez maintenant vous connecter.');
    setIsLogin(true);
    setPassword('');
    setConfirmPassword('');
    setLoading(false);
  };

  return (
    <div className="sk-auth-bg">
      <div style={{ width: '100%', maxWidth: 420 }}>

        <a href="/"
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 6,
            color: 'rgba(255,255,255,.65)',
            fontSize: 13,
            textDecoration: 'none',
            marginBottom: 20
          }}
        >
          ← Retour à l'accueil
        </a>

        <div className="sk-auth-card">
          <div className="sk-auth-logo">
            <div className="sk-auth-logo-mark" style={{ background: 'var(--sk-surface)' }}>
              🔍
            </div>
            <h1 className="sk-auth-title">{isLogin ? 'Connexion' : 'Inscription'}</h1>
            <p className="sk-auth-sub">Seekayen — Espace client</p>
          </div>

          {/* Toggle */}
          <div
            style={{
              display: 'flex',
              background: 'var(--sk-surface)',
              borderRadius: 10,
              padding: 4,
              marginBottom: 24
            }}
          >
            {[
              ['login', 'Se connecter'],
              ['signup', "S'inscrire"]
            ].map(([id, label]) => (
              <button
                key={id}
                onClick={() => {
                  setIsLogin(id === 'login');
                  setError('');
                  setSuccess('');
                }}
                style={{
                  flex: 1,
                  padding: '8px',
                  border: 'none',
                  borderRadius: 8,
                  fontSize: 13,
                  fontWeight: 600,
                  cursor: 'pointer',
                  background: (isLogin ? id === 'login' : id === 'signup')
                    ? 'var(--sk-card)'
                    : 'transparent',
                  color: (isLogin ? id === 'login' : id === 'signup')
                    ? 'var(--sk-prussian)'
                    : 'var(--sk-muted)',
                  boxShadow: (isLogin ? id === 'login' : id === 'signup')
                    ? 'var(--sk-shadow-sm)'
                    : 'none',
                  transition: 'all .15s',
                  fontFamily: 'var(--sk-font)'
                }}
              >
                {label}
              </button>
            ))}
          </div>

          {error && (
            <div className="sk-alert sk-alert-error">
              <span>⚠</span> {error}
            </div>
          )}
          {success && <div className="sk-alert sk-alert-success">{success}</div>}

          <div className="sk-input-wrap">
            <label className="sk-label">Email</label>
            <input
              type="email"
              className="sk-input"
              placeholder="votre@email.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>

          <div className="sk-input-wrap" style={{ marginBottom: isLogin ? 24 : 16 }}>
            <label className="sk-label">Mot de passe</label>
            <input
              type="password"
              className="sk-input"
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              onKeyPress={(e) => e.key === 'Enter' && (isLogin ? handleLogin() : handleSignup())}
            />
          </div>

          {!isLogin && (
            <div className="sk-input-wrap" style={{ marginBottom: 24 }}>
              <label className="sk-label">Confirmer le mot de passe</label>
              <input
                type="password"
                className="sk-input"
                placeholder="••••••••"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                onKeyPress={(e) => e.key === 'Enter' && handleSignup()}
              />
            </div>
          )}

          <button
            onClick={isLogin ? handleLogin : handleSignup}
            disabled={loading}
            className="sk-btn sk-btn-primary sk-btn-lg sk-btn-full"
          >
            {loading ? 'Chargement...' : isLogin ? 'Se connecter' : "S'inscrire"}
          </button>

          <div style={{ position: 'relative', margin: '20px 0' }}>
            <div style={{ height: 1, background: 'var(--sk-border)' }} />
            <span
              style={{
                position: 'absolute',
                top: '50%',
                left: '50%',
                transform: 'translate(-50%,-50%)',
                background: 'var(--sk-card)',
                padding: '0 12px',
                fontSize: 12,
                color: 'var(--sk-faint)'
              }}
            >
              ou
            </span>
          </div>

          <div style={{ background: 'var(--sk-surface)', borderRadius: 10, padding: 16, textAlign: 'center' }}>
            <p style={{ fontSize: 13, color: 'var(--sk-muted)', marginBottom: 10 }}>
              🏪 Vous êtes une boutique ?
            </p>
            <button onClick={() => navigate('/boutique-login')} className="sk-btn sk-btn-teal sk-btn-full">
              Espace boutique
            </button>
          </div>
        </div>
      </div>
    </div>);
}