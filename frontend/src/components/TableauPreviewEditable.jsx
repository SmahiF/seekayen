// src/components/TableauPreviewEditable.jsx
// ─────────────────────────────────────────────────────────────────────────────
//  TABLEAU DE PRÉVISUALISATION ÉDITABLE
//
//  Affiche les lignes mappées avec :
//  • Cellules éditables au clic
//  • Mise en évidence erreurs (rouge) et avertissements (orange)
//  • Badge source du prix (_source_prix)
//  • Bouton "Revalider" après corrections
//  • Filtres : Tout / Erreurs seulement / Avertissements
// ─────────────────────────────────────────────────────────────────────────────

import { useState, useCallback } from 'react';
import { CHAMPS_APP }            from '../lib/csv/moteurMapping';
import { SEVERITE, revaliderLignes, apercuLigne } from '../lib/csv/validateur';

// ── COULEURS SELON SÉVÉRITÉ ───────────────────────────────────────────────────
const COULEURS = {
  erreur:        { fond: '#FEF2F2', bordure: '#FCA5A5', texte: '#991B1B', badge: '#DC2626' },
  avertissement: { fond: '#FFFBEB', bordure: '#FDE68A', texte: '#92400E', badge: '#D97706' },
  ok:            { fond: 'transparent', bordure: 'transparent', texte: '#023047', badge: null },
};

// ── BADGE SOURCE PRIX ─────────────────────────────────────────────────────────
function BadgeSourcePrix({ source }) {
  if (!source) return <span style={{ fontSize: 10, color: '#C8DDE8' }}>—</span>;
  return (
    <span style={{
      fontSize: 10, fontWeight: 700, padding: '2px 6px', borderRadius: 99,
      background: '#E0F2FE', color: '#0369A1', whiteSpace: 'nowrap',
    }}>
      {source}
    </span>
  );
}

// ── CELLULE ÉDITABLE ──────────────────────────────────────────────────────────
function CelluleEditable({ valeur, statut, onModification, champ }) {
  const [enEdition, setEnEdition] = useState(false);
  const [valeurLocale, setValeurLocale] = useState(String(valeur ?? ''));

  const couleur = statut.bloquant
    ? COULEURS.erreur
    : statut.severite === SEVERITE.AVERTISSEMENT
    ? COULEURS.avertissement
    : COULEURS.ok;

  const validerEdition = () => {
    setEnEdition(false);
    if (valeurLocale !== String(valeur ?? '')) {
      onModification(champ, valeurLocale);
    }
  };

  if (enEdition) {
    return (
      <td style={{ padding: 0, background: '#F0F8FF', minWidth: 120 }}>
        <input
          autoFocus
          value={valeurLocale}
          onChange={e => setValeurLocale(e.target.value)}
          onBlur={validerEdition}
          onKeyDown={e => {
            if (e.key === 'Enter') validerEdition();
            if (e.key === 'Escape') { setValeurLocale(String(valeur ?? '')); setEnEdition(false); }
          }}
          style={{
            width: '100%', border: '2px solid #219EBC',
            padding: '6px 8px', fontSize: 12, outline: 'none',
            fontFamily: "'Outfit', sans-serif", background: 'transparent',
          }}
        />
      </td>
    );
  }

  return (
    <td
      title={statut.message || 'Cliquer pour modifier'}
      onClick={() => setEnEdition(true)}
      style={{
        padding: '6px 10px',
        background: couleur.fond,
        border: `1px solid ${couleur.bordure}`,
        color: couleur.texte,
        fontSize: 12,
        cursor: 'text',
        minWidth: 100,
        maxWidth: 200,
        overflow: 'hidden',
        textOverflow: 'ellipsis',
        whiteSpace: 'nowrap',
        position: 'relative',
        transition: 'background .15s',
      }}
    >
      {valeur !== null && valeur !== undefined && valeur !== ''
        ? String(valeur)
        : <span style={{ color: '#C8DDE8', fontStyle: 'italic' }}>vide</span>
      }
      {statut.bloquant && (
        <span style={{ marginLeft: 4, fontSize: 10 }} title={statut.message}>🔴</span>
      )}
      {statut.severite === SEVERITE.AVERTISSEMENT && !statut.bloquant && (
        <span style={{ marginLeft: 4, fontSize: 10 }} title={statut.message}>🟡</span>
      )}
    </td>
  );
}

