// -----------------------------------------------------------------------------
// The Concept2 Logbook integration: every handler, registered on a Gladys
// client.
//
// Brings the workouts of a Concept2 Logbook (RowErg, SkiErg, BikeErg, through
// the official Logbook API v1) into Gladys:
//   - device (device.js): one per linked Logbook: the last workout, the
//     meters of the day, week, month, season and lifetime;
//   - scene triggers (events.js): workout logged, personal best, milestone,
//     new Concept2 challenge;
//   - scene action: the latest values, for a message or a condition;
//   - dashboard widgets (widgets.js): last workout, totals, records,
//     challenges.
//
// Sign-in, two ways (config.js): a personal token of the Logbook (used when
// set, never renewed), or OAuth2 with the user's own client. The integration
// exchanges the code itself (onOAuthCallback): Gladys only relays the
// redirect. A code is sent to Concept2 at most once. Each refresh answers a
// new refresh token: one refresh at a time, and the new pair is stored before
// it is used.
//
// The Logbook is read on the integration's own timer (every 15 to 60
// minutes): one request asks what changed since the last reading
// (`updated_after`); the whole Logbook is read again once a day, the only way
// to see a deleted workout. The public challenges are read every six hours,
// even without an account. Concept2's webhook needs a public HTTPS URL
// registered per OAuth client: not used. Transport: cloud only.
//
// index.js only creates the SDK client; the tests drive this module with the
// fake Gladys of the SDK (test/app.test.js).
// -----------------------------------------------------------------------------

import { createHash, randomBytes } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { logger as sdkLogger } from '@gladysassistant/integration-sdk';
import {
  ACCOUNT_FIELD,
  AUTO_LANGUAGE,
  DEFAULT_TEXT_LANGUAGE,
  INTERNAL_KEYS,
  MAX_USED_CODES,
  normalizeConfig,
  readLanguage,
} from './config.js';
import { buildAuthorizeUrl, createConcept2Client, Concept2ApiError } from './concept2-api.js';
import { parseResults, parseUser, parseChallenge, personalBests, newestFirst } from './concept2.js';
import { totals as totalsOf } from './stats.js';
import { createStore, DEFAULT_PATH, KEEP } from './store.js';
import { buildDevice, buildStates, idsOf, userIdOfDevice } from './device.js';
import { detectEvents, detectChallenges, actionOutputs, workoutText } from './events.js';
import {
  WIDGETS,
  WIDGET_ACTIONS,
  TOTALS_MACHINES,
  RECORDS_MACHINES,
  messageContent,
  buildLastWorkoutWidget,
  buildTotalsWidget,
  buildRecordsWidget,
  buildChallengesWidget,
  readMachine,
} from './widgets.js';
import { MINUTE_MS, HOUR_MS, safeTimeZone, localDate, jitterOf } from './time.js';
import { t, all, LANGUAGES, shortTime, formatMeters } from './i18n.js';

const ACTIONS = { REFRESH: 'refresh', DIAGNOSTIC: 'diagnostic', DISCONNECT: 'disconnect' };
const SCENE_ACTION_KEYS = { GET_SUMMARY: 'get_summary' };
// After a failed reading: new tries, then the usual pace.
const RETRY_DELAYS_MIN = [5, 10, 20, 40];
// Concept2 said "too many requests": never sooner than this.
const RATE_LIMIT_DELAY_MIN = 30;
// A manual sync never reads again within this delay.
const REFRESH_MIN_INTERVAL_MS = 2 * MINUTE_MS;
// The whole Logbook is read again once a day (deleted workouts).
const FULL_SYNC_EVERY_MS = 24 * HOUR_MS;
// `updated_after` starts this much before the last reading: a workout saved
// while the previous reading ran is never missed (it is merged by id).
const SYNC_OVERLAP_MS = 10 * MINUTE_MS;
// The public challenges change a few times a month.
const CHALLENGES_EVERY_MS = 6 * HOUR_MS;
// The access token is renewed when it ends within this delay.
const TOKEN_MARGIN_MS = 10 * MINUTE_MS;
const DIAGNOSTIC_CHUNK = 3000;
const { version: VERSION } = JSON.parse(
  readFileSync(new URL('../package.json', import.meta.url), 'utf8'),
);

/**
 * @description A short, non-reversible fingerprint of an authorization code.
 * @param {string} code - The code.
 * @returns {string} 32 hexadecimal characters.
 */
const fingerprint = (code) => createHash('sha256').update(String(code)).digest('hex').slice(0, 32);

/**
 * @description A random OAuth state.
 * @returns {string} 22 base64url characters (128 random bits).
 */
const newState = () => randomBytes(16).toString('base64url');

/**
 * @description Merge fresh results over the kept ones (by id).
 * @param {object[]} kept - The kept records.
 * @param {object[]} fresh - The records just read.
 * @returns {object[]} The records, newest first, at most KEEP.results.
 */
function mergeResults(kept, fresh) {
  const byId = new Map(kept.map((result) => [result.id, result]));
  for (const result of fresh) {
    byId.set(result.id, result);
  }
  return newestFirst([...byId.values()]).slice(0, KEEP.results);
}

