import { isTextField } from './canvas/graph/ConceptGraph';

/** Whether a key pressed on the page is meant for a field or a dialog, rather than for the graph. */
export function isKeyTaken(event : KeyboardEvent){
    return isTextField(event.target) || document.querySelector('dialog[open]') !== null;
}

/** What the help shows: the actions of each section, and how to do them. */
export const shortcuts : [string, [string, string][]][] = [
    ["Sélection", [
        ["Sélectionner un nœud (source)", "Clic"],
        ["Ajouter ou retirer une source", "Ctrl+clic"],
        ["Sélectionner une cible", "Maj+clic"],
        ["Ajouter ou retirer une cible", "Ctrl+Maj+clic"],
        ["Sélectionner dans un rectangle, sauf en 3D", "Maj+glisser"],
        ["Ajouter ce rectangle à la sélection", "Ctrl+Maj+glisser"],
        ["Tout désélectionner", "Échap, ou clic dans le vide"],
    ]],
    ["Modification", [
        ["Modifier le nœud sélectionné", "Double-clic, ou Entrée"],
        ["Ajouter un nœud, relié aux sources", "+"],
        ["Demander des nœuds à l'IA", "I"],
        ["Relier ou délier les sources et les cibles", "L"],
        ["Supprimer les sources", "Suppr"],
        ["Annuler", "Ctrl+Z"],
        ["Rétablir", "Ctrl+Maj+Z, ou Ctrl+Y"],
    ]],
    ["Navigation", [
        ["Rechercher", "Ctrl+F, ou /"],
        ["Voir tout le graphe, ou le sous-graphe affiché", "C"],
        ["Afficher le sous-graphe des nœuds sélectionnés", "O"],
        ["Réafficher tout le graphe", "P"],
        ["Désélectionner, puis ne plus estomper, puis revenir en arrière", "Échap"],
        ["Afficher cette aide", "?"],
    ]],
    ["En 3D (clavier AZERTY)", [
        ["Avancer, reculer, aller sur les côtés", "Z, S, Q, D"],
        ["Monter, descendre", "R, F"],
        ["Tourner", "Flèches, ou glisser"],
        ["Pencher la vue", "A, E"],
        ["Aller plus vite", "Maj"],
    ]],
];
