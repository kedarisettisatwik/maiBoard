import { Component, render } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { onAuthStateChanged } from 'firebase/auth';
import { doc, onSnapshot } from 'firebase/firestore';
import { auth, db } from './firebase.js';
import { Session, setOnFail, signOutClean, useUnion, useWatch, write } from './store.js';
import { isFor, stamp, today } from './lib.js';
import { Gate, Login, NewTeam, Verify } from './auth.jsx';
import { Btn, Dialog, Empty, Ic, Loading, Menu, Overlays, toast } from './ui.jsx';
import { NewTab, TabPage } from './tab.jsx';
import { RowDialog } from './table.jsx';
import { Home, Targets, Tasks, dueText, useTurns, waiting } from './work.jsx';
import { Calendar } from './calendar.jsx';
import { Forms } from './forms.jsx';
import { Report } from './report.jsx';
import { Team } from './team.jsx';
import './style.css';

export const BUILTIN = [['home', 'Home'], ['calendar', 'Calendar'], ['targets', 'Targets'], ['tasks', 'Tasks'], ['forms', 'Forms'], ['report', 'Weekly report']];
const WHY = { 'permission-denied': 'You do not have permission to do that, so it was not saved.', unavailable: 'No connection. Your change is kept here and sent when you are back online.', 'resource-exhausted': 'The database’s free daily limit is used up. It resets each day.' };
setOnFail(e => toast(WHY[e.code] || `That was not saved (${e.code || e.message}).`));

