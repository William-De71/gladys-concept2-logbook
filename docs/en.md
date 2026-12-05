# Concept2 Logbook

## Overview

The [Concept2 Logbook](https://log.concept2.com) keeps every workout of your RowErg, SkiErg and BikeErg: ErgData, the USB stick of the PM5 or the web send them there. This integration reads it through the official Logbook API and brings into Gladys:

- the **last workout**: distance, time, pace, calories, heart rate, stroke rate and machine;
- your **meters** of the day, week, month, season (May to April) and lifetime;
- your **personal bests** on the standard pieces of the Concept2 rankings (500 m, 2,000 m, 5,000 m, 30 min…);
- the **Concept2 challenges** open now and coming soon (Holiday Challenge, Global Marathon…).

Gladys only reads your Logbook: it never adds, changes nor deletes a workout.

![The Last workout, Totals, Personal bests and Concept2 challenges widgets, on a made-up Logbook (generated illustration, not a screenshot)](https://raw.githubusercontent.com/William-De71/gladys-concept2-logbook/main/docs/assets/widgets.en.png)

## Requirements

- Gladys Assistant 5.3.0 or later.
- A free Concept2 Logbook account (the one of ErgData), with your workouts in it.
- Internet access from Gladys.
- One of these two ways in:
  - **a personal token** (simplest, advised by Concept2 for personal use): sign in to [log.concept2.com](https://log.concept2.com), open **Edit Profile > Applications**, generate a token for "Concept2 Logbook API integration" and copy it;
  - **your own OAuth client**: in the API key portal of [log.concept2.com/developers](https://log.concept2.com/developers/documentation/), create a client with the scopes `user:read` and `results:read` and the redirect URL `https://my.gladysassistant.com/redirect/oauth`. Reading data needs no approval from Concept2.

## Configuration

1. Install the integration from **Integrations** (Concept2 Logbook).
2. Paste your **personal token** and save. Or enter the **Client ID** and **Client Secret** of your OAuth client, save, then press **Connect with Concept2** and accept.
3. The status shows "Connected to the Concept2 Logbook (your first name)".
4. In the **Discover** tab, add the device "Concept2 <first name>".

| Field              | Default          | What it does                                                         |
| ------------------ | ---------------- | -------------------------------------------------------------------- |
| Personal token     |                  | The token of your Logbook. When set, the OAuth client is not used.   |
| Client ID / Secret |                  | Your own OAuth client, then the Connect button.                      |
| Reading interval   | Every 30 minutes | How often Gladys asks the Logbook for new workouts (15, 30 or 60).   |
| Language           | Automatic        | Device and feature names, machine names, scene texts and the status. |

Each reading is one request for what changed since the last one; the whole Logbook is read again once a day, to see deleted workouts. The public challenges are read every six hours. The token or the client stays in Gladys; only your first name and your results are kept, in the data of the integration.

## Usage

### Devices

One device per Logbook, "Concept2 <first name>", read-only:

- **Last workout**: distance (m), time (min), pace (seconds per 500 m, per 1,000 m on a BikeErg), calories (kcal), average heart rate (bpm), stroke rate (strokes or rpm a minute), machine.
- **Meters today** (m), **distance this week, this month, this season and lifetime** (km), **workouts this week**.

A value the workout does not have (no heart rate belt, a web entry) is left out. Weeks start on Monday, in the timezone of Gladys.

### Scenes

Triggers:

- **Concept2: workout logged**: a new workout reached the Logbook. Filter: machine. Variables: distance, time, pace, calories, heart rate, stroke rate, drag factor, standard piece, summary.
- **Concept2: personal best**: the new workout is your best ever on a standard piece (a single 2,000 m, 30 min… of the Concept2 rankings) on that machine, or your first one. Filters: machine, piece. Variables: time, previous best, improvement, summary.
- **Concept2: milestone reached**: your lifetime meters passed another million, or your season meters another 100,000. Filter: lifetime or season.
- **Concept2: challenge started**: a new Concept2 challenge opened (no account needed).

The first reading is a reference: no trigger replays your history, and a workout older than two days is not announced.

Action **Concept2: read the Logbook summary**: the last workout, the meters of the day, week, month, season and lifetime, your RowErg 2,000 m best and a summary sentence, from memory, without any request.

Examples:

- "Workout logged", RowErg → turn the living room fan off and send "{{triggerEvent.data.summary}}".
- "Personal best", piece 2,000 m → play a fanfare on the speaker.
- "Milestone reached", lifetime → notify "{{triggerEvent.data.summary}}".

### Widgets

- **Last workout**: six tiles (distance, time, pace, stroke rate, heart rate, calories), the week so far and a **Sync now** button.
- **Concept2 totals**: the kilometers of the last twelve weeks as bars and the week, month, season and lifetime totals (setting: machine).
- **Personal bests**: your best on each standard piece of a machine (setting: RowErg, SkiErg or BikeErg).
- **Concept2 challenges**: the challenges open now and those starting within 30 days, with their link.

## Troubleshooting

- **"Paste a personal token of your Logbook, or enter your OAuth client"**: nothing is set yet; see Requirements.
- **"Concept2 refused the personal token"**: the token was revoked or mistyped. Generate a new one in the Logbook and paste it.
- **"Concept2 refused the connection"** (OAuth): press **Connect with Concept2** again. Check that the redirect URL of your client is exactly `https://my.gladysassistant.com/redirect/oauth`.
- **A workout is missing**: it reaches Gladys at the next reading (up to the interval chosen). Press **Sync now** on the widget or in the configuration.
- **No personal best for a piece**: only single pieces of an exact distance or time count, as in the Concept2 rankings (a 2,000 m set on the monitor, not a Just Row of 2,000 m).
- **Diagnostic** (configuration screen) writes an anonymized summary in the **Logs** tab, to attach to a bug report. In developer mode, `DEBUG=gladys-integration-sdk` adds the SDK logs.
