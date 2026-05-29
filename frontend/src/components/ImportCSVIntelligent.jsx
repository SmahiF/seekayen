// src/components/ImportCSVIntelligent.jsx

import { useState, useCallback, useRef } from 'react';
import { CHAMPS_APP, appliquerMapping }      from '../lib/csv/moteurMapping';
import { detecterEtSuggerer, lancerImport }  from '../lib/csv/pipelineImport';
import { validerLignes }                     from '../lib/csv/validateur';
import ConfigurationPrixPriorite             from './ConfigurationPrixPriorite';
import TableauPreviewEditable                from './TableauPreviewEditable';

// ── ÉTAPES ───────────────────────────────────────────────────────────────────
const ETAPES = [
    { id: 'depot',      libelle: 'Fichier',     icone: '📂' },
    { id: 'mapping',    libelle: 'Mapping',     icone: '🔗' },
    { id: 'validation', libelle: 'Validation',  icone: '✅' },
    { id: 'resultat',   libelle: 'Résultat',    icone: '🎉' },
];

// ── BADGE CONFIANCE ───────────────────────────────────────────────────────────
function BadgeConfiance({ score }) {
    const couleur = score >= 80 ? '#059669' : score >= 50 ? '#D97706' : '#DC2626';
    const fond    = score >= 80 ? '#D1FAE5' : score >= 50 ? '#FEF3C7' : '#FEE2E2';
    const libelle = score >= 80 ? 'Auto'    : score >= 50 ? 'À vérifier' : 'Manuel';
    return (
        <span style={{ background: fond, color: couleur, fontSize: 10, fontWeight: 700,
            padding: '2px 8px', borderRadius: 99, whiteSpace: 'nowrap' }}>
            {score}% · {libelle}
        </span>
    );
}

// ── INDICATEUR D'ÉTAPES ───────────────────────────────────────────────────────
function IndicateurEtapes({ etapeCourante }) {
    const idxCourant = ETAPES.findIndex(e => e.id === etapeCourante);
    return (
        <div style={{ display: 'flex', alignItems: 'center', marginBottom: 28 }}>
            {ETAPES.map((etape, i) => {
                const terminee = i < idxCourant;
                const active   = i === idxCourant;
                return (
                    <div key={etape.id} style={{ display: 'flex', alignItems: 'center',
                        flex: i < ETAPES.length - 1 ? 1 : 0 }}>
                        <div style={{ display: 'flex', flexDirection: 'column',
                            alignItems: 'center', gap: 4, minWidth: 64 }}>
                            <div style={{
                                width: 36, height: 36, borderRadius: '50%',
                                display: 'flex', alignItems: 'center', justifyContent: 'center',
                                fontSize: terminee ? 14 : 15, fontWeight: 700,
                                background: terminee ? '#219EBC' : active ? '#023047' : '#E0EDF3',
                                color:      terminee ? '#fff'    : active ? '#FFB703' : '#8EAABB',
                                transition: 'all .25s',
                                boxShadow: active ? '0 0 0 4px rgba(2,48,71,.12)' : 'none',
                            }}>
                                {terminee ? '✓' : etape.icone}
                            </div>
                            <span style={{ fontSize: 10, fontWeight: active ? 700 : 400,
                                color: active ? '#023047' : '#8EAABB' }}>
                                {etape.libelle}
                            </span>
                        </div>
                        {i < ETAPES.length - 1 && (
                            <div style={{ flex: 1, height: 2, margin: '0 4px', marginBottom: 20,
                                background: terminee ? '#219EBC' : '#DDE9F0', transition: 'background .3s' }} />
                        )}
                    </div>
                );
            })}
        </div>
    );
}

