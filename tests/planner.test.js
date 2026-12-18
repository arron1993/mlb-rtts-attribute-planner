import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  buildPlan,
  nextStop,
  playerRole,
  ratingsFor,
  seasonTotals,
  toInnings,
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
  assert.equal(ratings['slider-velocity'].weight, 0);
  assert.equal(ratings['sinker-break'], undefined);
});

test('works with nothing entered', () => {
  assert.deepEqual(buildPlan(cleanState(null)), []);
});

test('cleans bad backups', () => {
  assert.throws(() => readBackup('[]'));
  const state = readBackup('{"cr":{"v":500,"cost":"x"},"junk":1,"me":{"flags":["nope"],"pitches":["slider"]}}');
  assert.deepEqual(state.cr, { v: 99, cost: null });
  assert.equal(state.junk, undefined);
  assert.deepEqual(state.me, { flags: [], pitches: ['slider'], excluded: [] });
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

test('problem buttons from another role are ignored', () => {
  const plain = buildPlan({ ...SAMPLE, me: { position: '2b' } });
  const tapped = buildPlan({ ...SAMPLE, me: { position: '2b', flags: ['bb', 'tire'] } });
  assert.deepEqual(plain, tapped);
  assert.ok(playerRole({ me: TWO_WAY }).twoWay);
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
