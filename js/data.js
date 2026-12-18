// Everything you are likely to tune lives in this file.

/** Pitching jobs. `boosts` multiply rating weights. */
export const PITCHING_ROLES = {
  starter: { name: 'Starting pitcher', boosts: {} },
  reliever: { name: 'Relief pitcher', boosts: { sta: 0.3 } },
};

/** Positions. `boosts` show how much more or less each rating matters there. */
export const POSITIONS = {
  c: { name: 'Catcher', boosts: { fld: 1.2, arm: 1.5, acc: 2, spd: 0.5, stl: 0.5 } },
  '1b': { name: 'First base', boosts: { fld: 0.8, rea: 0.8, arm: 0.3, acc: 0.5, spd: 0.5 } },
  '2b': { name: 'Second base', boosts: {} },
  '3b': { name: 'Third base', boosts: { rea: 1.5, arm: 3.6, acc: 2, spd: 0.8 } },
  ss: { name: 'Shortstop', boosts: { fld: 1.5, rea: 1.5, arm: 3.3, acc: 2, spd: 1.2 } },
  lf: { name: 'Left field', boosts: { fld: 0.9, spd: 1.2 } },
  cf: { name: 'Center field', boosts: { fld: 1.3, rea: 1.5, arm: 2.5, acc: 1.5, spd: 2 } },
  rf: { name: 'Right field', boosts: { fld: 1.2, rea: 1.2, arm: 3.5, acc: 1.5, spd: 1.2 } },
  dh: { name: 'Designated hitter', boosts: {} },
};

/** Used when someone pitches and doesn't play another position. */
export const PITCHER_ONLY_BOOSTS = { fld: 0.3, rea: 0.3, arm: 0.3, acc: 0.3 };

/**
 * Every rating except pitches, in the order the game lists them.
 *
 * weight: how often a point in this rating matters
 * side:   'hitting', 'pitching' or 'other'
 * use:    who has it: 'pitch' (pitchers), 'bat' (anyone with a position),
 *         'glove' (everyone but a DH who doesn't pitch), 'catch', 'all', or
 *         'react' (like 'glove', but Blocking and Pop time replace it for a
 *         catcher who doesn't pitch)
 */
export const RATINGS = {
  h9: { name: 'H/9 R', short: 'H/9 R', group: 'Stuff', weight: 0.3, side: 'pitching', use: 'pitch' },
  h9l: { name: 'H/9 L', short: 'H/9 L', group: 'Stuff', weight: 0.15, side: 'pitching', use: 'pitch' },
  k9: { name: 'K/9 R', short: 'K/9 R', group: 'Stuff', weight: 0.23, side: 'pitching', use: 'pitch' },
  k9l: { name: 'K/9 L', short: 'K/9 L', group: 'Stuff', weight: 0.12, side: 'pitching', use: 'pitch' },
  hr9: { name: 'HR/9', short: 'HR/9', group: 'Stuff', weight: 0.05, side: 'pitching', use: 'pitch', hint: 'simulated games only' },
  pcl: { name: 'Pitching clutch', short: 'P clutch', group: 'Stuff', weight: 0.15, side: 'pitching', use: 'pitch' },

  cl: { name: 'Contact L', short: 'Contact L', group: 'Contact', weight: 0.22, side: 'hitting', use: 'bat' },
  cr: { name: 'Contact R', short: 'Contact R', group: 'Contact', weight: 0.53, side: 'hitting', use: 'bat' },
  vis: { name: 'Plate vision', short: 'Vision', group: 'Contact', weight: 0.18, side: 'hitting', use: 'bat' },
  clt: { name: 'Clutch', short: 'Clutch', group: 'Contact', weight: 0.25, side: 'hitting', use: 'bat' },

  pl: { name: 'Power L', short: 'Power L', group: 'Power', weight: 0.24, side: 'hitting', use: 'bat' },
  pr: { name: 'Power R', short: 'Power R', group: 'Power', weight: 0.56, side: 'hitting', use: 'bat' },

  fld: { name: 'Fielding', short: 'Fielding', group: 'Fielding', weight: 0.12, side: 'other', use: 'glove' },
  rea: { name: 'Reaction', short: 'Reaction', group: 'Fielding', weight: 0.1, side: 'other', use: 'react' },
  blk: { name: 'Blocking', short: 'Blocking', group: 'Fielding', weight: 0.12, side: 'other', use: 'catch' },
  pop: { name: 'Pop time', short: 'Pop time', group: 'Fielding', weight: 0.1, side: 'other', use: 'catch' },

  arm: { name: 'Arm strength', short: 'Arm', group: 'Throwing', weight: 0.04, side: 'other', use: 'glove' },
  acc: { name: 'Arm accuracy', short: 'Accuracy', group: 'Throwing', weight: 0.05, side: 'other', use: 'glove' },

  spd: { name: 'Speed', short: 'Speed', group: 'Speed', weight: 0.1, side: 'other', use: 'bat' },
  stl: { name: 'Stealing', short: 'Stealing', group: 'Speed', weight: 0.05, side: 'other', use: 'bat' },
  agg: { name: 'BR aggressiveness', short: 'BR aggr.', group: 'Speed', weight: 0.02, side: 'other', use: 'bat' },

  ctl: { name: 'Control', short: 'Control', group: 'Other', weight: 0.5, side: 'pitching', use: 'pitch' },
  sta: { name: 'Stamina', short: 'Stamina', group: 'Other', weight: 0.25, side: 'pitching', use: 'pitch' },
  dur: { name: 'Durability', short: 'Durability', group: 'Other', weight: 0.03, side: 'other', use: 'all' },
  bnt: { name: 'Bunting', short: 'Bunting', group: 'Other', weight: 0.03, side: 'hitting', use: 'bat' },
  drg: { name: 'Drag bunting', short: 'Drag bunt', group: 'Other', weight: 0.03, side: 'hitting', use: 'bat' },
  dis: { name: 'Plate discipline', short: 'Discipline', group: 'Other', weight: 0.02, side: 'hitting', use: 'bat' },
};

