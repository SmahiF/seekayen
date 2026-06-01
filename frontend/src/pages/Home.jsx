// src/pages/Home.jsx
import { useState, useEffect, useCallback, useRef } from 'react';
import ProductCard from '../components/ProductCard';
import Navbar from '../components/Navbar';
import { useGeolocation, GEOLOCATION_STATUS } from '../hooks/useGeolocation';
import { enrichirAvecDistance } from '../lib/geo';

const API_URL = 'http://localhost:8000';

const WILAYAS = [
    'Adrar','Chlef','Laghouat','Oum El Bouaghi','Batna','Béjaïa','Biskra','Béchar',
    'Blida','Bouira','Tamanrasset','Tébessa','Tlemcen','Tiaret','Tizi Ouzou','Alger',
    'Djelfa','Jijel','Sétif','Saïda','Skikda','Sidi Bel Abbès','Annaba','Guelma',
    'Constantine','Médéa','Mostaganem',"M'Sila",'Mascara','Ouargla','Oran','El Bayadh',
    'Illizi','Bordj Bou Arreridj','Boumerdès','El Tarf','Tindouf','Tissemsilt','El Oued',
    'Khenchela','Souk Ahras','Tipaza','Mila','Aïn Defla','Naâma','Aïn Témouchent',
    'Ghardaïa','Relizane',
];

