import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { allowed, commit, compile, list } from './fake/rules.js';

const tree = compile(readFileSync(new URL('../firestore.rules', import.meta.url), 'utf8'));
const as = (uid, email, email_verified = true) => ({ uid, token: { email, email_verified } });
const boss = as('B', 'boss@x.co'), asha = as('A', 'asha@x.co'), dan = as('D', 'dan@x.co'), rival = as('R', 'rival@y.co'), fake = as('F', 'asha@x.co', false);
const row = (by, x = {}) => ({ c: { a: '1' }, by, made_by: by, made: '2026-01-01', n: 1, log: [], cc: 0, del: false, ...x });
const T = 'teams/B', tbl = (open, own, owner = 'boss@x.co', shared = false) => ({ name: 't', open, own, owner, shared });
const base = { [T]: { owner: 'boss@x.co', name: 'X' }, 'teams/R': { owner: 'rival@y.co', name: 'Y' }, 'members/asha@x.co': { team: 'B', email: 'asha@x.co', name: 'Asha', joined: 0 }, 'members/dan@x.co': { team: 'B', email: 'dan@x.co', name: 'Dan', joined: 0 },
  [T + '/tables/all']: tbl(true, false), [T + '/tables/own']: tbl(true, true), [T + '/tables/priv']: tbl(false, false, 'asha@x.co'), [T + '/tables/shared']: tbl(false, false, 'asha@x.co', true),
  ...Object.fromEntries(['all', 'own', 'priv', 'shared'].flatMap(t => [[`${T}/tables/${t}/rows/a`, row('asha@x.co')], [`${T}/tables/${t}/rows/d`, row('dan@x.co')]])),
  [T + '/forms/f']: { who: ['asha@x.co'], open: true, repeat: 'once', reveal: true }, [T + '/keys/f']: { a: {} }, [T + '/targets/g']: { who: 'asha@x.co', goal: 5, done: null } };
const see = (u, p, wh = []) => list(tree, base, u, p, wh)?.length ?? null, one = (u, path) => allowed(tree, base, { path, op: 'get', auth: u, before: base[path] });
const can = (u, ...ops) => !!commit(tree, base, u, ops)?.db, rows = t => `${T}/tables/${t}/rows`;
const edit = (by, x = {}) => ({ 'c.a': '2', log: { _t: 'union', v: [{ at: 1, by, ch: [] }] }, ...x });

