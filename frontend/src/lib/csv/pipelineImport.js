// src/lib/csv/pipelineImport.js
// ─────────────────────────────────────────────────────────────────────────────
//  PIPELINE D'IMPORT CSV
//  Orchestre les 7 étapes : Analyser → Détecter → Suggérer → Valider → Insérer
// ─────────────────────────────────────────────────────────────────────────────

import { supabase } from '../supabase';
import {
    detecterMappings, appliquerMapping,
    fusionnerMappingSauvegarde, CHAMPS_APP
} from './moteurMapping';
import { validerLignes } from './validateur';
import { analyserColonnePrix } from './analyseurPrix';
import {
    chargerConfigMapping, sauvegarderConfigMapping,
    incrementerUtilisationMapping,
    creerEntreeHistorique, finaliserEntreeHistorique
} from './stockageMapping';

// ── ÉTAPE 1 : ANALYSE DU FICHIER CSV ──────────────────────────────────────────

/**
 * Analyse un fichier CSV (objet File) et retourne en-têtes + lignes.
 * Détecte automatiquement le séparateur (; ou ,).
 *
 * @param {File} fichier
 * @returns {Promise<CSVAnalyse>}
 *
 * CSVAnalyse = {
 *   entetes: string[],
 *   lignes: object[],
 *   totalLignesDonnees: number
 * }
 */
export async function analyserFichierCSV(fichier) {
    return new Promise((resoudre, rejeter) => {
        const lecteur = new FileReader();

        lecteur.onerror = () => rejeter(new Error('Impossible de lire le fichier'));

        lecteur.onload = (e) => {
            try {
                const texte = e.target.result;
                const lignesTexte = texte.split(/\r?\n/).filter(l => l.trim());

                if (lignesTexte.length < 2) {
                    throw new Error('Le fichier CSV doit contenir au moins une ligne de données');
                }

                // Détection automatique du séparateur
                const premiereLigne = lignesTexte[0];
                const separateur = (premiereLigne.match(/;/g) || []).length >
                    (premiereLigne.match(/,/g) || []).length ? ';' : ',';

                // Analyse d'une ligne (gère les champs entre guillemets)
                const analyserLigne = (ligne) => {
                    const resultat = [];
                    let courant = '';
                    let entreGuillemets = false;

                    for (let i = 0; i < ligne.length; i++) {
                        const c = ligne[i];
                        if (c === '"') {
                            if (entreGuillemets && ligne[i + 1] === '"') {
                                courant += '"'; i++; // guillemet échappé
                            } else {
                                entreGuillemets = !entreGuillemets;
                            }
                        } else if (c === separateur && !entreGuillemets) {
                            resultat.push(courant.trim());
                            courant = '';
                        } else {
                            courant += c;
                        }
                    }
                    resultat.push(courant.trim());
                    return resultat;
                };

                const entetesBruts = analyserLigne(lignesTexte[0]);
                const entetes = entetesBruts.map(e => e.replace(/^"|"$/g, '').trim());

                const lignes = lignesTexte.slice(1).map(ligne => {
                    const cellules = analyserLigne(ligne);
                    const objet = {};
                    entetes.forEach((e, i) => {
                        objet[e] = (cellules[i] ?? '').replace(/^"|"$/g, '').trim();
                    });
                    return objet;
                }).filter(ligne => Object.values(ligne).some(v => v !== '')); // ignorer lignes vides

                resoudre({ entetes, lignes, totalLignesDonnees: lignes.length });
            } catch (erreur) {
                rejeter(erreur);
            }
        };

        lecteur.readAsText(fichier, 'UTF-8');
    });
}

// ── ÉTAPES 2-3 : DÉTECTION + SUGGESTION (avec fusion du mapping sauvegardé) ───

/**
 * Pipeline complet de détection :
 * analyse → détection → fusion mapping sauvegardé → analyse colonne prix.
 *
 * @param {File}   fichier
 * @param {string} boutiqueId
 * @returns {Promise<ResultatDetection>}
 */
export async function detecterEtSuggerer(fichier, boutiqueId) {
    const analyse = await analyserFichierCSV(fichier);
    const echantillon = analyse.lignes.slice(0, 10);
    const detection = detecterMappings(analyse.entetes, echantillon);

    // Chargement du mapping sauvegardé s'il existe
    const configSauvee = await chargerConfigMapping(boutiqueId);
    let mappingsFinaux = detection.mappings;
    let idConfigSauvee = null;

    if (configSauvee?.mapping_json) {
        mappingsFinaux = fusionnerMappingSauvegarde(
            configSauvee.mapping_json, detection, analyse.entetes
        );
        idConfigSauvee = configSauvee.id;
    }

    // Analyse de la colonne prix pour afficher les infos de format
    let analysePrix = null;
    const colonnePrixMappee = mappingsFinaux.prix?.colonneCSV;
    if (colonnePrixMappee) {
        const echantillonPrix = echantillon.map(l => l[colonnePrixMappee]).filter(Boolean);
        analysePrix = analyserColonnePrix(echantillonPrix);
    }

    return {
        analyse,              // { entetes, lignes, totalLignesDonnees }
        mappings: mappingsFinaux,
        idConfigSauvee,
        aMappingSauvegarde: !!configSauvee,
        colonnesNonMappees: detection.colonnesNonMappees,
        analysePrix,
        lignesEchantillon: echantillon,
    };
}

