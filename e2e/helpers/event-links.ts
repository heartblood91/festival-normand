/**
 * Links to event pages, minus the temporary e2e fixtures (slug « e2e-… »):
 * other workers create and delete those while a test runs, so opening the
 * first card could land on an event that no longer exists.
 */
export const EVENT_LINK = 'a[href*="/evenement/"]:not([href*="/evenement/e2e-"])'
