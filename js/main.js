// Connects the page to the planner: draws it, and handles taps and typing.

import { FIELDING_NORMS, MAX_PITCHES, PITCHES, PITCHING_ROLES, POSITIONS, STATS } from './data.js';
import {
  availableRatings,
  balanceFromStats,
  balanceOf,
  buildPlan,
  chosenPitches,
  fillMissingTotals,
  newSeason,
  isExcluded,
  playerRole,
  ratingsFor,
  seasonForm,
  seasonTotals,
  toNumber,
  trackUpgrade,
  waitingUpgrades,
  withRating,
} from './planner.js';
import { loadState, readBackup, saveState } from './storage.js';

const $ = (id) => document.getElementById(id);
let state = loadState();

// ---------- Helpers ----------

function element(tag, text = '', className = '') {
  const node = document.createElement(tag);
  node.textContent = text;
  if (className) node.className = className;
  return node;
}

const count = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

/** Sets an input without overwriting what is being typed. */
function fill(id, value) {
  const input = $(id);
  if (document.activeElement !== input) input.value = value ?? '';
}

function readNumber(input, { max, whole = false }) {
  if (input.value === '') return null;
  const value = Math.max(0, Math.min(max, Number(input.value)));
  return whole ? Math.round(value) : value;
}

// ---------- Changes ----------

function save() {
  $('status').textContent = saveState(state)
    ? 'Saved'
    : "This browser wouldn't save that change. Private windows often block saving.";
  render();
}

function update(id, entry) {
  state[id] = entry;
  save();
}

function setRating(id, rating) {
  state.me = { ...state.me, since: trackUpgrade(state, id, rating) };
  update(id, withRating(state[id], rating));
}

function setStat(id, value) {
  const since = fillMissingTotals(state.me?.since, id);
  update('me', { ...state.me, since, [id]: value });
}

function togglePitch(id) {
  const chosen = chosenPitches(state);
  setStat('pitches', chosen.includes(id) ? chosen.filter((x) => x !== id) : [...chosen, id]);
}

function setExcluded(id, exclude) {
  const others = (state.me?.excluded ?? []).filter((x) => x !== id);
  setStat('excluded', exclude ? [...others, id] : others);
  // The tapped button is gone now, so move keyboard focus to its opposite.
  $(exclude ? `include-${id}` : `exclude-${id}`)?.focus();
}

function downloadBackup() {
  const file = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
  const link = element('a');
  link.href = URL.createObjectURL(file);
  link.download = 'rtts-player.json';
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}

async function loadBackup(event) {
  const [file] = event.target.files;
  event.target.value = '';
  if (!file) return;
  try {
    state = readBackup(await file.text());
  } catch {
    $('backup-status').textContent = "That file isn't a planner backup. Nothing was changed.";
    return;
  }
  save();
  $('backup-status').textContent = 'Backup loaded.';
}

// ---------- Setup ----------

function createRatingRow(id, { name, hint }) {
  const row = element('div', '', 'rating');
  row.innerHTML = `
    <div>
      <b>${name}</b>${hint ? ` (${hint})` : ''} <span id="target-${id}"></span>
      <div class="bar"><i id="now-${id}"></i><u id="gain-${id}"></u></div>
    </div>
    <div class="rating-controls">
      <div class="stepper">
        <button type="button" id="down-${id}" aria-label="Lower ${name}">−</button>
        <input id="rating-${id}" aria-label="${name} rating" type="number" min="0" max="99" inputmode="numeric">
        <button type="button" id="up-${id}" aria-label="Raise ${name}">+</button>
      </div>
      <label class="price">Price
        <input id="price-${id}" type="number" min="0" step="1" inputmode="numeric">
      </label>
      <button type="button" class="leave-out" id="exclude-${id}" aria-label="Leave out ${name}">Leave out</button>
    </div>`;
  return row;
}

let drawnRatings = '';

/** Builds the rating rows, again only when the list changes. */
function setUpRatings(ratings) {
  const ids = Object.keys(ratings).join();
  if (ids === drawnRatings) return;
  drawnRatings = ids;
  $('ratings').replaceChildren();

  let group = '';
  for (const [id, rating] of Object.entries(ratings)) {
    if (rating.group !== group) {
      group = rating.group;
      $('ratings').append(element('h3', group));
    }
    $('ratings').append(createRatingRow(id, rating));

    $(`up-${id}`).addEventListener('click', () => setRating(id, Math.min(99, state[id].v + 1)));
    $(`down-${id}`).addEventListener('click', () => setRating(id, Math.max(0, state[id].v - 1)));
    $(`exclude-${id}`).addEventListener('click', () => setExcluded(id, true));
    $(`rating-${id}`).addEventListener('change', (event) =>
      setRating(id, readNumber(event.target, { max: 99, whole: true })),
    );
    $(`price-${id}`).addEventListener('change', (event) =>
      update(id, { ...state[id], cost: readNumber(event.target, { max: 999, whole: true }) }),
    );
  }
}

