// The ranking logic. No page code here, so it can be tested on its own.

import {
  FADE_POINTS,
  FIELDING_NORMS,
  INNING_TOTALS,
  MAX_PITCHES,
  PITCH_ORDER_FACTORS,
  PITCH_WEIGHTS,
  PITCHER_ONLY_BOOSTS,
  PITCHES,
  PITCHING_ROLES,
  POSITIONS,
  RATINGS,
  RUNNING_TOTALS,
  STATS,
  WAIT_FOR,
} from './data.js';

const MAX_STEPS = 8;
const MAX_ROUNDS = 24;
const HIGHEST_TARGET = 95;
const MIN_INNINGS = 10;
const MIN_AT_BATS = 30;
const MIN_STARTS = 3;
const MIN_FIELD_INNINGS = 150;
const DEFAULT_BALANCE = 60;
const PRICE_RISE_GUESS = 1.4;

/** Returns x if it is a usable number, otherwise null. */
export const toNumber = (x) => (typeof x === 'number' && Number.isFinite(x) ? x : null);

const clamp = (x, min, max) => Math.max(min, Math.min(max, x));

/** Prices change when a rating reaches 49, 59, 69 and so on. */
export const priceBand = (rating) => Math.floor((rating + 1) / 10);

/** The next sensible place to stop: a 5, or a 9 just before the price rises. */
export function nextStop(rating) {
  const digit = rating % 10;
  if (digit === 9) return Math.min(99, rating + 6);
  if (digit < 5) return rating - digit + 5;
  return Math.min(99, rating - digit + 9);
}

/** What the player does, which decides the ratings and stats they have. */
export function playerRole(state) {
  const pitching = PITCHING_ROLES[state.me?.pitching];
  const position = POSITIONS[state.me?.position];
  const pitches = Boolean(pitching);
  const bats = Boolean(position);
  const catches = state.me?.position === 'c';
  const fields = pitches || (bats && state.me.position !== 'dh');
  return {
    pitches,
    bats,
    twoWay: pitches && bats,
    uses: {
      pitch: pitches,
      bat: bats,
      glove: fields,
      react: fields && (pitches || !catches),
      catch: catches,
      all: pitches || bats,
    },
    boosts: { ...pitching?.boosts, ...(bats ? position.boosts : PITCHER_ONLY_BOOSTS) },
  };
}

/** The player's pitches, most used first. */
export const chosenPitches = (state) =>
  Array.isArray(state.me?.pitches)
    ? state.me.pitches.filter((id) => Object.hasOwn(PITCHES, id)).slice(0, MAX_PITCHES)
    : [];

/** Every rating this player has, with weights adjusted for their position. */
export function availableRatings(state) {
  const { uses, boosts, pitches } = playerRole(state);
  const ratings = {};
  for (const [id, rating] of Object.entries(RATINGS)) {
    if (uses[rating.use]) ratings[id] = { ...rating, weight: rating.weight * (boosts[id] ?? 1) };
  }
  if (!pitches) return ratings;

  chosenPitches(state).forEach((pitch, order) => {
    const { name, short = name, fast } = PITCHES[pitch];
    let weights = order === 0 ? PITCH_WEIGHTS.primary : PITCH_WEIGHTS.other;
    if (fast) weights = PITCH_WEIGHTS.fast;
    for (const part of ['velocity', 'break']) {
      ratings[`${pitch}-${part}`] = {
        name: `${name} ${part}`,
        short: `${short} ${part === 'velocity' ? 'velo' : 'brk'}`,
        group: 'Pitches',
        weight: weights[part] * PITCH_ORDER_FACTORS[order],
        side: 'pitching',
        part,
      };
    }
  });
  return ratings;
}

/**
 * Where the current step began. Ratings are scored from here, so a step keeps
 * its place in the plan until it's finished.
 */
export function stepStart(rating) {
  const digit = rating % 10;
  if (digit === 9) return rating;
  return Math.max(0, digit < 5 ? rating - digit - 1 : rating - digit + 5);
}

