// src/components/ConfigurationPrixPriorite.jsx
// ─────────────────────────────────────────────────────────────────────────────
//  CONFIGURATION DU PRIX EN MODE PRIORITÉ
//
//  Affiche 4 slots drag-and-drop (simulés avec des selects ordonnés).
//  L'utilisateur définit quelle colonne CSV correspond à :
//    Priorité 1 → Prix promo (le plus bas / le plus avantageux)
//    Priorité 2 → Prix remise
//    Priorité 3 → Prix normal
//    Priorité 4 → Prix de référence
//
//  Props :
//    entreesCSV            {string[]}  toutes les colonnes du fichier CSV
//    colonnesPrioritaires  {(string|null)[]}  état actuel [p1, p2, p3, p4]
//    onChange              {Function}  (nouvesColonnes: (string|null)[]) => void
//    lignesEchantillon     {object[]}  pour l'aperçu des valeurs
// ─────────────────────────────────────────────────────────────────────────────

import { useState } from 'react';
import { obtenirPrixAvecPriorite } from '../lib/csv/analyseurPrix';

const LABELS_PRIORITE = [
  { label: 'Priorité 1',  description: 'Prix promotionnel / solde',  couleur: '#059669', fond: '#D1FAE5', icone: '🏷' },
  { label: 'Priorité 2',  description: 'Prix remisé / négocié',      couleur: '#2563EB', fond: '#DBEAFE', icone: '💸' },
  { label: 'Priorité 3',  description: 'Prix normal / catalogue',    couleur: '#D97706', fond: '#FEF3C7', icone: '📋' },
  { label: 'Priorité 4',  description: 'Prix de référence (défaut)', couleur: '#6B7280', fond: '#F3F4F6', icone: '💰' },
];

