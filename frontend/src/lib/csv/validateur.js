// src/lib/csv/validateur.js
// ─────────────────────────────────────────────────────────────────────────────
//  VALIDATEUR DE LIGNES — VERSION AVANCÉE
//
//  Différencie deux niveaux de problèmes :
//    • ERREUR BLOQUANTE → ligne exclue de l'import (nom manquant, prix absent)
//    • AVERTISSEMENT    → ligne importée mais signalée (prix suspect, image invalide)
//
//  L'utilisateur peut corriger les lignes en erreur depuis l'interface,
//  puis relancer la validation via revaliderLignes().
// ─────────────────────────────────────────────────────────────────────────────

import { analyserPrix } from './analyseurPrix';

// ── NIVEAU DE SÉVÉRITÉ ────────────────────────────────────────────────────────
export const SEVERITE = {
    ERREUR: 'erreur',        // bloquant : ligne non importée
    AVERTISSEMENT: 'avertissement', // non bloquant : ligne importée avec signalement
};

// ── RÈGLES PAR CHAMP ──────────────────────────────────────────────────────────
//  Chaque règle retourne : null (OK) | { severite, message }
// ─────────────────────────────────────────────────────────────────────────────
const REGLES = {

    nom(valeur) {
        if (!valeur || String(valeur).trim() === '')
            return { severite: SEVERITE.ERREUR, message: 'Le nom du produit est obligatoire' };
        if (String(valeur).trim().length < 2)
            return { severite: SEVERITE.ERREUR, message: 'Le nom doit contenir au moins 2 caractères' };
        if (String(valeur).trim().length > 300)
            return { severite: SEVERITE.AVERTISSEMENT, message: 'Le nom dépasse 300 caractères (sera tronqué)' };
        return null;
    },

    prix(valeur) {
        // Valeur complètement absente → erreur bloquante
        if (valeur === null || valeur === undefined || String(valeur).trim() === '')
            return { severite: SEVERITE.ERREUR, message: 'Le prix est obligatoire' };

        const analyse = analyserPrix(valeur);
        if (!analyse.valide)
            return { severite: SEVERITE.ERREUR, message: analyse.erreur || 'Prix invalide' };

        // Prix présent mais nul → avertissement
        if (analyse.valeur === 0)
            return { severite: SEVERITE.AVERTISSEMENT, message: 'Prix à zéro — vérifiez la valeur' };

        // Prix anormalement bas (< 1 DA) → avertissement
        if (analyse.valeur < 1)
            return { severite: SEVERITE.AVERTISSEMENT, message: `Prix très bas : ${analyse.valeur} DA` };

        return null;
    },

    quantite(valeur) {
        if (valeur === null || valeur === undefined || String(valeur).trim() === '')
            return null; // optionnel, sera mis à 0

        const n = parseInt(String(valeur).trim(), 10);
        if (isNaN(n))
            return { severite: SEVERITE.AVERTISSEMENT, message: `Quantité non entière : "${valeur}" → sera mise à 0` };
        if (n < 0)
            return { severite: SEVERITE.ERREUR, message: `Quantité négative : ${n}` };
        if (n > 999999)
            return { severite: SEVERITE.AVERTISSEMENT, message: `Quantité très élevée : ${n}` };
        return null;
    },

    image_url(valeur) {
        if (!valeur || String(valeur).trim() === '') return null; // optionnel
        try {
            const url = new URL(String(valeur).trim());
            if (!['http:', 'https:'].includes(url.protocol))
                return { severite: SEVERITE.AVERTISSEMENT, message: `Protocole URL non supporté : "${url.protocol}"` };
        } catch {
            return { severite: SEVERITE.AVERTISSEMENT, message: `URL d'image invalide — sera ignorée` };
        }
        return null;
    },

    categorie: () => null,
    marque: () => null,
    en_stock: () => null,
};

