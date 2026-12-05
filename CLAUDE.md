# CLAUDE.md

Project rules for coding assistants (Claude Code reads this file) and for human
contributors.

## What this is

A Gladys Assistant **external integration** for the
[Concept2 Logbook](https://log.concept2.com) (RowErg, SkiErg, BikeErg
workouts): a Node.js service (Node 22+, ESM, no build step) that runs in its
own sandboxed Docker container and talks to Gladys through
[`@gladysassistant/integration-sdk`](https://github.com/GladysAssistant/integration-sdk-js),
its only runtime dependency. It reads the **official Logbook API v1**
(https://log.concept2.com/developers/documentation/, read 2026-12-05) with a
**personal token** of the user or the user's **own OAuth client**, every 15 to
60 minutes on its own timer, and keeps the results in `/data`. Read-only:
never write to the Logbook. Transport: cloud only.

Never tested with a real Logbook account: every answer shape comes from the
API reference (test/helpers/concept2-data.js). Seen live without a token:
`/api/users/me` answers 400 "Missing OAuth access token", 401 "Invalid OAuth
access token" with a wrong one, the token endpoint 401 "Client authentication
failed."; `/api/challenges/current` is public (200).

## Commands

```bash
npm install
npm test                                  # node --test, never touches the network
node --test test/app.test.js              # one file
DEBUG=gladys-integration-sdk npm test     # with the SDK debug logs
npm run lint                              # ESLint
npm run format:check                      # Prettier, as the CI runs it
npm run format                            # Prettier, fix in place
npx github:GladysAssistant/integration-store . --skip-image-check   # store checks
scripts/build-cover.sh                    # cover.jpg from docs/assets/cover.svg
docs/illustrations/render.sh              # docs/assets/widgets.<lang>.png
node .github/scripts/release.mjs next     # the version the next release would get
```

## Architecture

```
index.js                SDK wiring only (new GladysIntegration + createApp)
src/app.js              every handler: sign-in (personal token or OAuth2: the
                        authorize URL, the callback, the code exchanged once,
                        one renewal at a time), the reading round, the
                        challenges, the timer, widgets, actions
src/concept2-api.js     API client: authorize URL, token exchange and refresh
                        (form body with the scope), Bearer GETs one at a time,
                        result pages, public challenges, error kinds
src/concept2.js         results, user and challenges read into short records;
                        machines, pace, standard pieces, personal bests, seasons
src/stats.js            totals (day, ISO week, month, season, lifetime), weeks
src/store.js            /data/concept2.json: user, results, sync instants,
                        `seen`, `baseline`, milestones, challenges
src/events.js           trigger transitions, payloads, scene action outputs
src/device.js           one device per Logbook, its features and states
src/widgets.js          last workout, totals, records and challenges widgets
src/config.js           configuration and internal keys (OAuth tokens, state,
                        fingerprints of the codes already exchanged)
src/time.js             local days in the TZ of Gladys, jitter
src/i18n.js             runtime texts, machines, pieces, en/fr/de/es
gladys-assistant-integration.json   manifest
docs/{en,fr,de,es}.md   user documentation, re-hosted by the store
docs/illustrations/     generated widget images (render.sh, gen.mjs, render.js)
test/helpers/           made-up answers shaped like the API reference, a fake Logbook
.github/scripts/release.mjs         version, changelog, bump (tested in test/)
```

## What the Logbook answers

- Results: `GET /api/users/me/results?number=250&page=N[&updated_after=…]`,
  `{ data, meta.pagination.total_pages }`. `date` is the END of the workout,
  local time of the monitor ("YYYY-MM-DD HH:MM:SS"); `distance` in meters and
  `time` in tenths of a second, work only (rest apart); `updated_after` is
  GMT. Deleted workouts are never reported: the whole Logbook is read again
  once a day.
- OAuth: `/oauth/authorize` (comma-separated scopes), `/oauth/access_token`
  (form, `client_id`, `client_secret`, `grant_type`, `scope` REQUIRED on every
  call, `redirect_uri` for the code). `expires_in` 604,800 s in the docs; each
  refresh answers a new refresh token (one year of life). No revocation
  endpoint is documented.
- No rate limit today ("abuse … will result in rate limits or removal of
  access"): be gentle anyway.

## Rules

- **Two sign-ins, the personal token first.** When `personal_token` is set,
  the OAuth client is ignored; a refused personal token (401) stops every
  request until another token is saved. With OAuth, `freshToken()` runs one
  renewal at a time and `renew()` stores the new pair before anything uses
  it; a refused refresh (`grant`) or a 401 after renewal stores `token_lost`.
- **Never send an authorization code twice.** The callback checks the state,
  stores the fingerprint of the code and clears the state BEFORE calling the
  token endpoint; a concurrent callback waits for the first; a known
  fingerprint never reaches Concept2.
- **Privacy.** From the user, only the id and the first name are kept: never
  the last name, the e-mail, the birth date nor workout comments. Tokens live
  in the configuration (personal token, internal OAuth keys), never in
  `/data`, the logs, a state, a scene payload or an error message.
- **External ids are forever**, and so is every key users store: the device
  (`user:<Logbook user id>`, never a name), the feature keys of `FEATURES` in
  `src/device.js` and their `category` / `type` / `unit` / `min` / `max`, the
  keys of `config_schema`, `actions`, the widgets and their settings, the
  scene triggers (fields, options such as the pieces `d2000` / `t30` and the
  machines, variables) and the scene action (fields, outputs).
  `test/structure.test.js` compares them to a baseline: never update the
  baseline to make a test pass without a documented migration.
- **Category / type pairs** come from the SDK constants: meters
  `distance-sensor/decimal` m (km for the totals), time `duration/decimal`
  minutes, pace `duration/decimal` seconds, counts without a Gladys unit
  (kcal, bpm, strokes a minute) `counter-sensor/integer` without unit, the
  machine `text/text`.
- **Personal bests** follow the Concept2 rankings: a single piece of an exact
  distance (`FixedDistanceSplits`) or time (`FixedTimeSplits`), per machine
  family (RowErg with Dynamic and Slides, SkiErg, BikeErg).
- **Be gentle with the Logbook.** One reading = one request for what changed
  (one per 250 results on the daily full read), the user once; challenges
  every six hours; never a request per widget, per scene action or per tick.
  Back-off on errors, at least 30 minutes after a 429. The webhook of
  Concept2 needs a public URL registered per OAuth client: not used.
- **Events once.** The first reading is a baseline; a workout of a day more
  than two days before today is only remembered; five workout events per
  reading at most; an edited workout (known id) fires nothing. A scene action
  or a widget never fires an event. Every event carries exactly the variables
  of its trigger in the manifest (`TRIGGER_VARIABLES`, tested).
- **The container rootfs is read-only.** Write only under `/data`.
- **Four languages.** Every user-facing text (manifest, runtime messages in
  `src/i18n.js`, `docs/*.md`, README) exists in English, French, German and
  Spanish. `test/i18n.test.js` checks it. German says "du", Spanish "usted".
  Concept2's product names (RowErg, SkiErg, BikeErg, Logbook) are never
  translated.
- **Widget images.** After any change to the content of a widget, run
  `docs/illustrations/render.sh` again and look at the four PNG files (a tile
  value holds 12 characters: units go in the label when long).
- **Versions belong to the Release workflow**: never edit `version` in
  `package.json`, the lockfile or the manifest, nor the `docker_image` tag.
  The version stays below 1.0.0 until the maintainer runs the Release workflow
  with `release-as: 1.0.0`.
- **Changelog.** Never edit CHANGELOG.md by hand, it is generated at the
  release. Write the PR title as the line the user will read.
- **Commits and PR titles** follow Conventional Commits, in English: `feat` ->
  minor, `fix` / `perf` -> patch, `!` or `BREAKING CHANGE:` -> major (minor
  below 1.0.0); `docs`, `chore`, `ci`, `test`, `style`, `refactor`, `build`
  release nothing.
- **Manifest.** Texts are objects `{ "en", "fr", "de", "es" }`; the catalog
  `description` holds 10 to 100 characters per language; widget descriptions
  100 at most; at most 20 scene action outputs. No `countries`, no
  permission, no webhook. Transport: `["cloud"]`. `gladys_version`
  `>=5.3.0`. Keep the "not affiliated with Concept2" notices.
- **Forum drafts** (`.github/forum-*.md`) are never committed.
- **Style.** Prettier formats, ESLint catches mistakes. Comments explain why,
  in English. Tests never touch the network (a fake `fetch` at most).
- `node --test` also runs `test/helpers/`: nothing starts on import.
