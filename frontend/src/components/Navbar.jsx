// src/components/Navbar.jsx
import { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { supabase } from '../lib/supabase';

export default function Navbar() {
    const [user, setUser] = useState(null);
    const navigate = useNavigate();
    const location = useLocation();

    useEffect(() => {
        supabase.auth.getUser().then(({ data: { user } }) => setUser(user));
        const { data: { subscription } } = supabase.auth.onAuthStateChange((_, session) => {
            setUser(session?.user || null);
        });
        return () => subscription.unsubscribe();
    }, []);

    const handleLogout = async () => {
        await supabase.auth.signOut();
        navigate('/');
    };

    const navItems = [
        { icon: '🏠', label: 'Accueil', path: '/' },
        { icon: '🔍', label: 'Recherche image', path: '/image-search' },
        ...(user ? [{ icon: '❤️', label: 'Favoris', path: '/favoris' }] : []),
    ];

    return (
        <>
            <style>{`
                @import url('https://fonts.googleapis.com/css2?family=Syne:wght@400;600;700;800&family=DM+Sans:opsz,wght@9..40,300;9..40,400;9..40,500;9..40,600&display=swap');

                .sk2-nav {
                    width: 240px;
                    height: 100vh;
                    position: fixed;
                    left: 0; top: 0;
                    background: #023047;
                    display: flex;
                    flex-direction: column;
                    z-index: 200;
                    font-family: 'DM Sans', sans-serif;
                    border-right: 1px solid rgba(33,158,188,0.15);
                }

                /* subtle teal glow top */
                .sk2-nav::before {
                    content: '';
                    position: absolute;
                    top: -60px; left: -60px;
                    width: 240px; height: 240px;
                    background: #219EBC;
                    border-radius: 50%;
                    opacity: 0.07;
                    pointer-events: none;
                }

                .sk2-logo {
                    padding: 24px 20px 20px;
                    display: flex;
                    align-items: center;
                    gap: 11px;
                    border-bottom: 1px solid rgba(142,202,230,0.1);
                    cursor: pointer;
                }

                .sk2-logo-mark {
                    width: 36px; height: 36px;
                    background: #FFB703;
                    border-radius: 10px;
                    display: flex; align-items: center; justify-content: center;
                    font-size: 18px;
                    flex-shrink: 0;
                }

                .sk2-logo-text {
                    font-family: 'Syne', sans-serif;
                    font-size: 18px;
                    font-weight: 800;
                    color: #ffffff;
                    letter-spacing: -0.03em;
                    line-height: 1;
                }

                .sk2-logo-text span {
                    color: #FFB703;
                }

                .sk2-logo-sub {
                    font-size: 10px;
                    color: rgba(142,202,230,0.5);
                    font-weight: 400;
                    margin-top: 2px;
                    letter-spacing: 0.04em;
                }

                .sk2-nav-section {
                    padding: 16px 12px 8px;
                    flex: 1;
                }

                .sk2-nav-label {
                    font-size: 10px;
                    font-weight: 600;
                    color: rgba(142,202,230,0.4);
                    letter-spacing: 0.1em;
                    text-transform: uppercase;
                    padding: 0 8px 8px;
                }

                .sk2-nav-item {
                    display: flex;
                    align-items: center;
                    gap: 10px;
                    padding: 10px 12px;
                    border-radius: 10px;
                    cursor: pointer;
                    margin-bottom: 2px;
                    transition: background 0.15s;
                    text-decoration: none;
                    border: none;
                    background: transparent;
                    width: 100%;
                    text-align: left;
                    font-family: 'DM Sans', sans-serif;
                }

                .sk2-nav-item:hover {
                    background: rgba(33,158,188,0.12);
                }

                .sk2-nav-item.active {
                    background: #FFB703;
                }

                .sk2-nav-item.active .sk2-item-label {
                    color: #023047;
                    font-weight: 700;
                }

                .sk2-nav-item.active .sk2-item-icon {
                    filter: none;
                }

                .sk2-item-icon {
                    font-size: 17px;
                    width: 22px;
                    text-align: center;
                    flex-shrink: 0;
                }

                .sk2-item-label {
                    font-size: 14px;
                    font-weight: 500;
                    color: rgba(255,255,255,0.78);
                    transition: color 0.15s;
                }

                .sk2-nav-item:hover .sk2-item-label {
                    color: #ffffff;
                }

                .sk2-divider {
                    height: 1px;
                    background: rgba(142,202,230,0.1);
                    margin: 0 12px;
                }

                .sk2-footer {
                    padding: 16px 12px 20px;
                }

                .sk2-user-info {
                    display: flex;
                    align-items: center;
                    gap: 10px;
                    padding: 10px 12px;
                    margin-bottom: 4px;
                }

                .sk2-avatar {
                    width: 32px; height: 32px;
                    background: rgba(33,158,188,0.2);
                    border: 1px solid rgba(33,158,188,0.35);
                    border-radius: 8px;
                    display: flex; align-items: center; justify-content: center;
                    font-size: 12px;
                    font-weight: 700;
                    color: #8ECAE6;
                    flex-shrink: 0;
                }

                .sk2-user-email {
                    font-size: 11px;
                    color: rgba(142,202,230,0.6);
                    overflow: hidden;
                    text-overflow: ellipsis;
                    white-space: nowrap;
                }

                .sk2-logout {
                    color: rgba(251,133,0,0.8) !important;
                }

                .sk2-logout:hover {
                    background: rgba(251,133,0,0.1) !important;
                }

                .sk2-logout:hover .sk2-item-label {
                    color: #FB8500 !important;
                }

                /* Bottom accent strip */
                .sk2-nav-bottom-accent {
                    height: 3px;
                    background: linear-gradient(90deg, #219EBC, #FFB703, #FB8500);
                    position: absolute;
                    bottom: 0; left: 0; right: 0;
                }

                @media (max-width: 768px) {
                    .sk2-nav {
                        width: 64px;
                    }
                    .sk2-logo-text, .sk2-logo-sub, .sk2-item-label,
                    .sk2-nav-label, .sk2-user-email, .sk2-user-info > div {
                        display: none;
                    }
                    .sk2-logo { justify-content: center; padding: 20px 0; }
                    .sk2-nav-item { justify-content: center; }
                    .sk2-user-info { justify-content: center; }
                }
            `}</style>

            <nav className="sk2-nav">
                {/* LOGO */}
                <div className="sk2-logo" onClick={() => navigate('/')}>
                    <div className="sk2-logo-mark">🔍</div>
                    <div>
                        <div className="sk2-logo-text">Seek<span>ayen</span></div>
                        <div className="sk2-logo-sub">Comparez en temps réel</div>
                    </div>
                </div>

                {/* MENU */}
                <div className="sk2-nav-section">
                    <div className="sk2-nav-label">Menu</div>
                    {navItems.map(item => {
                        const isActive = location.pathname === item.path;
                        return (
                            <button
                                key={item.path}
                                className={`sk2-nav-item ${isActive ? 'active' : ''}`}
                                onClick={() => navigate(item.path)}
                            >
                                <span className="sk2-item-icon">{item.icon}</span>
                                <span className="sk2-item-label">{item.label}</span>
                            </button>
                        );
                    })}
                </div>

                {/* FOOTER */}
                <div className="sk2-divider" />
                <div className="sk2-footer">
                    {user ? (
                        <>
                            <div className="sk2-user-info">
                                <div className="sk2-avatar">
                                    {user.email?.[0]?.toUpperCase() || '👤'}
                                </div>
                                <div>
                                    <div style={{ fontSize: 11, fontWeight: 600, color: 'rgba(255,255,255,0.75)', marginBottom: 1 }}>
                                        Mon compte
                                    </div>
                                    <div className="sk2-user-email">{user.email}</div>
                                </div>
                            </div>
                            <button className="sk2-nav-item sk2-logout" onClick={handleLogout}>
                                <span className="sk2-item-icon">🚪</span>
                                <span className="sk2-item-label" style={{ color: 'rgba(251,133,0,0.8)' }}>Déconnexion</span>
                            </button>
                        </>
                    ) : (
                        <button className="sk2-nav-item" onClick={() => navigate('/login')}>
                            <span className="sk2-item-icon">🔑</span>
                            <span className="sk2-item-label">Se connecter</span>
                        </button>
                    )}
                </div>

                <div className="sk2-nav-bottom-accent" />
            </nav>
        </>
    );
}
