// -----------------------------------------------------------------------------
// One Gladys device per linked Logbook: "Concept2 Marie".
//
// External ids: `ext:<selector>:user:<Logbook user id>` and
// `…:user:<id>:<feature key>`. The id is the Logbook user id: renaming the
// user keeps the device.
//
// Features (category / type from the SDK constants; Gladys has no heart rate,
// calorie or stroke rate unit, so these are counters without unit, the unit in
// the name, like the other fitness integrations):
//   - the last workout: distance (m), work time (minutes), pace (seconds per
//     500 m, per 1,000 m on a BikeErg), calories, average heart rate, stroke
//     rate (strokes or rpm a minute), machine (text);
//   - the meters of today (m), of the week, month, season and lifetime (km);
//   - the workouts of the week.
// `should_poll` stays false: the Logbook is read on the integration's own
// timer.
// -----------------------------------------------------------------------------

import {
  DEVICE_FEATURE_CATEGORIES as CATEGORIES,
  DEVICE_FEATURE_TYPES as TYPES,
  DEVICE_FEATURE_UNITS as UNITS,
} from '@gladysassistant/integration-sdk';

import { t, machineLabel } from './i18n.js';
import { paceOf } from './concept2.js';

const DEVICE_TYPE = 'user';
const MODEL = 'Concept2 Logbook (API v1)';

const sensor = { read_only: true, has_feedback: false, keep_history: true };
const counter = (max) => ({
  category: CATEGORIES.COUNTER_SENSOR,
  type: TYPES.SENSOR.INTEGER,
  ...sensor,
  min: 0,
  max,
});
const distance = (unit, max) => ({
  category: CATEGORIES.DISTANCE_SENSOR,
  type: TYPES.SENSOR.DECIMAL,
  unit,
  ...sensor,
  min: 0,
  max,
});
const duration = (unit, max) => ({
  category: CATEGORIES.DURATION,
  type: TYPES.DURATION.DECIMAL,
  unit,
  ...sensor,
  min: 0,
  max,
});

const round = (value, digits = 0) => {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return null;
  }
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
};
const clamp = (value, { min, max }) =>
  value === null ? null : Math.min(max, Math.max(min, value));
const km = (meters) => round(meters / 1000, 3);

// The features: key (eternal), its shape, and its value from the snapshot
// `{ last, totals }` (null: nothing to publish).
const FEATURES = [
  {
    key: 'last_distance',
    shape: distance(UNITS.M, 1000000),
    value: (s) => (s.last ? s.last.distance : null),
  },
  {
    key: 'last_duration',
    shape: duration(UNITS.MINUTES, 1440),
    value: (s) => (s.last ? round(s.last.time / 600, 2) : null),
  },
  {
    key: 'last_pace',
    shape: duration(UNITS.SECONDS, 900),
    value: (s) => paceOf(s.last),
  },
  { key: 'last_calories', shape: counter(20000), value: (s) => s.last?.calories ?? null },
  { key: 'last_heart_rate', shape: counter(250), value: (s) => s.last?.heartRate ?? null },
  { key: 'last_stroke_rate', shape: counter(250), value: (s) => s.last?.strokeRate ?? null },
  {
    key: 'last_machine',
    shape: {
      category: CATEGORIES.TEXT,
      type: TYPES.TEXT.TEXT,
      read_only: true,
      has_feedback: false,
      keep_history: false,
      min: 0,
      max: 0,
    },
    text: true,
    value: (s, language) => (s.last ? machineLabel(s.last.type, language) : null),
  },
  {
    key: 'today_distance',
    shape: distance(UNITS.M, 1000000),
    value: (s) => (s.totals ? s.totals.meters.today : null),
  },
  {
    key: 'week_distance',
    shape: distance(UNITS.KM, 10000),
    value: (s) => (s.totals ? km(s.totals.meters.week) : null),
  },
  {
    key: 'month_distance',
    shape: distance(UNITS.KM, 50000),
    value: (s) => (s.totals ? km(s.totals.meters.month) : null),
  },
  {
    key: 'season_distance',
    shape: distance(UNITS.KM, 200000),
    value: (s) => (s.totals ? km(s.totals.meters.season) : null),
  },
  {
    key: 'lifetime_distance',
    shape: distance(UNITS.KM, 10000000),
    value: (s) => (s.totals ? km(s.totals.meters.lifetime) : null),
  },
  {
    key: 'week_workouts',
    shape: counter(1000),
    value: (s) => (s.totals ? s.totals.weekWorkouts : null),
  },
];

/**
 * @description The ids of a user device.
 * @param {object} gladys - The GladysIntegration instance.
 * @param {string} userId - The Logbook user id.
 * @returns {{ device: string, feature: Function }} The ids.
 */
const idsOf = (gladys, userId) => gladys.externalIds(DEVICE_TYPE, String(userId));

/**
 * @description The Logbook user a device (or feature) external id stands for.
 * @param {unknown} externalId - The external id.
 * @returns {string|null} The Logbook user id.
 * @example
 * userIdOfDevice('ext:concept2:user:1234'); // -> '1234'
 */
function userIdOfDevice(externalId) {
  const match = /:user:(\d{1,20})(?::[a-z0-9_]+)?$/.exec(String(externalId ?? ''));
  return match ? match[1] : null;
}

/**
 * @description The device of a user.
 * @param {object} gladys - The GladysIntegration instance.
 * @param {object} user - `{ userId, name }`.
 * @param {object} [options] - `{ language }`.
 * @returns {object} The discovered device.
 */
function buildDevice(gladys, { userId, name }, { language = 'en' } = {}) {
  const ids = idsOf(gladys, userId);
  return {
    name: name ? t('deviceName', language, { name }) : t('deviceNameDefault', language),
    external_id: ids.device,
    model: MODEL,
    should_poll: false,
    params: [{ name: 'LOGBOOK_USER_ID', value: String(userId) }],
    features: FEATURES.map((spec) => ({
      name: t(`feature_${spec.key}`, language),
      external_id: ids.feature(spec.key),
      ...spec.shape,
    })),
  };
}

/**
 * @description The states of a user device.
 * @param {object} gladys - The GladysIntegration instance.
 * @param {string} userId - The Logbook user id.
 * @param {object} snapshot - `{ last, totals }`.
 * @param {string} language - The language of the text features.
 * @returns {object[]} The states (none for an unknown value).
 */
function buildStates(gladys, userId, snapshot, language = 'en') {
  const ids = idsOf(gladys, userId);
  return FEATURES.flatMap((spec) => {
    const raw = spec.value(snapshot, language);
    if (raw === null || raw === undefined) {
      return [];
    }
    const id = ids.feature(spec.key);
    return spec.text
      ? [{ device_feature_external_id: id, text: String(raw) }]
      : [{ device_feature_external_id: id, state: clamp(raw, spec.shape) }];
  });
}

export { DEVICE_TYPE, MODEL, FEATURES, idsOf, userIdOfDevice, buildDevice, buildStates };
