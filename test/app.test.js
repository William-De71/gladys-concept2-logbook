// The whole integration against the fake Gladys of the SDK
// (`@gladysassistant/integration-sdk/testing`), which checks the discovered
// devices, the states and the scene events like the host API does, and a
// fake Concept2 Logbook (test/helpers/fakes.js).

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import { validateWidgetContent } from '@gladysassistant/integration-sdk';

import {
  createApp,
  ACTIONS,
  SCENE_ACTION_KEYS,
  REFRESH_MIN_INTERVAL_MS,
  FULL_SYNC_EVERY_MS,
  CHALLENGES_EVERY_MS,
  fingerprint,
} from '../src/app.js';
import { WIDGETS, WIDGET_ACTIONS } from '../src/widgets.js';
import { ACTION_OUTPUTS, TRIGGER_VARIABLES } from '../src/events.js';
import { INTERNAL_KEYS } from '../src/config.js';
import { SCOPES } from '../src/concept2-api.js';
import { MINUTE_MS, HOUR_MS } from '../src/time.js';
import { NOW, TZ, USER_ID, result, answers } from './helpers/concept2-data.js';
import {
  CLIENT,
  PERSONAL,
  OAUTH_CONFIG,
  TOKEN_CONFIG,
  REDIRECT,
  silent,
  fakeConcept2,
  storePath,
} from './helpers/fakes.js';

const DEVICE = `ext:test-integration:user:${USER_ID}`;

/**
 * @description The integration, connected to a fake Gladys and a fake Logbook.
 * @param {object} [options] - `{ config, server, path, now, gladys }`.
 * @returns {Promise<object>} `{ gladys, app, server, clock, path }`.
 */
async function startApp({
  config = TOKEN_CONFIG,
  server = fakeConcept2(),
  path = storePath(),
  now = NOW,
  gladys = createFakeGladys({ config }),
} = {}) {
  const clock = { now };
  const app = createApp(gladys, {
    fetch: server,
    storePath: path,
    now: () => clock.now,
    timeZone: TZ,
    timers: false,
    logger: silent,
  });
  await gladys.connect();
  await app.whenReady();
  return { gladys, app, server, clock, path };
}

/**
 * @description A started integration whose device was created.
 * @param {object} [options] - startApp options.
 * @returns {Promise<object>} startApp result.
 */
async function createdApp(options) {
  const started = await startApp(options);
  const device = started.gladys.fake.discoveredDevices.find((d) => d.external_id === DEVICE);
  assert.ok(device, 'the Logbook is offered');
  await started.gladys.fake.deviceCreated(device);
  return started;
}

/**
 * @description Click Connect, come back from Concept2 with a code.
 * @param {object} gladys - The fake Gladys.
 * @param {string} [code] - The code.
 * @returns {Promise<object>} `{ url, ack }`.
 */
async function link(gladys, code = 'auth-code-1') {
  const start = await gladys.fake.oauthAuthorizeUrl('logbook_account', REDIRECT);
  assert.equal(start.success, true, start.error);
  const url = new URL(start.data.authorize_url);
  const ack = await gladys.fake.oauthCallback('logbook_account', {
    code,
    state: url.searchParams.get('state'),
    redirectUri: REDIRECT,
  });
  return { url, ack };
}

test('without any sign-in: a status asking for it, only the public challenges are read', async (t) => {
  const { gladys, server } = await startApp({ config: {} });
  t.after(() => gladys.fake.shutdown());
  assert.deepEqual(
    server.requests.map((request) => request.name),
    ['current', 'upcoming'],
  );
  assert.equal(gladys.fake.connectionStatus.connected, false);
  assert.match(gladys.fake.connectionStatus.message.fr, /jeton personnel/);
  assert.equal(gladys.fake.discoveredDevices.length, 0);
  const widget = await gladys.fake.widgetGet(WIDGETS.CHALLENGES, { language: 'fr' });
  assert.equal(widget.data.content.components[0].items[0].title, 'Holiday Challenge');
  const start = await gladys.fake.oauthAuthorizeUrl('logbook_account', REDIRECT);
  assert.equal(start.success, false);
});

