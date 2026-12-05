// -----------------------------------------------------------------------------
// Texts of the integration, in English, French, German and Spanish (English
// fallback).
//
// The manifest carries its own labels; these are the texts the code writes at
// runtime: device and feature names, machines and pieces, widget contents,
// scene summaries, messages of the Configuration screen. Vocabulary of the
// Gladys interface (appareil / Gerät / dispositivo, scène / Szene / escena).
// Concept2's product names (RowErg, SkiErg, BikeErg, Logbook) are never
// translated, as on concept2.com in every language. German says "du",
// Spanish "usted".
// -----------------------------------------------------------------------------

const LANGUAGES = ['en', 'fr', 'de', 'es'];

const same = (text) => ({ en: text, fr: text, de: text, es: text });

const MACHINE_LABELS = {
  rower: same('RowErg'),
  skierg: same('SkiErg'),
  bike: same('BikeErg'),
  dynamic: same('RowErg Dynamic'),
  slides: same('RowErg + Slides'),
  paddle: { en: 'Paddle', fr: 'Pagaie', de: 'Paddeln', es: 'Pala' },
  water: { en: 'On the water', fr: 'Sur l’eau', de: 'Auf dem Wasser', es: 'En el agua' },
  snow: { en: 'On snow', fr: 'Sur neige', de: 'Auf Schnee', es: 'En nieve' },
  rollerski: { en: 'Roller ski', fr: 'Ski-roues', de: 'Rollski', es: 'Esquí de ruedas' },
  multierg: same('MultiErg'),
};

const FAMILY_LABELS = {
  all: {
    en: 'All machines',
    fr: 'Toutes les machines',
    de: 'Alle Geräte',
    es: 'Todas las máquinas',
  },
  rower: same('RowErg'),
  skierg: same('SkiErg'),
  bike: same('BikeErg'),
  other: { en: 'Other', fr: 'Autre', de: 'Sonstiges', es: 'Otro' },
};

