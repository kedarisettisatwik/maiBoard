import { createContext } from 'preact';
import { useContext, useEffect, useReducer } from 'preact/hooks';
import { signOut } from 'firebase/auth';
import { collection, doc, onSnapshot, query, where, writeBatch, arrayUnion, increment, getDoc, getDocs, terminate, clearIndexedDbPersistence } from 'firebase/firestore';
import { auth, db } from './firebase.js';
import { today, uid } from './lib.js';

export const Session = createContext(null);
export const useS = () => useContext(Session);

/* One live listener per query, shared by every component that asks for it, kept a little while after the last one leaves. */
const live = new Map();
function watch(spec, fn) {
  const key = JSON.stringify(spec); let w = live.get(key);
  if (!w) {
    w = { fns: new Set(), value: undefined }; live.set(key, w);
    const [path, ...wh] = spec, tell = () => w.fns.forEach(f => f());
    /* A table or row shows here before the server has it, and rules that read it refuse until then: so ask again a few times. */
    const start = tries => { w.stop = onSnapshot(query(collection(db, path), ...wh.map(x => where(...x))),
      s => { tries = 0; w.value = s.docs.map(d => ({ ...d.data(), id: d.id })); tell(); },
      e => { if (e.code === 'permission-denied' && tries < 5) { const t = setTimeout(start, 300 * 2 ** tries, tries + 1); w.stop = () => clearTimeout(t); return; }
        console.error(path, e.code); w.value ??= []; live.delete(key); tell(); }); };
    start(0);
  }
  clearTimeout(w.timer); w.fns.add(fn);
  return () => { w.fns.delete(fn); if (!w.fns.size) w.timer = setTimeout(() => { if (!w.fns.size) { w.stop(); live.delete(key); } }, 20000); };
}
const peek = spec => live.get(JSON.stringify(spec));
/* specs: [path, [field, op, value], ...][]; gives one list per spec, undefined while it loads */
export function useWatch(specs) {
  const [, tick] = useReducer(n => n + 1, 0), key = JSON.stringify(specs);
  useEffect(() => { const off = specs.map(s => watch(s, tick)); tick(); return () => off.forEach(f => f()); }, [key]);
  return specs.map(s => peek(s)?.value);
}
/* several queries over one collection read as one list, since rules allow each on its own terms */
export function useUnion(specs) {
  const r = useWatch(specs);
  return r.some(x => !x) ? undefined : [...new Map(r.flat().map(d => [d.id, d])).values()];
}
/* what this person may read of a collection whose documents carry a `who` list */
export const forMe = (S, name, ...more) => { const p = `${S.path}/${name}`;
  return S.mgr ? [[p, ...more]] : [[p, ['who', 'array-contains', '*'], ...more], [p, ['who', 'array-contains', S.me], ...more]]; };
export const useRows = tables => {
  const S = useS(), r = useWatch(tables.map(t => rowSpec(S, t)));
  return { rows: Object.fromEntries(tables.map((t, i) => [t.id, r[i]?.filter(x => !x.del)])), ready: r.every(Boolean) };
};
const rowSpec = (S, t) => [`${S.path}/tables/${t.id}/rows`, ...(t.own && !S.mgr && t.owner !== S.me ? [['by', '==', S.me]] : [])];

/* writes: shown at once, sent in the background; a refusal is reported rather than lost */
let onFail = () => {};
export const setOnFail = f => { onFail = f; };
export function write(...ops) {
  const b = writeBatch(db);
  for (const [kind, path, data, o] of ops) kind === 'del' ? b.delete(doc(db, path)) : kind === 'set' ? b.set(doc(db, path), data) : b.update(doc(db, path), data, o);
  return b.commit().then(() => true, e => { console.error(e.code, ops.map(o => o[0] + ' ' + o[1])); onFail(e); return false; });
}
/* a batch holds at most 500 writes */
export async function writeAll(ops) { for (let i = 0; i < ops.length; i += 400) if (!await write(...ops.slice(i, i + 400))) return false; return true; }

export const newRow = (S, c = {}, by = S.me, i = 0) => ({ c, by, made_by: S.me, made: today(), n: Date.now() + i, log: [], cc: 0, del: false });
const rowPath = (S, t, id) => `${S.path}/tables/${t.id}/rows/${id}`;
export const addRow = (S, t, c, by) => { const id = uid(); write(['set', rowPath(S, t, id), newRow(S, c, by)]); return id; };
export const addRowsOps = (S, t, list) => list.map((c, i) => ['set', rowPath(S, t, uid()), newRow(S, c, S.me, i)]);
/* shortcut: history sits in the row, whose 1 MB limit is some thousands of edits; move it to its own collection past that */
export function editOp(S, t, r, vals) {
  const ch = Object.entries(vals).filter(([f, v]) => (r.c[f] ?? '') !== v).map(([f, v]) => (t.cols.find(c => c.id === f)?.type === 'long' ? { f } : { f, a: r.c[f] ?? '', b: v }));
  if (!ch.length) return null;
  return ['update', rowPath(S, t, r.id), { ...Object.fromEntries(ch.map(c => ['c.' + c.f, vals[c.f]])), log: arrayUnion({ at: Date.now(), by: S.me, ch }) }];
}
export const editRow = (S, t, r, vals) => { const op = editOp(S, t, r, vals); if (op) write(op); };
export const trashRow = (S, t, r, del) => write(['update', rowPath(S, t, r.id), { del, log: arrayUnion({ at: Date.now(), by: S.me, del }) }]);
export const giveRow = (S, t, r, by) => write(['update', rowPath(S, t, r.id), { by, log: arrayUnion({ at: Date.now(), by: S.me, to: by }) }],
  ...(by === S.me ? [] : [alertOp(S, by, `${S.name(S.me)} gave you a row in ${t.name}`, `#/t/${t.tab}`)]));
export const alertOp = (S, to, text, link) => ['set', `${S.path}/alerts/${uid()}`, { to, by: S.me, text: text.slice(0, 300), link, at: Date.now(), read: false }];
export function comment(S, t, r, text, tell) {
  const p = rowPath(S, t, r.id);
  return write(['set', `${p}/comments/${uid()}`, { by: S.me, text, at: Date.now() }], ['update', p, { cc: increment(1) }],
    ...tell.map(to => alertOp(S, to, `${S.name(S.me)} commented: ${text}`, `#/t/${t.tab}?row=${t.id}.${r.id}`)));
}
export async function readKey(S, form, tries = 0) {
  try { return (await getDoc(doc(db, `${S.path}/keys/${form}`))).data()?.a || {}; }
  catch (e) { if (tries > 4) return null; await new Promise(r => setTimeout(r, 300 * 2 ** tries)); return readKey(S, form, tries + 1); }
}
export async function dropTables(S, tables) {
  for (const t of tables) {
    const s = await getDocs(query(collection(db, `${S.path}/tables/${t.id}/rows`)));
    for (const d of s.docs) { const c = d.data().cc ? await getDocs(collection(db, d.ref.path + '/comments')) : { docs: [] }; if (!await writeAll([...c.docs, d].map(x => ['del', x.ref.path]))) return false; }
    if (!await write(['del', `${S.path}/tables/${t.id}`])) return false;
  }
  return true;
}
export async function signOutClean() {
  live.forEach(w => w.stop()); live.clear();
  await signOut(auth);
  try { await terminate(db); await clearIndexedDbPersistence(db); } catch { /* another tab still holds it; that tab clears it when it signs out */ }
  location.hash = ''; location.reload();
}
