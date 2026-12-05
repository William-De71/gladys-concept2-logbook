// -----------------------------------------------------------------------------
// Client of the Concept2 Logbook API v1
// (https://log.concept2.com/developers/documentation/, read 2026-12-05).
//
// Sign-in, two documented ways:
//   - a personal token generated in the Logbook ("for your personal use"):
//     sent as is in `Authorization: Bearer`, never renewed;
//   - OAuth2 authorization code with the user's own client:
//     GET /oauth/authorize?client_id&scope&response_type=code&redirect_uri
//     (comma-separated scopes), then POST /oauth/access_token, form encoded,
//     with client_id, client_secret, grant_type, scope (required, "pass your
//     original scope(s) for all subsequent calls"), code + redirect_uri or
//     refresh_token. The answer: access_token, token_type, expires_in
//     (604,800 s in the docs), refresh_token. Each refresh answers a NEW
//     refresh token (one year of life): app.js stores it before use.
//
// Data (Bearer token): GET /api/users/me, GET /api/users/me/results with
// `number` (≤ 250), `page` (1-based), `from`, `to`, `type`, `updated_after`
// ("YYYY-MM-DD H:M:S", GMT); `{ data, meta.pagination }`. Public, no token:
// GET /api/challenges/current and /api/challenges/upcoming/{days}.
//
// Errors are JSON `{ message, status_code }`: 401 "Invalid OAuth access
// token" (seen live), 400 "Missing OAuth access token" (seen live), 403, 404,
// 422, 500, 503. The token endpoint answers `{ error, error_description }`
// (401 "Client authentication failed." seen live). No rate limit today
// ("abuse of the API will result in either rate limits or removal of
// access"): one request at a time, a 20-second timeout, a user agent naming
// the project, the documented `Accept` header for v1 and `X-Client-Version`.
// Errors are Concept2ApiError with a `kind`; never a token in a message.
// -----------------------------------------------------------------------------

import { readFileSync } from 'node:fs';

const BASE_URL = 'https://log.concept2.com';
const AUTHORIZE_PATH = '/oauth/authorize';
const TOKEN_PATH = '/oauth/access_token';
const SCOPES = ['user:read', 'results:read'];
const ACCEPT = 'application/vnd.c2logbook.v1+json';
const PAGE_SIZE = 250;
const MAX_PAGES = 200;
const TIMEOUT_MS = 20 * 1000;
const { version: VERSION } = JSON.parse(
  readFileSync(new URL('../package.json', import.meta.url), 'utf8'),
);
const USER_AGENT = `gladys-concept2-logbook/${VERSION} (+https://github.com/William-De71/gladys-concept2-logbook)`;

/** An error of the Concept2 API, with its kind. */
class Concept2ApiError extends Error {
  /**
   * @param {string} kind - unauthorized, forbidden, not_found, rate_limited,
   * server, refused, network, invalid, oauth (code exchange refused),
   * grant (refresh token refused: connect again).
   * @param {string} message - The message (never a token).
   * @param {object} [details] - `{ status, code }`.
   */
  constructor(kind, message, { status = 0, code = '' } = {}) {
    super(message);
    this.name = 'Concept2ApiError';
    this.kind = kind;
    this.status = status;
    this.code = code;
  }
}

/**
 * @description The kind of an HTTP error status of a data request.
 * @param {number} status - The status.
 * @returns {string} The kind.
 */
function kindOf(status) {
  // 400 is how the Logbook answers a request without a token.
  if (status === 401 || status === 400) {
    return 'unauthorized';
  }
  if (status === 403) {
    return 'forbidden';
  }
  if (status === 404) {
    return 'not_found';
  }
  if (status === 429) {
    return 'rate_limited';
  }
  return status >= 500 ? 'server' : 'refused';
}

/**
 * @description The authorization URL of the Logbook.
 * @param {object} params - `{ clientId, redirectUri, state }`.
 * @returns {string} The URL to open.
 * @example
 * buildAuthorizeUrl({ clientId: 'abc', redirectUri: 'https://my.gladysassistant.com/redirect/oauth', state: 'xyz' });
 */