const TEXTS = {
  unknown: { en: 'unknown', fr: 'inconnu', de: 'unbekannt', es: 'desconocido' },
  bpm: { en: 'bpm', fr: 'bpm', de: 'S/min', es: 'ppm' },

  deviceName: {
    en: 'Concept2 {name}',
    fr: 'Concept2 {name}',
    de: 'Concept2 {name}',
    es: 'Concept2 {name}',
  },
  deviceNameDefault: same('Concept2 Logbook'),
  feature_last_distance: {
    en: 'Last workout distance',
    fr: 'Distance de la dernière séance',
    de: 'Distanz des letzten Trainings',
    es: 'Distancia del último entrenamiento',
  },
  feature_last_duration: {
    en: 'Last workout time',
    fr: 'Durée de la dernière séance',
    de: 'Dauer des letzten Trainings',
    es: 'Duración del último entrenamiento',
  },
  feature_last_pace: {
    en: 'Last workout pace (s per 500 m)',
    fr: 'Allure de la dernière séance (s aux 500 m)',
    de: 'Tempo des letzten Trainings (s pro 500 m)',
    es: 'Ritmo del último entrenamiento (s por 500 m)',
  },
  feature_last_calories: {
    en: 'Last workout calories (kcal)',
    fr: 'Calories de la dernière séance (kcal)',
    de: 'Kalorien des letzten Trainings (kcal)',
    es: 'Calorías del último entrenamiento (kcal)',
  },
  feature_last_heart_rate: {
    en: 'Last workout heart rate (bpm)',
    fr: 'Fréquence cardiaque de la dernière séance (bpm)',
    de: 'Herzfrequenz des letzten Trainings (S/min)',
    es: 'Frecuencia cardiaca del último entrenamiento (ppm)',
  },
  feature_last_stroke_rate: {
    en: 'Last workout stroke rate (spm)',
    fr: 'Cadence de la dernière séance (coups/min)',
    de: 'Schlagfrequenz des letzten Trainings (SPM)',
    es: 'Ritmo de palada del último entrenamiento (ppm)',
  },
  feature_last_machine: {
    en: 'Last workout machine',
    fr: 'Machine de la dernière séance',
    de: 'Gerät des letzten Trainings',
    es: 'Máquina del último entrenamiento',
  },
  feature_today_distance: {
    en: 'Meters today',
    fr: 'Mètres aujourd’hui',
    de: 'Meter heute',
    es: 'Metros hoy',
  },
  feature_week_distance: {
    en: 'Distance this week',
    fr: 'Distance de la semaine',
    de: 'Distanz dieser Woche',
    es: 'Distancia de la semana',
  },
  feature_month_distance: {
    en: 'Distance this month',
    fr: 'Distance du mois',
    de: 'Distanz dieses Monats',
    es: 'Distancia del mes',
  },
  feature_season_distance: {
    en: 'Distance this season',
    fr: 'Distance de la saison',
    de: 'Distanz dieser Saison',
    es: 'Distancia de la temporada',
  },
  feature_lifetime_distance: {
    en: 'Lifetime distance',
    fr: 'Distance totale',
    de: 'Gesamtdistanz',
    es: 'Distancia total',
  },
  feature_week_workouts: {
    en: 'Workouts this week',
    fr: 'Séances de la semaine',
    de: 'Trainings dieser Woche',
    es: 'Entrenamientos de la semana',
  },

  halfMarathon: {
    en: 'Half marathon',
    fr: 'Semi-marathon',
    de: 'Halbmarathon',
    es: 'Media maratón',
  },
  marathon: { en: 'Marathon', fr: 'Marathon', de: 'Marathon', es: 'Maratón' },
  minutesPiece: { en: '{m} min', fr: '{m} min', de: '{m} Min.', es: '{m} min' },

  summaryWorkout: {
    en: '{machine} · {distance} in {time} ({pace})',
    fr: '{machine} · {distance} en {time} ({pace})',
    de: '{machine} · {distance} in {time} ({pace})',
    es: '{machine} · {distance} en {time} ({pace})',
  },
  summaryBest: {
    en: 'New {machine} personal best on {piece}: {value} ({improvement}).',
    fr: 'Nouveau record personnel {machine} sur {piece} : {value} ({improvement}).',
    de: 'Neue {machine}-Bestleistung über {piece}: {value} ({improvement}).',
    es: 'Nueva marca personal en {machine} en {piece}: {value} ({improvement}).',
  },
  summaryFirstBest: {
    en: 'First {machine} {piece} in the Logbook: {value}.',
    fr: 'Premier {piece} sur {machine} dans le Logbook : {value}.',
    de: 'Erstes {piece} auf dem {machine} im Logbook: {value}.',
    es: 'Primer {piece} en {machine} en el Logbook: {value}.',
  },
  summaryLifetime: {
    en: '{name} passed {meters} in the Concept2 Logbook!',
    fr: '{name} a dépassé {meters} dans le Logbook Concept2 !',
    de: '{name} hat {meters} im Concept2 Logbook überschritten!',
    es: '¡{name} ha superado {meters} en el Logbook de Concept2!',
  },
  summarySeason: {
    en: '{name} passed {meters} this season ({season}).',
    fr: '{name} a dépassé {meters} cette saison ({season}).',
    de: '{name} hat in dieser Saison ({season}) {meters} überschritten.',
    es: '{name} ha superado {meters} esta temporada ({season}).',
  },
  summaryChallenge: {
    en: 'New Concept2 challenge: {name}, until {end}. {description}',
    fr: 'Nouveau défi Concept2 : {name}, jusqu’au {end}. {description}',
    de: 'Neue Concept2-Challenge: {name}, bis {end}. {description}',
    es: 'Nuevo reto Concept2: {name}, hasta el {end}. {description}',
  },
  summaryAction: {
    en: 'Last workout: {workout}. This week: {week}. Season: {season}.',
    fr: 'Dernière séance : {workout}. Cette semaine : {week}. Saison : {season}.',
    de: 'Letztes Training: {workout}. Diese Woche: {week}. Saison: {season}.',
    es: 'Último entrenamiento: {workout}. Esta semana: {week}. Temporada: {season}.',
  },
  summaryNothing: {
    en: 'No workout in the Logbook yet.',
    fr: 'Aucune séance dans le Logbook pour l’instant.',
    de: 'Noch kein Training im Logbook.',
    es: 'Todavía no hay entrenamientos en el Logbook.',
  },

  widgetUpdated: { en: 'Updated', fr: 'Mis à jour', de: 'Aktualisiert', es: 'Actualizado' },
  widgetNotConnected: {
    en: 'Link your Concept2 Logbook in the configuration of the integration.',
    fr: 'Liez votre Logbook Concept2 dans la configuration de l’intégration.',
    de: 'Verknüpfe dein Concept2 Logbook in der Konfiguration der Integration.',
    es: 'Vincule su Logbook de Concept2 en la configuración de la integración.',
  },
  widgetNotRead: {
    en: 'The Logbook has not been read yet: wait a moment.',
    fr: 'Le Logbook n’a pas encore été lu : patientez un instant.',
    de: 'Das Logbook wurde noch nicht gelesen: Warte einen Moment.',
    es: 'El Logbook aún no se ha leído: espere un momento.',
  },
  widgetNoWorkout: {
    en: 'No workout in the Logbook yet.',
    fr: 'Aucune séance dans le Logbook pour l’instant.',
    de: 'Noch kein Training im Logbook.',
    es: 'Todavía no hay entrenamientos en el Logbook.',
  },
  tileDistance: { en: 'Distance', fr: 'Distance', de: 'Distanz', es: 'Distancia' },
  tileTime: { en: 'Time', fr: 'Temps', de: 'Zeit', es: 'Tiempo' },
  tilePace500: {
    en: 'Pace /500 m',
    fr: 'Allure /500 m',
    de: 'Tempo /500 m',
    es: 'Ritmo /500 m',
  },
  tilePace1000: {
    en: 'Pace /1,000 m',
    fr: 'Allure /1 000 m',
    de: 'Tempo /1.000 m',
    es: 'Ritmo /1000 m',
  },
  tileStrokeRate: { en: 'Stroke rate', fr: 'Cadence', de: 'Schlagzahl', es: 'Ritmo de palada' },
  tileCadence: { en: 'Cadence', fr: 'Cadence', de: 'Trittfrequenz', es: 'Cadencia' },
  tileHeartRate: {
    en: 'Heart rate',
    fr: 'Fréq. cardiaque',
    de: 'Herzfrequenz',
    es: 'Frec. cardiaca',
  },
  tileCalories: { en: 'Calories', fr: 'Calories', de: 'Kalorien', es: 'Calorías' },
  widgetThisWeek: { en: 'This week', fr: 'Cette semaine', de: 'Diese Woche', es: 'Esta semana' },
  widgetWeekValue: {
    en: '{meters} · {count} workout(s)',
    fr: '{meters} · {count} séance(s)',
    de: '{meters} · {count} Training(s)',
    es: '{meters} · {count} sesión(es)',
  },
  buttonSync: {
    en: 'Sync now',
    fr: 'Synchroniser',
    de: 'Jetzt abrufen',
    es: 'Sincronizar',
  },
  widgetNoMeters: {
    en: 'No meters for this machine yet.',
    fr: 'Aucun mètre sur cette machine pour l’instant.',
    de: 'Noch keine Meter auf diesem Gerät.',
    es: 'Todavía no hay metros en esta máquina.',
  },
  chartWeeks: {
    en: 'Kilometers, last 12 weeks',
    fr: 'Kilomètres, 12 dernières semaines',
    de: 'Kilometer, letzte 12 Wochen',
    es: 'Kilómetros, últimas 12 semanas',
  },
  chartWeeksMachine: {
    en: '{machine}, last 12 weeks',
    fr: '{machine}, 12 dernières semaines',
    de: '{machine}, letzte 12 Wochen',
    es: '{machine}, últimas 12 semanas',
  },
  seriesMeters: { en: 'Kilometers', fr: 'Kilomètres', de: 'Kilometer', es: 'Kilómetros' },
  tileWeek: { en: 'Week', fr: 'Semaine', de: 'Woche', es: 'Semana' },
  tileMonth: { en: 'Month', fr: 'Mois', de: 'Monat', es: 'Mes' },
  tileSeason: { en: 'Season', fr: 'Saison', de: 'Saison', es: 'Temporada' },
  tileLifetime: { en: 'Lifetime', fr: 'Au total', de: 'Insgesamt', es: 'En total' },
  widgetBestWeek: {
    en: 'Best week',
    fr: 'Meilleure semaine',
    de: 'Beste Woche',
    es: 'Mejor semana',
  },
  widgetSeasonWorkouts: {
    en: 'Workouts, season {season}',
    fr: 'Séances, saison {season}',
    de: 'Trainings, Saison {season}',
    es: 'Sesiones, temporada {season}',
  },
  widgetNoRecord: {
    en: 'No standard piece on the {machine} yet (2,000 m, 30 min…).',
    fr: 'Aucune épreuve type sur {machine} pour l’instant (2 000 m, 30 min…).',
    de: 'Noch keine Standardstrecke auf dem {machine} (2.000 m, 30 Min.…).',
    es: 'Todavía no hay pruebas estándar en {machine} (2000 m, 30 min…).',
  },
  widgetNoChallenge: {
    en: 'No Concept2 challenge open or coming in the next 30 days.',
    fr: 'Aucun défi Concept2 en cours ni dans les 30 prochains jours.',
    de: 'Keine Concept2-Challenge offen oder in den nächsten 30 Tagen.',
    es: 'Ningún reto Concept2 abierto ni en los próximos 30 días.',
  },
  challengeUntil: {
    en: 'Open until {date}',
    fr: 'Ouvert jusqu’au {date}',
    de: 'Offen bis {date}',
    es: 'Abierto hasta el {date}',
  },
  challengeFrom: {
    en: 'From {start} to {end}',
    fr: 'Du {start} au {end}',
    de: 'Vom {start} bis {end}',
    es: 'Del {start} al {end}',
  },
  badgeOpen: { en: 'Open', fr: 'En cours', de: 'Offen', es: 'Abierto' },
  badgeSoon: { en: 'Soon', fr: 'Bientôt', de: 'Bald', es: 'Pronto' },
  linkChallenge: { en: 'Details', fr: 'Détails', de: 'Details', es: 'Detalles' },

  statusNoAuth: {
    en: 'Paste a personal token of your Logbook, or enter your OAuth client and connect: see the guide of the configuration.',
    fr: 'Collez un jeton personnel de votre Logbook, ou saisissez votre client OAuth et connectez-vous : voir le guide de la configuration.',
    de: 'Füge ein persönliches Token deines Logbooks ein oder gib deinen OAuth-Client ein und verbinde dich: siehe Anleitung in der Konfiguration.',
    es: 'Pegue un token personal de su Logbook, o introduzca su cliente OAuth y conéctese: vea la guía de la configuración.',
  },
  statusNotConnected: {
    en: 'Not connected: press "Connect" to link your Concept2 Logbook.',
    fr: 'Non connecté : appuyez sur « Connecter » pour lier votre Logbook Concept2.',
    de: 'Nicht verbunden: Drücke „Verbinden“, um dein Concept2 Logbook zu verknüpfen.',
    es: 'No conectado: pulse «Conectar» para vincular su Logbook de Concept2.',
  },
  statusReauth: {
    en: 'Concept2 refused the connection (revoked or expired): press "Connect" again.',
    fr: 'Concept2 a refusé la connexion (révoquée ou expirée) : appuyez de nouveau sur « Connecter ».',
    de: 'Concept2 hat die Verbindung abgelehnt (widerrufen oder abgelaufen): Drücke erneut „Verbinden“.',
    es: 'Concept2 ha rechazado la conexión (revocada o caducada): pulse de nuevo «Conectar».',
  },
  statusTokenRefused: {
    en: 'Concept2 refused the personal token (revoked or expired): generate a new one in the Logbook and paste it.',
    fr: 'Concept2 a refusé le jeton personnel (révoqué ou expiré) : générez-en un nouveau dans le Logbook et collez-le.',
    de: 'Concept2 hat das persönliche Token abgelehnt (widerrufen oder abgelaufen): Erzeuge im Logbook ein neues und füge es ein.',
    es: 'Concept2 ha rechazado el token personal (revocado o caducado): genere uno nuevo en el Logbook y péguelo.',
  },
  statusForbidden: {
    en: 'Concept2 refused to show your results (HTTP 403): check the permissions given to the token.',
    fr: 'Concept2 a refusé de montrer vos résultats (HTTP 403) : vérifiez les autorisations du jeton.',
    de: 'Concept2 verweigert deine Ergebnisse (HTTP 403): Prüfe die Berechtigungen des Tokens.',
    es: 'Concept2 se niega a mostrar sus resultados (HTTP 403): compruebe los permisos del token.',
  },
  statusConnected: {
    en: 'Connected to the Concept2 Logbook ({name}). Read at {time}, next reading at {next}.',
    fr: 'Connecté au Logbook Concept2 ({name}). Lu à {time}, prochaine lecture à {next}.',
    de: 'Mit dem Concept2 Logbook verbunden ({name}). Gelesen um {time}, nächste Abfrage um {next}.',
    es: 'Conectado al Logbook de Concept2 ({name}). Leído a las {time}, próxima lectura a las {next}.',
  },
  statusRateLimited: {
    en: 'Concept2 asks to slow down (too many requests): new try in {minutes} min.',
    fr: 'Concept2 demande de ralentir (trop de requêtes) : nouvel essai dans {minutes} min.',
    de: 'Concept2 bittet um Pause (zu viele Anfragen): neuer Versuch in {minutes} Min.',
    es: 'Concept2 pide ir más despacio (demasiadas solicitudes): nuevo intento en {minutes} min.',
  },
  statusServer: {
    en: 'The Concept2 Logbook is unavailable (HTTP {status}): new try in {minutes} min.',
    fr: 'Le Logbook Concept2 est indisponible (HTTP {status}) : nouvel essai dans {minutes} min.',
    de: 'Das Concept2 Logbook ist nicht verfügbar (HTTP {status}): neuer Versuch in {minutes} Min.',
    es: 'El Logbook de Concept2 no está disponible (HTTP {status}): nuevo intento en {minutes} min.',
  },
  statusUnreachable: {
    en: 'Concept2 unreachable ({detail}): new try in {minutes} min.',
    fr: 'Concept2 injoignable ({detail}) : nouvel essai dans {minutes} min.',
    de: 'Concept2 nicht erreichbar ({detail}): neuer Versuch in {minutes} Min.',
    es: 'Concept2 inaccesible ({detail}): nuevo intento en {minutes} min.',
  },
  statusRefused: {
    en: 'Concept2 refused a request ({detail}): new try in {minutes} min.',
    fr: 'Concept2 a refusé une requête ({detail}) : nouvel essai dans {minutes} min.',
    de: 'Concept2 hat eine Anfrage abgelehnt ({detail}): neuer Versuch in {minutes} Min.',
    es: 'Concept2 ha rechazado una solicitud ({detail}): nuevo intento en {minutes} min.',
  },
  connectNoClient: {
    en: 'Enter the Client ID and Client Secret of your Concept2 OAuth client and save before connecting.',
    fr: 'Saisissez le Client ID et le Client Secret de votre client OAuth Concept2 et enregistrez avant de vous connecter.',
    de: 'Gib Client ID und Client Secret deines Concept2-OAuth-Clients ein und speichere, bevor du dich verbindest.',
    es: 'Introduzca el Client ID y el Client Secret de su cliente OAuth de Concept2 y guarde antes de conectarse.',
  },
  connectState: {
    en: 'The answer of Concept2 does not match the connection started here: press "Connect" again.',
    fr: 'La réponse de Concept2 ne correspond pas à la connexion lancée ici : appuyez de nouveau sur « Connecter ».',
    de: 'Die Antwort von Concept2 passt nicht zur hier gestarteten Verbindung: Drücke erneut „Verbinden“.',
    es: 'La respuesta de Concept2 no corresponde a la conexión iniciada aquí: pulse de nuevo «Conectar».',
  },
  connectFailed: {
    en: 'The connection to Concept2 failed ({reason}): check the Client ID, the secret and the redirect URL of the client, then connect again.',
    fr: 'La connexion à Concept2 a échoué ({reason}) : vérifiez le Client ID, le secret et l’URL de redirection du client, puis reconnectez-vous.',
    de: 'Die Verbindung zu Concept2 ist fehlgeschlagen ({reason}): Prüfe Client ID, Secret und Redirect-URL des Clients und verbinde dich erneut.',
    es: 'La conexión con Concept2 ha fallado ({reason}): compruebe el Client ID, el secreto y la URL de redirección del cliente y vuelva a conectarse.',
  },
  connectCodeUsed: {
    en: 'This Concept2 answer was already used: press "Connect" again.',
    fr: 'Cette réponse de Concept2 a déjà servi : appuyez de nouveau sur « Connecter ».',
    de: 'Diese Antwort von Concept2 wurde bereits verwendet: Drücke erneut „Verbinden“.',
    es: 'Esta respuesta de Concept2 ya se utilizó: pulse de nuevo «Conectar».',
  },
  refreshDone: {
    en: 'Logbook read: {summary}',
    fr: 'Logbook lu : {summary}',
    de: 'Logbook gelesen: {summary}',
    es: 'Logbook leído: {summary}',
  },
  refreshTooSoon: {
    en: 'The Logbook was read {minutes} min ago: try again in a moment.',
    fr: 'Le Logbook a été lu il y a {minutes} min : réessayez dans un instant.',
    de: 'Das Logbook wurde vor {minutes} Min. gelesen: Versuche es gleich noch einmal.',
    es: 'El Logbook se leyó hace {minutes} min: inténtelo de nuevo en un momento.',
  },
  diagnosticDone: {
    en: 'Diagnostic written in the logs of the integration ({count} line(s)).',
    fr: 'Diagnostic écrit dans les journaux de l’intégration ({count} ligne(s)).',
    de: 'Diagnose in die Protokolle der Integration geschrieben ({count} Zeile(n)).',
    es: 'Diagnóstico escrito en los registros de la integración ({count} línea(s)).',
  },
  disconnected: {
    en: 'Concept2 account unlinked: the tokens were forgotten. Remove the access in the Logbook too if you wish.',
    fr: 'Compte Concept2 délié : les jetons ont été oubliés. Retirez aussi l’accès dans le Logbook si vous le souhaitez.',
    de: 'Concept2-Konto getrennt: Die Tokens wurden vergessen. Entferne den Zugriff bei Bedarf auch im Logbook.',
    es: 'Cuenta Concept2 desvinculada: los tokens se han olvidado. Retire también el acceso en el Logbook si lo desea.',
  },
  disconnectToken: {
    en: 'A personal token is set: clear the field and save to unlink.',
    fr: 'Un jeton personnel est saisi : videz le champ et enregistrez pour délier.',
    de: 'Ein persönliches Token ist eingetragen: Leere das Feld und speichere, um zu trennen.',
    es: 'Hay un token personal: vacíe el campo y guarde para desvincular.',
  },
};

