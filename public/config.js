/* Configuration de l'appli : le seul fichier à modifier pour la brancher sur un autre serveur.
   supabaseUrl / supabaseKey : Supabase → Project Settings → API (URL du projet et clé « publishable », publique par nature).
   vapidPublicKey : clé publique des notifications web (npx web-push generate-vapid-keys ; la privée reste sur le serveur).
   appUrl : adresse publique de l'appli, utilisée dans les liens d'ami partagés.
   ⚠️ Valeurs actuelles = serveur de Nobbo (l'équipe d'origine). À remplacer par ton projet Supabase avant de faire tester. */
'use strict';
window.GRIMPE_CONFIG = Object.freeze({
  supabaseUrl: 'https://dfquvsdneiunsuhvkmms.supabase.co',
  supabaseKey: 'sb_publishable_gH8dtVF7VWyxHyOg_CvGjA_-Zb6oCbw',
  vapidPublicKey: 'BPK0ZQKwXo8-2H_o202raf_jSL41ch2QdmFJ2L5We2PZvoc_af02QLabKG5Usy18vPKo20U-BDw3iHqkp9GShzI',
  appUrl: 'https://lqkoye.github.io/grimpe.app',
});
