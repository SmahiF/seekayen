// src/lib/csv/pipelineImport.js
// ─────────────────────────────────────────────────────────────────────────────
//  PIPELINE D'IMPORT CSV
// ─────────────────────────────────────────────────────────────────────────────

import { supabase } from '../supabase';
import {
    detecterMappings, appliquerMapping,
    fusionnerMappingSauvegarde
} from './moteurMapping';
import { validerLignes } from './validateur';
import { analyserColonnePrix } from './analyseurPrix';
import {
    chargerConfigMapping, sauvegarderConfigMapping,
    incrementerUtilisationMapping,
    creerEntreeHistorique, finaliserEntreeHistorique
} from './stockageMapping';

// Champs réels de la table "produits" — tous les autres champs internes (_source_prix, etc.) sont exclus
const CHAMPS_DB_PRODUITS = ['boutique_id', 'nom', 'prix', 'quantite', 'categorie', 'marque', 'image_url', 'en_stock'];

// ── ANALYSE DU FICHIER CSV ────────────────────────────────────────────────────
export async function analyserFichierCSV(fichier) {
    return new Promise((resoudre, rejeter) => {
        const lecteur = new FileReader();
        lecteur.onerror = () => rejeter(new Error('Impossible de lire le fichier'));
        lecteur.onload = (e) => {
            try {
                const texte = e.target.result;
                const lignesTxt = texte.split(/\r?\n/).filter(l => l.trim());
                if (lignesTxt.length < 2) throw new Error('Le fichier CSV doit contenir au moins une ligne de données');

                const premiereLigne = lignesTxt[0];
                const separateur = (premiereLigne.match(/;/g) || []).length > (premiereLigne.match(/,/g) || []).length ? ';' : ',';

                const analyserLigne = (ligne) => {
                    const res = []; let courant = ''; let guillemets = false;
                    for (let i = 0; i < ligne.length; i++) {
                        const c = ligne[i];
                        if (c === '"') {
                            if (guillemets && ligne[i + 1] === '"') { courant += '"'; i++; }
                            else guillemets = !guillemets;
                        } else if (c === separateur && !guillemets) { res.push(courant.trim()); courant = ''; }
                        else courant += c;
                    }
                    res.push(courant.trim());
                    return res;
                };

                const entetes = analyserLigne(lignesTxt[0]).map(e => e.replace(/^"|"$/g, '').trim());
                const lignes = lignesTxt.slice(1).map(l => {
                    const cellules = analyserLigne(l);
                    const obj = {};
                    entetes.forEach((e, i) => { obj[e] = (cellules[i] ?? '').replace(/^"|"$/g, '').trim(); });
                    return obj;
                }).filter(ligne => Object.values(ligne).some(v => v !== ''));

                resoudre({ entetes, lignes, totalLignesDonnees: lignes.length });
            } catch (err) { rejeter(err); }
        };
        lecteur.readAsText(fichier, 'UTF-8');
    });
}

// ── DÉTECTION + SUGGESTION (avec fusion mapping sauvegardé) ──────────────────
export async function detecterEtSuggerer(fichier, boutiqueId) {
    const analyse = await analyserFichierCSV(fichier);
    const echantillon = analyse.lignes.slice(0, 10);
    const detection = detecterMappings(analyse.entetes, echantillon);

    const configSauvee = await chargerConfigMapping(boutiqueId);
    let mappingsFinaux = detection.mappings;
    let idConfigSauvee = null;

    if (configSauvee?.mapping_json) {
        mappingsFinaux = fusionnerMappingSauvegarde(configSauvee.mapping_json, detection, analyse.entetes);
        idConfigSauvee = configSauvee.id;
    }

    let analysePrix = null;
    const colonnePrixMappee = mappingsFinaux.prix?.colonnesPrioritaires?.find(Boolean) || mappingsFinaux.prix?.colonneCSV;
    if (colonnePrixMappee) {
        const echantillonPrix = echantillon.map(l => l[colonnePrixMappee]).filter(Boolean);
        analysePrix = analyserColonnePrix(echantillonPrix);
    }

    return {
        analyse,
        mappings: mappingsFinaux,
        idConfigSauvee,
        aMappingSauvegarde: !!configSauvee,
        colonnesNonMappees: detection.colonnesNonMappees,
        analysePrix,
        lignesEchantillon: echantillon,
    };
}