// ── COMPOSANT PRINCIPAL ───────────────────────────────────────────────────────
export default function TableauPreviewEditable({
  lignesInvalides,      // LigneInvalide[] depuis validerLignes()
  lignesValides,        // LigneNettoyee[] pour affichage global
  lignesAvertissements, // LigneAvertissement[]
  boutiqueId,
  surRevalidation,      // (nouvesLignesValides, nouvesInvalides) => void
}) {
  // Copie locale éditable des lignes invalides
  const [lignesEditables, setLignesEditables] = useState(
    () => lignesInvalides.map(l => ({ ...l }))
  );
  const [filtre, setFiltre]           = useState('erreurs'); // 'tout' | 'erreurs' | 'avertissements'
  const [revalidation, setRevalidation] = useState(false);
  const [messageRevalidation, setMessageRevalidation] = useState('');

  // Champs affichés dans le tableau (sauf champs internes)
  const CHAMPS_AFFICHES = ['nom', 'prix', 'quantite', 'categorie', 'marque', 'image_url'];

  // ── Modifier une cellule ────────────────────────────────────────────────
  const modifierCellule = useCallback((numeroLigne, champ, nouvelleValeur) => {
    setLignesEditables(prev =>
      prev.map(l =>
        l._numeroLigne === numeroLigne
          ? { ...l, [champ]: nouvelleValeur }
          : l
      )
    );
  }, []);

  // ── Revalider après corrections ─────────────────────────────────────────
  const lancerRevalidation = async () => {
    setRevalidation(true);
    setMessageRevalidation('Revalidation en cours…');
    try {
      const resultat = revaliderLignes(lignesEditables, boutiqueId);
      const message = resultat.resume.nombreValides === lignesEditables.length
        ? `✅ Toutes les erreurs corrigées ! ${resultat.resume.nombreValides} ligne(s) prête(s).`
        : `${resultat.resume.nombreValides} ligne(s) corrigée(s), ${resultat.resume.nombreInvalides} encore en erreur.`;
      setMessageRevalidation(message);
      setLignesEditables(resultat.invalides.map(l => ({ ...l })));
      if (surRevalidation) surRevalidation(resultat);
    } finally {
      setRevalidation(false);
    }
  };

  // ── Lignes à afficher selon le filtre ──────────────────────────────────
  const totalErreurs        = lignesEditables.length;
  const totalAvertissements = lignesAvertissements?.length || 0;
  const totalTout           = (lignesValides?.length || 0) + totalErreurs + totalAvertissements;

  const lignesAffichees =
    filtre === 'erreurs'        ? lignesEditables :
    filtre === 'avertissements' ? (lignesAvertissements || []) :
    [...(lignesEditables), ...(lignesAvertissements || [])];

  return (
    <div style={{ fontFamily: "'Outfit', sans-serif" }}>

      {/* ── EN-TÊTE : STATS + FILTRES ─────────────────────────────────── */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 12,
        flexWrap: 'wrap', marginBottom: 14 }}>

        {/* Stats rapides */}
        <div style={{ display: 'flex', gap: 8 }}>
          {[
            { label: 'Erreurs',         valeur: totalErreurs,        couleur: '#DC2626', fond: '#FEE2E2', id: 'erreurs' },
            { label: 'Avertissements',  valeur: totalAvertissements, couleur: '#D97706', fond: '#FEF3C7', id: 'avertissements' },
          ].map(s => (
            <button
              key={s.id}
              onClick={() => setFiltre(s.id)}
              style={{
                background: filtre === s.id ? s.fond : '#F9FCFD',
                border: `1.5px solid ${filtre === s.id ? s.couleur : '#DDE9F0'}`,
                borderRadius: 8, padding: '5px 12px', cursor: 'pointer',
                fontSize: 12, fontWeight: 600, color: s.couleur,
                fontFamily: "'Outfit', sans-serif",
              }}
            >
              {s.valeur} {s.label}
            </button>
          ))}
          <button
            onClick={() => setFiltre('tout')}
            style={{
              background: filtre === 'tout' ? '#E0EDF3' : '#F9FCFD',
              border: `1.5px solid ${filtre === 'tout' ? '#219EBC' : '#DDE9F0'}`,
              borderRadius: 8, padding: '5px 12px', cursor: 'pointer',
              fontSize: 12, fontWeight: 600, color: '#023047',
              fontFamily: "'Outfit', sans-serif",
            }}
          >
            {totalTout} Total
          </button>
        </div>

        {/* Légende */}
        <div style={{ display: 'flex', gap: 12, marginLeft: 'auto', fontSize: 11, color: '#8EAABB' }}>
          <span>🔴 Erreur bloquante</span>
          <span>🟡 Avertissement</span>
          <span style={{ fontStyle: 'italic' }}>Clic sur une cellule pour modifier</span>
        </div>
      </div>

      {/* ── MESSAGE DE REVALIDATION ──────────────────────────────────── */}
      {messageRevalidation && (
        <div style={{
          background: messageRevalidation.startsWith('✅') ? '#F0FDF4' : '#FEFCE8',
          border: `1px solid ${messageRevalidation.startsWith('✅') ? '#BBF7D0' : '#FDE68A'}`,
          borderRadius: 8, padding: '10px 14px', marginBottom: 12,
          fontSize: 13, fontWeight: 600,
          color: messageRevalidation.startsWith('✅') ? '#166534' : '#713F12',
        }}>
          {messageRevalidation}
        </div>
      )}

      {/* ── TABLEAU ──────────────────────────────────────────────────── */}
      {lignesAffichees.length === 0 ? (
        <div style={{ textAlign: 'center', padding: '32px', color: '#8EAABB', fontSize: 14 }}>
          ✅ Aucune ligne à afficher pour ce filtre
        </div>
      ) : (
        <div style={{ overflowX: 'auto', borderRadius: 10,
          border: '1px solid #DDE9F0', maxHeight: 460, overflowY: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12 }}>
            <thead style={{ position: 'sticky', top: 0, zIndex: 10 }}>
              <tr style={{ background: '#023047' }}>
                <th style={{ ...styleEntete, width: 50 }}>#</th>
                {CHAMPS_AFFICHES.map(champ => (
                  <th key={champ} style={styleEntete}>
                    {CHAMPS_APP[champ]?.libelle || champ}
                    {CHAMPS_APP[champ]?.obligatoire && <span style={{ color: '#FFB703', marginLeft: 3 }}>*</span>}
                  </th>
                ))}
                <th style={{ ...styleEntete, width: 110 }}>Source prix</th>
                <th style={{ ...styleEntete, width: 80 }}>Statut</th>
              </tr>
            </thead>
            <tbody>
              {lignesAffichees.map((ligne, idx) => {
                const apercu    = apercuLigne(ligne);
                const aErreur   = ligne._erreurs?.some(e => e.severite === SEVERITE.ERREUR);
                const aWarning  = (ligne._erreurs?.some(e => e.severite === SEVERITE.AVERTISSEMENT)) ||
                                  (ligne._warnings?.length > 0);

                return (
                  <tr key={ligne._numeroLigne || idx}
                    style={{ background: aErreur ? '#FFF8F8' : aWarning ? '#FFFDF0' : '#fff' }}>

                    {/* Numéro de ligne */}
                    <td style={{ padding: '6px 8px', textAlign: 'center',
                      fontSize: 11, color: '#8EAABB', borderBottom: '1px solid #F4F8FB',
                      fontWeight: 600 }}>
                      {ligne._numeroLigne}
                    </td>

                    {/* Cellules éditables */}
                    {CHAMPS_AFFICHES.map(champ => (
                      <CelluleEditable
                        key={champ}
                        champ={champ}
                        valeur={ligne[champ]}
                        statut={apercu[champ] || { ok: true, bloquant: false }}
                        onModification={(c, v) => modifierCellule(ligne._numeroLigne, c, v)}
                      />
                    ))}

                    {/* Source du prix */}
                    <td style={{ padding: '6px 10px', borderBottom: '1px solid #F4F8FB',
                      textAlign: 'center' }}>
                      <BadgeSourcePrix source={ligne._source_prix} />
                    </td>

                    {/* Statut de la ligne */}
                    <td style={{ padding: '6px 8px', textAlign: 'center',
                      borderBottom: '1px solid #F4F8FB' }}>
                      {aErreur ? (
                        <span style={{ fontSize: 10, fontWeight: 700, color: '#DC2626',
                          background: '#FEE2E2', padding: '2px 6px', borderRadius: 99 }}>
                          Erreur
                        </span>
                      ) : aWarning ? (
                        <span style={{ fontSize: 10, fontWeight: 700, color: '#D97706',
                          background: '#FEF3C7', padding: '2px 6px', borderRadius: 99 }}>
                          Attention
                        </span>
                      ) : (
                        <span style={{ fontSize: 10, fontWeight: 700, color: '#059669',
                          background: '#D1FAE5', padding: '2px 6px', borderRadius: 99 }}>
                          OK
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* ── BOUTON REVALIDER ──────────────────────────────────────────── */}
      {totalErreurs > 0 && (
        <div style={{ marginTop: 16, display: 'flex', gap: 10, alignItems: 'center' }}>
          <p style={{ fontSize: 12, color: '#4A6274', flex: 1 }}>
            Modifiez les cellules en rouge, puis cliquez sur <strong>Revalider</strong>.
          </p>
          <button
            onClick={lancerRevalidation}
            disabled={revalidation}
            style={{
              background: '#023047', color: '#FFB703', border: 'none',
              borderRadius: 10, padding: '10px 22px', fontSize: 13, fontWeight: 700,
              cursor: revalidation ? 'not-allowed' : 'pointer', opacity: revalidation ? .6 : 1,
              fontFamily: "'Outfit', sans-serif",
              display: 'flex', alignItems: 'center', gap: 8,
            }}
          >
            {revalidation ? '⏳ Revalidation…' : '🔄 Revalider les corrections'}
          </button>
        </div>
      )}
    </div>
  );
}

// ── Styles réutilisables ──────────────────────────────────────────────────────
const styleEntete = {
  padding: '10px 10px',
  textAlign: 'left',
  fontSize: 11,
  fontWeight: 600,
  color: '#8ECAE6',
  letterSpacing: '.05em',
  textTransform: 'uppercase',
  whiteSpace: 'nowrap',
  borderRight: '1px solid rgba(142,202,230,.1)',
};
