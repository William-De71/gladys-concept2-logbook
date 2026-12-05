// -----------------------------------------------------------------------------
// What the integration keeps across restarts, in /data/concept2.json (the
// only writable place of the container):
//   - `userId`, `name`   the linked Logbook user (first name only);
//   - `results`          every result of the Logbook, in short records (the
//                        totals, the personal bests and the milestones need
//                        the whole history; a few hundred bytes a workout);
//   - `fullSyncAt`       when the whole Logbook was read (once a day: the
//                        only way to see a deleted workout);
//   - `syncedAt`         the start of the last successful reading: the next
//                        one asks only what changed since (`updated_after`);
//   - `seen`, `baseline` what the scene triggers already announced (ids of
//                        workouts); the first reading announces nothing;
//   - `milestones`       the levels already announced `{ lifetime, season,
//                        seasonNumber }`;
//   - `challenges`, `challengesAt`, `challengesSeen`, `challengesBaseline`
//                        the public challenges and those already announced;
//   - `fetchedAt`        when the last reading ran.
// Never a token here: tokens live in internal config keys.
// A store belongs to one Logbook user: linking another one starts afresh.
// -----------------------------------------------------------------------------

import { readFile, writeFile, rename, mkdir } from 'node:fs/promises';
import { dirname } from 'node:path';

const DEFAULT_PATH = '/data/concept2.json';
const KEEP = { results: 20000, seen: 300, challengesSeen: 100 };

const EMPTY = () => ({
  userId: null,
  name: null,
  results: [],
  fullSyncAt: 0,
  syncedAt: 0,
  seen: [],
  baseline: false,
  milestones: null,
  challenges: { current: [], upcoming: [] },
  challengesAt: 0,
  challengesSeen: [],
  challengesBaseline: false,
  fetchedAt: null,
});

const instant = (value) => (Number.isFinite(value) && value > 0 ? value : 0);
const objects = (value) =>
  Array.isArray(value) ? value.filter((item) => item && typeof item === 'object') : [];

/**
 * @description Merge a stored object over the empty store (unknown or broken
 * parts fall back to their empty value).
 * @param {object} raw - The stored object.
 * @returns {object} The data.
 */
function sanitize(raw) {
  const data = EMPTY();
  if (!raw || typeof raw !== 'object') {
    return data;
  }
  for (const key of ['userId', 'name']) {
    data[key] = typeof raw[key] === 'string' ? raw[key] : null;
  }
  data.results = objects(raw.results).filter(
    (result) => Number.isInteger(result.id) && typeof result.day === 'string',
  );
  data.fullSyncAt = instant(raw.fullSyncAt);
  data.syncedAt = instant(raw.syncedAt);
  data.seen = Array.isArray(raw.seen) ? raw.seen.filter(Number.isInteger) : [];
  data.baseline = raw.baseline === true;
  const milestones = raw.milestones;
  data.milestones =
    milestones &&
    Number.isInteger(milestones.lifetime) &&
    Number.isInteger(milestones.season) &&
    Number.isInteger(milestones.seasonNumber)
      ? {
          lifetime: milestones.lifetime,
          season: milestones.season,
          seasonNumber: milestones.seasonNumber,
        }
      : null;
  data.challenges = {
    current: objects(raw.challenges?.current),
    upcoming: objects(raw.challenges?.upcoming),
  };
  data.challengesAt = instant(raw.challengesAt);
  data.challengesSeen = Array.isArray(raw.challengesSeen)
    ? raw.challengesSeen.filter((id) => typeof id === 'string')
    : [];
  data.challengesBaseline = raw.challengesBaseline === true;
  data.fetchedAt = Number.isFinite(raw.fetchedAt) ? raw.fetchedAt : null;
  return data;
}

/**
 * @description The store.
 * @param {object} [options] - `{ path, logger }`.
 * @returns {object} `{ data, load, save, reset }`.
 */
function createStore({ path = DEFAULT_PATH, logger } = {}) {
  const store = {
    data: EMPTY(),
    /**
     * @description Read the file; an absent or broken file is an empty store.
     * @returns {Promise<void>}
     */
    async load() {
      try {
        store.data = sanitize(JSON.parse(await readFile(path, 'utf8')));
      } catch (err) {
        if (err.code !== 'ENOENT') {
          logger?.warn(`Unable to read ${path}: ${err.message}`);
        }
        store.data = EMPTY();
      }
    },
    /**
     * @description Write the file (atomically: a temporary file, then a rename).
     * @returns {Promise<void>}
     */
    async save() {
      try {
        await mkdir(dirname(path), { recursive: true });
        const temporary = `${path}.tmp`;
        await writeFile(temporary, JSON.stringify(store.data));
        await rename(temporary, path);
      } catch (err) {
        logger?.warn(`Unable to write ${path}: ${err.message}`);
      }
    },
    /**
     * @description Start afresh for a Logbook user (the public challenges stay).
     * @param {string|null} userId - The user id.
     */
    reset(userId) {
      const { challenges, challengesAt, challengesSeen, challengesBaseline } = store.data;
      store.data = {
        ...EMPTY(),
        userId,
        challenges,
        challengesAt,
        challengesSeen,
        challengesBaseline,
      };
    },
  };
  return store;
}

export { DEFAULT_PATH, KEEP, EMPTY, sanitize, createStore };
