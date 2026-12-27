import { C, O, uid } from './lib.js';
const st = (...a) => O(...a);
/* each gives a tab: its tables, and blocks that point at them */
export const TEMPLATES = {
  blank: { name: 'Blank', about: 'Add your own blocks', make: () => ({ tables: [], blocks: [] }) },
  tickets: { name: 'Ticket tracker', about: 'Tickets, status chart, open count', make() {
    const s = C('Status', 'select', { rep: true, options: st(['Open', 'grey'], ['In progress', 'blue'], ['Waiting', 'yellow'], ['Resolved', 'green']) }), p = C('Priority', 'select', { options: st(['High', 'red'], ['Medium', 'orange'], ['Low', 'teal']) });
    const t = { id: uid(), name: 'Tickets', group: s.id, colorBy: '', cols: [C('Ticket'), C('Summary'), s, p, C('Requester'), C('Due', 'date'), C('Notes', 'long')] };
    return { tables: [t], blocks: [{ type: 'chart', table: t.id, title: 'Tickets by status', by: s.id, kind: 'bar', w: 'half' }, { type: 'chart', table: t.id, title: 'Tickets added', by: '_made', kind: 'line', w: 'half' }, { type: 'table', table: t.id, view: 'table', w: 'full' }] };
  } },
  status: { name: 'Daily status', about: 'What each person did, plans and blockers', make() {
    const m = C('State', 'select', { rep: true, options: st(['On track', 'green'], ['Slow', 'yellow'], ['Blocked', 'red']) }), d = C('Date', 'date'), t = { id: uid(), name: 'Daily status', group: m.id, colorBy: '', cols: [C('Worked on', 'text', { w: 300 }), d, m, C('Next', 'long', { rep: true }), C('Blockers', 'long', { rep: true }), C('Hours', 'number')] };
    return { tables: [t], blocks: [{ type: 'chart', table: t.id, title: 'Updates by person', by: '_by', kind: 'bar', w: 'half' }, { type: 'chart', table: t.id, title: 'State', by: m.id, kind: 'split', w: 'half' }, { type: 'table', table: t.id, view: 'table', w: 'full' }] };
  } },
  leave: { name: 'Leave requests', about: 'Dates, type and approval', make() {
    const s = C('Status', 'select', { options: st(['Requested', 'yellow'], ['Approved', 'green'], ['Declined', 'red']) }), t = { id: uid(), name: 'Leave requests', group: s.id, colorBy: s.id, cols: [C('Reason'), C('From', 'date'), C('To', 'date'), C('Type', 'select', { options: st(['Planned', 'blue'], ['Sick', 'orange'], ['Comp off', 'violet']) }), s] };
    return { tables: [t], blocks: [{ type: 'table', table: t.id, view: 'table', w: 'full' }] };
  } },
  project: { name: 'Project plan', about: 'Task board, dates and workload', make() {
    const s = C('Stage', 'select', { rep: true, options: st(['Ideas', 'grey'], ['This week', 'orange'], ['Doing', 'blue'], ['Done', 'green']) }), t = { id: uid(), name: 'Project tasks', group: s.id, colorBy: '', cols: [C('Task', 'text', { w: 280 }), s, C('Effort', 'select', { options: st(['Small', 'teal'], ['Large', 'pink']) }), C('Due', 'date'), C('Details', 'long')] };
    return { tables: [t], blocks: [{ type: 'table', table: t.id, view: 'board', w: 'full' }, { type: 'chart', table: t.id, title: 'Tasks by person', by: '_by', kind: 'bar', w: 'half' }, { type: 'chart', table: t.id, title: 'Stage', by: s.id, kind: 'split', w: 'half' }] };
  } },
};
export const blankCols = () => [C('Title'), C('Status', 'select', { rep: true, options: st(['To do', 'grey'], ['Doing', 'blue'], ['Done', 'green']) }), C('Due', 'date'), C('Notes', 'long')];