/* one document, live: undefined while loading, null when it does not exist */
function useDoc(path) {
  const [s, set] = useState({});
  useEffect(() => { if (!path) return; set({}); return onSnapshot(doc(db, path), { includeMetadataChanges: true },
    /* an empty on-device copy is not proof that the document is missing: wait for the server */
    d => { if (d.exists()) set({ path, v: { ...d.data(), id: d.id } }); else if (!d.metadata.fromCache) set({ path, v: null }); }, e => set({ path, err: e })); }, [path]);
  return s.path === path ? s : {};
}
function App() {
  const [user, setUser] = useState(undefined), [, bump] = useState(0);
  useEffect(() => onAuthStateChanged(auth, u => { setUser(u); bump(n => n + 1); }), []);
  if (user === undefined) return <Wait />;
  if (!user) return <Login />;
  if (!user.emailVerified) return <Verify user={user} onDone={() => bump(n => n + 1)} />;
  return <Boot key={user.uid} user={user} />;
}
function Wait() {
  const [slow, set] = useState(false); useEffect(() => { const t = setTimeout(() => set(true), 12000); return () => clearTimeout(t); }, []);
  return <main class="wait"><Loading />{slow && <p>This is taking longer than usual. Check your connection. If the app was just set up, make sure the Firestore database has been created in the Firebase console.</p>}</main>;
}
function Boot({ user }) {
  const mine = useDoc(`teams/${user.uid}`), member = useDoc(mine.v === null ? `members/${user.email}` : ''), theirs = useDoc(member.v ? `teams/${member.v.team}` : ''), err = mine.err || member.err || theirs.err;
  useEffect(() => { if (member.v && !member.v.joined) write(['update', `members/${user.email}`, { joined: Date.now() }]); }, [member.v?.joined]);
  if (err) return <Gate><h1>The dashboard could not open</h1><p>{err.code === 'permission-denied' ? 'The database refused access. If you just set this up, publish the rules from firestore.rules in the Firebase console, under Firestore Database, Rules.' : `The database answered: ${err.message}`}</p><div class="row"><Btn go onClick={() => location.reload()}>Try again</Btn><Btn onClick={signOutClean}>Log out</Btn></div></Gate>;
  if (mine.v) return <Shell user={user} team={mine.v} mgr />;
  if (member.v === null || (member.v && theirs.v === null)) return <NewTeam user={user} />;
  return theirs.v ? <Shell user={user} team={theirs.v} /> : <Wait />;
}
const parseHash = () => { const [p, q] = location.hash.replace(/^#\/?/, '').split('?'), [page = '', id = ''] = p.split('/'), m = /row=([^.&]+)\.([^&]+)/.exec(q || ''); return { page: page || 'home', id, row: m && { t: m[1], id: m[2] } }; };

function Shell({ user, team, mgr = false }) {
  const path = `teams/${team.id}`, me = user.email, [route, setRoute] = useState(parseHash), [row, setRow] = useState(route.row), [make, setMake] = useState(false);
  useEffect(() => { const f = () => { const r = parseHash(); setRoute(r); if (r.row) setRow(r.row); scrollTo(0, 0); }; addEventListener('hashchange', f); return () => removeEventListener('hashchange', f); }, []);
  const seen = c => [[`${path}/${c}`, ['open', '==', true]], [`${path}/${c}`, ['owner', '==', me]], ...(mgr ? [[`${path}/${c}`, ['shared', '==', true]]] : [])];
  const [members] = useWatch([['members', ['team', '==', team.id]]]), tabs = useUnion(seen('tabs')), tables = useUnion(seen('tables'));
  useEffect(() => { document.querySelector('.tabs [aria-current]')?.scrollIntoView({ block: 'nearest', inline: 'nearest' }); });
  useEffect(() => { document.title = `${team.name}, MaiBoard`; }, [team.name]);
  if (!members || !tabs || !tables) return <Wait />;
  const people = [{ email: team.owner, name: team.ownerName, mgr: true }, ...members.sort((a, b) => a.name.localeCompare(b.name))];
  const at = t => { const i = team.order.indexOf(t.id); return i < 0 ? 1e6 : i; }, sorted = [...tabs].sort((a, b) => b.open - a.open || at(a) - at(b) || a.n - b.n);
  const S = { path, uid: user.uid, me, mgr, team, people, tabs: sorted, tables: [...tables].sort((a, b) => a.name.localeCompare(b.name)), name: e => people.find(p => p.email === e)?.name || e, openRow: (t, id) => setRow({ t, id }) };
  const links = [...BUILTIN.filter(([k]) => !team.hide.includes(k)).map(([k, l]) => [k, l]), null, ...sorted.map(t => ['t/' + t.id, t.name, !t.open]), ...(mgr ? [null, ['team', 'Team']] : [])];
  const menu = links.filter((l, i) => l || (links[i - 1] && links[i + 1]));
  const here = route.page === 't' ? 't/' + route.id : route.page, tab = route.page === 't' && sorted.find(t => t.id === route.id), rt = row && S.tables.find(t => t.id === row.t);
  const Page = { home: Home, calendar: Calendar, targets: Targets, tasks: Tasks, report: Report, team: mgr ? Team : null }[route.page];
  return <Session.Provider value={S}><div class={`shell ${team.nav === 'side' ? 'side' : 'topbar'}`}>
    <header class="top"><a class="brand" href="#/home">MaiBoard</a><nav class="tabs" aria-label="Tabs">{menu.map(l => (l ? <a href={`#/${l[0]}`} aria-current={l[0] === here ? 'page' : undefined}><span>{l[1]}</span>{l[2] && <Ic n="lock" />}</a> : <i />))}<button type="button" class="newtab" onClick={() => setMake(true)}><Ic n="plus" />New tab</button></nav>
      <div class="me"><Bells S={S} /><Menu text={S.name(me).split(' ')[0]} icon="" label="Your account" items={[['Log out', signOutClean]]} /></div></header>
    <main>{tab ? <TabPage key={tab.id} tab={tab} /> : route.page === 'forms' ? <Forms id={route.id} /> : Page ? <Page /> : <Empty title="This tab is not here" action={<a class="btn" href="#/home">Go to home</a>}>It was deleted, or it is not shared with you.</Empty>}</main></div>
    {row && (rt ? <RowDialog key={row.id} t={rt} id={row.id} onClose={() => { setRow(null); if (route.row) history.replaceState(null, '', location.hash.split('?')[0]); }} /> : <Dialog title="Row not found" onClose={() => setRow(null)}><p>Its table was deleted, or it is not shared with you.</p></Dialog>)}
    {make && <NewTab onClose={() => setMake(false)} />}</Session.Provider>;
}
function Bells({ S }) {
  const [open, setOpen] = useState(false), forms = useTurns('forms'), tasks = useTurns('tasks'), [alerts] = useWatch([[`${S.path}/alerts`, ['to', '==', S.me]]]), told = useRef(null), can = 'Notification' in window, [perm, setPerm] = useState(can ? Notification.permission : 'denied');
  const items = !forms || !tasks || !alerts ? null : [
    ...(S.mgr ? [] : forms.filter(f => waiting(f, S.me)).map(f => ({ id: f.id + f.turn.period, text: `${f.kind === 'quiz' ? 'Quiz' : 'Form'} to answer: ${f.title}`, sub: dueText(f), link: `#/forms/${f.id}` }))),
    ...tasks.filter(x => x.turn?.due && x.turn.due <= today() && isFor(x, S.me) && waiting(x, S.me)).map(x => ({ id: x.id + x.turn.period, text: x.title, sub: dueText(x), link: '#/tasks' })),
    ...alerts.filter(a => !a.read).sort((a, b) => b.at - a.at).map(a => ({ id: a.id, text: a.text, sub: stamp(a.at), link: /^#\//.test(a.link) ? a.link : '#/home', alert: a }))];
  const ids = items?.map(i => i.id).join();
  useEffect(() => { if (!items) return; if (told.current && perm === 'granted') items.filter(i => !told.current.has(i.id)).forEach(i => { try { const n = new Notification('MaiBoard', { body: i.text, tag: i.id }); n.onclick = () => { focus(); location.hash = i.link; n.close(); }; } catch { /* phones allow this only from a service worker */ } }); told.current = new Set(items.map(i => i.id)); }, [ids]);
  const go = i => { if (i.alert) write(['update', `${S.path}/alerts/${i.alert.id}`, { read: true }]); setOpen(false); location.hash = i.link; };
  const n = items?.length || 0;
  return <><button type="button" class="btn bare icon bell" aria-label={n ? `Notifications, ${n} waiting` : 'Notifications'} onClick={() => setOpen(true)}><Ic n="bell" />{n > 0 && <span class="count num">{n > 9 ? '9+' : n}</span>}</button>
    {open && <Dialog title="Notifications" onClose={() => setOpen(false)}>{!n ? <p class="muted">You are up to date.</p> : <ul class="list">{items.map(i => <li key={i.id}><span class="gap" /><div><button class="lnk" onClick={() => go(i)}>{i.text}</button><div class="det"><span>{i.sub}</span></div></div></li>)}</ul>}
      {alerts?.some(a => !a.read) && <div><Btn onClick={() => write(...alerts.filter(a => !a.read).slice(0, 400).map(a => ['update', `${S.path}/alerts/${a.id}`, { read: true }]))}>Mark messages as read</Btn></div>}
      {can && perm === 'default' && <div class="notice"><span>Get a desktop alert while MaiBoard is open in a browser tab</span><Btn onClick={() => Notification.requestPermission().then(setPerm)}>Turn on</Btn></div>}</Dialog>}</>;
}
/* a crash in one screen should say so, not leave a blank page */
class Safe extends Component { state = {}; componentDidCatch(e) { console.error(e); this.setState({ e }); } render() { return this.state.e ? <main class="wait"><Empty title="This screen stopped working" action={<Btn go onClick={() => location.reload()}>Reload</Btn>}>Your saved data is safe. Reload to carry on.</Empty></main> : this.props.children; } }
render(<Safe><App /><Overlays /></Safe>, document.getElementById('app'));
