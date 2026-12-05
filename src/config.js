// -----------------------------------------------------------------------------
// Configuration of the Concept2 Logbook integration.
//
// Two ways to sign in, both documented by Concept2
// (https://log.concept2.com/developers/documentation/):
//   - `personal_token`  a long-lived token the user generates in the Logbook
//                       (Edit Profile > Applications > Concept2 Logbook API
//                       integration), "for your personal use": the simplest
//                       way, and the one used when it is set;
//   - `client_id` / `client_secret` + `logbook_account`  the user's own
//                       OAuth2 client (API key portal), with the Connect
//                       button (oauth2 field).
// Options:
//   - `interval`        minutes between two readings: 15, 30 or 60;
//   - `language`        language of the texts Gladys does not ask for in a
//                       language (device and feature names, scene
//                       summaries): `auto` follows the last widget shown.
//
// Internal keys, outside the config_schema (never shown, never sent to the
// front): the OAuth tokens and what goes with them, the pending authorization
// (state and redirect URI), the fingerprints of the codes already exchanged,
// the language of the last widget request.
// -----------------------------------------------------------------------------

const ACCOUNT_FIELD = 'logbook_account';
const LANGUAGES = ['en', 'fr', 'de', 'es'];
const AUTO_LANGUAGE = 'auto';
const DEFAULT_TEXT_LANGUAGE = 'en';
const INTERVALS = [15, 30, 60];
const DEFAULT_INTERVAL = 30;
const MAX_USED_CODES = 10;

const INTERNAL_KEYS = {
  accessToken: 'access_token',
  refreshToken: 'refresh_token',
  expiresAt: 'token_expires_at',
  userId: 'logbook_user_id',
  tokenClientId: 'token_client_id',
  lost: 'token_lost',
  oauthState: 'oauth_state',
  oauthRedirectUri: 'oauth_redirect_uri',
  usedCodes: 'oauth_used_codes',
  language: 'last_language',
};

/**
 * @description A trimmed string, '' when absent.
 * @param {unknown} raw - The raw value.
 * @returns {string} The string.
 * @example
 * readString(' abc '); // -> 'abc'
 */
function readString(raw) {
  return typeof raw === 'string' ? raw.trim() : '';
}

/**
 * @description A stored instant (ms), 0 when absent.
 * @param {unknown} raw - The raw value.
 * @returns {number} The instant.
 */
function readInstant(raw) {
  const value = Number(raw);
  return Number.isFinite(value) && value > 0 ? value : 0;
}

/**
 * @description A personal token as pasted: "Bearer " and spaces removed.
 * @param {unknown} raw - The raw value.
 * @returns {string} The token, '' when absent.
 * @example
 * readPersonalToken(' Bearer abc '); // -> 'abc'
 */
function readPersonalToken(raw) {
  return readString(raw)
    .replace(/^bearer\s+/i, '')
    .replace(/\s+/g, '');
}

/**
 * @description Normalize the raw config object from the host API.
 * @param {object} [rawConfig] - The raw config values.
 * @returns {object} The config.
 * @example
 * normalizeConfig({ personal_token: 'abc', interval: '60' }).interval; // -> 60
 */
function normalizeConfig(rawConfig = {}) {
  const config = rawConfig ?? {};
  const interval = Number(config.interval);
  return {
    personalToken: readPersonalToken(config.personal_token),
    clientId: readString(config.client_id),
    clientSecret: readString(config.client_secret),
    interval: INTERVALS.includes(interval) ? interval : DEFAULT_INTERVAL,
    language: LANGUAGES.includes(config.language) ? config.language : AUTO_LANGUAGE,
    token: {
      accessToken: readString(config[INTERNAL_KEYS.accessToken]),
      refreshToken: readString(config[INTERNAL_KEYS.refreshToken]),
      expiresAt: readInstant(config[INTERNAL_KEYS.expiresAt]),
      userId: /^\d+$/.test(readString(config[INTERNAL_KEYS.userId]))
        ? readString(config[INTERNAL_KEYS.userId])
        : '',
      clientId: readString(config[INTERNAL_KEYS.tokenClientId]),
      lost: readString(config[INTERNAL_KEYS.lost]) === 'true',
    },
    pendingAuth: {
      state: readString(config[INTERNAL_KEYS.oauthState]),
      redirectUri: readString(config[INTERNAL_KEYS.oauthRedirectUri]),
    },
    usedCodes: readString(config[INTERNAL_KEYS.usedCodes])
      .split(',')
      .filter((code) => /^[0-9a-f]{16,64}$/.test(code))
      .slice(-MAX_USED_CODES),
  };
}

/**
 * @description Read the stored language of the last widget request.
 * @param {object} [rawConfig] - The raw config values.
 * @param {string|null} fallback - The language to keep when nothing valid is stored.
 * @returns {string|null} The language.
 * @example
 * readLanguage({ last_language: 'fr' }, null); // -> 'fr'
 */
function readLanguage(rawConfig, fallback) {
  const language = (rawConfig ?? {})[INTERNAL_KEYS.language];
  return LANGUAGES.includes(language) ? language : fallback;
}

export {
  ACCOUNT_FIELD,
  LANGUAGES,
  AUTO_LANGUAGE,
  DEFAULT_TEXT_LANGUAGE,
  INTERVALS,
  DEFAULT_INTERVAL,
  MAX_USED_CODES,
  INTERNAL_KEYS,
  readString,
  readPersonalToken,
  normalizeConfig,
  readLanguage,
};
