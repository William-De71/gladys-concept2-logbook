// A fake Concept2 Logbook (OAuth token endpoint + API v1), served through the
// `fetch` option of the integration. It behaves like the documentation says:
//   - the token endpoint wants `client_id`, `client_secret` and `scope` in
//     the form body; a code is single use (a second use is refused and sets
//     `revoked`, which the tests check never happens);
//   - each refresh answers a new pair; an old refresh token is refused;
//   - /api/users/* needs a valid token (the personal token or the current
//     access token): 401 `{ message, status_code }` otherwise, 400 without
//     any token (both seen live);
//   - results are paginated (`number`, `page`, `meta.pagination`), and
//     `updated_after` answers `changed` (what changed since);
//   - the challenges are public.
// Tests never touch the network.

import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';

import { answers as defaultAnswers } from './concept2-data.js';

const CLIENT = { id: 'ugdsra2alx7okz94smztckk6q6vc314xdem6l6hj', secret: 'verySecret' };
const PERSONAL = 'HA3n1vrNjuQJWw0TdCDHnjSmrjIPULhTlejMIWqq';
const OAUTH_CONFIG = { client_id: CLIENT.id, client_secret: CLIENT.secret, language: 'fr' };
const TOKEN_CONFIG = { personal_token: PERSONAL, language: 'fr' };
const REDIRECT = 'https://my.gladysassistant.com/redirect/oauth';
const silent = { info() {}, warn() {}, error() {}, debug() {} };

const ROUTES = [
  ['POST', /^\/oauth\/access_token$/, 'token'],
  ['GET', /^\/api\/users\/me$/, 'me'],
  ['GET', /^\/api\/users\/me\/results$/, 'results'],
  ['GET', /^\/api\/challenges\/current$/, 'current'],
  ['GET', /^\/api\/challenges\/upcoming\/\d+$/, 'upcoming'],
];

/**
 * @description A fake Concept2.
 * @param {object} [options] - `{ errors, answers }`: `errors` maps a route
 * name (or '*') to an HTTP status or 'network'.
 * @returns {Function} A fetch function with `requests`, `errors`, `answers`,
 * `changed`, `codes`, `refreshes`, `revoked`, `tokens`, `calls(name)`.
 */
function fakeConcept2({ errors = {}, answers = defaultAnswers() } = {}) {
  let generation = 1;
  const pair = () => ({ access: `access-${generation}`, refresh: `refresh-${generation}` });
  const json = (body, status = 200) => Response.json(body, { status });
  const fake = async (raw, init = {}) => {
    const url = new URL(raw);
    const method = init.method ?? 'GET';
    const route = ROUTES.find(([verb, pattern]) => verb === method && pattern.test(url.pathname));
    const name = route ? route[2] : 'unknown';
    const headers = init.headers ?? {};
    const request = { name, method, url: raw, query: url.searchParams, headers, body: init.body };
    fake.requests.push(request);
    const error = fake.errors[name] ?? fake.errors['*'];
    if (error === 'network') {
      throw new TypeError('fetch failed');
    }
    if (url.hostname !== 'log.concept2.com') {
      return new Response('', { status: 404 });
    }
    if (name === 'token') {
      const form = Object.fromEntries(new URLSearchParams(init.body));
      request.form = form;
      if (form.client_id !== CLIENT.id || form.client_secret !== CLIENT.secret) {
        return json({ message: 'Client authentication failed.', status_code: 401 }, 401);
      }
      if (error) {
        return json({ error: 'server_error' }, error);
      }
      if (form.grant_type === 'authorization_code') {
        if (fake.codes.includes(form.code)) {
          fake.revoked = true;
          return json({ error: 'invalid_request' }, 400);
        }
        fake.codes.push(form.code);
      } else if (form.grant_type === 'refresh_token') {
        fake.refreshes.push(form.refresh_token);
        if (fake.revoked || form.refresh_token !== fake.tokens.refresh) {
          return json({ error: 'invalid_request', error_description: 'Refresh token' }, 400);
        }
      } else {
        return json({ error: 'unsupported_grant_type' }, 400);
      }
      generation += 1;
      fake.revoked = false;
      fake.expired = false;
      fake.tokens = pair();
      return json({
        access_token: fake.tokens.access,
        token_type: 'Bearer',
        expires_in: 604800,
        refresh_token: fake.tokens.refresh,
      });
    }
    if (name === 'current' || name === 'upcoming') {
      if (error) {
        return json({ message: 'Error', status_code: error }, error);
      }
      return json({ data: name === 'current' ? fake.answers.current : fake.answers.upcoming });
    }
    const auth = headers.Authorization;
    if (!auth) {
      return json({ message: 'Missing OAuth access token', status_code: 400 }, 400);
    }
    const valid =
      (auth === `Bearer ${PERSONAL}` && !fake.personalRevoked) ||
      (auth === `Bearer ${fake.tokens.access}` && !fake.revoked && !fake.expired);
    if (!valid) {
      return json({ message: 'Invalid OAuth access token', status_code: 401 }, 401);
    }
    if (error) {
      return json({ message: 'Error', status_code: error }, error);
    }
    if (name === 'me') {
      return json({ data: fake.answers.user });
    }
    if (name === 'results') {
      const list = url.searchParams.has('updated_after') ? fake.changed : fake.answers.results;
      const number = Number(url.searchParams.get('number') ?? 50);
      const page = Number(url.searchParams.get('page') ?? 1);
      const totalPages = Math.max(1, Math.ceil(list.length / number));
      return json({
        data: list.slice((page - 1) * number, page * number),
        meta: {
          pagination: {
            total: list.length,
            count: Math.min(number, list.length),
            per_page: number,
            current_page: page,
            total_pages: totalPages,
            links: [],
          },
        },
      });
    }
    return json({ message: 'Not found', status_code: 404 }, 404);
  };
  fake.requests = [];
  fake.errors = { ...errors };
  fake.answers = answers;
  fake.changed = [];
  fake.codes = [];
  fake.refreshes = [];
  fake.revoked = false;
  fake.expired = false;
  fake.personalRevoked = false;
  fake.tokens = pair();
  fake.calls = (name) => fake.requests.filter((request) => request.name === name);
  return fake;
}

/**
 * @description A temporary path for the file kept in /data.
 * @returns {string} The path (its directory exists, the file does not).
 */
const storePath = () => join(mkdtempSync(join(tmpdir(), 'gladys-concept2-')), 'concept2.json');

export { CLIENT, PERSONAL, OAUTH_CONFIG, TOKEN_CONFIG, REDIRECT, silent, fakeConcept2, storePath };

// A Gladys client only used for its external ids (selector `test-integration`).
export const fakeGladys = createFakeGladys({});
