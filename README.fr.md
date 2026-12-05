# Gladys Concept2 Logbook

[English](README.md) · **Français** · [Deutsch](README.de.md) · [Español](README.es.md)

[![Licence : Apache-2.0](https://img.shields.io/badge/licence-Apache--2.0-blue.svg)](LICENSE)
[![Dernière version](https://img.shields.io/github/v/release/William-De71/gladys-concept2-logbook?sort=semver)](https://github.com/William-De71/gladys-concept2-logbook/releases)
[![CI](https://img.shields.io/github/actions/workflow/status/William-De71/gladys-concept2-logbook/release.yml?branch=main&label=CI)](https://github.com/William-De71/gladys-concept2-logbook/actions/workflows/release.yml)
[![Gladys](https://img.shields.io/badge/Gladys-%E2%89%A5%205.3.0-2f6fb5)](https://gladysassistant.com)

![Concept2 Logbook pour Gladys Assistant](cover.jpg)

Une intégration externe pour [Gladys Assistant](https://gladysassistant.com) qui apporte votre [Logbook Concept2](https://log.concept2.com) dans Gladys : chaque séance de RowErg, SkiErg et BikeErg, vos mètres de la semaine et de la saison, vos records personnels et les défis Concept2. Elle lit l’API officielle du Logbook avec un jeton personnel ou votre propre client OAuth.

Documentation utilisateur : [English](docs/en.md) · [Français](docs/fr.md) · [Deutsch](docs/de.md) · [Español](docs/es.md).

## Fonctionnalités

- Un **appareil par Logbook** : la dernière séance (distance, temps, allure, calories, fréquence cardiaque, cadence, machine) et les mètres du jour, de la semaine, du mois, de la saison et depuis le début.
- **4 déclencheurs de scène** : séance enregistrée, record personnel sur une épreuve type (2 000 m, 30 min…), cap franchi (chaque million de mètres au total, chaque 100 000 m de la saison), défi Concept2 lancé.
- **1 action de scène** : le résumé du Logbook, lu en mémoire.
- **4 widgets** : dernière séance (avec un bouton de synchronisation), douze semaines de totaux, records personnels, défis Concept2.
- Économe avec le Logbook : une requête par lecture pour ce qui a changé, tout le Logbook une fois par jour ; anglais, français, allemand et espagnol partout.

Sans lien avec Concept2. Gladys lit seulement le Logbook : elle n’y écrit jamais de séance.

![Les widgets Dernière séance, Totaux, Records personnels et Défis Concept2 (illustration générée, pas une capture d’écran)](docs/assets/widgets.fr.png)

## Fonctionnement

![Architecture (illustration)](docs/assets/architecture.svg)

```mermaid
flowchart LR
  G[Gladys<br/>appareils, scènes, widgets] <-- "REST + WebSocket<br/>/api/integration/v1/*" --> I[gladys-concept2-logbook<br/>conteneur Docker]
  I -- "HTTPS, jeton Bearer" --> C[API Logbook Concept2 v1<br/>résultats, utilisateur, défis]
  E[RowErg / SkiErg / BikeErg<br/>ErgData, clé USB] --> C
```

```mermaid
sequenceDiagram
  participant U as Utilisateur
  participant G as Gladys
  participant I as Intégration
  participant C as Logbook Concept2
  U->>G: colle le jeton personnel, enregistre
  G->>I: configuration
  I->>C: /api/users/me, puis tous les résultats (pages de 250)
  I->>G: appareil découvert « Concept2 Marie »
  U->>G: ajoute l’appareil (onglet Découverte)
  G->>I: appareil créé
  I->>G: états (dernière séance, mètres)
  Note over U,C: une séance de RowErg, ErgData l’envoie
  I->>C: résultats updated_after la dernière lecture
  I->>G: événements « Séance enregistrée », « Record personnel »
```

L’intégration lit le Logbook avec son propre minuteur (toutes les 15, 30 ou 60 minutes) : `GET /api/users/me/results?updated_after=…` ne renvoie que ce qui a changé. Une fois par jour, elle relit toutes les pages, seule façon de voir une séance supprimée. Les totaux, records et caps sont calculés à partir des résultats gardés dans `/data`. Les widgets et l’action de scène ne coûtent aucune requête. Les défis publics (`/api/challenges/current` et `/upcoming/30`) sont lus toutes les six heures, même sans compte.

### Transport

Cloud uniquement : l’intégration contacte `log.concept2.com` et rien d’autre, avec votre jeton dans l’en-tête `Authorization`. Le catalogue affiche le badge « cloud ». Vos résultats viennent de Concept2 ; rien de Gladys n’y est envoyé.

## Appareils et fonctionnalités

| Fonctionnalité                 | Catégorie / type                  | Valeurs                                      |
| ------------------------------ | --------------------------------- | -------------------------------------------- |
| Distance de la dernière séance | `distance-sensor` / `decimal`, m  | mètres de travail                            |
| Durée de la dernière séance    | `duration` / `decimal`, minutes   | temps de travail                             |
| Allure de la dernière séance   | `duration` / `decimal`, secondes  | aux 500 m (aux 1 000 m sur BikeErg)          |
| Calories, fréquence cardiaque  | `counter-sensor` / `integer`      | kcal, bpm moyen                              |
| Cadence                        | `counter-sensor` / `integer`      | coups par minute (tr/min sur BikeErg)        |
| Machine                        | `text` / `text`                   | RowErg, SkiErg, BikeErg…                     |
| Mètres aujourd’hui             | `distance-sensor` / `decimal`, m  | depuis minuit (fuseau de Gladys)             |
| Semaine, mois, saison, total   | `distance-sensor` / `decimal`, km | semaines ISO, saisons du 1er mai au 30 avril |
| Séances de la semaine          | `counter-sensor` / `integer`      | depuis lundi                                 |

## Déclencheurs, actions de scène et widgets

| Type        | Clé                 | Usage                                                                              |
| ----------- | ------------------- | ---------------------------------------------------------------------------------- |
| Déclencheur | `workout_logged`    | Une nouvelle séance est arrivée dans le Logbook (filtre : machine)                 |
| Déclencheur | `personal_best`     | Meilleure séance sur une épreuve type, ou la première (filtres : machine, épreuve) |
| Déclencheur | `milestone_reached` | Un nouveau million de mètres au total, ou 100 000 m de la saison                   |
| Déclencheur | `challenge_started` | Un nouveau défi Concept2 a commencé                                                |
| Action      | `get_summary`       | Dernière séance, totaux, record 2 000 m RowErg, résumé                             |
| Widget      | `last_workout`      | Six tuiles, la semaine en cours, un bouton de synchronisation                      |
| Widget      | `totals`            | Douze semaines de kilomètres et les totaux (réglage : machine)                     |
| Widget      | `records`           | Les records personnels d’une machine                                               |
| Widget      | `challenges`        | Les défis en cours et ceux des 30 prochains jours                                  |

Exemples :

- Séance enregistrée sur le RowErg → éteindre le ventilateur et envoyer `{{triggerEvent.data.summary}}`.
- Record personnel sur 2 000 m → une fanfare sur l’enceinte.
- Cap franchi (total) → une notification à la famille.

## Prérequis

- Gladys Assistant **5.3.0** ou plus récent (mots-clés du catalogue, widgets et scènes des intégrations externes). Les instances plus anciennes ne peuvent pas l’installer.
- Un compte Logbook Concept2 gratuit, et un jeton personnel (Edit Profile > Applications) ou votre propre client OAuth (portail des clés d’API, autorisations `user:read,results:read`).
- Un accès Internet depuis Gladys.

## Installation

- **Depuis le store** : Intégrations → rechercher « Concept2 » → Installer.
- **Depuis l’URL du dépôt** : Intégrations → Installer une intégration → `https://github.com/William-De71/gladys-concept2-logbook`.
- **Mode développeur** : voir la documentation de Gladys sur les intégrations externes, et [Développement](#développement).

## Configuration

| Champ                | Description                                                           |
| -------------------- | --------------------------------------------------------------------- |
| Jeton personnel      | Le jeton de votre Logbook (secret) ; prioritaire quand il est saisi   |
| Client ID / Secret   | Votre propre client OAuth, puis **Se connecter avec Concept2**        |
| Fréquence de lecture | 15, 30 (par défaut) ou 60 minutes                                     |
| Langue des textes    | Noms de l’appareil et des fonctionnalités, machines, scènes et statut |

Actions : **Synchroniser maintenant**, **Diagnostic** (un résumé anonymisé dans les journaux), **Délier le compte OAuth**.

## Utilisation

1. Collez le jeton (ou connectez votre client OAuth) et enregistrez.
2. Dans l’onglet **Découverte**, ajoutez l’appareil « Concept2 … ».
3. Ajoutez les widgets à un tableau de bord et créez des scènes avec les déclencheurs et l’action. Le détail est dans la [documentation](docs/fr.md).

## Développement

```bash
npm install
npm test                       # node --test, sans réseau (format de réponse documenté)
npm run lint && npm run format:check
npx github:GladysAssistant/integration-store . --skip-image-check
scripts/build-cover.sh         # cover.jpg depuis docs/assets/cover.svg
docs/illustrations/render.sh   # docs/assets/widgets.<langue>.png
node .github/scripts/release.mjs next
```

En local, le SDK lit `GLADYS_HOST_API_URL`, `GLADYS_INTEGRATION_TOKEN` et `GLADYS_INTEGRATION_SELECTOR`, et `TZ` fixe le fuseau des jours et des semaines ; `DEBUG=gladys-integration-sdk` affiche les journaux du SDK. Les règles du projet sont dans [CLAUDE.md](CLAUDE.md).

## Processus de release

![Pipeline de release (illustration)](docs/assets/release-pipeline.svg)

Chaque fusion sur `main` lance la CI, puis calcule la version à partir des [Conventional Commits](https://www.conventionalcommits.org/) depuis le dernier tag : `feat` → mineure, `fix` / `perf` → correctif, `!` ou `BREAKING CHANGE` → majeure (une mineure avant 1.0.0) ; `docs`, `chore`, `ci`, `test`, `style`, `refactor`, `build` seuls ne publient rien. La section du changelog est générée, le tag poussé, l’image multi-architecture construite, puis `main` reçoit le commit de release, la GitHub Release est créée et un dernier job vérifie l’image publique, le validateur du store et le topic.

- Le titre de la pull request devient le commit squash, puis la ligne du changelog : écrivez-le en anglais, pour l’utilisateur. N’éditez jamais `CHANGELOG.md` à la main.
- La 1.0.0 est une décision : Actions → Release → Run workflow avec `release-as: 1.0.0`. `dry-run` affiche la version et les notes sans rien publier.
- **Branche protégée** : des rulesets imposent une pull request sur `main` et verrouillent les tags `v*` ; seuls le mainteneur et les deploy keys passent. La release pousse avec la deploy key de l’environnement `release` (secret `RELEASE_DEPLOY_KEY`, `main` seulement) : un run lancé depuis une autre branche ne l’obtient jamais. `build.yml` et `github-release.yml` ne démarrent pas sur un tag : la release les appelle, ou lancez-les à la main (Actions → Run workflow, avec `version` pour l’image) pour finir une release.

## Dépannage

Voir la [documentation](docs/fr.md#dépannage) : rien de saisi, un jeton refusé, l’URL de redirection OAuth, une séance absente, une épreuve sans record.

## Contribuer

Issues et pull requests bienvenues. Lancez `npm run format:check && npm run lint && npm test` avant d’ouvrir une pull request, et ne changez jamais une clé stockée (identifiants externes, clés des déclencheurs et des actions : voir [CLAUDE.md](CLAUDE.md)).

## Sécurité

Voir [SECURITY.md](SECURITY.md) : signalez les vulnérabilités en privé. Le jeton et le secret du client sont des secrets de la configuration, envoyés seulement à `log.concept2.com`, jamais journalisés ; l’intégration ne garde que votre prénom et vos résultats, et tourne sans droits root dans son conteneur.

## Captures à venir

De vraies captures de l’appareil dans Gladys (onglet Découverte, page de l’appareil) remplaceront les illustrations générées quand l’intégration tournera sur une vraie instance avec un vrai Logbook.

## Licence

[Apache-2.0](LICENSE). Données : l’API du Logbook Concept2, avec le jeton de chaque utilisateur : voir [NOTICE](NOTICE). Concept2, RowErg, SkiErg, BikeErg et Logbook sont des marques de Concept2, Inc. Sans lien avec Concept2.
