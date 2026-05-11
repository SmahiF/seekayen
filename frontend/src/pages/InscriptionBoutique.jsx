import { useState } from 'react'
import { supabase } from '../lib/supabase'
import { useNavigate } from 'react-router-dom'
import '../styles/seekayen.css'

const WILAYAS = [
  'Adrar', 'Chlef', 'Laghouat', 'Oum El Bouaghi', 'Batna', 'Béjaïa', 'Biskra', 'Béchar', 'Blida', 'Bouira',
  'Tamanrasset', 'Tébessa', 'Tlemcen', 'Tiaret', 'Tizi Ouzou', 'Alger', 'Djelfa', 'Jijel', 'Sétif', 'Saïda',
  'Skikda', 'Sidi Bel Abbès', 'Annaba', 'Guelma', 'Constantine', 'Médéa', 'Mostaganem', "M'Sila", 'Mascara',
  'Ouargla', 'Oran', 'El Bayadh', 'Illizi', 'Bordj Bou Arreridj', 'Boumerdès', 'El Tarf', 'Tindouf',
  'Tissemsilt', 'El Oued', 'Khenchela', 'Souk Ahras', 'Tipaza', 'Mila', 'Aïn Defla', 'Naâma',
  'Aïn Témouchent', 'Ghardaïa', 'Relizane'
]

