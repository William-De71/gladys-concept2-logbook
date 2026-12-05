// The Concept2 world, pure functions: results, pieces, personal bests,
// seasons, totals, the API client against a fake fetch.

import { test } from 'node:test';
import assert from 'node:assert/strict';

import {
  parseResult,
  parseResults,
  parseUser,
  parseChallenge,
  challengeId,
  familyOf,
  seasonOf,
  paceOf,
  pieceOf,
  personalBests,
  newestFirst,
  PIECES,
} from '../src/concept2.js';
import { mondayOf, totals, weeklyMeters, milestoneLevels } from '../src/stats.js';
import {
  createConcept2Client,
  buildAuthorizeUrl,
  gmtStamp,
  kindOf,
  Concept2ApiError,
} from '../src/concept2-api.js';
import { formatTenths, formatPace, formatMeters, pieceLabel } from '../src/i18n.js';
import { result, answers } from './helpers/concept2-data.js';

test('a result is read into a short record, unreadable ones are left out', () => {
  const record = parseResult(result({ id: 5, date: '2026-12-04 18:40:00' }));
  assert.deepEqual(record, {
    id: 5,
    day: '2026-12-04',
    clock: '18:40',
    type: 'rower',
    workoutType: 'JustRow',
    distance: 5000,
    time: 12000,
    calories: 300,
    strokeRate: 24,
    strokeCount: 480,
    heartRate: 148,
    heartRateMax: 171,
    dragFactor: 118,
    restTime: null,
    restDistance: null,
    verified: true,
  });
  assert.equal(parseResult(result({ id: 'x' })), null);
  assert.equal(parseResult(result({ date: 'yesterday' })), null);
  assert.equal(parseResult(result({ distance: null })), null);
  assert.equal(parseResult(null), null);
  // A web entry has no time of day nor heart rate.
  const web = parseResult(result({ date: '2013-06-21 00:00:00', heart_rate: null }));
  assert.equal(web.heartRate, null);
  assert.equal(parseResult(result({ type: 'unicycle' })).type, 'rower');
  assert.equal(parseResults([result({}), { id: 'bad' }, null]).length, 1);
});

test('the user keeps its id and first name only', () => {
  assert.deepEqual(parseUser(answers().user), { userId: '412233', firstName: 'Marie' });
  assert.deepEqual(parseUser({ id: 7, first_name: ' ' }), { userId: '7', firstName: null });
  assert.equal(parseUser({}), null);
});

test('a challenge: the short description first, only Logbook links', () => {
  const [holiday] = answers().current;
  const parsed = parseChallenge(holiday);
  assert.equal(parsed.description, 'Try for the 100,000 meters or 200,000 meter level');
  assert.equal(parsed.link, 'https://log.concept2.com/challenges/holiday');
  assert.equal(challengeId(parsed), 'holiday:2027');
  assert.equal(parseChallenge(answers().upcoming[0]).description, 'Every day of January');
  assert.equal(parseChallenge({ ...holiday, link: 'https://example.com' }).link, null);
  assert.equal(parseChallenge({ ...holiday, start: null }), null);
});

test('machines, pace per 500 m or 1,000 m, seasons from May to April', () => {
  assert.equal(familyOf('dynamic'), 'rower');
  assert.equal(familyOf('slides'), 'rower');
  assert.equal(familyOf('water'), 'other');
  assert.equal(paceOf({ type: 'rower', distance: 2000, time: 4324 }), 108.1);
  assert.equal(paceOf({ type: 'bike', distance: 10000, time: 9600 }), 96);
  assert.equal(paceOf({ type: 'rower', distance: 0, time: 10 }), null);
  assert.equal(seasonOf('2026-04-30'), 2026);
  assert.equal(seasonOf('2026-05-01'), 2027);
  assert.equal(seasonOf('2026-12-05'), 2027);
});

test('standard pieces: exact single distances or times of the rankings', () => {
  const r = (fields) => parseResult(result(fields));
  assert.equal(pieceOf(r({ distance: 2000, workout_type: 'FixedDistanceSplits' })), 'd2000');
  assert.equal(pieceOf(r({ distance: 2001, workout_type: 'FixedDistanceSplits' })), null);
  assert.equal(pieceOf(r({ distance: 2000, workout_type: 'JustRow' })), null);
  assert.equal(pieceOf(r({ distance: 7310, time: 18000, workout_type: 'FixedTimeSplits' })), 't30');
  assert.equal(pieceOf(r({ time: 18005, workout_type: 'FixedTimeSplits' })), null);
  assert.equal(
    pieceOf(r({ type: 'bike', distance: 4000, workout_type: 'FixedDistanceSplits' })),
    'd4000',
  );
  assert.equal(
    pieceOf(r({ type: 'bike', distance: 6000, workout_type: 'FixedDistanceSplits' })),
    null,
  );
  assert.equal(
    pieceOf(r({ type: 'water', distance: 2000, workout_type: 'FixedDistanceSplits' })),
    null,
  );
  assert.equal(PIECES.length, 16);
});

