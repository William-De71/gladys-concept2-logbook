// The manifest, tied to the code: type, versions, permissions, store limits,
// and every key users store (they are forever: this test lists them on
// purpose, a change here needs a migration).

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';
import { TRIGGERS, SCENE_ACTIONS, TRIGGER_VARIABLES, ACTION_OUTPUTS } from '../src/events.js';
import { ACTIONS } from '../src/app.js';
import { WIDGETS, TOTALS_MACHINES, RECORDS_MACHINES } from '../src/widgets.js';
import { AUTO_LANGUAGE, INTERVALS, DEFAULT_INTERVAL, ACCOUNT_FIELD } from '../src/config.js';
import { PIECES, FAMILIES } from '../src/concept2.js';
import { LANGUAGES } from '../src/i18n.js';

const read = (path) => JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf8'));
const source = (path) => readFileSync(new URL(path, import.meta.url), 'utf8');
const manifest = read('../gladys-assistant-integration.json');
const pkg = read('../package.json');
const byKey = (list) => new Map((list ?? []).map((entry) => [entry.key, entry]));
const values = (field) => field.options.map((option) => option.value);
const keys = (list) => (list ?? []).map((entry) => entry.key);

test('a device integration, in lockstep with package.json, at 0.x until 1.0.0 is decided', () => {
  assert.equal(manifest.type, 'device');
  assert.equal(manifest.name, 'Concept2 Logbook');
  assert.equal(manifest.version, pkg.version);
  assert.equal(
    manifest.docker_image,
    `ghcr.io/william-de71/gladys-concept2-logbook:${pkg.version}`,
  );
  assert.equal(
    manifest.cover_image,
    'https://raw.githubusercontent.com/William-De71/gladys-concept2-logbook/main/cover.jpg',
  );
  assert.equal(pkg.license, 'Apache-2.0');
  assert.equal(manifest.gladys_version, '>=5.3.0');
  assert.deepEqual(manifest.categories, ['leisure', 'services']);
  assert.equal(manifest.countries, undefined, 'the Logbook is worldwide');
});

