# Appli Android

L'appli Android est l'appli web de `public/` emballée avec [Capacitor](https://capacitorjs.com) : le même code, plus quelques modules natifs (bouton retour, partage de fichiers, notifications, vibrations, barre d'état).

## Installer la version de test sur un téléphone

À chaque mise à jour de `main`, GitHub construit l'appli et la publie dans la version « test » du dépôt :

<https://github.com/Lqkoye/grimpe.app/releases/download/test/grimpe-test.apk>

Ouvrir ce lien sur le téléphone Android, télécharger le fichier, l'ouvrir, et autoriser l'installation depuis le navigateur quand Android le demande. Les mises à jour s'installent par-dessus.

## Ce qui est propre à Android

| Fichier | Rôle |
| --- | --- |
| `capacitor.config.json` | Identifiant de l'appli (`io.github.lqkoye.grimpe`, définitif une fois sur le Play Store), nom affiché |
| `android/` | Projet Android généré par Capacitor ; les fichiers web y sont recopiés par `npx cap sync android` |
| `public/js/natif.js` | Bouton retour, partage de fichiers (sauvegarde, export CSV, images) par la feuille de partage d'Android |
| `public/nobo-push.js` | Jeton de notification enregistré sous `fcm:<jeton>` sur Android, `apns:<jeton>` sur iPhone |
| `.github/workflows/android.yml` | Construction de l'.apk à chaque mise à jour |

## Notifications

Elles passent par Firebase Cloud Messaging :

1. Créer un projet sur [Firebase](https://console.firebase.google.com), y ajouter une appli Android avec l'identifiant `io.github.lqkoye.grimpe`, télécharger `google-services.json`.
2. Dans le dépôt GitHub : Settings → Secrets and variables → Actions → New repository secret, nom `GOOGLE_SERVICES_JSON`, valeur = le contenu du fichier.
3. Côté serveur : Firebase → Paramètres du projet → Comptes de service → Générer une clé privée, puis `supabase secrets set FCM_SERVICE_ACCOUNT="$(cat cle.json)"`.

## Travailler en local

Il faut Node 24, Java 21 et Android Studio.

```bash
npm install
npx cap sync android
npx cap open android
```

## Encore à faire

- Icône et écran de démarrage à ton image (aujourd'hui ceux de Capacitor par défaut).
- Pages légales (`cgu`, `confidentialite`, `mentions-legales`, `aide`) : les liens existent dans l'appli mais les pages ne sont pas dans le dépôt. La politique de confidentialité est obligatoire pour le Play Store.
- Vérifier sur un vrai téléphone l'affichage sous la barre d'état et la barre de navigation.
