# Wishlist Famille — reprise du projet

Le dépôt [Oscar-Metten/wishlist-famille](https://github.com/Oscar-Metten/wishlist-famille) et son historique sur `main` font référence. Le projet dérive de Reggio-Digital/wishlist sous licence MIT. Conserver la licence et les données existantes.

## Architecture

- Next.js App Router, React, TypeScript strict et Tailwind CSS. Les pages de `app/` couvrent l’accueil, les listes par adresse, le verrou familial et l’administration. Les composants partagés résident dans `components/`. Le client `lib/api.ts` appelle les routes de `app/api/`.
- Le même processus Node.js sert l’interface et les API. Le Dockerfile produit une application Next.js autonome. Le point d’entrée exécute le service avec les UID et GID configurés.
- Drizzle ORM et better-sqlite3 utilisent `DATA_DIR/db/wishlist.db` avec journal WAL et clés étrangères activées. Par défaut, `DATA_DIR` correspond à `./data`. Les fichiers importés sont dans `uploads/` et la clé de session générée dans `family-session-secret` sauf si `SECRET` est fourni.
- `instrumentation.ts` initialise la base au démarrage. `lib/db/index.ts` crée les tables absentes et inspecte les colonnes avant les ajouts SQL. Il n’existe pas de suite de migrations numérotées. Garder ce code cohérent avec les types et les relations de `lib/db/schema.ts`.
- Les tables sont `users`, `wishlists`, `wishlist_items`, `settings` et `contributions`. Au premier démarrage sans compte, la création de l’administrateur rattache les listes sans propriétaire à ce compte. Les démarrages suivants préservent les identifiants. Le script historique `lib/db/seed.ts` ne s’exécute pas automatiquement.

## Comportements à préserver

- Interface française et EUR par défaut. Conserver les devises existantes. Un cadeau peut proposer plusieurs liens marchands. L’import extrait les métadonnées et le JSON-LD sans écraser les champs déjà saisis.
- `lib/server.ts` centralise les droits et la validation. Chaque membre gère ses listes. L’administrateur gère les comptes et les réglages sans droit implicite sur les listes privées des autres. Le verrou familial facultatif est vérifié côté serveur.
- `lib/auth/` utilise scrypt, des cookies de session HttpOnly et des JWT vérifiés avec la version du compte. Un changement de mot de passe invalide les sessions précédentes. `proxy.ts` contrôle l’origine des mutations sur les API et les fichiers.
- Une réservation sans compte reste masquée au propriétaire connecté. Un visiteur anonyme peut voir les réservations d’une liste partagée. Seul le navigateur détenant la preuve privée peut annuler la sienne.
- Le mode `contribution` concerne les cadeaux déjà achetés. Les déclarations sont stockées en centimes et plafonnées dans une transaction immédiate. Le propriétaire voit le total et le reste à financer. Le remboursement se fait hors application. Le rappel ICS est produit par `lib/reminder.ts`.
- `app/uploads/` contrôle les accès et convertit les fichiers avec Sharp en WebP. Limites de 5 Mo par fichier et 10 photos par cadeau. La galerie JSON `image_urls` conserve l’ordre. `lib/item-images.ts` relit l’ancienne photo `images` si la galerie est vide.
- `lib/scraping/service.ts` limite les destinations, la durée et le volume des imports HTTP(S). Garder la validation de toutes les réponses DNS, la connexion à l’adresse validée et le contrôle de chaque redirection.

## Référence vérifiée le 28 décembre 2026

Sur `8c15382`, le lockfile installe notamment Next.js 16.4.6, React 19.3.1, Drizzle 0.45.4 et better-sqlite3 12.11.1. Le manifeste autorise Node.js à partir de 22.8.0. Docker et les workflows utilisent Node.js 24 et le projet fixe pnpm à 11.25.0.

- Avec Node.js 24.24.0, les 18 tests passent, le typage et le build Webpack réussissent. Les tests de `tests/` utilisent des données temporaires et simulent les requêtes HTTP marchandes.
- Vérification complémentaire sur données fictives avec le schéma de `ee884cc` et deux démarrages successifs. Le propriétaire, le prix en USD, la photo unique et la réservation ont été contrôlés ainsi que l’intégrité SQLite et les clés étrangères.
- Hors workflow CI, `pnpm lint` signale 46 erreurs et 25 avertissements préexistants, principalement liés aux types `any`, aux règles React et à la navigation.

## Mode anniversaire et utilisation sur mobile

- Le réglage facultatif `settings.birthdayUserIds` contient un tableau JSON d’identifiants. Une clé absente ou un tableau vide désactive le mode. Aucune migration, date de naissance ou tâche planifiée. Chaque instance conserve sa propre sélection.
- `GET /api/users` permet à l’admin de lire la sélection et le nombre de listes partagées par compte. `PUT /api/settings` valide les comptes et déduplique la sélection. Les réglages publics ne contiennent pas ces identifiants.
- Après vérification du verrou familial, `GET /api/public/wishlists` applique le filtre aux seules listes partagées et renvoie le booléen `birthdayMode`. L’accueil déduit les prénoms des listes visibles. Le filtre laisse les liens directs et les droits des propriétaires inchangés.
- Les réglages sont repliables. Sur mobile, les commandes des listes et cadeaux passent sous leur contenu. Le bouton de partage vise l’accueil depuis l’administration et la liste courante depuis sa page publique.
- Les tests ajoutés dans `tests/famille.test.ts` couvrent les droits, la sélection multiple, le verrou familial, les listes privées, les liens directs et la désactivation. Pour les évolutions suivantes, vérifier aussi ces parcours en petit écran avec des données fictives.

## Prochaine évolution

1. Vérifier `git status`, la branche, les remotes et le travail local avant toute synchronisation. Lire `AGENTS.md` et les guides Next.js installés pertinents. Attendre la demande fonctionnelle et ouvrir une branche dédiée.
2. Suivre le [README](README.md) avec des données fictives dans un répertoire isolé. Pour choisir un port différent de 3000, définir `APP_ORIGIN` dans la configuration locale du serveur et lancer par exemple `pnpm exec next dev -H 127.0.0.1 -p 33187`. Les tests d’origine attendent l’adresse par défaut, donc ne pas exporter cette surcharge vers `pnpm test`.
3. Vérifier les droits, la compatibilité des données et l’affichage sur ordinateur et iPhone. Exécuter `pnpm test`, `pnpm typecheck`, `pnpm build` et les contrôles ciblés. Actualiser ce contexte avec les décisions prises.
4. Résumer les résultats et créer un commit local. Attendre la validation avant tout push et toute pull request vers `main`. Aucun push forcé. Aucune suppression de branche sans accord.
5. Garder les secrets, configurations privées, bases et données familiales hors Git. Les instances de production ont des volumes distincts. Vérifier la cible à chaque intervention et suivre [DEPLOYMENT.md](DEPLOYMENT.md). Un déploiement ou redémarrage nécessite une validation explicite.

## Archivage des cadeaux reçus

La colonne nullable `wishlist_items.claim_event_date` est ajoutée au démarrage par une migration transactionnelle. Lors de son ajout, les réservations existantes sont associées à Noël 2026. Aucune autre réservation n’est modifiée lors des démarrages suivants. La date n’est pas incluse dans les réponses publiques des cadeaux.

En mode anniversaire, l’administrateur définit une date par compte dans `settings.birthdayDates`. À la réservation, la date active et non passée du propriétaire est copiée dans le cadeau. Si elle manque ou est passée, la date reste indéterminée et l’archivage administrateur demeure bloqué. Hors mode anniversaire, la date est celle du prochain Noël. Désactiver le mode ou modifier une date ne change pas les réservations déjà enregistrées.

`GET/POST /api/admin/archives` exige une session administrateur et ne traite que les réservations des listes partagées, après cinq jours calendaires en heure de Paris. L’action est transactionnelle et conserve les données du cadeau. Les participations financières ne sont pas concernées. Les propriétaires peuvent consulter les archives de leurs listes et restaurer un cadeau. Une restauration conserve sa réservation.

Avant déploiement, vérifier la sauvegarde complète, la migration sur copie et les accès comme indiqué dans DEPLOYMENT.md. Les deux instances ont des bases indépendantes.
