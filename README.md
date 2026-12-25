# ZelyHub

Toutes les applis Zelyvaro sur une page : version web, Windows et Android.

**https://zelyvaro.github.io/ZelyHub/**

- `apps.json` : la liste des applis. Pour en ajouter une, ajouter une ligne, son logo `site/img/<id>.webp` (256 × 256) et sa couleur dans `site/style.css`.
- `build.py` : écrit dans la page les liens de la dernière release de chaque appli (`dist/`).
- `site/hub.js` : rafraîchit ces liens à chaque visite.
- Le site est publié à chaque push et refait toutes les 6 heures.

Police : Outfit, licence SIL Open Font License 1.1 (`site/fonts/OFL-Outfit.txt`).
