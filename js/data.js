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
  // Arm strength matters at second for turning double plays.
  '2b': { name: 'Second base', boosts: { arm: 2.5 } },
  '3b': { name: 'Third base', boosts: { rea: 1.5, arm: 3.6, acc: 2, spd: 0.8 } },
  ss: { name: 'Shortstop', boosts: { fld: 1.5, rea: 1.5, arm: 3.3, acc: 2, spd: 1.2 } },
  lf: { name: 'Left field', boosts: { fld: 0.9, spd: 1.2 } },
  cf: { name: 'Center field', boosts: { fld: 1.3, rea: 1.5, arm: 2.5, acc: 1.5, spd: 2 } },
  rf: { name: 'Right field', boosts: { fld: 1.2, rea: 1.2, arm: 3.5, acc: 1.5, spd: 1.2 } },
  dh: { name: 'Designated hitter', boosts: {} },
};

/**
 * Typical fielding by position, from recent MLB seasons, checked against the game where possible: plays made per nine
 * innings (range factor) and fielding percentage. Catchers' range factor is
 * mostly strikeouts, so it isn't used for them.
 */
export const FIELDING_NORMS = {
  c: { range: null, fielding: 0.992 },
  '1b': { range: 8.8, fielding: 0.993 },
  '2b': { range: 4.3, fielding: 0.984 }, // matches second basemen in MLB The Show 26
  '3b': { range: 2.6, fielding: 0.96 },
  ss: { range: 4.1, fielding: 0.972 },
  lf: { range: 1.8, fielding: 0.985 },
  cf: { range: 2.5, fielding: 0.99 },
  rf: { range: 1.9, fielding: 0.985 },
};

/** Used when someone pitches and doesn't play another position. */
export const PITCHER_ONLY_BOOSTS = { fld: 0.3, rea: 0.3, arm: 0.3, acc: 0.3 };

// Pitchers face right-handed hitters a little over half the time, so the R
// and L versions of H/9 and K/9 are split about 55/45.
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
  h9: { name: 'H/9 R', short: 'H/9 R', group: 'Stuff', weight: 0.25, side: 'pitching', use: 'pitch' },
  h9l: { name: 'H/9 L', short: 'H/9 L', group: 'Stuff', weight: 0.2, side: 'pitching', use: 'pitch' },
  k9: { name: 'K/9 R', short: 'K/9 R', group: 'Stuff', weight: 0.19, side: 'pitching', use: 'pitch' },
  k9l: { name: 'K/9 L', short: 'K/9 L', group: 'Stuff', weight: 0.16, side: 'pitching', use: 'pitch' },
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
  agg: { name: 'BR aggressiveness', short: 'BR aggr.', group: 'Speed', weight: 0.02, side: 'other', use: 'bat', hint: 'probably simulated games only' },

  ctl: { name: 'Control', short: 'Control', group: 'Other', weight: 0.5, side: 'pitching', use: 'pitch' },
  sta: { name: 'Stamina', short: 'Stamina', group: 'Other', weight: 0.25, side: 'pitching', use: 'pitch' },
  dur: { name: 'Durability', short: 'Durability', group: 'Other', weight: 0.03, side: 'other', use: 'all' },
  bnt: { name: 'Bunting', short: 'Bunting', group: 'Other', weight: 0.03, side: 'hitting', use: 'bat' },
  drg: { name: 'Drag bunting', short: 'Drag bunt', group: 'Other', weight: 0.03, side: 'hitting', use: 'bat' },
  dis: { name: 'Plate discipline', short: 'Discipline', group: 'Other', weight: 0.02, side: 'hitting', use: 'bat' },
};

/**
 * Pitches to choose from, in the game's order. Fast pitches gain most from
 * velocity. The rest gain most from break, and only a little from velocity.
 */
export const PITCHES = {
  fourseam: { name: '4-seam fastball', short: '4-seam', fast: true },
  sinker: { name: 'Sinker', fast: true },
  curveball: { name: 'Curveball' },
  slider: { name: 'Slider' },
  slurve: { name: 'Slurve' },
  splitter: { name: 'Splitter' },
  changeup: { name: 'Changeup' },
  knuckleball: { name: 'Knuckleball' },
  twoseam: { name: '2-seam fastball', short: '2-seam', fast: true },
  cutter: { name: 'Cutter', fast: true },
  circlechange: { name: 'Circle change' },
  palmball: { name: 'Palmball' },
  forkball: { name: 'Forkball' },
  knucklecurve: { name: 'Knuckle-curve' },
  screwball: { name: 'Screwball' },
  twelvesixcurve: { name: '12-6 curve' },
  sweepingcurve: { name: 'Sweeping curve' },
  sweeper: { name: 'Sweeper' },
  vulcanchange: { name: 'Vulcan change' },
};

export const MAX_PITCHES = 5;
export const PITCH_WEIGHTS = {
  fast: { velocity: 0.25, break: 0.08 },
  // A slower pitch thrown most often: speed matters more, as there's less of
  // a fastball to play it off.
  primary: { velocity: 0.12, break: 0.25 },
  other: { velocity: 0.04, break: 0.25 },
};
/** Pitches thrown most matter most: first pick, second pick and so on. */
export const PITCH_ORDER_FACTORS = [1, 0.8, 0.5, 0.25, 0.2];

/** Number boxes for season stats, plus the hitting/pitching slider. Keys match the input ids. */
export const STATS = {
  avg: { max: 1, decimals: 3 },
  ops: { max: 5, decimals: 3 },
  al: { max: 1, decimals: 3 },
  ar: { max: 1, decimals: 3 },
  ab: { max: 999, whole: true },
  so: { max: 999, whole: true },
  risp: { max: 1, decimals: 3 },
  fin: { max: 9999 },
  po: { max: 9999, whole: true },
  ast: { max: 9999, whole: true },
  err: { max: 999, whole: true },
  era: { max: 99, decimals: 2 },
  gs: { max: 99, whole: true },
  ip: { max: 999 },
  bba: { max: 999, whole: true },
  ha: { max: 999, whole: true },
  pso: { max: 999, whole: true },
  bal: { max: 80, whole: true },
};

/** Stats that only go up, so games since an upgrade can be worked out. */
export const RUNNING_TOTALS = ['ab', 'so', 'gs', 'ip', 'bba', 'ha', 'pso', 'fin', 'po', 'ast', 'err'];

/** Totals in baseball innings, where 12.1 means 12 and a third. */
export const INNING_TOTALS = ['ip', 'fin'];

/**
 * How much to play after an upgrade before judging it on new games alone,
 * by rating, then group, then side.
 */
export const WAIT_FOR = {
  sta: { stat: 'gs', amount: 5, unit: 'start' },
  Fielding: { stat: 'fin', amount: 150, unit: 'inning in the field' },
  Throwing: { stat: 'fin', amount: 150, unit: 'inning in the field' },
  pitching: { stat: 'ip', amount: 20, unit: 'inning' },
  other: { stat: 'ab', amount: 100, unit: 'at-bat' },
};

/** Points bought before a weakness stops pushing a rating up the plan. */
export const FADE_POINTS = 10;
