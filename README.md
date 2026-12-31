# Base de données

La base est un fichier SQLite de l'utilisateur ; le serveur n'envoie que l'application.

- `Importer` ouvre un fichier `.db` de l'ordinateur et en garde une copie dans le navigateur (IndexedDB).
- Tout est enregistré automatiquement dans cette copie, pas dans le fichier d'origine : le contenu et les réglages après chaque modification, les positions toutes les 5 secondes si elles ont changé.
- `Exporter` télécharge cette copie.
- Les fichiers dont les classes sont écrites en CSS sont convertis à l'import : seuls les couleurs et la bordure sont gardés.

## Sécurité

Une base peut venir de n'importe qui : rien de ce qu'elle contient ne doit s'exécuter.

- L'import refuse les fichiers de plus de 100 Mo, ceux qui contiennent des triggers ou des vues, et les données incohérentes (`checkDatabase`). Au chargement, les valeurs inattendues sont remplacées (`loadGraph`).
- Le HTML des nœuds Markdown est nettoyé par DOMPurify, avec une liste de balises et d'attributs autorisés (`markdown.ts`).
- Les images et les sons d'autres sites ne sont chargés qu'avec l'accord de l'utilisateur (`externalMedia.ts`).
- Une politique CSP, dans `vite.config.ts`, n'autorise que les scripts de l'application.

`DATABASE_URL` ne sert plus qu'à `drizzle-kit`, pour inspecter un fichier.

GTODO

- empêcher deux instances d'un site de push des données différentes, mettre à jour les données du deuxièmes lorsque le premier change
- verify db operation before performing all operation to avoid incoherant db
- i was able to have links with nodes deleted, why ?
    - appened when suppressing a node with 3 links
    - need to log pendingModifStorer action
    - add node - modify it - remove it - doesn't remove links ??
- why data has to be in global
- color selected node links
- allow multiple class
- make editing node use reference instead of creating new node
- Md code overflow
- Md array
- allow other color than R G B
- fold lower lvl
- don't crash if save didnt work for network reason or other
- make links force customizable
- centralize all local data modif and graph update (no call to global.conceptGraph.doStuff and pendingModifStorer.doStuff everywhere)
- add add and remove class
- prevent using same name for class
- allow reordering of class
- renaming class more easily
- make type enum from schema exported in Editor
- remove global where it's not needed
- modify counter ( why it work ?)
- add two node, modify first than modify second open editor with data from first node
- save on ctrl S
- make element class update more cleanly (not loop throught all possibility to remove class)
    - data to make an element should be store somewhere, element should be updated without rebuild, but
- use composite primaryKey in links
- use index for name in classes ? https://orm.drizzle.team/docs/indexes-constraints#indexes
- typescript everything
- think about 2D
- make node spawn in front of camera view
- make better double click on node
    - clicking on new target shouldn't open editing menu
- merge default value in db and code for addNode
- deselect on click outside
- clicking outside search disable dragToLook
- make image update on editing
- video
- ctrl-F