// ── COMPOSANT PRINCIPAL ───────────────────────────────────────────────────────
export default function ImportCSVIntelligent({ boutiqueId, surSucces }) {
    const [etape,                   setEtape]                   = useState('depot');
    const [fichier,                 setFichier]                 = useState(null);
    const [detection,               setDetection]               = useState(null);
    const [mappings,                setMappings]                = useState({});
    const [resultValidationComplet, setResultValidationComplet] = useState(null);
    const [resultImport,            setResultImport]            = useState(null);
    const [chargement,              setChargement]              = useState(false);
    const [messageChargement,       setMessageChargement]       = useState('');
    const [progression,             setProgression]             = useState(0);
    const [erreur,                  setErreur]                  = useState('');
    const [survoiDrop,              setSurvoiDrop]              = useState(false);
    const refInput = useRef();

    // ── INITIALISATION DES MAPPINGS depuis la détection ──────────────────────
    // Gère le cas standard ET le cas prix en mode priorité
    const initialiserMappings = (mappingsDetectes) =>
        Object.fromEntries(
            Object.entries(mappingsDetectes).map(([champ, m]) => [
                champ,
                m.modePriorite
                    ? { modePriorite: true, colonnesPrioritaires: m.colonnesPrioritaires || [null, null, null, null], colonneCSV: null, confiance: m.confiance }
                    : { colonneCSV: m.colonneCSV, confiance: m.confiance },
            ])
        );

    // ── DÉPÔT DU FICHIER ─────────────────────────────────────────────────────
    const gererFichier = useCallback(async (f) => {
        if (!f || !f.name.match(/\.csv$/i)) {
            setErreur('Veuillez sélectionner un fichier au format .csv');
            return;
        }
        setFichier(f);
        setErreur('');
        setChargement(true);
        setMessageChargement('Analyse du fichier en cours…');
        try {
            const resultat = await detecterEtSuggerer(f, boutiqueId);
            setDetection(resultat);
            setMappings(initialiserMappings(resultat.mappings));
            setEtape('mapping');
        } catch (err) {
            setErreur(err.message || "Erreur lors de l'analyse du fichier");
        } finally {
            setChargement(false);
        }
    }, [boutiqueId]);

    const surDepot = useCallback((e) => {
        e.preventDefault();
        setSurvoiDrop(false);
        const f = e.dataTransfer.files[0];
        if (f) gererFichier(f);
    }, [gererFichier]);

    // ── CONFIRMER LE MAPPING → ÉTAPE VALIDATION ──────────────────────────────
    const confirmerMapping = () => {
        // Vérification prix : au moins 1 colonne de priorité configurée
        const configPrix  = mappings.prix;
        const aPrixConfig = configPrix?.modePriorite
            ? configPrix.colonnesPrioritaires?.some(Boolean)
            : !!configPrix?.colonneCSV;

        if (!aPrixConfig) {
            setErreur('Le prix est obligatoire : configurez au moins une colonne de priorité');
            return;
        }

        // Vérification autres champs obligatoires (nom)
        const autresManquants = Object.entries(CHAMPS_APP)
            .filter(([cle, champ]) => champ.obligatoire && cle !== 'prix' && !mappings[cle]?.colonneCSV);
        if (autresManquants.length > 0) {
            setErreur(`Champs obligatoires non mappés : ${autresManquants.map(([, c]) => c.libelle).join(', ')}`);
            return;
        }

        setErreur('');
        // Appliquer + valider sur l'échantillon pour la prévisualisation
        const lignesMappees      = appliquerMapping(detection.lignesEchantillon, mappings);
        const resultatValidation = validerLignes(lignesMappees, boutiqueId);
        setResultValidationComplet(resultatValidation);
        setEtape('validation');
    };

    // ── LANCER L'IMPORT ───────────────────────────────────────────────────────
    const executerImport = async () => {
        setChargement(true);
        setErreur('');
        setProgression(0);
        try {
            const resultat = await lancerImport({
                toutesLesLignes: detection.analyse.lignes,
                mappingConfirme: mappings,
                boutiqueId,
                nomFichier:      fichier.name,
                remplacerTout:   true,
                idConfigSauvee:  detection.idConfigSauvee,
                surProgres: (msg, pct) => { setMessageChargement(msg); setProgression(pct); },
            });
            setResultImport(resultat);
            setEtape('resultat');
            if (resultat.succes && surSucces) surSucces(resultat);
        } catch (err) {
            setErreur(err.message || "Erreur lors de l'import");
        } finally {
            setChargement(false);
        }
    };

    // ── CALLBACK REVALIDATION depuis TableauPreviewEditable ──────────────────
    const surRevalidation = (nouveauResultat) => {
        setResultValidationComplet(prev => ({
            ...prev,
            invalides:    nouveauResultat.invalides,
            avertissements: [...(prev.avertissements || []), ...(nouveauResultat.avertissements || [])],
            valides:      [...(prev.valides || []), ...(nouveauResultat.valides || [])],
            resume: {
                ...prev.resume,
                nombreInvalides:      nouveauResultat.resume.nombreInvalides,
                nombreValides:        (prev.resume.nombreValides || 0) + nouveauResultat.resume.nombreValides,
                nombreAvertissements: (prev.resume.nombreAvertissements || 0) + nouveauResultat.resume.nombreAvertissements,
            },
        }));
    };

    const reinitialiser = () => {
        setEtape('depot'); setFichier(null); setDetection(null);
        setMappings({}); setResultValidationComplet(null); setResultImport(null);
        setErreur(''); setProgression(0);
    };

    // ── APERÇU DONNÉES (étape mapping) ───────────────────────────────────────
    // Affiche un tableau des 3 premières lignes pour les champs non-prix
    const AperçuDonnees = ({ lignes, mapping }) => {
        const champsMapped = Object.entries(mapping).filter(([cle, v]) =>
            cle !== 'prix' && v.colonneCSV
        );
        if (!champsMapped.length || !lignes.length) return null;
        return (
            <div style={{ overflowX: 'auto', marginTop: 12, borderRadius: 8, border: '1px solid #DDE9F0' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12 }}>
                    <thead>
                        <tr style={{ background: '#F0F8FC' }}>
                            {champsMapped.map(([champ]) => (
                                <th key={champ} style={{ padding: '8px 12px', textAlign: 'left',
                                    fontWeight: 600, color: '#023047', borderBottom: '1px solid #DDE9F0',
                                    whiteSpace: 'nowrap' }}>
                                    {CHAMPS_APP[champ]?.libelle}
                                </th>
                            ))}
                        </tr>
                    </thead>
                    <tbody>
                        {lignes.slice(0, 3).map((ligne, i) => (
                            <tr key={i} style={{ borderBottom: '1px solid #F4F8FB' }}>
                                {champsMapped.map(([champ, m]) => (
                                    <td key={champ} style={{ padding: '7px 12px', color: '#4A6274',
                                        maxWidth: 180, overflow: 'hidden', textOverflow: 'ellipsis',
                                        whiteSpace: 'nowrap' }}>
                                        {ligne[m.colonneCSV] || <span style={{ color: '#C8DDE8' }}>—</span>}
                                    </td>
                                ))}
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        );
    };

    // ─────────────────────────────────────────────────────────────────────────
    return (
        <div style={{ maxWidth: 820, margin: '0 auto', fontFamily: "'Outfit', sans-serif" }}>

            <IndicateurEtapes etapeCourante={etape} />

            {/* BANDEAU ERREUR */}
            {erreur && (
                <div style={{ background: '#FEE2E2', border: '1px solid #FCA5A5', borderRadius: 10,
                    padding: '12px 16px', marginBottom: 16, fontSize: 13, color: '#991B1B',
                    display: 'flex', alignItems: 'center', gap: 8 }}>
                    ⚠ {erreur}
                    <button onClick={() => setErreur('')} style={{ marginLeft: 'auto',
                        background: 'none', border: 'none', cursor: 'pointer', color: '#991B1B', fontSize: 16 }}>
                        ✕
                    </button>
                </div>
            )}

            {/* ══════════════════════════════════════════════════════════════════
                ÉTAPE 1 — DÉPÔT DU FICHIER
            ══════════════════════════════════════════════════════════════════ */}
            {etape === 'depot' && (
                <div className="sk-card">
                    <div className="sk-card-header">
                        <h3>📂 Sélectionner un fichier CSV</h3>
                    </div>
                    <div className="sk-card-body">
                        {/* Zone de dépôt */}
                        <div
                            onDragOver={e => { e.preventDefault(); setSurvoiDrop(true); }}
                            onDragLeave={() => setSurvoiDrop(false)}
                            onDrop={surDepot}
                            onClick={() => refInput.current?.click()}
                            style={{
                                border: `2px dashed ${survoiDrop ? '#219EBC' : '#C8DDE8'}`,
                                background: survoiDrop ? 'rgba(33,158,188,.04)' : '#F9FCFD',
                                borderRadius: 12, padding: '48px 24px',
                                textAlign: 'center', cursor: 'pointer', transition: 'all .2s',
                            }}
                        >
                            <div style={{ fontSize: 44, marginBottom: 12 }}>
                                {chargement ? '⏳' : '📋'}
                            </div>
                            {chargement ? (
                                <p style={{ color: '#219EBC', fontWeight: 600 }}>{messageChargement}</p>
                            ) : (
                                <>
                                    <p style={{ fontWeight: 600, color: '#023047', marginBottom: 6 }}>
                                        Glissez votre CSV ici ou cliquez pour sélectionner
                                    </p>
                                    <p style={{ fontSize: 12, color: '#8EAABB' }}>
                                        Séparateur , ou ; · UTF-8 · Colonnes avec n'importe quels noms
                                    </p>
                                </>
                            )}
                            <input ref={refInput} type="file" accept=".csv"
                                onChange={e => gererFichier(e.target.files[0])}
                                style={{ display: 'none' }} />
                        </div>

                        {/* Champs reconnus */}
                        <div style={{ marginTop: 16, background: '#EFF8FF',
                            border: '1px solid #BAE6FD', borderRadius: 8, padding: '12px 16px' }}>
                            <p style={{ fontSize: 12, fontWeight: 700, color: '#0369A1', marginBottom: 6 }}>
                                💡 Champs reconnus automatiquement
                            </p>
                            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                                {Object.values(CHAMPS_APP).map(c => (
                                    <span key={c.libelle} style={{ fontSize: 11, background: '#E0F2FE',
                                        color: '#0369A1', padding: '2px 8px', borderRadius: 99 }}>
                                        {c.libelle}{c.obligatoire ? ' *' : ''}
                                    </span>
                                ))}
                            </div>
                            <p style={{ fontSize: 11, color: '#4A6274', marginTop: 6 }}>* champs obligatoires</p>
                        </div>
                    </div>
                </div>
            )}

            {/* ══════════════════════════════════════════════════════════════════
                ÉTAPE 2 — MAPPING
            ══════════════════════════════════════════════════════════════════ */}
            {etape === 'mapping' && detection && (
                <div>
                    {/* Mapping sauvegardé trouvé */}
                    {detection.aMappingSauvegarde && (
                        <div style={{ background: '#F0FDF4', border: '1px solid #BBF7D0', borderRadius: 8,
                            padding: '10px 14px', marginBottom: 14, fontSize: 12, color: '#166534',
                            display: 'flex', gap: 8, alignItems: 'center' }}>
                            ✅ Mapping précédent retrouvé et appliqué automatiquement. Vérifiez et ajustez si nécessaire.
                        </div>
                    )}

                    {/* Analyse prix */}
                    {detection.analysePrix && (
                        <div style={{ background: '#FEFCE8', border: '1px solid #FEF08A', borderRadius: 8,
                            padding: '10px 14px', marginBottom: 14, fontSize: 12, color: '#713F12',
                            display: 'flex', gap: 20, flexWrap: 'wrap' }}>
                            <span>💰 <strong>Devise détectée :</strong> {detection.analysePrix.deviseDomin}</span>
                            {detection.analysePrix.typePrixDomin && (
                                <span>🏷 <strong>Type :</strong> {detection.analysePrix.typePrixDomin}</span>
                            )}
                            <span>📊 <strong>Taux de reconnaissance :</strong> {detection.analysePrix.tauxParsage}%</span>
                            {detection.analysePrix.echantillonsInvalides?.length > 0 && (
                                <span style={{ color: '#DC2626' }}>
                                    ⚠ {detection.analysePrix.echantillonsInvalides.length} valeur(s) non reconnue(s)
                                </span>
                            )}
                        </div>
                    )}

                    <div className="sk-card">
                        <div className="sk-card-header" style={{ justifyContent: 'space-between' }}>
                            <div>
                                <h3>🔗 Configuration du mapping</h3>
                                <p style={{ fontSize: 12, color: '#8EAABB', marginTop: 2 }}>
                                    {detection.analyse.totalLignesDonnees} lignes · {detection.analyse.entetes.length} colonnes CSV
                                </p>
                            </div>
                            <span style={{ fontSize: 11, color: '#4A6274' }}>
                                Fichier : <strong>{fichier.name}</strong>
                            </span>
                        </div>

                        <div className="sk-card-body">
                            {/* En-tête colonnes (pour les champs standards) */}
                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 24px 1.4fr 110px',
                                gap: 8, padding: '6px 0', borderBottom: '1px solid #DDE9F0',
                                fontSize: 11, fontWeight: 700, color: '#8EAABB', letterSpacing: '.06em' }}>
                                <span>CHAMP DE L'APPLICATION</span>
                                <span />
                                <span>COLONNE DU FICHIER CSV</span>
                                <span>CONFIANCE</span>
                            </div>

                            {/* LIGNES DE MAPPING */}
                            {Object.entries(CHAMPS_APP).map(([cle, champ]) => {
                                const mapping     = mappings[cle] || {};
                                const confiance   = mapping.confiance || 0;
                                const obligatoire = champ.obligatoire;

                                // ── CAS SPÉCIAL : PRIX EN MODE PRIORITÉ ──────
                                if (cle === 'prix' && champ.modePriorite) {
                                    return (
                                        <div key="prix" style={{ padding: '16px 0', borderBottom: '1px solid #F4F8FB' }}>
                                            <ConfigurationPrixPriorite
                                                entreesCSV={detection.analyse.entetes}
                                                colonnesPrioritaires={mappings.prix?.colonnesPrioritaires || [null, null, null, null]}
                                                onChange={(nouvesColonnes) => setMappings(prev => ({
                                                    ...prev,
                                                    prix: {
                                                        modePriorite:        true,
                                                        colonnesPrioritaires: nouvesColonnes,
                                                        colonneCSV:          null,
                                                        confiance:           nouvesColonnes.filter(Boolean).length * 25,
                                                    },
                                                }))}
                                                lignesEchantillon={detection.lignesEchantillon}
                                            />
                                        </div>
                                    );
                                }

                                // ── CAS STANDARD ─────────────────────────────
                                return (
                                    <div key={cle} style={{ display: 'grid',
                                        gridTemplateColumns: '1fr 24px 1.4fr 110px',
                                        gap: 8, alignItems: 'center',
                                        padding: '11px 0', borderBottom: '1px solid #F4F8FB' }}>

                                        {/* Libellé champ */}
                                        <div>
                                            <span style={{ fontSize: 13, fontWeight: 600, color: '#023047' }}>
                                                {champ.libelle}
                                            </span>
                                            {obligatoire && (
                                                <span style={{ color: '#DC2626', marginLeft: 4, fontSize: 12 }}>*</span>
                                            )}
                                            <div style={{ fontSize: 11, color: '#8EAABB', marginTop: 2 }}>
                                                {champ.type}
                                            </div>
                                        </div>

                                        {/* Flèche */}
                                        <span style={{ color: mapping.colonneCSV ? '#219EBC' : '#C8DDE8',
                                            fontSize: 14, textAlign: 'center' }}>→</span>

                                        {/* Sélecteur colonne CSV */}
                                        <select
                                            value={mapping.colonneCSV || ''}
                                            onChange={e => setMappings(prev => ({
                                                ...prev,
                                                [cle]: { ...prev[cle], colonneCSV: e.target.value || null, confiance: 100 },
                                            }))}
                                            style={{
                                                background: mapping.colonneCSV ? '#fff' : '#F9FCFD',
                                                border: `1.5px solid ${mapping.colonneCSV
                                                    ? (obligatoire ? '#219EBC' : '#DDE9F0')
                                                    : (obligatoire ? '#FCA5A5' : '#DDE9F0')}`,
                                                borderRadius: 8, padding: '8px 12px', fontSize: 13,
                                                color: mapping.colonneCSV ? '#023047' : '#8EAABB',
                                                width: '100%', outline: 'none', cursor: 'pointer',
                                                fontFamily: "'Outfit', sans-serif",
                                            }}
                                        >
                                            <option value="">— Non mappé —</option>
                                            {detection.analyse.entetes.map(e => (
                                                <option key={e} value={e}>{e}</option>
                                            ))}
                                        </select>

                                        {/* Badge confiance */}
                                        <div style={{ textAlign: 'right' }}>
                                            {mapping.colonneCSV
                                                ? <BadgeConfiance score={confiance} />
                                                : <span style={{ fontSize: 11,
                                                    color: obligatoire ? '#DC2626' : '#C8DDE8' }}>
                                                    {obligatoire ? '⚠ Requis' : 'Optionnel'}
                                                  </span>
                                            }
                                        </div>
                                    </div>
                                );
                            })}

                            {/* Aperçu 3 premières lignes (champs non-prix) */}
                            <div style={{ marginTop: 20 }}>
                                <p style={{ fontSize: 12, fontWeight: 700, color: '#4A6274', marginBottom: 6 }}>
                                    👁 Aperçu des données (3 premières lignes)
                                </p>
                                <AperçuDonnees lignes={detection.lignesEchantillon} mapping={mappings} />
                            </div>

                            {/* Colonnes non utilisées */}
                            {detection.colonnesNonMappees?.length > 0 && (
                                <div style={{ marginTop: 16, padding: '10px 14px', background: '#F9FCFD',
                                    borderRadius: 8, border: '1px solid #DDE9F0' }}>
                                    <p style={{ fontSize: 11, color: '#8EAABB', fontWeight: 600, marginBottom: 6 }}>
                                        Colonnes CSV non utilisées :
                                    </p>
                                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                                        {detection.colonnesNonMappees.map(c => (
                                            <span key={c} style={{ fontSize: 11, background: '#E5E7EB',
                                                color: '#6B7280', padding: '2px 8px', borderRadius: 99 }}>
                                                {c}
                                            </span>
                                        ))}
                                    </div>
                                </div>
                            )}

                            {/* Boutons */}
                            <div style={{ display: 'flex', gap: 10, marginTop: 24 }}>
                                <button onClick={reinitialiser} className="sk-btn sk-btn-outline" style={{ flex: 1 }}>
                                    ← Recommencer
                                </button>
                                <button onClick={confirmerMapping} className="sk-btn sk-btn-primary" style={{ flex: 2 }}>
                                    Valider le mapping →
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* ══════════════════════════════════════════════════════════════════
                ÉTAPE 3 — VALIDATION + ÉDITION INLINE
            ══════════════════════════════════════════════════════════════════ */}
            {etape === 'validation' && resultValidationComplet && (
                <div>
                    {/* 4 cartes de résumé */}
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 14, marginBottom: 20 }}>
                        {[
                            { libelle: 'Total',          valeur: detection.analyse.totalLignesDonnees,               couleur: 'blue'   },
                            { libelle: 'Valides',        valeur: resultValidationComplet.resume.nombreValides,        couleur: 'green'  },
                            { libelle: 'Erreurs',        valeur: resultValidationComplet.resume.nombreInvalides,      couleur: 'orange' },
                            { libelle: 'Avertissements', valeur: resultValidationComplet.resume.nombreAvertissements, couleur: 'yellow' },
                        ].map(s => (
                            <div key={s.libelle} className={`sk-stat ${s.couleur}`}>
                                <div className="sk-stat-value">{s.valeur}</div>
                                <div className="sk-stat-label">{s.libelle}</div>
                            </div>
                        ))}
                    </div>

                    {/* Doublons détectés */}
                    {resultValidationComplet.resume.avertissementsGlobaux?.length > 0 && (
                        <div style={{ background: '#FEFCE8', border: '1px solid #FEF08A',
                            borderRadius: 10, padding: '12px 16px', marginBottom: 14 }}>
                            <p style={{ fontSize: 12, fontWeight: 700, color: '#713F12', marginBottom: 6 }}>
                                ⚠ Doublons détectés ({resultValidationComplet.resume.avertissementsGlobaux.length})
                            </p>
                            {resultValidationComplet.resume.avertissementsGlobaux.slice(0, 5).map((a, i) => (
                                <p key={i} style={{ fontSize: 12, color: '#92400E', marginBottom: 2 }}>• {a}</p>
                            ))}
                        </div>
                    )}

                    {/* TABLEAU ÉDITABLE — cœur de l'étape */}
                    <div className="sk-card" style={{ marginBottom: 16 }}>
                        <div className="sk-card-header">
                            <h3>📋 Prévisualisation et correction des données</h3>
                            <span style={{ fontSize: 12, color: '#8EAABB' }}>
                                Aperçu sur {detection.lignesEchantillon.length} lignes · cliquer une cellule pour modifier
                            </span>
                        </div>
                        <div className="sk-card-body">
                            <TableauPreviewEditable
                                lignesInvalides={resultValidationComplet.invalides}
                                lignesValides={resultValidationComplet.valides}
                                lignesAvertissements={resultValidationComplet.avertissements}
                                boutiqueId={boutiqueId}
                                surRevalidation={surRevalidation}
                            />
                        </div>
                    </div>

                    {/* Avertissement de remplacement */}
                    <div className="sk-alert sk-alert-warning">
                        ⚠ <strong>Attention :</strong> Cette action remplacera tous les produits existants de votre boutique.
                    </div>

                    {/* Boutons */}
                    <div style={{ display: 'flex', gap: 10, marginTop: 16 }}>
                        <button onClick={() => setEtape('mapping')} className="sk-btn sk-btn-outline" style={{ flex: 1 }}>
                            ← Modifier le mapping
                        </button>
                        <button
                            onClick={executerImport}
                            disabled={chargement || resultValidationComplet.resume.nombreValides === 0}
                            className="sk-btn sk-btn-primary"
                            style={{ flex: 2, position: 'relative', overflow: 'hidden' }}
                        >
                            {chargement
                                ? <span>⏳ {messageChargement}</span>
                                : `✅ Importer ${detection.analyse.totalLignesDonnees} produits`
                            }
                            {chargement && (
                                <div style={{ position: 'absolute', bottom: 0, left: 0, height: 3,
                                    background: '#FFB703', width: `${progression}%`, transition: 'width .3s ease' }} />
                            )}
                        </button>
                    </div>
                </div>
            )}

            {/* ══════════════════════════════════════════════════════════════════
                ÉTAPE 4 — RÉSULTAT FINAL
            ══════════════════════════════════════════════════════════════════ */}
            {etape === 'resultat' && resultImport && (
                <div className="sk-card">
                    <div className="sk-card-body" style={{ textAlign: 'center', padding: '40px 24px' }}>
                        <div style={{ fontSize: 56, marginBottom: 16 }}>
                            {resultImport.succes ? '🎉' : '⚠'}
                        </div>
                        <h2 style={{ fontSize: 22, fontWeight: 800, color: '#023047', marginBottom: 8 }}>
                            {resultImport.succes ? 'Import réussi !' : 'Import partiel'}
                        </h2>

                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12,
                            maxWidth: 320, margin: '20px auto' }}>
                            <div style={{ background: '#D1FAE5', borderRadius: 10, padding: 14, textAlign: 'center' }}>
                                <div style={{ fontSize: 28, fontWeight: 800, color: '#059669' }}>
                                    {resultImport.nombreValides}
                                </div>
                                <div style={{ fontSize: 12, color: '#065F46', fontWeight: 600 }}>
                                    Produits importés
                                </div>
                            </div>
                            <div style={{
                                background: resultImport.nombreInvalides > 0 ? '#FEE2E2' : '#F0F8FC',
                                borderRadius: 10, padding: 14, textAlign: 'center' }}>
                                <div style={{ fontSize: 28, fontWeight: 800,
                                    color: resultImport.nombreInvalides > 0 ? '#DC2626' : '#8EAABB' }}>
                                    {resultImport.nombreInvalides}
                                </div>
                                <div style={{ fontSize: 12, fontWeight: 600,
                                    color: resultImport.nombreInvalides > 0 ? '#991B1B' : '#8EAABB' }}>
                                    Lignes ignorées
                                </div>
                            </div>
                        </div>

                        {resultImport.erreurInsertion && (
                            <div className="sk-alert sk-alert-error" style={{ maxWidth: 480, margin: '12px auto' }}>
                                Erreur base de données : {resultImport.erreurInsertion}
                            </div>
                        )}

                        {resultImport.nombreInvalides > 0 && (
                            <p style={{ fontSize: 13, color: '#4A6274', marginBottom: 16 }}>
                                Corrigez les lignes ignorées dans votre fichier et relancez l'import.
                            </p>
                        )}

                        <p style={{ fontSize: 12, color: '#8EAABB', marginBottom: 24 }}>
                            ✓ Mapping sauvegardé — réappliqué automatiquement au prochain import
                        </p>

                        <button onClick={reinitialiser} className="sk-btn sk-btn-outline">
                            📂 Nouvel import
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
}