test('personal bests: the fastest distance, the longest time piece, per machine', () => {
  const records = parseResults(answers().results);
  const bests = personalBests(records);
  assert.deepEqual([...bests.keys()].sort(), ['bike:d10000', 'rower:d2000', 'rower:t30']);
  assert.equal(bests.get('rower:d2000').id, 9001);
  assert.equal(bests.get('rower:t30').distance, 7310);
});

test('newest first: day, time of day, then id', () => {
  const records = parseResults([
    result({ id: 1, date: '2026-12-01 07:00:00' }),
    result({ id: 2, date: '2026-12-01 19:00:00' }),
    result({ id: 3, date: '2026-11-30 23:00:00' }),
  ]);
  assert.deepEqual(
    newestFirst(records).map((r) => r.id),
    [2, 1, 3],
  );
});

test('totals: ISO weeks, months, seasons, lifetime, per machine', () => {
  const records = parseResults(answers().results);
  assert.equal(mondayOf('2026-12-05'), '2026-11-30');
  assert.equal(mondayOf('2026-11-30'), '2026-11-30');
  const all = totals(records, '2026-12-05');
  assert.deepEqual(all.meters, {
    today: 0,
    week: 8000,
    month: 8000,
    season: 30310,
    lifetime: 1020310,
  });
  assert.equal(all.weekWorkouts, 2);
  assert.equal(all.seasonWorkouts, 6);
  assert.equal(all.season, 2027);
  assert.equal(totals(records, '2026-12-05', 'skierg').meters.lifetime, 3000);
  const weeks = weeklyMeters(records, '2026-12-05', 4);
  assert.deepEqual(
    weeks.map((w) => [w.monday, w.meters]),
    [
      ['2026-11-09', 10000],
      ['2026-11-16', 2000],
      ['2026-11-23', 3000],
      ['2026-11-30', 8000],
    ],
  );
  assert.deepEqual(milestoneLevels({ lifetime: 1999999, season: 230000 }), {
    lifetime: 1,
    season: 2,
  });
});

test('texts: monitor times, paces, meters, piece names', () => {
  assert.equal(formatTenths(4324), '7:12.4');
  assert.equal(formatTenths(37234), '1:02:03.4');
  assert.equal(formatTenths(5), '0:00.5');
  assert.equal(formatPace(108.1), '1:48.1');
  assert.equal(formatMeters(5000, 'en'), '5,000 m');
  assert.equal(formatMeters(1020310, 'en'), '1,020 km');
  assert.equal(formatMeters(123456, 'de'), '123,5 km');
  assert.equal(pieceLabel('d21097', 'fr'), 'Semi-marathon');
  assert.equal(pieceLabel('t30', 'de'), '30 Min.');
  assert.equal(pieceLabel('d2000', 'en'), '2,000 m');
});

test('the client: authorize URL, GMT stamps, error kinds', () => {
  const url = new URL(
    buildAuthorizeUrl({ clientId: 'abc', redirectUri: 'https://x.test/cb', state: 's' }),
  );
  assert.equal(url.href.startsWith('https://log.concept2.com/oauth/authorize?'), true);
  assert.equal(url.searchParams.get('scope'), 'user:read,results:read');
  assert.equal(gmtStamp(Date.parse('2026-12-05T10:00:07.900Z')), '2026-12-05 10:00:07');
  assert.equal(kindOf(400), 'unauthorized', 'the Logbook answers 400 without a token');
  assert.equal(kindOf(401), 'unauthorized');
  assert.equal(kindOf(403), 'forbidden');
  assert.equal(kindOf(422), 'refused');
  assert.equal(kindOf(503), 'server');
});

test('the client: one request at a time, network errors and unreadable answers', async () => {
  let active = 0;
  let max = 0;
  const fetch = async (url) => {
    active += 1;
    max = Math.max(max, active);
    await new Promise((resolve) => setTimeout(resolve, 5));
    active -= 1;
    if (String(url).includes('current')) {
      return new Response('<html>oops</html>', { status: 200 });
    }
    return Response.json({ data: [] });
  };
  const client = createConcept2Client({ fetch });
  await Promise.all([client.me('t').catch(() => {}), client.results('t'), client.results('t')]);
  assert.equal(max, 1);
  await assert.rejects(client.challenges(), (err) => err.kind === 'invalid');
  const offline = createConcept2Client({
    fetch: async () => {
      throw new TypeError('fetch failed');
    },
  });
  await assert.rejects(
    offline.me('secret-token'),
    (err) =>
      err instanceof Concept2ApiError &&
      err.kind === 'network' &&
      !err.message.includes('secret-token'),
  );
});
