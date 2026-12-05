// -----------------------------------------------------------------------------
// What the Logbook answers, read into small records, and the rules of the
// Concept2 world the integration uses (pure functions, no I/O).
//
// A result (`GET /api/users/me/results`): `id`, `date` (the END of the
// workout, local time of the monitor, "YYYY-MM-DD HH:MM:SS"), `timezone`
// (may be null), `distance` (m, work only), `time` (tenths of a second, work
// only), `type` (the machine), `workout_type`, `calories_total`,
// `stroke_rate`, `stroke_count`, `heart_rate` { average, max, … },
// `drag_factor`, `rest_time`, `rest_distance`. Comments, privacy and splits
// are not kept.
//
// Machines (`type`): rower, skierg, bike, dynamic, slides, paddle, water,
// snow, rollerski, multierg. Dynamic and slides are RowErgs: the family
// `rower`. The BikeErg shows its pace per 1,000 m, the others per 500 m.
//
// Personal bests follow the standard pieces of the Concept2 rankings: a
// single piece of an exact distance (`FixedDistanceSplits`, lower time is
// better) or of an exact time (`FixedTimeSplits`, longer distance is better).
// The season runs from May 1 to April 30 and is named after its end year
// (the 2027 season: May 2026 to April 2027).
// -----------------------------------------------------------------------------

const MACHINES = [
  'rower',
  'skierg',
  'bike',
  'dynamic',
  'slides',
  'paddle',
  'water',
  'snow',
  'rollerski',
  'multierg',
];
const FAMILIES = ['rower', 'skierg', 'bike', 'other'];
const DATE_TIME = /^(\d{4}-\d{2}-\d{2})(?:[ T](\d{2}:\d{2})(?::\d{2})?)?/;

// The standard pieces, per family: distances in meters, times in minutes.
const DISTANCES = {
  rower: [100, 500, 1000, 2000, 5000, 6000, 10000, 21097, 42195],
  skierg: [100, 500, 1000, 2000, 5000, 6000, 10000, 21097, 42195],
  bike: [1000, 2000, 4000, 10000, 20000, 42195, 100000],
};
const TIMES = [1, 4, 30, 60];
// Every piece key, as scene trigger options (eternal).
const PIECES = [
  ...[...new Set(Object.values(DISTANCES).flat())].sort((a, b) => a - b).map((d) => `d${d}`),
  ...TIMES.map((m) => `t${m}`),
];

// Milestones: every million lifetime meters (Concept2's "Million Meter
// Club"), every 100,000 meters in a season.
const MILESTONE_STEP = { lifetime: 1000000, season: 100000 };

const int = (value) => {
  if (value === null || value === undefined || value === '') {
    return null;
  }
  const number = Number(value);
  return Number.isFinite(number) ? Math.round(number) : null;
};
const positive = (value) => {
  const number = int(value);
  return number !== null && number > 0 ? number : null;
};

/**
 * @description The family of a machine.
 * @param {string} type - The Logbook `type`.
 * @returns {string} rower, skierg, bike or other.
 * @example
 * familyOf('dynamic'); // -> 'rower'
 */
function familyOf(type) {
  if (type === 'rower' || type === 'dynamic' || type === 'slides') {
    return 'rower';
  }
  return type === 'skierg' || type === 'bike' ? type : 'other';
}

/**
 * @description The pace distance of a machine: 1,000 m on a BikeErg, 500 m otherwise.
 * @param {string} type - The Logbook `type`.
 * @returns {number} Meters.
 */
const paceDistanceOf = (type) => (type === 'bike' ? 1000 : 500);

/**
 * @description Read one result of the Logbook.
 * @param {object} raw - The result.
 * @returns {object|null} The record, null when unreadable.
 */
function parseResult(raw) {
  if (!raw || typeof raw !== 'object') {
    return null;
  }
  const id = int(raw.id);
  const match = DATE_TIME.exec(String(raw.date ?? ''));
  const distance = int(raw.distance);
  const time = int(raw.time);
  if (id === null || id <= 0 || !match || distance === null || time === null) {
    return null;
  }
  const type = MACHINES.includes(raw.type) ? raw.type : 'rower';
  const heartRate = raw.heart_rate && typeof raw.heart_rate === 'object' ? raw.heart_rate : {};
  return {
    id,
    day: match[1],
    clock: match[2] ?? null,
    type,
    workoutType: typeof raw.workout_type === 'string' ? raw.workout_type : 'unknown',
    distance: Math.max(0, distance),
    time: Math.max(0, time),
    calories: positive(raw.calories_total),
    strokeRate: positive(raw.stroke_rate),
    strokeCount: positive(raw.stroke_count),
    heartRate: positive(heartRate.average),
    heartRateMax: positive(heartRate.max),
    dragFactor: positive(raw.drag_factor),
    restTime: positive(raw.rest_time),
    restDistance: positive(raw.rest_distance),
    verified: raw.verified === true,
  };
}

/**
 * @description Read a list of results (unreadable ones are left out).
 * @param {unknown[]} list - The raw results.
 * @returns {object[]} The records.
 */
function parseResults(list) {
  return (Array.isArray(list) ? list : []).map(parseResult).filter(Boolean);
}