// ── INSERTION DIRECTE DES LIGNES DÉJÀ VALIDÉES ───────────────────────────────
/**
 * Insère directement un tableau de lignes déjà validées et nettoyées.
 * Utilisé quand la validation a été faite en amont dans l'interface.
 *
 * @param {{ lignesValides, boutiqueId, nomFichier, mappingConfirme, idConfigSauvee, surProgres }}
 */
export async function insererLignesValides({
    lignesValides,
    boutiqueId,
    nomFichier,
    mappingConfirme,
    idConfigSauvee,
    nombreInvalides = 0,
    surProgres = () => { },
}) {
    surProgres('Sauvegarde du mapping…', 5);

    const resultatSauvegarde = await sauvegarderConfigMapping(boutiqueId, mappingConfirme);
    const idMapping = resultatSauvegarde.donnees?.id || idConfigSauvee;

    const entreeHistorique = await creerEntreeHistorique({
        boutiqueId,
        configMappingId: idMapping,
        nomFichier,
        totalLignes: lignesValides.length + nombreInvalides,
    });

    surProgres('Suppression des anciens produits…', 20);
    await supabase.from('produits').delete().eq('boutique_id', boutiqueId);

    surProgres('Insertion des produits…', 40);

    // ── CRITIQUE : ne garder QUE les colonnes qui existent dans la table ──────
    const aInserer = lignesValides.map(ligne =>
        Object.fromEntries(CHAMPS_DB_PRODUITS.map(k => [k, ligne[k] ?? null]))
    );

    let erreurInsertion = null;
    const TAILLE_LOT = 200;

    for (let i = 0; i < aInserer.length; i += TAILLE_LOT) {
        const lot = aInserer.slice(i, i + TAILLE_LOT);
        const { error } = await supabase.from('produits').insert(lot);
        if (error) { erreurInsertion = error.message; break; }
        surProgres('Insertion des produits…', 40 + Math.round(((i + TAILLE_LOT) / aInserer.length) * 50));
    }

    surProgres('Finalisation…', 95);

    await finaliserEntreeHistorique(entreeHistorique?.id, {
        lignesValides: lignesValides.length,
        lignesInvalides: nombreInvalides,
        journalErreurs: [],
        mappingUtilise: mappingConfirme,
    });

    if (lignesValides.length > 0) {
        await incrementerUtilisationMapping(boutiqueId, lignesValides.length);
    }

    surProgres('Terminé !', 100);

    return {
        succes: !erreurInsertion && lignesValides.length > 0,
        nombreValides: lignesValides.length,
        nombreInvalides,
        erreurInsertion,
        importId: entreeHistorique?.id,
    };
}

// ── PIPELINE COMPLET (usage interne / admin) ──────────────────────────────────
// Conservé pour compatibilité, mais l'interface utilise insererLignesValides()
export async function lancerImport({
    toutesLesLignes, mappingConfirme, boutiqueId, nomFichier,
    remplacerTout = true, idConfigSauvee = null, surProgres = () => { },
}) {
    surProgres('Application du mapping…', 10);
    const lignesMappees = appliquerMapping(toutesLesLignes, mappingConfirme);

    surProgres('Validation des données…', 25);
    const { valides, invalides, resume } = validerLignes(lignesMappees, boutiqueId);

    return insererLignesValides({
        lignesValides: valides,
        boutiqueId,
        nomFichier,
        mappingConfirme,
        idConfigSauvee,
        nombreInvalides: invalides.length,
        surProgres,
    });
}