test('personal token: the user, the whole Logbook once, a device with its states, no event', async (t) => {
  const { gladys, server } = await createdApp();
  t.after(() => gladys.fake.shutdown());
  const me = server.calls('me');
  assert.equal(me.length, 1);
  assert.equal(me[0].headers.Authorization, `Bearer ${PERSONAL}`);
  assert.equal(me[0].headers.Accept, 'application/vnd.c2logbook.v1+json');
  const results = server.calls('results');
  assert.equal(results.length, 1);
  assert.equal(results[0].query.get('number'), '250');
  assert.equal(results[0].query.has('updated_after'), false);
  assert.equal(gladys.fake.connectionStatus.connected, true);
  assert.match(gladys.fake.connectionStatus.message.fr, /Connecté au Logbook Concept2 \(Marie\)/);
  const device = gladys.fake.discoveredDevices[0];
  assert.equal(device.name, 'Concept2 Marie');
  assert.equal(device.should_poll, false);
  const state = (key) => gladys.fake.lastState(`${DEVICE}:${key}`);
  assert.equal(state('last_distance'), 2000);
  assert.equal(state('last_duration'), 7.21);
  assert.equal(state('last_pace'), 108.1);
  assert.equal(state('last_calories'), 128);
  assert.equal(state('last_heart_rate'), 168);
  assert.equal(state('last_stroke_rate'), 29);
  assert.equal(state('last_machine'), 'RowErg');
  assert.equal(state('today_distance'), 0);
  // Week of Monday 30 November: 2,000 + 6,000 m.
  assert.equal(state('week_distance'), 8);
  assert.equal(state('week_workouts'), 2);
  assert.equal(state('month_distance'), 8);
  // Season 2027 (since 1 May 2026): every workout but the April one.
  assert.equal(state('season_distance'), 30.31);
  assert.equal(state('lifetime_distance'), 1020.31);
  // The first reading is a baseline.
  assert.equal(gladys.fake.sceneEvents.length, 0);
});

test('/data keeps no personal detail nor token', async (t) => {
  const { gladys, path } = await createdApp();
  t.after(() => gladys.fake.shutdown());
  const kept = readFileSync(path, 'utf8');
  for (const secret of [PERSONAL, 'Never-Kept', 'never.kept@example.com', 'Private comment']) {
    assert.equal(kept.includes(secret), false, secret);
  }
  assert.match(kept, /"name":"Marie"/);
});

test('next readings only ask what changed; a new workout fires workout_logged', async (t) => {
  const { gladys, server, app, clock } = await createdApp();
  t.after(() => gladys.fake.shutdown());
  const firstAt = clock.now;
  clock.now += 31 * MINUTE_MS;
  server.changed = [
    result({
      id: 9100,
      date: '2026-12-05 08:05:00',
      distance: 5000,
      time: 11400,
      workout_type: 'JustRow',
      stroke_rate: 25,
      calories_total: 310,
    }),
  ];
  assert.equal(await app.read(), true);
  const incremental = server.calls('results').at(-1);
  assert.equal(
    incremental.query.get('updated_after'),
    new Date(firstAt - 10 * MINUTE_MS).toISOString().slice(0, 19).replace('T', ' '),
  );
  assert.equal(server.calls('me').length, 1, 'the user is read once');
  const events = gladys.fake.sceneEvents.filter((e) => e.key === 'workout_logged');
  assert.equal(events.length, 1);
  const data = events[0].data;
  assert.deepEqual(Object.keys(data).sort(), [...TRIGGER_VARIABLES.workout_logged].sort());
  assert.equal(data.user, DEVICE);
  assert.equal(data.user_name, 'Marie');
  assert.equal(data.machine, 'rower');
  assert.equal(data.distance, 5000);
  assert.equal(data.time_text, '19:00.0');
  assert.equal(data.pace_text, '1:54.0');
  assert.equal(data.date, '2026-12-05');
  assert.equal(data.time_of_day, '08:05');
  assert.equal(data.summary, 'RowErg · 5\u202f000 m en 19:00.0 (1:54.0 /500m)');
  assert.equal(gladys.fake.lastState(`${DEVICE}:today_distance`), 5000);
  assert.equal(gladys.fake.lastState(`${DEVICE}:week_distance`), 13);
  // The same workout again (an edit) fires nothing.
  clock.now += 31 * MINUTE_MS;
  server.changed = [result({ id: 9100, date: '2026-12-05 08:05:00', distance: 5000, time: 11400 })];
  await app.read();
  assert.equal(gladys.fake.sceneEvents.filter((e) => e.key === 'workout_logged').length, 1);
});

