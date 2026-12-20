import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  balanceOf,
  buildPlan,
  nextStop,
  ratingsFor,
  stepStart,
  fillMissingTotals,
  newSeason,
  seasonTotals,
  toInnings,
  trackUpgrade,
  waitingUpgrades,
  withRating,
} from '../js/planner.js';
import { cleanState, readBackup } from '../js/storage.js';

const TWO_WAY = { pitching: 'starter', position: '2b' };

const SAMPLE = {
  ctl: { v: 50, cost: 5 },
  h9: { v: 50, cost: 5 },
  cr: { v: 50, cost: 5 },
  pr: { v: 50, cost: 5 },
  sta: { v: 50, cost: 5 },
};

const position = (plan, id) => {
  const index = plan.findIndex((step) => step.id === id);
  return index === -1 ? Infinity : index;
};

test('stops at 5s and just before a price rise', () => {
  assert.equal(nextStop(40), 45);
  assert.equal(nextStop(45), 49);
  assert.equal(nextStop(49), 55);
  assert.equal(nextStop(65), 69);
});

test('crossing a price band clears the price and stepping back restores it', () => {
  const raised = withRating({ v: 58, cost: 4 }, 59);
  assert.equal(raised.cost, null);
  assert.equal(withRating(raised, 58).cost, 4);
});

test('reads baseball innings', () => {
  assert.equal(toInnings(null), 0);
  assert.ok(Math.abs(toInnings(72.2) - (72 + 2 / 3)) < 1e-9);
});

test('ignores pitching totals from under 10 innings', () => {
  assert.equal(seasonTotals({ ip: 5, bba: 9 }).rates.bb, undefined);
});

test('lots of walks move control up', () => {
  const me = { ...TWO_WAY, ip: 20, bal: 50 };
  const few = buildPlan({ ...SAMPLE, me: { ...me, bba: 1 } });
  const many = buildPlan({ ...SAMPLE, me: { ...me, bba: 20 } });
  assert.ok(position(many, 'ctl') < position(few, 'ctl'));
});

test('leaves out ratings with no price', () => {
  const plan = buildPlan({ cr: { v: 65, cost: null }, me: TWO_WAY });
  assert.deepEqual(plan, []);
});

test('a hitter never gets pitching upgrades, and a pitcher never gets hitting', () => {
  const hitter = buildPlan({ ...SAMPLE, me: { position: '2b' } }).map((step) => step.id);
  const pitcher = buildPlan({ ...SAMPLE, me: { pitching: 'starter' } }).map((step) => step.id);
  assert.ok(hitter.length && hitter.every((id) => ['cr', 'pr'].includes(id)));
  assert.ok(pitcher.length && pitcher.every((id) => ['ctl', 'h9', 'sta'].includes(id)));
});

test('adds ratings for chosen pitches, weighted by order', () => {
  const ratings = ratingsFor({ me: { pitching: 'starter', pitches: ['slider', 'curveball'] } });
  assert.ok(ratings['slider-break'].weight > ratings['curveball-break'].weight);
  assert.ok(ratings['slider-velocity'].weight > 0);
  assert.ok(ratings['slider-velocity'].weight < ratings['slider-break'].weight);
  assert.equal(ratings['sinker-break'], undefined);
});

test('works with nothing entered', () => {
  assert.deepEqual(buildPlan(cleanState(null)), []);
});

test('cleans bad backups', () => {
  assert.throws(() => readBackup('[]'));
  const state = readBackup('{"cr":{"v":500,"cost":"x"},"junk":1,"me":{"pitches":["nope","slider"]}}');
  assert.deepEqual(state.cr, { v: 99, cost: null });
  assert.equal(state.junk, undefined);
  assert.deepEqual(state.me, { pitches: ['slider'], excluded: [] });
});

test('any rating can be left out', () => {
  const ratings = ratingsFor({ me: { ...TWO_WAY, excluded: ['bnt', 'hr9'] } });
  assert.equal(ratings.bnt, undefined);
  assert.equal(ratings.hr9, undefined);
  assert.ok(ratings.drg);
  assert.ok(ratingsFor({ me: TWO_WAY }).bnt);
});

test('shows only the ratings a position has', () => {
  const has = (me, id) => ratingsFor({ me })[id] !== undefined;
  const pitcher = { pitching: 'starter', pitches: ['slider'] };
  const catcher = { position: 'c', pitches: ['slider'] };
  for (const id of ['cr', 'pr', 'bnt', 'spd', 'dis', 'blk']) assert.ok(!has(pitcher, id), id);
  for (const id of ['h9', 'ctl', 'fld', 'dur', 'slider-break']) assert.ok(has(pitcher, id), id);
  for (const id of ['blk', 'pop', 'cr', 'spd', 'fld']) assert.ok(has(catcher, id), id);
  for (const id of ['h9', 'ctl', 'sta', 'slider-break']) assert.ok(!has(catcher, id), id);
  assert.ok(!has({ position: 'dh' }, 'fld'));
  assert.ok(!has({ position: '2b' }, 'blk'));
  assert.deepEqual(ratingsFor({ me: {} }), {});
});

