// Every read-only Google Health API scope. Each one must also be declared on
// the consent screen's "Data access" page in Google Cloud Console, otherwise
// the authorize step fails with `invalid_scope`.
//
// Source: https://developers.google.com/health/scopes
const SCOPE_PREFIX = 'https://www.googleapis.com/auth/googlehealth.';

export const READ_SCOPE_NAMES = [
  'profile.readonly',
  'settings.readonly',
  'activity_and_fitness.readonly',
  'health_metrics_and_measurements.readonly',
  'sleep.readonly',
  'nutrition.readonly',
  // GPS points recorded during an exercise (route maps).
  'location.readonly',
  // Clinical / optional: harmless if the device does not record them.
  'ecg.readonly',
  'irn.readonly',
  'mindfulness.readonly',
] as const;

export const READ_SCOPES: string[] = READ_SCOPE_NAMES.map((s) => SCOPE_PREFIX + s);
