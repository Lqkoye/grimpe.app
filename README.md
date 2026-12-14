# grimpe.app

Appli de suivi de séances d'escalade (bloc), construite sur la base de **Nobbo** (v202), le projet mené avec des amis de la salle et utilisé avec leur accord. Objectif : une version plus poussée, disponible sur Android.

<p>
<img src="docs/captures/01-fil.png" width="160" alt="Fil">
<img src="docs/captures/02-seance.png" width="160" alt="Séance">
<img src="docs/captures/03-recap.png" width="160" alt="Récapitulatif">
<img src="docs/captures/04-profil.png" width="160" alt="Profil">
<img src="docs/captures/05-stats.png" width="160" alt="Stats">
</p>

## Contenu

| Dossier | Ce qu'il contient |
| --- | --- |
| `public/` | L'appli web (PWA) : `index.html`, 26 scripts en JavaScript sans framework, CSS, polices, images (badges, prises, mascotte Gobi), service worker |
| `supabase/` | Le serveur : schéma de la base reconstruit, fonctions serveur (notifications, calendrier), tests |
| `docs/` | Captures d'écran |

## Lancer l'appli en local

Avec des données de démonstration, sans compte ni serveur :

```bash
cd public
python -m http.server 8765
```

Puis ouvrir <http://localhost:8765/?demo=1>.

## État

- `public/` est la version en ligne de Nobbo du 14 décembre 2026, récupérée telle quelle. Elle pointe encore vers le serveur Supabase de Nobbo : à remplacer par le tien avant tout usage réel (voir `supabase/README.md`).
- Le serveur d'origine n'était pas disponible : il a été reconstruit à partir du code de l'appli. Mise en route et limites : [`supabase/README.md`](supabase/README.md).
