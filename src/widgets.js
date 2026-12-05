// -----------------------------------------------------------------------------
// Dashboard widgets of the Concept2 Logbook integration.
//
//   - `last_workout`  the last workout: distance, time, pace, stroke rate,
//                     heart rate, calories, the week so far and a "Sync now"
//                     button;
//   - `totals`        the meters of the last twelve weeks as a bar chart, and
//                     the week, month, season and lifetime totals (setting:
//                     the machine);
//   - `records`       the personal bests of the standard pieces of a machine
//                     family (setting: the machine);
//   - `challenges`    the Concept2 challenges open now and coming soon
//                     (public: it works before any account is linked).
//
// The contents come from what the last reading kept: a widget never costs a
// request to Concept2. Colors are semantic. Every text exists in the four
// languages (the content is cached per language). Content budget of a card:
// 8 components, 1 main one, 6 tiles, 2 texts, 1 status, 4 buttons.
// -----------------------------------------------------------------------------

import { paceOf, PIECES, DISTANCES, TIMES } from './concept2.js';
import { totals as totalsOf, weeklyMeters } from './stats.js';
import {
  t,
  machineLabel,
  familyLabel,
  pieceLabel,
  formatTenths,
  formatPace,
  formatMeters,
  formatNumber,
  paceUnit,
  shortTime,
  shortDate,
} from './i18n.js';

const WIDGETS = {
  LAST_WORKOUT: 'last_workout',
  TOTALS: 'totals',
  RECORDS: 'records',
  CHALLENGES: 'challenges',
};
const WIDGET_ACTIONS = { SYNC: 'sync' };
const TOTALS_MACHINES = ['all', 'rower', 'skierg', 'bike'];
const RECORDS_MACHINES = ['rower', 'skierg', 'bike'];
const WEEKS = 12;
const MAX_CARDS = 8;
const TTL = { data: 600, message: 300, challenges: 3600 };

/**
 * @description Truncate a text to a bound, with an ellipsis.
 * @param {string} value - The text.
 * @param {number} max - The bound.
 * @returns {string} The text.
 */
function clip(value, max) {
  const text = String(value ?? '');
  return text.length > max ? `${text.slice(0, max - 1)}…` : text;
}

/**
 * @description A widget content made of one message.
 * @param {string} message - The message.
 * @param {number} [ttl] - Its freshness.
 * @returns {object} The content.
 */
function messageContent(message, ttl = TTL.message) {
  return {
    ttl_seconds: ttl,
    components: [{ type: 'text', variant: 'body', text: clip(message, 300) }],
  };
}

/**
 * @description A tile.
 * @param {string} label - The label.
 * @param {number|string|null} value - The value.
 * @param {string} [unit] - The unit (6 characters at most).
 * @param {string} [icon] - A Feather icon.
 * @param {string} [color] - A semantic color.
 * @returns {object} The component.
 */
const tile = (label, value, unit, icon, color = 'neutral') => ({
  type: 'value',
  label: clip(label, 24),
  value:
    value === null || value === undefined
      ? '-'
      : typeof value === 'string'
        ? clip(value, 12)
        : value,
  ...(value === null || value === undefined || !unit ? {} : { unit: clip(unit, 6) }),
  ...(icon ? { icon } : {}),
  color,
});

/**
 * @description The "last reading" row.
 * @param {number|null} fetchedAt - When the Logbook was read, in ms.
 * @param {string} language - The language.
 * @param {string} [timeZone] - IANA timezone.
 * @returns {object} The status item.
 */
const updatedItem = (fetchedAt, language, timeZone) => ({
  label: t('widgetUpdated', language),
  value: fetchedAt ? shortTime(fetchedAt, language, timeZone) : '-',
  color: 'neutral',
});

/**
 * @description Meters as a short tile value: "5 000" m, or "12,3" km past 100 km.
 * @param {number} meters - The meters.
 * @param {string} language - The language.
 * @returns {{ value: string, unit: string }} The value and its unit.
 */
function shortMeters(meters, language) {
  if (meters >= 100000) {
    return { value: formatNumber(meters / 1000, language, meters >= 1000000 ? 0 : 1), unit: 'km' };
  }
  return { value: formatNumber(meters, language, 0), unit: 'm' };
}

/**
 * @description The last workout widget.
 * @param {object} input - Input.
 * @param {object|null} input.last - The last workout.
 * @param {object} input.totals - The totals (stats.totals).
 * @param {number|null} input.fetchedAt - When the Logbook was read, in ms.
 * @param {string} input.language - The language.
 * @param {string} [input.timeZone] - IANA timezone.
 * @returns {object} The content.
 */
