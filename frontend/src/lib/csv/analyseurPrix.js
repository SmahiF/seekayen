// src/lib/csv/analyseurPrix.js
// ─────────────────────────────────────────────────────────────────────────────
//  ANALYSEUR DE PRIX
//  - analyserPrix()              → parse une valeur brute
//  - obtenirPrixAvecPriorite()   → résolution intelligente multi-colonnes
//  - analyserColonnePrix()       → statistiques sur une colonne entière
// ─────────────────────────────────────────────────────────────────────────────

// ── DEVISES RECONNUES ─────────────────────────────────────────────────────────
const DEVISES = [
    { motif: /\b(da|dzd|dinar)\b/i, code: 'DZD' },
    { motif: /€|eur\b/i, code: 'EUR' },
    { motif: /\$|usd\b/i, code: 'USD' },
    { motif: /£|gbp\b/i, code: 'GBP' },
    { motif: /mad\b|dh\b/i, code: 'MAD' },
    { motif: /\btnd\b/i, code: 'TND' },
];

const MOTIF_TTC = /\bttc\b/i;
const MOTIF_HT = /\bht\b|\bhors.?taxe\b/i;

// ─────────────────────────────────────────────────────────────────────────────
//  analyserPrix(valeurBrute)
//  Parse n'importe quelle chaîne de prix et retourne un résultat structuré.
// ─────────────────────────────────────────────────────────────────────────────
export function analyserPrix(valeurBrute) {
    const brut = String(valeurBrute ?? '').trim();
    const resultat = {
        valeur: null,
        devise: null,
        typePrix: null,
        brut,
        valide: false,
        erreur: null,
    };

    if (!brut || brut === '' || brut === '-' || /^(n\/a|null|undefined|—|néant|vide)$/i.test(brut)) {
        resultat.erreur = 'Valeur vide ou non renseignée';
        return resultat;
    }

    // 1. Type fiscal
    if (MOTIF_TTC.test(brut)) resultat.typePrix = 'TTC';
    else if (MOTIF_HT.test(brut)) resultat.typePrix = 'HT';

    // 2. Devise
    for (const { motif, code } of DEVISES) {
        if (motif.test(brut)) { resultat.devise = code; break; }
    }
    if (!resultat.devise) resultat.devise = 'DZD';

    // 3. Nettoyage et extraction du nombre
    let nettoye = brut.replace(/[^0-9,.\s-]/g, ' ').trim();

    const nombrePoints = (nettoye.match(/\./g) || []).length;
    const nombreVirgules = (nettoye.match(/,/g) || []).length;
    let normalise = nettoye;

    if (nombrePoints > 1) {
        normalise = nettoye.replace(/\./g, '').replace(',', '.');
    } else if (nombreVirgules > 1) {
        normalise = nettoye.replace(/,/g, '');
    } else if (nombrePoints === 1 && nombreVirgules === 1) {
        const posPoint = nettoye.lastIndexOf('.');
        const posVirgule = nettoye.lastIndexOf(',');
        normalise = posVirgule > posPoint
            ? nettoye.replace('.', '').replace(',', '.')
            : nettoye.replace(',', '');
    } else if (nombreVirgules === 1 && nombrePoints === 0) {
        const parties = nettoye.split(',');
        normalise = (parties[1]?.trim().length === 3 && parties[0]?.trim().length >= 1)
            ? nettoye.replace(',', '')
            : nettoye.replace(',', '.');
    }

    const correspondance = normalise.match(/-?\d+(\.\d+)?/);
    if (!correspondance) {
        resultat.erreur = `Format invalide : impossible d'extraire un nombre depuis "${brut}"`;
        return resultat;
    }

    const nombre = parseFloat(correspondance[0]);
    if (isNaN(nombre)) { resultat.erreur = `Valeur non numérique : "${brut}"`; return resultat; }
    if (nombre < 0) { resultat.erreur = `Prix négatif non autorisé : ${nombre}`; return resultat; }
    if (nombre > 100000000) { resultat.erreur = `Prix anormalement élevé : ${nombre}`; return resultat; }

    resultat.valeur = Math.round(nombre * 100) / 100;
    resultat.valide = true;
    return resultat;
}

