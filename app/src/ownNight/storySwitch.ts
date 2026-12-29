/**
 * "Hear from your future self" (a story as the second form of Write your own night). Turned on 28 Dec 2026 (owner:
 * "pbs future self needs to be switched on an go into the app"). Off means nothing offers it (no card, no plan line,
 * no sample, a direct link goes to Write your own night) and the Worker, which reads this same value, refuses a story
 * request. To turn it off: false here, deploy the Worker and send the app update. The object is mutable so the tests
 * can set it either way.
 */
export const futureSelf = { offered: true };