export const isExcluded = (state, id) =>
  Array.isArray(state.me?.excluded) && state.me.excluded.includes(id);

/** The ratings to plan with: everything available except what's left out. */
export const ratingsFor = (state) =>
  Object.fromEntries(Object.entries(availableRatings(state)).filter(([id]) => !isExcluded(state, id)));

/**
 * Hitting share worked out from at-bats against batters faced, to the nearest
 * 5. Returns null until there are enough of both.
 */
export function balanceFromStats(me = {}) {
  const atBats = toNumber(me.ab);
  const hits = toNumber(me.ha);
  const innings = toInnings(toNumber(me.ip));
  if (atBats < MIN_AT_BATS || innings < MIN_INNINGS || hits === null) return null;

  const battersFaced = innings * 3 + hits + (toNumber(me.bba) ?? 0);
  const share = (100 * atBats) / (atBats + battersFaced);
  return clamp(Math.round(share / 5) * 5, 20, 80);
}

/**
 * Share of a two-way plan for hitting, from 20 to 80. The rest is pitching.
 * The player's own choice wins, then their stats, then the default.
 */
export const balanceOf = (state) =>
  clamp(toNumber(state.me?.bal) ?? balanceFromStats(state.me) ?? DEFAULT_BALANCE, 20, 80);

/** Price of the next point at a given rating, guessing if the band is new. */
function priceAt(entry, rating) {
  const currentBand = priceBand(entry.v);
  const band = priceBand(rating);
  if (band === currentBand) return { cost: entry.cost, guessed: false };

  const remembered = toNumber(entry.p?.[band]);
  if (remembered !== null) return { cost: remembered, guessed: false };

  return {
    cost: Math.ceil(entry.cost * PRICE_RISE_GUESS ** (band - currentBand)),
    guessed: true,
  };
}

/**
 * Returns a rating entry moved to a new value. Crossing a price band stores
 * the old price and restores the new band's price if it was entered before.
 */
export function withRating(entry = {}, rating) {
  const old = toNumber(entry.v);
  if (old === null || rating === null || priceBand(old) === priceBand(rating)) {
    return { ...entry, v: rating };
  }
  const p = { ...entry.p, [priceBand(old)]: toNumber(entry.cost) };
  return { ...entry, v: rating, p, cost: toNumber(p[priceBand(rating)]) };
}

/**
 * How the headline stats shift the plan. 1 means no change.
 * Neutral is .260 AVG, .750 OPS and 4.00 ERA.
 */
export function seasonForm(me = {}) {
  const avg = toNumber(me.avg);
  const ops = toNumber(me.ops);
  const era = toNumber(me.era);
  return {
    hitting: ops === null ? 1 : clamp(1 + (0.75 - ops) * 2, 0.7, 1.6),
    pitching: era === null ? 1 : clamp(1 + (era - 4) * 0.15, 0.7, 1.6),
    contact: avg === null ? 1 : clamp(1 + (0.26 - avg) * 4, 0.8, 1.3),
    // A low OPS for the average means few extra-base hits.
    power: avg === null || ops === null ? 1 : clamp(1 + (2.9 * avg - ops) * 2, 0.85, 1.25),
  };
}

/** Converts baseball innings, where 12.1 means 12 and a third. */
export const toInnings = (ip) =>
  ip === null ? 0 : Math.floor(ip) + Math.round((ip % 1) * 10) / 3;

/**
 * Rates worked out from season totals, and how they shift single ratings.
 * Small samples are ignored.
 */
