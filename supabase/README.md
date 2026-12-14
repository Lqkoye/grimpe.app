# Serveur Supabase (reconstruit)

Les fichiers SQL d'origine de Nobbo n'étaient pas disponibles. Ce schéma a été **reconstruit le 14 décembre 2026 à partir du code de l'appli** : chaque table, colonne et fonction (`rpc/…`) que `public/` appelle existe ici, avec les règles d'accès que décrivent les commentaires du code. Il passe les 54 scénarios de `tests/10_scenarios.sql` sur PostgreSQL 16.

C'est une reconstruction, pas une copie : les détails internes (limites, textes des notifications, calcul des compteurs) sont des choix raisonnables, pas forcément ceux de l'équipe d'origine. Si l'équipe partage ses fichiers SQL, les comparer avant la mise en production.

## Contenu

| Fichier | Contenu |
| --- | --- |
| `migrations/…0100_base_et_comptes.sql` | Rôles admin et équipe, comptes et code ami, amitiés, blocages, état synchronisé (`user_state`) et son historique |
| `migrations/…0200_amis_et_fil.sql` | Demandes d'ami, recherche, séances publiées, bravos, commentaires, séances envoyées, invitations, signalements |
| `migrations/…0300_messagerie.sql` | Messages privés et de groupe, groupes publics, réactions, présence (`ping`) |
| `migrations/…0400_agenda_et_defis.sql` | Séances prévues, calendrier, défis (course, premier à, ensemble) |
| `migrations/…0500_direct_communaute_photos.sql` | Séance partagée en direct, salles et publications, seau de photos |
| `migrations/…0600_notifications.sql` | Abonnements, préférences, file d'envoi, déclencheurs, rappels du week-end |
| `migrations/…0700_admin_et_sante.sql` | Bugs, erreurs remontées, santé de l'appli, équipe, certifications, suppression de compte |
| `migrations/…0800_taches_et_droits.sql` | Tâches planifiées (pg_cron), ménage de nuit, droits d'exécution |
| `functions/push` | Envoi des notifications : Web Push, Android (Firebase) et iPhone (APNs) |
| `functions/ics` | Calendrier des séances prévues (abonnement Agenda / Google Agenda) |
| `tests/` | Imitation de Supabase pour un Postgres nu, et scénarios de bout en bout |

## Mise en route

1. Créer un projet sur [supabase.com](https://supabase.com) (région Europe) et installer la [CLI Supabase](https://supabase.com/docs/guides/cli).
2. Depuis la racine du dépôt :
   ```bash
   supabase link --project-ref <ref-du-projet>
   supabase db push
   ```
3. Notifications : générer des clés VAPID (`npx web-push generate-vapid-keys`), puis :
   ```bash
   supabase secrets set VAPID_PUBLIC_KEY=… VAPID_PRIVATE_KEY=… VAPID_SUBJECT=mailto:toi@exemple.fr
   supabase functions deploy push
   supabase functions deploy ics
   ```
4. Dans le SQL Editor, donner à la base de quoi appeler la fonction `push` :
   ```sql
   select vault.create_secret('https://<ref-du-projet>.supabase.co', 'project_url');
   select vault.create_secret('<clé service_role>', 'service_role_key');
   ```
5. Dans Authentication → Providers → Email : garder la connexion par code (OTP à 6 chiffres) et adapter le modèle d'e-mail pour afficher `{{ .Token }}`.
6. Te nommer admin (SQL Editor, après t'être connecté une fois dans l'appli) :
   ```sql
   insert into public.user_roles (user_id, role)
   select id, 'admin' from auth.users where email = 'ton@adresse.fr';
   ```
7. Brancher l'appli sur ton projet. Remplacer l'adresse et la clé publique de Nobbo (`dfquvsdneiunsuhvkmms`, `sb_publishable_gH8d…`) à 3 endroits : `public/nobo-sync.js`, `public/nobo-errors.js` et la règle `Content-Security-Policy` de `public/index.html`. Mettre aussi ta clé VAPID publique dans `public/nobo-push.js`.

## Tester sans Supabase

Avec un PostgreSQL 16 local :

```bash
createdb grimpe_test
psql -d grimpe_test -f supabase/tests/00_stub_supabase.sql
for f in supabase/migrations/*.sql; do psql -d grimpe_test -v ON_ERROR_STOP=1 -f "$f"; done
psql -d grimpe_test -v ON_ERROR_STOP=1 -f supabase/tests/10_scenarios.sql
```

Chaque ligne `ok · …` est un scénario réussi ; le premier échec arrête tout.

## À savoir

- **Android natif** : dans une appli Capacitor, le Web Push ne marche pas. Il faudra le module `@capacitor/push-notifications` avec Firebase, et enregistrer le jeton sous `fcm:<jeton>` (aujourd'hui `nobo-push.js` écrit `apns:<jeton>`, prévu pour l'iPhone). La fonction `push` sait déjà envoyer aux deux.
- **Non repris** : les fonctions `pass` (carte de salle dans Apple Cartes) et `apple` (révocation de Sign in with Apple), propres à l'iPhone.
- **Photos** : seau privé `photos` (profil `a/`, projets `p/`, messages `m/`, logos `g/`, affiches `e/`). Les anciennes tables `account_photos`, `project_photos` et `message_photos` existent seulement pour que l'appli ne tombe pas en erreur.
- **Messages** : effacés au bout de 60 jours par le ménage de nuit, comme l'appli le suppose.
