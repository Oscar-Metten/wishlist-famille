# Déploiement dans le homelab

Les commandes ci-dessous concernent le fichier Compose fourni avec le dépôt. Il monte `./data` dans `/app/data` pour le service `app`. Une installation existante peut utiliser une autre configuration Compose et des volumes Docker nommés. Avant toute intervention, identifier le LXC actif, le projet Compose, le service, l’image et le montage réel de `/app/data`. Un ancien LXC peut encore contenir un volume du même nom. Ne pas démarrer une ancienne instance pour faire cette vérification.

## Avant le premier démarrage

- Conserver le code et la configuration dans un dossier dédié.
- Copier `.env.example` en `.env`, choisir le premier mot de passe administrateur et l’adresse d’accès `APP_ORIGIN`.
- En accès local direct : `BIND_ADDRESS=0.0.0.0`, `APP_ORIGIN=http://ADRESSE_DU_SERVEUR:3187`.
- Derrière un reverse proxy : choisir un nom de domaine HTTPS et transmettre `Host` et `X-Forwarded-Proto: https`. Ne pas exposer un accès HTTP public en parallèle.
- Si le proxy est lui-même un conteneur, le joindre au même réseau Docker et le diriger vers `app:3000` ; adapter le nom de réseau et les ports au homelab. Le fichier fourni ne choisit aucun réseau existant à votre place.
- Limiter les corps de requête à environ 6 Mo et appliquer une limitation des tentatives de connexion sur `/api/auth/login` et `/api/lock` au niveau du proxy si le service est public.

## Démarrage

```sh
docker compose up -d --build
docker compose logs --tail=100 app
```

Ouvrir `/admin/login`. Créer les comptes de la famille dans l’administration. Chaque nouveau compte dispose immédiatement d’une première liste **privée**, qu’il peut compléter puis partager.

Aucun courriel n’est envoyé automatiquement. Les identifiants sont transmis personnellement. Il n’y a pas d’inscription publique, de récupération par courriel ou d’intégration Google/GitHub.

## Mise à jour et restauration

1. Présenter le périmètre, la migration prévue et le plan de restauration. Attendre la validation avant tout arrêt ou déploiement. Relever la référence immuable de l’image en cours et la conserver.
2. Suspendre les écritures en arrêtant uniquement le service concerné. Sauvegarder tout le contenu du montage `/app/data`, y compris les fichiers SQLite annexes, les photos et la clé de session. Conserver séparément la configuration Compose effective, ses variables et ses secrets dans un emplacement protégé hors Git.
3. Vérifier la sauvegarde par une restauration isolée. Tester la migration sur la copie, contrôler les données conservées et vérifier que `PRAGMA integrity_check` renvoie `ok` et que `PRAGMA foreign_key_check` ne renvoie aucune ligne. En cas d’échec, conserver le volume original intact et reprendre avec l’ancienne version.
4. Mettre à jour uniquement le service validé avec sa configuration et son volume d’origine. Avant de rouvrir les écritures, contrôler les journaux, `/api/health`, la connexion, la visibilité des listes, les photos, le masquage des réservations et les totaux de participation.

Le schéma est créé ou complété automatiquement. Lors de la première migration d’une installation d’origine sans comptes, les listes existantes sont affectées au premier administrateur. Leurs prix et devises ne sont pas convertis : un prix USD existant reste en USD. Le nouveau choix par défaut est EUR.

En cas de retour arrière, arrêter le service, conserver à part le volume après migration et restaurer la sauvegarde complète dans un volume ou dossier vide. Reprendre l’image précédente avec la configuration sauvegardée et ce montage restauré. Refaire les contrôles avant réouverture. Toute écriture reçue depuis la sauvegarde doit être réconciliée avant la reprise. Ne jamais remplacer uniquement le fichier principal SQLite pendant qu’il est ouvert.

## Réservations

L’annulation repose sur un cookie privé propre au navigateur ayant réservé. Changer d’appareil ou effacer les cookies fait perdre cette possibilité. Cette version ne fournit pas de lien d’annulation par courriel. Ne pas supprimer un cadeau pour annuler une réservation ; son propriétaire ne voit pas les réservations dans son espace.

## Import des boutiques

L’application accepte des pages produit publiques HTTP/HTTPS sur les ports standard. Elle exploite les informations présentes dans la page, sans comparateur ni suivi automatique des prix. Les boutiques protégées ou reposant uniquement sur JavaScript peuvent nécessiter une saisie manuelle. Les téléchargements sont limités en durée et en taille. Les images importées par lien restent hébergées chez la boutique ; pour en conserver une copie locale, l’importer comme fichier.

## Cadeaux déjà achetés et participations

Dans le formulaire d’un cadeau, choisir **Déjà acheté — participation libre** et saisir le coût total. Les visiteurs déclarent leur participation ; le total et le reste à financer sont visibles, y compris par le propriétaire. Le site ne reçoit aucun argent et ne vérifie pas les paiements. Les réservations des cadeaux classiques restent masquées au propriétaire.

Un lien HTTPS de remboursement est facultatif (par exemple PayPal.Me, ou un lien Wero partageable si la banque en propose un). Il est affiché après la déclaration de participation. Ne pas utiliser un lien dont la durée de validité expire avant la date prévue. Pour garder la surprise, le propriétaire peut choisir une date de remboursement, proposée au 25 décembre. Chaque participant peut télécharger un rappel `.ics`, à ouvrir puis importer dans son calendrier : alerte à 9 h dans le fuseau de son calendrier le jour choisi. Aucun courriel ni rappel n’est envoyé par le serveur.

Une participation peut être modifiée ou annulée uniquement depuis le navigateur qui l’a déclarée (cookie privé conservé un an). Effacer ses cookies fait perdre cette possibilité. Le plafond du cadeau est vérifié côté serveur, même lors de demandes simultanées. Avec des participations, la devise et le type ne sont plus modifiables ; le coût ne peut pas être réduit sous le total déclaré.

La mise à jour ajoute automatiquement les colonnes et la table nécessaires au démarrage et conserve les listes, comptes, cadeaux, photos et réservations existants. Sauvegarder le volume complet avant le redémarrage, comme pour toute mise à jour.

## Galerie de photos par cadeau

Un cadeau peut contenir jusqu’à 10 photos, en mélangeant liens d’images et fichiers importés. Le formulaire accepte plusieurs liens (un par ligne) et une sélection de plusieurs fichiers, limités à 5 Mo chacun. **Mettre en premier** choisit la photo principale ; **Retirer** enlève la photo du cadeau après enregistrement. Les fichiers importés sont conservés dans le volume de données.

Les proches sélectionnent une miniature pour changer de photo et cliquent sur la grande photo pour l’agrandir. La galerie est aussi disponible pour les cadeaux en participation libre. Les anciennes photos uniques deviennent automatiquement la photo principale, sans réimport ni suppression. Les photos secondaires importées suivent les mêmes règles d’accès que le cadeau (liste privée, accès familial et archivage).