export default function InscriptionBoutique() {
  const navigate = useNavigate()
  const [step, setStep] = useState(1)
  const [form, setForm] = useState({
    nom: '', adresse: '', wilaya: '', commune: '', telephone: '', whatsapp: '',
    description: '', mapsLink: '', latitude: '', longitude: '', email: '', password: '', confirmPassword: ''
  })
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const set = (field, value) => setForm(prev => ({ ...prev, [field]: value }))

  const extractCoords = (link) => {
    if (!link) return null
    const patterns = [
      /@(-?\d+\.\d+),(-?\d+\.\d+)/,
      /\?q=(-?\d+\.\d+),(-?\d+\.\d+)/,
      /place\/[^\/]+\/@(-?\d+\.\d+),(-?\d+\.\d+)/,
      /ll=(-?\d+\.\d+),(-?\d+\.\d+)/,
      /!3d(-?\d+\.\d+)!4d(-?\d+\.\d+)/,
    ]
    for (const p of patterns) { const m = link.match(p); if (m) return { lat: m[1], lng: m[2] } }
    return null
  }

  const handleMapsLink = (e) => {
    const link = e.target.value
    const coords = extractCoords(link)
    setForm(prev => ({ ...prev, mapsLink: link, latitude: coords?.lat || '', longitude: coords?.lng || '' }))
  }

  const handleStep1 = () => {
    if (!form.nom || !form.wilaya || !form.telephone) { setError('Nom, wilaya et téléphone obligatoires'); return }
    if (!form.mapsLink || !form.latitude || !form.longitude) { setError('Lien Google Maps valide requis'); return }
    setError(''); setStep(2)
  }

  const handleInscription = async () => {
    if (!form.email || !form.password) { setError('Email et mot de passe obligatoires'); return }
    if (form.password.length < 6) { setError('Mot de passe minimum 6 caractères'); return }
    if (form.password !== form.confirmPassword) { setError('Les mots de passe ne correspondent pas'); return }
    setLoading(true); setError('')
    try {
      const { data: authData, error: authError } = await supabase.auth.signUp({
        email: form.email, password: form.password,
        options: { data: { role: 'boutique', nom_boutique: form.nom } }
      })
      if (authError) throw authError
      const { data: boutiqueData, error: boutiqueError } = await supabase.from('boutiques').insert({
        nom: form.nom, adresse: form.adresse, wilaya: form.wilaya, commune: form.commune,
        telephone: form.telephone, whatsapp: form.whatsapp || null,
        latitude: parseFloat(form.latitude), longitude: parseFloat(form.longitude),
        description: form.description || null, user_id: authData.user.id,
        statut: 'en_attente', actif: false
      }).select().single()
      if (boutiqueError) throw boutiqueError
      await supabase.from('demandes_inscription').insert({ boutique_id: boutiqueData.id, user_id: authData.user.id, statut: 'en_attente' })
      await supabase.auth.signOut()
      setStep(3)
    } catch (err) { setError(err.message || "Erreur lors de l'inscription") }
    finally { setLoading(false) }
  }

  const steps = [
    { num: 1, label: 'Informations' },
    { num: 2, label: 'Compte' },
    { num: 3, label: 'Confirmation' },
  ]

  return (
    <div style={{ minHeight: '100vh', background: 'var(--sk-surface)', fontFamily: 'var(--sk-font)' }}>

      {/* NAVBAR */}
      <nav style={{ background: 'var(--sk-prussian)', padding: '0 24px', height: 60, display: 'flex', alignItems: 'center', justifyContent: 'space-between', position: 'sticky', top: 0, zIndex: 100 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <div style={{ width: 32, height: 32, background: 'var(--sk-yellow)', borderRadius: 8, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 16 }}>🔍</div>
          <span style={{ color: '#fff', fontWeight: 700, fontSize: 17 }}>Seekayen</span>
        </div>
        <a href="/" style={{ color: 'var(--sk-sky)', fontSize: 13, textDecoration: 'none', fontWeight: 500 }}>← Retour</a>
      </nav>

      <div style={{ maxWidth: 600, margin: '0 auto', padding: '40px 24px' }}>

        {/* Header */}
        <div style={{ textAlign: 'center', marginBottom: 32 }}>
          <h1 style={{ fontSize: 26, fontWeight: 800, color: 'var(--sk-prussian)', letterSpacing: '-0.02em', marginBottom: 6 }}>🏪 Devenir Partenaire</h1>
          <p style={{ color: 'var(--sk-muted)', fontSize: 14 }}>Rejoignez Seekayen et augmentez votre visibilité</p>
        </div>

        {/* Steps */}
        <div style={{ display: 'flex', alignItems: 'center', marginBottom: 32 }}>
          {steps.map((s, i) => (
            <div key={s.num} style={{ display: 'flex', alignItems: 'center', flex: i < steps.length - 1 ? 1 : 'none' }}>
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4 }}>
                <div style={{
                  width: 36, height: 36, borderRadius: '50%',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  fontSize: 14, fontWeight: 700,
                  background: step > s.num ? 'var(--sk-teal)' : step === s.num ? 'var(--sk-prussian)' : 'var(--sk-border)',
                  color: step > s.num ? '#fff' : step === s.num ? 'var(--sk-yellow)' : 'var(--sk-muted)',
                }}>
                  {step > s.num ? '✓' : s.num}
                </div>
                <span style={{ fontSize: 11, color: step === s.num ? 'var(--sk-prussian)' : 'var(--sk-faint)', fontWeight: step === s.num ? 600 : 400 }}>{s.label}</span>
              </div>
              {i < steps.length - 1 && (
                <div style={{ flex: 1, height: 2, background: step > s.num ? 'var(--sk-teal)' : 'var(--sk-border)', margin: '0 8px', marginBottom: 20 }} />
              )}
            </div>
          ))}
        </div>

        <div className="sk-card">
          <div className="sk-card-body">

            {error && <div className="sk-alert sk-alert-error"><span>⚠</span> {error}</div>}

            {/* ── ÉTAPE 1 ── */}
            {step === 1 && (
              <div>
                <h2 style={{ fontSize: 18, fontWeight: 700, marginBottom: 20, color: 'var(--sk-prussian)' }}>Informations sur votre boutique</h2>

                <div className="sk-input-wrap">
                  <label className="sk-label">Nom de la boutique *</label>
                  <input type="text" className="sk-input" placeholder="Ex: MobileShop Oran" value={form.nom} onChange={e => set('nom', e.target.value)} />
                </div>

                <div className="sk-input-wrap">
                  <label className="sk-label">Adresse complète</label>
                  <input type="text" className="sk-input" placeholder="Ex: 25 Rue Larbi Ben M'hidi" value={form.adresse} onChange={e => set('adresse', e.target.value)} />
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                  <div className="sk-input-wrap">
                    <label className="sk-label">Wilaya *</label>
                    <select className="sk-select" value={form.wilaya} onChange={e => set('wilaya', e.target.value)}>
                      <option value="">Sélectionner</option>
                      {WILAYAS.map(w => <option key={w} value={w}>{w}</option>)}
                    </select>
                  </div>
                  <div className="sk-input-wrap">
                    <label className="sk-label">Commune</label>
                    <input type="text" className="sk-input" placeholder="Ex: Bir El Djir" value={form.commune} onChange={e => set('commune', e.target.value)} />
                  </div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                  <div className="sk-input-wrap">
                    <label className="sk-label">Téléphone *</label>
                    <input type="tel" className="sk-input" placeholder="0555 123 456" value={form.telephone} onChange={e => set('telephone', e.target.value)} />
                  </div>
                  <div className="sk-input-wrap">
                    <label className="sk-label">WhatsApp (optionnel)</label>
                    <input type="tel" className="sk-input" placeholder="213555123456" value={form.whatsapp} onChange={e => set('whatsapp', e.target.value)} />
                  </div>
                </div>

                {/* Maps link */}
                <div className="sk-input-wrap">
                  <label className="sk-label">Lien Google Maps *</label>
                  <input type="text" className="sk-input" placeholder="Collez l'URL Google Maps complète" value={form.mapsLink} onChange={handleMapsLink} />

                  {form.latitude && form.longitude ? (
                    <div style={{ marginTop: 8, background: 'var(--sk-success-bg)', borderRadius: 8, padding: '8px 12px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                      <span style={{ fontSize: 12, color: 'var(--sk-success)', fontWeight: 600 }}>
                        ✅ Position détectée : {parseFloat(form.latitude).toFixed(4)}, {parseFloat(form.longitude).toFixed(4)}
                      </span>
                      <a href={`https://www.google.com/maps?q=${form.latitude},${form.longitude}`} target="_blank" rel="noopener noreferrer" style={{ fontSize: 12, color: 'var(--sk-teal)', textDecoration: 'none', fontWeight: 600 }}>Vérifier →</a>
                    </div>
                  ) : form.mapsLink ? (
                    <div style={{ marginTop: 8, background: 'var(--sk-warning-bg)', borderRadius: 8, padding: '8px 12px' }}>
                      <p style={{ fontSize: 12, color: 'var(--sk-warning)' }}>⚠ Impossible d'extraire les coordonnées. Utilisez l'URL complète du navigateur.</p>
                    </div>
                  ) : (
                    <div style={{ marginTop: 8, background: 'var(--sk-surface)', borderRadius: 8, padding: '10px 12px', border: '1px solid var(--sk-border)' }}>
                      <p style={{ fontSize: 12, color: 'var(--sk-muted)', fontWeight: 600, marginBottom: 4 }}>💡 Comment obtenir le lien ?</p>
                      <p style={{ fontSize: 11, color: 'var(--sk-faint)', lineHeight: 1.6 }}>
                        Ouvrez Google Maps → naviguez à votre adresse → copiez l'URL complète du navigateur
                      </p>
                    </div>
                  )}
                </div>

                <div className="sk-input-wrap">
                  <label className="sk-label">Description (optionnel)</label>
                  <textarea className="sk-textarea" placeholder="Décrivez les produits que vous vendez..." value={form.description} onChange={e => set('description', e.target.value)} />
                </div>

                <button onClick={handleStep1} className="sk-btn sk-btn-primary sk-btn-lg sk-btn-full">
                  Continuer →
                </button>
              </div>
            )}

            {/* ── ÉTAPE 2 ── */}
            {step === 2 && (
              <div>
                <h2 style={{ fontSize: 18, fontWeight: 700, marginBottom: 6, color: 'var(--sk-prussian)' }}>Créer votre compte</h2>
                <p style={{ color: 'var(--sk-muted)', fontSize: 13, marginBottom: 24 }}>Ce compte vous permettra de gérer vos produits</p>

                <div className="sk-input-wrap">
                  <label className="sk-label">Email *</label>
                  <input type="email" className="sk-input" placeholder="votre@email.com" value={form.email} onChange={e => set('email', e.target.value)} />
                </div>
                <div className="sk-input-wrap">
                  <label className="sk-label">Mot de passe * (min. 6 caractères)</label>
                  <input type="password" className="sk-input" placeholder="••••••••" value={form.password} onChange={e => set('password', e.target.value)} />
                </div>
                <div className="sk-input-wrap" style={{ marginBottom: 20 }}>
                  <label className="sk-label">Confirmer le mot de passe *</label>
                  <input type="password" className="sk-input" placeholder="••••••••" value={form.confirmPassword} onChange={e => set('confirmPassword', e.target.value)} />
                </div>

                <div className="sk-alert sk-alert-info" style={{ marginBottom: 20 }}>
                  ℹ Votre compte sera vérifié par notre équipe avant activation.
                </div>

                <div style={{ display: 'flex', gap: 10 }}>
                  <button onClick={() => setStep(1)} className="sk-btn sk-btn-outline sk-btn-lg" style={{ flex: 1 }}>← Retour</button>
                  <button onClick={handleInscription} disabled={loading} className="sk-btn sk-btn-primary sk-btn-lg" style={{ flex: 2 }}>
                    {loading ? 'Inscription...' : "S'inscrire ✓"}
                  </button>
                </div>
              </div>
            )}

            {/* ── ÉTAPE 3 ── */}
            {step === 3 && (
              <div style={{ textAlign: 'center', padding: '16px 0' }}>
                <div style={{ fontSize: 56, marginBottom: 16 }}>🎉</div>
                <h2 style={{ fontSize: 22, fontWeight: 800, color: 'var(--sk-prussian)', marginBottom: 8 }}>Demande envoyée !</h2>
                <p style={{ color: 'var(--sk-muted)', fontSize: 14, marginBottom: 24 }}>
                  Votre demande a été transmise à notre équipe
                </p>

                <div style={{ background: 'var(--sk-success-bg)', borderRadius: 12, padding: '16px 20px', textAlign: 'left', marginBottom: 24 }}>
                  <p style={{ fontSize: 13, fontWeight: 700, color: 'var(--sk-success)', marginBottom: 10 }}>📋 Prochaines étapes</p>
                  {['Notre équipe va vérifier vos informations', 'Confirmation par email sous 24-48h', 'Une fois validé, vous pouvez gérer vos produits'].map((s, i) => (
                    <p key={i} style={{ fontSize: 13, color: '#047857', marginBottom: 6, display: 'flex', alignItems: 'center', gap: 8 }}>
                      <span style={{ fontWeight: 700 }}>✓</span> {s}
                    </p>
                  ))}
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  <button onClick={() => navigate('/')} className="sk-btn sk-btn-primary sk-btn-lg sk-btn-full">Retour à l'accueil</button>
                  <button onClick={() => navigate('/boutique-login')} className="sk-btn sk-btn-outline sk-btn-lg sk-btn-full">J'ai déjà un compte validé</button>
                </div>
              </div>
            )}

          </div>
        </div>

        <p style={{ textAlign: 'center', marginTop: 20, fontSize: 13, color: 'var(--sk-muted)' }}>
          Déjà un compte ?{' '}
          <button onClick={() => navigate('/boutique-login')} style={{ background: 'none', border: 'none', color: 'var(--sk-teal)', fontWeight: 600, cursor: 'pointer', fontSize: 13 }}>
            Se connecter
          </button>
        </p>
      </div>
    </div>
  )
}