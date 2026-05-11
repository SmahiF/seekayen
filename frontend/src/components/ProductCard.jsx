// src/components/ProductCard.jsx
import FavoriteButton from './FavoriteButton';

export default function ProductCard({ product }) {
    const { id, nom, prix, image_url, en_stock, quantite, boutique } = product;

    const stockColor = (quantite || 0) > 10 ? '#059669'
        : (quantite || 0) > 0 ? '#D97706'
            : '#DC2626';

    const stockBg = (quantite || 0) > 10 ? '#D1FAE5'
        : (quantite || 0) > 0 ? '#FEF3C7'
            : '#FEE2E2';

    const stockLabel = (quantite || 0) > 10 ? '✓ Disponible'
        : (quantite || 0) > 0 ? `⚠ ${quantite} restants`
            : '✕ Rupture';

    return (
        <div style={{
            background: '#ffffff',
            border: '1px solid #e2ecf1',
            borderRadius: 16,
            overflow: 'hidden',
            display: 'flex',
            flexDirection: 'column',
            transition: 'transform 0.18s, box-shadow 0.18s',
            position: 'relative',
            cursor: 'default',
        }}
            onMouseEnter={e => {
                e.currentTarget.style.transform = 'translateY(-3px)';
                e.currentTarget.style.boxShadow = '0 12px 32px rgba(2,48,71,0.1)';
            }}
            onMouseLeave={e => {
                e.currentTarget.style.transform = 'translateY(0)';
                e.currentTarget.style.boxShadow = 'none';
            }}
        >
            {/* FAVORITE */}
            <div style={{ position: 'absolute', top: 10, right: 10, zIndex: 10 }}>
                <FavoriteButton produitId={id} />
            </div>

            {/* IMAGE */}
            <div style={{ position: 'relative', overflow: 'hidden', height: 200, background: '#f4f8fb' }}>
                <img
                    src={image_url || 'https://placehold.co/300x200/e2ecf1/4A6274?text=Photo'}
                    alt={nom}
                    style={{
                        width: '100%',
                        height: '100%',
                        objectFit: 'cover',
                        display: 'block',
                        transition: 'transform 0.3s',
                    }}
                    onMouseEnter={e => e.target.style.transform = 'scale(1.04)'}
                    onMouseLeave={e => e.target.style.transform = 'scale(1)'}
                />
                {/* Stock badge overlay */}
                <span style={{
                    position: 'absolute',
                    bottom: 8,
                    left: 8,
                    background: stockBg,
                    color: stockColor,
                    fontSize: 11,
                    fontWeight: 700,
                    padding: '3px 9px',
                    borderRadius: 99,
                    fontFamily: "'DM Sans', sans-serif",
                }}>
                    {stockLabel}
                </span>
            </div>

            {/* BODY */}
            <div style={{ padding: '14px 16px 16px', flex: 1, display: 'flex', flexDirection: 'column' }}>
                <h3 style={{
                    fontSize: 14,
                    fontWeight: 700,
                    color: '#023047',
                    marginBottom: 6,
                    lineHeight: 1.35,
                    fontFamily: "'Syne', sans-serif",
                    display: '-webkit-box',
                    WebkitLineClamp: 2,
                    WebkitBoxOrient: 'vertical',
                    overflow: 'hidden',
                }}>
                    {nom}
                </h3>

                <p style={{
                    fontSize: 20,
                    fontWeight: 800,
                    color: '#219EBC',
                    marginBottom: 10,
                    fontFamily: "'Syne', sans-serif",
                    letterSpacing: '-0.02em',
                }}>
                    {prix?.toLocaleString('fr-DZ')} <span style={{ fontSize: 13, fontWeight: 600 }}>DA</span>
                </p>

                {/* BOUTIQUE */}
                {boutique && (
                    <div style={{
                        borderTop: '1px solid #e8f1f5',
                        paddingTop: 10,
                        marginTop: 'auto',
                    }}>
                        <p style={{ fontSize: 13, fontWeight: 600, color: '#023047', marginBottom: 2 }}>
                            🏪 {boutique.nom}
                        </p>
                        <p style={{ fontSize: 11, color: '#4A6274', marginBottom: 10 }}>
                            📍 {boutique.commune ? `${boutique.commune}, ` : ''}{boutique.wilaya}
                        </p>

                        <div style={{ display: 'flex', gap: 6 }}>
                            <a
                                href={`tel:${boutique.telephone}`}
                                style={{
                                    flex: 1,
                                    textAlign: 'center',
                                    padding: '8px 6px',
                                    background: '#023047',
                                    color: '#FFB703',
                                    borderRadius: 8,
                                    fontSize: 12,
                                    fontWeight: 700,
                                    textDecoration: 'none',
                                    fontFamily: "'DM Sans', sans-serif",
                                    transition: 'background 0.15s',
                                }}
                                onMouseEnter={e => e.target.style.background = '#034a68'}
                                onMouseLeave={e => e.target.style.background = '#023047'}
                            >
                                📞 Appeler
                            </a>

                            {boutique.whatsapp && (
                                <a
                                    href={`https://wa.me/${boutique.whatsapp}`}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    style={{
                                        flex: 1,
                                        textAlign: 'center',
                                        padding: '8px 6px',
                                        background: '#25D366',
                                        color: '#ffffff',
                                        borderRadius: 8,
                                        fontSize: 12,
                                        fontWeight: 700,
                                        textDecoration: 'none',
                                        fontFamily: "'DM Sans', sans-serif",
                                        transition: 'background 0.15s',
                                    }}
                                    onMouseEnter={e => e.target.style.background = '#1ebe59'}
                                    onMouseLeave={e => e.target.style.background = '#25D366'}
                                >
                                    💬 WhatsApp
                                </a>
                            )}

                            <a
                                href={`https://maps.google.com/?q=${boutique.latitude},${boutique.longitude}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                style={{
                                    padding: '8px 10px',
                                    background: '#f4f8fb',
                                    color: '#4A6274',
                                    borderRadius: 8,
                                    fontSize: 14,
                                    textDecoration: 'none',
                                    border: '1px solid #e2ecf1',
                                    transition: 'background 0.15s',
                                    display: 'flex',
                                    alignItems: 'center',
                                }}
                                onMouseEnter={e => e.currentTarget.style.background = '#e8f1f5'}
                                onMouseLeave={e => e.currentTarget.style.background = '#f4f8fb'}
                                title="Voir sur Maps"
                            >
                                📍
                            </a>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
}
