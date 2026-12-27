import { test } from 'node:test';
import assert from 'node:assert/strict';
import { C, O, cleanEmail, eventsIn, fromPaste, groups, marked, overdue, parse, parseDate, progress, range, score, turn, valueAt, weekOf } from '../src/lib.js';

const at = d => new Date(d + 'T12:00').getTime();
test('dates are read day first', () => { assert.equal(parseDate('03/04/2026'), '2026-04-03'); assert.equal(parseDate('3 Apr 26'), '2026-04-03'); assert.equal(parseDate('31/02/2026'), ''); });
test('repeating turns', () => {
  assert.equal(turn({ repeat: 'workday', date: '2026-01-01' }, '2026-01-03'), null);
  assert.deepEqual(turn({ repeat: 'weekly', date: '2026-01-02' }, '2026-01-12'), { period: '2026-01-12', due: '2026-01-16' });
  assert.equal(turn({ repeat: 'monthly', date: '2026-01-31' }, '2026-02-10').due, '2026-02-28');
  assert.equal(turn({ repeat: 'weekly', date: '2026-01-14' }, '2026-01-07'), null); assert.equal(turn({ repeat: 'daily', date: '2026-01-01', until: '2026-01-05' }, '2026-01-06'), null); assert.deepEqual(turn({ repeat: 'once', date: '' }), { period: 'once', due: '' });
});
test('targets count the day a row reached the option', () => {
  const s = C('Status', 'select', { options: O(['Open', ''], ['Done', '']) }), done = s.options[1].id, r = (by, made, d) => ({ by, made, c: { [s.id]: done }, log: [{ at: at(d), ch: [{ f: s.id, a: '', b: done }] }] });
  const t = { who: 'a', goal: 4, every: 'month', table: 't', col: s.id, opt: done }, p = progress(t, [r('a', '2026-01-20', '2026-02-02'), r('a', '2026-02-01', '2026-02-03'), r('b', '2026-02-01', '2026-02-03'), r('a', '2026-01-02', '2026-01-05')], '2026-02-25');
  assert.equal(p.done, 2); assert.equal(p.state, 'Behind'); assert.deepEqual(range('quarter', '2026-05-09'), ['2026-04-01', '2026-06-30']);
});
test('weekly report shows the change and the value that week', () => {
  const s = C('Status', 'select', { rep: true, options: O(['Open', ''], ['Done', '']) }), [o, d] = s.options.map(x => x.id), n = C('Title'), t = { id: 't', cols: [n, s] };
  const r = { by: 'a', made: '2026-01-05', c: { [n.id]: 'X', [s.id]: o }, log: [{ at: at('2026-01-07'), ch: [{ f: s.id, a: o, b: d }] }, { at: at('2026-01-20'), ch: [{ f: s.id, a: d, b: o }] }] };
  const [g] = weekOf([t], () => [r], '2026-01-05', 'a'); assert.equal(g.items[0].parts[0].v, d); assert.equal(g.items[0].parts[0].was.id, o); assert.equal(valueAt(r, s.id, '2026-01-06'), o); assert.equal(weekOf([t], () => [r], '2026-01-12', 'a').length, 0);
});
test('paste, options and overdue', () => {
  const { cols, rows } = fromPaste('Task\tStatus\tDue date\nA\tOpen\t01/02/2020\nB\tDone\t01/02/2020\nC\tOpen\t\nD\tDone\t'); assert.deepEqual(cols.map(c => c.type), ['text', 'select', 'date']);
  const t = { cols }; assert.equal(overdue(t, { c: rows[0] }), true); assert.equal(overdue(t, { c: rows[1] }), false); assert.equal(parse(cols[1], 'New'), null); assert.ok(parse(cols[1], 'New', true));
  assert.deepEqual(groups(t, rows.map(c => ({ c, by: 'a' })), cols[1].id, '', x => x).map(g => g.value), [2, 2, 0]);
});
test('repeating meetings and leave spans', () => {
  assert.deepEqual(eventsIn([{ repeat: 'weekly', date: '2026-01-06' }], '2026-01-05', '2026-01-18').map(e => e.day), ['2026-01-06', '2026-01-13']); assert.equal(eventsIn([{ repeat: 'once', date: '2026-01-02', end: '2026-01-07' }], '2026-01-05', '2026-01-11')[0].last, '2026-01-07');
});
test('quiz marks', () => {
  const f = { questions: [{ id: 'a', type: 'choice' }, { id: 'b', type: 'multi' }, { id: 'c', type: 'short' }, { id: 'd', type: 'long' }] }, k = { a: 'x', b: ['1', '2'], c: 'Delhi' };
  assert.deepEqual(score(f, k, { a: 'x', b: ['2', '1'], c: ' delhi' }), { right: 3, of: 3 }); assert.deepEqual(score(f, k, { b: ['1'] }), { right: 0, of: 3 }); assert.equal(marked(f.questions[3], k), false);
  assert.equal(cleanEmail(' A@B.co '), 'a@b.co'); assert.equal(cleanEmail('a/b@c.co'), '');
});