function setUpRole() {
  const menus = [
    ['pitching', "I don't pitch", PITCHING_ROLES],
    ['position', 'No other position', POSITIONS],
  ];
  for (const [id, none, choices] of menus) {
    $(id).append(new Option(none, ''));
    for (const [value, { name }] of Object.entries(choices)) $(id).append(new Option(name, value));
    $(id).addEventListener('change', (event) => setStat(id, event.target.value || null));
  }
}

function setUpPitches() {
  for (const [id, { name }] of Object.entries(PITCHES)) {
    const button = element('button', name);
    button.type = 'button';
    button.id = `pitch-${id}`;
    button.addEventListener('click', () => togglePitch(id));
    $('pitches').append(button);
  }
}

function setUpBackups() {
  $('download').addEventListener('click', downloadBackup);
  $('upload').addEventListener('change', loadBackup);
}

function startNewSeason() {
  const ok = window.confirm(
    'Clear your season stats for a new season? Ratings, prices and pitches stay. You may want to download a backup first.',
  );
  if (!ok) return;
  state.me = newSeason(state.me);
  save();
  $('season-status').textContent = 'Stats cleared for the new season.';
}

function setUpStats() {
  $('new-season').addEventListener('click', startNewSeason);
  $('balance-reset').addEventListener('click', () => {
    setStat('bal', null);
    $('bal').focus();
  });
  for (const [id, options] of Object.entries(STATS)) {
    $(id).addEventListener('change', (event) => setStat(id, readNumber(event.target, options)));
  }
}

// ---------- Drawing ----------

function renderStats() {
  for (const [id, { decimals }] of Object.entries(STATS)) {
    const value = toNumber(state.me?.[id]);
    fill(id, value !== null && decimals ? value.toFixed(decimals) : value);
  }
  const balance = balanceOf(state);
  const suggested = balanceFromStats(state.me);
  const chosen = toNumber(state.me?.bal) !== null;
  fill('bal', balance);
  $('balance-label').textContent = `Hitting ${balance}, pitching ${100 - balance}`;
  $('balance-source').textContent =
    !chosen && suggested !== null ? 'Worked out from how much you hit and pitch.' : '';
  $('balance-reset').hidden = !chosen || suggested === null;
  $('balance-reset').textContent = `Use my stats (${suggested}/${100 - suggested})`;
}

function renderPitches() {
  const chosen = chosenPitches(state);
  for (const [id, { name }] of Object.entries(PITCHES)) {
    const button = $(`pitch-${id}`);
    const order = chosen.indexOf(id);
    button.textContent = order === -1 ? name : `${order + 1}. ${name}`;
    button.setAttribute('aria-pressed', order !== -1);
    button.disabled = order === -1 && chosen.length >= MAX_PITCHES;
  }
}

/** Shows only the parts of the page that suit the player's role. */
function renderRole() {
  const { uses, twoWay } = playerRole(state);
  $('pitching').value = state.me?.pitching ?? '';
  $('position').value = state.me?.position ?? '';
  $('planner').hidden = !uses.all;
  $('stats').hidden = !uses.all;
  $('batting-stats').hidden = !uses.bat;
  $('pitching-stats').hidden = !uses.pitch;
  $('pitch-section').hidden = !uses.pitch;
  $('starts-stat').hidden = state.me?.pitching !== 'starter';
  $('fielding-stats').hidden = !(uses.bat && uses.glove);
  $('balance-section').hidden = !twoWay;
}

function renderExcluded() {
  const excluded = Object.entries(availableRatings(state)).filter(([id]) => isExcluded(state, id));
  $('excluded-section').hidden = !excluded.length;
  $('excluded').replaceChildren(
    ...excluded.map(([id, { name }]) => {
      const button = element('button', `Add back ${name}`);
      button.type = 'button';
      button.id = `include-${id}`;
      button.addEventListener('click', () => setExcluded(id, false));
      return button;
    }),
  );
}

function renderRatings(plan, ratings) {
  for (const id of Object.keys(ratings)) {
    const rating = toNumber(state[id]?.v);
    const price = toNumber(state[id]?.cost);
    const step = plan.find((x) => x.id === id);

    fill(`rating-${id}`, rating);
    fill(`price-${id}`, price);
    $(`now-${id}`).style.width = `${rating ?? 0}%`;
    $(`gain-${id}`).style.width = `${step ? step.to - rating : 0}%`;
    $(`up-${id}`).disabled = rating === null || rating >= 99;
    $(`down-${id}`).disabled = !rating;

    let note = '';
    if (step) note = `to ${step.to}`;
    else if (rating === null) note = 'add rating';
    else if (price === null) note = 'add price';
    $(`target-${id}`).textContent = note;
  }
}

