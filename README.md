# Mon activité vélo

Vos trajets à vélo, en chiffres et sur la carte : [monactivitevelo.fr](https://monactivitevelo.fr).

Le site reprend les trajets Geovelo et les fichiers GPX (Garmin, Strava…) d'un cycliste. Une application Android, en test privé, permet aussi d'enregistrer ses trajets. C'est un projet indépendant, sans lien officiel avec Geovelo.

> [!IMPORTANT]
> Le code est public pour être consulté, mais ce n'est pas un projet open source : tous les droits sont réservés. Voir [Licence](#licence).

![Page de statistiques : distance parcourue dans l'année et par mois](apps/web/app/landing/images/stats-light.webp)

## Fonctionnalités

- **Statistiques** : distance, durée et jours actifs par semaine, mois ou année, avec un bilan à partager en image.
- **Heatmap** : toutes les traces sur une carte, avec les zones explorées.
- **Traces** : synchronisation avec Geovelo, import et export GPX, photos.
- **Voyages** : traces rangées par étapes, avec notes, photos et itinéraire complet.
- **Forfait mobilités durables (FMD)** : détection des trajets domicile-travail et calcul de l'indemnité.
- **Profil public** : une page à partager, avec les traces et voyages que l'on choisit de montrer.
- **Communauté** : fil d'actualité des cyclistes que l'on suit, après une demande à accepter ou refuser, avec bravos et commentaires.
- **Vélos** : kilométrage et carnet d'entretien.
- **Enregistrement GPS** : dans l'application Android uniquement.

La connexion se fait avec un code reçu par email, ou avec un compte Google.

## Organisation du dépôt

Monorepo [Turborepo](https://turborepo.dev/) avec les workspaces Yarn, écrit en TypeScript.

| Dossier                                                    | Contenu                                                          |
| ---------------------------------------------------------- | ---------------------------------------------------------------- |
| [`apps/web`](apps/web/README.md)                           | Site et API : Next.js, React, Tailwind CSS, MapLibre, PostgreSQL |
| [`apps/mobile`](apps/mobile/README.md)                     | Application Android : une coquille Capacitor qui affiche le site |
| [`packages/models`](packages/models)                       | Modèles partagés                                                 |
| [`packages/eslint-config`](packages/eslint-config)         | Configuration ESLint et Prettier                                 |
| [`packages/typescript-config`](packages/typescript-config) | Configuration TypeScript                                         |

Les règles métier (synchronisation, comptes, trajets domicile-travail, images) sont décrites dans le [README du site](apps/web/README.md).

## Installation

Il faut Node.js 22 (22.15 ou plus), Yarn 1 et Docker.

1. Installer les dépendances :

   ```bash
   yarn install
   ```

2. Créer le fichier de configuration, puis le remplir (voir [Configuration](#configuration)) :

   ```bash
   cp apps/web/.env.sample apps/web/.env
   ```

3. Démarrer le site et ses services :

   ```bash
   docker compose up
   ```

Les tables de la base sont créées au démarrage du site.

| Service             | Adresse                                 |
| ------------------- | --------------------------------------- |
| Site                | [localhost:3000](http://localhost:3000) |
| pgAdmin             | [localhost:5050](http://localhost:5050) |
| PostgreSQL          | `localhost:5432`, base `geovelo_tools`  |
| Stockage des images | `localhost:9090`, compatible S3         |

Le mot de passe de PostgreSQL, demandé par pgAdmin, est dans [`docker-compose.yml`](docker-compose.yml).

Pour lancer le site hors de Docker, ne démarrer que la base et le stockage :

```bash
docker compose up -d db-init storage
```

```bash
yarn dev
```

## Configuration

Les variables se règlent dans `apps/web/.env`, qui n'est jamais commité.

| Variable                                                                          | Rôle                                                                             |
| --------------------------------------------------------------------------------- | -------------------------------------------------------------------------------- |
| `NEXT_PUBLIC_FRONTEND_URL`                                                        | Adresse du site : `http://localhost:3000` en local                               |
| `TOKEN_ENCRYPTION_KEY`                                                            | Chiffre les jetons Geovelo stockés en base. Longue chaîne aléatoire              |
| `GV_API_KEY`, `GV_SOURCE`                                                         | Accès à l'API Geovelo, nécessaire pour lier un compte et synchroniser les traces |
| `NEXT_PUBLIC_GV_FRONTEND_URL`, `NEXT_PUBLIC_GV_BACKEND_URL`                       | Adresses de Geovelo, déjà remplies                                               |
| `RESEND_API_KEY`                                                                  | Envoi des codes de connexion. Vide en local : ils s'affichent dans la console    |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`                                        | Connexion avec Google, facultative. Les laisser vides pour masquer le bouton     |
| `DATABASE_URL`                                                                    | Base PostgreSQL, déjà remplie pour le développement local                        |
| `AWS_ENDPOINT_URL_S3`, `AWS_REGION`, `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY` | Stockage des images, déjà rempli pour le développement local                     |

Pour générer `TOKEN_ENCRYPTION_KEY` :

```bash
openssl rand -hex 32
```

Pour Google, créer un client OAuth de type « Application Web » avec l'URI de redirection `<NEXT_PUBLIC_FRONTEND_URL>/api/login/google/callback`.

> [!WARNING]
> `neon deploy` et `neon env pull` écrivent les identifiants de **production** dans `.env.local`, qui est prioritaire sur `.env`. Supprimer ce fichier avant de lancer `yarn dev`.

## Commandes

À lancer depuis la racine :

| Commande                    | Effet                                                |
| --------------------------- | ---------------------------------------------------- |
| `yarn dev`                  | Démarre le site en développement                     |
| `yarn build`                | Construit le site                                    |
| `yarn lint`                 | Vérifie le code avec ESLint                          |
| `yarn lint:fix`             | Corrige ce qui peut l'être automatiquement           |
| `yarn typecheck`            | Vérifie les types                                    |
| `yarn workspace mobile apk` | Construit l'APK ([prérequis](apps/mobile/README.md)) |

Sur un dépôt fraîchement cloné, `yarn typecheck` a besoin des types générés par Next.js. `yarn dev` et `yarn build` les créent, ou bien :

```bash
yarn workspace web next typegen
```

## Tests

Les tests utilisent le lanceur intégré à Node.js :

```bash
node --experimental-strip-types --test --test-concurrency=1 apps/web/tests/*.test.mjs
```

Sans `TEST_DATABASE_URL`, les tests qui ont besoin de PostgreSQL sont ignorés. Pour les lancer, démarrer la base et le stockage, puis créer une base réservée aux tests :

```bash
docker compose exec db createdb -U user geovelo_tools_test
```

```bash
TEST_DATABASE_URL=postgres://user:password@localhost:5432/geovelo_tools_test node --experimental-strip-types --test --test-concurrency=1 apps/web/tests/*.test.mjs
```

Cette base est **vidée** par les tests ; son nom doit finir par `test`.

## Déploiement

Le site est déployé sur Vercel : la production à partir de `main`, et un aperçu pour chaque pull request. La base et les images sont hébergées par Neon. Docker ne sert qu'au développement local. Les variables à définir sur Vercel pour les images sont détaillées dans le [README du site](apps/web/README.md#images).

L'application Android affiche le site en ligne : elle n'est à reconstruire que si `apps/mobile` change.

## Conventions

- Les messages de commit suivent [Conventional Commits](https://www.conventionalcommits.org/fr/), vérifiés par commitlint.
- Prettier et ESLint passent sur les fichiers modifiés à chaque commit.
- Les pull requests sont rédigées en français, selon le [modèle](.github/pull_request_template.md).

## Licence

© 2026 Antoine Giret. Tous droits réservés.

Le code peut être lu sur GitHub. Le copier, le modifier, le redistribuer, l'héberger ou le réutiliser dans un autre projet demande une autorisation écrite. Les instructions d'installation ci-dessus s'adressent à l'auteur et aux personnes autorisées. Les composants tiers gardent leur propre licence. Le texte complet est dans [`LICENSE`](LICENSE).

Fonds de carte © [OpenStreetMap](https://www.openstreetmap.org/copyright) et [CARTO](https://carto.com/attributions).
