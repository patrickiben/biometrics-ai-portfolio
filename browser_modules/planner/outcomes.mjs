// Descriptive summaries of two disjoint groups. All study inputs come from the caller.

const both = (...items) => ['A', 'B'].flatMap(arm =>
  items.map(([key, title, options]) => ({id: key + arm, label: arm + ' · ' + title, ...options})));
const methods = {
  binary: {
    label: 'Binary outcome',
    help: 'Count each participant once at the same visit. Include missing outcomes in the total. Enter 0 for none.',
    fields: both(['n', 'Total participants'], ['events', 'Participants with an event'], ['missing', 'Missing outcomes'])
  },
  continuous: {
    label: 'Continuous outcome',
    help: 'Use independent groups, one measure per participant and the same units and visit. Enter sample SD, not standard error.',
    fields: both(['n', 'Observed participants'], ['mean', 'Mean'], ['sd', 'Sample SD'])
  },
  rate: {
    label: 'Incidence rate',
    help: 'Use consistent event definitions and sum time at risk in person-years. For first events, stop counting exposure at the event.',
    fields: both(['events', 'Event count'], ['time', 'Person-years at risk'])
  },
  survival: {
    label: 'Time to event',
    help: 'Use one time origin and unit, with everyone at risk from time zero. Include all exits through the data cut, including administrative censoring.',
    fields: [
      ...both(['n', 'Starting participants'], ['table', 'Exit counts', {
        multiline: true,
        hint: 'Paste time,events,censored per line without a header. Combine ties and sort up to 5,000 distinct times in increasing order.'
      }]),
      {id: 'horizon', label: 'Time for comparing survival', hint: 'Within follow-up for both groups.'}
    ]
  }
};

function count(text, label, minimum = 0) {
  const value = Number(text);
  if (!/^\d+$/.test(text.trim()) || !Number.isSafeInteger(value) || value < minimum) {
    throw Error(label + ' needs a whole number from ' + minimum + ' to ' + Number.MAX_SAFE_INTEGER + '.');
  }
  return value;
}

