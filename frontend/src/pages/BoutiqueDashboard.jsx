// src/pages/BoutiqueDashboard.jsx
import { useState, useEffect } from 'react'
import { supabase } from '../lib/supabase'
import { useNavigate } from 'react-router-dom'
import '../styles/seekayen.css'

const NAV = [
  { id: 'dashboard', icon: '📊', label: 'Tableau de bord' },
  { id: 'produits', icon: '📦', label: 'Mes produits' },
  { id: 'ajout', icon: '➕', label: 'Ajouter produit' },
  { id: 'csv', icon: '📂', label: 'Import CSV' },
]

const BUCKET = 'product-images' // ← nom exact de votre bucket Supabase

export default function BoutiqueDashboard() {
  const navigate = useNavigate()
  const [session, setSession] = useState(null)
  const [boutique, setBoutique] = useState(null)
  const [produits, setProduits] = useState([])
  const [loading, setLoading] = useState(true)
  const [activeTab, setActiveTab] = useState('dashboard')

  const [csvFile, setCsvFile] = useState(null)
  const [csvPreview, setCsvPreview] = useState([])
  const [showCsvPreview, setShowCsvPreview] = useState(false)
  const [importing, setImporting] = useState(false)

  // Formulaire ajout produit + image
  const [productForm, setProductForm] = useState({
    nom: '', description: '', prix: '', quantite: '', categorie: '', marque: ''
  })
  const [imageFile, setImageFile] = useState(null)
  const [imagePreview, setImagePreview] = useState(null)
  const [uploadingImage, setUploadingImage] = useState(false)

  // Modification produit
  const [editingProduct, setEditingProduct] = useState(null)
  const [editImageFile, setEditImageFile] = useState(null)
  const [editImagePreview, setEditImagePreview] = useState(null)

  // Upload image sur produit existant
  const [uploadingFor, setUploadingFor] = useState(null) // id du produit en cours d'upload

  useEffect(() => { checkAuth() }, [])

  const checkAuth = async () => {
    const { data: { session } } = await supabase.auth.getSession()
    if (!session) { navigate('/boutique-login'); return }
    setSession(session)
    await loadBoutiqueData(session.user.id)
  }

  const loadBoutiqueData = async (userId) => {
    try {
      const { data: bd, error: be } = await supabase.from('boutiques').select('*').eq('user_id', userId).single()
      if (be) throw be
      if (bd.statut !== 'active') { navigate('/boutique-en-attente'); return }
      setBoutique(bd)
      const { data: pd } = await supabase.from('produits').select('*').eq('boutique_id', bd.id).order('created_at', { ascending: false })
      setProduits(pd || [])
    } catch (err) { console.error(err) }
    finally { setLoading(false) }
  }

  const handleLogout = async () => { await supabase.auth.signOut(); navigate('/boutique-login') }

  // ── UPLOAD IMAGE VERS SUPABASE STORAGE ──
  const uploadImage = async (file, produitId) => {
    const ext = file.name.split('.').pop()
    const fileName = `${boutique.id}/${produitId}_${Date.now()}.${ext}`

    const { error: uploadError } = await supabase.storage
      .from(BUCKET)
      .upload(fileName, file, { upsert: true })

    if (uploadError) throw uploadError

    const { data } = supabase.storage.from(BUCKET).getPublicUrl(fileName)
    return data.publicUrl
  }

  // ── AJOUTER PRODUIT (avec image optionnelle) ──
  const handleAddProduct = async () => {
    if (!productForm.nom || !productForm.prix) return alert('Nom et prix obligatoires')
    setUploadingImage(true)
    try {
      // 1. Insérer le produit d'abord
      const { data: newProduit, error } = await supabase.from('produits').insert({
        boutique_id: boutique.id,
        nom: productForm.nom,
        description: productForm.description || null,
        prix: parseFloat(productForm.prix),
        quantite: parseInt(productForm.quantite) || 0,
        categorie: productForm.categorie || null,
        marque: productForm.marque || null,
        en_stock: (parseInt(productForm.quantite) || 0) > 0,
      }).select().single()

      if (error) throw error

      // 2. Si une image est sélectionnée, l'uploader
      if (imageFile) {
        const imageUrl = await uploadImage(imageFile, newProduit.id)
        await supabase.from('produits').update({ image_url: imageUrl }).eq('id', newProduit.id)
      }

      // Reset
      setProductForm({ nom: '', description: '', prix: '', quantite: '', categorie: '', marque: '' })
      setImageFile(null)
      setImagePreview(null)
      setActiveTab('produits')
      loadBoutiqueData(session.user.id)
      alert('✅ Produit ajouté avec succès !')
    } catch (err) {
      alert('Erreur : ' + err.message)
    } finally {
      setUploadingImage(false)
    }
  }

  // ── MODIFIER PRODUIT (avec image optionnelle) ──
  const handleUpdateProduct = async () => {
    setUploadingImage(true)
    try {
      let imageUrl = editingProduct.image_url

      // Si nouvelle image sélectionnée → uploader
      if (editImageFile) {
        imageUrl = await uploadImage(editImageFile, editingProduct.id)
      }

      const { error } = await supabase.from('produits').update({
        nom: editingProduct.nom,
        prix: parseFloat(editingProduct.prix),
        quantite: parseInt(editingProduct.quantite) || 0,
        en_stock: (parseInt(editingProduct.quantite) || 0) > 0,
        image_url: imageUrl,
      }).eq('id', editingProduct.id)

      if (error) throw error

      setEditingProduct(null)
      setEditImageFile(null)
      setEditImagePreview(null)
      loadBoutiqueData(session.user.id)
    } catch (err) {
      alert('Erreur : ' + err.message)
    } finally {
      setUploadingImage(false)
    }
  }

  // ── UPLOAD IMAGE SUR PRODUIT EXISTANT ──
  const handleQuickImageUpload = async (produitId, file) => {
    if (!file) return
    setUploadingFor(produitId)
    try {
      const imageUrl = await uploadImage(file, produitId)
      await supabase.from('produits').update({ image_url: imageUrl }).eq('id', produitId)
      loadBoutiqueData(session.user.id)
    } catch (err) {
      alert('Erreur upload : ' + err.message)
    } finally {
      setUploadingFor(null)
    }
  }

  const handleDeleteProduct = async (id) => {
    if (!confirm('Supprimer ce produit ?')) return
    await supabase.from('produits').delete().eq('id', id)
    loadBoutiqueData(session.user.id)
  }

  // ── SÉLECTION IMAGE (aperçu local) ──
  const handleImageSelect = (e, mode = 'add') => {
    const file = e.target.files[0]
    if (!file) return
    const preview = URL.createObjectURL(file)
    if (mode === 'add') {
      setImageFile(file)
      setImagePreview(preview)
    } else {
      setEditImageFile(file)
      setEditImagePreview(preview)
    }
  }

  const handleCsvUpload = (e) => {
    const file = e.target.files[0]; if (!file) return
    setCsvFile(file)
    const reader = new FileReader()
    reader.onload = (event) => {
      const lines = event.target.result.split('\n').filter(l => l.trim())
      const sep = lines[0].includes(';') ? ';' : ','
      const rows = lines.map(l => l.split(sep).map(c => c.trim().replace(/^"|"$/g, '')))
      const headers = rows[0]
      const data = rows.slice(1, 11).map(row => { const obj = {}; headers.forEach((h, i) => obj[h] = row[i] || ''); return obj })
      setCsvPreview(data); setShowCsvPreview(true)
    }
    reader.readAsText(file)
  }

  const handleCsvImport = async () => {
    if (!csvFile) return; setImporting(true)
    const reader = new FileReader()
    reader.onload = async (event) => {
      const lines = event.target.result.split('\n').filter(l => l.trim())
      const sep = lines[0].includes(';') ? ';' : ','
      const rows = lines.map(l => l.split(sep).map(c => c.trim().replace(/^"|"$/g, '')))
      const headers = rows[0].map(h => h.toLowerCase()); const data = rows.slice(1)
      const nomI = headers.findIndex(h => h.includes('nom') || h.includes('produit'))
      const prixI = headers.findIndex(h => h.includes('prix') || h.includes('price'))
      const qtyI = headers.findIndex(h => h.includes('quantite') || h.includes('stock'))
      const descI = headers.findIndex(h => h.includes('desc'))
      const catI = headers.findIndex(h => h.includes('cat'))
      const marI = headers.findIndex(h => h.includes('marque') || h.includes('brand'))
      const imgI = headers.findIndex(h => h.includes('image') || h.includes('photo') || h.includes('url'))
      if (nomI === -1 || prixI === -1) { alert('CSV invalide'); setImporting(false); return }
      await supabase.from('produits').delete().eq('boutique_id', boutique.id)
      const toInsert = data.map(row => ({
        boutique_id: boutique.id, nom: row[nomI] || 'Sans nom', prix: parseFloat(row[prixI]) || 0,
        quantite: qtyI !== -1 ? parseInt(row[qtyI]) || 0 : 0,
        description: descI !== -1 ? row[descI] : null, categorie: catI !== -1 ? row[catI] : null,
        marque: marI !== -1 ? row[marI] : null, en_stock: qtyI !== -1 ? parseInt(row[qtyI]) > 0 : true,
        image_url: imgI !== -1 ? row[imgI] || null : null, // ← colonne image_url dans CSV
      })).filter(p => p.nom && p.prix > 0)
      const { error } = await supabase.from('produits').insert(toInsert)
      if (error) alert('Erreur : ' + error.message)
      else { alert(`✅ ${toInsert.length} produits importés !`); setCsvFile(null); setCsvPreview([]); setShowCsvPreview(false); loadBoutiqueData(session.user.id) }
      setImporting(false)
    }
    reader.readAsText(csvFile)
  }

  if (loading) return (
    <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'var(--sk-surface)' }}>
      <div style={{ textAlign: 'center' }}>
        <div style={{ fontSize: 40, marginBottom: 12 }}>⏳</div>
        <p style={{ color: 'var(--sk-muted)' }}>Chargement...</p>
      </div>
    </div>
  )

  const enStock = produits.filter(p => (p.quantite || 0) > 0).length
  const rupture = produits.filter(p => (p.quantite || 0) === 0).length

  // Composant zone d'upload image réutilisable
  const ImageUploadZone = ({ preview, onSelect, mode = 'add', currentUrl = null }) => (
    <div className="sk-input-wrap" style={{ marginTop: 12 }}>
      <label className="sk-label">Photo du produit (optionnel)</label>
      <div style={{
        border: '2px dashed var(--sk-border)', borderRadius: 10,
        padding: preview || currentUrl ? 12 : 24,
        textAlign: 'center', cursor: 'pointer',
        background: 'var(--sk-surface)',
        transition: 'border-color .15s',
      }}>
        {(preview || currentUrl) ? (
          <div>
            <img
              src={preview || currentUrl}
              alt="Aperçu"
              style={{ width: '100%', maxHeight: 200, objectFit: 'cover', borderRadius: 8, marginBottom: 8 }}
            />
            <label style={{ cursor: 'pointer' }}>
              <span style={{ fontSize: 12, color: 'var(--sk-teal)', fontWeight: 600 }}>
                🔄 Changer la photo
              </span>
              <input type="file" accept="image/*" onChange={e => onSelect(e, mode)} style={{ display: 'none' }} />
            </label>
          </div>
        ) : (
          <label style={{ cursor: 'pointer', display: 'block' }}>
            <div style={{ fontSize: 32, marginBottom: 8 }}>🖼️</div>
            <p style={{ fontSize: 13, fontWeight: 500, color: 'var(--sk-muted)', marginBottom: 4 }}>
              Cliquez pour ajouter une photo
            </p>
            <p style={{ fontSize: 11, color: 'var(--sk-faint)' }}>JPG, PNG, WEBP — max 50MB</p>
            <input type="file" accept="image/*" onChange={e => onSelect(e, mode)} style={{ display: 'none' }} />
          </label>
        )}
      </div>
    </div>
  )

  return (
    <div className="sk-layout">

      {/* SIDEBAR */}
      <aside className="sk-sidebar">
        <div className="sk-logo">
          <div className="sk-logo-mark">🏪</div>
          <div>
            <div className="sk-logo-text" style={{ fontSize: 13 }}>{boutique?.nom}</div>
            <div className="sk-logo-sub">{boutique?.wilaya}</div>
          </div>
        </div>
        <nav className="sk-nav">
          <div className="sk-nav-label">Navigation</div>
          {NAV.map(item => (
            <div key={item.id} className={`sk-nav-item ${activeTab === item.id ? 'active' : ''}`} onClick={() => setActiveTab(item.id)}>
              <span className="sk-nav-icon">{item.icon}</span>
              <span className="sk-nav-text">{item.label}</span>
            </div>
          ))}
        </nav>
        <div className="sk-sidebar-footer">
          <div className="sk-nav-item" onClick={handleLogout}>
            <span className="sk-nav-icon">🔓</span>
            <span className="sk-nav-text" style={{ color: '#ff8080' }}>Déconnexion</span>
          </div>
          <a href="/" className="sk-nav-item" style={{ textDecoration: 'none' }}>
            <span className="sk-nav-icon">🌐</span>
            <span className="sk-nav-text">Voir le site</span>
          </a>
        </div>
      </aside>

      {/* MAIN */}
      <main className="sk-main">
        <div className="sk-topbar">
          <span className="sk-topbar-title">{NAV.find(n => n.id === activeTab)?.icon} {NAV.find(n => n.id === activeTab)?.label}</span>
          <div className="sk-topbar-right">
            <div className="sk-avatar">{boutique?.nom?.[0]}</div>
          </div>
        </div>

        <div className="sk-page">

          {/* ── DASHBOARD ── */}
          {activeTab === 'dashboard' && (
            <div>
              <div className="sk-page-header">
                <h1>Bonjour, {boutique?.nom} 👋</h1>
                <p>Voici un aperçu de votre catalogue</p>
              </div>
              <div className="sk-stats">
                <div className="sk-stat blue"><div className="sk-stat-icon">📦</div><div className="sk-stat-value">{produits.length}</div><div className="sk-stat-label">Produits totaux</div></div>
                <div className="sk-stat green"><div className="sk-stat-icon">✅</div><div className="sk-stat-value">{enStock}</div><div className="sk-stat-label">En stock</div></div>
                <div className="sk-stat orange"><div className="sk-stat-icon">⚠</div><div className="sk-stat-value">{rupture}</div><div className="sk-stat-label">En rupture</div></div>
              </div>
              <div className="sk-card">
                <div className="sk-card-header"><h3>Actions rapides</h3></div>
                <div className="sk-card-body" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                  <button onClick={() => setActiveTab('ajout')} className="sk-btn sk-btn-primary sk-btn-lg sk-btn-full">+ Ajouter un produit</button>
                  <label className="sk-btn sk-btn-teal sk-btn-lg sk-btn-full" style={{ justifyContent: 'center', cursor: 'pointer' }}>
                    📂 Importer CSV
                    <input type="file" accept=".csv" onChange={(e) => { handleCsvUpload(e); setActiveTab('csv') }} style={{ display: 'none' }} />
                  </label>
                </div>
              </div>
            </div>
          )}

          {/* ── PRODUITS ── */}
          {activeTab === 'produits' && (
            <div>
              <div className="sk-page-header"><h1>Mes produits</h1><p>{produits.length} produit(s) dans votre catalogue</p></div>
              <div className="sk-card">
                <div className="sk-table-wrap">
                  <table className="sk-table">
                    <thead>
                      <tr>
                        <th>Photo</th>
                        <th>Produit</th>
                        <th>Prix</th>
                        <th>Stock</th>
                        <th>Statut</th>
                        <th>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {produits.map(p => (
                        <tr key={p.id}>

                          {/* COLONNE PHOTO */}
                          <td style={{ width: 70 }}>
                            {editingProduct?.id === p.id ? (
                              // En mode édition → zone upload image
                              <div style={{ position: 'relative' }}>
                                <img
                                  src={editImagePreview || editingProduct.image_url || 'https://placehold.co/60x60/e2ecf1/4A6274?text=📷'}
                                  alt=""
                                  style={{ width: 56, height: 56, objectFit: 'cover', borderRadius: 8, border: '2px solid var(--sk-teal)' }}
                                />
                                <label style={{
                                  position: 'absolute', bottom: -4, right: -4,
                                  background: 'var(--sk-teal)', borderRadius: '50%',
                                  width: 20, height: 20, display: 'flex', alignItems: 'center',
                                  justifyContent: 'center', cursor: 'pointer', fontSize: 10,
                                }}>
                                  ✏️
                                  <input type="file" accept="image/*" onChange={e => handleImageSelect(e, 'edit')} style={{ display: 'none' }} />
                                </label>
                              </div>
                            ) : (
                              // Mode normal → afficher image + bouton upload rapide
                              <div style={{ position: 'relative', display: 'inline-block' }}>
                                <img
                                  src={p.image_url || 'https://placehold.co/60x60/e2ecf1/4A6274?text=📷'}
                                  alt={p.nom}
                                  style={{ width: 56, height: 56, objectFit: 'cover', borderRadius: 8, border: '1px solid var(--sk-border)' }}
                                />
                                {/* Bouton upload rapide si pas d'image */}
                                {!p.image_url && (
                                  <label style={{
                                    position: 'absolute', bottom: -4, right: -4,
                                    background: 'var(--sk-yellow)', borderRadius: '50%',
                                    width: 20, height: 20, display: 'flex', alignItems: 'center',
                                    justifyContent: 'center', cursor: 'pointer', fontSize: 10,
                                    title: 'Ajouter une photo',
                                  }}>
                                    {uploadingFor === p.id ? '⏳' : '➕'}
                                    <input
                                      type="file" accept="image/*"
                                      onChange={e => handleQuickImageUpload(p.id, e.target.files[0])}
                                      style={{ display: 'none' }}
                                    />
                                  </label>
                                )}
                                {/* Bouton changer image si image existe */}
                                {p.image_url && (
                                  <label style={{
                                    position: 'absolute', bottom: -4, right: -4,
                                    background: 'var(--sk-teal)', borderRadius: '50%',
                                    width: 20, height: 20, display: 'flex', alignItems: 'center',
                                    justifyContent: 'center', cursor: 'pointer', fontSize: 10,
                                  }}>
                                    {uploadingFor === p.id ? '⏳' : '🔄'}
                                    <input
                                      type="file" accept="image/*"
                                      onChange={e => handleQuickImageUpload(p.id, e.target.files[0])}
                                      style={{ display: 'none' }}
                                    />
                                  </label>
                                )}
                              </div>
                            )}
                          </td>

                          <td>
                            <p style={{ fontWeight: 500 }}>{p.nom}</p>
                            {p.marque && <p style={{ fontSize: 11, color: 'var(--sk-muted)' }}>{p.marque}</p>}
                          </td>

                          <td style={{ fontWeight: 600 }}>
                            {editingProduct?.id === p.id
                              ? <input type="number" value={editingProduct.prix} onChange={e => setEditingProduct({ ...editingProduct, prix: e.target.value })} className="sk-input" style={{ width: 90 }} />
                              : `${p.prix?.toLocaleString()} DA`
                            }
                          </td>

                          <td>
                            {editingProduct?.id === p.id
                              ? <input type="number" value={editingProduct.quantite} onChange={e => setEditingProduct({ ...editingProduct, quantite: e.target.value })} className="sk-input" style={{ width: 70 }} />
                              : <span style={{ fontWeight: 600, color: (p.quantite || 0) > 10 ? 'var(--sk-success)' : (p.quantite || 0) > 0 ? 'var(--sk-warning)' : 'var(--sk-danger)' }}>{p.quantite || 0}</span>
                            }
                          </td>

                          <td>
                            <span className={`sk-badge ${p.en_stock ? 'sk-badge-green' : 'sk-badge-red'}`}>
                              {p.en_stock ? 'En stock' : 'Rupture'}
                            </span>
                          </td>

                          <td>
                            {editingProduct?.id === p.id
                              ? <div style={{ display: 'flex', gap: 6 }}>
                                  <button onClick={handleUpdateProduct} disabled={uploadingImage} className="sk-btn sk-btn-sm sk-btn-success">
                                    {uploadingImage ? '⏳' : 'Sauver'}
                                  </button>
                                  <button onClick={() => { setEditingProduct(null); setEditImageFile(null); setEditImagePreview(null) }} className="sk-btn sk-btn-sm sk-btn-ghost">Annuler</button>
                                </div>
                              : <div style={{ display: 'flex', gap: 6 }}>
                                  <button onClick={() => { setEditingProduct({ ...p }); setEditImagePreview(null) }} className="sk-btn sk-btn-sm sk-btn-outline">Modifier</button>
                                  <button onClick={() => handleDeleteProduct(p.id)} className="sk-btn sk-btn-sm sk-btn-danger">Suppr.</button>
                                </div>
                            }
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  {produits.length === 0 && <p style={{ padding: '32px', textAlign: 'center', color: 'var(--sk-faint)' }}>Aucun produit. Ajoutez-en un !</p>}
                </div>
              </div>
            </div>
          )}

          {/* ── AJOUT PRODUIT ── */}
          {activeTab === 'ajout' && (
            <div>
              <div className="sk-page-header"><h1>Ajouter un produit</h1><p>Remplissez les informations du produit</p></div>
              <div className="sk-card" style={{ maxWidth: 600 }}>
                <div className="sk-card-body">

                  {/* ZONE IMAGE EN HAUT */}
                  <ImageUploadZone
                    preview={imagePreview}
                    onSelect={handleImageSelect}
                    mode="add"
                  />

                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginTop: 8 }}>
                    {[
                      ['nom', 'Nom du produit *', 'text'],
                      ['prix', 'Prix (DA) *', 'number'],
                      ['quantite', 'Quantité en stock', 'number'],
                      ['marque', 'Marque', 'text'],
                      ['categorie', 'Catégorie', 'text'],
                    ].map(([field, label, type]) => (
                      <div key={field} className="sk-input-wrap" style={{ marginBottom: 0 }}>
                        <label className="sk-label">{label}</label>
                        <input
                          type={type}
                          className="sk-input"
                          value={productForm[field]}
                          onChange={e => setProductForm({ ...productForm, [field]: e.target.value })}
                        />
                      </div>
                    ))}
                  </div>

                  <div className="sk-input-wrap" style={{ marginTop: 12 }}>
                    <label className="sk-label">Description</label>
                    <textarea
                      className="sk-textarea"
                      value={productForm.description}
                      onChange={e => setProductForm({ ...productForm, description: e.target.value })}
                      placeholder="Description du produit..."
                    />
                  </div>

                  <button
                    onClick={handleAddProduct}
                    disabled={uploadingImage}
                    className="sk-btn sk-btn-primary sk-btn-lg"
                    style={{ marginTop: 4 }}
                  >
                    {uploadingImage ? '⏳ Upload en cours...' : '✅ Ajouter le produit'}
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* ── CSV ── */}
          {activeTab === 'csv' && (
            <div>
              <div className="sk-page-header"><h1>Import CSV</h1><p>Importez votre catalogue complet</p></div>

              <div className="sk-card" style={{ marginBottom: 16 }}>
                <div className="sk-card-header"><h3>Format attendu</h3></div>
                <div className="sk-card-body">
                  <p style={{ fontSize: 13, color: 'var(--sk-muted)', marginBottom: 8 }}>
                    Colonnes requises : <code style={{ background: 'var(--sk-surface)', padding: '2px 6px', borderRadius: 4 }}>nom</code> et <code style={{ background: 'var(--sk-surface)', padding: '2px 6px', borderRadius: 4 }}>prix</code>
                  </p>
                  <p style={{ fontSize: 13, color: 'var(--sk-muted)' }}>
                    Colonne optionnelle pour les photos : <code style={{ background: 'var(--sk-surface)', padding: '2px 6px', borderRadius: 4 }}>image_url</code> (URL publique de l'image)
                  </p>
                </div>
              </div>

              <div className="sk-card" style={{ marginBottom: 16 }}>
                <div className="sk-card-body">
                  <label style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8, border: '2px dashed var(--sk-border)', borderRadius: 10, padding: '32px', cursor: 'pointer', color: 'var(--sk-muted)' }}>
                    <span style={{ fontSize: 32 }}>📂</span>
                    <span style={{ fontSize: 13, fontWeight: 500 }}>Choisir un fichier CSV</span>
                    <input type="file" accept=".csv" onChange={handleCsvUpload} style={{ display: 'none' }} />
                  </label>
                </div>
              </div>

              {showCsvPreview && (
                <div className="sk-card">
                  <div className="sk-card-header"><h3>Prévisualisation (10 premières lignes)</h3></div>
                  <div className="sk-card-body">
                    <div className="sk-table-wrap" style={{ marginBottom: 16 }}>
                      <table className="sk-table">
                        <thead><tr>{csvPreview[0] && Object.keys(csvPreview[0]).map(h => <th key={h}>{h}</th>)}</tr></thead>
                        <tbody>{csvPreview.map((row, i) => <tr key={i}>{Object.values(row).map((cell, j) => <td key={j}>{cell}</td>)}</tr>)}</tbody>
                      </table>
                    </div>
                    <div className="sk-alert sk-alert-warning">⚠ Cette action remplacera tous vos produits actuels</div>
                    <button onClick={handleCsvImport} disabled={importing} className="sk-btn sk-btn-teal sk-btn-lg">
                      {importing ? '⏳ Import en cours...' : '✅ Importer'}
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

        </div>
      </main>
    </div>
  )
}