test('low average with few strikeouts moves power up', () => {
  const me = { position: '2b', ab: 100, so: 15 };
  const caught = seasonTotals({ ...me, avg: 0.2 }).boosts.pr;
  const falling = seasonTotals({ ...me, avg: 0.32 }).boosts.pr;
  assert.ok(caught > 1 && falling < 1);
});

test('backups keep known roles and exclusions only', () => {
  const { me } = readBackup('{"me":{"excluded":["cr","nope"],"pitching":"starter","position":"xx"}}');
  assert.deepEqual(me.excluded, ['cr']);
  assert.equal(me.pitching, 'starter');
  assert.equal(me.position, undefined);
});

test('a catcher has blocking and pop time instead of reaction', () => {
  const catcher = ratingsFor({ me: { position: 'c' } });
  assert.ok(catcher.blk && catcher.pop && !catcher.rea);
  assert.ok(ratingsFor({ me: { position: 'cf' } }).rea);
});

test('the same ratings give a different plan at each position', () => {
  const field = Object.fromEntries(
    ['fld', 'rea', 'arm', 'acc', 'spd', 'blk', 'pop'].map((id) => [id, { v: 50, cost: 3 }]),
  );
  const order = (position) => buildPlan({ ...field, me: { position } }).map((step) => step.id);
  assert.equal(order('cf')[0], 'spd');
  assert.ok(order('rf').indexOf('arm') < order('rf').indexOf('spd'));
  assert.ok(order('c').slice(0, 3).includes('blk'));
  assert.notDeepEqual(order('cf'), order('1b'));
});

test('short starts, errors and a low average with RISP raise the matching ratings', () => {
  const me = { ...TWO_WAY, ip: 40, gs: 10, risp: 0.15, fin: 300, po: 50, ast: 60, err: 8 };
  const { boosts } = seasonTotals(me);
  for (const id of ['sta', 'fld', 'rea', 'acc', 'spd', 'clt']) assert.ok(boosts[id] > 1, id);
  assert.equal(seasonTotals({ ...me, pitching: 'reliever' }).boosts.sta, undefined);
  assert.deepEqual(seasonTotals(TWO_WAY).boosts, {});
});

test('velocity counts for more on a slower pitch when it is the primary', () => {
  const velocity = (pitches) =>
    ratingsFor({ me: { pitching: 'starter', pitches } })['slider-velocity'].weight;
  assert.ok(velocity(['slider', 'fourseam']) > 2 * velocity(['fourseam', 'slider']));
});

test('balance comes from the slider, then stats, then 60/40', () => {
  const stats = { ...TWO_WAY, ab: 350, ip: 70, ha: 60, bba: 10 };
  assert.equal(balanceOf({ me: TWO_WAY }), 60);
  assert.equal(balanceOf({ me: stats }), 55);
  assert.equal(balanceOf({ me: { ...stats, bal: 75 } }), 75);
  assert.equal(balanceOf({ me: { ...stats, ab: 10 } }), 60);
  assert.equal(balanceOf({ me: { ...stats, ab: 400, ip: 20, ha: 15 } }), 80);
});

test('a low ERA does not hide short starts', () => {
  const ratings = { sta: { v: 50, cost: 4 }, ctl: { v: 50, cost: 7 } };
  const me = { pitching: 'starter', era: 1.7, ip: 72.2 };
  const first = (gs) => buildPlan({ ...ratings, me: { ...me, gs } })[0].id;
  assert.equal(first(17), 'sta');
  assert.equal(first(11), 'ctl');
});

/** Buys points the way the page does. */
const upgrade = (state, id, rating) => ({
  ...state,
  [id]: withRating(state[id], rating),
  me: { ...state.me, since: trackUpgrade(state, id, rating) },
});

const TIRED = {
  sta: { v: 50, cost: 4 },
  ctl: { v: 50, cost: 4 },
  me: { pitching: 'starter', ip: 72.2, gs: 17 },
};
const staminaShare = (state) => {
  // Ranks stamina by the highest price at which it still beats control.
  let price = 1;
  while (price < 60 && buildPlan({ ...state, sta: { ...state.sta, cost: price } })[0].id === 'sta') price += 1;
  return price;
};

test('a push fades once points are bought, and names what it waits for', () => {
  const bought = upgrade(TIRED, 'sta', 55);
  const untracked = { ...bought, me: TIRED.me };
  assert.ok(staminaShare(bought) <= staminaShare(untracked));
  assert.deepEqual(waitingUpgrades(TIRED), []);
  assert.deepEqual(waitingUpgrades(bought), [{ id: 'sta', left: 5, unit: 'start' }]);
  // Buying one at a time is the same as all at once.
  let steps = TIRED;
  for (let v = 51; v <= 55; v += 1) steps = upgrade(steps, 'sta', v);
  assert.deepEqual(steps.me.since, bought.me.since);
});

