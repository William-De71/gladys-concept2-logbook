// -----------------------------------------------------------------------------
// Entry point of the Concept2 Logbook external integration.
//
// Brings the workouts of a Concept2 Logbook (RowErg, SkiErg, BikeErg) into
// Gladys through the official Logbook API v1, with a personal token or the
// user's own OAuth client:
//   - device: one per linked Logbook, with the last workout and the meters of
//     the day, week, month, season and lifetime (see src/device.js);
//   - scene triggers: workout logged, personal best, milestone, new challenge;
//   - scene action: read the latest values;
//   - dashboard widgets: last workout, totals, records, challenges.
//
// This file only wires the SDK client: the handlers are in src/app.js.
//
// Environment variables provided by the Gladys supervisor:
//   GLADYS_HOST_API_URL / GLADYS_INTEGRATION_TOKEN / GLADYS_INTEGRATION_SELECTOR
//   TZ (the timezone of Gladys: "today" and the weeks follow it)
// The SDK reads them automatically: `new GladysIntegration()` is enough.
// -----------------------------------------------------------------------------

import { readFileSync } from 'node:fs';
import { GladysIntegration, logger } from '@gladysassistant/integration-sdk';
import { createApp } from './src/app.js';

const { version } = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8'));

const gladys = new GladysIntegration();
createApp(gladys);

// --- Startup -----------------------------------------------------------------------
logger.info(`Starting the Concept2 Logbook integration ${version}...`);
gladys.connect().catch((err) => {
  logger.error('Initial connection failed', err);
  process.exit(1);
});
