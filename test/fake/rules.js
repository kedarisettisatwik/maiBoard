/* Runs firestore.rules on plain objects, for tests only. It covers the part of the language that file uses.
   Lists are checked the way Firestore does it: only what the query's filters guarantee counts as known. */
const lex = s => [...s.replace(/\/\/ .*/g, '').matchAll(/\s*('(?:[^'\\]|\\.)*'|[A-Za-z_]\w*|\d+|\|\||&&|==|!=|<=|>=|\$\(|[^\s])/g)].map(m => m[1]);
export function compile(src) {
  const T = lex(src); let i = 0;
  const is = x => T[i] === x, eat = x => { if (T[i] !== x) throw Error(`rules: wanted ${x}, got ${T.slice(i - 3, i + 4).join(' ')}`); i++; }, id = () => T[i++];
  const bin = (next, ops) => () => { let a = next(); while (ops.includes(T[i])) { const op = id(), b = next(); a = { k: op, a, b }; } return a; };
  const prim = () => { const t = T[i];
    if (is('(')) { i++; const e = expr(); eat(')'); return e; }
    if (is('!')) { i++; return { k: '!', a: post() }; }
    if (is('[')) { i++; const v = []; while (!is(']')) { v.push(expr()); if (is(',')) i++; } i++; return { k: 'list', v }; }
    if (is('/')) { const v = []; while (is('/')) { i++; if (is('$(')) { i++; v.push(expr()); eat(')'); } else v.push({ k: 'lit', v: id() }); } return { k: 'path', v }; }
    i++; if (t[0] === "'") return { k: 'lit', v: t.slice(1, -1) }; if (/^\d/.test(t)) return { k: 'lit', v: +t };
    if (['true', 'false', 'null'].includes(t)) return { k: 'lit', v: JSON.parse(t) }; return { k: 'var', n: t }; };
  const post = () => { let e = prim(); for (;;) {
    if (is('.')) { i++; e = { k: 'get', a: e, n: id() }; }
    else if (is('(')) { i++; const v = []; while (!is(')')) { v.push(expr()); if (is(',')) i++; } i++; e = { k: 'call', f: e, v }; }
    else if (is('[')) { i++; const a = expr(); if (is(':')) { i++; e = { k: 'slice', a: e, x: a, y: expr() }; } else e = { k: 'at', a: e, x: a }; eat(']'); } else return e; } };
  const add = bin(post, ['+', '-']), rel = bin(add, ['<', '>', '<=', '>=', 'in']), eq = bin(rel, ['==', '!=']), and = bin(eq, ['&&']), expr = bin(and, ['||']);
  const block = path => { const n = { path, fns: {}, allow: [], kids: [] }; eat('{'); while (!is('}')) { const w = id();
    if (w === 'match') { const p = []; while (is('/')) { i++; if (is('{')) { i++; p.push({ v: id() }); eat('}'); } else p.push(id()); } n.kids.push(block(p)); }
    else if (w === 'function') { const f = id(), a = []; eat('('); while (!is(')')) { a.push(id()); if (is(',')) i++; } i++; eat('{'); eat('return'); n.fns[f] = { a, e: expr() }; eat(';'); eat('}'); }
    else if (w === 'allow') { const m = [id()]; while (is(',')) { i++; m.push(id()); } eat(':'); eat('if'); n.allow.push({ m, e: expr() }); eat(';'); } else throw Error('rules: ' + w); } i++; return n; };
  while (T[i] !== 'match') i++; i += 9; return block([]);
}
const same = (a, b) => { if (a === b) return true; if (typeof a !== 'object' || typeof b !== 'object' || !a || !b || Array.isArray(a) !== Array.isArray(b)) return false; const k = Object.keys(a); return k.length === Object.keys(b).length && k.every(x => x in b && same(a[x], b[x])); };
const bad = m => { throw Error(m); }, bool = v => (typeof v === 'boolean' ? v : bad('not a boolean'));
const has = (o, k) => o && typeof o === 'object' && Object.hasOwn(o, k);
const METHOD = { lower: a => a.toLowerCase(), size: a => a.length ?? Object.keys(a).length, hasOnly: (a, l) => a.every(x => l.includes(x)), affectedKeys: a => a.keys,
  diff: (a, b) => ({ keys: [...new Set([...Object.keys(a), ...Object.keys(b)])].filter(k => !(k in a && k in b && same(a[k], b[k]))) }) };
export function allowed(tree, db, { path, op, auth, before, after }) {
  const doc = p => db[p], ev = (e, s) => { const v = x => ev(x, s); switch (e.k) {
    case 'lit': return e.v; case 'list': return e.v.map(v); case 'path': return e.v.map(v).slice(3).join('/'); case '!': return !bool(v(e.a));
    case '||': case '&&': { const stop = e.k === '||'; let a, err; try { a = bool(v(e.a)); } catch (x) { err = x; } if (a === stop) return stop; const b = bool(v(e.b)); if (b === stop) return stop; if (err) throw err; return !stop; }
    case '==': return same(v(e.a), v(e.b)); case '!=': return !same(v(e.a), v(e.b)); case '+': return v(e.a) + v(e.b); case '-': return v(e.a) - v(e.b);
    case '<': return v(e.a) < v(e.b); case '>': return v(e.a) > v(e.b); case '<=': return v(e.a) <= v(e.b); case '>=': return v(e.a) >= v(e.b);
    case 'in': { const b = v(e.b), a = v(e.a); return Array.isArray(b) ? b.includes(a) : has(b, a); }
    case 'var': return e.n in s.vars ? s.vars[e.n] : bad('no ' + e.n); case 'get': { const o = v(e.a); return has(o, e.n) ? o[e.n] : bad(`no field ${e.n}`); }
    case 'at': { const o = v(e.a), x = v(e.x); return has(o, x) ? o[x] : bad('out of range'); } case 'slice': { const o = v(e.a), y = v(e.y); return y <= o.length ? o.slice(v(e.x), y) : bad('out of range'); }
    case 'call': { const a = e.v.map(v); if (e.f.k === 'get') return (METHOD[e.f.n] || bad('no method ' + e.f.n))(v(e.f.a), ...a);
      if (e.f.n === 'get') return has(db, a[0]) ? { data: doc(a[0]) } : bad('no document ' + a[0]); if (e.f.n === 'exists') return has(db, a[0]);
      let c = s; while (c && !c.fns[e.f.n]) c = c.up; if (!c) bad('no function ' + e.f.n); const f = c.fns[e.f.n]; return ev(f.e, { ...c, vars: { ...c.vars, ...Object.fromEntries(f.a.map((n, i) => [n, a[i]])) } }); } } };
  const kinds = { get: ['get', 'read'], list: ['list', 'read'], create: ['create', 'write'], update: ['update', 'write'], delete: ['delete', 'write'] }[op], P = path.split('/');
  const walk = (n, at, up) => { const vars = { ...up.vars }; for (let i = 0; i < n.path.length; i++) { const p = n.path[i], x = P[at + i]; if (x === undefined) return false; if (p.v) vars[p.v] = x; else if (p !== x) return false; }
    const s = { vars, fns: n.fns, up }, end = at + n.path.length; if (end === P.length) return n.allow.some(a => a.m.some(m => kinds.includes(m)) && (() => { try { return ev(a.e, s) === true; } catch { return false; } })()); return n.kids.some(k => walk(k, end, s)); };
  const root = { fns: tree.fns, up: null, vars: { database: '(default)', request: { auth, resource: after ? { data: after } : null }, resource: before ? { data: before } : null } };
  return tree.kids.some(k => walk(k, 0, root));
}
const hit = (d, wh) => wh.every(([f, o, v]) => (o === '==' ? same(d[f], v) : o === 'in' ? v.includes(d[f]) : Array.isArray(d[f]) && d[f].includes(v)));
export function list(tree, db, auth, col, wh) {
  const cases = wh.reduce((all, [f, o, v]) => all.flatMap(c => (o === 'in' ? v : [v]).map(x => ({ ...c, [f]: o === 'array-contains' ? [x] : x }))), [{}]);
  if (!cases.every(c => allowed(tree, db, { path: col + '/any', op: 'list', auth, before: c }))) return null;
  const n = col.split('/').length + 1; return Object.keys(db).filter(p => p.startsWith(col + '/') && p.split('/').length === n && hit(db[p], wh)).map(p => [p, db[p]]);
}
/* applies a batch, all or nothing; ops are [kind, path, data] with transforms left as { _t, v } */
export function commit(tree, db, auth, ops) {
  const next = { ...db };
  for (const [kind, path, data] of ops) {
    const before = db[path]; let after;
    if (kind !== 'del') { after = kind === 'set' ? {} : before ? structuredClone(before) : null; if (!after) return null;
      for (const [k, v] of Object.entries(data)) { const ks = kind === 'set' ? [k] : k.split('.'); let o = after; for (const x of ks.slice(0, -1)) o = o[x] ??= {}; const l = ks.at(-1); o[l] = v?._t === 'inc' ? (o[l] || 0) + v.v : v?._t === 'union' ? [...(o[l] || []), ...v.v.filter(x => !(o[l] || []).some(y => same(x, y)))] : structuredClone(v); } }
    if (!allowed(tree, db, { path, op: kind === 'del' ? 'delete' : before ? 'update' : 'create', auth, before, after })) return { denied: `${kind} ${path}` };
    if (after) next[path] = after; else delete next[path];
  }
  return { db: next };
}