// ── ÉTAPE 4 : L'UTILISATEUR CONFIRME LE MAPPING (géré par l'interface) ────────
//   L'interface affiche <ImportCSVIntelligent> et permet les ajustements.
//   Quand l'utilisateur valide, on appelle lancerImport() avec le mapping confirmé.

// ── ÉTAPES 5-7 : APPLIQUER → VALIDER → INSÉRER ───────────────────────────────

/**
 * Exécute l'import complet :
 *  5. Applique le mapping confirmé à toutes les lignes
 *  6. Valide et nettoie chaque ligne
 *  7. Insère les lignes valides dans Supabase (remplace les produits existants)
 *
 * @param {object} options
 * @param {object[]}  options.toutesLesLignes    - lignes CSV (depuis analyserFichierCSV)
 * @param {object}    options.mappingConfirme     - mapping validé par l'utilisateur
 * @param {string}    options.boutiqueId
 * @param {string}    options.nomFichier
 * @param {boolean}   options.remplacerTout       - supprimer les produits existants avant import ?
 * @param {string|null} options.idConfigSauvee
 * @param {Function}  options.surProgres          - (message: string, pourcentage: number) => void
 *
 * @returns {Promise<ResultatImport>}
 *
 * ResultatImport = {
 *   succes, nombreValides, nombreInvalides,
 *   erreurs: LigneInvalide[],
 *   avertissements: string[],
 *   erreurInsertion: string|null,
 *   importId: string
 * }
 */
export async function lancerImport({
    toutesLesLignes,
    mappingConfirme,
    boutiqueId,
    nomFichier,
    remplacerTout = true,
    idConfigSauvee = null,
    surProgres = () => { },
}) {
    surProgres('Sauvegarde du mapping…', 5);

    // Sauvegarde / mise à jour du mapping
    const resultatSauvegarde = await sauvegarderConfigMapping(boutiqueId, mappingConfirme);
    const idMapping = resultatSauvegarde.donnees?.id || idConfigSauvee;

    // Création de l'enregistrement dans l'historique
    const entreeHistorique = await creerEntreeHistorique({
        boutiqueId,
        configMappingId: idMapping,
        nomFichier,
        totalLignes: toutesLesLignes.length,
    });

    surProgres('Application du mapping…', 15);

    // 5. Appliquer le mapping
    const lignesMappees = appliquerMapping(toutesLesLignes, mappingConfirme);

    surProgres('Validation des données…', 30);

    // 6. Valider et nettoyer
    const { valides, invalides, resume } = validerLignes(lignesMappees, boutiqueId);

    surProgres('Insertion dans la base de données…', 60);

    let erreurInsertion = null;

    if (valides.length > 0) {
        // Suppression optionnelle des produits existants
        if (remplacerTout) {
            await supabase.from('produits').delete().eq('boutique_id', boutiqueId);
        }

        // Insertion par lots de 200 lignes (limite Supabase)
        const TAILLE_LOT = 200;
        for (let i = 0; i < valides.length; i += TAILLE_LOT) {
            const lot = valides.slice(i, i + TAILLE_LOT);
            const { error } = await supabase.from('produits').insert(lot);
            if (error) { erreurInsertion = error.message; break; }

            const pourcentage = 60 + Math.round(((i + TAILLE_LOT) / valides.length) * 35);
            surProgres('Insertion dans la base de données…', Math.min(pourcentage, 95));
        }
    }

    surProgres('Finalisation…', 97);

    // Mise à jour de l'historique
    const journalErreurs = invalides.map(l => ({
        ligne: l._numeroLigne,
        erreurs: l._erreurs,
    }));

    await finaliserEntreeHistorique(entreeHistorique?.id, {
        lignesValides: valides.length,
        lignesInvalides: invalides.length,
        journalErreurs,
        mappingUtilise: mappingConfirme,
    });

    // Mise à jour des compteurs d'utilisation
    if (valides.length > 0) {
        await incrementerUtilisationMapping(boutiqueId, valides.length);
    }

    surProgres('Terminé !', 100);

    return {
        succes: !erreurInsertion && valides.length > 0,
        nombreValides: valides.length,
        nombreInvalides: invalides.length,
        erreurs: invalides,
        avertissements: resume.avertissements,
        erreurInsertion,
        importId: entreeHistorique?.id,
    };
}