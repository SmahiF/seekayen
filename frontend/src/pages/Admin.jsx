import { useState, useEffect } from 'react'
import { supabase } from '../lib/supabase'
import { useNavigate } from 'react-router-dom'
import '../styles/seekayen.css'

const NAV = [
    { id: 'demandes', icon: '📋', label: 'Demandes', badge: true },
    { id: 'boutiques', icon: '🏪', label: 'Boutiques' },
    { id: 'csv', icon: '📂', label: 'Import CSV' },
    { id: 'produits', icon: '📦', label: 'Produits' },
    { id: 'stats', icon: '📈', label: 'Statistiques' },
]

export default function Admin() {
    const navigate = useNavigate()
    const [session, setSession] = useState(null)
    const [email, setEmail] = useState('')
    const [password, setPassword] = useState('')
    const [activeTab, setActiveTab] = useState('demandes')

    const [boutiques, setBoutiques] = useState([])
    const [selectedBoutique, setSelectedBoutique] = useState(null)
    const [showAddBoutique, setShowAddBoutique] = useState(false)
    const [boutiqueForm, setBoutiqueForm] = useState({
        nom: '', adresse: '', wilaya: '', commune: '',
        latitude: '', longitude: '', telephone: '', whatsapp: '', mapsLink: ''
    })

    const [produits, setProduits] = useState([])
    const [filteredProduits, setFilteredProduits] = useState([])
    const [searchQuery, setSearchQuery] = useState('')

    const [csvFile, setCsvFile] = useState(null)
    const [csvPreview, setCsvPreview] = useState([])
    const [showCsvPreview, setShowCsvPreview] = useState(false)
    const [importing, setImporting] = useState(false)

    const [stats, setStats] = useState({ totalBoutiques: 0, totalProduits: 0, boutiquesActives: 0, derniereMAJ: null })
    const [demandes, setDemandes] = useState([])


    useEffect(() => {
        supabase.auth.getSession().then(({ data }) => setSession(data.session))
        supabase.auth.onAuthStateChange((_e, s) => setSession(s))
    }, [])

    useEffect(() => {
        if (!session) return
        loadBoutiques(); loadProduits(); loadStats(); loadDemandes()
    }, [session])

    useEffect(() => {
        if (!searchQuery) { setFilteredProduits(produits); return }
        setFilteredProduits(produits.filter(p =>
            p.nom?.toLowerCase().includes(searchQuery.toLowerCase()) ||
            p.marque?.toLowerCase().includes(searchQuery.toLowerCase()) ||
            p.boutique?.nom?.toLowerCase().includes(searchQuery.toLowerCase())
        ))
    }, [searchQuery, produits])

    // ─── Data loaders (unchanged logic) ───
    const loadBoutiques = async () => {
        const { data } = await supabase.from('boutiques').select('*').order('created_at', { ascending: false })
        setBoutiques(data || [])
    }
    const loadProduits = async () => {
        const { data } = await supabase.from('produits').select('*, boutique:boutiques(nom)').order('created_at', { ascending: false })
        setProduits(data || []); setFilteredProduits(data || [])
    }
    const loadStats = async () => {
        const { data: allB } = await supabase.from('boutiques').select('id, actif')
        const { data: allP } = await supabase.from('produits').select('id, created_at')
        setStats({ totalBoutiques: allB?.length || 0, boutiquesActives: allB?.filter(b => b.actif).length || 0, totalProduits: allP?.length || 0, derniereMAJ: allP?.[0]?.created_at || null })
    }
    const loadDemandes = async () => {
        const { data } = await supabase.from('boutiques').select('*').eq('statut', 'en_attente').order('created_at', { ascending: false })
        setDemandes(data || [])
    }

    const handleLogin = async () => {
        const { error } = await supabase.auth.signInWithPassword({ email, password })
        if (error) alert('Erreur : ' + error.message)
    }
    const handleLogout = () => supabase.auth.signOut()

    const extractCoordinatesFromMapsLink = (link) => {
        if (!link) return null
        const patterns = [
            /@(-?\d+\.\d+),(-?\d+\.\d+)/,
            /\?q=(-?\d+\.\d+),(-?\d+\.\d+)/,
            /place\/[^\/]+\/@(-?\d+\.\d+),(-?\d+\.\d+)/,
            /ll=(-?\d+\.\d+),(-?\d+\.\d+)/,
        ]
        for (const p of patterns) {
            const m = link.match(p)
            if (m) return { lat: m[1], lng: m[2] }
        }
        return null
    }

    const handleAdminMapsLinkChange = (e) => {
        const link = e.target.value
        const coords = extractCoordinatesFromMapsLink(link)
        setBoutiqueForm(prev => ({
            ...prev, mapsLink: link,
            latitude: coords?.lat || '', longitude: coords?.lng || ''
        }))
    }

    const handleAddBoutique = async () => {
        if (!boutiqueForm.nom || !boutiqueForm.wilaya) return alert('Nom et wilaya obligatoires')
        if (!boutiqueForm.latitude || !boutiqueForm.longitude) return alert('Lien Google Maps invalide')
        const { error } = await supabase.from('boutiques').insert({
            ...boutiqueForm,
            latitude: parseFloat(boutiqueForm.latitude) || null,
            longitude: parseFloat(boutiqueForm.longitude) || null,
            actif: true
        })
        if (error) { alert('Erreur : ' + error.message); return }
        setBoutiqueForm({ nom: '', adresse: '', wilaya: '', commune: '', latitude: '', longitude: '', telephone: '', whatsapp: '', mapsLink: '' })
        setShowAddBoutique(false)
        loadBoutiques(); loadStats()
    }

    const toggleBoutiqueStatus = async (id, currentStatus) => {
        const { error } = await supabase.from('boutiques').update({ actif: !currentStatus }).eq('id', id)
        if (!error) { loadBoutiques(); loadStats() }
    }

    const validerBoutique = async (id) => {
        if (!window.confirm('Valider cette boutique ?')) return
        try {
            const { error } = await supabase.from('boutiques').update({ statut: 'active', actif: true, date_validation: new Date().toISOString() }).eq('id', id)
            if (error) throw error
            await supabase.from('demandes_inscription').update({ statut: 'validee' }).eq('boutique_id', id)
            await loadDemandes(); await loadBoutiques(); await loadStats()
        } catch (err) { alert('Erreur : ' + err.message) }
    }

    const rejeterBoutique = async (id) => {
        const raison = window.prompt('Raison du rejet (optionnel) :')
        if (!window.confirm('Rejeter cette demande ?')) return
        try {
            await supabase.from('boutiques').update({ statut: 'rejetee', actif: false }).eq('id', id)
            await supabase.from('demandes_inscription').update({ statut: 'rejetee', raison_rejet: raison || null }).eq('boutique_id', id)
            await loadDemandes(); await loadBoutiques(); await loadStats()
        } catch (err) { alert('Erreur : ' + err.message) }
    }

    const handleCsvUpload = (e) => {
        const file = e.target.files[0]
        if (!file) return
        setCsvFile(file)
        const reader = new FileReader()
        reader.onload = (event) => {
            const lines = event.target.result.split('\n').filter(l => l.trim())
            const sep = lines[0].includes(';') ? ';' : ','
            const rows = lines.map(l => l.split(sep).map(c => c.trim().replace(/^"|"$/g, '')))
            const headers = rows[0]
            const data = rows.slice(1, 11).map(row => {
                const obj = {}; headers.forEach((h, i) => obj[h] = row[i] || ''); return obj
            })
            setCsvPreview(data); setShowCsvPreview(true)
        }
        reader.readAsText(file)
    }

    const handleCsvImport = async () => {
        if (!selectedBoutique || !csvFile) return alert('Sélectionnez une boutique et un fichier')
        setImporting(true)
        const reader = new FileReader()
        reader.onload = async (event) => {
            const lines = event.target.result.split('\n').filter(l => l.trim())
            const sep = lines[0].includes(';') ? ';' : ','
            const rows = lines.map(l => l.split(sep).map(c => c.trim().replace(/^"|"$/g, '')))
            const headers = rows[0].map(h => h.toLowerCase())
            const data = rows.slice(1)
            const nomI = headers.findIndex(h => h.includes('nom') || h.includes('produit'))
            const prixI = headers.findIndex(h => h.includes('prix') || h.includes('price'))
            const qtyI = headers.findIndex(h => h.includes('quantite') || h.includes('stock'))
            const descI = headers.findIndex(h => h.includes('desc'))
            const catI = headers.findIndex(h => h.includes('cat'))
            const marI = headers.findIndex(h => h.includes('marque') || h.includes('brand'))
            if (nomI === -1 || prixI === -1) { alert('Colonnes "nom" et "prix" requises'); setImporting(false); return }
            await supabase.from('produits').delete().eq('boutique_id', selectedBoutique)
            const toInsert = data.map(row => ({
                boutique_id: selectedBoutique, nom: row[nomI] || 'Sans nom', prix: parseFloat(row[prixI]) || 0,
                quantite: qtyI !== -1 ? parseInt(row[qtyI]) || 0 : 0,
                description: descI !== -1 ? row[descI] : null, categorie: catI !== -1 ? row[catI] : null,
                marque: marI !== -1 ? row[marI] : null, en_stock: qtyI !== -1 ? parseInt(row[qtyI]) > 0 : true
            })).filter(p => p.nom && p.prix > 0)
            const { error } = await supabase.from('produits').insert(toInsert)
            if (error) alert('Erreur : ' + error.message)
            else { alert(`✅ ${toInsert.length} produits importés`); setCsvFile(null); setCsvPreview([]); setShowCsvPreview(false); loadProduits(); loadStats() }
            setImporting(false)
        }
        reader.readAsText(csvFile)
    }

    // ─── LOGIN PAGE ───
    if (!session) {
        return (
            <div className="sk-auth-bg">
                <div className="sk-auth-card">
                    <div className="sk-auth-logo">
                        <div className="sk-auth-logo-mark">⚙️</div>
                        <h1 className="sk-auth-title">Administration</h1>
                        <p className="sk-auth-sub">Tableau de bord Seekayen</p>
                    </div>
                    <div className="sk-input-wrap">
                        <label className="sk-label">Email</label>
                        <input type="email" className="sk-input" placeholder="admin@seekayen.com" value={email} onChange={e => setEmail(e.target.value)} />
                    </div>
                    <div className="sk-input-wrap" style={{ marginBottom: 24 }}>
                        <label className="sk-label">Mot de passe</label>
                        <input type="password" className="sk-input" placeholder="••••••••" value={password} onChange={e => setPassword(e.target.value)} onKeyPress={e => e.key === 'Enter' && handleLogin()} />
                    </div>
                    <button onClick={handleLogin} className="sk-btn sk-btn-primary sk-btn-lg sk-btn-full">Se connecter</button>
                    <a href="/" style={{ display: 'block', textAlign: 'center', color: 'var(--sk-faint)', fontSize: 13, marginTop: 16, textDecoration: 'none' }}>← Retour au site</a>
                </div>
            </div>
        )
    }

    // ─── DASHBOARD ───
    return (
        <div className="sk-layout">

            {/* SIDEBAR */}
            <aside className="sk-sidebar">
                <div className="sk-logo">
                    <div className="sk-logo-mark">🔍</div>
                    <div>
                        <div className="sk-logo-text">Seekayen</div>
                        <div className="sk-logo-sub">Admin Panel</div>
                    </div>
                </div>

                <nav className="sk-nav">
                    <div className="sk-nav-label">Menu</div>
                    {NAV.map(item => (
                        <div
                            key={item.id}
                            className={`sk-nav-item ${activeTab === item.id ? 'active' : ''}`}
                            onClick={() => setActiveTab(item.id)}
                        >
                            <span className="sk-nav-icon">{item.icon}</span>
                            <span className="sk-nav-text">{item.label}</span>
                            {item.badge && demandes.length > 0 && (
                                <span className="sk-nav-badge">{demandes.length}</span>
                            )}
                        </div>
                    ))}
                </nav>

                <div className="sk-sidebar-footer">
                    <div className="sk-nav-item" onClick={handleLogout}>
                        <span className="sk-nav-icon">🔓</span>
                        <span className="sk-nav-text" style={{ color: '#ff8080' }}>Déconnexion</span>
                    </div>
                    <a href="/" target="_blank" rel="noopener noreferrer" className="sk-nav-item" style={{ textDecoration: 'none' }}>
                        <span className="sk-nav-icon">🌐</span>
                        <span className="sk-nav-text">Voir le site</span>
                    </a>
                </div>
            </aside>

            {/* MAIN */}
            <main className="sk-main">
                <div className="sk-topbar">
                    <span className="sk-topbar-title">
                        {NAV.find(n => n.id === activeTab)?.icon} {NAV.find(n => n.id === activeTab)?.label}
                    </span>
                    <div className="sk-topbar-right">
                        <div className="sk-avatar">A</div>
                    </div>
                </div>

                <div className="sk-page">

                    {/* ── DEMANDES ── */}
                    {activeTab === 'demandes' && (
                        <div>
                            <div className="sk-page-header">
                                <h1>Demandes d'inscription</h1>
                                <p>Validez ou rejetez les nouvelles boutiques partenaires</p>
                            </div>

                            {demandes.length === 0 ? (
                                <div className="sk-card" style={{ padding: '48px', textAlign: 'center' }}>
                                    <div style={{ fontSize: 48, marginBottom: 12 }}>✅</div>
                                    <p style={{ fontSize: 16, fontWeight: 600, color: 'var(--sk-prussian)' }}>Aucune demande en attente</p>
                                    <p style={{ color: 'var(--sk-muted)', marginTop: 4 }}>Toutes les demandes ont été traitées</p>
                                </div>
                            ) : (
                                <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                                    {demandes.map(d => (
                                        <div key={d.id} className="sk-card">
                                            <div className="sk-card-header">
                                                <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                                                    <div className="sk-avatar">{d.nom[0]}</div>
                                                    <div>
                                                        <h3 style={{ fontSize: 16 }}>{d.nom}</h3>
                                                        <p style={{ fontSize: 12, color: 'var(--sk-muted)', marginTop: 2 }}>{d.commune ? `${d.commune}, ` : ''}{d.wilaya}</p>
                                                    </div>
                                                </div>
                                                <span className="sk-badge sk-badge-yellow">⏳ En attente</span>
                                            </div>
                                            <div className="sk-card-body">
                                                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px,1fr))', gap: 12, marginBottom: 16 }}>
                                                    {[
                                                        ['📞 Téléphone', d.telephone],
                                                        ['💬 WhatsApp', d.whatsapp || '—'],
                                                        ['📧 Email/ID', d.user_id || 'Non fourni'],
                                                        ['📅 Date', new Date(d.created_at).toLocaleDateString('fr-FR')],
                                                    ].map(([label, val]) => (
                                                        <div key={label} style={{ background: 'var(--sk-surface)', borderRadius: 8, padding: '10px 12px' }}>
                                                            <p style={{ fontSize: 11, color: 'var(--sk-faint)', marginBottom: 3 }}>{label}</p>
                                                            <p style={{ fontSize: 13, fontWeight: 500, wordBreak: 'break-all' }}>{val}</p>
                                                        </div>
                                                    ))}
                                                </div>

                                                {d.latitude && d.longitude && (
                                                    <div style={{ background: '#E6FFF4', border: '1px solid #A7F3D0', borderRadius: 8, padding: '10px 14px', marginBottom: 12, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                                                        <span style={{ fontSize: 13, color: '#065F46' }}>📍 GPS: {parseFloat(d.latitude).toFixed(5)}, {parseFloat(d.longitude).toFixed(5)}</span>
                                                        <a href={`https://www.google.com/maps?q=${d.latitude},${d.longitude}`} target="_blank" rel="noopener noreferrer" style={{ fontSize: 12, color: 'var(--sk-teal)', textDecoration: 'none', fontWeight: 600 }}>Vérifier →</a>
                                                    </div>
                                                )}

                                                <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
                                                    <button onClick={() => rejeterBoutique(d.id)} className="sk-btn sk-btn-danger">Rejeter</button>
                                                    <button onClick={() => validerBoutique(d.id)} className="sk-btn sk-btn-success">✅ Valider</button>
                                                </div>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    )}

                    {/* ── BOUTIQUES ── */}
                    {activeTab === 'boutiques' && (
                        <div>
                            <div className="sk-page-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                                <div><h1>Boutiques partenaires</h1><p>Gérez l'ensemble des boutiques de la plateforme</p></div>
                                <button onClick={() => setShowAddBoutique(!showAddBoutique)} className="sk-btn sk-btn-primary">
                                    {showAddBoutique ? '✖ Annuler' : '+ Nouvelle boutique'}
                                </button>
                            </div>

                            {showAddBoutique && (
                                <div className="sk-card" style={{ marginBottom: 20 }}>
                                    <div className="sk-card-header"><h3>Ajouter une boutique</h3></div>
                                    <div className="sk-card-body">
                                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 12 }}>
                                            {[['nom', 'Nom de la boutique *', 'text'], ['adresse', 'Adresse', 'text'], ['wilaya', 'Wilaya *', 'text'], ['commune', 'Commune', 'text'], ['telephone', 'Téléphone', 'tel'], ['whatsapp', 'WhatsApp', 'tel']].map(([field, label, type]) => (
                                                <div key={field} className="sk-input-wrap" style={{ marginBottom: 0 }}>
                                                    <label className="sk-label">{label}</label>
                                                    <input type={type} className="sk-input" value={boutiqueForm[field]} onChange={e => setBoutiqueForm({ ...boutiqueForm, [field]: e.target.value })} />
                                                </div>
                                            ))}
                                        </div>
                                        <div className="sk-input-wrap" style={{ marginTop: 12 }}>
                                            <label className="sk-label">Lien Google Maps *</label>
                                            <input type="text" className="sk-input" placeholder="Collez l'URL Google Maps complète" value={boutiqueForm.mapsLink || ''} onChange={handleAdminMapsLinkChange} />
                                            {boutiqueForm.latitude && boutiqueForm.longitude && (
                                                <p style={{ fontSize: 12, color: 'var(--sk-success)', marginTop: 6 }}>✅ Coordonnées détectées : {parseFloat(boutiqueForm.latitude).toFixed(5)}, {parseFloat(boutiqueForm.longitude).toFixed(5)}</p>
                                            )}
                                        </div>
                                        <button onClick={handleAddBoutique} className="sk-btn sk-btn-teal" style={{ marginTop: 4 }}>Enregistrer la boutique</button>
                                    </div>
                                </div>
                            )}

                            <div className="sk-card">
                                <div className="sk-table-wrap">
                                    <table className="sk-table">
                                        <thead>
                                            <tr>
                                                <th>Boutique</th>
                                                <th>Localisation</th>
                                                <th>Contact</th>
                                                <th>Statut</th>
                                                <th>Actions</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {boutiques.map(b => (
                                                <tr key={b.id}>
                                                    <td>
                                                        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                                                            <div className="sk-avatar" style={{ width: 32, height: 32, fontSize: 12 }}>{b.nom[0]}</div>
                                                            <span style={{ fontWeight: 500 }}>{b.nom}</span>
                                                        </div>
                                                    </td>
                                                    <td style={{ color: 'var(--sk-muted)' }}>{b.commune ? `${b.commune}, ` : ''}{b.wilaya}</td>
                                                    <td style={{ color: 'var(--sk-muted)' }}>{b.telephone}</td>
                                                    <td>
                                                        <span className={`sk-badge ${b.actif ? 'sk-badge-green' : 'sk-badge-red'}`}>
                                                            {b.actif ? '● Active' : '● Désactivée'}
                                                        </span>
                                                    </td>
                                                    <td>
                                                        <button onClick={() => toggleBoutiqueStatus(b.id, b.actif)} className={`sk-btn sk-btn-sm ${b.actif ? 'sk-btn-danger' : 'sk-btn-success'}`}>
                                                            {b.actif ? 'Désactiver' : 'Activer'}
                                                        </button>
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            </div>
                        </div>
                    )}

                    {/* ── CSV ── */}
                    {activeTab === 'csv' && (
                        <div>
                            <div className="sk-page-header"><h1>Import CSV</h1><p>Importez des produits en masse pour une boutique</p></div>

                            <div className="sk-card" style={{ marginBottom: 16 }}>
                                <div className="sk-card-header"><h3>1. Sélectionner la boutique</h3></div>
                                <div className="sk-card-body">
                                    <div className="sk-input-wrap" style={{ marginBottom: 0 }}>
                                        <label className="sk-label">Boutique cible</label>
                                        <select className="sk-select" value={selectedBoutique || ''} onChange={e => setSelectedBoutique(e.target.value)}>
                                            <option value="">-- Choisir une boutique --</option>
                                            {boutiques.filter(b => b.actif).map(b => <option key={b.id} value={b.id}>{b.nom}</option>)}
                                        </select>
                                    </div>
                                </div>
                            </div>

                            {selectedBoutique && (
                                <div className="sk-card" style={{ marginBottom: 16 }}>
                                    <div className="sk-card-header"><h3>2. Uploader le fichier CSV</h3></div>
                                    <div className="sk-card-body">
                                        <p style={{ fontSize: 13, color: 'var(--sk-muted)', marginBottom: 12 }}>Colonnes requises : <code style={{ background: 'var(--sk-surface)', padding: '2px 6px', borderRadius: 4, fontFamily: 'monospace' }}>nom</code> et <code style={{ background: 'var(--sk-surface)', padding: '2px 6px', borderRadius: 4, fontFamily: 'monospace' }}>prix</code></p>
                                        <label style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8, border: '2px dashed var(--sk-border)', borderRadius: 10, padding: '32px', cursor: 'pointer', color: 'var(--sk-muted)' }}>
                                            <span style={{ fontSize: 32 }}>📂</span>
                                            <span style={{ fontSize: 13, fontWeight: 500 }}>Glissez votre fichier CSV ou cliquez pour sélectionner</span>
                                            <input type="file" accept=".csv" onChange={handleCsvUpload} style={{ display: 'none' }} />
                                        </label>
                                    </div>
                                </div>
                            )}

                            {showCsvPreview && csvPreview.length > 0 && (
                                <div className="sk-card">
                                    <div className="sk-card-header"><h3>3. Prévisualisation (10 premières lignes)</h3></div>
                                    <div className="sk-card-body">
                                        <div className="sk-table-wrap" style={{ marginBottom: 16 }}>
                                            <table className="sk-table">
                                                <thead><tr>{Object.keys(csvPreview[0]).map(h => <th key={h}>{h}</th>)}</tr></thead>
                                                <tbody>{csvPreview.map((row, i) => <tr key={i}>{Object.values(row).map((cell, j) => <td key={j}>{cell}</td>)}</tr>)}</tbody>
                                            </table>
                                        </div>
                                        <div className="sk-alert sk-alert-warning">⚠ Cela remplacera tous les produits existants de cette boutique</div>
                                        <button onClick={handleCsvImport} disabled={importing} className="sk-btn sk-btn-teal">
                                            {importing ? '⏳ Import en cours...' : '✅ Importer les produits'}
                                        </button>
                                    </div>
                                </div>
                            )}
                        </div>
                    )}

                    {/* ── PRODUITS ── */}
                    {activeTab === 'produits' && (
                        <div>
                            <div className="sk-page-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                                <div><h1>Tous les produits</h1><p>{filteredProduits.length} produit(s) affiché(s)</p></div>
                                <input type="text" className="sk-input" placeholder="🔍 Rechercher..." value={searchQuery} onChange={e => setSearchQuery(e.target.value)} style={{ width: 280 }} />
                            </div>
                            <div className="sk-card">
                                <div className="sk-table-wrap">
                                    <table className="sk-table">
                                        <thead><tr><th>Produit</th><th>Prix</th><th>Stock</th><th>Boutique</th><th>Statut</th></tr></thead>
                                        <tbody>
                                            {filteredProduits.map(p => (
                                                <tr key={p.id}>
                                                    <td>
                                                        <p style={{ fontWeight: 500 }}>{p.nom}</p>
                                                        {p.marque && <p style={{ fontSize: 11, color: 'var(--sk-muted)' }}>{p.marque}</p>}
                                                    </td>
                                                    <td style={{ fontWeight: 600 }}>{p.prix?.toLocaleString()} DA</td>
                                                    <td>
                                                        <span style={{ fontWeight: 600, color: (p.quantite || 0) > 10 ? 'var(--sk-success)' : (p.quantite || 0) > 0 ? 'var(--sk-warning)' : 'var(--sk-danger)' }}>
                                                            {p.quantite || 0}
                                                        </span>
                                                    </td>
                                                    <td style={{ color: 'var(--sk-muted)' }}>{p.boutique?.nom || '—'}</td>
                                                    <td><span className={`sk-badge ${p.en_stock ? 'sk-badge-green' : 'sk-badge-red'}`}>{p.en_stock ? 'En stock' : 'Rupture'}</span></td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                    {filteredProduits.length === 0 && <p style={{ padding: '32px', textAlign: 'center', color: 'var(--sk-faint)' }}>Aucun produit trouvé</p>}
                                </div>
                            </div>
                        </div>
                    )}

                    {/* ── STATS ── */}
                    {activeTab === 'stats' && (
                        <div>
                            <div className="sk-page-header"><h1>Statistiques</h1><p>Vue d'ensemble de la plateforme</p></div>
                            <div className="sk-stats">
                                {[
                                    { label: 'Boutiques totales', value: stats.totalBoutiques, color: 'blue', icon: '🏪' },
                                    { label: 'Boutiques actives', value: stats.boutiquesActives, color: 'green', icon: '✅' },
                                    { label: 'Produits totaux', value: stats.totalProduits, color: 'yellow', icon: '📦' },
                                    { label: 'Dernière MAJ', value: stats.derniereMAJ ? new Date(stats.derniereMAJ).toLocaleDateString('fr-FR') : 'N/A', color: 'orange', icon: '🕐' },
                                ].map((s, i) => (
                                    <div key={i} className={`sk-stat ${s.color}`}>
                                        <div className="sk-stat-icon">{s.icon}</div>
                                        <div className="sk-stat-value">{s.value}</div>
                                        <div className="sk-stat-label">{s.label}</div>
                                    </div>
                                ))}
                            </div>

                            <div className="sk-card">
                                <div className="sk-card-header"><h3>Produits par boutique</h3></div>
                                <div className="sk-card-body">
                                    {boutiques.map(b => {
                                        const count = produits.filter(p => p.boutique_id === b.id).length
                                        const pct = stats.totalProduits > 0 ? (count / stats.totalProduits) * 100 : 0
                                        return (
                                            <div key={b.id} style={{ marginBottom: 14 }}>
                                                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4, fontSize: 13 }}>
                                                    <span style={{ fontWeight: 500 }}>{b.nom}</span>
                                                    <span style={{ color: 'var(--sk-muted)', fontWeight: 600 }}>{count}</span>
                                                </div>
                                                <div style={{ height: 6, background: 'var(--sk-surface)', borderRadius: 99 }}>
                                                    <div style={{ height: '100%', width: `${pct}%`, background: 'var(--sk-teal)', borderRadius: 99, transition: 'width .4s ease' }} />
                                                </div>
                                            </div>
                                        )
                                    })}
                                </div>
                            </div>
                        </div>
                    )}

                </div>
            </main>
        </div>
    )
}