# conceptGraph

**[Ouvrir l'application](https://cilorizs.github.io/conceptGraph/)**

Un éditeur de graphes de concepts, dans le navigateur : des nœuds de texte, de Markdown, de LaTeX ou de graphes de fonctions, rangés par niveaux et reliés entre eux. Un même graphe se voit en 2D, en 3D, par niveaux, par groupes, en arbre, ou par les chemins entre des nœuds.

## Utilisation

Il n'y a ni compte ni serveur de données. La base est un fichier SQLite de l'utilisateur ; le serveur n'envoie que l'application.

- `Importer`, ou déposer le fichier sur la page, ouvre un fichier `.db` de l'ordinateur et en garde une copie dans le navigateur (IndexedDB).
- Tout est enregistré automatiquement dans cette copie, pas dans le fichier d'origine : le contenu et les réglages après chaque modification, les positions toutes les 5 secondes si elles ont changé.
- `Nouvelle base` ferme la base ouverte, après confirmation, et repart d'un graphe vide. Le navigateur ne garde qu'une base à la fois.
- `Exporter` télécharge cette copie. Le navigateur peut l'effacer : exportez régulièrement.
- Les fichiers dont les classes sont écrites en CSS sont convertis à l'import : seules les couleurs et la bordure sont gardées.

Quand le graphe est vide, l'application propose de créer un premier nœud, d'ouvrir un exemple ou d'importer un fichier.

Pour ajouter un exemple : mettre son fichier `.db` dans `static`, l'autoriser dans `.gitignore`, et le décrire dans `src/lib/examples.ts`.

| Action | Commande |
|---|---|
| Sélectionner un nœud (source) | Clic ; Ctrl+clic pour en ajouter |
| Sélectionner une cible | Maj+clic ; Ctrl+Maj+clic pour en ajouter |
| Sélectionner dans un rectangle, sauf en 3D | Maj+glisser ; Ctrl+Maj+glisser pour ajouter |
| Modifier un nœud | Double-clic, ou `Entrée` |
| Ajouter un nœud, relié aux sources | `+` |
| Demander des nœuds à l'IA | `I` |
| Relier ou délier les sources et les cibles | `L` |
| Supprimer les nœuds sélectionnés | `Suppr` |
| Montrer le sous-graphe des nœuds sélectionnés, tout remontrer | `O`, `P` |
| Voir tout le graphe, ou tout le sous-graphe affiché | `C` |
| Rechercher | `Ctrl+F` ou `/` |
| Annuler, rétablir | `Ctrl+Z`, `Ctrl+Maj+Z` ou `Ctrl+Y` |
| Tout désélectionner | `Échap`, ou clic dans le vide |
| Revenir en arrière dans une vue | `Échap`, sans sélection ni sous-graphe affiché |
| Voir tous les raccourcis | `?` |

Le panneau choisit jusqu'où va le sous-graphe, et si le reste est estompé ou masqué. S'il est masqué, la vue se range sans lui, et retrouve ensuite sa disposition d'avant. Les nœuds ajoutés entre-temps restent visibles.

Dans le Markdown, les formules s'écrivent entre `$` dans le texte et entre `$$` sur leur propre ligne.

Un nœud de type « Graphe » dessine des fonctions et des formes, avec une formule par ligne, comme dans GeoGebra. Dans un nœud Markdown, les mêmes lignes se mettent dans un bloc de code `graphe`, au milieu du texte :

````markdown
```graphe
a = 2
f(x) = a x^2 - 1
A = (1, f(1))
Tangente(A, f)
I = Intégrale(f, 1, 2)
```
````

- Une fonction s'écrit `f(x) = …`, `y = …` ou sans nom. Les autres lignes peuvent se servir des noms déjà définis.
- `f'(x)` est la dérivée de `f`, et `f''(x)` sa dérivée seconde.
- `x^2, 0 <= x <= 2` ne dessine la courbe que sur cet intervalle.
- `x^2 + y^2 = 4` ou `x = 3` dessinent une équation.
- `Segment(A, B)`, `Droite(A, B)`, `Cercle(A, 2)` et `Polygone(A, B, C)` dessinent des formes.
- `Intégrale(f, g, 0, 1)` colorie la région entre deux courbes.
- `SommeInférieure(f, 0, 2, 8)`, `SommeSupérieure`, `SommeGauche` et `SommeDroite` dessinent des rectangles sous la courbe.
- `-1 <= x <= 4` et `0 <= y <= 9` choisissent la partie visible, qui se règle sinon toute seule.

## IA

Le bouton `IA` envoie une demande à Claude, qui peut ajouter, modifier, relier et supprimer des nœuds : créer un graphe sur un sujet, développer la sélection, découper un cours collé dans la demande… Les changements sont appliqués directement, et un seul `Ctrl+Z` les annule tous.

- Il faut une [clé API d'Anthropic](https://platform.claude.com), à vos frais. Créez-en une réservée à l'application, avec un plafond de dépense. Claude Opus 5.6 demande qu'Anthropic conserve les échanges 30 jours.
- La demande part du navigateur vers Anthropic, avec tout le graphe ou seulement le sous-graphe de la sélection. Rien n'est envoyé avant.
- La clé n'est jamais enregistrée, ni dans le navigateur ni dans la base : il faut la redonner après avoir rechargé la page, ce que fait aussi l'ouverture d'une autre base.
- Les consignes données à chaque demande se modifient dans la fenêtre. Elles restent dans le navigateur.

## Développement

Avec [Bun](https://bun.sh) :

```sh
bun install
bun run dev      # serveur de développement
bun run test     # tests
bun run check    # types
bun run build    # version à publier
```

Le site construit, dans `build`, n'est fait que de fichiers : n'importe quel serveur web peut l'envoyer. S'il n'est pas à la racine du domaine, donnez son dossier : `BASE_PATH=/conceptGraph bun run build`.

Chaque envoi sur la branche `master` de GitHub publie le site sur GitHub Pages, si les types et les tests sont bons (`.github/workflows/site.yml`). Tant que le dépôt est privé, le site est vérifié mais pas publié.

- `src/lib/db` : lecture, conversion et enregistrement de la base (sql.js).
- `src/lib/configurations.ts` : les vues et leurs réglages.
- `src/lib/ai` : les consignes, l'appel à Claude et la lecture de sa réponse.
- `src/routes/canvas/graph` : le dessin (three.js, avec du HTML pour les textes lisibles), les dispositions et la simulation.

`DATABASE_URL` ne sert qu'à `drizzle-kit`, pour inspecter un fichier.

## Sécurité

Une base peut venir de n'importe qui : rien de ce qu'elle contient ne doit s'exécuter.

- L'import refuse les fichiers qui contiennent des triggers ou des vues, et les données incohérentes (`checkDatabase`). Au chargement, les valeurs inattendues sont remplacées (`loadGraph`).
- Le HTML des nœuds Markdown est nettoyé par DOMPurify, avec une liste de balises et d'attributs autorisés (`markdown.ts`).
- Les formules des graphes sont lues par l'application, qui ne connaît que les opérations et les commandes prévues (`plot/formula.ts`). Le dessin est nettoyé lui aussi.
- Les images et les sons d'autres sites ne sont chargés qu'avec l'accord de l'utilisateur (`externalMedia.ts`).
- Une politique CSP, dans `vite.config.ts`, n'autorise que les scripts de l'application, et n'ouvre de connexion que vers elle et Anthropic.
- Les réponses de l'IA sont vérifiées en entier avant d'être appliquées (`ai/proposal.ts`). Si elles contiennent une image ou un son, l'accord pour charger ceux d'autres sites est redemandé.

## Licence

[MIT](LICENSE)