function buildAuthorizeUrl({ clientId, redirectUri, state }) {
  const url = new URL(AUTHORIZE_PATH, BASE_URL);
  url.search = new URLSearchParams({
    client_id: clientId,
    scope: SCOPES.join(','),
    response_type: 'code',
    redirect_uri: redirectUri,
    state,
  }).toString();
  return url.toString();
}

/**
 * @description "YYYY-MM-DD HH:MM:SS" in GMT, the format of `updated_after`.
 * @param {number} instant - The instant, in ms.
 * @returns {string} The text.
 * @example
 * gmtStamp(Date.parse('2026-12-05T10:00:00Z')); // -> '2026-12-05 10:00:00'
 */
function gmtStamp(instant) {
  return new Date(instant).toISOString().slice(0, 19).replace('T', ' ');
}

/**
 * @description The client.
 * @param {object} [options] - `{ fetch, now }`.
 * @returns {object} The client.
 */
function createConcept2Client({ fetch: fetchFn = globalThis.fetch, now = () => Date.now() } = {}) {
  let queue = Promise.resolve();
  const stats = { day: '', count: 0, last: null };

  /**
   * @description Count a request (per UTC day).
   */
  function count() {
    const day = new Date(now()).toISOString().slice(0, 10);
    if (stats.day !== day) {
      stats.day = day;
      stats.count = 0;
    }
    stats.count += 1;
    stats.last = now();
  }

  /**
   * @description Run one request at a time.
   * @param {Function} task - `async () => value`.
   * @returns {Promise<unknown>} Its result.
   */
  function serial(task) {
    const run = queue.catch(() => {}).then(task);
    queue = run.catch(() => {});
    return run;
  }

  /**
   * @description Send a request, read its JSON answer.
   * @param {string} url - The URL.
   * @param {object} init - fetch init.
   * @returns {Promise<{ status: number, body: unknown }>} The answer.
   */
  async function send(url, init) {
    count();
    let response;
    try {
      response = await fetchFn(url, {
        ...init,
        headers: { 'User-Agent': USER_AGENT, 'X-Client-Version': VERSION, ...init.headers },
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
    } catch (err) {
      throw new Concept2ApiError('network', `Concept2 unreachable: ${err.message}`);
    }
    const text = await response.text().catch(() => '');
    let body = null;
    if (text.trim()) {
      try {
        body = JSON.parse(text);
      } catch {
        body = undefined;
      }
    }
    return { status: response.status, body };
  }

  /**
   * @description A token request (code exchange or refresh).
   * @param {object} form - The form fields, credentials included.
   * @param {string} failKind - The kind of a refusal: `oauth` or `grant`.
   * @returns {Promise<object>} `{ accessToken, refreshToken, expiresAt }`.
   */
  function tokenRequest(form, failKind) {
    return serial(async () => {
      const { status, body } = await send(`${BASE_URL}${TOKEN_PATH}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          Accept: 'application/json',
        },
        body: new URLSearchParams(form).toString(),
      });
      const accessToken = typeof body?.access_token === 'string' ? body.access_token : '';
      if (status !== 200 || !accessToken) {
        const code = typeof body?.error === 'string' ? body.error : `http_${status}`;
        // A refused refresh token is final; a server or network fault is not.
        const kind = status >= 500 || status === 429 ? kindOf(status) : failKind;
        throw new Concept2ApiError(kind, `Concept2 token endpoint refused: ${code}`, {
          status,
          code,
        });
      }
      const expiresIn = Number(body.expires_in);
      return {
        accessToken,
        refreshToken: typeof body.refresh_token === 'string' ? body.refresh_token : '',
        expiresAt: now() + (Number.isFinite(expiresIn) && expiresIn > 0 ? expiresIn : 3600) * 1000,
      };
    });
  }

  /**
   * @description A GET request to the API.
   * @param {string} path - '/api/users/me'.
   * @param {object} options - `{ token, query }` (no token: a public endpoint).
   * @returns {Promise<unknown>} The JSON body (2xx).
   */
  function get(path, { token, query } = {}) {
    return serial(async () => {
      const url = new URL(path, BASE_URL);
      if (query) {
        url.search = new URLSearchParams(
          Object.entries(query).filter(([, value]) => value !== undefined && value !== null),
        ).toString();
      }
      const { status, body } = await send(url.toString(), {
        method: 'GET',
        headers: {
          Accept: ACCEPT,
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
      });
      if (status >= 200 && status < 300) {
        if (body === undefined || body === null) {
          throw new Concept2ApiError('invalid', `Concept2 sent an unreadable answer to ${path}`, {
            status,
          });
        }
        return body;
      }
      throw new Concept2ApiError(kindOf(status), `Concept2 answered HTTP ${status} to ${path}`, {
        status,
      });
    });
  }

  return {
    stats,

    /**
     * @description Exchange the authorization code.
     * @param {object} params - `{ clientId, clientSecret, code, redirectUri }`.
     * @returns {Promise<object>} The token.
     */
    exchangeCode({ clientId, clientSecret, code, redirectUri }) {
      return tokenRequest(
        {
          client_id: clientId,
          client_secret: clientSecret,
          grant_type: 'authorization_code',
          scope: SCOPES.join(','),
          code,
          redirect_uri: redirectUri,
        },
        'oauth',
      );
    },

    /**
     * @description Trade the refresh token for a new pair.
     * @param {object} params - `{ clientId, clientSecret, refreshToken }`.
     * @returns {Promise<object>} The token.
     */
    refresh({ clientId, clientSecret, refreshToken }) {
      return tokenRequest(
        {
          client_id: clientId,
          client_secret: clientSecret,
          grant_type: 'refresh_token',
          scope: SCOPES.join(','),
          refresh_token: refreshToken,
        },
        'grant',
      );
    },

    /**
     * @description The signed-in user.
     * @param {string} token - The token.
     * @returns {Promise<object>} The `data` object.
     */
    async me(token) {
      const body = await get('/api/users/me', { token });
      if (!body?.data || typeof body.data !== 'object') {
        throw new Concept2ApiError('invalid', 'Concept2 sent no user');
      }
      return body.data;
    },

    /**
     * @description Every result matching the filters, all pages.
     * @param {string} token - The token.
     * @param {object} [filters] - `{ updatedAfter (ms), from, to }`.
     * @returns {Promise<{ results: object[], pages: number }>} The raw results.
     */
    async results(token, { updatedAfter, from, to } = {}) {
      const results = [];
      let page = 1;
      let pages;
      do {
        const body = await get('/api/users/me/results', {
          token,
          query: {
            number: PAGE_SIZE,
            page,
            from,
            to,
            updated_after: updatedAfter ? gmtStamp(updatedAfter) : undefined,
          },
        });
        if (!Array.isArray(body?.data)) {
          throw new Concept2ApiError('invalid', 'Concept2 sent no result list');
        }
        results.push(...body.data);
        const total = Number(body.meta?.pagination?.total_pages);
        pages = Number.isFinite(total) && total > 0 ? Math.min(total, MAX_PAGES) : 1;
        page += 1;
      } while (page <= pages);
      return { results, pages };
    },

    /**
     * @description The current and upcoming challenges (public).
     * @param {number} [days] - How far ahead the upcoming ones go.
     * @returns {Promise<{ current: object[], upcoming: object[] }>} The raw challenges.
     */
    async challenges(days = 30) {
      const current = await get('/api/challenges/current');
      const upcoming = await get(`/api/challenges/upcoming/${days}`);
      return {
        current: Array.isArray(current?.data) ? current.data : [],
        upcoming: Array.isArray(upcoming?.data) ? upcoming.data : [],
      };
    },
  };
}

export {
  BASE_URL,
  AUTHORIZE_PATH,
  TOKEN_PATH,
  SCOPES,
  ACCEPT,
  PAGE_SIZE,
  MAX_PAGES,
  USER_AGENT,
  Concept2ApiError,
  kindOf,
  buildAuthorizeUrl,
  gmtStamp,
  createConcept2Client,
};
