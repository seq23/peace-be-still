/**
 * Made for you (a written note becomes a whispered session) is OFF in 1.0.4 (24 Dec 2026): the Mac job that
 * records the sessions is not installed and the server has no keys for it, so a request could not be met.
 * Off means nothing offers it: no Nights card, no price-screen words, no request form. The code is kept, and
 * anyone with a session can still delete it in Settings. Turn it on only after a real request has been made and
 * played on production; an over-the-air update can carry that to the same app version (scripts/ota-update.sh).
 * The object is mutable so the tests can turn it on and keep the kept code proven.
 */
export const madeForYou = { offered: false };