test('a faster 2,000 m fires personal_best with the improvement; an older upload fires nothing', async (t) => {
  const { gladys, server, app, clock } = await createdApp();
  t.after(() => gladys.fake.shutdown());
  clock.now += 31 * MINUTE_MS;
  server.changed = [
    result({
      id: 9101,
      date: '2026-12-05 09:00:00',
      distance: 2000,
      time: 4290,
      workout_type: 'FixedDistanceSplits',
    }),
    result({ id: 7000, date: '2026-10-01 09:00:00', distance: 1000, time: 2000 }),
  ];
  await app.read();
  const keys = gladys.fake.sceneEvents.map((e) => e.key);
  assert.deepEqual(keys, ['workout_logged', 'personal_best']);
  const best = gladys.fake.sceneEvents[1].data;
  assert.deepEqual(Object.keys(best).sort(), [...TRIGGER_VARIABLES.personal_best].sort());
  assert.equal(best.piece, 'd2000');
  assert.equal(best.time_text, '7:09.0');
  assert.equal(best.previous_text, '7:12.4');
  assert.equal(best.improvement_text, '-0:03.4');
  assert.equal(best.first, false);
  assert.match(best.summary, /Nouveau record personnel RowErg sur 2\s000 m : 7:09.0/);
});

test('the first 30-minute piece on the SkiErg is a first personal best', async (t) => {
  const { gladys, server, app, clock } = await createdApp();
  t.after(() => gladys.fake.shutdown());
  clock.now += 31 * MINUTE_MS;
  server.changed = [
    result({
      id: 9102,
      type: 'skierg',
      date: '2026-12-05 09:30:00',
      distance: 6800,
      time: 18000,
      workout_type: 'FixedTimeSplits',
    }),
  ];
  await app.read();
  const best = gladys.fake.sceneEvents.find((e) => e.key === 'personal_best').data;
  assert.equal(best.piece, 't30');
  assert.equal(best.machine, 'skierg');
  assert.equal(best.first, true);
  assert.equal(best.previous_text, '');
});

test('milestones: the season passes 100,000 m', async (t) => {
  const { gladys, server, app, clock } = await createdApp();
  t.after(() => gladys.fake.shutdown());
  clock.now += 31 * MINUTE_MS;
  server.changed = [
    result({ id: 9103, date: '2026-12-05 09:30:00', distance: 70000, time: 170000 }),
  ];
  await app.read();
  const milestones = gladys.fake.sceneEvents.filter((e) => e.key === 'milestone_reached');
  assert.equal(milestones.length, 1);
  const data = milestones[0].data;
  assert.deepEqual(Object.keys(data).sort(), [...TRIGGER_VARIABLES.milestone_reached].sort());
  assert.equal(data.scope, 'season');
  assert.equal(data.meters, 100000);
  assert.equal(data.season, 2027);
});

test('the whole Logbook is read again once a day: a deleted workout disappears', async (t) => {
  const { gladys, server, app, clock } = await createdApp();
  t.after(() => gladys.fake.shutdown());
  server.answers.results = server.answers.results.filter((r) => r.id !== 9001);
  clock.now += FULL_SYNC_EVERY_MS + MINUTE_MS;
  await app.read();
  assert.equal(server.calls('results').at(-1).query.has('updated_after'), false);
  assert.equal(gladys.fake.lastState(`${DEVICE}:last_distance`), 6000);
  assert.equal(gladys.fake.sceneEvents.length, 0);
});

test('results are read page after page', async (t) => {
  const many = answers();
  many.results = Array.from({ length: 600 }, (_, index) =>
    result({ id: 20000 + index, date: '2026-06-01 10:00:00', distance: 1000, time: 2400 }),
  );
  const { gladys, server } = await createdApp({ server: fakeConcept2({ answers: many }) });
  t.after(() => gladys.fake.shutdown());
  assert.deepEqual(
    server.calls('results').map((request) => request.query.get('page')),
    ['1', '2', '3'],
  );
  assert.equal(gladys.fake.lastState(`${DEVICE}:lifetime_distance`), 600);
});