/**
 * @description Whether a value is a supported language.
 * @param {unknown} value - The value.
 * @returns {boolean} True for en, fr, de, es.
 */
function isLanguage(value) {
  return LANGUAGES.includes(value);
}

const localeOf = (language) => (isLanguage(language) ? language : 'en');

/**
 * @description A text in a language (English fallback), with its substitutions.
 * @param {string} key - The TEXTS key.
 * @param {string} language - The language.
 * @param {object} [values] - The substitutions.
 * @returns {string} The text.
 * @example
 * t('deviceName', 'fr', { name: 'Marie' }); // -> 'Concept2 Marie'
 */
function t(key, language, values = {}) {
  const entry = TEXTS[key];
  if (!entry) {
    return key;
  }
  const template = entry[language] ?? entry.en;
  return template.replace(/\{(\w+)\}/g, (_, name) => String(values[name] ?? ''));
}

/**
 * @description The text in every language, for a multi-language message.
 * @param {string} key - The TEXTS key.
 * @param {object|Function} [values] - The substitutions, or `(language) => values`.
 * @returns {{ en: string, fr: string, de: string, es: string }} The message.
 */
function all(key, values = {}) {
  return Object.fromEntries(
    LANGUAGES.map((language) => [
      language,
      t(key, language, typeof values === 'function' ? values(language) : values),
    ]),
  );
}