/**
 * @description Read the signed-in user: the id and the first name only (never
 * the e-mail, the last name nor the birth date).
 * @param {object} raw - The `data` of /api/users/me.
 * @returns {{ userId: string, firstName: string|null }|null} The user.
 */
function parseUser(raw) {
  const id = int(raw?.id);
  if (id === null || id <= 0) {
    return null;
  }
  const first = typeof raw.first_name === 'string' ? raw.first_name.trim() : '';
  return { userId: String(id), firstName: first ? first.slice(0, 40) : null };
}

/**
 * @description Read a challenge (public list).
 * @param {object} raw - The challenge.
 * @returns {object|null} `{ key, season, name, start, end, description, link }`.
 */
function parseChallenge(raw) {
  if (!raw || typeof raw.key !== 'string' || typeof raw.name !== 'string') {
    return null;
  }
  const day = (value) => {
    const match = DATE_TIME.exec(String(value ?? ''));
    return match ? match[1] : null;
  };
  const start = day(raw.start);
  const end = day(raw.end);
  if (!start || !end) {
    return null;
  }
  const text = (value) => (typeof value === 'string' && value.trim() ? value.trim() : null);
  const link = text(raw.link);
  return {
    key: raw.key.slice(0, 60),
    season: int(raw.season),
    name: raw.name.slice(0, 80),
    start,
    end,
    description: (text(raw.short_description) ?? text(raw.description) ?? '').slice(0, 300),
    link: link && /^https:\/\/log\.concept2\.com\//.test(link) ? link : null,
    category: text(raw.category),
  };
}

/**
 * @description The id of a challenge edition (a key comes back every season).
 * @param {object} challenge - The challenge.
 * @returns {string} 'holiday:2027'.
 */
const challengeId = (challenge) => `${challenge.key}:${challenge.season ?? challenge.start}`;

/**
 * @description The season of a day.
 * @param {string} day - 'YYYY-MM-DD'.
 * @returns {number} The season (its end year).
 * @example
 * seasonOf('2026-12-05'); // -> 2027
 */
function seasonOf(day) {
  const year = Number(day.slice(0, 4));
  return Number(day.slice(5, 7)) >= 5 ? year + 1 : year;
}

/**
 * @description The pace of a workout, in seconds per 500 m (1,000 m on a BikeErg).
 * @param {object} result - The record.
 * @returns {number|null} Seconds, one decimal.
 */
function paceOf(result) {
  if (!result || result.distance <= 0 || result.time <= 0) {
    return null;
  }
  const seconds = (result.time / 10 / result.distance) * paceDistanceOf(result.type);
  return Math.round(seconds * 10) / 10;
}

/**
 * @description The standard piece a workout is, if any.
 * @param {object} result - The record.
 * @returns {string|null} 'd2000', 't30' or null.
 */
function pieceOf(result) {
  const family = familyOf(result.type);
  if (family === 'other') {
    return null;
  }
  if (result.workoutType === 'FixedDistanceSplits' && DISTANCES[family].includes(result.distance)) {
    return `d${result.distance}`;
  }
  if (result.workoutType === 'FixedTimeSplits' && result.time % 600 === 0) {
    const minutes = result.time / 600;
    return TIMES.includes(minutes) ? `t${minutes}` : null;
  }
  return null;
}

/**
 * @description Whether a piece result beats another.
 * @param {string} piece - The piece.
 * @param {object} a - The record.
 * @param {object} b - The other one.
 * @returns {boolean} True when `a` is better.
 */
function better(piece, a, b) {
  return piece.startsWith('d') ? a.time < b.time : a.distance > b.distance;
}

/**
 * @description The best result of every standard piece.
 * @param {object[]} results - The records.
 * @returns {Map<string, object>} `'rower:d2000'` -> the best record.
 */
function personalBests(results) {
  const bests = new Map();
  for (const result of results) {
    const piece = pieceOf(result);
    if (!piece || result.distance <= 0 || result.time <= 0) {
      continue;
    }
    const key = `${familyOf(result.type)}:${piece}`;
    const best = bests.get(key);
    if (!best || better(piece, result, best)) {
      bests.set(key, result);
    }
  }
  return bests;
}

/**
 * @description Sort the records, newest first (day, time, then id).
 * @param {object[]} results - The records.
 * @returns {object[]} A new sorted array.
 */
function newestFirst(results) {
  const key = (result) =>
    `${result.day} ${result.clock ?? '00:00'} ${String(result.id).padStart(12, '0')}`;
  return [...results].sort((a, b) => (key(a) < key(b) ? 1 : key(a) > key(b) ? -1 : 0));
}

/**
 * @description Whether a record is of a family ('all' keeps everything).
 * @param {object} result - The record.
 * @param {string} family - rower, skierg, bike, other or all.
 * @returns {boolean} True when it is.
 */
const ofFamily = (result, family) => family === 'all' || familyOf(result.type) === family;

export {
  MACHINES,
  FAMILIES,
  DISTANCES,
  TIMES,
  PIECES,
  MILESTONE_STEP,
  familyOf,
  paceDistanceOf,
  parseResult,
  parseResults,
  parseUser,
  parseChallenge,
  challengeId,
  seasonOf,
  paceOf,
  pieceOf,
  better,
  personalBests,
  newestFirst,
  ofFamily,
};
