/** Shared by Atlas and Beacon on the server. This file is not a page or an API address. */

// KF_ASSISTANT_AI=on allows a machine signed in with `ant auth login`, which needs no key here
export const aiEnabled = () => !!process.env.ANTHROPIC_API_KEY || process.env.KF_ASSISTANT_AI === 'on';

/** A shared demo link should not be able to run up a bill. One counter for both agents, which is enough for a prototype. */
const PER_MINUTE = 30;
let windowStart = 0, used = 0;
export const aiAllowed = () => { const now = Date.now(); if (now - windowStart > 60_000) { windowStart = now; used = 0; } return ++used <= PER_MINUTE; };
