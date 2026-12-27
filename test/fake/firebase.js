/* Stands in for firebase/app, auth and firestore under `vite --mode fake`: data in localStorage, real rules file enforced. */
import src from '../../firestore.rules?raw';
import { allowed, commit, compile, list } from './rules.js';
const tree = compile(src), load = k => JSON.parse(localStorage.getItem(k) || '{}'), save = (k, v) => localStorage.setItem(k, JSON.stringify(v)), later = f => setTimeout(f, 5);
const fail = code => Object.assign(Error(code), { code });
export const initializeApp = () => ({}), getFirestore = () => ({}), initializeFirestore = () => ({}), persistentLocalCache = () => ({}), persistentMultipleTabManager = () => ({}), terminate = async () => {}, clearIndexedDbPersistence = async () => {};
const authCbs = new Set(), auth = { currentUser: null }; const tok = () => auth.currentUser && { uid: auth.currentUser.uid, token: { email: auth.currentUser.email, email_verified: auth.currentUser.tokenVerified } };
const mk = email => { const a = load('fake.users')[email]; const u = { uid: a.uid, email, displayName: a.name, emailVerified: a.verified, tokenVerified: a.verified, reload: async () => { u.emailVerified = load('fake.users')[email].verified; }, getIdToken: async () => { u.tokenVerified = u.emailVerified; } }; return u; };
const setUser = e => { auth.currentUser = e ? mk(e) : null; e ? sessionStorage.setItem('fake.me', e) : sessionStorage.removeItem('fake.me'); authCbs.forEach(f => f(auth.currentUser)); };
export const getAuth = () => { const e = sessionStorage.getItem('fake.me'); if (e) auth.currentUser = mk(e); return auth; };
export const onAuthStateChanged = (_, f) => { authCbs.add(f); later(() => f(auth.currentUser)); return () => authCbs.delete(f); };
export const createUserWithEmailAndPassword = async (_, email, pw) => { const u = load('fake.users'); if (u[email]) throw fail('auth/email-already-in-use'); u[email] = { uid: 'u' + Math.random().toString(36).slice(2, 9), pw, verified: false }; save('fake.users', u); setUser(email); return { user: auth.currentUser }; };
export const signInWithEmailAndPassword = async (_, email, pw) => { if (load('fake.users')[email]?.pw !== pw) throw fail('auth/invalid-credential'); setUser(email); };
export const signOut = async () => setUser(null), sendEmailVerification = async () => {}, sendPasswordResetEmail = async () => {}, updateProfile = async (u, x) => { u.displayName = x.displayName; const a = load('fake.users'); a[u.email].name = x.displayName; save('fake.users', a); };
export const doc = (_, path) => ({ path, id: path.split('/').at(-1) }), collection = (_, path) => ({ col: path, wh: [] }), where = (...w) => w, query = (c, ...wh) => ({ ...c, wh }), increment = v => ({ _t: 'inc', v }), arrayUnion = (...v) => ({ _t: 'union', v });
const D = (path, v) => ({ id: path.split('/').at(-1), ref: { path }, exists: () => !!v, data: () => v && structuredClone(v), metadata: { fromCache: false } });
const readDoc = r => { const db = load('fake.db'); if (!allowed(tree, db, { path: r.path, op: 'get', auth: tok(), before: db[r.path] })) throw fail('permission-denied'); return D(r.path, db[r.path]); };
const readCol = q => { const l = list(tree, load('fake.db'), tok(), q.col, q.wh); if (!l) throw fail('permission-denied'); return { docs: l.map(([p, v]) => D(p, v)) }; };
const read = q => (q.path ? readDoc(q) : readCol(q)), subs = new Set(), ping = () => subs.forEach(f => f()); addEventListener('storage', e => e.key === 'fake.db' && ping());
export const getDoc = async r => readDoc(r), getDocs = async q => readCol(q);
export const onSnapshot = (q, a, b, c) => { const [ok, no] = typeof a === 'function' ? [a, b] : [b, c]; let was; const f = () => { try { const s = read(q), k = JSON.stringify(s.docs ? s.docs.map(d => [d.id, d.data()]) : [s.data()]); if (k !== was) { was = k; ok(s); } } catch (e) { if (!e.code) throw e; window.fakeDenied = [...(window.fakeDenied || []), `${q.path || q.col} ${JSON.stringify(q.wh)}`]; subs.delete(f); no?.(e); } }; subs.add(f); later(() => subs.has(f) && f()); return () => subs.delete(f); };
export const writeBatch = () => { const ops = []; return { set: (r, d) => ops.push(['set', r.path, d]), update: (r, d) => ops.push(['update', r.path, d]), delete: r => ops.push(['del', r.path]),
  commit: async () => { const r = commit(tree, load('fake.db'), tok(), ops); if (!r?.db) { window.fakeDenied = [...(window.fakeDenied || []), r?.denied || 'missing document ' + ops.map(o => o[1])]; throw fail('permission-denied'); } save('fake.db', r.db); ping(); } }; };