test('strangers and unconfirmed emails see nothing', () => {
  for (const u of [null, fake, rival]) { assert.equal(see(u, rows('all')), null); assert.equal(one(u, T), false); assert.equal(see(u, 'members', [['team', '==', 'B']]), null); }
  assert.ok(one(asha, T)); assert.equal(see(asha, 'members', [['team', '==', 'B']]), 2); assert.equal(see(asha, 'members'), null);
});
test('three visibility settings', () => {
  assert.equal(see(asha, rows('all')), 2);
  assert.equal(see(asha, rows('own')), null); assert.equal(see(asha, rows('own'), [['by', '==', 'asha@x.co']]), 1); assert.equal(see(asha, rows('own'), [['by', '==', 'dan@x.co']]), null); assert.equal(see(boss, rows('own')), 2);
  assert.equal(see(boss, rows('priv')), null); assert.equal(see(dan, rows('priv')), null); assert.equal(see(asha, rows('priv')), 2);
  assert.equal(see(boss, rows('shared')), 2); assert.equal(see(dan, rows('shared')), null);
  assert.equal(see(asha, T + '/tables'), null); assert.equal(see(asha, T + '/tables', [['open', '==', true]]), 2); assert.equal(see(boss, T + '/tables', [['shared', '==', true]]), 1); assert.equal(see(asha, T + '/tables', [['shared', '==', true]]), null);
});
test('members edit only their own rows, and only managers shape shared tables', () => {
  assert.ok(can(asha, ['update', rows('all') + '/a', edit('asha@x.co')])); assert.ok(!can(asha, ['update', rows('all') + '/d', edit('asha@x.co')])); assert.ok(can(boss, ['update', rows('all') + '/d', edit('boss@x.co')]));
  assert.ok(!can(asha, ['update', rows('all') + '/a', edit('asha@x.co', { by: 'dan@x.co' })])); assert.ok(can(asha, ['set', rows('all') + '/n', row('asha@x.co')])); assert.ok(!can(asha, ['set', rows('all') + '/n', row('dan@x.co')]));
  assert.ok(!can(asha, ['update', T + '/tables/all', { name: 'x' }])); assert.ok(!can(asha, ['del', rows('all') + '/a'])); assert.ok(!can(boss, ['update', rows('shared') + '/a', edit('boss@x.co')]));
  assert.ok(!can(asha, ['set', T + '/tabs/n', { owner: 'asha@x.co', open: true, shared: false }])); assert.ok(can(asha, ['set', T + '/tabs/n', { owner: 'asha@x.co', open: false, shared: false }]));
});
test('history cannot be skipped, forged or rewritten', () => {
  assert.ok(!can(asha, ['update', rows('all') + '/a', { 'c.a': '2' }])); assert.ok(!can(asha, ['update', rows('all') + '/a', edit('dan@x.co')]));
  const db = { ...base, [rows('all') + '/a']: row('asha@x.co', { log: [{ at: 0, by: 'boss@x.co' }] }) };
  assert.ok(!commit(tree, db, asha, [['update', rows('all') + '/a', { 'c.a': '2', log: [{ at: 5, by: 'asha@x.co' }, { at: 6, by: 'asha@x.co' }] }]]).db); assert.ok(commit(tree, db, asha, [['update', rows('all') + '/a', edit('asha@x.co')]]).db);
});
test('comments follow the row', () => {
  const c = by => ({ by, text: 'hi', at: 1 }), add = (u, t, r, e) => can(u, ['set', `${rows(t)}/${r}/comments/c`, c(e)], ['update', `${rows(t)}/${r}`, { cc: { _t: 'inc', v: 1 } }]);
  assert.ok(add(asha, 'all', 'd', 'asha@x.co')); assert.ok(!add(asha, 'all', 'd', 'dan@x.co')); assert.ok(!add(asha, 'own', 'd', 'asha@x.co')); assert.ok(add(asha, 'own', 'a', 'asha@x.co')); assert.equal(see(asha, rows('own') + '/d/comments'), null); assert.equal(see(asha, rows('own') + '/a/comments'), 0);
});
test('one team per person', () => {
  const m = (team, email) => ({ team, email, name: 'n', joined: 0 });
  assert.ok(can(boss, ['set', 'members/new@x.co', m('B', 'new@x.co')])); assert.ok(!can(rival, ['set', 'members/asha@x.co', m('R', 'asha@x.co')])); assert.ok(!can(asha, ['set', 'teams/A', { owner: 'asha@x.co' }])); assert.ok(!can(asha, ['set', 'members/zed@x.co', m('B', 'zed@x.co')]));
  assert.ok(!can(asha, ['update', 'members/asha@x.co', { team: 'R' }])); assert.ok(can(asha, ['update', 'members/asha@x.co', { joined: 5 }])); assert.ok(!can(rival, ['del', 'members/asha@x.co'])); assert.ok(can(boss, ['del', 'members/asha@x.co']));
});
test('forms, quiz keys, responses, targets, alerts', () => {
  const r = (by, x = {}) => ({ form: 'f', by, period: 'once', a: {}, at: 1, ...x }), R = T + '/responses/';
  assert.ok(!one(asha, T + '/keys/f')); assert.ok(one(boss, T + '/keys/f')); assert.ok(can(asha, ['set', R + 'f_asha@x.co_once', r('asha@x.co')])); assert.ok(!can(asha, ['set', R + 'f_asha@x.co_two', r('asha@x.co')])); assert.ok(!can(dan, ['set', R + 'f_dan@x.co_once', r('dan@x.co')]));
  const after = commit(tree, base, asha, [['set', R + 'f_asha@x.co_once', r('asha@x.co')]]).db; assert.ok(allowed(tree, after, { path: T + '/keys/f', op: 'get', auth: asha, before: { a: {} } })); assert.ok(!commit(tree, after, asha, [['set', R + 'f_asha@x.co_once', r('asha@x.co')]]).db);
  assert.equal(see(asha, T + '/forms', [['who', 'array-contains', 'asha@x.co']]), 1); assert.equal(see(asha, T + '/forms'), null); assert.equal(see(asha, T + '/responses', [['form', '==', 'f']]), null);
  assert.ok(can(asha, ['update', T + '/targets/g', { done: 3 }])); assert.ok(!can(asha, ['update', T + '/targets/g', { goal: 1 }])); assert.equal(see(asha, T + '/targets'), null);
  assert.ok(can(asha, ['set', T + '/alerts/x', { to: 'dan@x.co', by: 'asha@x.co', text: 'hi' }])); assert.ok(!can(asha, ['set', T + '/alerts/x', { to: 'dan@x.co', by: 'boss@x.co', text: 'hi' }])); assert.ok(!can(rival, ['set', T + '/alerts/x', { to: 'dan@x.co', by: 'rival@y.co', text: 'hi' }]));
});