/**
 * @description The name of a machine.
 * @param {string} type - The Logbook `type`.
 * @param {string} language - The language.
 * @returns {string} "RowErg", "Sur l’eau"…
 */
function machineLabel(type, language) {
  const entry = MACHINE_LABELS[type];
  return entry ? (entry[language] ?? entry.en) : t('unknown', language);
}

/**
 * @description The name of a machine family.
 * @param {string} family - all, rower, skierg, bike or other.
 * @param {string} language - The language.
 * @returns {string} The name.
 */
function familyLabel(family, language) {
  const entry = FAMILY_LABELS[family] ?? FAMILY_LABELS.other;
  return entry[language] ?? entry.en;
}

/**
 * @description A number written the way of a language ("1,2" in French).
 * @param {number|null} value - The number.
 * @param {string} language - The language.
 * @param {number} [digits] - Decimals at most.
 * @returns {string} The text, '?' without a value.
 */
function formatNumber(value, language, digits = 1) {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return '?';
  }
  return new Intl.NumberFormat(localeOf(language), { maximumFractionDigits: digits }).format(value);
}

/**
 * @description Meters, the way of a language: "5 000 m", "123,4 km" past 100 km.
 * @param {number} meters - The meters.
 * @param {string} language - The language.
 * @returns {string} The text.
 */
