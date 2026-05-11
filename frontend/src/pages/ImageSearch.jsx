import { useState } from 'react'
import ProductCard from '../components/ProductCard'
import '../styles/seekayen.css'

export default function ImageSearch() {
    const [selectedImage, setSelectedImage] = useState(null)
    const [preview, setPreview] = useState(null)
    const [loading, setLoading] = useState(false)
    const [results, setResults] = useState([])
    const [recognizedText, setRecognizedText] = useState('')
    const [error, setError] = useState('')

    const handleImageSelect = (e) => {
        const file = e.target.files[0]
        if (file) {
            setSelectedImage(file)
            setPreview(URL.createObjectURL(file))
            setError(''); setResults(''); setRecognizedText('')
        }
    }

    const handleSearch = async () => {
        if (!selectedImage) return
        setLoading(true); setError('')
        try {
            const formData = new FormData()
            formData.append('file', selectedImage)
            const response = await fetch('http://localhost:8000/api/search-by-image', { method: 'POST', body: formData })
            const data = await response.json()
            if (data.error) { setError(data.error); setResults([]) }
            else { setRecognizedText(data.recognized_text || ''); setResults(data.products || []) }
        } catch {
            setError('Erreur de connexion. Vérifiez que le backend est lancé.')
        } finally { setLoading(false) }
    }

    const reset = () => {
        setPreview(null); setSelectedImage(null)
        setResults([]); setRecognizedText(''); setError('')
    }

    return (
        <div style={{ minHeight: '100vh', background: 'var(--sk-surface)', fontFamily: 'var(--sk-font)' }}>

            {/* NAVBAR */}
            <nav style={{
                background: 'var(--sk-prussian)', padding: '0 24px', height: 60,
                display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                position: 'sticky', top: 0, zIndex: 100,
            }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <div style={{ width: 32, height: 32, background: 'var(--sk-yellow)', borderRadius: 8, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 16 }}>🔍</div>
                    <span style={{ color: '#fff', fontWeight: 700, fontSize: 17 }}>Seekayen</span>
                </div>
                <a href="/" style={{ color: 'var(--sk-sky)', fontSize: 13, textDecoration: 'none', fontWeight: 500 }}>
                    ← Retour à l'accueil
                </a>
            </nav>

            <div style={{ maxWidth: 720, margin: '0 auto', padding: '40px 24px' }}>

                {/* Header */}
                <div style={{ textAlign: 'center', marginBottom: 32 }}>
                    <div style={{
                        width: 56, height: 56, borderRadius: 16,
                        background: 'linear-gradient(135deg, var(--sk-teal), var(--sk-prussian))',
                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                        fontSize: 26, margin: '0 auto 16px',
                    }}>📷</div>
                    <h1 style={{ fontSize: 26, fontWeight: 800, color: 'var(--sk-prussian)', letterSpacing: '-0.02em', marginBottom: 8 }}>
                        Recherche par photo
                    </h1>
                    <p style={{ color: 'var(--sk-muted)', fontSize: 14 }}>
                        Prenez une photo du produit — on trouve les boutiques qui l'ont en stock
                    </p>
                </div>

                {/* Upload zone */}
                <div className="sk-card" style={{ marginBottom: 16 }}>
                    <div style={{ padding: 24 }}>
                        {preview ? (
                            <div style={{ textAlign: 'center' }}>
                                <img
                                    src={preview} alt="Preview"
                                    style={{ maxHeight: 320, maxWidth: '100%', borderRadius: 10, objectFit: 'contain', marginBottom: 16 }}
                                />
                                <button onClick={reset} className="sk-btn sk-btn-danger sk-btn-sm">
                                    ✕ Changer l'image
                                </button>
                            </div>
                        ) : (
                            <label style={{ cursor: 'pointer', display: 'block' }}>
                                <div style={{
                                    border: '2px dashed var(--sk-border)',
                                    borderRadius: 12,
                                    padding: '48px 24px',
                                    textAlign: 'center',
                                    transition: 'border-color .15s',
                                }}>
                                    <div style={{ fontSize: 44, marginBottom: 12 }}>📸</div>
                                    <p style={{ fontSize: 15, fontWeight: 600, color: 'var(--sk-text)', marginBottom: 6 }}>
                                        Cliquez pour sélectionner une photo
                                    </p>
                                    <p style={{ fontSize: 13, color: 'var(--sk-muted)', marginBottom: 20 }}>
                                        ou prenez une photo directement avec votre caméra
                                    </p>
                                    <span className="sk-btn sk-btn-primary" style={{ pointerEvents: 'none' }}>
                                        📁 Choisir une photo
                                    </span>
                                    <input type="file" accept="image/*" capture="environment" onChange={handleImageSelect} style={{ display: 'none' }} />
                                </div>
                            </label>
                        )}
                    </div>
                </div>

                {/* Search button */}
                {preview && (
                    <button
                        onClick={handleSearch}
                        disabled={loading}
                        className="sk-btn sk-btn-primary sk-btn-lg sk-btn-full"
                        style={{ marginBottom: 20, background: loading ? 'var(--sk-muted)' : 'var(--sk-teal)' }}
                    >
                        {loading ? '🔄 Reconnaissance en cours...' : '🔍 Rechercher ce produit'}
                    </button>
                )}

                {/* Error */}
                {error && (
                    <div className="sk-alert sk-alert-error" style={{ marginBottom: 16 }}>
                        ⚠ {error}
                    </div>
                )}

                {/* Recognized text */}
                {recognizedText && (
                    <div style={{
                        background: 'linear-gradient(135deg, #EFF6FF, #E0F2FE)',
                        border: '1px solid #BFDBFE',
                        borderRadius: 12, padding: '16px 20px',
                        marginBottom: 20,
                    }}>
                        <p style={{ fontSize: 11, fontWeight: 600, color: 'var(--sk-teal)', letterSpacing: '.08em', textTransform: 'uppercase', marginBottom: 4 }}>Produit reconnu</p>
                        <p style={{ fontSize: 20, fontWeight: 700, color: 'var(--sk-prussian)' }}>{recognizedText}</p>
                    </div>
                )}

                {/* Results */}
                {results.length > 0 && (
                    <div>
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
                            <h2 style={{ fontSize: 17, fontWeight: 700, color: 'var(--sk-prussian)' }}>Résultats</h2>
                            <span className="sk-badge sk-badge-teal">{results.length} produit(s) trouvé(s)</span>
                        </div>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                            {results.map(p => <ProductCard key={p.id} product={p} />)}
                        </div>
                    </div>
                )}

                {/* No results */}
                {results.length === 0 && recognizedText && !loading && !error && (
                    <div className="sk-card" style={{ padding: '40px', textAlign: 'center' }}>
                        <div style={{ fontSize: 40, marginBottom: 12 }}>😔</div>
                        <p style={{ fontSize: 16, fontWeight: 600, color: 'var(--sk-text)', marginBottom: 4 }}>Aucun produit trouvé</p>
                        <p style={{ color: 'var(--sk-muted)', fontSize: 13, marginBottom: 20 }}>pour "{recognizedText}"</p>
                        <button onClick={reset} className="sk-btn sk-btn-primary">Essayer avec une autre photo</button>
                    </div>
                )}

                {/* Tips */}
                {!preview && (
                    <div className="sk-card" style={{ marginTop: 24 }}>
                        <div className="sk-card-header"><h3>💡 Conseils pour de meilleurs résultats</h3></div>
                        <div className="sk-card-body">
                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                                {['Photo claire et nette', 'Produit bien centré', 'Bonne luminosité', 'Évitez les angles extrêmes'].map((tip, i) => (
                                    <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, color: 'var(--sk-muted)' }}>
                                        <span style={{ color: 'var(--sk-success)', fontWeight: 700 }}>✓</span> {tip}
                                    </div>
                                ))}
                            </div>
                        </div>
                    </div>
                )}
            </div>
        </div>
    )
}