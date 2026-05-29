// src/lib/csv/stockageMapping.js
// ─────────────────────────────────────────────────────────────────────────────
//  STOCKAGE DE MAPPING
//  Couche de persistance Supabase pour configs_mapping et historique_imports.
// ─────────────────────────────────────────────────────────────────────────────

import { supabase } from '../supabase';

// ── CONFIGS MAPPING ───────────────────────────────────────────────────────────

/**
 * Charge la configuration de mapping sauvegardée pour une boutique.
 * Retourne null si aucun mapping n'existe encore.
 *
 * @param {string} boutiqueId
 * @returns {Promise<ConfigMapping|null>}
 */
export async function chargerConfigMapping(boutiqueId) {
    const { data, error } = await supabase
        .from('configs_mapping')
        .select('*')
        .eq('boutique_id', boutiqueId)
        .maybeSingle();

    if (error) {
        console.error('[stockageMapping] chargerConfigMapping - erreur :', error.message);
        return null;
    }

    return data; // null si aucun mapping sauvegardé
}

/**
 * Sauvegarde (upsert) la configuration de mapping d'une boutique.
 * À appeler après que l'utilisateur a confirmé son mapping.
 *
 * @param {string} boutiqueId
 * @param {object} mappingJson  - { [champApp]: { colonneCSV, confiance } }
 * @returns {Promise<{ succes: boolean, erreur?: string, donnees?: object }>}
 */
export async function sauvegarderConfigMapping(boutiqueId, mappingJson) {
    const { data, error } = await supabase
        .from('configs_mapping')
        .upsert(
            {
                boutique_id: boutiqueId,
                mapping_json: mappingJson,
                derniere_utilisation: new Date().toISOString(),
            },
            { onConflict: 'boutique_id' }
        )
        .select()
        .single();

    if (error) {
        console.error('[stockageMapping] sauvegarderConfigMapping - erreur :', error.message);
        return { succes: false, erreur: error.message };
    }

    return { succes: true, donnees: data };
}

/**
 * Incrémente les compteurs d'utilisation du mapping.
 *
 * @param {string} boutiqueId
 * @param {number} nombreLignesImportees
 */
export async function incrementerUtilisationMapping(boutiqueId, nombreLignesImportees) {
    // Tentative via RPC (plus efficace, évite les conditions de course)
    const { error: erreurRPC } = await supabase.rpc('incrementer_utilisation_mapping', {
        p_boutique_id: boutiqueId,
        p_lignes_importees: nombreLignesImportees,
    });

    // Si la procédure stockée n'existe pas encore, mise à jour manuelle
    if (erreurRPC) {
        const { data: actuel } = await supabase
            .from('configs_mapping')
            .select('nombre_imports, total_lignes_importees')
            .eq('boutique_id', boutiqueId)
            .single();

        await supabase
            .from('configs_mapping')
            .update({
                nombre_imports: (actuel?.nombre_imports || 0) + 1,
                total_lignes_importees: (actuel?.total_lignes_importees || 0) + nombreLignesImportees,
                derniere_utilisation: new Date().toISOString(),
            })
            .eq('boutique_id', boutiqueId);
    }
}

// ── HISTORIQUE DES IMPORTS ────────────────────────────────────────────────────

/**
 * Crée un enregistrement dans l'historique au DÉBUT d'un import.
 * Statut initial : 'en_cours'.
 *
 * @param {{ boutiqueId, configMappingId, nomFichier, totalLignes }}
 * @returns {Promise<object|null>}
 */
export async function creerEntreeHistorique({ boutiqueId, configMappingId, nomFichier, totalLignes }) {
    const { data, error } = await supabase
        .from('historique_imports')
        .insert({
            boutique_id: boutiqueId,
            config_mapping_id: configMappingId || null,
            nom_fichier: nomFichier,
            total_lignes: totalLignes,
            statut: 'en_cours',
        })
        .select()
        .single();

    if (error) {
        console.error('[stockageMapping] creerEntreeHistorique - erreur :', error.message);
        return null;
    }

    return data;
}

/**
 * Finalise un enregistrement d'historique après traitement.
 *
 * @param {string} importId
 * @param {{ lignesValides, lignesInvalides, journalErreurs, mappingUtilise }}
 */
export async function finaliserEntreeHistorique(importId, {
    lignesValides, lignesInvalides, journalErreurs, mappingUtilise
}) {
    const statut = lignesInvalides === 0 ? 'succes'
        : lignesValides === 0 ? 'echec' : 'partiel';

    const { error } = await supabase
        .from('historique_imports')
        .update({
            lignes_valides: lignesValides,
            lignes_invalides: lignesInvalides,
            journal_erreurs: journalErreurs,
            mapping_utilise: mappingUtilise,
            statut,
        })
        .eq('id', importId);

    if (error) {
        console.error('[stockageMapping] finaliserEntreeHistorique - erreur :', error.message);
    }
}

/**
 * Récupère les N derniers imports d'une boutique (pour l'affichage de l'historique).
 *
 * @param {string} boutiqueId
 * @param {number} limite
 * @returns {Promise<object[]>}
 */
export async function recupererHistoriqueImports(boutiqueId, limite = 10) {
    const { data, error } = await supabase
        .from('historique_imports')
        .select('*')
        .eq('boutique_id', boutiqueId)
        .order('cree_le', { ascending: false })
        .limit(limite);

    if (error) {
        console.error('[stockageMapping] recupererHistoriqueImports - erreur :', error.message);
        return [];
    }

    return data;
}