test('after enough games, only the new ones count', () => {
  const bought = upgrade(TIRED, 'sta', 55);
  const later = (ip) => ({ ...bought, me: { ...bought.me, ip, gs: 22 } });
  const fixed = later(105.2); // 33 innings in 5 starts
  const still = later(92.2); // 20 innings in 5 starts
  assert.deepEqual(waitingUpgrades(still), []);
  const untracked = { ...fixed, me: { ...fixed.me, since: {} } };
  assert.ok(staminaShare(still) >= staminaShare(fixed));
  assert.ok(staminaShare(fixed) <= staminaShare(untracked));
});

test('a new season counts every game as new', () => {
  const bought = upgrade(TIRED, 'sta', 55);
  const next = { ...bought, me: { ...bought.me, ip: 12, gs: 2 } };
  assert.equal(waitingUpgrades({ ...next, me: { ...next.me, ip: 24, gs: 5 } }).length, 0);
  assert.ok(buildPlan(next).length);
});

test('undoing an upgrade forgets it, and late totals are filled in', () => {
  const bought = upgrade(TIRED, 'sta', 51);
  assert.equal(upgrade(bought, 'sta', 50).me.since.sta, undefined);
  assert.equal(fillMissingTotals({ ctl: { v: 50, bba: null } }, 'bba').ctl.bba, 0);
  assert.equal(fillMissingTotals({ ctl: { v: 50, bba: 3 } }, 'bba').ctl.bba, 3);
});

test('backups keep tracked upgrades', () => {
  const bought = upgrade(TIRED, 'sta', 55);
  assert.deepEqual(readBackup(JSON.stringify(bought)).me.since, bought.me.since);
  assert.deepEqual(readBackup('{"me":{"since":{"sta":{"v":"x"},"junk":{"v":1}}}}').me.since, {});
});

test('a step keeps its place until it is finished', () => {
  assert.deepEqual([49, 50, 54, 55, 58, 59].map(stepStart), [49, 49, 49, 55, 55, 59]);
  const start = upgrade({ ...TIRED, ctl: { v: 50, cost: 5 } }, 'sta', 55);
  const place = (state) => buildPlan(state).findIndex((step) => step.id === 'sta');
  let state = start;
  for (let v = 56; v <= 58; v += 1) {
    state = upgrade(state, 'sta', v);
    assert.equal(place(state), place(start), `at ${v}`);
  }
});

test('fielding is judged against the position, from 150 innings', () => {
  const me = { fin: 300, po: 50, ast: 93, err: 3 }; // 4.3 plays a game, .979
  const at = (position, extra = {}) => seasonTotals({ ...me, ...extra, position });
  assert.ok(Math.abs(at('2b').boosts.rea - 1) < 0.05);
  assert.ok(at('3b').boosts.rea < 1); // the same plays are a lot at third
  assert.ok(at('2b', { ast: 40 }).boosts.rea > 1.3);
  assert.equal(at('c').boosts.rea, undefined);
  assert.equal(at('2b', { fin: 100 }).needsFielding, true);
  assert.deepEqual(at('2b', { fin: 100 }).boosts, {});
});

test('fielding upgrades wait for innings in the field', () => {
  const state = { fld: { v: 50, cost: 4 }, me: { position: '2b', fin: 200, po: 40, ast: 60, err: 9 } };
  const bought = upgrade(state, 'fld', 52);
  assert.deepEqual(waitingUpgrades(bought), [{ id: 'fld', left: 150, unit: 'inning in the field' }]);
  assert.deepEqual(waitingUpgrades({ ...bought, me: { ...bought.me, fin: 350.1 } }), []);
});

test('a new season clears stats but keeps choices, and waits from zero', () => {
  const bought = upgrade(TIRED, 'sta', 55);
  const me = newSeason({ ...bought.me, bal: 70, avg: 0.25, fin: 300 });
  assert.equal(me.ip, undefined);
  assert.equal(me.avg, undefined);
  assert.equal(me.bal, 70);
  assert.equal(me.pitching, 'starter');
  assert.equal(me.since.sta.v, 50);
  assert.equal(me.since.sta.gs, 0);
  const next = { ...bought, me: { ...me, ip: 12, gs: 3 } };
  assert.deepEqual(waitingUpgrades(next), [{ id: 'sta', left: 2, unit: 'start' }]);
});

test('strikeouts as a pitcher move K/9, and R and L are split about evenly', () => {
  const k9 = (pso) => seasonTotals({ ip: 90, pso }).boosts.k9;
  assert.ok(k9(50) > 1.2); // 5 per 9
  assert.ok(k9(110) < 0.9); // 11 per 9
  assert.equal(seasonTotals({ ip: 90 }).boosts.k9, undefined);
  assert.equal(seasonTotals({ ip: 90, pso: 50 }).boosts.k9l, k9(50));
});