function formatMeters(meters, language) {
  if (typeof meters !== 'number' || !Number.isFinite(meters)) {
    return '?';
  }
  if (Math.abs(meters) >= 100000) {
    return `${formatNumber(meters / 1000, language, Math.abs(meters) >= 1000000 ? 0 : 1)} km`;
  }
  return `${formatNumber(meters, language, 0)} m`;
}

/**
 * @description A time in tenths of a second, the way of the monitor: "7:12.4", "1:02:03.0".
 * @param {number} tenths - The time.
 * @returns {string} The text.
 * @example
 * formatTenths(4324); // -> '7:12.4'
 */
function formatTenths(tenths) {
  if (typeof tenths !== 'number' || !Number.isFinite(tenths)) {
    return '?';
  }
  const total = Math.max(0, Math.round(tenths));
  const decimal = total % 10;
  const seconds = Math.floor(total / 10);
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const rest = String(seconds % 60).padStart(2, '0');
  return hours > 0
    ? `${hours}:${String(minutes).padStart(2, '0')}:${rest}.${decimal}`
    : `${minutes}:${rest}.${decimal}`;
}

/**
 * @description A pace in seconds: "1:48.0".
 * @param {number} seconds - The pace.
 * @returns {string} The text.
 */
const formatPace = (seconds) => formatTenths(Math.round(seconds * 10));