function buildLastWorkoutWidget({ last, totals, fetchedAt, language, timeZone }) {
  if (!last) {
    return messageContent(t('widgetNoWorkout', language));
  }
  const pace = paceOf(last);
  const distance = shortMeters(last.distance, language);
  const bike = last.type === 'bike';
  const components = [
    tile(t('tileDistance', language), distance.value, distance.unit, 'map', 'primary'),
    tile(t('tileTime', language), formatTenths(last.time), null, 'clock'),
    tile(
      t(bike ? 'tilePace1000' : 'tilePace500', language),
      pace === null ? null : formatPace(pace),
      null,
      'activity',
    ),
    tile(
      t(bike ? 'tileCadence' : 'tileStrokeRate', language),
      last.strokeRate,
      bike ? 'rpm' : 'spm',
      'repeat',
    ),
    tile(t('tileHeartRate', language), last.heartRate, t('bpm', language), 'heart'),
    tile(t('tileCalories', language), last.calories, 'kcal', 'sun'),
  ];
  const time = last.clock ? ` · ${last.clock}` : '';
  components.push(
    {
      type: 'status',
      items: [
        {
          label: clip(machineLabel(last.type, language), 40),
          value: clip(`${shortDate(last.day, language)}${time}`, 40),
          color: 'primary',
        },
        {
          label: t('widgetThisWeek', language),
          value: clip(
            t('widgetWeekValue', language, {
              meters: formatMeters(totals.meters.week, language),
              count: totals.weekWorkouts,
            }),
            40,
          ),
          color: 'neutral',
        },
        updatedItem(fetchedAt, language, timeZone),
      ],
    },
    {
      type: 'button',
      label: clip(t('buttonSync', language), 24),
      icon: 'refresh-cw',
      style: 'secondary',
      action: { key: WIDGET_ACTIONS.SYNC },
    },
  );
  return { ttl_seconds: TTL.data, components };
}

/**
 * @description The totals widget.
 * @param {object} input - Input.
 * @param {object[]} input.results - Every kept record.
 * @param {string} input.today - 'YYYY-MM-DD'.
 * @param {string} input.machine - One of TOTALS_MACHINES.
 * @param {string} input.language - The language.
 * @returns {object} The content.
 */
function buildTotalsWidget({ results, today, machine, language }) {
  const weeks = weeklyMeters(results, today, WEEKS, machine);
  const sum = totalsOf(results, today, machine);
  if (sum.meters.lifetime === 0) {
    return messageContent(t('widgetNoMeters', language));
  }
  const tileOf = (key, meters, icon, color) => {
    const value = shortMeters(meters, language);
    return tile(t(key, language), value.value, value.unit, icon, color);
  };
  const best = weeks.reduce((top, week) => (week.meters > top.meters ? week : top), weeks[0]);
  const title =
    machine === 'all'
      ? t('chartWeeks', language)
      : t('chartWeeksMachine', language, { machine: familyLabel(machine, language) });
  const components = [
    {
      type: 'chart',
      chart_type: 'bar',
      title: clip(title, 40),
      unit: 'km',
      series: [
        {
          name: clip(t('seriesMeters', language), 24),
          points: weeks.map((week) => ({
            t: `${week.monday}T00:00:00.000Z`,
            v: Math.round(week.meters / 100) / 10,
          })),
        },
      ],
    },
    tileOf('tileWeek', sum.meters.week, 'calendar', 'primary'),
    tileOf('tileMonth', sum.meters.month, 'calendar'),
    tileOf('tileSeason', sum.meters.season, 'award'),
    tileOf('tileLifetime', sum.meters.lifetime, 'globe'),
  ];
  if (best.meters > 0) {
    components.push({
      type: 'status',
      items: [
        {
          label: t('widgetBestWeek', language),
          value: clip(
            `${shortDate(best.monday, language)} · ${formatMeters(best.meters, language)}`,
            40,
          ),
          color: 'success',
        },
        {
          label: t('widgetSeasonWorkouts', language, { season: `${sum.season - 1}-${sum.season}` }),
          value: sum.seasonWorkouts,
          color: 'neutral',
        },
      ],
    });
  }
  return { ttl_seconds: TTL.data, components };
}

/**
 * @description The records widget.
 * @param {object} input - Input.
 * @param {Map<string, object>} input.bests - concept2.personalBests().
 * @param {string} input.machine - One of RECORDS_MACHINES.
 * @param {string} input.language - The language.
 * @returns {object} The content.
 */