test('a refused personal token stops the readings until a new one is saved', async (t) => {
  const server = fakeConcept2();
  const { gladys, app, clock } = await createdApp({ server });
  t.after(() => gladys.fake.shutdown());
  server.personalRevoked = true;
  clock.now += 31 * MINUTE_MS;
  assert.equal(await app.read(), false);
  assert.equal(gladys.fake.connectionStatus.connected, false);
  assert.match(gladys.fake.connectionStatus.message.en, /refused the personal token/);
  const before = server.requests.length;
  clock.now += 31 * MINUTE_MS;
  assert.equal(await app.read(), false);
  assert.equal(
    server.requests.filter((r) => r.name === 'me' || r.name === 'results').length,
    server.requests.slice(0, before).filter((r) => r.name === 'me' || r.name === 'results').length,
    'nothing asked with the refused token',
  );
  const widget = await gladys.fake.widgetGet(WIDGETS.LAST_WORKOUT, { language: 'de' });
  assert.match(widget.data.content.components[0].text, /persönliche Token abgelehnt/);
});

test('a server error retries later, keeps the values and says when', async (t) => {
  const server = fakeConcept2();
  const { gladys, app, clock } = await createdApp({ server });
  t.after(() => gladys.fake.shutdown());
  server.errors.results = 503;
  clock.now += 31 * MINUTE_MS;
  assert.equal(await app.read(), false);
  assert.match(
    gladys.fake.connectionStatus.message.fr,
    /indisponible \(HTTP 503\) : nouvel essai dans 5 min/,
  );
  assert.equal(app.getRetryAt(), clock.now + 5 * MINUTE_MS);
  assert.equal(gladys.fake.lastState(`${DEVICE}:last_distance`), 2000);
});

test('OAuth: Connect gives the Logbook authorization URL with the read scopes and a state', async (t) => {
  const { gladys } = await startApp({ config: OAUTH_CONFIG });
  t.after(() => gladys.fake.shutdown());
  assert.match(gladys.fake.connectionStatus.message.en, /press "Connect"/);
  const start = await gladys.fake.oauthAuthorizeUrl('logbook_account', REDIRECT);
  const url = new URL(start.data.authorize_url);
  assert.equal(url.origin + url.pathname, 'https://log.concept2.com/oauth/authorize');
  assert.equal(url.searchParams.get('client_id'), CLIENT.id);
  assert.equal(url.searchParams.get('response_type'), 'code');
  assert.equal(url.searchParams.get('redirect_uri'), REDIRECT);
  assert.equal(url.searchParams.get('scope'), SCOPES.join(','));
  assert.equal(url.searchParams.get('scope'), 'user:read,results:read');
  const state = url.searchParams.get('state');
  assert.match(state, /^[\w-]{22}$/);
  assert.equal(gladys.fake.config[INTERNAL_KEYS.oauthState], state);
});

test('OAuth: one code exchange with the scope, the tokens stored, a reading', async (t) => {
  const { gladys, server } = await startApp({ config: OAUTH_CONFIG });
  t.after(() => gladys.fake.shutdown());
  const { ack } = await link(gladys);
  assert.equal(ack.success, true, ack.error);
  const tokens = server.calls('token');
  assert.equal(tokens.length, 1);
  assert.deepEqual(tokens[0].form, {
    client_id: CLIENT.id,
    client_secret: CLIENT.secret,
    grant_type: 'authorization_code',
    scope: 'user:read,results:read',
    code: 'auth-code-1',
    redirect_uri: REDIRECT,
  });
  assert.equal(gladys.fake.config[INTERNAL_KEYS.refreshToken], server.tokens.refresh);
  assert.equal(gladys.fake.config[INTERNAL_KEYS.userId], USER_ID);
  assert.equal(gladys.fake.config[INTERNAL_KEYS.usedCodes], fingerprint('auth-code-1'));
  assert.equal(gladys.fake.connectionStatus.connected, true);
  assert.equal(gladys.fake.discoveredDevices[0].external_id, DEVICE);
  // The same code again never reaches Concept2.
  const again = await gladys.fake.oauthCallback('logbook_account', {
    code: 'auth-code-1',
    state: 'whatever',
    redirectUri: REDIRECT,
  });
  assert.equal(again.success, true);
  assert.equal(server.calls('token').length, 1);
  assert.equal(server.revoked, false);
});

