// src/components/Modal.jsx
import { useEffect } from 'react';

export default function Modal({ ouvert, onFermer, icone, titre, description, btnPrincipal, btnSecondaire, onPrincipal }) {
    useEffect(() => {
        const handler = (e) => { if (e.key === 'Escape') onFermer(); };
        if (ouvert) document.addEventListener('keydown', handler);
        return () => document.removeEventListener('keydown', handler);
    }, [ouvert, onFermer]);

    if (!ouvert) return null;

    return (
        <div
            onClick={onFermer}
            style={{
                position: 'fixed', inset: 0, zIndex: 9999,
                background: 'rgba(2,48,71,0.55)',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                padding: '24px',
                backdropFilter: 'blur(2px)',
            }}
        >
            <div
                onClick={e => e.stopPropagation()}
                style={{
                    background: '#fff', borderRadius: 16, padding: '28px 24px',
                    maxWidth: 360, width: '100%',
                    boxShadow: '0 20px 60px rgba(2,48,71,0.18)',
                    fontFamily: "'DM Sans', sans-serif",
                    animation: 'modalIn .18s ease',
                }}
            >
                <style>{`@keyframes modalIn { from { opacity:0; transform:translateY(8px) scale(.97) } to { opacity:1; transform:none } }`}</style>

                {icone && (
                    <div style={{
                        width: 48, height: 48, borderRadius: '50%',
                        background: '#FEF3C7', display: 'flex',
                        alignItems: 'center', justifyContent: 'center',
                        fontSize: 22, marginBottom: 16,
                    }}>
                        {icone}
                    </div>
                )}

                <h3 style={{ fontSize: 17, fontWeight: 700, color: '#023047', marginBottom: 8, fontFamily: "'Syne', sans-serif" }}>
                    {titre}
                </h3>
                <p style={{ fontSize: 14, color: '#4A6274', lineHeight: 1.6, marginBottom: 24 }}>
                    {description}
                </p>

                <div style={{ display: 'flex', gap: 10 }}>
                    {btnSecondaire && (
                        <button
                            onClick={onFermer}
                            style={{
                                flex: 1, padding: '10px', borderRadius: 10,
                                border: '1.5px solid #DDE9F0', background: '#F9FCFD',
                                fontSize: 14, fontWeight: 600, color: '#4A6274',
                                cursor: 'pointer', fontFamily: "'DM Sans', sans-serif",
                            }}
                        >
                            {btnSecondaire}
                        </button>
                    )}
                    <button
                        onClick={() => { onPrincipal?.(); onFermer(); }}
                        style={{
                            flex: 2, padding: '10px', borderRadius: 10,
                            border: 'none', background: '#023047',
                            fontSize: 14, fontWeight: 700, color: '#FFB703',
                            cursor: 'pointer', fontFamily: "'DM Sans', sans-serif",
                        }}
                    >
                        {btnPrincipal}
                    </button>
                </div>
            </div>
        </div>
    );
}