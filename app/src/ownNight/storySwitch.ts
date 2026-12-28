/**
 * "Hear from your future self" (a story as the second form of Write your own night) is OFF until it is turned on
 * in its own small PR. Off means nothing offers it (no card, no plan line, no sample, a direct link goes to Write
 * your own night) and the Worker, which reads this same value, refuses a story request. Turning it on needs the
 * Worker deployed and the app update sent. The object is mutable so the tests can turn it on.
 */
export const futureSelf = { offered: false };