export function seasonTotals(me = {}) {
  const innings = toInnings(toNumber(me.ip));
  const atBats = toNumber(me.ab);
  const walks = toNumber(me.bba);
  const hits = toNumber(me.ha);
  const pitcherStrikeouts = toNumber(me.pso);
  const strikeouts = toNumber(me.so);
  const avgLeft = toNumber(me.al);
  const avgRight = toNumber(me.ar);
  const avgScoring = toNumber(me.risp);
  const errors = toNumber(me.err);
  const fieldInnings = toInnings(toNumber(me.fin));
  const plays = (toNumber(me.po) ?? 0) + (toNumber(me.ast) ?? 0);
  const norms = FIELDING_NORMS[me.position];
  const starts = toNumber(me.gs);

  const rates = {};
  const boosts = {};
  let breakBoost = 1;
  const boost = (ids, factor) => {
    for (const id of ids) boosts[id] = (boosts[id] ?? 1) * factor;
  };

  if (innings >= MIN_INNINGS && walks !== null) {
    rates.bb = (walks * 9) / innings;
    // Control still helps hit spots, so even no walks keeps some of its weight.
    boost(['ctl'], clamp(1 + (rates.bb - 3.3) * 0.2, 0.4, 1.8));
  }
  if (innings >= MIN_INNINGS && hits !== null) {
    rates.hit = (hits * 9) / innings;
    boost(['h9', 'h9l'], clamp(1 + (rates.hit - 8.5) * 0.1, 0.7, 1.7));
    breakBoost = clamp(1 + (rates.hit - 8.5) * 0.05, 0.85, 1.35);
  }
  if (innings >= MIN_INNINGS && pitcherStrikeouts !== null) {
    rates.pitcherK = (pitcherStrikeouts * 9) / innings;
    boost(['k9', 'k9l'], clamp(1 + (8.5 - rates.pitcherK) * 0.1, 0.7, 1.7));
  }
  if (atBats >= MIN_AT_BATS && strikeouts !== null) {
    rates.k = strikeouts / atBats;
    boost(['cl', 'cr'], clamp(1 + (rates.k - 0.25) * 1.5, 0.8, 1.4));
    boost(['vis'], clamp(1 + (rates.k - 0.25) * 4, 0.7, 2));

    // Few strikeouts but a low average means contact is being caught, which
    // needs power. Neutral is .347: a .260 average with 25% strikeouts.
    const average = toNumber(me.avg);
    if (average !== null && strikeouts < atBats) {
      rates.onContact = average / (1 - rates.k);
      boost(['pl', 'pr'], clamp(1 + (0.347 - rates.onContact) * 3, 0.85, 1.4));
    }
  }
  if (me.pitching === 'starter' && starts >= MIN_STARTS && innings > 0) {
    rates.perStart = innings / starts;
    boost(['sta'], clamp(1 + (5.5 - rates.perStart) * 0.6, 0.7, 2.5));
  }
  // Fielding is judged against what's typical at the player's position.
  const enoughFielding = norms && fieldInnings >= MIN_FIELD_INNINGS;
  if (enoughFielding && norms.range && (me.po != null || me.ast != null)) {
    rates.range = (plays * 9) / fieldInnings;
    const short = 1 - rates.range / norms.range;
    boost(['rea'], clamp(1 + short * 2, 0.8, 1.8));
    boost(['spd'], clamp(1 + short, 0.9, 1.4));
  }
  if (enoughFielding && errors !== null && plays + errors > 0) {
    rates.fielding = plays / (plays + errors);
    const errorRatio = (1 - rates.fielding) / (1 - norms.fielding);
    boost(['fld', 'acc'], clamp(1 + (errorRatio - 1) * 0.4, 0.8, 2));
  }
  if (avgScoring !== null) boost(['clt'], clamp(1 + (0.26 - avgScoring) * 4, 0.7, 1.6));
  if (avgLeft !== null) boost(['cl', 'pl'], clamp(1 + (0.26 - avgLeft) * 4, 0.7, 1.5));
  if (avgRight !== null) boost(['cr', 'pr'], clamp(1 + (0.26 - avgRight) * 4, 0.7, 1.5));

  return {
    rates,
    boosts,
    breakBoost,
    avgLeft,
    avgRight,
    avgScoring,
    needsInnings: innings > 0 && innings < MIN_INNINGS,
    needsAtBats: atBats > 0 && atBats < MIN_AT_BATS,
    needsFielding: Boolean(norms) && fieldInnings > 0 && fieldInnings < MIN_FIELD_INNINGS,
  };
}

// ---------- Results since an upgrade ----------

