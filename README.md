# Health

App personnelle de suivi santé, entraînement et nutrition, installable sur iPhone
(Safari → Partager → « Sur l'écran d'accueil »).

- Le code de l'app est ici (dépôt public, publié avec GitHub Pages).
- **Aucune donnée personnelle n'est dans ce dépôt.** Les données sont dans le dépôt
  privé `Health-data` (fichier `data.json`), lu et écrit par l'app avec une clé
  d'accès qui reste sur le téléphone.

Structure : `index.html`, `css/`, `js/engine.js` (stockage local + synchronisation
GitHub), `js/app.js` (calculs, graphiques, tableaux), `js/forms.js` (saisies),
`js/dictee.js` (dictée), `sw.js` (ouverture hors ligne).

D3 v7.9.0 (licence ISC, voir `js/d3-LICENSE.txt`).