test('OAuth: a wrong state is refused before any request', async (t) => {
  const { gladys, server } = await startApp({ config: OAUTH_CONFIG });
  t.after(() => gladys.fake.shutdown());
  await gladys.fake.oauthAuthorizeUrl('logbook_account', REDIRECT);
  const ack = await gladys.fake.oauthCallback('logbook_account', {
    code: 'auth-code-9',
    state: 'not-the-state',
    redirectUri: REDIRECT,
  });
  assert.equal(ack.success, false);
  assert.equal(server.calls('token').length, 0);
});

test('OAuth: an expired access token is renewed once, the new pair stored before use', async (t) => {
  const { gladys, server, app, clock } = await startApp({ config: OAUTH_CONFIG });
  t.after(() => gladys.fake.shutdown());
  await link(gladys);
  const firstRefresh = server.tokens.refresh;
  // The token ends within the margin: renewed before the request.
  clock.now += 7 * 24 * HOUR_MS;
  await Promise.all([app.read(), app.read()]);
  assert.deepEqual(server.refreshes, [firstRefresh]);
  assert.equal(server.calls('token').at(-1).form.scope, 'user:read,results:read');
  assert.equal(gladys.fake.config[INTERNAL_KEYS.refreshToken], server.tokens.refresh);
  // A 401 on a fresh token: renewed once, then the reading goes on.
  server.expired = true;
  clock.now += 31 * MINUTE_MS;
  assert.equal(await app.read(), true);
  assert.equal(server.refreshes.length, 2);
});

test('OAuth: a refused refresh asks to connect again and stops the requests', async (t) => {
  const { gladys, server, app, clock } = await startApp({ config: OAUTH_CONFIG });
  t.after(() => gladys.fake.shutdown());
  await link(gladys);
  server.revoked = true;
  clock.now += 7 * 24 * HOUR_MS;
  assert.equal(await app.read(), false);
  assert.equal(gladys.fake.config[INTERNAL_KEYS.lost], 'true');
  assert.match(gladys.fake.connectionStatus.message.fr, /appuyez de nouveau sur « Connecter »/);
  const count = server.requests.length;
  clock.now += HOUR_MS;
  await app.read();
  assert.equal(
    server.requests.filter((r) => r.name !== 'current' && r.name !== 'upcoming').length,
    server.requests.slice(0, count).filter((r) => r.name !== 'current' && r.name !== 'upcoming')
      .length,
  );
});

test('OAuth: unlink forgets the tokens; with a personal token it explains instead', async (t) => {
  const { gladys } = await startApp({ config: OAUTH_CONFIG });
  t.after(() => gladys.fake.shutdown());
  await link(gladys);
  const ack = await gladys.fake.action(ACTIONS.DISCONNECT);
  assert.match(ack.data.message.en, /tokens were forgotten/);
  assert.equal(gladys.fake.config[INTERNAL_KEYS.refreshToken], '');
  assert.equal(gladys.fake.discoveredDevices.length, 0);

  const other = await startApp();
  t.after(() => other.gladys.fake.shutdown());
  const explained = await other.gladys.fake.action(ACTIONS.DISCONNECT);
  assert.match(explained.data.message.en, /clear the field/);
});

test('a restart fires nothing again and reads only what changed (the store in /data)', async (t) => {
  const server = fakeConcept2();
  const path = storePath();
  const first = await createdApp({ server, path });
  first.gladys.fake.shutdown();
  const restarted = createFakeGladys({
    config: TOKEN_CONFIG,
    devices: [...first.gladys.fake.devices],
  });
  const again = await startApp({ server, path, gladys: restarted, now: NOW + 2 * HOUR_MS });
  t.after(() => again.gladys.fake.shutdown());
  assert.equal(restarted.fake.sceneEvents.length, 0);
  assert.equal(server.calls('results').at(-1).query.has('updated_after'), true);
  // The personal token is checked again after a restart (another token may be another Logbook).
  assert.equal(server.calls('me').length, 2);
});