const toOuts = (ip) => Math.round(toInnings(ip) * 3);
const fromOuts = (outs) => Math.floor(outs / 3) + (outs % 3) / 10;

/** Season totals minus those saved at an upgrade. */
function statsSince(me, saved) {
  // A total lower than before means a new season, so every game is new.
  const newSeason = RUNNING_TOTALS.some(
    (stat) => toNumber(me[stat]) !== null && me[stat] < (toNumber(saved[stat]) ?? 0),
  );
  if (newSeason) return me;

  const recent = { ...me };
  for (const stat of RUNNING_TOTALS) {
    const now = toNumber(me[stat]);
    const before = toNumber(saved[stat]);
    if (now === null || before === null) recent[stat] = null;
    else if (INNING_TOTALS.includes(stat)) recent[stat] = fromOuts(toOuts(now) - toOuts(before));
    else recent[stat] = now - before;
  }
  return recent;
}

/** How far a rating is through its wait after an upgrade, or null if none. */
function upgradeProgress(me, id, { side, group } = {}) {
  const saved = me?.since?.[id];
  if (!saved) return null;
  const { stat, amount, unit } = WAIT_FOR[id] ?? WAIT_FOR[group] ?? WAIT_FOR[side] ?? WAIT_FOR.other;
  const recent = statsSince(me, saved);
  const played = INNING_TOTALS.includes(stat)
    ? toInnings(toNumber(recent[stat]))
    : (toNumber(recent[stat]) ?? 0);
  return { saved, recent, unit, left: Math.max(0, Math.ceil(amount - played)) };
}

/**
 * Returns the saved upgrades after a rating changes. Each one keeps the season
 * totals at the last upgrade, and the rating (v) the current stats reflect.
 */
export function trackUpgrade(state, id, rating) {
  const since = { ...state.me?.since };
  const old = toNumber(state[id]?.v);
  if (old === null || rating === null) {
    delete since[id];
  } else if (rating > old) {
    const progress = upgradeProgress(state.me, id, availableRatings(state)[id]);
    const v = progress && progress.left > 0 ? progress.saved.v : old;
    since[id] = { v };
    for (const stat of RUNNING_TOTALS) since[id][stat] = toNumber(state.me?.[stat]);
  } else if (since[id] && rating <= since[id].v) {
    delete since[id];
  }
  return since;
}

/**
 * Clears the season's stats for a new one. The hitting/pitching balance is a
 * choice, so it stays. Upgrades still waiting count from zero.
 */
export function newSeason(me = {}) {
  const fresh = { ...me };
  for (const stat of Object.keys(STATS)) if (stat !== 'bal') delete fresh[stat];
  if (me.since) {
    fresh.since = Object.fromEntries(
      Object.entries(me.since).map(([id, saved]) => {
        const zeroed = { ...saved };
        for (const stat of RUNNING_TOTALS) zeroed[stat] = 0;
        return [id, zeroed];
      }),
    );
  }
  return fresh;
}

/**
 * Adds a total to upgrades made before it was first entered. Where it stood at
 * the upgrade isn't known, so the whole season counts.
 */
export function fillMissingTotals(since = {}, stat) {
  if (!RUNNING_TOTALS.includes(stat)) return since;
  return Object.fromEntries(
    Object.entries(since).map(([id, saved]) => [id, { ...saved, [stat]: saved[stat] ?? 0 }]),
  );
}

// ---------- Weights ----------

/** How strongly a set of stats points at one rating. 1 means not at all. */
function statBoost(me, id, part) {
  const form = seasonForm(me);
  const totals = seasonTotals(me);
  let boost = totals.boosts[id] ?? 1;
  if (part === 'break') boost *= totals.breakBoost;

  // The more specific averages replace the overall average when entered.
  const usesOverallAverage =
    (id === 'clt' && totals.avgScoring === null) ||
    (id === 'cl' && totals.avgLeft === null) ||
    (id === 'cr' && totals.avgRight === null);
  if (usesOverallAverage) boost *= form.contact;
  if (id === 'pl' || id === 'pr') boost *= form.power;
  return boost;
}