const CSS = `
@import url('https://fonts.googleapis.com/css2?family=Syne:wght@700;800&family=DM+Sans:opsz,wght@9..40,400;9..40,500;9..40,600&display=swap');

.hw { display:flex; min-height:100vh; font-family:'DM Sans',sans-serif; background:#F0F7FA; }
.hb { margin-left:240px; width:calc(100% - 240px); min-height:100vh; display:flex; flex-direction:column; }

/* HERO */
.hh {
    background: linear-gradient(145deg,#023047 0%,#034b6b 50%,#219EBC 100%);
    padding: 72px 56px 84px;
    text-align: center;
    position: relative;
    overflow: hidden;
}
.hh::after {
    content:'';
    position:absolute; inset:0;
    background:
        radial-gradient(ellipse 620px 380px at 85% -5%, rgba(33,158,188,.2) 0%,transparent 65%),
        radial-gradient(ellipse 380px 280px at 8% 105%, rgba(255,183,3,.12) 0%,transparent 65%);
    pointer-events:none;
}
.hh-in { position:relative; z-index:1; }

.hbadge {
    display:inline-flex; align-items:center; gap:8px;
    background:rgba(33,158,188,.13); border:1px solid rgba(142,202,230,.22);
    padding:5px 16px 5px 11px; border-radius:99px; margin-bottom:30px;
}
.hbdot {
    width:7px; height:7px; background:#FFB703; border-radius:50%;
    animation:bdot 2s ease infinite;
}
@keyframes bdot { 0%,100%{opacity:1;transform:scale(1)} 50%{opacity:.35;transform:scale(.55)} }
.hbtxt { font-size:11px; font-weight:600; letter-spacing:.08em; text-transform:uppercase; color:#8ECAE6; }

.htitle {
    font-family:'Syne',sans-serif;
    font-size:clamp(34px,5.5vw,62px);
    font-weight:800; color:#fff;
    line-height:1.07; letter-spacing:-.04em;
    margin-bottom:10px;
}
.haccent {
    display:block; color:#FFB703;
    text-shadow:0 0 70px rgba(255,183,3,.4);
}
.hsub {
    font-size:16px; color:rgba(142,202,230,.72);
    font-weight:400; margin-bottom:46px; letter-spacing:.01em;
}

/* SEARCH FORM */
.hform {
    display:flex; align-items:center;
    max-width:700px; margin:0 auto 44px;
    background:rgba(255,255,255,.07);
    border:1.5px solid rgba(142,202,230,.18);
    border-radius:14px;
    padding:6px 6px 6px 0;
    backdrop-filter:blur(8px);
    transition:border-color .2s;
}
.hform.foc { border-color:rgba(255,183,3,.45); background:rgba(255,255,255,.09); }

.hiw {
    flex:1; display:flex; align-items:center; gap:10px;
    padding:0 16px;
    border-right:1px solid rgba(142,202,230,.14);
}
.hico { color:rgba(142,202,230,.55); flex-shrink:0; }
.hinput {
    flex:1; background:transparent; border:none; outline:none;
    font-size:15px; color:#fff; font-family:'DM Sans',sans-serif;
    padding:11px 0;
}
.hinput::placeholder { color:rgba(142,202,230,.38); }
.hclear {
    background:rgba(255,255,255,.11); border:none; border-radius:50%;
    width:22px; height:22px; display:flex; align-items:center; justify-content:center;
    cursor:pointer; color:rgba(255,255,255,.45); font-size:12px;
    transition:background .15s;
}
.hclear:hover { background:rgba(255,255,255,.22); }
.hwil {
    background:transparent; border:none; outline:none;
    color:rgba(255,255,255,.68); font-size:14px;
    font-family:'DM Sans',sans-serif; padding:11px 14px;
    min-width:155px; cursor:pointer;
}
.hwil option { background:#023047; color:#fff; }
.hsbtn {
    background:#FFB703; color:#023047; border:none;
    border-radius:10px; padding:11px 26px;
    font-size:14px; font-weight:700;
    font-family:'DM Sans',sans-serif;
    cursor:pointer; white-space:nowrap;
    transition:background .15s,transform .1s;
}
.hsbtn:hover { background:#FB8500; transform:scale(1.02); }
.hsbtn:active { transform:scale(.97); }

/* STATS */
.hstats { display:flex; justify-content:center; }
.hstat { padding:0 32px; border-right:1px solid rgba(142,202,230,.14); }
.hstat:last-child { border-right:none; }
.hsval {
    font-family:'Syne',sans-serif; font-size:27px; font-weight:800;
    color:#FFB703; line-height:1; display:block;
}
.hslbl {
    font-size:12px; color:rgba(142,202,230,.5);
    font-weight:400; display:block; margin-top:3px;
}

/* CATALOGUE */
.hcat { padding:40px 48px 56px; flex:1; }
.hcath {
    display:flex; align-items:center;
    justify-content:space-between;
    margin-bottom:28px; flex-wrap:wrap; gap:12px;
}
.hcatl { display:flex; align-items:baseline; gap:12px; flex-wrap:wrap; }
.hcattl {
    font-family:'Syne',sans-serif; font-size:22px;
    font-weight:700; color:#023047; letter-spacing:-.02em;
}
.hcatpill {
    background:#023047; color:#FFB703;
    font-size:12px; font-weight:700;
    padding:2px 10px; border-radius:99px;
    font-family:'Syne',sans-serif;
}
.hcatsub { font-size:13px; color:#4A6274; }
.hwilsel {
    background:#fff; border:1.5px solid #DDE9F0;
    border-radius:10px; padding:9px 14px;
    font-size:13px; font-family:'DM Sans',sans-serif;
    color:#023047; outline:none; cursor:pointer;
    transition:border-color .15s; min-width:175px;
}
.hwilsel:focus { border-color:#219EBC; }

/* GRID */
.hgrid { display:grid; grid-template-columns:repeat(auto-fill,minmax(235px,1fr)); gap:20px; }

/* SKELETON */
.hskgrid { display:grid; grid-template-columns:repeat(auto-fill,minmax(235px,1fr)); gap:20px; }
.hskcrd { background:#fff; border-radius:16px; border:1px solid #e2ecf1; overflow:hidden; }
.hsk {
    background:linear-gradient(90deg,#e8f1f5 25%,#f4f8fb 50%,#e8f1f5 75%);
    background-size:200% 100%; animation:shim 1.5s infinite;
}
@keyframes shim { 0%{background-position:200% 0} 100%{background-position:-200% 0} }
.hskimg { height:190px; }
.hskbody { padding:14px 16px 16px; }
.hskln { height:13px; border-radius:6px; margin-bottom:10px; }

/* EMPTY */
.hempty {
    background:#fff; border-radius:20px; border:1px solid #DDE9F0;
    padding:80px 24px; text-align:center;
}
.heico { font-size:52px; display:block; margin-bottom:16px; }
.hetl {
    font-family:'Syne',sans-serif; font-size:20px;
    font-weight:700; color:#023047; margin-bottom:6px;
}
.hesub { font-size:14px; color:#4A6274; margin-bottom:22px; }
.hebtn {
    background:#023047; color:#FFB703; border:none;
    border-radius:10px; padding:11px 22px;
    font-size:14px; font-weight:600;
    font-family:'DM Sans',sans-serif; cursor:pointer;
    transition:background .15s;
}
.hebtn:hover { background:#034a68; }

/* CTA */
.hcta {
    margin:0 48px 56px;
    background:#023047; border-radius:20px;
    padding:44px 52px;
    display:flex; align-items:center;
    justify-content:space-between; gap:32px;
    position:relative; overflow:hidden; flex-wrap:wrap;
}
.hcta::before {
    content:''; position:absolute;
    width:380px; height:380px; background:#219EBC;
    border-radius:50%; opacity:.06;
    right:-110px; top:-130px; pointer-events:none;
}
.hcta::after {
    content:''; position:absolute;
    width:220px; height:220px; background:#FFB703;
    border-radius:50%; opacity:.05;
    left:-70px; bottom:-90px; pointer-events:none;
}
.hctab { position:relative; z-index:1; }
.hctaey {
    font-size:11px; font-weight:700;
    letter-spacing:.1em; text-transform:uppercase;
    color:#FFB703; margin-bottom:8px;
}
.hctatl {
    font-family:'Syne',sans-serif;
    font-size:28px; font-weight:800;
    color:#fff; letter-spacing:-.03em; margin-bottom:8px;
}
.hctasub { font-size:14px; color:rgba(142,202,230,.68); max-width:380px; }
.hctabtn {
    background:#FFB703; color:#023047; border:none;
    border-radius:12px; padding:14px 30px;
    font-size:15px; font-weight:700;
    font-family:'DM Sans',sans-serif; cursor:pointer;
    white-space:nowrap; text-decoration:none;
    display:inline-block; position:relative; z-index:1;
    transition:background .15s,transform .12s; flex-shrink:0;
}
.hctabtn:hover { background:#FB8500; transform:translateY(-2px); }

@media(max-width:768px){
    .hb { margin-left:64px; width:calc(100% - 64px); }
    .hh { padding:48px 20px 56px; }
    .hcat,.hcta { padding-left:20px; padding-right:20px; margin-left:0; margin-right:0; }
    .hform { flex-direction:column; padding:10px; gap:8px; }
    .hiw { border-right:none; width:100%; }
    .hwil,.hsbtn { width:100%; }
    .hstat { padding:0 16px; }
    .hcta { flex-direction:column; padding:32px 24px; }
    .hctabtn { width:100%; text-align:center; }
}
`;

