// src/lib/csv/moteurMapping.js
// ─────────────────────────────────────────────────────────────────────────────
//  MOTEUR DE MAPPING CSV
//  Détection automatique, scoring, synonymes, application du mapping.
//  → Support du mode PRIORITÉ pour le champ "prix"
// ─────────────────────────────────────────────────────────────────────────────

import { obtenirPrixAvecPriorite } from './analyseurPrix';

// ── DÉFINITION DES CHAMPS DE L'APPLICATION ────────────────────────────────────
export const CHAMPS_APP = {
    nom: {
        libelle: 'Nom du produit',
        obligatoire: true,
        type: 'texte',
        modePriorite: false,
        synonymes: [
            'nom', 'name', 'titre', 'title', 'produit', 'product', 'libelle',
            'designation', 'article', 'label', 'intitule', 'description_courte',
            'nom_produit', 'nom_article', 'appelation',
        ],
    },

    prix: {
        libelle: 'Prix',
        obligatoire: true,
        type: 'prix',
        // ── MODE PRIORITÉ ACTIVÉ ──
        // Au lieu d'une seule colonne, on teste plusieurs colonnes dans l'ordre.
        modePriorite: true,
        // Synonymes pour la détection automatique des colonnes candidates
        synonymesPriorite: {
            priorite1: ['prix_promo', 'prix_solde', 'sale_price', 'prix_promotion', 'prix_special', 'promo'],
            priorite2: ['prix_remise', 'discount_price', 'prix_reduit', 'prix_negocie'],
            priorite3: ['prix_normal', 'regular_price', 'prix_public', 'prix_catalogue', 'prix_tarif'],
            priorite4: ['prix', 'price', 'tarif', 'cout', 'montant', 'prix_unitaire', 'prix_vente'],
        },
    },

    quantite: {
        libelle: 'Quantité en stock',
        obligatoire: false,
        type: 'entier',
        modePriorite: false,
        synonymes: [
            'quantite', 'qty', 'stock', 'qte', 'nb', 'nombre',
            'disponible', 'stock_disponible', 'qte_stock', 'nombre_articles',
        ],
    },

    categorie: {
        libelle: 'Catégorie',
        obligatoire: false,
        type: 'texte',
        modePriorite: false,
        synonymes: [
            'categorie', 'category', 'cat', 'type', 'famille', 'rayon',
            'section', 'departement', 'classe', 'type_produit', 'rubrique',
        ],
    },

    marque: {
        libelle: 'Marque',
        obligatoire: false,
        type: 'texte',
        modePriorite: false,
        synonymes: [
            'marque', 'brand', 'fabricant', 'constructeur', 'fournisseur',
            'nom_marque', 'editeur', 'producteur',
        ],
    },

    image_url: {
        libelle: "URL de l'image",
        obligatoire: false,
        type: 'url',
        modePriorite: false,
        synonymes: [
            'image', 'image_url', 'photo', 'photo_url', 'img',
            'url_image', 'url_photo', 'lien_image', 'visuel',
        ],
    },

    en_stock: {
        libelle: 'En stock',
        obligatoire: false,
        type: 'booleen',
        modePriorite: false,
        synonymes: [
            'en_stock', 'disponible', 'dispo', 'actif', 'statut',
            'disponibilite', 'etat_stock',
        ],
    },
};

// ── NORMALISATION ─────────────────────────────────────────────────────────────
export function normaliserEntete(chaine) {
    if (!chaine) return '';
    return chaine
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[\s\-\.]+/g, '_')
        .replace(/[^a-z0-9_]/g, '')
        .replace(/_+/g, '_')
        .replace(/^_|_$/g, '');
}

// ── DISTANCE DE LEVENSHTEIN ───────────────────────────────────────────────────
function distanceLevenshtein(a, b) {
    const m = a.length, n = b.length;
    const dp = Array.from({ length: m + 1 }, (_, i) =>
        Array.from({ length: n + 1 }, (_, j) => (i === 0 ? j : j === 0 ? i : 0))
    );
    for (let i = 1; i <= m; i++)
        for (let j = 1; j <= n; j++)
            dp[i][j] = a[i - 1] === b[j - 1]
                ? dp[i - 1][j - 1]
                : 1 + Math.min(dp[i - 1][j], dp[i][j - 1], dp[i - 1][j - 1]);
    return dp[m][n];
}

