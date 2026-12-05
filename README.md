# Gladys Concept2 Logbook

**English** · [Français](README.fr.md) · [Deutsch](README.de.md) · [Español](README.es.md)

[![License: Apache-2.0](https://img.shields.io/badge/license-Apache--2.0-blue.svg)](LICENSE)
[![Latest release](https://img.shields.io/github/v/release/William-De71/gladys-concept2-logbook?sort=semver)](https://github.com/William-De71/gladys-concept2-logbook/releases)
[![CI](https://img.shields.io/github/actions/workflow/status/William-De71/gladys-concept2-logbook/release.yml?branch=main&label=CI)](https://github.com/William-De71/gladys-concept2-logbook/actions/workflows/release.yml)
[![Gladys](https://img.shields.io/badge/Gladys-%E2%89%A5%205.3.0-2f6fb5)](https://gladysassistant.com)

![Concept2 Logbook for Gladys Assistant](cover.jpg)

An external integration for [Gladys Assistant](https://gladysassistant.com) that brings your [Concept2 Logbook](https://log.concept2.com) into Gladys: every RowErg, SkiErg and BikeErg workout, your meters of the week and the season, your personal bests and the Concept2 challenges. It reads the official Logbook API with a personal token or your own OAuth client.

User documentation: [English](docs/en.md) · [Français](docs/fr.md) · [Deutsch](docs/de.md) · [Español](docs/es.md).

## Features

- A **device per Logbook**: the last workout (distance, time, pace, calories, heart rate, stroke rate, machine) and the meters of the day, week, month, season and lifetime.
- **4 scene triggers**: workout logged, personal best on a standard piece (2,000 m, 30 min…), milestone (every million lifetime meters, every 100,000 season meters), Concept2 challenge started.
- **1 scene action**: the Logbook summary, read from memory.
- **4 dashboard widgets**: last workout (with a sync button), twelve weeks of totals, personal bests, Concept2 challenges.
- Gentle with the Logbook: one request a reading for what changed, the whole Logbook once a day; English, French, German and Spanish everywhere.

Not affiliated with Concept2. Gladys only reads the Logbook: it never writes a workout.

![The Last workout, Totals, Personal bests and Concept2 challenges widgets (generated illustration, not a screenshot)](docs/assets/widgets.en.png)

## How it works

![Architecture (illustration)](docs/assets/architecture.svg)

```mermaid
flowchart LR
  G[Gladys<br/>devices, scenes, widgets] <-- "REST + WebSocket<br/>/api/integration/v1/*" --> I[gladys-concept2-logbook<br/>Docker container]
  I -- "HTTPS, Bearer token" --> C[Concept2 Logbook API v1<br/>results, user, challenges]
  E[RowErg / SkiErg / BikeErg<br/>ErgData, USB stick] --> C
```

```mermaid
sequenceDiagram
  participant U as User
  participant G as Gladys
  participant I as Integration
  participant C as Concept2 Logbook
  U->>G: paste the personal token, save
  G->>I: configuration
  I->>C: /api/users/me, then every result (pages of 250)
  I->>G: discovered device "Concept2 Marie"
  U->>G: add the device (Discover tab)
  G->>I: device created
  I->>G: states (last workout, meters)
  Note over U,C: a row on the RowErg, ErgData uploads it
  I->>C: results updated_after the last reading
  I->>G: scene events "Workout logged", "Personal best"
```

The integration reads the Logbook on its own timer (every 15, 30 or 60 minutes): `GET /api/users/me/results?updated_after=…` answers only what changed. Once a day it reads every page again, the only way to see a deleted workout. Totals, personal bests and milestones are computed from the results kept in `/data`. Widgets and the scene action never cost a request. The public challenges (`/api/challenges/current` and `/upcoming/30`) are read every six hours, even without an account.

### Transport

Cloud only: the integration contacts `log.concept2.com` and nothing else, with your token in the `Authorization` header. The catalog shows the "cloud" badge. Your results come back from Concept2; nothing from Gladys is sent there.

## Devices and features

| Feature                       | Category / type                   | Values                                    |
| ----------------------------- | --------------------------------- | ----------------------------------------- |
| Last workout distance         | `distance-sensor` / `decimal`, m  | work meters                               |
| Last workout time             | `duration` / `decimal`, minutes   | work time                                 |
| Last workout pace             | `duration` / `decimal`, seconds   | per 500 m (per 1,000 m on a BikeErg)      |
| Calories, heart rate          | `counter-sensor` / `integer`      | kcal, average bpm                         |
| Stroke rate                   | `counter-sensor` / `integer`      | strokes a minute (rpm on a BikeErg)       |
| Machine                       | `text` / `text`                   | RowErg, SkiErg, BikeErg…                  |
| Meters today                  | `distance-sensor` / `decimal`, m  | since midnight (timezone of Gladys)       |
| Week, month, season, lifetime | `distance-sensor` / `decimal`, km | ISO weeks, seasons from May 1 to April 30 |
| Workouts this week            | `counter-sensor` / `integer`      | since Monday                              |

## Scene triggers, actions and widgets

| Kind    | Key                 | Use                                                                       |
| ------- | ------------------- | ------------------------------------------------------------------------- |
| Trigger | `workout_logged`    | A new workout reached the Logbook (filter: machine)                       |
| Trigger | `personal_best`     | Best ever on a standard piece, or the first one (filters: machine, piece) |
| Trigger | `milestone_reached` | Another million lifetime meters, or 100,000 season meters                 |
| Trigger | `challenge_started` | A new Concept2 challenge opened                                           |
| Action  | `get_summary`       | Last workout, totals, RowErg 2,000 m best, summary                        |
| Widget  | `last_workout`      | Six tiles, the week so far, a sync button                                 |
| Widget  | `totals`            | Twelve weeks of kilometers and the totals (setting: machine)              |
| Widget  | `records`           | The personal bests of a machine                                           |
| Widget  | `challenges`        | The challenges open now and coming within 30 days                         |

Examples:

- Workout logged on the RowErg → turn the fan off and send `{{triggerEvent.data.summary}}`.
- Personal best on 2,000 m → a fanfare on the speaker.
- Milestone reached (lifetime) → a notification to the family.

## Requirements

- Gladys Assistant **5.3.0** or later (catalog keywords, widgets and scenes of external integrations). Older instances cannot install it.
- A free Concept2 Logbook account, and a personal token (Edit Profile > Applications) or your own OAuth client (API key portal, scopes `user:read,results:read`).
- Internet access from Gladys.

## Installation

- **From the store**: Integrations → search "Concept2" → Install.
- **From the repository URL**: Integrations → Install an integration → `https://github.com/William-De71/gladys-concept2-logbook`.
- **Developer mode**: see the Gladys documentation on external integrations, and [Development](#development).

## Configuration

| Field              | Description                                                         |
| ------------------ | ------------------------------------------------------------------- |
| Personal token     | The token of your Logbook (secret); used first when set             |
| Client ID / Secret | Your own OAuth client, then **Connect with Concept2**               |
| Reading interval   | 15, 30 (default) or 60 minutes                                      |
| Language           | Device and feature names, machine names, scene texts and the status |

Actions: **Sync now**, **Diagnostic** (an anonymized summary in the logs), **Unlink the OAuth account**.

## Usage

1. Paste the token (or connect your OAuth client) and save.
2. In the **Discover** tab, add the "Concept2 …" device.
3. Add the widgets to a dashboard and create scenes with the triggers and the action. The details are in the [documentation](docs/en.md).

## Development

```bash
npm install
npm test                       # node --test, never touches the network (documented answer format)
npm run lint && npm run format:check
npx github:GladysAssistant/integration-store . --skip-image-check
scripts/build-cover.sh         # cover.jpg from docs/assets/cover.svg
docs/illustrations/render.sh   # docs/assets/widgets.<lang>.png
node .github/scripts/release.mjs next
```

Locally, the SDK reads `GLADYS_HOST_API_URL`, `GLADYS_INTEGRATION_TOKEN` and `GLADYS_INTEGRATION_SELECTOR`, and `TZ` sets the timezone of the days and weeks; `DEBUG=gladys-integration-sdk` prints the SDK logs. The rules of the project are in [CLAUDE.md](CLAUDE.md).

## Release process

![Release pipeline (illustration)](docs/assets/release-pipeline.svg)

Every merge on `main` runs the CI, then computes the version from the [Conventional Commits](https://www.conventionalcommits.org/) since the last tag: `feat` → minor, `fix` / `perf` → patch, `!` or `BREAKING CHANGE` → major (a minor before 1.0.0); `docs`, `chore`, `ci`, `test`, `style`, `refactor`, `build` alone publish nothing. The changelog section is generated, the tag pushed, the multi-arch image built, then `main` receives the release commit, the GitHub Release is created and a last job checks the public image, the store validator and the topic.

- The pull request title becomes the squash commit, then the changelog line: write it in English, for the user. Never edit `CHANGELOG.md` by hand.
- 1.0.0 is a decision: Actions → Release → Run workflow with `release-as: 1.0.0`. `dry-run` shows the version and the notes without publishing anything.
- **Protected branch**: rulesets require a pull request on `main` and lock the `v*` tags; only the maintainer and deploy keys get through. The release pushes with the deploy key of the `release` environment (secret `RELEASE_DEPLOY_KEY`, `main` only): a run from another branch never gets it. `build.yml` and `github-release.yml` do not start on a tag: the release calls them, or run them by hand (Actions → Run workflow, with `version` for the image) to finish a release.

## Troubleshooting

See the [documentation](docs/en.md#troubleshooting): nothing set, a refused token, an OAuth redirect URL, a missing workout, a piece without a personal best.

## Contributing

Issues and pull requests welcome. Run `npm run format:check && npm run lint && npm test` before opening a pull request, and never change a stored key (external ids, trigger and action keys: see [CLAUDE.md](CLAUDE.md)).

## Security

See [SECURITY.md](SECURITY.md): report vulnerabilities privately. The token and the client secret are secrets of the configuration, sent only to `log.concept2.com`, never logged; the integration keeps only your first name and your results, and runs without root rights in its container.

## Screenshots to come

Real screenshots of the device in Gladys (Discover tab, device page) will replace the generated illustrations once the integration runs on a real instance with a real Logbook.

## License

[Apache-2.0](LICENSE). Data: the Concept2 Logbook API, with each user's own token: see [NOTICE](NOTICE). Concept2, RowErg, SkiErg, BikeErg and Logbook are trademarks of Concept2, Inc. Not affiliated with Concept2.