/**
 * @description The pace unit of a machine.
 * @param {string} type - The Logbook `type`.
 * @returns {string} '/500m' or '/1000m' (BikeErg).
 */
const paceUnit = (type) => (type === 'bike' ? '/1000m' : '/500m');

/**
 * @description The name of a standard piece.
 * @param {string} piece - 'd2000', 't30'.
 * @param {string} language - The language.
 * @returns {string} "2 000 m", "Semi-marathon", "30 min".
 */
function pieceLabel(piece, language) {
  const value = Number(String(piece).slice(1));
  if (String(piece).startsWith('t')) {
    return t('minutesPiece', language, { m: value });
  }
  if (value === 21097) {
    return t('halfMarathon', language);
  }
  if (value === 42195) {
    return t('marathon', language);
  }
  return formatMeters(value, language);
}

/**
 * @description A time of day in the timezone of Gladys ("15:42").
 * @param {number} instant - The instant, in ms.
 * @param {string} language - The language.
 * @param {string} [timeZone] - IANA timezone.
 * @returns {string} The text.
 */
function shortTime(instant, language, timeZone) {
  return new Intl.DateTimeFormat(localeOf(language), {
    hour: '2-digit',
    minute: '2-digit',
    timeZone,
  }).format(new Date(instant));
}

/**
 * @description A calendar day, the short way ("Thu 29 Oct").
 * @param {string} date - 'YYYY-MM-DD'.
 * @param {string} language - The language.
 * @returns {string} The text.
 */
function shortDate(date, language) {
  return new Intl.DateTimeFormat(localeOf(language), {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  }).format(new Date(`${date}T12:00:00Z`));
}

export {
  LANGUAGES,
  TEXTS,
  MACHINE_LABELS,
  FAMILY_LABELS,
  isLanguage,
  t,
  all,
  machineLabel,
  familyLabel,
  formatNumber,
  formatMeters,
  formatTenths,
  formatPace,
  paceUnit,
  pieceLabel,
  shortTime,
  shortDate,
};