/**
 * @description Register every handler of the integration on a Gladys client.
 * @param {object} gladys - A GladysIntegration (or the fake Gladys of the SDK).
 * @param {object} [options] - Options.
 * @param {Function} [options.fetch] - HTTP transport to Concept2 (tests).
 * @param {string} [options.storePath] - The file kept in /data.
 * @param {Function} [options.now] - `() => number` in ms (tests).
 * @param {string} [options.timeZone] - IANA timezone of "today" (TZ by default).
 * @param {boolean} [options.timers] - Arm the reading timer (false in tests).
 * @param {object} [options.logger] - Logger.
 * @returns {object} Handles for the tests.
 */
function createApp(
  gladys,
  {
    fetch: fetchFn,
    storePath = DEFAULT_PATH,
    now = () => Date.now(),
    timeZone = safeTimeZone(),
    timers = true,
    logger = sdkLogger,
  } = {},
) {
  let config = normalizeConfig();
  let auth = { ...config.token };
  let pendingAuth = { state: '', redirectUri: '' };
  let usedCodes = [];
  const inflight = new Map();
  let refreshing = null;
  // The personal token Concept2 refused: nothing is asked with it again.
  let refusedToken = '';
  // The personal token whose user was read: another token may be another
  // Logbook.
  let verifiedToken = '';
  let language = null;
  let createdDevices = new Set();
  let lastStatus = null;
  let lastDiscovery = null;
  let lastError = null;
  let failures = 0;
  let retryAt = null;
  let timer = null;
  let running = null;
  let stopped = false;

  const client = createConcept2Client({ now, ...(fetchFn ? { fetch: fetchFn } : {}) });
  const store = createStore({ path: storePath, logger });

  const today = () => localDate(now(), timeZone);
  const intervalMs = () => config.interval * MINUTE_MS;
  /** @returns {string|null} 'token', 'oauth' or null. */
  const mode = () => {
    if (config.personalToken) {
      return 'token';
    }
    return config.clientId && config.clientSecret ? 'oauth' : null;
  };
  const linked = () =>
    mode() === 'token' || (mode() === 'oauth' && Boolean(auth.refreshToken && auth.userId));
  const refused = () =>
    mode() === 'token' ? refusedToken === config.personalToken : auth.lost === true;
  const connected = () => linked() && !refused();
  const userName = (lang) => store.data.name ?? t('deviceNameDefault', lang);
  const deviceId = () => (store.data.userId ? idsOf(gladys, store.data.userId).device : null);

  /**
   * @description Remember the language of a widget request, and store it when it changed.
   * @param {string} next - The language.
   */
  function rememberLanguage(next) {
    if (!LANGUAGES.includes(next) || next === language) {
      return;
    }
    language = next;
    gladys
      .setConfig({ [INTERNAL_KEYS.language]: next })
      .catch((err) => logger.warn(`Unable to store the language: ${err.message}`));
  }

  /**
   * @description Language of the texts Gladys does not ask for in a language.
   * @returns {string} The language.
   */
  const textLanguage = () =>
    config.language === AUTO_LANGUAGE ? (language ?? DEFAULT_TEXT_LANGUAGE) : config.language;

  /**
   * @description Report the connection status, only when it changed.
   * @param {boolean} isConnected - Connected or not.
   * @param {object} message - The multi-language message.
   * @returns {Promise<void>}
   */
  async function reportStatus(isConnected, message) {
    const signature = JSON.stringify([isConnected, message]);
    if (signature === lastStatus) {
      return;
    }
    lastStatus = signature;
    try {
      await gladys.setConnectionStatus(isConnected, message);
    } catch (err) {
      lastStatus = null;
      logger.error('Unable to report the connection status', err);
    }
  }

  /**
   * @description Refresh the list of the devices the user created.
   * @returns {Promise<void>}
   */
  async function refreshCreatedDevices() {
    try {
      const devices = await gladys.getDevices();
      createdDevices = new Set(devices.map((device) => device.external_id));
    } catch (err) {
      logger.warn(`Unable to read the devices: ${err.message}`);
    }
  }

  /**
   * @description Store the OAuth tokens and what goes with them (internal
   * config keys). The memory is updated first: a failed write keeps the new
   * pair in use until the next restart.
   * @param {object} next - `{ accessToken, refreshToken, expiresAt, userId, clientId, lost }`.
   * @returns {Promise<void>}
   */
  async function saveAuth(next) {
    auth = { ...next };
    await gladys.setConfig({
      [INTERNAL_KEYS.accessToken]: next.accessToken,
      [INTERNAL_KEYS.refreshToken]: next.refreshToken,
      [INTERNAL_KEYS.expiresAt]: next.expiresAt ? String(next.expiresAt) : '',
      [INTERNAL_KEYS.userId]: next.userId,
      [INTERNAL_KEYS.tokenClientId]: next.clientId,
      [INTERNAL_KEYS.lost]: next.lost ? 'true' : '',
    });
  }

  const NO_AUTH = {
    accessToken: '',
    refreshToken: '',
    expiresAt: 0,
    userId: '',
    clientId: '',
    lost: false,
  };

  // --- Tokens ------------------------------------------------------------------------

  /**
   * @description Trade the refresh token for a new pair, and store it at once.
   * @returns {Promise<string>} The new access token.
   */
  async function renew() {
    if (!auth.refreshToken) {
      throw new Concept2ApiError('grant', 'No refresh token: connect again');
    }
    const next = await client.refresh({
      clientId: config.clientId,
      clientSecret: config.clientSecret,
      refreshToken: auth.refreshToken,
    });
    // The old refresh token may be dead from now on: keep the new one before
    // anything else can fail.
    await saveAuth({
      ...auth,
      accessToken: next.accessToken,
      refreshToken: next.refreshToken || auth.refreshToken,
      expiresAt: next.expiresAt,
      lost: false,
    }).catch((err) => logger.warn(`Unable to store the renewed token: ${err.message}`));
    logger.info('Concept2 access token renewed');
    return next.accessToken;
  }

  /**
   * @description A valid access token: the personal token, or the OAuth one
   * renewed when it ends soon (or when forced after a 401). One renewal at a
   * time.
   * @param {object} [options] - `{ force }`.
   * @returns {Promise<string>} The access token.
   */
  function freshToken({ force = false } = {}) {
    if (mode() === 'token') {
      return Promise.resolve(config.personalToken);
    }
    if (!force && auth.accessToken && auth.expiresAt - now() > TOKEN_MARGIN_MS) {
      return Promise.resolve(auth.accessToken);
    }
    if (!refreshing) {
      refreshing = renew().finally(() => {
        refreshing = null;
      });
    }
    return refreshing;
  }

  /**
   * @description Run a request with a valid token; after a 401 with OAuth,
   * renew once and try again.
   * @param {Function} task - `async (token) => value`.
   * @returns {Promise<unknown>} Its result.
   */
  async function withToken(task) {
    const token = await freshToken();
    try {
      return await task(token);
    } catch (err) {
      if (err.kind !== 'unauthorized' || mode() !== 'oauth') {
        throw err;
      }
      return task(await freshToken({ force: true }));
    }
  }

  // --- Snapshot of the kept data -----------------------------------------------------

  /**
   * @description The latest values kept from the Logbook.
   * @returns {object} `{ last, totals, bests, name }`.
   */
  function snapshot() {
    const { results } = store.data;
    return {
      last: results[0] ?? null,
      totals: totalsOf(results, today()),
      bests: personalBests(results),
      name: store.data.name,
    };
  }

  // --- Devices and states ------------------------------------------------------------

  /**
   * @description Offer the user device on the Discovery screen, when it changed.
   * @param {boolean} [force] - Publish even when unchanged.
   * @returns {Promise<number>} The count.
   */
  async function publishDiscoveredDevices(force = false) {
    const devices =
      linked() && store.data.userId
        ? [
            buildDevice(
              gladys,
              { userId: store.data.userId, name: store.data.name },
              { language: textLanguage() },
            ),
          ]
        : [];
    const signature = JSON.stringify(devices);
    if (force || signature !== lastDiscovery) {
      await gladys.publishDiscoveredDevices(devices);
      lastDiscovery = signature;
    }
    return devices.length;
  }

  /**
   * @description Publish the states of the created device (only the changed ones).
   * @returns {Promise<void>}
   */
  async function publishStates() {
    const id = deviceId();
    if (!id || !createdDevices.has(id) || !store.data.fetchedAt) {
      return;
    }
    const states = buildStates(gladys, store.data.userId, snapshot(), textLanguage());
    if (states.length > 0) {
      await gladys.publishChangedStates(states, { heartbeat: 6 * HOUR_MS });
    }
  }

  const publishQuietly = () =>
    publishStates().catch((err) => logger.warn(`Unable to publish the states: ${err.message}`));

  /**
   * @description Ask every open widget to pull its content again.
   */
  function refreshWidgets() {
    for (const key of Object.values(WIDGETS)) {
      Promise.resolve(gladys.requestWidgetRefresh(key)).catch(() => {});
    }
  }

  // --- Reading -----------------------------------------------------------------------

  /**
   * @description When the next reading is due.
   * @returns {number} The instant, in ms.
   */
  const nextReading = () =>
    store.data.fetchedAt
      ? store.data.fetchedAt + intervalMs() + jitterOf(store.data.userId || 'concept2')
      : now();

  /**
   * @description The status message after a reading.
   * @returns {object} The multi-language message.
   */
  function connectedMessage() {
    const next = Math.min(nextReading(), retryAt ?? Infinity);
    return Object.fromEntries(
      LANGUAGES.map((l) => [
        l,
        t('statusConnected', l, {
          name: userName(l),
          time: store.data.fetchedAt ? shortTime(store.data.fetchedAt, l, timeZone) : '-',
          next: shortTime(next, l, timeZone),
        }),
      ]),
    );
  }

  /**
   * @description The multi-language message of a failed reading.
   * @param {Error} err - The error.
   * @param {number} minutes - Minutes before the next try.
   * @returns {object} The message.
   */
  function errorMessage(err, minutes) {
    switch (err.kind) {
      case 'rate_limited':
        return all('statusRateLimited', { minutes });
      case 'server':
        return all('statusServer', { status: err.status || '?', minutes });
      case 'refused':
      case 'invalid':
      case 'not_found':
        return all('statusRefused', { detail: String(err.message).slice(0, 100), minutes });
      default:
        return all('statusUnreachable', { detail: String(err.message).slice(0, 80), minutes });
    }
  }

  /**
   * @description The delay before the next try after a failed reading.
   * @param {Error} err - The error.
   * @returns {number} The delay, in ms.
   */
  function retryDelay(err) {
    const backoff = RETRY_DELAYS_MIN[Math.min(failures, RETRY_DELAYS_MIN.length) - 1] * MINUTE_MS;
    return err.kind === 'rate_limited'
      ? Math.max(backoff, RATE_LIMIT_DELAY_MIN * MINUTE_MS)
      : backoff;
  }

  /**
   * @description Concept2 refused the token: stop until the user acts.
   * @returns {Promise<void>}
   */
  async function tokenLost() {
    retryAt = null;
    if (mode() === 'token') {
      logger.warn('Concept2 refused the personal token: paste a new one');
      refusedToken = config.personalToken;
      await reportStatus(false, all('statusTokenRefused'));
    } else {
      logger.warn('Concept2 refused the tokens: connect again');
      await saveAuth({ ...auth, lost: true }).catch((err) =>
        logger.warn(`Unable to store the token state: ${err.message}`),
      );
      await reportStatus(false, all('statusReauth'));
    }
    refreshWidgets();
  }

  /**
   * @description Read the public challenges when due; a failure only waits
   * for the next reading.
   * @param {object} [options] - `{ force }`.
   * @returns {Promise<{ read: boolean, events: object[] }>} Whether they were
   * read, and the scene events of the new challenges.
   */
  async function readChallenges({ force = false } = {}) {
    if (!force && now() - store.data.challengesAt < CHALLENGES_EVERY_MS) {
      return { read: false, events: [] };
    }
    try {
      const raw = await client.challenges(30);
      const current = raw.current.map(parseChallenge).filter(Boolean);
      const upcoming = raw.upcoming.map(parseChallenge).filter(Boolean);
      const { events, seen } = detectChallenges({
        current,
        seen: store.data.challengesSeen,
        baseline: store.data.challengesBaseline,
        language: textLanguage(),
      });
      store.data.challenges = { current, upcoming };
      store.data.challengesAt = now();
      store.data.challengesSeen = seen;
      store.data.challengesBaseline = true;
      return { read: true, events };
    } catch (err) {
      logger.warn(`Concept2 challenges: ${err.kind ?? 'error'} ${err.message}`);
      return { read: false, events: [] };
    }
  }

  /**
   * @description Fire scene events, one by one.
   * @param {object[]} events - `{ key, data }`.
   * @returns {Promise<void>}
   */
  async function fire(events) {
    for (const event of events) {
      try {
        await gladys.publishSceneEvent(event.key, event.data);
      } catch (err) {
        logger.warn(`Unable to fire ${event.key}: ${err.message}`);
      }
    }
  }

  /**
   * @description Read the Logbook once, publish everything.
   * @returns {Promise<boolean>} True when the reading went through.
   */
  async function round() {
    const challenges = await readChallenges();
    if (challenges.read) {
      await store.save();
      await fire(challenges.events);
      Promise.resolve(gladys.requestWidgetRefresh(WIDGETS.CHALLENGES)).catch(() => {});
    }
    if (!mode()) {
      await reportStatus(false, all('statusNoAuth'));
      return false;
    }
    if (!linked()) {
      await reportStatus(false, all('statusNotConnected'));
      return false;
    }
    if (refused()) {
      await reportStatus(false, all(mode() === 'token' ? 'statusTokenRefused' : 'statusReauth'));
      return false;
    }
    const startedAt = now();
    let events;
    try {
      const expectedUser = mode() === 'oauth' ? auth.userId : null;
      const unverified = mode() === 'token' && verifiedToken !== config.personalToken;
      if (
        !store.data.userId ||
        unverified ||
        (expectedUser && store.data.userId !== expectedUser)
      ) {
        const user = parseUser(await withToken((token) => client.me(token)));
        if (!user) {
          throw new Concept2ApiError('invalid', 'Concept2 sent no user id');
        }
        if (store.data.userId !== user.userId) {
          // Another Logbook: everything kept belongs to the previous one.
          store.reset(user.userId);
          lastDiscovery = null;
        }
        store.data.name = user.firstName;
        if (mode() === 'token') {
          verifiedToken = config.personalToken;
        }
      }
      const full = !store.data.baseline || now() - store.data.fullSyncAt >= FULL_SYNC_EVERY_MS;
      const known = new Set(store.data.results.map((result) => result.id));
      const { results } = await withToken((token) =>
        client.results(
          token,
          full ? {} : { updatedAfter: Math.max(0, store.data.syncedAt - SYNC_OVERLAP_MS) },
        ),
      );
      const fresh = parseResults(results);
      store.data.results = full ? mergeResults([], fresh) : mergeResults(store.data.results, fresh);
      if (full) {
        store.data.fullSyncAt = startedAt;
      }
      store.data.syncedAt = startedAt;
      const lang = textLanguage();
      const detected = detectEvents({
        data: store.data,
        known,
        totals: totalsOf(store.data.results, today()),
        today: today(),
        context: { user: deviceId(), userName: userName(lang), language: lang },
      });
      store.data.seen = detected.seen;
      store.data.baseline = detected.baseline;
      store.data.milestones = detected.milestones;
      events = detected.events;
      logger.info(
        `Concept2 read (${full ? 'full' : 'changes'}): ${fresh.length} result(s), ${events.length} scene event(s), ${client.stats.count} request(s) today`,
      );
    } catch (err) {
      await store.save();
      lastError = { at: now(), kind: err.kind ?? 'error', message: err.message };
      if (err.kind === 'unauthorized' || err.kind === 'grant') {
        await tokenLost();
        return false;
      }
      if (err.kind === 'forbidden') {
        failures = 0;
        retryAt = null;
        logger.warn('Concept2 refused to show the results (403)');
        await reportStatus(false, all('statusForbidden'));
        return false;
      }
      failures += 1;
      const delay = retryDelay(err);
      retryAt = now() + delay;
      logger.warn(`Concept2 reading stopped (${err.kind}): ${err.message}`);
      await reportStatus(false, errorMessage(err, Math.round(delay / MINUTE_MS)));
      return false;
    }
    failures = 0;
    retryAt = null;
    lastError = null;
    store.data.fetchedAt = now();
    await store.save();
    await fire(events);
    await publishDiscoveredDevices().catch((err) =>
      logger.warn(`Unable to offer the device: ${err.message}`),
    );
    await publishQuietly();
    refreshWidgets();
    await reportStatus(true, connectedMessage());
    return true;
  }

  /**
   * @description Run one reading at a time.
   * @returns {Promise<boolean>} The result of round().
   */
  function read() {
    if (!running) {
      running = round().finally(() => {
        running = null;
      });
    }
    return running;
  }

  // --- Timer -------------------------------------------------------------------------

  /**
   * @description Arm the timer for the next reading or retry (the challenges
   * are read even without an account).
   */
  function schedule() {
    if (!timers || stopped) {
      return;
    }
    clearTimeout(timer);
    timer = null;
    const at = connected()
      ? Math.min(nextReading(), retryAt ?? Infinity)
      : store.data.challengesAt + CHALLENGES_EVERY_MS;
    timer = setTimeout(tick, Math.max(1000, at - now()));
    timer.unref?.();
  }

  /**
   * @description What the timer does when it fires.
   * @returns {Promise<void>}
   */
  async function tick() {
    try {
      await read();
    } catch (err) {
      logger.error('Timer', err);
    }
    schedule();
  }

  /**
   * @description Read when due (or now), then arm the timer.
   * @param {object} [options] - `{ force }`.
   * @returns {Promise<void>}
   */
  async function refreshAll({ force = false } = {}) {
    if (!force && connected() && store.data.fetchedAt && now() < nextReading()) {
      await publishDiscoveredDevices().catch((err) =>
        logger.warn(`Unable to offer the device: ${err.message}`),
      );
      await publishQuietly();
      refreshWidgets();
      await reportStatus(true, connectedMessage());
    } else {
      await read();
    }
    schedule();
  }

  // --- OAuth2 ------------------------------------------------------------------------

  gladys.onOAuthAuthorizeUrl(async (key, redirectUri) => {
    if (key !== ACCOUNT_FIELD) {
      throw new Error(`Unknown account field: ${key}`);
    }
    if (!config.clientId || !config.clientSecret) {
      throw new Error(t('connectNoClient', textLanguage()));
    }
    if (!redirectUri) {
      throw new Error('Gladys gave no redirect URI: update Gladys');
    }
    const state = newState();
    pendingAuth = { state, redirectUri };
    // Persisted: the container may restart between "Connect" and the return
    // from Concept2.
    await gladys.setConfig({
      [INTERNAL_KEYS.oauthState]: state,
      [INTERNAL_KEYS.oauthRedirectUri]: redirectUri,
    });
    logger.info(`Concept2 authorization started (redirect URI ${redirectUri})`);
    return buildAuthorizeUrl({ clientId: config.clientId, redirectUri, state });
  });

  /**
   * @description The connection itself: check the state, burn the code, then
   * exchange it (once), read the user id and read.
   * @param {object} params - `{ code, state, redirectUri, hash }`.
   * @returns {Promise<void>}
   */
  async function connect({ code, state, redirectUri, hash }) {
    let expected = pendingAuth;
    if (!expected.state) {
      expected = normalizeConfig(await gladys.getConfig()).pendingAuth;
    }
    if (!expected.state || expected.state !== state) {
      lastStatus = null;
      await reportStatus(false, all('connectState'));
      throw new Error('OAuth state mismatch');
    }
    // Burn the code and the state BEFORE sending the code to Concept2.
    usedCodes = [...usedCodes.filter((used) => used !== hash), hash].slice(-MAX_USED_CODES);
    pendingAuth = { state: '', redirectUri: '' };
    await gladys.setConfig({
      [INTERNAL_KEYS.usedCodes]: usedCodes.join(','),
      [INTERNAL_KEYS.oauthState]: '',
      [INTERNAL_KEYS.oauthRedirectUri]: '',
    });
    const token = await client.exchangeCode({
      clientId: config.clientId,
      clientSecret: config.clientSecret,
      code,
      // The redirect URI must match the one of the authorization request.
      redirectUri: expected.redirectUri || redirectUri,
    });
    const user = parseUser(await client.me(token.accessToken));
    if (!user) {
      throw new Concept2ApiError('oauth', 'Concept2 sent no user id', { code: 'no_user_id' });
    }
    stopTimer();
    await saveAuth({
      accessToken: token.accessToken,
      refreshToken: token.refreshToken,
      expiresAt: token.expiresAt,
      userId: user.userId,
      clientId: config.clientId,
      lost: false,
    });
    logger.info('Connected to the Concept2 Logbook');
    if (store.data.userId !== user.userId) {
      store.reset(user.userId);
    }
    store.data.name = user.firstName;
    failures = 0;
    retryAt = null;
    lastStatus = null;
    lastDiscovery = null;
    await read().catch((err) => logger.error('First reading', err));
    schedule();
  }

  gladys.onOAuthCallback(async (key, { code, state, redirectUri } = {}) => {
    if (key !== ACCOUNT_FIELD) {
      throw new Error(`Unknown account field: ${key}`);
    }
    if (typeof code !== 'string' || !code) {
      lastStatus = null;
      await reportStatus(false, all('connectFailed', { reason: 'no code' }));
      throw new Error('Concept2 sent no authorization code');
    }
    const hash = fingerprint(code);
    if (inflight.has(hash)) {
      return inflight.get(hash);
    }
    if (usedCodes.includes(hash)) {
      if (connected() && mode() === 'oauth') {
        logger.info('Authorization code already exchanged: nothing to do');
        return undefined;
      }
      lastStatus = null;
      await reportStatus(false, all('connectCodeUsed'));
      throw new Error('This authorization code was already used');
    }
    const run = connect({ code, state, redirectUri, hash })
      .catch(async (err) => {
        logger.error(`Concept2 connection failed: ${err.message}`);
        if (err instanceof Concept2ApiError) {
          lastStatus = null;
          await reportStatus(false, all('connectFailed', { reason: err.code || err.kind }));
        }
        throw err;
      })
      .finally(() => {
        inflight.delete(hash);
      });
    inflight.set(hash, run);
    return run;
  });

  // --- Dashboard widgets -------------------------------------------------------------

  /**
   * @description The message a widget shows instead of data, or null.
   * @param {string} lang - The language.
   * @returns {object|null} A content, or null when there is data to show.
   */
  function widgetProblem(lang) {
    if (!mode() || !linked()) {
      return messageContent(t('widgetNotConnected', lang), 60);
    }
    if (refused()) {
      return messageContent(
        t(mode() === 'token' ? 'statusTokenRefused' : 'statusReauth', lang),
        60,
      );
    }
    if (!store.data.fetchedAt) {
      return messageContent(t('widgetNotRead', lang), 60);
    }
    return null;
  }

  gladys.onWidgetGet(WIDGETS.LAST_WORKOUT, async ({ language: lang }) => {
    rememberLanguage(lang);
    const s = snapshot();
    return (
      widgetProblem(lang) ??
      buildLastWorkoutWidget({
        last: s.last,
        totals: s.totals,
        fetchedAt: store.data.fetchedAt,
        language: lang,
        timeZone,
      })
    );
  });

  gladys.onWidgetAction(WIDGETS.LAST_WORKOUT, async (actionKey) => {
    if (actionKey !== WIDGET_ACTIONS.SYNC) {
      throw new Error(`Unknown action ${actionKey}`);
    }
    return syncNow();
  });

  gladys.onWidgetGet(WIDGETS.TOTALS, async ({ settings = {}, language: lang }) => {
    rememberLanguage(lang);
    return (
      widgetProblem(lang) ??
      buildTotalsWidget({
        results: store.data.results,
        today: today(),
        machine: readMachine(settings, TOTALS_MACHINES, 'all'),
        language: lang,
      })
    );
  });

  gladys.onWidgetGet(WIDGETS.RECORDS, async ({ settings = {}, language: lang }) => {
    rememberLanguage(lang);
    return (
      widgetProblem(lang) ??
      buildRecordsWidget({
        bests: personalBests(store.data.results),
        machine: readMachine(settings, RECORDS_MACHINES, 'rower'),
        language: lang,
      })
    );
  });

  gladys.onWidgetGet(WIDGETS.CHALLENGES, async ({ language: lang }) => {
    rememberLanguage(lang);
    if (!store.data.challengesAt) {
      return messageContent(t('widgetNotRead', lang), 60);
    }
    return buildChallengesWidget({
      current: store.data.challenges.current,
      upcoming: store.data.challenges.upcoming,
      today: today(),
      language: lang,
    });
  });

  // --- Scene action ------------------------------------------------------------------

  gladys.onSceneAction(SCENE_ACTION_KEYS.GET_SUMMARY, async (fields = {}) => {
    const wanted = userIdOfDevice(fields.user);
    if (fields.user && !wanted) {
      throw new Error(`Unknown Logbook: ${fields.user}`);
    }
    if (!store.data.userId || !store.data.fetchedAt || (wanted && wanted !== store.data.userId)) {
      throw new Error('No Logbook data for this user: link it and wait for a reading');
    }
    return actionOutputs(snapshot(), { language: textLanguage() });
  });

  // --- Configuration screen actions --------------------------------------------------

  /**
   * @description A one-line summary of the kept data, for a message.
   * @param {string} l - The language.
   * @returns {string} The text.
   */
  function dataText(l) {
    const s = snapshot();
    if (!s.last) {
      return t('summaryNothing', l);
    }
    return `${workoutText(s.last, l)} · ${t('widgetThisWeek', l).toLowerCase()} ${formatMeters(s.totals.meters.week, l)}`;
  }

  /**
   * @description Read the Logbook now (configuration button or widget button).
   * @returns {Promise<object>} The multi-language message (≤ 200 characters).
   */
  async function syncNow() {
    if (!mode()) {
      return all('statusNoAuth');
    }
    if (!linked()) {
      return all('statusNotConnected');
    }
    if (refused()) {
      return all(mode() === 'token' ? 'statusTokenRefused' : 'statusReauth');
    }
    const fetchedAt = store.data.fetchedAt;
    if (fetchedAt && now() - fetchedAt < REFRESH_MIN_INTERVAL_MS && !lastError) {
      return all('refreshTooSoon', {
        minutes: Math.max(1, Math.round((now() - fetchedAt) / MINUTE_MS)),
      });
    }
    const ok = await read();
    schedule();
    if (!ok) {
      return lastStatus ? JSON.parse(lastStatus)[1] : all('statusNotConnected');
    }
    return Object.fromEntries(
      LANGUAGES.map((l) => [l, t('refreshDone', l, { summary: dataText(l) }).slice(0, 200)]),
    );
  }

  gladys.onAction(ACTIONS.REFRESH, syncNow);

  gladys.onAction(ACTIONS.DIAGNOSTIC, async () => {
    // Gladys passes no DEBUG variable to the container: this writes an
    // anonymized summary in the logs instead. No token, no name, no code.
    const s = snapshot();
    const iso = (instant) => (instant ? new Date(instant).toISOString() : null);
    const report = {
      version: VERSION,
      node: process.version,
      timeZone: timeZone ?? null,
      today: today(),
      interval: config.interval,
      language: textLanguage(),
      mode: mode(),
      personalToken: config.personalToken
        ? `set (${config.personalToken.length} characters)`
        : 'missing',
      client: {
        id: config.clientId ? `set (${config.clientId.length} characters)` : 'missing',
        secret: config.clientSecret ? 'set' : 'missing',
      },
      token: {
        access: Boolean(auth.accessToken),
        refresh: Boolean(auth.refreshToken),
        lost: auth.lost,
        expiresAt: iso(auth.expiresAt),
        refusedPersonalToken: Boolean(refusedToken) && refusedToken === config.personalToken,
      },
      user: store.data.userId ? `…${store.data.userId.slice(-3)}` : null,
      pendingAuthorization: Boolean(pendingAuth.state),
      deviceCreated: Boolean(deviceId() && createdDevices.has(deviceId())),
      fetchedAt: iso(store.data.fetchedAt),
      fullSyncAt: iso(store.data.fullSyncAt),
      nextReading: iso(nextReading()),
      retryAt: iso(retryAt),
      lastError,
      requests: client.stats,
      results: store.data.results.length,
      latest: store.data.results
        .slice(0, 5)
        .map((r) => `${r.day} ${r.type} ${r.workoutType} ${r.distance} m ${r.time}`),
      totals: s.totals,
      bests: [...s.bests.keys()],
      seen: store.data.seen.length,
      baseline: store.data.baseline,
      milestones: store.data.milestones,
      challenges: {
        at: iso(store.data.challengesAt),
        current: store.data.challenges.current.map((c) => c.key),
        upcoming: store.data.challenges.upcoming.map((c) => c.key),
      },
    };
    const json = JSON.stringify(report);
    const count = Math.max(1, Math.ceil(json.length / DIAGNOSTIC_CHUNK));
    for (let chunk = 0; chunk < count; chunk += 1) {
      logger.info(
        `Concept2 diagnostic ${chunk + 1}/${count}: ${json.slice(chunk * DIAGNOSTIC_CHUNK, (chunk + 1) * DIAGNOSTIC_CHUNK)}`,
      );
    }
    return all('diagnosticDone', { count });
  });

  gladys.onAction(ACTIONS.DISCONNECT, async () => {
    if (mode() === 'token') {
      return all('disconnectToken');
    }
    stopTimer();
    // The Logbook API documents no revocation: the tokens are forgotten here,
    // the access can be removed in the Logbook (Edit Profile > Applications).
    await saveAuth(NO_AUTH);
    await store.save();
    lastStatus = null;
    await publishDiscoveredDevices(true).catch(() => {});
    await reportStatus(false, all(mode() ? 'statusNotConnected' : 'statusNoAuth'));
    refreshWidgets();
    schedule();
    return all('disconnected');
  });

  // --- Devices -----------------------------------------------------------------------

  gladys.onScanRequest(async () => {
    const count = await publishDiscoveredDevices(true);
    logger.info(`Scan: ${count} Concept2 Logbook(s) offered`);
  });

  gladys.onDeviceCreated(async () => {
    await refreshCreatedDevices();
    // States sent before the device existed were dropped by Gladys, and the SDK
    // forgot what it sent for this device: send everything known again.
    await publishQuietly();
    refreshWidgets();
  });

  gladys.onDeviceDeleted(refreshCreatedDevices);

  // --- Configuration -----------------------------------------------------------------

  /**
   * @description Reload the whole config (internal keys included).
   * @param {object} [fallback] - Raw values to use when the read fails.
   * @returns {Promise<void>}
   */
  async function loadConfig(fallback) {
    try {
      const raw = await gladys.getConfig();
      config = normalizeConfig(raw);
      language = readLanguage(raw, language);
    } catch (err) {
      if (fallback) {
        config = { ...normalizeConfig(fallback), token: config.token };
      }
      logger.error('Unable to read the configuration', err);
    }
    // A renewal in progress owns the tokens: never overwrite them with an
    // older copy read from the configuration.
    if (!refreshing) {
      auth = { ...config.token };
    }
    usedCodes = [...new Set([...usedCodes, ...config.usedCodes])].slice(-MAX_USED_CODES);
    if (config.pendingAuth.state && !pendingAuth.state) {
      pendingAuth = config.pendingAuth;
    }
  }

  /**
   * @description Forget OAuth tokens that belong to another client.
   * @returns {Promise<void>}
   */
  async function dropForeignToken() {
    if (
      auth.refreshToken &&
      auth.clientId &&
      config.clientId &&
      auth.clientId !== config.clientId
    ) {
      logger.info('The stored tokens belong to another Client ID: connect again');
      await saveAuth(NO_AUTH).catch((err) =>
        logger.warn(`Unable to clear the tokens: ${err.message}`),
      );
    }
  }

  const credentials = () =>
    JSON.stringify([config.personalToken, config.clientId, config.clientSecret, config.interval]);

  gladys.onConfigUpdated(async (rawConfig) => {
    const before = credentials();
    await loadConfig(rawConfig);
    await dropForeignToken();
    lastDiscovery = null;
    if (before !== credentials()) {
      logger.info('Configuration updated');
      lastStatus = null;
      failures = 0;
      retryAt = null;
      await refreshAll();
    } else {
      // A language change only rewrites the texts.
      await publishDiscoveredDevices().catch(() => {});
      await publishQuietly();
    }
  });

  // --- Connection lifecycle ----------------------------------------------------------

  /** Stop the timer. */
  function stopTimer() {
    clearTimeout(timer);
    timer = null;
  }

  // Each (re)connection resynchronizes; the promise lets the tests wait for it.
  let startup = Promise.resolve();
  gladys.on('connected', () => {
    startup = (async () => {
      await loadConfig();
      await dropForeignToken();
      await store.load();
      await refreshCreatedDevices();
      lastStatus = null;
      lastDiscovery = null;
      await refreshAll();
    })().catch((err) => logger.error('Startup', err));
  });

  // --- Graceful shutdown -------------------------------------------------------------
  gladys.handleShutdown(async (signal) => {
    logger.info(`Received ${signal} -> graceful shutdown`);
    stopped = true;
    stopTimer();
  });

  return {
    store,
    client,
    read,
    tick,
    refreshAll,
    snapshot,
    getAuth: () => ({ ...auth }),
    getConfig: () => config,
    getRetryAt: () => retryAt,
    whenReady: () => startup,
  };
}

export {
  createApp,
  ACTIONS,
  SCENE_ACTION_KEYS,
  RETRY_DELAYS_MIN,
  RATE_LIMIT_DELAY_MIN,
  REFRESH_MIN_INTERVAL_MS,
  FULL_SYNC_EVERY_MS,
  SYNC_OVERLAP_MS,
  CHALLENGES_EVERY_MS,
  TOKEN_MARGIN_MS,
  fingerprint,
  newState,
  mergeResults,
};