function decimal(text, label, minimum = -Infinity) {
  const raw = text.trim();
  const value = Number(raw);
  // Bound significant digits so that distinct input times remain ordered in binary64.
  const digits = raw.split(/[eE]/)[0].replace(/[-+.]/g, '').replace(/^0+|0+$/g, '');
  if (!/^[+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?$/.test(raw) ||
      !Number.isFinite(value) || digits.length > 15 || (digits.length && Math.abs(value) < 1e-290)) {
    throw Error(label + ' needs a finite decimal with up to 15 significant digits. Rescale very small values.');
  }
  if (value < minimum) throw Error(label + ' must be at least ' + minimum + '.');
  return value;
}

function row(label, value, unit) {
  if (typeof value === 'number' && !Number.isFinite(value)) {
    throw Error(label + ' exceeds the numerical range. Check the units and inputs.');
  }
  return {label, value, unit: typeof value === 'number' ? unit : ''};
}

// Cochrane Handbook §6.4.1.4. Form the signed numerator before rounding.
function difference(a, n, b, m) {
  if (!n || !m) return 'Unavailable';
  const numerator = BigInt(a) * BigInt(m) - BigInt(b) * BigInt(n);
  return 100 * Number(numerator) / Number(BigInt(n) * BigInt(m));
}

function binary(v) {
  const [a, b] = ['A', 'B'].map(arm => {
    const total = count(v['n' + arm], arm + ' total', 1);
    const events = count(v['events' + arm], arm + ' events');
    const missing = count(v['missing' + arm], arm + ' missing');
    const observed = total - missing;
    if (events > observed) throw Error(arm + ' events plus missing outcomes exceed the total.');
    return {total, events, missing, observed, risk: observed ? 100 * events / observed : 'Unavailable'};
  });
  return {
    rows: [
      row('Observed risk A', a.risk, '%'),
      row('Observed risk B', b.risk, '%'),
      row('Observed risk difference A − B', difference(a.events, a.observed, b.events, b.observed), 'percentage points'),
      row('Full-group lower bound A − B', difference(a.events, a.total, b.events + b.missing, b.total), 'percentage points'),
      row('Full-group upper bound A − B', difference(a.events + a.missing, a.total, b.events, b.total), 'percentage points')
    ],
    notes: [
      'Observed risks use known outcomes only. A group with no observations has no observed risk or observed contrast.',
      'Bounds use both group totals. The lower bound assigns all missing A outcomes to no event and all missing B outcomes to event. The upper bound reverses those assignments. These bounds describe missingness only and exclude sampling uncertainty.'
    ]
  };
}

// NIST/SEMATECH e-Handbook §1.3.5.3, independent samples with unequal variances.
function continuous(v) {
  const [a, b] = ['A', 'B'].map(arm => ({
    n: count(v['n' + arm], arm + ' observed participants', 2),
    mean: decimal(v['mean' + arm], arm + ' mean'),
    sd: decimal(v['sd' + arm], arm + ' sample SD', 0)
  }));
  const se = Math.hypot(a.sd / Math.sqrt(a.n), b.sd / Math.sqrt(b.n));
  return {
    rows: [
      row('Mean difference A − B', a.mean - b.mean, 'outcome units'),
      row('Standard error of the difference', se, 'outcome units')
    ],
    notes: ['The standard error uses each sample variance divided by its observed count. It assumes independent observations within and between groups. Paired, clustered and repeated observations need a different analysis.']
  };
}

// CDC Principles of Epidemiology, Lesson 3, pp. 3-12 to 3-14.
function rate(v) {
  const [a, b] = ['A', 'B'].map(arm => {
    const events = count(v['events' + arm], arm + ' event count');
    const years = decimal(v['time' + arm], arm + ' person-years', 0);
    if (!years) throw Error(arm + ' person-years must be positive.');
    return 100 * events / years;
  });
  const unit = 'events per 100 person-years';
  return {
    rows: [row('Rate A', a, unit), row('Rate B', b, unit), row('Rate difference A − B', a - b, unit)],
    notes: ['Rates divide events by observed person-time at risk. They can exceed 100 per 100 person-years. They do not estimate individual event probabilities.']
  };
}

// Product limit with right censoring, as in Penn State STAT 509, Lesson 6.
function lifeTable(arm, start, table, horizon) {
  let risk = count(start, arm + ' starting participants', 1);
  if (!table.trim()) throw Error('Enter the exit counts for group ' + arm + '.');
  const lines = table.trim().split(/\r\n?|\n/);
  if (lines.length > 5000) throw Error(arm + ' has more than 5,000 exit times. Use a full survival analysis without trimming the table.');
  let last = -1, atHorizon = risk, survival = 1, median = 'Not reached';
  let numerator = 1n, denominator = 1n;
  for (const [index, line] of lines.entries()) {
    const where = arm + ' row ' + (index + 1);
    const parts = line.split(',');
    if (parts.length !== 3) throw Error(where + ' needs time,events,censored.');
    const time = decimal(parts[0], where + ' time', 0);
    const events = count(parts[1], where + ' events');
    const censored = count(parts[2], where + ' censored');
    if (time <= last) throw Error(where + ' must follow the prior time. Combine ties into one row.');
    if (!events && !censored) throw Error(where + ' needs at least one event or censoring.');
    if (events + censored > risk) throw Error(where + ' exceeds the number at risk (' + risk + ').');
    if (time < horizon) atHorizon -= events + censored;
    if (time <= horizon) survival *= (risk - events) / risk;
    // Compare the exact product with 1/2. Floating-point drift can skip a median plateau.
    if (events && typeof median === 'string') {
      numerator *= BigInt(risk - events);
      denominator *= BigInt(risk);
      if (2n * numerator <= denominator) median = time;
    }
    risk -= events + censored;
    last = time;
  }
  if (risk) throw Error(arm + ' still has ' + risk + ' participants at risk. Include all exits and final censoring.');
  if (horizon > last) throw Error('Comparison time exceeds follow-up in group ' + arm + ' (' + last + ').');
  return {atHorizon, survival, median};
}

function survival(v) {
  const horizon = decimal(v.horizon, 'Comparison time', 0);
  const a = lifeTable('A', v.nA, v.tableA, horizon);
  const b = lifeTable('B', v.nB, v.tableB, horizon);
  return {
    rows: [
      row('Kaplan–Meier survival A at ' + horizon, 100 * a.survival, '%'),
      row('Kaplan–Meier survival B at ' + horizon, 100 * b.survival, '%'),
      row('Survival difference A − B at ' + horizon, 100 * (a.survival - b.survival), 'percentage points'),
      row('At risk A just before ' + horizon, a.atHorizon, 'participants'),
      row('At risk B just before ' + horizon, b.atHorizon, 'participants'),
      row('Median time A', a.median, 'time units'),
      row('Median time B', b.median, 'time units')
    ],
    notes: [
      'Each exact event time uses the group at risk just before that time. Events at the comparison time count, with tied censoring afterward.',
      'Median means the first time survival reaches or falls below 50% over all supplied follow-up. Software using the midpoint of a plateau may differ.',
      'Assumes independent right censoring and no delayed entry. Use exact exit times, not interval totals. Competing risks require a separate analysis for cumulative incidence.'
    ]
  };
}

function compute(key, values) {
  if (typeof key !== 'string' || !Object.hasOwn(methods, key)) throw Error('Choose a listed outcome type.');
  if (!values || typeof values !== 'object' || Array.isArray(values)) throw Error('Enter group summaries.');
  const fields = methods[key].fields;
  for (const {id, label} of fields) {
    if (!Object.hasOwn(values, id) || typeof values[id] !== 'string' || !values[id].trim()) {
      throw Error('Enter a value for ' + label + '.');
    }
  }
  if (Object.keys(values).length !== fields.length) throw Error('Unexpected fields for the chosen outcome type.');
  return {binary, continuous, rate, survival}[key](values);
}

export { methods, compute };