test('cloud only, no permission, the Logbook as only server', () => {
  assert.deepEqual(manifest.transports, ['cloud']);
  for (const key of ['location', 'network_wake', 'containers', 'network_discovery', 'webhooks']) {
    assert.equal(manifest[key], undefined, key);
  }
  assert.match(source('../src/concept2-api.js'), /'https:\/\/log\.concept2\.com'/);
  for (const file of [
    'app',
    'device',
    'events',
    'widgets',
    'stats',
    'concept2',
    'config',
    'store',
  ]) {
    assert.doesNotMatch(source(`../src/${file}.js`), /fetch\(|'https:\/\//, file);
  }
});

test('the secrets are secrets; the oauth2 field is the one of the code', () => {
  const config = byKey(manifest.config_schema);
  assert.equal(config.get('personal_token').type, 'secret');
  assert.equal(config.get('client_secret').type, 'secret');
  assert.equal(config.get(ACCOUNT_FIELD).type, 'oauth2');
  for (const key of ['personal_token', 'client_id', 'client_secret']) {
    assert.equal(config.get(key).required, false, key);
  }
});

test('the keys users store', () => {
  assert.deepEqual(keys(manifest.config_schema), [
    'intro',
    'personal_token',
    'oauth_intro',
    'client_id',
    'client_secret',
    'logbook_account',
    'options_intro',
    'interval',
    'language',
  ]);
  assert.deepEqual(keys(manifest.actions), Object.values(ACTIONS));
  assert.deepEqual(keys(manifest.widgets), Object.values(WIDGETS));
  assert.deepEqual(keys(manifest.scene_triggers), Object.values(TRIGGERS));
  assert.deepEqual(keys(manifest.scene_actions), Object.values(SCENE_ACTIONS));
  const widgets = byKey(manifest.widgets);
  assert.deepEqual(keys(widgets.get('last_workout').settings), []);
  assert.deepEqual(values(byKey(widgets.get('totals').settings).get('machine')), TOTALS_MACHINES);
  assert.deepEqual(values(byKey(widgets.get('records').settings).get('machine')), RECORDS_MACHINES);
  assert.deepEqual(keys(widgets.get('challenges').settings), []);
  const triggers = byKey(manifest.scene_triggers);
  const fields = (key) => byKey(triggers.get(key).fields);
  for (const [key, variables] of Object.entries(TRIGGER_VARIABLES)) {
    assert.deepEqual(keys(triggers.get(key).variables), variables, key);
  }
  assert.deepEqual([...fields('workout_logged').keys()], ['user', 'machine']);
  assert.deepEqual(values(fields('workout_logged').get('machine')), FAMILIES);
  assert.deepEqual([...fields('personal_best').keys()], ['user', 'machine', 'piece']);
  assert.deepEqual(values(fields('personal_best').get('machine')), ['rower', 'skierg', 'bike']);
  assert.deepEqual(values(fields('personal_best').get('piece')), PIECES);
  assert.deepEqual([...fields('milestone_reached').keys()], ['user', 'scope']);
  assert.deepEqual(values(fields('milestone_reached').get('scope')), ['lifetime', 'season']);
  assert.equal(triggers.get('challenge_started').fields, undefined);
  for (const key of ['workout_logged', 'personal_best', 'milestone_reached']) {
    assert.equal(fields(key).get('user').source, 'devices', key);
  }
  const action = manifest.scene_actions[0];
  assert.deepEqual(keys(action.fields), ['user']);
  assert.deepEqual(keys(action.outputs), ACTION_OUTPUTS);
  const app = source('../src/app.js');
  for (const widget of ['LAST_WORKOUT', 'TOTALS', 'RECORDS', 'CHALLENGES']) {
    assert.match(app, new RegExp(`onWidgetGet\\(WIDGETS\\.${widget}`), widget);
  }
  assert.match(app, /onWidgetAction\(WIDGETS\.LAST_WORKOUT/);
  assert.match(app, /onSceneAction\(SCENE_ACTION_KEYS\.GET_SUMMARY/);
  for (const action of ['REFRESH', 'DIAGNOSTIC', 'DISCONNECT']) {
    assert.match(app, new RegExp(`onAction\\(ACTIONS\\.${action}`), action);
  }
});

test('mirrors the values of the code', () => {
  const config = byKey(manifest.config_schema);
  assert.deepEqual(values(config.get('language')), [AUTO_LANGUAGE, ...LANGUAGES]);
  assert.deepEqual(values(config.get('interval')), INTERVALS.map(String));
  assert.equal(config.get('interval').default, String(DEFAULT_INTERVAL));
});

test('limits of the store: sizes, timeouts, catalog fields', () => {
  const size = statSync(new URL('../gladys-assistant-integration.json', import.meta.url)).size;
  assert.ok(size < 100 * 1024, `${size} bytes`);
  for (const action of [...manifest.scene_actions, ...manifest.actions]) {
    assert.ok(action.timeout_seconds >= 5 && action.timeout_seconds <= 120, action.key);
  }
  for (const widget of manifest.widgets) {
    for (const setting of widget.settings ?? []) {
      assert.ok(!['secret', 'oauth2', 'account_link'].includes(setting.type), setting.key);
    }
  }
  for (const trigger of manifest.scene_triggers) {
    assert.ok((trigger.fields ?? []).length <= 10 && trigger.variables.length <= 20, trigger.key);
  }
  assert.ok(manifest.scene_actions[0].outputs.length <= 20);
  assert.ok(manifest.keywords.length >= 1 && manifest.keywords.length <= 10);
  const normalized = manifest.keywords.map((keyword) => keyword.trim().toLowerCase());
  assert.equal(new Set(normalized).size, normalized.length, 'keywords are unique');
  for (const keyword of normalized) assert.ok(keyword.length >= 2 && keyword.length <= 30, keyword);
  const cover = readFileSync(new URL('../cover.jpg', import.meta.url));
  assert.ok(cover.length < 150 * 1024, `cover.jpg: ${cover.length} bytes`);
});
