# Wishlist Famille

Version familiale française de [Reggio-Digital/wishlist](https://github.com/Reggio-Digital/wishlist), sous licence MIT. Le projet d’origine et sa licence sont conservés.

- Une page d’accueil commune et une ou plusieurs listes par personne.
- Comptes personnels : chacun gère uniquement ses propres listes et cadeaux.
- Administration des comptes : création d’un membre avec sa première liste privée, réinitialisation des mots de passe. Chaque membre peut changer le sien.
- Galerie de 10 photos par cadeau, par lien, import multiple ou collage. Les fichiers sont limités à 5 Mo chacun et convertis en WebP.
- Pour un cadeau déjà acheté, les proches peuvent déclarer une participation et consulter le reste à financer. Le lien de remboursement et le rappel calendrier ICS sont facultatifs. Le site ne traite aucun paiement.
- Prix indicatif en euros par défaut, format français, plusieurs liens de boutiques par cadeau.
- Import depuis un lien : titre, description, image, prix et devise quand la boutique les fournit. Vérification avant enregistrement ; les champs déjà saisis sont conservés.
- Réservation sans compte. Seul le navigateur qui a réservé peut annuler grâce à un cookie privé ; aucune preuve de réservation n’est exposée par les API.
- Réservations masquées au propriétaire connecté. Un propriétaire peut toujours découvrir les réservations en visitant anonymement sa propre liste : ce n’est pas une protection contre une recherche volontaire.
- Option de mot de passe familial pour l’accès des visiteurs, contrôlée côté serveur.

## Mode anniversaire

Dans **Mon espace → Mode anniversaire → Configurer**, l’administrateur coche une ou plusieurs personnes, vérifie le nombre de listes à afficher puis choisit **Activer le mode anniversaire**. L’accueil souhaite un joyeux anniversaire aux personnes qui ont une liste partagée et affiche uniquement leurs listes partagées. Si aucune liste de la sélection n’est partagée, l’administration prévient que l’accueil sera vide.

Le bouton **Partager** de l’administration envoie le lien de l’accueil. Sur une liste, il envoie son lien direct. Les liens directs des autres listes partagées continuent à fonctionner avec les mêmes conditions d’accès. Les listes privées restent privées.

La sélection reste active jusqu’à sa modification manuelle. Pour retrouver toutes les listes partagées, choisir **Modifier → Désactiver le mode anniversaire**. Aucune date de naissance n’est nécessaire.

## Installation avec Docker Compose

1. Copier `.env.example` vers `.env`.
2. Remplir `ADMIN_PASSWORD` (12 caractères minimum) et `APP_ORIGIN`, l’adresse exacte ouverte dans le navigateur.
3. Lancer `docker compose up -d --build`.
4. Ouvrir `http://localhost:3187/admin/login` si vous conservez le port par défaut.
5. Se connecter, créer les comptes dans « Comptes de la famille » et transmettre les identifiants directement aux personnes concernées.
6. Chacun remplit sa liste puis coche « Partagée ». Les listes privées ne sont visibles que de leur propriétaire.

Le compte administrateur peut créer les membres et modifier les réglages du site ; il n’obtient pas automatiquement l’accès aux listes privées des autres. Pour ses propres cadeaux, il utilise ses propres listes.

Le mot de passe d’environnement initialise le tout premier compte. Après cela, les changements se font dans l’application. Modifier `.env` ne remplace pas le mot de passe d’un compte existant.

Les données et la clé de session sont conservées dans `data/`. Ce dossier et `.env` sont exclus de Git. Ne jamais partager une archive de `data/` avec le code. Pour une sauvegarde cohérente, arrêter le conteneur, copier tout `data/`, puis le redémarrer. Un retour vers la version d’origine nécessite la restauration de la sauvegarde antérieure à la migration.

## Accès depuis le homelab

Voir [DEPLOYMENT.md](DEPLOYMENT.md). Le fichier Compose construit votre version locale ; il ne télécharge pas l’image d’origine qui ne contient pas ces modifications. Pour une publication sur Internet, utiliser HTTPS et définir `APP_ORIGIN` sur l’URL publique. Configurer aussi la limite des requêtes du reverse proxy (6 Mo suffisent pour les photos). Les visiteurs ne doivent jamais avoir accès au dossier `data/`.

## Développement

Utiliser Node.js 24 et pnpm 11.25.0 comme en intégration continue. Voir [PROJECT_CONTEXT.md](PROJECT_CONTEXT.md) pour reprendre le développement.

```sh
corepack enable
corepack prepare pnpm@11.25.0 --activate
pnpm install --frozen-lockfile
# Définir les variables du premier compte dans .env.local (hors Git)
# Pour le développement : APP_ORIGIN=http://localhost:3000
pnpm dev
pnpm test
pnpm typecheck
pnpm build
```

L’import est fondé sur les données produit JSON-LD et les métadonnées publiques des pages. Il ne garantit ni le prix en direct ni le stock et ne contourne pas les CAPTCHA. Une fiche partielle reste modifiable manuellement. Les requêtes d’import ne peuvent pas atteindre les adresses locales, privées, de métadonnées cloud ou les ports non standard ; chaque redirection est vérifiée et la résolution DNS validée est utilisée pour la connexion.

Les fichiers `public/images/` viennent du projet d’origine et ne sont pas insérés dans les nouvelles listes. Aucun exemple de cadeau ou compte de test n’est ajouté dans l’installation familiale.

## Vérifications

Les tests couvrent les prix français, l’extraction produit, les adresses refusées, les comptes, les droits d’accès aux listes et cadeaux, les images, les réservations concurrentes, les preuves d’annulation, le mot de passe familial, l’invalidation des sessions et les origines de requêtes. Les tests utilisent un dossier temporaire indépendant.

## GitHub

La branche de référence est `main` sur [Oscar-Metten/wishlist-famille](https://github.com/Oscar-Metten/wishlist-famille). Préparer chaque évolution sur une branche dédiée, puis attendre la validation avant de la pousser et d’ouvrir une pull request vers `main`. Le workflow « Vérifications » exécute les tests, le contrôle TypeScript et la construction. La publication d’une image sur GHCR est **manuelle** via le workflow dédié.

## Cadeaux reçus et archivés

L’administrateur peut ouvrir **Cadeaux reçus** dans son espace et sélectionner les cadeaux réservés à archiver. Le menu montre uniquement les listes partagées et attend cinq jours après l’événement. Les anciennes réservations sont associées à Noël 2026 et deviennent disponibles le 30 décembre 2026, à l’heure de Paris.

Pour les prochaines réservations en mode anniversaire, renseigner la date de chaque personne dans **Mode anniversaire** avant la réservation. Cette date est conservée avec la réservation. Une date absente ou déjà passée au moment de la réservation laisse le cadeau protégé et exclu du menu d’archivage. Hors mode anniversaire, la réservation est associée au prochain Noël. Les participations aux cadeaux déjà achetés ne sont pas incluses dans ce menu.

Chaque propriétaire retrouve ses cadeaux archivés dans sa liste et peut les remettre dans la liste active. Les photos et les informations du cadeau restent conservées. La remise en liste conserve la réservation existante.
