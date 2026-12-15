import {test} from 'node:test';
import assert from 'node:assert/strict';
import {methods,compute} from '../outcomes.mjs';

const binary = {nA:'100', eventsA:'36', missingA:'10', nB:'100', eventsB:'27', missingB:'10'};
const continuous = {nA:'25', meanA:'12', sdA:'3', nB:'16', meanB:'10', sdB:'3.2'};
const rate = {eventsA:'3', timeA:'150', eventsB:'10', timeB:'250'};
const survival = {nA:'4', tableA:'1,1,1\n2,1,1', nB:'4', tableB:'1,0,1\n2,1,2', horizon:'2'};
const values = (type, data) => compute(type, data).rows.map(r => r.value);
const close = (actual, expected) => assert.ok(Math.abs(actual - expected) < 1e-12, actual + ' vs ' + expected);

test('every field reaches its own method and missing or stale fields fail', () => {
  assert.throws(() => compute('constructor', {}), /listed/);
  for (const [key, data] of Object.entries({binary, continuous, rate, survival})) {
    const {fields} = methods[key];
    assert.deepEqual(fields.map(f => f.id), Object.keys(data));
    assert.throws(() => compute(key, {...data, stale: '10'}), /Unexpected/);
    for (const {id} of fields) {
      const incomplete = {...data};
      delete incomplete[id];
      assert.throws(() => compute(key, incomplete), /Enter a value/);
      for (const bad of ['  ', null, 'NaN', 'Infinity', '0x10']) {
        assert.throws(() => compute(key, {...data, [id]: bad}));
      }
    }
    const {rows, notes} = compute(key, data);
    assert.ok(rows.length && notes.length);
    assert.ok(rows.every(r => r.label && (typeof r.value === 'string' || (r.unit && Number.isFinite(r.value)))));
  }
});

test('risk difference and missing outcome bounds span all completions', () => {
  assert.deepEqual(values('binary', binary), [40, 30, 10, -1, 19]);
  // Build participant-level records, then enumerate every way to complete the missing outcomes.
  function cases(n) {
    return n ? cases(n - 1).flatMap(tail => [1, 0, null].map(x => [x, ...tail])) : [[]];
  }
  const total = xs => xs.reduce((s, x) => s + x, 0);
  const groups = [1, 2, 3].flatMap(cases).map(xs => {
    const known = xs.filter(x => x !== null);
    const complete = xs.reduce((acc, x) => x === null
      ? acc.flatMap(a => [a, a + 1]) : acc.map(a => a + x), [0]);
    return {n: String(xs.length), events: String(total(known)), missing: String(xs.length - known.length),
      risks: complete.map(x => 100 * x / xs.length), observed: known.length ? 100 * total(known) / known.length : null};
  });
  for (const a of groups) for (const b of groups) {
    const results = values('binary', {
      nA:a.n, eventsA:a.events, missingA:a.missing, nB:b.n, eventsB:b.events, missingB:b.missing
    });
    const contrasts = a.risks.flatMap(x => b.risks.map(y => x - y));
    assert.equal(results[0], a.observed ?? 'Unavailable');
    assert.equal(results[1], b.observed ?? 'Unavailable');
    if (a.observed === null || b.observed === null) assert.equal(results[2], 'Unavailable');
    else close(results[2], a.observed - b.observed);
    close(results[3], Math.min(...contrasts));
    close(results[4], Math.max(...contrasts));
  }
  for (const eventsA of ['91', '-1', '1.5', '9007199254740992']) {
    assert.throws(() => compute('binary', {...binary, eventsA}), /whole number|exceed/);
  }
});

test('independent means match a leave-one-out variance calculation', () => {
  assert.deepEqual(values('continuous', continuous), [2, 1]);
  // Raw observations give means 12 and 10, SDs 3 and 2, respectively.
  const a = [9, 12, 15], b = [7, 9, 10, 10, 11, 13];
  const mean = xs => xs.reduce((sum, x) => sum + x, 0) / xs.length;
  function jackknife(xs) {
    const leaveOneOut = xs.map((_, i) => mean(xs.filter((_, j) => i !== j)));
    return (xs.length - 1) * mean(leaveOneOut.map(m => (m - mean(xs)) ** 2));
  }
  const [delta, se] = values('continuous', {...continuous, nA:'3', nB:'6', sdB:'2'});
  close(delta, mean(a) - mean(b));
  close(se, Math.sqrt(jackknife(a) + jackknife(b)));
  assert.deepEqual(values('continuous', {...continuous, meanA:'-1', sdA:'0', sdB:'0'}), [-11, 0]);
  assert.throws(() => compute('continuous', {...continuous, nA:'1'}), /whole number/);
  assert.throws(() => compute('continuous', {...continuous, sdB:'-1'}), /at least/);
  assert.throws(() => compute('continuous', {...continuous, meanA:'1e308', meanB:'-1e308'}), /range/);
});

test('rate denominator is exposure in person-years, including partial years', () => {
  assert.deepEqual(values('rate', rate), [2, 4, -2]);
  const short = compute('rate', {eventsA:'0', timeA:'.5', eventsB:'1', timeB:'0.25'});
  assert.deepEqual(short.rows.map(r => r.value), [0, 400, -400]);
  assert.equal(short.rows[2].unit, 'events per 100 person-years');
  assert.throws(() => compute('rate', {...rate, timeA:'0'}), /positive/);
  assert.throws(() => compute('rate', {...rate, timeB:'1e-500'}), /decimal/);
});

test('survival redistributes each censoring weight to later exits, preserving same-time events', () => {
  // A loses one quarter at 1. The censored quarter is shared between two later exits.
  // A then loses 3/8. B loses one of three equally reweighted participants at 2.
  const [a, b, delta, ...rest] = values('survival', survival);
  close(a, 37.5);
  close(b, 200 / 3);
  close(delta, -175 / 6);
  assert.deepEqual(rest, [2, 3, 2, 'Not reached']);
  for (const [horizon, expected] of [
    ['0', [100, 100, 0, 4, 4]],
    ['1', [75, 100, -25, 4, 4]],
    ['1.5', [75, 100, -25, 2, 3]]
  ]) {
    assert.deepEqual(values('survival', {...survival, horizon}), [...expected, 2, 'Not reached']);
  }
  const plateau = {...survival, tableA:'0,2,0\r\n2,2,0', tableB:'2,0,4'};
  assert.deepEqual(values('survival', plateau), [0, 100, -100, 2, 4, 0, 'Not reached']);
});

test('survival refuses incomplete tables, invalid times, impossible risk sets and extrapolation', () => {
  for (const [tableA, reason] of [
    ['1,1,1', /still has/], ['1,1,1\n2,2,1', /exceeds/], ['1,1,1\n1,1,1', /Combine ties/],
    ['2,2,0\n1,2,0', /prior time/], ['0,0,0\n2,4,0', /at least one/], ['1,-1,5', /whole number/],
    ['-1,1,0\n2,3,0', /at least/], ['1,1,1\n2,1', /needs time/], ['1,0,4', /follow-up/]
  ]) assert.throws(() => compute('survival', {...survival, tableA}), reason);
  const tableA = Array.from({length: 5000}, (_, t) => t + ',1,0').join('\n');
  const full = {...survival, nA:'5000', tableA};
  assert.equal(values('survival', full)[5], 2499);
  assert.throws(() => compute('survival', {...full, tableA:tableA + '\n5000,1,0'}), /5,000/);
});