function calculerSimilarite(a, b) {
    if (!a || !b) return 0;
    if (a === b) return 100;
    if (a.startsWith(b) || b.startsWith(a)) return 90;
    if (a.includes(b) || b.includes(a)) return 80;
    const longueurMax = Math.max(a.length, b.length);
    if (longueurMax === 0) return 100;
    return Math.round((1 - distanceLevenshtein(a, b) / longueurMax) * 100);
}

// ── SCORING D'UNE COLONNE CSV vs UN CHAMP APP ─────────────────────────────────
function scorerColonne(enteteCSV, echantillon, synonymes) {
    const enteteNorm = normaliserEntete(enteteCSV);
    let meilleur = 0;
    for (const syn of synonymes) {
        const s = calculerSimilarite(enteteNorm, normaliserEntete(syn));
        if (s > meilleur) meilleur = s;
        if (meilleur === 100) break;
    }
    return meilleur;
}

function bonusContenu(echantillon, cleChamp) {
    if (!echantillon?.length) return 0;
    const valeurs = echantillon.filter(Boolean).map(String);
    switch (cleChamp) {
        case 'prix':
        case 'prix_priorite': {
            const touches = valeurs.filter(v => /[\d,.\s]+(da|dzd|€|\$|eur)?/i.test(v.trim()));
            return Math.round((touches.length / valeurs.length) * 15);
        }
        case 'quantite': {
            const touches = valeurs.filter(v => /^\d+$/.test(v.trim()));
            return Math.round((touches.length / valeurs.length) * 12);
        }
        case 'image_url': {
            const touches = valeurs.filter(v => /^https?:\/\//i.test(v.trim()));
            return Math.round((touches.length / valeurs.length) * 20);
        }
        default: return 0;
    }
}

// ── DÉTECTION DU MAPPING PRIX EN MODE PRIORITÉ ───────────────────────────────
/**
 * Pour chaque niveau de priorité (1→4), trouve la meilleure colonne CSV.
 * Retourne un tableau ordonné de colonnes candidates.
 *
 * @param {string[]} entreesCSV
 * @param {object[]} lignesEchant
 * @returns {{ colonnesPrioritaires: (string|null)[], confianceGlobale: number }}
 */
export function detecterColonnesPrixPriorite(entreesCSV, lignesEchant = []) {
    const { synonymesPriorite } = CHAMPS_APP.prix;
    const colonnesUtilisees = new Set();
    const colonnesPrioritaires = [];

    for (const [, synonymes] of Object.entries(synonymesPriorite)) {
        let meilleure = null;
        let meilleureConfiance = 0;

        for (const entete of entreesCSV) {
            if (colonnesUtilisees.has(entete)) continue;
            const echantillon = lignesEchant.map(l => l[entete]).filter(Boolean);
            const score = Math.min(100,
                scorerColonne(entete, echantillon, synonymes) + bonusContenu(echantillon, 'prix_priorite')
            );
            if (score > meilleureConfiance) {
                meilleureConfiance = score;
                meilleure = entete;
            }
        }

        // On inclut une colonne seulement si confiance ≥ 40
        if (meilleure && meilleureConfiance >= 40) {
            colonnesPrioritaires.push(meilleure);
            colonnesUtilisees.add(meilleure);
        } else {
            colonnesPrioritaires.push(null); // slot vide pour ce niveau
        }
    }

    // Confiance globale = moyenne des slots remplis
    const remplis = colonnesPrioritaires.filter(Boolean);
    const confianceGlobale = remplis.length > 0 ? Math.min(100, remplis.length * 25) : 0;

    return { colonnesPrioritaires, confianceGlobale };
}

// ── DÉTECTION GÉNÉRALE ────────────────────────────────────────────────────────
/**
 * @param {string[]} entreesCSV
 * @param {object[]} lignesEchant
 * @returns {ResultatDetection}
 */
export function detecterMappings(entreesCSV, lignesEchant = []) {
    const mappings = {};
    const colonnesUtilisees = new Set();

    for (const [cleChamp, champ] of Object.entries(CHAMPS_APP)) {

        // ── CAS SPÉCIAL : PRIX EN MODE PRIORITÉ ──────────────────────────────────
        if (cleChamp === 'prix' && champ.modePriorite) {
            const { colonnesPrioritaires, confianceGlobale } = detecterColonnesPrixPriorite(
                entreesCSV.filter(e => !colonnesUtilisees.has(e)),
                lignesEchant
            );
            // Marquer toutes les colonnes utilisées
            colonnesPrioritaires.filter(Boolean).forEach(c => colonnesUtilisees.add(c));
            mappings.prix = {
                modePriorite: true,
                colonnesPrioritaires,
                confiance: confianceGlobale,
                // colonneCSV est null en mode priorité (compatibilité)
                colonneCSV: null,
            };
            continue;
        }

        // ── CAS STANDARD : UN CHAMP → UNE COLONNE ────────────────────────────────
        let meilleur = { colonneCSV: null, confiance: 0, alternatives: [] };
        const scores = [];

        for (const entete of entreesCSV) {
            if (colonnesUtilisees.has(entete)) continue;
            const echantillon = lignesEchant.map(l => l[entete]).filter(Boolean);
            const score = Math.min(100,
                scorerColonne(entete, echantillon, champ.synonymes) + bonusContenu(echantillon, cleChamp)
            );
            scores.push({ colonneCSV: entete, confiance: score });
        }

        scores.sort((a, b) => b.confiance - a.confiance);

        if (scores[0]?.confiance >= 40) {
            meilleur = { colonneCSV: scores[0].colonneCSV, confiance: scores[0].confiance, alternatives: scores.slice(1, 4) };
            colonnesUtilisees.add(meilleur.colonneCSV);
        } else {
            meilleur.alternatives = scores.slice(0, 3);
        }

        mappings[cleChamp] = meilleur;
    }

    return {
        mappings,
        colonnesNonMappees: entreesCSV.filter(h => !colonnesUtilisees.has(h)),
    };
}

// ── APPLICATION DU MAPPING ────────────────────────────────────────────────────
/**
 * Applique un mapping confirmé à toutes les lignes CSV.
 * Pour le prix en mode priorité → appelle obtenirPrixAvecPriorite().
 *
 * @param {object[]} lignesCSV
 * @param {object}   mappingConfirme  - { [champApp]: { colonneCSV, modePriorite, colonnesPrioritaires } }
 * @returns {object[]}
 */
export function appliquerMapping(lignesCSV, mappingConfirme) {
    return lignesCSV.map((ligne, idx) => {
        const mapped = { _numeroLigne: idx + 2 };

        for (const [champ, config] of Object.entries(mappingConfirme)) {

            // ── PRIX EN MODE PRIORITÉ ────────────────────────────────────────────
            if (champ === 'prix' && config.modePriorite) {
                const colonnes = (config.colonnesPrioritaires || []);
                const resultat = obtenirPrixAvecPriorite(ligne, colonnes);
                // Stocker la valeur brute (chaîne) pour que le validateur puisse la voir
                mapped.prix = resultat.valeur !== null ? String(resultat.valeur) : '';
                mapped._source_prix = resultat.sourceColonne;  // 🔍 traçabilité
                mapped._tentatives_prix = resultat.tentatives;  // pour débogage
                continue;
            }

            // ── CHAMP STANDARD ───────────────────────────────────────────────────
            mapped[champ] = config.colonneCSV ? (ligne[config.colonneCSV] ?? null) : null;
        }

        return mapped;
    });
}

// ── FUSION AVEC MAPPING SAUVEGARDÉ ───────────────────────────────────────────
export function fusionnerMappingSauvegarde(mappingSauvegarde, detectionFraiche, entreesCSV) {
    const ensembleEntetes = new Set(entreesCSV);
    const fusionne = { ...detectionFraiche.mappings };

    for (const [champ, sauvegarde] of Object.entries(mappingSauvegarde)) {

        // Cas prix priorité
        if (champ === 'prix' && sauvegarde.modePriorite) {
            const colonnesEncore = (sauvegarde.colonnesPrioritaires || []).map(c =>
                c && ensembleEntetes.has(c) ? c : null
            );
            fusionne.prix = {
                modePriorite: true,
                colonnesPrioritaires: colonnesEncore,
                confiance: Math.min(100, (fusionne.prix?.confiance || 0) + 15),
                colonneCSV: null,
                depuisSauvegarde: true,
            };
            continue;
        }

        // Cas standard
        if (sauvegarde.colonneCSV && ensembleEntetes.has(sauvegarde.colonneCSV)) {
            fusionne[champ] = {
                colonneCSV: sauvegarde.colonneCSV,
                confiance: Math.min(100, (fusionne[champ]?.confiance || 0) + 20),
                alternatives: fusionne[champ]?.alternatives || [],
                depuisSauvegarde: true,
            };
        }
    }

    return fusionne;
}