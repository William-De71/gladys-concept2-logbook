// The discovered device, checked against what the Gladys core expects
// (community thread 11005): every feature carries min / max / read_only /
// has_feedback, `should_poll` is explicit and no `poll_frequency` is sent
// (the Logbook is read on the integration's own timer), category / type pairs and
// units come from the SDK constants and the units the core allows per
// category (DEVICE_FEATURE_UNITS_BY_CATEGORY of server/utils/constants.js).

import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  DEVICE_FEATURE_CATEGORIES as CATEGORIES,
  DEVICE_FEATURE_TYPES as TYPES,
  DEVICE_FEATURE_UNITS as UNITS,
} from '@gladysassistant/integration-sdk';

import { buildDevice, buildStates, FEATURES, userIdOfDevice } from '../src/device.js';
import { LANGUAGES } from '../src/i18n.js';
import { fakeGladys } from './helpers/fakes.js';

// Units the core offers for the categories used here (Gladys 5.3.0);
// counter-sensor and text have none.
const UNITS_BY_CATEGORY = {
  [CATEGORIES.DURATION]: [UNITS.MILLISECONDS, UNITS.SECONDS, UNITS.MINUTES, UNITS.HOURS],
  [CATEGORIES.DISTANCE_SENSOR]: [UNITS.M, UNITS.KM],
  [CATEGORIES.COUNTER_SENSOR]: [],
  [CATEGORIES.TEXT]: [],
};
// Pairs the front knows (deviceFeatureCategory of front/src/config/i18n/en.json).
const PAIRS = [
  `${CATEGORIES.COUNTER_SENSOR}/${TYPES.SENSOR.INTEGER}`,
  `${CATEGORIES.DURATION}/${TYPES.DURATION.INTEGER}`,
  `${CATEGORIES.DURATION}/${TYPES.DURATION.DECIMAL}`,
  `${CATEGORIES.DISTANCE_SENSOR}/${TYPES.SENSOR.DECIMAL}`,
  `${CATEGORIES.TEXT}/${TYPES.TEXT.TEXT}`,
];

const user = { userId: '412233', name: 'Marie' };

test('one device per Logbook, its id from the Logbook user id, never polled by Gladys', () => {
  const device = buildDevice(fakeGladys, user, { language: 'fr' });
  assert.equal(device.external_id, 'ext:test-integration:user:412233');
  assert.equal(device.name, 'Concept2 Marie');
  assert.equal(device.should_poll, false);
  assert.equal(device.poll_frequency, undefined);
  assert.deepEqual(device.params, [{ name: 'LOGBOOK_USER_ID', value: '412233' }]);
  assert.equal(
    buildDevice(fakeGladys, { userId: '1' }, { language: 'de' }).name,
    'Concept2 Logbook',
  );
  assert.equal(userIdOfDevice(device.external_id), '412233');
  assert.equal(userIdOfDevice(`${device.external_id}:week_distance`), '412233');
  assert.equal(userIdOfDevice('ext:x:place:1'), null);
});

test('every feature: required fields, a known pair, an allowed unit, a name in 4 languages', () => {
  for (const language of LANGUAGES) {
    const device = buildDevice(fakeGladys, user, { language });
    assert.equal(device.features.length, FEATURES.length);
    for (const feature of device.features) {
      for (const key of ['min', 'max', 'read_only', 'has_feedback']) {
        assert.notEqual(feature[key], undefined, `${feature.external_id}.${key}`);
      }
      assert.equal(feature.read_only, true);
      assert.ok(feature.min <= feature.max);
      assert.ok(PAIRS.includes(`${feature.category}/${feature.type}`), feature.external_id);
      if (feature.unit !== undefined) {
        assert.ok(UNITS_BY_CATEGORY[feature.category].includes(feature.unit), feature.external_id);
      }
      assert.ok(feature.name && !feature.name.startsWith('feature_'), feature.external_id);
      assert.match(feature.external_id, /^ext:test-integration:user:412233:[a-z0-9_]+$/);
    }
    assert.equal(new Set(device.features.map((f) => f.name)).size, FEATURES.length);
  }
});

test('states: numbers within the bounds, the machine as text, nothing unknown', () => {
  const last = {
    id: 1,
    day: '2026-12-04',
    type: 'bike',
    distance: 10000,
    time: 9600,
    calories: 400,
    heartRate: 151,
    strokeRate: 82,
  };
  const totals = {
    meters: { today: 0, week: 12345, month: 50000, season: 300000, lifetime: 99999999999 },
    weekWorkouts: 3,
  };
  const states = buildStates(fakeGladys, '412233', { last, totals }, 'es');
  const byKey = Object.fromEntries(
    states.map((s) => [s.device_feature_external_id.split(':').pop(), s.state ?? s.text]),
  );
  assert.equal(byKey.last_distance, 10000);
  assert.equal(byKey.last_duration, 16);
  assert.equal(byKey.last_pace, 96, 'per 1,000 m on a BikeErg');
  assert.equal(byKey.last_machine, 'BikeErg');
  assert.equal(byKey.week_distance, 12.345);
  assert.equal(byKey.lifetime_distance, 10000000, 'clamped to max');
  assert.equal(byKey.week_workouts, 3);
  assert.equal(states.find((s) => s.text).state, undefined);
  assert.deepEqual(buildStates(fakeGladys, '412233', { last: null, totals: null }, 'en'), []);
  // A workout without heart rate publishes no heart rate.
  const quiet = buildStates(
    fakeGladys,
    '412233',
    { last: { ...last, heartRate: null }, totals },
    'en',
  );
  assert.equal(
    quiet.some((s) => s.device_feature_external_id.endsWith(':last_heart_rate')),
    false,
  );
});