/**
 * Pitches to choose from. Faster pitches gain most from velocity. For the
 * rest only break counts, because the speed gap from the fastball helps.
 */
export const PITCHES = {
  fourseam: { name: '4-seam', fast: true },
  twoseam: { name: '2-seam', fast: true },
  sinker: { name: 'Sinker', fast: true },
  cutter: { name: 'Cutter', fast: true },
  slider: { name: 'Slider' },
  sweeper: { name: 'Sweeper' },
  slurve: { name: 'Slurve' },
  curveball: { name: 'Curveball' },
  knucklecurve: { name: 'Knuckle curve' },
  sweepingcurve: { name: 'Sweeping curve' },
  twelvesixcurve: { name: '12-6 curve' },
  changeup: { name: 'Changeup' },
  circlechange: { name: 'Circle change' },
  vulcanchange: { name: 'Vulcan change' },
  palmball: { name: 'Palmball' },
  splitter: { name: 'Splitter' },
  forkball: { name: 'Forkball' },
  screwball: { name: 'Screwball' },
  knuckleball: { name: 'Knuckleball' },
};

export const MAX_PITCHES = 5;
export const PITCH_WEIGHTS = {
  fast: { velocity: 0.25, break: 0.08 },
  other: { velocity: 0, break: 0.25 },
};
/** Pitches thrown most matter most: first pick, second pick and so on. */
export const PITCH_ORDER_FACTORS = [1, 0.8, 0.5, 0.25, 0.2];

/**
 * The "What's going wrong?" buttons. Each boosts the ratings that fix it.
 * A button is hidden once season stats answer the same question.
 */
export const PROBLEMS = {
  k: { label: 'I strike out a lot', use: 'bat', boosts: { vis: 2, cr: 1.2, cl: 1.2 } },
  fly: { label: 'Good swings get caught', use: 'bat', boosts: { pr: 1.5, pl: 1.5 } },
  risp: { label: 'I fail with runners on', use: 'bat', boosts: { clt: 2 } },
  bb: { label: 'I walk batters', use: 'pitch', boosts: { ctl: 1.7 } },
  hit: { label: 'I give up hits', use: 'pitch', boosts: { h9: 1.7, h9l: 1.7, pcl: 1.2 } },
  tire: { label: 'I tire early', use: 'pitch', boosts: { sta: 2.5 } },
  err: { label: 'I make errors', use: 'glove', boosts: { fld: 3, rea: 3, acc: 3 } },
};

/** Number boxes for season stats, plus the hitting/pitching slider. Keys match the input ids. */
export const STATS = {
  avg: { max: 1, decimals: 3 },
  ops: { max: 5, decimals: 3 },
  al: { max: 1, decimals: 3 },
  ar: { max: 1, decimals: 3 },
  ab: { max: 999, whole: true },
  so: { max: 999, whole: true },
  era: { max: 99, decimals: 2 },
  ip: { max: 999 },
  bba: { max: 999, whole: true },
  ha: { max: 999, whole: true },
  bal: { max: 80, whole: true, fallback: 60 },
};