function renderNext(plan, ratings) {
  const items = plan.slice(0, 3).map(({ id, from, to }, index) => {
    const item = element('li');
    item.append(element('b', index + 1), `${ratings[id].name}, ${from} to ${to}`);
    return item;
  });
  if (!items.length) {
    const { uses } = playerRole(state);
    const prompt = uses.all ? 'Add a rating and price below to start.' : 'Choose what you play to start.';
    items.push(element('li', prompt));
  }
  $('next').replaceChildren(...items);

  for (let base = 0; base < 3; base += 1) {
    $(`base-${base + 1}`).textContent = plan[base] ? ratings[plan[base].id].short : '';
  }
}

function renderPlan(plan, ratings) {
  const items = plan.map(({ id, from, to, cost, guessed }) => {
    const tokens = guessed
      ? `About ${count(cost, 'token')}, later price guessed`
      : count(cost, 'token');

    const item = element('li');
    item.append(
      element('b', ratings[id].name),
      element('strong', `${from} → ${to}`),
      element('span', tokens),
    );
    return item;
  });
  $('plan').replaceChildren(...items);

  const missing = Object.entries(ratings)
    .filter(([id, { weight }]) => {
      const entry = state[id];
      return weight >= 0.1 && (toNumber(entry?.v) === null || toNumber(entry?.cost) === null);
    })
    .map(([, { name }]) => name);
  $('plan-summary').textContent = missing.length
    ? `Worth adding a rating and price for: ${missing.join(', ')}.`
    : 'All the ratings that matter most are counted. Finish each step before the next.';
}

/** Says how the stats changed the plan, or nothing if none were entered. */
function renderForm() {
  const { uses } = playerRole(state);
  const form = seasonForm(state.me);
  const notes = [];
  const describe = (name, stat, factor) => {
    if (toNumber(state.me?.[stat]) === null) return;
    const percent = Math.round((factor - 1) * 100);
    if (percent > 0) notes.push(`${name} counts ${percent}% more`);
    else if (percent < 0) notes.push(`${name} counts ${-percent}% less`);
    else notes.push(`${name} is unchanged`);
  };
  if (uses.bat) describe('hitting', 'ops', form.hitting);
  if (uses.pitch) describe('pitching', 'era', form.pitching);
  $('form').hidden = !notes.length;
  $('form').textContent = `From your stats: ${notes.join(', ')}.`;
}

/** Names upgrades that need more games before the stats can show a change. */
function renderWaiting(ratings) {
  const waiting = waitingUpgrades(state).map(
    ({ id, left, unit }) => `${ratings[id].name} (${count(left, `more ${unit}`)})`,
  );
  $('waiting').hidden = !waiting.length;
  $('waiting').textContent = `Waiting to see if it worked: ${waiting.join(', ')}. Keep your stats up to date.`;
}

function renderTotals() {
  const { rates, needsInnings, needsAtBats, needsFielding } = seasonTotals(state.me);
  const { uses } = playerRole(state);
  const notes = [];
  if (uses.pitch && rates.bb !== undefined) notes.push(`${rates.bb.toFixed(1)} walks per 9`);
  if (uses.pitch && rates.hit !== undefined) notes.push(`${rates.hit.toFixed(1)} hits per 9`);
  if (uses.pitch && rates.pitcherK !== undefined) {
    notes.push(`${rates.pitcherK.toFixed(1)} strikeouts per 9`);
  }
  if (uses.pitch && rates.perStart !== undefined) {
    notes.push(`${rates.perStart.toFixed(1)} innings per start`);
  }
  if (uses.bat && rates.k !== undefined) notes.push(`${Math.round(rates.k * 100)}% strikeouts`);
  if (uses.bat && rates.onContact !== undefined) {
    notes.push(`${rates.onContact.toFixed(3).replace(/^0/, '')} average when you don't strike out`);
  }
  const norms = FIELDING_NORMS[state.me?.position];
  if (rates.range !== undefined) {
    notes.push(`range factor ${rates.range.toFixed(2)} (about ${norms.range} is typical)`);
  }
  if (rates.fielding !== undefined) {
    const shown = (x) => x.toFixed(3).replace(/^0/, '');
    notes.push(`fielding ${shown(rates.fielding)} (about ${shown(norms.fielding)} is typical)`);
  }
  if (needsFielding) notes.push('fielding counts from 150 innings in the field');
  if (uses.pitch && needsInnings) notes.push('pitching totals count from 10 innings');
  if (uses.bat && needsAtBats) notes.push('strikeouts count from 30 at-bats');

  const text = notes.join(', ');
  $('rates').textContent = text && `${text[0].toUpperCase()}${text.slice(1)}.`;
}

function render() {
  const ratings = ratingsFor(state);
  const plan = buildPlan(state);
  setUpRatings(ratings);
  renderStats();
  renderPitches();
  renderRole();
  renderExcluded();
  renderRatings(plan, ratings);
  renderNext(plan, ratings);
  renderPlan(plan, ratings);
  renderForm();
  renderWaiting(ratings);
  renderTotals();
}

setUpRole();
setUpPitches();
setUpBackups();
setUpStats();
render();

// Keep the optional stats folded away until someone has used them.
$('stats').open = Object.keys(STATS).some((id) => id !== 'bal' && toNumber(state.me?.[id]) !== null);