// ── NETTOYEURS PAR CHAMP ──────────────────────────────────────────────────────
const NETTOYEURS = {
    nom(v) { return String(v).trim().replace(/\s+/g, ' ').slice(0, 300); },
    prix(v) { const a = analyserPrix(v); return a.valide ? a.valeur : null; },
    quantite(v) { if (!v && v !== 0) return 0; const n = parseInt(v, 10); return isNaN(n) ? 0 : Math.max(0, n); },
    categorie(v) { return v ? String(v).trim() || null : null; },
    marque(v) { return v ? String(v).trim() || null : null; },
    image_url(v) { if (!v) return null; const s = String(v).trim(); return /^https?:\/\//i.test(s) ? s : null; },
    en_stock(v) {
        if (v === true || v === 1) return true;
        if (v === false || v === 0) return false;
        const s = String(v ?? '').trim().toLowerCase();
        if (/^(true|1|oui|yes|dispo|disponible|actif)$/i.test(s)) return true;
        if (/^(false|0|non|no|rupture|indisponible|inactif)$/i.test(s)) return false;
        return null;
    },
};

// ── FONCTION PRINCIPALE : validerLignes ───────────────────────────────────────
/**
 * Valide et nettoie un tableau de lignes mappées.
 *
 * @param {object[]} lignesMappees  - résultat de appliquerMapping()
 * @param {string}   boutiqueId
 * @returns {ResultatValidation}
 *
 * ResultatValidation = {
 *   valides:     LigneNettoyee[],          ← prêtes pour Supabase
 *   invalides:   LigneInvalide[],          ← ont au moins 1 erreur bloquante
 *   avertissements: LigneAvertissement[], ← valides mais avec des warnings
 *   resume: {
 *     total, nombreValides, nombreInvalides, nombreAvertissements,
 *     avertissementsGlobaux: string[]      ← doublons de noms, etc.
 *   }
 * }
 */
export function validerLignes(lignesMappees, boutiqueId) {
    const valides = [];
    const invalides = [];
    const avertissements = [];
    const avertissementsGlobaux = [];
    const nomsVus = new Map();

    for (const ligne of lignesMappees) {
        const numeroLigne = ligne._numeroLigne;
        const erreursLigne = [];  // bloquantes
        const warningsLigne = [];  // non bloquantes
        const nettoye = {
            boutique_id: boutiqueId,
            _source_prix: ligne._source_prix || null, // traçabilité prix priorité
        };

        // ── Valider et nettoyer chaque champ ──────────────────────────────────
        for (const champ of Object.keys(REGLES)) {
            const valeurBrute = ligne[champ];
            const probleme = REGLES[champ](valeurBrute);

            if (!probleme) {
                // Pas de problème → nettoyer
                nettoye[champ] = NETTOYEURS[champ] ? NETTOYEURS[champ](valeurBrute) : valeurBrute;
            } else if (probleme.severite === SEVERITE.ERREUR) {
                // Erreur bloquante
                erreursLigne.push({ champ, severite: SEVERITE.ERREUR, message: probleme.message, valeurBrute });
                nettoye[champ] = null;
            } else {
                // Avertissement : on nettoie quand même (best-effort)
                warningsLigne.push({ champ, severite: SEVERITE.AVERTISSEMENT, message: probleme.message, valeurBrute });
                nettoye[champ] = NETTOYEURS[champ] ? NETTOYEURS[champ](valeurBrute) : valeurBrute;
            }
        }

        // ── Déduire en_stock depuis quantite ──────────────────────────────────
        if (nettoye.en_stock === null || nettoye.en_stock === undefined) {
            nettoye.en_stock = (nettoye.quantite ?? 0) > 0;
        }

        // ── Détection de doublons de noms ─────────────────────────────────────
        if (nettoye.nom) {
            const nomNorm = nettoye.nom.toLowerCase();
            if (nomsVus.has(nomNorm)) {
                avertissementsGlobaux.push(
                    `Doublon : "${nettoye.nom}" aux lignes ${nomsVus.get(nomNorm)} et ${numeroLigne}`
                );
            } else {
                nomsVus.set(nomNorm, numeroLigne);
            }
        }

        // ── Classer la ligne ──────────────────────────────────────────────────
        if (erreursLigne.length > 0) {
            // Ligne invalide : conserver les valeurs brutes pour édition utilisateur
            invalides.push({
                _numeroLigne: numeroLigne,
                _erreurs: erreursLigne,
                _warnings: warningsLigne,
                _source_prix: ligne._source_prix || null,
                // Champs bruts (éditables dans l'interface)
                ...Object.fromEntries(Object.keys(REGLES).map(c => [c, ligne[c] ?? ''])),
            });
        } else {
            valides.push(nettoye);
            if (warningsLigne.length > 0) {
                avertissements.push({
                    _numeroLigne: numeroLigne,
                    _warnings: warningsLigne,
                    _source_prix: nettoye._source_prix,
                });
            }
        }
    }

    return {
        valides,
        invalides,
        avertissements,
        resume: {
            total: lignesMappees.length,
            nombreValides: valides.length,
            nombreInvalides: invalides.length,
            nombreAvertissements: avertissements.length,
            avertissementsGlobaux,
        },
    };
}

// ── REVALIDATION APRÈS CORRECTIONS ────────────────────────────────────────────
/**
 * Revalide uniquement les lignes invalides après corrections utilisateur.
 * À appeler quand l'utilisateur clique sur "Revalider".
 *
 * @param {object[]} lignesCorrigees  - les LigneInvalide modifiées par l'utilisateur
 * @param {string}   boutiqueId
 * @returns {ResultatValidation}  - résultat sur les lignes corrigées uniquement
 */
export function revaliderLignes(lignesCorrigees, boutiqueId) {
    // Transformer les lignes éditées en format attendu par validerLignes
    const lignesMappees = lignesCorrigees.map(l => ({
        ...l,
        _numeroLigne: l._numeroLigne,
    }));
    return validerLignes(lignesMappees, boutiqueId);
}

// ── APERÇU D'UNE LIGNE ────────────────────────────────────────────────────────
/**
 * Retourne le statut de chaque champ pour une ligne (utilisé par l'UI).
 *
 * @param {object} ligneMappee
 * @returns {{ [champ]: { ok: boolean, valeur: any, severite?, message? } }}
 */
export function apercuLigne(ligneMappee) {
    const resultat = {};
    for (const champ of Object.keys(REGLES)) {
        const brut = ligneMappee[champ];
        const probleme = REGLES[champ](brut);
        resultat[champ] = {
            ok: !probleme || probleme.severite === SEVERITE.AVERTISSEMENT,
            bloquant: probleme?.severite === SEVERITE.ERREUR,
            brut,
            valeur: NETTOYEURS[champ] ? NETTOYEURS[champ](brut) : brut,
            severite: probleme?.severite || null,
            message: probleme?.message || null,
        };
    }
    return resultat;
}