/**
 * Returns a function giving the value of a point in a rating, before price.
 * Stats take time to show an upgrade, so a push fades as points are bought.
 */
function pointValues(state, ratings) {
  const me = state.me ?? {};
  const form = seasonForm(me);
  const { twoWay } = playerRole(state);
  const hittingShare = twoWay ? balanceOf(state) : DEFAULT_BALANCE;
  const pitchingShare = twoWay ? 100 - balanceOf(state) : DEFAULT_BALANCE;

  const details = {};
  for (const [id, rating] of Object.entries(ratings)) {
    const { side, part } = rating;
    const progress = upgradeProgress(me, id, rating);
    const waiting = progress !== null && progress.left > 0;
    // Power is judged on AVG, which can't be split into old and new games.
    const useRecent = progress !== null && !waiting && id !== 'pl' && id !== 'pr';
    details[id] = {
      boost: statBoost(useRecent ? progress.recent : me, id, part),
      reflects: waiting ? progress.saved.v : state[id]?.v,
    };
  }

  return (id, rating) => {
    const { weight, side } = ratings[id];
    const { boost: full, reflects } = details[id];
    const fade = clamp(1 - (rating - reflects) / FADE_POINTS, 0, 1);
    const boost = full > 1 ? 1 + (full - 1) * fade : full;

    // A good OPS or ERA lowers a whole side of the plan, but it shouldn't hide
    // a weakness the stats show directly, such as short starts.
    const evidence = clamp((boost - 1) / 0.25, 0, 1);
    const adjust = (factor) => (factor < 1 ? factor + (1 - factor) * evidence : factor);

    let value = weight * boost;
    if (side === 'hitting') value *= (hittingShare / 50) * adjust(form.hitting);
    if (side === 'pitching') value *= (pitchingShare / 50) * adjust(form.pitching);
    // Low ratings gain more from a point than high ones.
    return value * Math.max(0.15, (85 - rating) / 35);
  };
}

/** Upgrades still waiting for enough games: [{ id, left, unit }]. */
export function waitingUpgrades(state) {
  const waiting = [];
  for (const [id, rating] of Object.entries(ratingsFor(state))) {
    const { side, part } = rating;
    const progress = upgradeProgress(state.me, id, rating);
    if (progress && progress.left > 0 && statBoost(state.me, id, part) > 1.05) {
      waiting.push({ id, left: progress.left, unit: progress.unit });
    }
  }
  return waiting;
}

/**
 * Builds the upgrade order. Each round buys the rating with the best value
 * per token, up to its next stopping point.
 *
 * Returns steps of { id, from, to, cost, guessed }.
 */
export function buildPlan(state) {
  const available = ratingsFor(state);
  const valueOf = pointValues(state, available);
  const steps = [];
  const ratings = {};
  for (const id of Object.keys(available)) {
    const entry = state[id];
    if (toNumber(entry?.v) !== null && toNumber(entry?.cost) > 0) ratings[id] = entry.v;
  }

  for (let round = 0; round < MAX_ROUNDS && steps.length < MAX_STEPS; round += 1) {
    let best = null;
    let bestValue = 0;
    for (const [id, rating] of Object.entries(ratings)) {
      if (rating >= HIGHEST_TARGET) continue;
      const value = valueOf(id, stepStart(rating)) / priceAt(state[id], rating).cost;
      if (value > bestValue) {
        best = id;
        bestValue = value;
      }
    }
    if (!best) break;

    const from = ratings[best];
    const to = nextStop(from);
    let cost = 0;
    let guessed = false;
    for (let rating = from; rating < to; rating += 1) {
      const point = priceAt(state[best], rating);
      cost += point.cost;
      guessed ||= point.guessed;
    }
    ratings[best] = to;

    const last = steps.at(-1);
    if (last?.id === best) {
      last.to = to;
      last.cost += cost;
      last.guessed ||= guessed;
    } else {
      steps.push({ id: best, from, to, cost, guessed });
    }
  }
  return steps;
}