// ─────────────────────────────────────────────────────────────────────────────
//  obtenirPrixAvecPriorite(ligne, colonnesPrioritaires)
//
//  Résout le prix d'une ligne en testant les colonnes dans l'ordre de priorité.
//  Retourne la première valeur valide et > 0 trouvée.
//
//  @param {object}   ligne               - objet { colonne: valeur, ... }
//  @param {string[]} colonnesPrioritaires - ex: ['prix_promo', 'prix_remise', 'prix']
//  @returns {ResultatPrixPriorite}
//
//  ResultatPrixPriorite = {
//    valeur:       number | null,
//    devise:       string | null,
//    typePrix:     string | null,
//    sourceColonne: string | null,   ← quelle colonne a fourni le prix
//    valide:       boolean,
//    erreur:       string | null,
//    tentatives:   TentativePrix[]   ← historique de chaque colonne testée
//  }
//
//  TentativePrix = { colonne, valeurBrute, valide, raison }
// ─────────────────────────────────────────────────────────────────────────────
export function obtenirPrixAvecPriorite(ligne, colonnesPrioritaires) {
    const tentatives = [];

    // Filtrer les colonnes non définies
    const colonnes = (colonnesPrioritaires || []).filter(Boolean);

    for (const colonne of colonnes) {
        const valeurBrute = ligne[colonne];

        // Colonne absente ou vide → ignorer silencieusement
        if (valeurBrute === undefined || valeurBrute === null || String(valeurBrute).trim() === '') {
            tentatives.push({ colonne, valeurBrute: valeurBrute ?? '', valide: false, raison: 'Vide ou absent' });
            continue;
        }

        const analyse = analyserPrix(valeurBrute);

        if (analyse.valide && analyse.valeur > 0) {
            tentatives.push({ colonne, valeurBrute, valide: true, raison: 'Utilisé' });
            return {
                valeur: analyse.valeur,
                devise: analyse.devise,
                typePrix: analyse.typePrix,
                sourceColonne: colonne,
                valide: true,
                erreur: null,
                tentatives,
            };
        }

        // Valeur présente mais invalide ou nulle
        const raison = analyse.valide && analyse.valeur === 0
            ? 'Valeur zéro (ignorée)'
            : (analyse.erreur || 'Non valide');

        tentatives.push({ colonne, valeurBrute, valide: false, raison });
    }

    // Aucune colonne n'a fourni un prix valide
    return {
        valeur: null,
        devise: null,
        typePrix: null,
        sourceColonne: null,
        valide: false,
        erreur: colonnes.length === 0
            ? 'Aucune colonne de prix configurée'
            : `Aucun prix valide dans : ${colonnes.join(', ')}`,
        tentatives,
    };
}

// ─────────────────────────────────────────────────────────────────────────────
//  analyserColonnePrix(echantillons)
//  Statistiques sur une colonne entière de prix.
// ─────────────────────────────────────────────────────────────────────────────
export function analyserColonnePrix(echantillons) {
    const analyses = echantillons.map(analyserPrix);
    const valides = analyses.filter(a => a.valide);

    const compteurDevises = {};
    const compteurTypes = {};

    for (const a of valides) {
        compteurDevises[a.devise] = (compteurDevises[a.devise] || 0) + 1;
        if (a.typePrix) compteurTypes[a.typePrix] = (compteurTypes[a.typePrix] || 0) + 1;
    }

    return {
        deviseDomin: Object.entries(compteurDevises).sort((a, b) => b[1] - a[1])[0]?.[0] || 'DZD',
        typePrixDomin: Object.entries(compteurTypes).sort((a, b) => b[1] - a[1])[0]?.[0] || null,
        tauxParsage: echantillons.length > 0 ? Math.round((valides.length / echantillons.length) * 100) : 0,
        echantillonsInvalides: analyses.filter(a => !a.valide).map(a => ({ brut: a.brut, erreur: a.erreur })),
    };
}