// Made-up answers shaped like the Concept2 Logbook API reference
// (https://log.concept2.com/developers/documentation/, read 2026-12-05): the
// field names, units (meters, tenths of a second) and the envelope
// `{ data, meta.pagination }` come from the documentation; the values are
// invented. Nothing starts on import (`node --test` also runs this folder).

const NOW = Date.parse('2026-12-05T10:00:00Z');
const TZ = 'Europe/Paris';
const TODAY = '2026-12-05';
const USER_ID = '412233';

/**
 * @description A raw Logbook result.
 * @param {object} fields - What differs from a RowErg JustRow.
 * @returns {object} The result.
 */
function result(fields) {
  return {
    id: 1,
    user_id: Number(USER_ID),
    date: '2026-12-01 18:30:00',
    timezone: 'Europe/Paris',
    date_utc: null,
    distance: 5000,
    type: 'rower',
    time: 12000,
    time_formatted: '20:00.0',
    workout_type: 'JustRow',
    source: 'ErgData iOS',
    weight_class: 'H',
    verified: true,
    ranked: false,
    comments: 'Private comment never kept',
    privacy: 'partners',
    calories_total: 300,
    stroke_rate: 24,
    stroke_count: 480,
    drag_factor: 118,
    heart_rate: { average: 148, max: 171 },
    ...fields,
  };
}

/**
 * @description The answers of the fake Logbook.
 * @returns {object} `{ user, results, current, upcoming }`.
 */
function answers() {
  return {
    user: {
      id: Number(USER_ID),
      username: 'marie.r',
      first_name: 'Marie',
      last_name: 'Never-Kept',
      gender: 'F',
      dob: '1990-04-02',
      email: 'never.kept@example.com',
      country: 'FRA',
      profile_image: null,
      age_restricted: false,
      max_heart_rate: 186,
      logbook_privacy: 'partners',
    },
    results: [
      result({
        id: 9001,
        date: '2026-12-04 18:40:00',
        distance: 2000,
        time: 4324,
        workout_type: 'FixedDistanceSplits',
        stroke_rate: 29,
        calories_total: 128,
        heart_rate: { average: 168, max: 184 },
      }),
      result({ id: 9000, date: '2026-12-02 07:15:00', distance: 6000, time: 14100 }),
      result({
        id: 8990,
        date: '2026-11-28 19:00:00',
        type: 'skierg',
        distance: 3000,
        time: 7800,
        workout_type: 'JustRow',
        stroke_rate: 36,
      }),
      result({
        id: 8980,
        date: '2026-11-20 18:00:00',
        distance: 2000,
        time: 4410,
        workout_type: 'FixedDistanceSplits',
      }),
      result({
        id: 8970,
        date: '2026-11-12 18:00:00',
        type: 'bike',
        distance: 10000,
        time: 9600,
        workout_type: 'FixedDistanceSplits',
        stroke_rate: 82,
      }),
      result({
        id: 8960,
        date: '2026-10-30 12:00:00',
        distance: 7310,
        time: 18000,
        workout_type: 'FixedTimeSplits',
      }),
      result({ id: 8000, date: '2026-04-12 10:00:00', distance: 990000, time: 3600000 }),
    ],
    current: [
      {
        key: 'holiday',
        name: 'Holiday Challenge',
        season: 2027,
        start: '2026-11-26',
        end: '2026-12-24',
        activity: 'Row/Ski/Ride',
        category: 'Individual',
        description: 'Try for the 100,000 meters or 200,000 meter level',
        short_description: null,
        link: 'https://log.concept2.com/challenges/holiday',
        image: 'https://media.concept2.com/assets/challenges/holiday/2027/images/large/holiday.png',
      },
    ],
    upcoming: [
      {
        key: 'new-year',
        name: 'New Year Challenge',
        season: 2027,
        start: '2027-01-01',
        end: '2027-01-31',
        activity: 'Row/Ski/Ride',
        category: 'Individual',
        description: 'Row, ski or ride every day of January',
        short_description: 'Every day of January',
        link: 'https://log.concept2.com/challenges/new-year',
      },
    ],
  };
}

export { NOW, TZ, TODAY, USER_ID, result, answers };
