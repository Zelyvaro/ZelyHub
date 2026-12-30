# ZelyHub

Toutes les applis Zelyvaro sur une page : version web, Windows et Android.

**https://zelyvaro.github.io/ZelyHub/**

- `apps.json` : la liste des applis. Pour en ajouter une, ajouter une ligne, avec sa couleur, et son logo détouré `site/img/symboles/<id>.webp` (512 × 512). `beta` affiche l'étiquette bêta.
- `build.py` : écrit dans la page les liens de la dernière release de chaque appli (`dist/`).
- `site/molecule.js` : la scène 3D (sept billes de verre en Z, WebGL2). `site/accueil.js` : le défilement et les animations.
- `site/hub.js` : rafraîchit ces liens à chaque visite.
- Le site est publié à chaque push et refait toutes les 6 heures.

Police : Outfit, licence SIL Open Font License 1.1 (`site/fonts/OFL-Outfit.txt`).
