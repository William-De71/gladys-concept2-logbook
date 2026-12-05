// Builds the widget contents of the illustrations with the integration's own
// code: node gen.mjs <repo> <out.json> (run by render.sh)
//
// The four cards of a made-up Logbook (test/helpers/concept2-data.js, in the
// documented answer format of the Logbook API, values invented) plus a few
// more workouts for a fuller chart, through the real parser (src/concept2.js)
// and the real widget builders (src/widgets.js), on 5 December 2026 at 11:00
// in Paris.
import { readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const [repo, out] = process.argv.slice(2);
const load = (path) => import(pathToFileURL(`${repo}/${path}`).href);
const { buildLastWorkoutWidget, buildTotalsWidget, buildRecordsWidget, buildChallengesWidget } =
  await load('src/widgets.js');
const { parseResults, parseChallenge, personalBests, newestFirst } = await load('src/concept2.js');
const { totals } = await load('src/stats.js');
const { LANGUAGES } = await load('src/i18n.js');
const { NOW, TODAY, TZ, result, answers } = await load('test/helpers/concept2-data.js');
const manifest = JSON.parse(readFileSync(`${repo}/gladys-assistant-integration.json`, 'utf8'));

const data = answers();
// A steady autumn of rowing: two or three workouts a week (reproducible).
const extra = [];
let id = 7000;
for (let week = 1; week <= 11; week += 1) {
  for (const [offset, meters] of [
    [1, 6000 + ((week * 937) % 3000)],
    [3, 8000 + ((week * 1291) % 4000)],
    [5, week % 3 === 0 ? 0 : 5000 + ((week * 613) % 2500)],
  ]) {
    if (meters === 0) continue;
    const day = new Date(Date.parse('2026-12-01T12:00:00Z') - (week * 7 - offset) * 86400000);
    id += 1;
    extra.push(
      result({
        id,
        date: `${day.toISOString().slice(0, 10)} 18:30:00`,
        distance: meters,
        time: Math.round(meters * 2.4),
      }),
    );
  }
}
extra.push(
  result({
    id: 6900,
    date: '2026-10-08 18:00:00',
    distance: 500,
    time: 1012,
    workout_type: 'FixedDistanceSplits',
    stroke_rate: 36,
  }),
  result({
    id: 6901,
    date: '2026-10-15 18:00:00',
    distance: 5000,
    time: 11640,
    workout_type: 'FixedDistanceSplits',
    stroke_rate: 26,
  }),
  result({
    id: 6902,
    date: '2026-09-20 10:00:00',
    distance: 10000,
    time: 24120,
    workout_type: 'FixedDistanceSplits',
    stroke_rate: 23,
  }),
);
const results = newestFirst(parseResults([...data.results, ...extra]));
const current = data.current.map(parseChallenge).filter(Boolean);
const upcoming = data.upcoming.map(parseChallenge).filter(Boolean);
const fetchedAt = NOW + 3600 * 1000;

const contents = {};
for (const language of LANGUAGES) {
  contents[language] = {
    last_workout: buildLastWorkoutWidget({
      last: results[0],
      totals: totals(results, TODAY),
      fetchedAt,
      language,
      timeZone: TZ,
    }),
    totals: buildTotalsWidget({ results, today: TODAY, machine: 'all', language }),
    records: buildRecordsWidget({ bests: personalBests(results), machine: 'rower', language }),
    challenges: buildChallengesWidget({ current, upcoming, today: TODAY, language }),
  };
}
const widgets = Object.fromEntries(
  manifest.widgets.map((w) => [w.key, { icon: w.icon, label: w.label }]),
);
writeFileSync(out, JSON.stringify({ now: fetchedAt, widgets, contents }));
