# SafeMetric — MVP

Application web de diagnostic de volumétrie informatique pour les commerciaux (personnalisée par défaut aux couleurs d'IXEO).
Stack : React 18 + Vite + Tailwind CSS v3 + Zustand + Supabase, déployée sur Vercel (même socle que ProspectFlow).

## Fonctionnalités

- **Comptes et rôles** : *Commercial* (voit uniquement ses études) et *Administrateur* (voit tout, transfère, supprime, gère les comptes et les tutoriels). Les règles sont appliquées **dans la base** (Row Level Security) et pas seulement dans l'interface.
- **Tableau de bord** : nouvelle étude, recherche par client ou n°, filtres par statut et par commercial (admin), reprise d'une étude à l'étape où elle s'était arrêtée.
- **Identifiant unique** : `IX-AAAA-NNNN` lisible et séquentiel par année, avec un UUID technique. La référence ne peut pas être modifiée.
- **Assistant en 7 étapes** : Client → Postes → Serveurs & stockage → Messagerie & Cloud → Applications → Sauvegardes & évolution → Synthèse.
- **Tableaux dynamiques** : ajout et suppression de lignes, volume total saisi par groupe en Go ou en To, moyennes et totaux calculés automatiquement.
- **Nature de chaque ligne** : *Données métier* (comptées), *Copie/synchro* (non comptée), *Sauvegarde* (comptée à part). Ainsi, une même donnée n'est jamais comptée deux fois.
- **Sauvegarde automatique** des saisies, 0,8 s après la dernière modification.
- **Synthèse** : volume métier, volume physique, volume sauvegardé, taux d'occupation, projections à 3, 5 et 7 ans (`V(n) = V(0) × (1+t)^n`), capacité utile à prévoir avec une réserve configurable, et délai avant saturation.
- **Préconisations techniques sans marque** : générées automatiquement (saturation, absence d'externalisation, ransomware, PST, données dispersées, sauvegarde cloud, etc.). Chacune peut être modifiée, désactivée ou ajoutée à la main.
- **Rapports PDF** : version *client* (2 pages) et version *interne* (avec inventaire détaillé, hypothèses et notes commerciales), générés dans le navigateur.
- **Personnalisation** (*Administration > Personnalisation*) : logo de l'entreprise (fond clair, plus une version pour fond sombre en option), nom de l'entreprise, couleurs primaire, secondaire, d'accent et des textes, titre et accroche de la page de connexion. L'aperçu est en direct ; une fois enregistré, le réglage s'applique à tous les utilisateurs et aux PDF. Le texte posé sur chaque couleur passe automatiquement en blanc ou en noir pour rester lisible.
- **Mot de passe oublié** : lien sur la page de connexion. Un email avec un lien à usage unique n'est envoyé que si l'adresse correspond à un utilisateur **actif** ; la réponse affichée est toujours la même, pour ne pas révéler quelles adresses ont un compte. L'admin peut aussi envoyer le lien depuis la liste des utilisateurs, et chacun peut changer son mot de passe depuis l'en-tête (icône clé). Nécessite un SMTP personnalisé (voir plus bas).
- **Help desk vidéo** : un tutoriel par étape, plus des tutoriels propres à un type de source (ex. « NAS »), qui apparaissent dès que le commercial ajoute ce type. Les vidéos se gèrent dans *Administration > Tutoriels* et acceptent YouTube, Vimeo, un lien embed Stream ou un fichier .mp4.

## Mise en route

### 1. Supabase (nouveau projet)
1. Créer le projet, région **EU (Paris ou Frankfurt)**.
2. *SQL Editor* → exécuter `supabase/migrations/001_init.sql`, puis `supabase/migrations/002_branding.sql` (personnalisation et stockage des logos).
3. *Authentication > Users > Add user* → créer votre compte (cocher *Auto confirm*).
4. *SQL Editor* :
   ```sql
   update public.profiles set role = 'admin' where email = 'votre@email.fr';
   ```
5. *Authentication > Providers > Email* : désactiver **Allow new users to sign up**. Les comptes sont créés uniquement par un administrateur.

### 2. Fonction de création de comptes (bouton « Nouveau compte » de l'admin)
```bash
npx supabase login
npx supabase link --project-ref <ref-du-projet>
npx supabase functions deploy admin-create-user
```
Sans cette fonction, vous pouvez toujours créer les comptes depuis le tableau de bord Supabase. Le profil est créé automatiquement.

### 2 bis. Réinitialisation du mot de passe
1. *SQL Editor* : exécuter `supabase/migrations/003_password_reset.sql`.
2. `npx supabase functions deploy request-password-reset --remote=<ref-du-projet>`
3. *Authentication > Emails > SMTP Settings* : brancher un service d'envoi (le service intégré n'envoie qu'aux membres de l'équipe Supabase, 2 emails/heure).
4. *Authentication > Emails > Templates > Reset Password* : coller `supabase/email-templates/reset-password.html`.
5. *Authentication > URL Configuration > Redirect URLs* : l'adresse de production `https://…/**` et, pour les tests, `http://localhost:5173/**`.

### 3. Local
```bash
cp .env.example .env      # renseigner VITE_SUPABASE_URL et VITE_SUPABASE_ANON_KEY (Settings > API)
npm install
npm run dev
npm test                  # tests du moteur de calcul
```

### 4. GitHub + Vercel
Pousser le dépôt (ex. `IXEO-SAS/it-data-audit`), l'importer dans Vercel (preset Vite) et ajouter les deux variables `VITE_SUPABASE_*`. Le fichier `vercel.json` gère les routes de l'application.

## Personnalisation
- **Logo de l'entreprise, couleurs, textes de connexion** : depuis l'application, *Administration > Personnalisation*.
- **Valeurs par défaut** (charte IXEO) : `src/lib/branding.js` (`DEFAULT_BRANDING`) et `public/company-logo*.png`.
- **Logo du programme** : `public/safemetric.png` et `public/safemetric-white.png` (version pour fond sombre).
- **Listes déroulantes et colonnes** : `src/lib/categories.js`.
- **Scénarios de croissance** : `src/lib/calc.js`.
- **Règles de préconisation** : `src/lib/recommendations.js`.

## Structure
```
supabase/migrations/001_init.sql     schéma, RLS, triggers, tutoriels de départ
supabase/functions/admin-create-user création de comptes (clé service_role côté serveur)
src/lib/calc.js                      moteur de calcul (testé : calc.test.js)
src/lib/recommendations.js           règles de préconisation
src/lib/categories.js                configuration des tableaux dynamiques
src/lib/pdf.js                       rapports client / interne
src/lib/branding.js                  couleurs, contrastes, choix des logos
supabase/migrations/002_branding.sql réglages de personnalisation + stockage des logos
src/store/                           état (auth, étude + autosave)
src/pages/                           tableau de bord, assistant, étapes, administration
```

## Hors MVP (pistes)
Association des préconisations au catalogue IXEO (NAS, BEEMO, Microsoft 365, OpenBee…), import Excel, historique des rapports générés, comparaison d'audits successifs d'un même client, collecte automatique.
