# Structure de l'appli

L'appli reste du JavaScript sans framework : les scripts de `public/` sont chargés dans l'ordre par `index.html` et partagent leurs fonctions. Les écrans sont maintenant chacun dans leur fichier, et la charte graphique part d'un seul fichier de tokens.

## Où se trouve quoi

| Dossier ou fichier | Contenu |
| --- | --- |
| `public/config.js` | Adresse du serveur, clés publiques, adresse de l'appli |
| `public/css/tokens.css` | **Charte** : polices, tailles de texte, arrondis, espacements, durées et courbes d'animation |
| `public/css/composants.css` | Composants ajoutés depuis la reprise (choix de cotation, cotation max…) |
| `public/css/mouvement.css` | Transitions entre écrans, fenêtres, retour au toucher ; tout est coupé si le téléphone demande moins d'animations |
| `public/css/app.css`, `gobi.css`, `lilas.css`, `verre.css`, `forme.css` | Styles hérités de Nobbo, et les couleurs des thèmes clair, sombre et lilas ; à remplacer au fil de la refonte |
| `public/js/ecrans/` | Un fichier par écran ou groupe d'écrans (voir ci-dessous) |
| `public/js/cotations.js` | Systèmes de cotation : couleurs, Fontainebleau, échelle V |
| `public/js/natif.js` | Ce qui est propre à l'appli Android |
| `public/js/*.js` | Le reste, hérité de Nobbo : actions, stats, bilans, amis, messagerie, défis… |

### Écrans (`public/js/ecrans/`)

| Fichier | Écrans |
| --- | --- |
| `navigation.js` | Barre du bas |
| `grimpeurs.js` | Profil à créer |
| `guide.js` | Guide : sécurité, vocabulaire, score |
| `reglages.js` | Réglages |
| `compte.js` | Connexion, synchro, bandeau réseau |
| `seance.js` | Nouvelle séance (choix de la cotation) et écran de séance |
| `recap.js` | Analyse et récapitulatif de séance |
| `profil.js` | Profil et stats |
| `navigation-pages.js` | Table des écrans, navigation et sens des transitions (`slideDir`) |
| `glisser.js` | Gestes : glisser entre onglets, retour depuis le bord |
| `rendu.js` | Dessin de l'écran, barre du bas, clavier |

## Changer la charte

- **Polices** : déposer les fichiers dans `public/fonts/`, ajouter un `@font-face` dans `css/tokens.css`, puis changer `--font-text` (texte) et `--font-display` (titres, logo).
- **Animations** : durées et courbes dans `css/tokens.css` (`--dur-*`, `--ease-*`) ; le sens de chaque transition se décide dans `slideDir`.
- **Couleurs** : encore dans les thèmes hérités (`gobi.css`, `lilas.css`) ; elles passeront dans `tokens.css` avec la nouvelle charte.

## Cotations

Chaque séance a un système (`s.sys`) : `couleurs` (par défaut, celles de Nobbo), `font` (3 à 9A) ou `v` (VB à V17). Chaque bloc coté garde sa cotation (`e.g`) et reçoit une bande de couleur (`e.lv`, de jaune à noir) pour les stats, badges et défis existants.

- Les cotations se ramènent à un indice commun, l'indice Fontainebleau. L'échelle V y est convertie par la table de correspondance usuelle (V3 ≈ 6A/6A+, V6 ≈ 7A, V10 ≈ 7C+…).
- Points d'un bloc : même barème que les couleurs, en comptant 2 crans Fontainebleau pour une couleur (6A → 6B). Un bloc à son max vaut 300 points, une couleur au-dessus 600.
- Chaque grimpeur a une cotation max par système (`profil.gmax`), réglable pendant la séance ; elle part de son niveau couleur.
- Bandes de couleur : jaune 3 à 4A+, vert 4B à 4C+, bleu 5A à 5B+, violet 5C à 6A+, rouge 6B à 6C+, blanc 7A à 7B+, noir 7C et plus.

## Tests

`npm test` lance l'appli en mode démo dans Chromium et vérifie le moteur de points et de score (comparé à `tests/score-reference.json`), les cotations, le bouton retour et l'export CSV. GitHub les relance à chaque mise à jour.
