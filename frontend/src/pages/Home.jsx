// src/pages/Home.jsx
import { useState, useEffect, useCallback, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import ProductCard from '../components/ProductCard';
import Navbar from '../components/Navbar';
import { useGeolocation, GEOLOCATION_STATUS } from '../hooks/useGeolocation';
import { enrichirAvecDistance } from '../lib/geo';
import { useStats } from '../hooks/useStats';
import { usePlaceholderRotation } from '../hooks/usePlaceholderRotation';
import { supabase } from '../lib/supabase';

const API_URL = 'http://localhost:8000';

const WILAYAS = [
    'Adrar', 'Chlef', 'Laghouat', 'Oum El Bouaghi', 'Batna', 'Béjaïa', 'Biskra', 'Béchar',
    'Blida', 'Bouira', 'Tamanrasset', 'Tébessa', 'Tlemcen', 'Tiaret', 'Tizi Ouzou', 'Alger',
    'Djelfa', 'Jijel', 'Sétif', 'Saïda', 'Skikda', 'Sidi Bel Abbès', 'Annaba', 'Guelma',
    'Constantine', 'Médéa', 'Mostaganem', "M'Sila", 'Mascara', 'Ouargla', 'Oran', 'El Bayadh',
    'Illizi', 'Bordj Bou Arreridj', 'Boumerdès', 'El Tarf', 'Tindouf', 'Tissemsilt', 'El Oued',
    'Khenchela', 'Souk Ahras', 'Tipaza', 'Mila', 'Aïn Defla', 'Naâma', 'Aïn Témouchent',
    'Ghardaïa', 'Relizane',
];

const CSS = `
@import url('https://fonts.googleapis.com/css2?family=Syne:wght@700;800&family=DM+Sans:opsz,wght@9..40,400;9..40,500;9..40,600&display=swap');

.hw { display:flex; min-height:100vh; font-family:'DM Sans',sans-serif; background:#F0F7FA; }
.hb { margin-left:240px; width:calc(100% - 240px); min-height:100vh; display:flex; flex-direction:column; }

/* HERO */
.hh {
  background: linear-gradient(145deg,#023047 0%,#034b6b 50%,#219EBC 100%);
  padding: 32px 56px 52px;
  position: relative; overflow: hidden;
}
.hh::after {
  content:''; position:absolute; inset:0;
  background:
    radial-gradient(ellipse 620px 380px at 85% -5%, rgba(33,158,188,.2) 0%,transparent 65%),
    radial-gradient(ellipse 380px 280px at 8% 105%, rgba(255,183,3,.12) 0%,transparent 65%);
  pointer-events:none;
}
.hh-in { position:relative; z-index:1; }

/* TOPBAR HERO */
.htopbar {
  display:flex; align-items:center; justify-content:space-between;
  margin-bottom:28px;
}
.hlogorow { display:flex; align-items:center; gap:10px; }
.hlogomark {
  width:34px; height:34px; background:#FFB703; border-radius:9px;
  display:flex; align-items:center; justify-content:center; font-size:16px;
}
.hlogotext {
  font-family:'Syne',sans-serif; font-size:18px; font-weight:800;
  color:#fff; letter-spacing:-.03em;
}
.hlogotext span { color:#FFB703; }
.huser {
  display:flex; align-items:center; gap:10px; cursor:pointer;
  padding:6px 12px 6px 6px;
  background:rgba(255,255,255,.07);
  border:1px solid rgba(142,202,230,.15);
  border-radius:99px;
  transition:background .15s;
}
.huser:hover { background:rgba(255,255,255,.12); }
.havatar {
  width:30px; height:30px; border-radius:50%;
  background:rgba(33,158,188,.3);
  border:1.5px solid rgba(33,158,188,.5);
  display:flex; align-items:center; justify-content:center;
  font-size:12px; font-weight:700; color:#8ECAE6;
}
.husername { font-size:13px; color:rgba(255,255,255,.8); font-weight:500; }
.hlogin-btn {
  background:rgba(255,183,3,.15); border:1px solid rgba(255,183,3,.3);
  border-radius:99px; padding:6px 16px;
  font-size:13px; font-weight:600; color:#FFB703;
  cursor:pointer; font-family:'DM Sans',sans-serif;
  transition:background .15s;
}
.hlogin-btn:hover { background:rgba(255,183,3,.25); }

/* TITRE */
.htitle {
  font-family:'Syne',sans-serif;
  font-size:clamp(28px,4.5vw,50px);
  font-weight:800; color:#fff;
  line-height:1.08; letter-spacing:-.04em;
  margin-bottom:8px; text-align:center;
}
.haccent { display:block; color:#FFB703; text-shadow:0 0 60px rgba(255,183,3,.35); }
.hsub {
  font-size:15px; color:rgba(142,202,230,.72);
  font-weight:400; margin-bottom:32px;
  letter-spacing:.01em; text-align:center;
}

/* SEARCH */
.hform {
  display:flex; align-items:center;
  max-width:720px; margin:0 auto 32px;
  background:rgba(255,255,255,.07);
  border:1.5px solid rgba(142,202,230,.18);
  border-radius:14px;
  padding:5px 5px 5px 0;
  backdrop-filter:blur(8px);
  transition:border-color .2s;
}
.hform.foc { border-color:rgba(255,183,3,.45); }
.hiw {
  flex:1; display:flex; align-items:center; gap:10px;
  padding:0 14px;
  border-right:1px solid rgba(142,202,230,.14);
}
.hico { color:rgba(142,202,230,.55); flex-shrink:0; }
.hinput {
  flex:1; background:transparent; border:none; outline:none;
  font-size:15px; color:#fff; font-family:'DM Sans',sans-serif; padding:11px 0;
  transition:opacity .2s;
}
.hinput::placeholder { color:rgba(142,202,230,.4); }
.hclear {
  background:rgba(255,255,255,.11); border:none; border-radius:50%;
  width:22px; height:22px; display:flex; align-items:center; justify-content:center;
  cursor:pointer; color:rgba(255,255,255,.45); font-size:12px; transition:background .15s;
}
.hclear:hover { background:rgba(255,255,255,.22); }
.hphoto {
  background:rgba(33,158,188,.18); border:none;
  padding:10px 14px; margin:0 4px;
  border-radius:9px;
  display:flex; align-items:center; gap:6px;
  color:#8ECAE6; font-size:13px; font-weight:600;
  cursor:pointer; white-space:nowrap;
  transition:background .15s;
  font-family:'DM Sans',sans-serif;
}
.hphoto:hover { background:rgba(33,158,188,.28); }
.hwil {
  background:transparent; border:none; outline:none;
  color:rgba(255,255,255,.65); font-size:13px;
  font-family:'DM Sans',sans-serif; padding:10px 12px;
  min-width:145px; cursor:pointer; border-right:1px solid rgba(142,202,230,.14);
}
.hwil option { background:#023047; color:#fff; }
.hsbtn {
  background:#FFB703; color:#023047; border:none;
  border-radius:10px; padding:10px 22px;
  font-size:14px; font-weight:700;
  font-family:'DM Sans',sans-serif; cursor:pointer;
  transition:background .15s,transform .1s;
}
.hsbtn:hover { background:#FB8500; transform:scale(1.02); }

/* STATS */
.hstats { display:flex; justify-content:center; gap:0; }
.hstat { padding:0 28px; border-right:1px solid rgba(142,202,230,.12); }
.hstat:last-child { border-right:none; }
.hsval { font-family:'Syne',sans-serif; font-size:22px; font-weight:800; color:#FFB703; line-height:1; display:block; }
.hslbl { font-size:11px; color:rgba(142,202,230,.5); display:block; margin-top:2px; }

/* GEO BANNERS */
.geo-banner {
  display:flex; align-items:center; gap:8px;
  border-radius:10px; padding:10px 14px; margin-bottom:14px;
  font-size:13px; font-weight:500;
}
.geo-ok   { background:#F0FDF4; border:1px solid #BBF7D0; color:#166534; }
.geo-warn { background:#FEFCE8; border:1px solid #FEF08A; color:#713F12;
  justify-content:space-between; flex-wrap:wrap; }
.geo-load { background:#EFF8FF; border:1px solid #BAE6FD; color:#0369A1; }
.geo-retry {
  background:none; border:1.5px solid #D97706; border-radius:8px;
  padding:3px 10px; font-size:12px; color:#D97706; font-weight:700;
  cursor:pointer; font-family:'DM Sans',sans-serif;
}
@keyframes spin { to { transform:rotate(360deg); } }
.spin { animation:spin 1s linear infinite; display:inline-block; }

/* CATALOGUE */
.hcat { padding:32px 40px 48px; flex:1; }
.hcath {
  display:flex; align-items:center;
  justify-content:space-between;
  margin-bottom:20px; flex-wrap:wrap; gap:10px;
}
.hcatl { display:flex; align-items:baseline; gap:10px; flex-wrap:wrap; }
.hcattl {
  font-family:'Syne',sans-serif; font-size:20px;
  font-weight:700; color:#023047; letter-spacing:-.02em;
}
.hcatpill {
  background:#023047; color:#FFB703;
  font-size:12px; font-weight:700;
  padding:2px 10px; border-radius:99px;
}
.hcatsub { font-size:13px; color:#4A6274; }
.hwilsel {
  background:#fff; border:1.5px solid #DDE9F0;
  border-radius:10px; padding:8px 14px;
  font-size:13px; font-family:'DM Sans',sans-serif;
  color:#023047; outline:none; cursor:pointer; min-width:170px;
}
.hwilsel:focus { border-color:#219EBC; }

/* GRID */
.hgrid { display:grid; grid-template-columns:repeat(auto-fill,minmax(235px,1fr)); gap:20px; }

/* SKELETON */
.hskgrid { display:grid; grid-template-columns:repeat(auto-fill,minmax(235px,1fr)); gap:20px; }
.hskcrd { background:#fff; border-radius:16px; border:1px solid #e2ecf1; overflow:hidden; }
.hsk { background:linear-gradient(90deg,#e8f1f5 25%,#f4f8fb 50%,#e8f1f5 75%); background-size:200% 100%; animation:shim 1.5s infinite; }
@keyframes shim { 0%{background-position:200% 0} 100%{background-position:-200% 0} }
.hskimg { height:190px; }
.hskbody { padding:14px 16px 16px; }
.hskln { height:13px; border-radius:6px; margin-bottom:10px; }

/* EMPTY */
.hempty { background:#fff; border-radius:20px; border:1px solid #DDE9F0; padding:64px 24px; text-align:center; }
.heico { font-size:48px; display:block; margin-bottom:14px; }
.hetl { font-family:'Syne',sans-serif; font-size:18px; font-weight:700; color:#023047; margin-bottom:6px; }
.hesub { font-size:13px; color:#4A6274; margin-bottom:20px; }
.hebtn { background:#023047; color:#FFB703; border:none; border-radius:10px; padding:10px 20px; font-size:14px; font-weight:600; font-family:'DM Sans',sans-serif; cursor:pointer; }

/* CTA */
.hcta {
  margin:0 40px 48px; background:#023047; border-radius:20px;
  padding:40px 48px; display:flex; align-items:center;
  justify-content:space-between; gap:28px; position:relative; overflow:hidden; flex-wrap:wrap;
}
.hcta::before { content:''; position:absolute; width:320px; height:320px; background:#219EBC; border-radius:50%; opacity:.06; right:-90px; top:-120px; }
.hctab { position:relative; z-index:1; }
.hctaey { font-size:11px; font-weight:700; letter-spacing:.1em; text-transform:uppercase; color:#FFB703; margin-bottom:6px; }
.hctatl { font-family:'Syne',sans-serif; font-size:26px; font-weight:800; color:#fff; letter-spacing:-.03em; margin-bottom:6px; }
.hctasub { font-size:14px; color:rgba(142,202,230,.68); max-width:360px; }
.hctabtn {
  background:#FFB703; color:#023047; border:none; border-radius:12px;
  padding:13px 28px; font-size:15px; font-weight:700;
  font-family:'DM Sans',sans-serif; cursor:pointer;
  text-decoration:none; display:inline-block;
  position:relative; z-index:1; transition:background .15s,transform .12s; flex-shrink:0;
}
.hctabtn:hover { background:#FB8500; transform:translateY(-2px); }

@media(max-width:768px){
  .hb { margin-left:64px; width:calc(100% - 64px); }
  .hh { padding:24px 20px 40px; }
  .hcat,.hcta { padding-left:20px; padding-right:20px; margin-left:0; margin-right:0; }
  .hform { flex-direction:column; padding:10px; gap:8px; }
  .hiw { border-right:none; width:100%; }
  .hwil,.hsbtn,.hphoto { width:100%; justify-content:center; }
  .htopbar { margin-bottom:20px; }
}
`;

export default function Home() {
    const navigate = useNavigate();
    const [produits, setProduits] = useState([]);
    const [loading, setLoading] = useState(true);
    const [wilaya, setWilaya] = useState('');
    const [search, setSearch] = useState('');
    const [focused, setFocused] = useState(false);
    const [user, setUser] = useState(null);
    const timerRef = useRef(null);

    // Hooks personnalisés
    const { status: geoStatus, position: userPos, error: geoError, retry: retryGeo } = useGeolocation();
    const stats = useStats();
    const { placeholder, visible } = usePlaceholderRotation();

    // Récupérer l'utilisateur connecté
    useEffect(() => {
        supabase.auth.getUser().then(({ data: { user } }) => setUser(user));
        const { data: { subscription } } = supabase.auth.onAuthStateChange((_, session) => {
            setUser(session?.user || null);
        });
        return () => subscription.unsubscribe();
    }, []);

    const fetchProducts = useCallback(async (q, w) => {
        setLoading(true);
        try {
            const p = new URLSearchParams();
            if (q) p.append('q', q);
            if (w) p.append('wilaya', w);
            const res = await fetch(`${API_URL}/api/search?${p}`);
            const data = await res.json();
            setProduits(data.results || []);
        } catch { setProduits([]); }
        finally { setLoading(false); }
    }, []);

    useEffect(() => { fetchProducts(search, wilaya); }, [wilaya]);

    const handleSearchChange = (e) => {
        const q = e.target.value;
        setSearch(q);
        clearTimeout(timerRef.current);
        timerRef.current = setTimeout(() => fetchProducts(q, wilaya), 350);
    };

    const handleSubmit = (e) => { e.preventDefault(); clearTimeout(timerRef.current); fetchProducts(search, wilaya); };
    const handleClear = () => { setSearch(''); fetchProducts('', wilaya); };

    // Enrichir avec distance et trier
    const produitsAffiches = enrichirAvecDistance(produits, userPos);

    // Initiales de l'utilisateur pour l'avatar
    const initiales = user?.email?.[0]?.toUpperCase() || '?';

    return (
        <>
            <style>{CSS}</style>
            <div className="hw">
                <Navbar />
                <div className="hb">

                    {/* ── HERO ── */}
                    <section className="hh">
                        <div className="hh-in">

                            {/* TOPBAR : logo + profil */}
                            <div className="htopbar">
                                <div className="hlogorow">
                                    <div className="hlogomark">🔍</div>
                                    <div className="hlogotext">Seek<span>ayen</span></div>
                                </div>
                                {user ? (
                                    <div className="huser" onClick={() => navigate('/favoris')}>
                                        <div className="havatar">{initiales}</div>
                                        <span className="husername">{user.email?.split('@')[0]}</span>
                                    </div>
                                ) : (
                                    <button className="hlogin-btn" onClick={() => navigate('/login')}>
                                        Se connecter
                                    </button>
                                )}
                            </div>

                            {/* TITRE */}
                            <h1 className="htitle">
                                Trouvez où acheter
                                <span className="haccent">le meilleur prix près de vous</span>
                            </h1>
                            <p className="hsub">
                                Comparez prix, stock et distance dans les boutiques de votre wilaya
                            </p>

                            {/* BARRE DE RECHERCHE */}
                            <form className={`hform${focused ? ' foc' : ''}`} onSubmit={handleSubmit}>
                                <div className="hiw">
                                    <svg className="hico" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                                        <circle cx="11" cy="11" r="8" /><path d="m21 21-4.35-4.35" />
                                    </svg>
                                    <input
                                        className="hinput"
                                        type="text"
                                        placeholder={placeholder}
                                        style={{ opacity: visible ? 1 : 0 }}
                                        value={search}
                                        onChange={handleSearchChange}
                                        onFocus={() => setFocused(true)}
                                        onBlur={() => setFocused(false)}
                                    />
                                    {search && <button type="button" className="hclear" onClick={handleClear}>✕</button>}
                                </div>

                                <select className="hwil" value={wilaya} onChange={e => setWilaya(e.target.value)}>
                                    <option value="">Toutes les wilayas</option>
                                    {WILAYAS.map(w => <option key={w} value={w}>{w}</option>)}
                                </select>

                                {/* BOUTON PHOTO — collé à la barre */}
                                <button
                                    type="button"
                                    className="hphoto"
                                    onClick={() => navigate('/image-search')}
                                    title="Rechercher par photo"
                                >
                                    📷 Photo
                                </button>

                                <button type="submit" className="hsbtn">Chercher</button>
                            </form>

                            {/* STATS DYNAMIQUES */}
                            <div className="hstats">
                                <div className="hstat">
                                    <span className="hsval">{stats.produits ?? '…'}</span>
                                    <span className="hslbl">Références</span>
                                </div>
                                <div className="hstat">
                                    <span className="hsval">{stats.boutiques ?? '…'}</span>
                                    <span className="hslbl">Boutiques actives</span>
                                </div>
                                <div className="hstat">
                                    <span className="hsval">Oran</span>
                                    <span className="hslbl">Wilaya pilote</span>
                                </div>
                            </div>

                        </div>
                    </section>

                    {/* ── CATALOGUE ── */}
                    <section className="hcat">
                        <div className="hcath">
                            <div className="hcatl">
                                <h2 className="hcattl">🛍️ Catalogue disponible</h2>
                                <span className="hcatpill">{produitsAffiches.length}</span>
                                {search && <span className="hcatsub">pour « {search} »</span>}
                            </div>
                            <select className="hwilsel" value={wilaya} onChange={e => setWilaya(e.target.value)}>
                                <option value="">Toutes les wilayas</option>
                                {WILAYAS.map(w => <option key={w} value={w}>{w}</option>)}
                            </select>
                        </div>

                        {/* BANNIÈRES GÉOLOCALISATION */}
                        {geoStatus === GEOLOCATION_STATUS.LOADING && (
                            <div className="geo-banner geo-load">
                                <span className="spin">⏳</span>
                                Récupération de votre position pour trier par distance…
                            </div>
                        )}
                        {geoStatus === GEOLOCATION_STATUS.SUCCESS && (
                            <div className="geo-banner geo-ok">
                                ✅ Résultats triés du plus proche au plus éloigné
                            </div>
                        )}
                        {(geoStatus === GEOLOCATION_STATUS.DENIED || geoStatus === GEOLOCATION_STATUS.UNAVAILABLE) && (
                            <div className="geo-banner geo-warn">
                                <span>⚠ {geoError}</span>
                                {geoStatus === GEOLOCATION_STATUS.DENIED && (
                                    <button className="geo-retry" onClick={retryGeo}>🔄 Réessayer</button>
                                )}
                            </div>
                        )}

                        {/* GRILLE */}
                        {loading ? (
                            <div className="hskgrid">
                                {[...Array(8)].map((_, i) => (
                                    <div key={i} className="hskcrd">
                                        <div className="hsk hskimg" />
                                        <div className="hskbody">
                                            <div className="hsk hskln" style={{ width: '75%' }} />
                                            <div className="hsk hskln" style={{ width: '45%' }} />
                                            <div className="hsk hskln" style={{ width: '60%' }} />
                                        </div>
                                    </div>
                                ))}
                            </div>
                        ) : produitsAffiches.length === 0 ? (
                            <div className="hempty">
                                <span className="heico">😔</span>
                                <p className="hetl">Aucun produit trouvé</p>
                                {search && <p className="hesub">pour « {search} »</p>}
                                <button className="hebtn" onClick={handleClear}>Voir tout le catalogue</button>
                            </div>
                        ) : (
                            <div className="hgrid">
                                {produitsAffiches.map(p => <ProductCard key={p.id} product={p} />)}
                            </div>
                        )}
                    </section>

                    {/* ── CTA ── */}
                    <div className="hcta">
                        <div className="hctab">
                            <p className="hctaey">Vous êtes commerçant ?</p>
                            <h3 className="hctatl">Rejoignez Seekayen</h3>
                            <p className="hctasub">Augmentez votre visibilité et gérez votre stock facilement</p>
                        </div>
                        <a href="/inscription-boutique" className="hctabtn">Inscrire ma boutique →</a>
                    </div>

                </div>
            </div>
        </>
    );
}