export default function Home() {
    const [produits, setProduits] = useState([]);
    const [loading, setLoading]   = useState(true);
    const [wilaya, setWilaya]     = useState('');
    const [search, setSearch]     = useState('');
    const [focused, setFocused]   = useState(false);
    const timerRef = useRef(null);
    // ── GÉOLOCALISATION ──────────────────────────────────────────────────────
    const { status: geoStatus, position: userPos, error: geoError, retry: retryGeo } = useGeolocation();

    // Résultats enrichis avec distance et triés
    const produitsAvecDistance = enrichirAvecDistance(produits, userPos);

    const fetchProducts = useCallback(async (q, w) => {
        setLoading(true);
        try {
            const p = new URLSearchParams();
            if (q) p.append('q', q);
            if (w) p.append('wilaya', w);
            const res  = await fetch(`${API_URL}/api/search?${p}`);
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

    const handleSubmit = (e) => {
        e.preventDefault();
        clearTimeout(timerRef.current);
        fetchProducts(search, wilaya);
    };

    const handleClear = () => { setSearch(''); fetchProducts('', wilaya); };

    return (
        <>
            <style>{CSS}</style>

            <div className="hw">
                <Navbar />

                <div className="hb">
                    {/* ── HERO ── */}
                    <section className="hh">
                        <div className="hh-in">
                            <div className="hbadge">
                                <span className="hbdot" />
                                <span className="hbtxt">Recherche en temps réel</span>
                            </div>

                            <h1 className="htitle">
                                Trouvez le meilleur prix
                                <span className="haccent">près de chez vous</span>
                            </h1>
                            <p className="hsub">Comparez les stocks de boutiques locales en temps réel</p>

                            <form className={`hform${focused ? ' foc' : ''}`} onSubmit={handleSubmit}>
                                <div className="hiw">
                                    <svg className="hico" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                                        <circle cx="11" cy="11" r="8"/><path d="m21 21-4.35-4.35"/>
                                    </svg>
                                    <input
                                        className="hinput"
                                        type="text"
                                        placeholder="Ex: Samsung A55, Redmi Note 12..."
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

                                <button type="submit" className="hsbtn">Rechercher</button>
                            </form>

                            <div className="hstats">
                                {[['50+','Produits'],['10+','Boutiques'],['48','Wilayas']].map(([v,l]) => (
                                    <div key={l} className="hstat">
                                        <span className="hsval">{v}</span>
                                        <span className="hslbl">{l}</span>
                                    </div>
                                ))}
                            </div>
                        </div>
                    </section>

                    {/* ── CATALOGUE ── */}
                    <section className="hcat">
                        <div className="hcath">
                            <div className="hcatl">
                                <h2 className="hcattl">🛍️ Catalogue disponible</h2>
                                <span className="hcatpill">{produits.length}</span>
                                {search && <span className="hcatsub">pour « {search} »</span>}
                            </div>
                            <select className="hwilsel" value={wilaya} onChange={e => setWilaya(e.target.value)}>
                                <option value="">Toutes les wilayas</option>
                                {WILAYAS.map(w => <option key={w} value={w}>{w}</option>)}
                            </select>
                        </div>
                        {/* ── BANNIÈRE GÉOLOCALISATION ── */}
                        {geoStatus === GEOLOCATION_STATUS.LOADING && (
                            <div style={{
                                display: 'flex', alignItems: 'center', gap: 8,
                                background: '#EFF8FF', border: '1px solid #BAE6FD',
                                borderRadius: 10, padding: '10px 14px', marginBottom: 16,
                                fontSize: 13, color: '#0369A1', fontWeight: 500,
                            }}>
                                <span style={{ animation: 'spin 1s linear infinite', display: 'inline-block' }}>⏳</span>
                                Récupération de votre position pour trier par distance…
                            </div>
                        )}

                        {geoStatus === GEOLOCATION_STATUS.SUCCESS && (
                            <div style={{
                                display: 'flex', alignItems: 'center', gap: 8,
                                background: '#F0FDF4', border: '1px solid #BBF7D0',
                                borderRadius: 10, padding: '10px 14px', marginBottom: 16,
                                fontSize: 13, color: '#166534', fontWeight: 500,
                            }}>
                                ✅ Résultats triés par distance depuis votre position
                            </div>
                        )}

                        {(geoStatus === GEOLOCATION_STATUS.DENIED || geoStatus === GEOLOCATION_STATUS.UNAVAILABLE) && (
                            <div style={{
                                display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                                gap: 8, background: '#FEFCE8', border: '1px solid #FEF08A',
                                borderRadius: 10, padding: '10px 14px', marginBottom: 16,
                                fontSize: 13, color: '#713F12', fontWeight: 500, flexWrap: 'wrap',
                            }}>
                                <span>⚠ {geoError}</span>
                                {geoStatus === GEOLOCATION_STATUS.DENIED && (
                                    <button
                                        onClick={retryGeo}
                                        style={{
                                            background: 'none', border: '1.5px solid #D97706',
                                            borderRadius: 8, padding: '4px 12px', fontSize: 12,
                                            color: '#D97706', fontWeight: 700, cursor: 'pointer',
                                            fontFamily: "'DM Sans', sans-serif",
                                        }}
                                    >
                                        🔄 Réessayer
                                    </button>
                                )}
                            </div>
                        )}
                        {loading ? (
                            <div className="hskgrid">
                                {[...Array(8)].map((_,i) => (
                                    <div key={i} className="hskcrd">
                                        <div className="hsk hskimg" />
                                        <div className="hskbody">
                                            <div className="hsk hskln" style={{width:'75%'}} />
                                            <div className="hsk hskln" style={{width:'45%'}} />
                                            <div className="hsk hskln" style={{width:'60%'}} />
                                        </div>
                                    </div>
                                ))}
                            </div>
                        ) : produits.length === 0 ? (
                            <div className="hempty">
                                <span className="heico">😔</span>
                                <p className="hetl">Aucun produit trouvé</p>
                                {search && <p className="hesub">pour « {search} »</p>}
                                <button className="hebtn" onClick={handleClear}>Voir tout le catalogue</button>
                            </div>
                        ) : (
                            <div className="hgrid">
                                        {produitsAvecDistance.map(p => <ProductCard key={p.id} product={p} />)}

                            </div>
                        )}
                    </section>

                    {/* ── CTA ── */}
                    <div className="hcta">
                        <div className="hctab">
                            <p className="hctaey">Vous êtes commerçant ?</p>
                            <h3 className="hctatl">Rejoignez Seekayen</h3>
                            <p className="hctasub">Augmentez votre visibilité et gérez votre stock en ligne facilement</p>
                        </div>
                        <a href="/inscription-boutique" className="hctabtn">Inscrire ma boutique →</a>
                    </div>
                </div>
            </div>
        </>
    );
}