export default function ConfigurationPrixPriorite({
  entreesCSV,
  colonnesPrioritaires,
  onChange,
  lignesEchantillon = [],
}) {
  const [afficherApercu, setAfficherApercu] = useState(false);

  // S'assurer d'avoir toujours 4 slots
  const slots = Array.from({ length: 4 }, (_, i) => colonnesPrioritaires?.[i] || null);

  const mettreAJourSlot = (index, nouvelleColonne) => {
    const nouvSlots = [...slots];
    // Si la colonne est déjà utilisée dans un autre slot → l'effacer là-bas
    const autreIndex = nouvSlots.findIndex((c, i) => i !== index && c === nouvelleColonne);
    if (autreIndex !== -1) nouvSlots[autreIndex] = null;
    nouvSlots[index] = nouvelleColonne || null;
    onChange(nouvSlots);
  };

  // Colonnes déjà sélectionnées (pour griser dans les autres menus)
  const colonnesUtilisees = new Set(slots.filter(Boolean));

  // Aperçu : résolution du prix sur les 5 premières lignes
  const lignesApercu = lignesEchantillon.slice(0, 5);
  const colonnesActives = slots.filter(Boolean);

  return (
    <div style={{ fontFamily: "'Outfit', sans-serif" }}>

      {/* ── EN-TÊTE ──────────────────────────────────────────────────── */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        marginBottom: 14 }}>
        <div>
          <p style={{ fontSize: 13, fontWeight: 700, color: '#023047' }}>
            🏷 Logique de priorité pour le prix
          </p>
          <p style={{ fontSize: 11, color: '#8EAABB', marginTop: 2 }}>
            La Priorité 1 est testée en premier. Si vide ou nulle → Priorité 2, etc.
          </p>
        </div>
        <button
          onClick={() => setAfficherApercu(p => !p)}
          style={{ background: 'none', border: '1.5px solid #DDE9F0',
            borderRadius: 8, padding: '5px 12px', cursor: 'pointer',
            fontSize: 12, color: '#219EBC', fontWeight: 600,
            fontFamily: "'Outfit', sans-serif" }}
        >
          {afficherApercu ? '👁 Masquer aperçu' : '👁 Voir aperçu'}
        </button>
      </div>

      {/* ── SCHÉMA LOGIQUE ───────────────────────────────────────────── */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 4,
        marginBottom: 16, flexWrap: 'wrap' }}>
        {slots.map((colonne, i) => (
          <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
            <span style={{
              background: colonne ? LABELS_PRIORITE[i].fond : '#F3F4F6',
              color: colonne ? LABELS_PRIORITE[i].couleur : '#9CA3AF',
              fontSize: 11, fontWeight: 700, padding: '3px 8px', borderRadius: 99,
              border: `1px solid ${colonne ? LABELS_PRIORITE[i].couleur + '40' : '#E5E7EB'}`,
            }}>
              {colonne || `P${i + 1} : vide`}
            </span>
            {i < 3 && (
              <span style={{ color: '#C8DDE8', fontSize: 14, fontWeight: 700 }}>→</span>
            )}
          </div>
        ))}
      </div>

      {/* ── SLOTS DE CONFIGURATION ───────────────────────────────────── */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        {LABELS_PRIORITE.map((meta, index) => {
          const colonneSelectionnee = slots[index];
          return (
            <div key={index} style={{
              display: 'grid', gridTemplateColumns: '28px 1fr 1.6fr',
              gap: 12, alignItems: 'center',
              padding: '10px 14px',
              background: colonneSelectionnee ? meta.fond + '80' : '#F9FCFD',
              border: `1.5px solid ${colonneSelectionnee ? meta.couleur + '40' : '#DDE9F0'}`,
              borderRadius: 10, transition: 'all .2s',
            }}>
              {/* Icône + numéro */}
              <div style={{ textAlign: 'center' }}>
                <div style={{
                  width: 24, height: 24, borderRadius: '50%',
                  background: colonneSelectionnee ? meta.couleur : '#DDE9F0',
                  color: colonneSelectionnee ? '#fff' : '#8EAABB',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  fontSize: 11, fontWeight: 700,
                }}>
                  {index + 1}
                </div>
              </div>

              {/* Libellé */}
              <div>
                <p style={{ fontSize: 12, fontWeight: 700, color: '#023047', marginBottom: 1 }}>
                  {meta.icone} {meta.label}
                </p>
                <p style={{ fontSize: 11, color: '#8EAABB' }}>{meta.description}</p>
              </div>

              {/* Sélecteur de colonne CSV */}
              <select
                value={colonneSelectionnee || ''}
                onChange={e => mettreAJourSlot(index, e.target.value)}
                style={{
                  background: '#fff',
                  border: `1.5px solid ${colonneSelectionnee ? meta.couleur + '80' : '#DDE9F0'}`,
                  borderRadius: 8, padding: '8px 12px', fontSize: 13,
                  color: colonneSelectionnee ? '#023047' : '#8EAABB',
                  outline: 'none', cursor: 'pointer',
                  fontFamily: "'Outfit', sans-serif",
                }}
              >
                <option value="">— Non utilisé —</option>
                {entreesCSV.map(entete => (
                  <option
                    key={entete}
                    value={entete}
                    disabled={colonnesUtilisees.has(entete) && entete !== colonneSelectionnee}
                    style={{
                      color: colonnesUtilisees.has(entete) && entete !== colonneSelectionnee
                        ? '#C8DDE8' : '#023047',
                    }}
                  >
                    {entete}
                    {colonnesUtilisees.has(entete) && entete !== colonneSelectionnee ? ' (déjà utilisé)' : ''}
                  </option>
                ))}
              </select>
            </div>
          );
        })}
      </div>

      {/* ── APERÇU DE RÉSOLUTION ─────────────────────────────────────── */}
      {afficherApercu && colonnesActives.length > 0 && lignesApercu.length > 0 && (
        <div style={{ marginTop: 16, borderRadius: 10, border: '1px solid #DDE9F0',
          overflow: 'hidden' }}>
          <div style={{ background: '#F0F8FC', padding: '8px 14px',
            fontSize: 11, fontWeight: 700, color: '#4A6274',
            letterSpacing: '.06em', textTransform: 'uppercase' }}>
            Aperçu de résolution (5 premières lignes)
          </div>
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12 }}>
              <thead>
                <tr style={{ background: '#F9FCFD', borderBottom: '1px solid #DDE9F0' }}>
                  {colonnesActives.map(c => (
                    <th key={c} style={{ padding: '8px 12px', textAlign: 'left',
                      fontWeight: 600, color: '#4A6274', whiteSpace: 'nowrap' }}>
                      {c}
                    </th>
                  ))}
                  <th style={{ padding: '8px 12px', textAlign: 'left',
                    fontWeight: 700, color: '#023047', whiteSpace: 'nowrap',
                    background: '#EBF5FB', borderLeft: '2px solid #219EBC' }}>
                    ✅ Prix retenu
                  </th>
                  <th style={{ padding: '8px 12px', textAlign: 'left',
                    fontWeight: 600, color: '#219EBC', whiteSpace: 'nowrap',
                    background: '#EBF5FB' }}>
                    Source
                  </th>
                </tr>
              </thead>
              <tbody>
                {lignesApercu.map((ligne, i) => {
                  const resultat = obtenirPrixAvecPriorite(ligne, colonnesActives);
                  return (
                    <tr key={i} style={{ borderBottom: '1px solid #F4F8FB' }}>
                      {colonnesActives.map(c => (
                        <td key={c} style={{ padding: '7px 12px', color: '#4A6274' }}>
                          {ligne[c] || <span style={{ color: '#C8DDE8' }}>—</span>}
                        </td>
                      ))}
                      <td style={{ padding: '7px 12px', fontWeight: 700,
                        color: resultat.valide ? '#059669' : '#DC2626',
                        background: '#EBF5FB', borderLeft: '2px solid #219EBC' }}>
                        {resultat.valide
                          ? `${resultat.valeur?.toLocaleString('fr-DZ')} DA`
                          : <span style={{ fontSize: 11 }}>❌ {resultat.erreur}</span>
                        }
                      </td>
                      <td style={{ padding: '7px 12px', background: '#EBF5FB' }}>
                        {resultat.sourceColonne
                          ? <span style={{ fontSize: 10, fontWeight: 700,
                              background: '#E0F2FE', color: '#0369A1',
                              padding: '2px 6px', borderRadius: 99 }}>
                              {resultat.sourceColonne}
                            </span>
                          : <span style={{ color: '#C8DDE8', fontSize: 11 }}>aucune</span>
                        }
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {colonnesActives.length === 0 && (
        <div style={{ marginTop: 12, padding: '10px 14px', background: '#FEF2F2',
          border: '1px solid #FCA5A5', borderRadius: 8,
          fontSize: 12, color: '#991B1B' }}>
          ⚠ Aucune colonne de prix configurée. Le champ prix est obligatoire.
        </div>
      )}
    </div>
  );
}
