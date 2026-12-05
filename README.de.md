# Gladys Concept2 Logbook

[English](README.md) · [Français](README.fr.md) · **Deutsch** · [Español](README.es.md)

[![Lizenz: Apache-2.0](https://img.shields.io/badge/Lizenz-Apache--2.0-blue.svg)](LICENSE)
[![Neueste Version](https://img.shields.io/github/v/release/William-De71/gladys-concept2-logbook?sort=semver)](https://github.com/William-De71/gladys-concept2-logbook/releases)
[![CI](https://img.shields.io/github/actions/workflow/status/William-De71/gladys-concept2-logbook/release.yml?branch=main&label=CI)](https://github.com/William-De71/gladys-concept2-logbook/actions/workflows/release.yml)
[![Gladys](https://img.shields.io/badge/Gladys-%E2%89%A5%205.3.0-2f6fb5)](https://gladysassistant.com)

![Concept2 Logbook für Gladys Assistant](cover.jpg)

Eine externe Integration für [Gladys Assistant](https://gladysassistant.com), die dein [Concept2 Logbook](https://log.concept2.com) nach Gladys bringt: jedes Training auf RowErg, SkiErg und BikeErg, deine Meter der Woche und der Saison, deine Bestleistungen und die Concept2-Challenges. Sie liest die offizielle Logbook-API mit einem persönlichen Token oder deinem eigenen OAuth-Client.

Benutzerdokumentation: [English](docs/en.md) · [Français](docs/fr.md) · [Deutsch](docs/de.md) · [Español](docs/es.md).

## Funktionen

- Ein **Gerät pro Logbook**: das letzte Training (Distanz, Zeit, Tempo, Kalorien, Herzfrequenz, Schlagzahl, Gerät) und die Meter von Tag, Woche, Monat, Saison und insgesamt.
- **4 Szenen-Auslöser**: Training eingetragen, Bestleistung auf einer Standardstrecke (2.000 m, 30 Min.…), Meilenstein (jede Million Gesamtmeter, alle 100.000 Saisonmeter), Concept2-Challenge gestartet.
- **1 Szenen-Aktion**: die Logbook-Zusammenfassung, aus dem Speicher gelesen.
- **4 Widgets**: letztes Training (mit Abruf-Knopf), zwölf Wochen Summen, Bestleistungen, Concept2-Challenges.
- Schonend für das Logbook: eine Anfrage pro Abfrage nach den Änderungen, das ganze Logbook einmal am Tag; Englisch, Französisch, Deutsch und Spanisch überall.

Nicht mit Concept2 verbunden. Gladys liest das Logbook nur: Sie schreibt nie ein Training hinein.

![Die Widgets Letztes Training, Summen, Bestleistungen und Concept2-Challenges (generierte Illustration, kein Screenshot)](docs/assets/widgets.de.png)

## Funktionsweise

![Architektur (Illustration)](docs/assets/architecture.svg)

```mermaid
flowchart LR
  G[Gladys<br/>Geräte, Szenen, Widgets] <-- "REST + WebSocket<br/>/api/integration/v1/*" --> I[gladys-concept2-logbook<br/>Docker-Container]
  I -- "HTTPS, Bearer-Token" --> C[Concept2-Logbook-API v1<br/>Ergebnisse, Benutzer, Challenges]
  E[RowErg / SkiErg / BikeErg<br/>ErgData, USB-Stick] --> C
```

```mermaid
sequenceDiagram
  participant U as Benutzer
  participant G as Gladys
  participant I as Integration
  participant C as Concept2 Logbook
  U->>G: persönliches Token einfügen, speichern
  G->>I: Konfiguration
  I->>C: /api/users/me, dann alle Ergebnisse (Seiten zu 250)
  I->>G: entdecktes Gerät „Concept2 Marie“
  U->>G: Gerät hinzufügen (Tab Entdecken)
  G->>I: Gerät erstellt
  I->>G: Zustände (letztes Training, Meter)
  Note over U,C: ein Training auf dem RowErg, ErgData lädt es hoch
  I->>C: Ergebnisse updated_after der letzten Abfrage
  I->>G: Szenen-Ereignisse „Training eingetragen“, „Bestleistung“
```

Die Integration liest das Logbook mit ihrem eigenen Timer (alle 15, 30 oder 60 Minuten): `GET /api/users/me/results?updated_after=…` liefert nur die Änderungen. Einmal am Tag liest sie alle Seiten neu, der einzige Weg, ein gelöschtes Training zu erkennen. Summen, Bestleistungen und Meilensteine werden aus den in `/data` gespeicherten Ergebnissen berechnet. Widgets und die Szenen-Aktion kosten keine Anfrage. Die öffentlichen Challenges (`/api/challenges/current` und `/upcoming/30`) werden alle sechs Stunden gelesen, auch ohne Konto.

### Transport

Nur Cloud: Die Integration kontaktiert `log.concept2.com` und sonst nichts, mit deinem Token im Header `Authorization`. Der Katalog zeigt das Abzeichen „Cloud“. Deine Ergebnisse kommen von Concept2; nichts aus Gladys wird dorthin gesendet.

## Geräte und Funktionen

| Funktion                        | Kategorie / Typ                   | Werte                                        |
| ------------------------------- | --------------------------------- | -------------------------------------------- |
| Distanz des letzten Trainings   | `distance-sensor` / `decimal`, m  | Arbeitsmeter                                 |
| Dauer des letzten Trainings     | `duration` / `decimal`, Minuten   | Arbeitszeit                                  |
| Tempo des letzten Trainings     | `duration` / `decimal`, Sekunden  | pro 500 m (pro 1.000 m auf dem BikeErg)      |
| Kalorien, Herzfrequenz          | `counter-sensor` / `integer`      | kcal, durchschnittliche S/min                |
| Schlagzahl                      | `counter-sensor` / `integer`      | Schläge pro Minute (U/min auf dem BikeErg)   |
| Gerät                           | `text` / `text`                   | RowErg, SkiErg, BikeErg…                     |
| Meter heute                     | `distance-sensor` / `decimal`, m  | seit Mitternacht (Zeitzone von Gladys)       |
| Woche, Monat, Saison, insgesamt | `distance-sensor` / `decimal`, km | ISO-Wochen, Saisons vom 1. Mai bis 30. April |
| Trainings dieser Woche          | `counter-sensor` / `integer`      | seit Montag                                  |

## Szenen-Auslöser, Aktionen und Widgets

| Art      | Schlüssel           | Zweck                                                                             |
| -------- | ------------------- | --------------------------------------------------------------------------------- |
| Auslöser | `workout_logged`    | Ein neues Training ist im Logbook angekommen (Filter: Gerät)                      |
| Auslöser | `personal_best`     | Beste Leistung auf einer Standardstrecke, oder die erste (Filter: Gerät, Strecke) |
| Auslöser | `milestone_reached` | Eine weitere Million Gesamtmeter, oder 100.000 Saisonmeter                        |
| Auslöser | `challenge_started` | Eine neue Concept2-Challenge hat begonnen                                         |
| Aktion   | `get_summary`       | Letztes Training, Summen, RowErg-Bestzeit über 2.000 m, Zusammenfassung           |
| Widget   | `last_workout`      | Sechs Kacheln, die laufende Woche, ein Abruf-Knopf                                |
| Widget   | `totals`            | Zwölf Wochen Kilometer und die Summen (Einstellung: Gerät)                        |
| Widget   | `records`           | Die Bestleistungen eines Geräts                                                   |
| Widget   | `challenges`        | Die laufenden Challenges und die der nächsten 30 Tage                             |

Beispiele:

- Training auf dem RowErg eingetragen → den Ventilator ausschalten und `{{triggerEvent.data.summary}}` senden.
- Bestleistung über 2.000 m → eine Fanfare auf dem Lautsprecher.
- Meilenstein erreicht (insgesamt) → eine Benachrichtigung an die Familie.

## Voraussetzungen

- Gladys Assistant **5.3.0** oder neuer (Katalog-Schlüsselwörter, Widgets und Szenen externer Integrationen). Ältere Instanzen können sie nicht installieren.
- Ein kostenloses Concept2-Logbook-Konto und ein persönliches Token (Edit Profile > Applications) oder dein eigener OAuth-Client (API-Key-Portal, Scopes `user:read,results:read`).
- Internetzugang für Gladys.

## Installation

- **Aus dem Store**: Integrationen → „Concept2“ suchen → Installieren.
- **Über die Repository-URL**: Integrationen → Integration installieren → `https://github.com/William-De71/gladys-concept2-logbook`.
- **Entwicklermodus**: siehe die Gladys-Dokumentation zu externen Integrationen und [Entwicklung](#entwicklung).

## Konfiguration

| Feld               | Beschreibung                                                    |
| ------------------ | --------------------------------------------------------------- |
| Persönliches Token | Das Token deines Logbooks (geheim); hat Vorrang, wenn gesetzt   |
| Client ID / Secret | Dein eigener OAuth-Client, dann **Mit Concept2 verbinden**      |
| Abfrageintervall   | 15, 30 (Standard) oder 60 Minuten                               |
| Sprache der Texte  | Geräte- und Funktionsnamen, Gerätenamen, Szenentexte und Status |

Aktionen: **Jetzt abrufen**, **Diagnose** (eine anonymisierte Zusammenfassung in den Protokollen), **OAuth-Konto trennen**.

## Verwendung

1. Token einfügen (oder OAuth-Client verbinden) und speichern.
2. Im Tab **Entdecken** das Gerät „Concept2 …“ hinzufügen.
3. Die Widgets einem Dashboard hinzufügen und Szenen mit den Auslösern und der Aktion erstellen. Details stehen in der [Dokumentation](docs/de.md).

## Entwicklung

```bash
npm install
npm test                       # node --test, ohne Netzwerk (dokumentiertes Antwortformat)
npm run lint && npm run format:check
npx github:GladysAssistant/integration-store . --skip-image-check
scripts/build-cover.sh         # cover.jpg aus docs/assets/cover.svg
docs/illustrations/render.sh   # docs/assets/widgets.<Sprache>.png
node .github/scripts/release.mjs next
```

Lokal liest das SDK `GLADYS_HOST_API_URL`, `GLADYS_INTEGRATION_TOKEN` und `GLADYS_INTEGRATION_SELECTOR`, und `TZ` setzt die Zeitzone der Tage und Wochen; `DEBUG=gladys-integration-sdk` zeigt die Protokolle des SDK. Die Regeln des Projekts stehen in [CLAUDE.md](CLAUDE.md).

## Release-Prozess

![Release-Pipeline (Illustration)](docs/assets/release-pipeline.svg)

Jeder Merge auf `main` startet die CI und berechnet dann die Version aus den [Conventional Commits](https://www.conventionalcommits.org/) seit dem letzten Tag: `feat` → Minor, `fix` / `perf` → Patch, `!` oder `BREAKING CHANGE` → Major (vor 1.0.0 ein Minor); `docs`, `chore`, `ci`, `test`, `style`, `refactor`, `build` allein veröffentlichen nichts. Der Changelog-Abschnitt wird erzeugt, der Tag gepusht, das Multi-Arch-Image gebaut, dann erhält `main` den Release-Commit, das GitHub Release wird erstellt und ein letzter Job prüft das öffentliche Image, den Store-Validator und das Topic.

- Der Titel des Pull Requests wird zum Squash-Commit und dann zur Changelog-Zeile: Schreibe ihn auf Englisch, für die Nutzer. Bearbeite `CHANGELOG.md` nie von Hand.
- 1.0.0 ist eine Entscheidung: Actions → Release → Run workflow mit `release-as: 1.0.0`. `dry-run` zeigt Version und Notizen, ohne etwas zu veröffentlichen.
- **Geschützter Branch**: Rulesets verlangen einen Pull Request auf `main` und sperren die Tags `v*`; nur der Maintainer und Deploy Keys kommen durch. Das Release pusht mit dem Deploy Key der Umgebung `release` (Secret `RELEASE_DEPLOY_KEY`, nur `main`): Ein Lauf von einem anderen Branch erhält ihn nie. `build.yml` und `github-release.yml` starten nicht bei einem Tag: Das Release ruft sie auf, oder starte sie von Hand (Actions → Run workflow, mit `version` für das Image), um ein Release abzuschließen.

## Fehlerbehebung

Siehe die [Dokumentation](docs/de.md#fehlerbehebung): nichts eingetragen, ein abgelehntes Token, die OAuth-Redirect-URL, ein fehlendes Training, eine Strecke ohne Bestleistung.

## Mitwirken

Issues und Pull Requests sind willkommen. Führe vor einem Pull Request `npm run format:check && npm run lint && npm test` aus und ändere nie einen gespeicherten Schlüssel (externe IDs, Schlüssel von Auslösern und Aktionen: siehe [CLAUDE.md](CLAUDE.md)).

## Sicherheit

Siehe [SECURITY.md](SECURITY.md): Melde Schwachstellen vertraulich. Token und Client-Secret sind Geheimnisse der Konfiguration, werden nur an `log.concept2.com` gesendet und nie protokolliert; die Integration speichert nur deinen Vornamen und deine Ergebnisse und läuft ohne Root-Rechte in ihrem Container.

## Kommende Screenshots

Echte Screenshots des Geräts in Gladys (Tab Entdecken, Geräteseite) ersetzen die generierten Illustrationen, sobald die Integration auf einer echten Instanz mit einem echten Logbook läuft.

## Lizenz

[Apache-2.0](LICENSE). Daten: die Concept2-Logbook-API, mit dem Token jedes Nutzers: siehe [NOTICE](NOTICE). Concept2, RowErg, SkiErg, BikeErg und Logbook sind Marken von Concept2, Inc. Nicht mit Concept2 verbunden.