test('challenges: read every six hours, a new one fires challenge_started', async (t) => {
  const server = fakeConcept2();
  const { gladys, app, clock } = await createdApp({ server });
  t.after(() => gladys.fake.shutdown());
  assert.equal(server.calls('current').length, 1);
  clock.now += 31 * MINUTE_MS;
  await app.read();
  assert.equal(server.calls('current').length, 1, 'not before six hours');
  server.answers.current = [
    ...server.answers.current,
    {
      key: 'new-year',
      name: 'New Year Challenge',
      season: 2027,
      start: '2026-12-05',
      end: '2027-01-31',
      description: 'Row, ski or ride every day of January',
      short_description: 'Every day',
      link: 'https://log.concept2.com/challenges/new-year',
    },
  ];
  clock.now += CHALLENGES_EVERY_MS;
  await app.read();
  const events = gladys.fake.sceneEvents.filter((e) => e.key === 'challenge_started');
  assert.equal(events.length, 1);
  assert.deepEqual(
    Object.keys(events[0].data).sort(),
    [...TRIGGER_VARIABLES.challenge_started].sort(),
  );
  assert.equal(events[0].data.challenge, 'new-year');
  assert.equal(events[0].data.description, 'Every day');
});

test('every widget, in every language, passes the validator of the SDK', async (t) => {
  const { gladys } = await createdApp();
  t.after(() => gladys.fake.shutdown());
  const cases = [
    [WIDGETS.LAST_WORKOUT, {}],
    [WIDGETS.TOTALS, {}],
    [WIDGETS.TOTALS, { machine: 'skierg' }],
    [WIDGETS.RECORDS, {}],
    [WIDGETS.RECORDS, { machine: 'bike' }],
    [WIDGETS.RECORDS, { machine: 'skierg' }],
    [WIDGETS.CHALLENGES, {}],
  ];
  for (const language of ['en', 'fr', 'de', 'es']) {
    for (const [key, settings] of cases) {
      const ack = await gladys.fake.widgetGet(key, { language, settings });
      assert.equal(ack.success, true, ack.error);
      assert.deepEqual(validateWidgetContent(ack.data.content), [], `${key} ${language}`);
    }
  }
});

test('the sync button reads now, not twice within two minutes', async (t) => {
  const { gladys, server, clock } = await createdApp();
  t.after(() => gladys.fake.shutdown());
  const reads = () => server.calls('results').length;
  const soon = await gladys.fake.widgetAction(WIDGETS.LAST_WORKOUT, WIDGET_ACTIONS.SYNC);
  assert.match(soon.data.message.en, /was read 1 min ago/);
  assert.equal(reads(), 1);
  clock.now += REFRESH_MIN_INTERVAL_MS + 1000;
  const done = await gladys.fake.widgetAction(WIDGETS.LAST_WORKOUT, WIDGET_ACTIONS.SYNC);
  assert.equal(reads(), 2);
  assert.match(done.data.message.fr, /^Logbook lu : RowErg · 2\s000 m en 7:12.4/);
  for (const language of ['en', 'fr', 'de', 'es']) {
    assert.ok(done.data.message[language].length <= 200);
  }
});

test('the scene action answers from memory, its declared outputs only', async (t) => {
  const { gladys, server } = await createdApp();
  t.after(() => gladys.fake.shutdown());
  const before = server.requests.length;
  const ack = await gladys.fake.sceneAction(SCENE_ACTION_KEYS.GET_SUMMARY, { user: DEVICE });
  assert.equal(ack.success, true, ack.error);
  const outputs = ack.data.outputs;
  assert.deepEqual(Object.keys(outputs), ACTION_OUTPUTS);
  assert.equal(outputs.last_distance, 2000);
  assert.equal(outputs.best_2000_text, '7:12.4');
  assert.equal(outputs.week_meters, 8000);
  assert.equal(server.requests.length, before);
  assert.equal(gladys.fake.sceneEvents.length, 0);
  const other = await gladys.fake.sceneAction(SCENE_ACTION_KEYS.GET_SUMMARY, {
    user: 'ext:test-integration:user:42',
  });
  assert.equal(other.success, false);
});
