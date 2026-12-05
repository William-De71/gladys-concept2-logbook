// The widget contents (pure builders): the validator of the SDK, the budget of
// a card, the empty cases, the machine settings.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateWidgetContent } from '@gladysassistant/integration-sdk';

import {
  buildLastWorkoutWidget,
  buildTotalsWidget,
  buildRecordsWidget,
  buildChallengesWidget,
  readMachine,
  shortMeters,
  TOTALS_MACHINES,
  RECORDS_MACHINES,
} from '../src/widgets.js';
import { parseResults, parseChallenge, personalBests } from '../src/concept2.js';
import { totals } from '../src/stats.js';
import { LANGUAGES } from '../src/i18n.js';
import { answers, NOW, TODAY, TZ } from './helpers/concept2-data.js';

const results = parseResults(answers().results);
const current = answers().current.map(parseChallenge);
const upcoming = answers().upcoming.map(parseChallenge);

/**
 * @description Check a content: no validator warning, the budget of a card.
 * @param {object} content - The content.
 * @param {string} label - For the messages.
 */
function check(content, label) {
  assert.deepEqual(validateWidgetContent(content), [], label);
  const count = (type) => content.components.filter((c) => c.type === type).length;
  assert.ok(content.components.length <= 8, label);
  assert.ok(count('value') + count('gauge') <= 6, label);
  assert.ok(count('chart') + count('card-list') + count('image') <= 1, label);
  assert.ok(count('status') <= 1 && count('text') <= 2 && count('button') <= 4, label);
}

test('every widget, every language, every setting', () => {
  for (const language of LANGUAGES) {
    check(
      buildLastWorkoutWidget({
        last: results[0],
        totals: totals(results, TODAY),
        fetchedAt: NOW,
        language,
        timeZone: TZ,
      }),
      `last ${language}`,
    );
    for (const machine of TOTALS_MACHINES) {
      check(buildTotalsWidget({ results, today: TODAY, machine, language }), `totals ${machine}`);
    }
    for (const machine of RECORDS_MACHINES) {
      check(
        buildRecordsWidget({ bests: personalBests(results), machine, language }),
        `records ${machine}`,
      );
    }
    check(buildChallengesWidget({ current, upcoming, today: TODAY, language }), 'challenges');
  }
});

test('the last workout: six tiles, the BikeErg pace per 1,000 m and its cadence', () => {
  const bike = results.find((r) => r.type === 'bike');
  const content = buildLastWorkoutWidget({
    last: bike,
    totals: totals(results, TODAY),
    fetchedAt: NOW,
    language: 'en',
    timeZone: TZ,
  });
  const tiles = content.components.filter((c) => c.type === 'value');
  assert.deepEqual(
    tiles.map((tile) => [tile.label, tile.value, tile.unit]),
    [
      ['Distance', '10,000', 'm'],
      ['Time', '16:00.0', undefined],
      ['Pace /1,000 m', '1:36.0', undefined],
      ['Cadence', 82, 'rpm'],
      ['Heart rate', 148, 'bpm'],
      ['Calories', 300, 'kcal'],
    ],
  );
  assert.equal(content.components.at(-1).action.key, 'sync');
});

test('empty cases are messages', () => {
  const last = buildLastWorkoutWidget({
    last: null,
    totals: totals([], TODAY),
    fetchedAt: NOW,
    language: 'fr',
  });
  assert.match(last.components[0].text, /Aucune séance/);
  const none = buildTotalsWidget({ results, today: TODAY, machine: 'bike', language: 'en' });
  assert.equal(none.components[0].type, 'chart', 'the BikeErg has meters');
  const records = buildRecordsWidget({
    bests: personalBests(results),
    machine: 'skierg',
    language: 'de',
  });
  assert.match(records.components[0].text, /Noch keine Standardstrecke auf dem SkiErg/);
  const challenges = buildChallengesWidget({
    current: [],
    upcoming: [],
    today: TODAY,
    language: 'es',
  });
  assert.match(challenges.components[0].text, /Ningún reto/);
});

test('challenges: the open ones first, ended ones hidden, links to the Logbook', () => {
  const ended = { ...current[0], end: '2026-12-01' };
  const content = buildChallengesWidget({
    current: [ended, current[0]],
    upcoming,
    today: TODAY,
    language: 'en',
  });
  const items = content.components[0].items;
  assert.deepEqual(
    items.map((item) => [item.title, item.badge.text]),
    [
      ['Holiday Challenge', 'Open'],
      ['New Year Challenge', 'Soon'],
    ],
  );
  assert.equal(items[0].links[0].url, 'https://log.concept2.com/challenges/holiday');
});

test('settings and tile values', () => {
  assert.equal(readMachine({ machine: 'bike' }, TOTALS_MACHINES, 'all'), 'bike');
  assert.equal(readMachine({ machine: 'oops' }, TOTALS_MACHINES, 'all'), 'all');
  assert.equal(readMachine({}, RECORDS_MACHINES, 'rower'), 'rower');
  assert.deepEqual(shortMeters(8000, 'en'), { value: '8,000', unit: 'm' });
  assert.deepEqual(shortMeters(1020310, 'en'), { value: '1,020', unit: 'km' });
  assert.deepEqual(shortMeters(123456, 'fr'), { value: '123,5', unit: 'km' });
});
