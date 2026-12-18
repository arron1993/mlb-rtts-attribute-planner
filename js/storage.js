// Saves everything in this browser with localStorage, and reads backup files.

import { PITCHES, PITCHING_ROLES, POSITIONS, RATINGS, RUNNING_TOTALS, STATS } from './data.js';

const KEY = 'rtts-upgrade-planner';

const isObject = (x) => typeof x === 'object' && x !== null && !Array.isArray(x);
const isNumber = (x) => typeof x === 'number' && Number.isFinite(x);
const within = (x, max) => (isNumber(x) ? Math.max(0, Math.min(max, x)) : null);

const ratingIds = [
  ...Object.keys(RATINGS),
  ...Object.keys(PITCHES).flatMap((id) => [`${id}-velocity`, `${id}-break`]),
];

/** Keeps only values this site understands, so a bad file can't break it. */
export function cleanState(raw) {
  const state = { me: {} };
  if (!isObject(raw)) return state;

  for (const id of ratingIds) {
    const entry = raw[id];
    if (!isObject(entry)) continue;
    state[id] = { v: within(entry.v, 99), cost: within(entry.cost, 999) };
    if (isObject(entry.p)) {
      state[id].p = Object.fromEntries(
        Object.entries(entry.p)
          .filter(([band]) => /^\d{1,2}$/.test(band))
          .map(([band, cost]) => [band, within(cost, 999)]),
      );
    }
  }

  const me = isObject(raw.me) ? raw.me : {};
  for (const [id, { max }] of Object.entries(STATS)) {
    if (isNumber(me[id])) state.me[id] = within(me[id], max);
  }
  if (isObject(me.since)) {
    state.me.since = {};
    for (const id of ratingIds) {
      const saved = me.since[id];
      if (!isObject(saved) || !isNumber(saved.v)) continue;
      state.me.since[id] = { v: within(saved.v, 99) };
      for (const stat of RUNNING_TOTALS) {
        state.me.since[id][stat] = within(saved[stat], STATS[stat].max);
      }
    }
  }
  const known = (list, options) =>
    Array.isArray(list) ? [...new Set(list)].filter((id) => Object.hasOwn(options, id)) : [];
  state.me.pitches = known(me.pitches, PITCHES);
  state.me.excluded = Array.isArray(me.excluded)
    ? ratingIds.filter((id) => me.excluded.includes(id))
    : [];
  if (Object.hasOwn(PITCHING_ROLES, me.pitching)) state.me.pitching = me.pitching;
  if (Object.hasOwn(POSITIONS, me.position)) state.me.position = me.position;
  return state;
}

export function loadState() {
  try {
    return cleanState(JSON.parse(localStorage.getItem(KEY)));
  } catch {
    // Storage is blocked or the saved data is damaged: start blank.
    return cleanState(null);
  }
}

/** Returns false if the browser refused to save. */
export function saveState(state) {
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}

/** Reads a backup file's text. Throws if it isn't one. */
export function readBackup(text) {
  const raw = JSON.parse(text);
  if (!isObject(raw) || !isObject(raw.me)) throw new Error('Not a planner backup');
  return cleanState(raw);
}