function buildRecordsWidget({ bests, machine, language }) {
  const pieces = PIECES.filter(
    (piece) =>
      bests.has(`${machine}:${piece}`) &&
      (piece.startsWith('t')
        ? TIMES.includes(Number(piece.slice(1)))
        : DISTANCES[machine].includes(Number(piece.slice(1)))),
  );
  if (pieces.length === 0) {
    return messageContent(
      t('widgetNoRecord', language, { machine: familyLabel(machine, language) }),
    );
  }
  // The most rowed pieces first: 2,000 m, then 500 m, 5,000 m, 6,000 m…
  const order = ['d2000', 'd500', 'd5000', 'd6000', 'd10000', 'd1000', 't30', 't60'];
  const rank = (piece) => (order.includes(piece) ? order.indexOf(piece) : order.length);
  pieces.sort((a, b) => rank(a) - rank(b));
  return {
    ttl_seconds: TTL.data,
    components: [
      { type: 'text', variant: 'heading', text: clip(familyLabel(machine, language), 40) },
      {
        type: 'card-list',
        display: 'list',
        items: pieces.slice(0, MAX_CARDS).map((piece) => {
          const best = bests.get(`${machine}:${piece}`);
          const pace = paceOf(best);
          const byDistance = piece.startsWith('d');
          return {
            title: clip(pieceLabel(piece, language), 60),
            subtitle: clip(
              [
                shortDate(best.day, language),
                pace === null ? null : `${formatPace(pace)} ${paceUnit(best.type)}`,
                best.strokeRate ? `${best.strokeRate} ${machine === 'bike' ? 'rpm' : 'spm'}` : null,
              ]
                .filter(Boolean)
                .join(' · '),
              60,
            ),
            badge: {
              text: clip(
                byDistance ? formatTenths(best.time) : formatMeters(best.distance, language),
                16,
              ),
              color: 'success',
            },
          };
        }),
      },
    ],
  };
}

/**
 * @description The challenges widget.
 * @param {object} input - Input.
 * @param {object[]} input.current - The open challenges.
 * @param {object[]} input.upcoming - The coming ones.
 * @param {string} input.today - 'YYYY-MM-DD'.
 * @param {string} input.language - The language.
 * @returns {object} The content.
 */
function buildChallengesWidget({ current, upcoming, today, language }) {
  const open = current.filter((challenge) => challenge.end >= today);
  const openKeys = new Set(open.map((challenge) => `${challenge.key}:${challenge.start}`));
  const soon = upcoming.filter(
    (challenge) => challenge.start > today && !openKeys.has(`${challenge.key}:${challenge.start}`),
  );
  if (open.length === 0 && soon.length === 0) {
    return messageContent(t('widgetNoChallenge', language), TTL.challenges);
  }
  const card = (challenge, isOpen) => ({
    title: clip(challenge.name, 60),
    subtitle: clip(
      isOpen
        ? t('challengeUntil', language, { date: shortDate(challenge.end, language) })
        : t('challengeFrom', language, {
            start: shortDate(challenge.start, language),
            end: shortDate(challenge.end, language),
          }),
      60,
    ),
    ...(challenge.description ? { description: clip(challenge.description, 300) } : {}),
    badge: {
      text: clip(t(isOpen ? 'badgeOpen' : 'badgeSoon', language), 16),
      color: isOpen ? 'success' : 'info',
    },
    ...(challenge.link
      ? { links: [{ url: challenge.link, label: clip(t('linkChallenge', language), 24) }] }
      : {}),
  });
  return {
    ttl_seconds: TTL.challenges,
    components: [
      {
        type: 'card-list',
        display: 'list',
        items: [...open.map((c) => card(c, true)), ...soon.map((c) => card(c, false))].slice(
          0,
          MAX_CARDS,
        ),
      },
    ],
  };
}

/**
 * @description Read a machine setting.
 * @param {object} [settings] - The settings.
 * @param {string[]} allowed - The values.
 * @param {string} fallback - The default.
 * @returns {string} The machine.
 */
function readMachine(settings, allowed, fallback) {
  return allowed.includes(settings?.machine) ? settings.machine : fallback;
}

export {
  WIDGETS,
  WIDGET_ACTIONS,
  TOTALS_MACHINES,
  RECORDS_MACHINES,
  WEEKS,
  MAX_CARDS,
  TTL,
  clip,
  messageContent,
  shortMeters,
  buildLastWorkoutWidget,
  buildTotalsWidget,
  buildRecordsWidget,
  buildChallengesWidget,
  readMachine,
};
