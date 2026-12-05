# Changelog

All notable changes to this integration are documented in this file. The format
follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and versions
follow [Semantic Versioning](https://semver.org/). This file is generated at
each release from the Conventional Commits: do not edit it by hand.

## [0.1.0] - unreleased

### Added

- Concept2 Logbook workouts (RowErg, SkiErg, BikeErg and the other Logbook machines) through the official API v1, with a personal token of the Logbook or your own OAuth client.
- A device per Logbook: the last workout (distance, time, pace, calories, heart rate, stroke rate, machine) and the meters of the day, week, month, season and lifetime, with the workouts of the week.
- Scene triggers "Workout logged" (filter: machine), "Personal best" on the standard pieces of the Concept2 rankings (2,000 m, 5,000 m, 30 min…), "Milestone reached" (every million lifetime meters, every 100,000 meters of the season) and "Concept2 challenge started".
- Scene action "Get the Logbook summary", read from memory without any request.
- Dashboard widgets "Last workout" (with a sync button), "Totals" (twelve weeks of meters), "Personal bests" and "Concept2 challenges" (public, no account needed).
- Gentle reading of the Logbook: only what changed since the last reading, the whole Logbook once a day to see deleted workouts, the challenges every six hours.
- English, French, German and Spanish everywhere: settings, devices, widgets, scenes and documentation.

[0.1.0]: https://github.com/William-De71/gladys-concept2-logbook/releases/tag/v0.1.0
