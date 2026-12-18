import { SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY } from './config.js';
import { initPlan } from './plan.js';

const $ = (sel) => document.querySelector(sel);
const DEMO = new URLSearchParams(location.search).has('demo');

const DAYS = ['จันทร์', 'อังคาร', 'พุธ', 'พฤหัสบดี', 'ศุกร์', 'เสาร์', 'อาทิตย์'];
const COLORS = ['#cdef8c', '#8cc8ef', '#efb38c', '#b9a6f0', '#ef8ca9', '#e6d48a', '#8cefc9', '#aab4bb'];

let sb = null;
let api = null;
let state = { subjects: [], classes: [], assignments: [] };
let editingClass = null;

/* ---------- helpers ---------- */

function h(tag, props = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v == null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k === 'style') el.style.cssText = v;
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'checked' || k === 'value' || k === 'selected') el[k] = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const c of kids.flat()) {
    if (c == null || c === false) continue;
    el.append(c instanceof Node ? c : String(c));
  }
  return el;
}

const toMin = (t) => { const [hh, mm] = t.split(':').map(Number); return hh * 60 + mm; };
const hm = (t) => t.slice(0, 5);
const fmtMin = (m) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
const isoDay = (d) => ((d.getDay() + 6) % 7) + 1; // Mon=1 … Sun=7
const nowMin = () => { const d = new Date(); return d.getHours() * 60 + d.getMinutes(); };
const startOfDay = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
// every day is one numbered entry in the logbook: its day of the year (1 Jan is entry 1)
const entryNo = (d = new Date()) => Math.round((startOfDay(d) - new Date(d.getFullYear(), 0, 0)) / 86400000);
const roomLabel = (room) => (room ? (room.startsWith('ห้อง') ? room : `ห้อง ${room}`) : '');
const dateInput = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const subjectOf = (id) => state.subjects.find((s) => s.id === id);

const fmtTime = new Intl.DateTimeFormat('th-TH', { hour: '2-digit', minute: '2-digit' });
const fmtShortDate = new Intl.DateTimeFormat('th-TH', { weekday: 'short', day: 'numeric', month: 'short' });

let toastTimer;
function toast(msg) {
  const el = $('#toast');
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 4000);
}

function show(view) {
  const cover = $('#view-login');
  // signing in opens the notebook: the cover swings away over the first page
  const opening = view === 'planner' && !cover.hidden && !matchMedia('(prefers-reduced-motion: reduce)').matches;
  for (const v of ['loading', 'setup', 'login', 'planner']) $(`#view-${v}`).hidden = v !== view;
  if (opening) {
    cover.hidden = false;
    cover.classList.add('is-opening');
    setTimeout(() => { cover.hidden = true; cover.classList.remove('is-opening'); }, 900);
  }
  if (view === 'login') renderCover();
}

async function guard(fn, failMsg = 'บันทึกไม่สำเร็จ') {
  try { return await fn(); }
  catch (err) { console.error(err); toast(`${failMsg}: ${err.message || 'ลองใหม่อีกครั้ง'}`); return null; }
}

/* ---------- data ---------- */

function supabaseApi(client) {
  const run = async (q) => { const { data, error } = await q; if (error) throw error; return data; };
  return {
    list: (t) => run(client.from(t).select('*').order('created_at')),
    insert: (t, row) => run(client.from(t).insert(row).select().single()),
    update: (t, id, patch) => run(client.from(t).update(patch).eq('id', id).select().single()),
    remove: (t, id) => run(client.from(t).delete().eq('id', id)),
  };
}

function demoApi() {
  const id = () => crypto.randomUUID();
  const at = (days, time) => { const d = startOfDay(new Date()); d.setDate(d.getDate() + days); const [hh, mm] = time.split(':'); d.setHours(hh, mm); return d.toISOString(); };
  const s = [
    { id: id(), name: 'ฟิสิกส์', code: 'ว30201', color: COLORS[1] },
    { id: id(), name: 'คณิตศาสตร์', code: 'ค30201', color: COLORS[0] },
    { id: id(), name: 'เคมี', code: 'ว30221', color: COLORS[2] },
    { id: id(), name: 'ภาษาอังกฤษ', code: 'อ30201', color: COLORS[3] },
    { id: id(), name: 'คอมพิวเตอร์', code: 'ว30118', color: COLORS[6] },
  ];
  const slot = (si, weekday, start, end, room) => ({ id: id(), subject_id: s[si].id, weekday, start_time: start, end_time: end, room });
  const db = {
    subjects: s,
    classes: [
      slot(1, 1, '08:30', '10:10', '421'), slot(0, 1, '10:20', '12:00', 'Lab 2'), slot(3, 1, '13:00', '13:50', '305'),
      slot(3, 2, '08:10', '08:30', 'ห้องสมุด 2'), slot(2, 2, '08:30', '10:10', 'Lab 1'), slot(4, 2, '13:00', '14:40', 'Com 3'),
      slot(1, 3, '08:30', '09:20', '421'), slot(0, 3, '09:20', '11:00', '421'), slot(3, 3, '14:00', '14:50', '305'),
      slot(2, 4, '10:20', '12:00', 'Lab 1'), slot(1, 4, '13:00', '14:40', '421'),
      slot(4, 5, '08:30', '10:10', 'Com 3'), slot(0, 5, '13:00', '14:40', 'Lab 2'),
    ],
    assignments: [
      { id: id(), title: 'แบบฝึกหัดบทที่ 3 การเคลื่อนที่แนวตรง', subject_id: s[0].id, kind: 'homework', due_at: at(-1, '23:59'), done: false },
      { id: id(), title: 'ใบงานลิมิต ข้อ 1–20', subject_id: s[1].id, kind: 'homework', due_at: at(0, '23:59'), done: false },
      { id: id(), title: 'รายงานปฏิบัติการไทเทรต', subject_id: s[2].id, kind: 'homework', due_at: at(1, '08:30'), done: false },
      { id: id(), title: 'สอบย่อยเรื่อง Present Perfect', subject_id: s[3].id, kind: 'exam', due_at: at(3, '14:00'), done: false },
      { id: id(), title: 'โปรเจกต์เว็บไซต์ส่วนตัว', subject_id: s[4].id, kind: 'homework', due_at: at(12, '23:59'), done: false },
      { id: id(), title: 'สรุปบทที่ 2 เวกเตอร์', subject_id: s[0].id, kind: 'homework', due_at: at(-3, '23:59'), done: true, done_at: at(-3, '20:00') },
    ],
  };
  const now = () => new Date().toISOString();
  return {
    list: async (t) => structuredClone(db[t]),
    insert: async (t, row) => { const r = { id: id(), created_at: now(), ...row }; db[t].push(r); return r; },
    update: async (t, rid, patch) => Object.assign(db[t].find((x) => x.id === rid), patch),
    remove: async (t, rid) => {
      db[t] = db[t].filter((x) => x.id !== rid);
      if (t === 'subjects') {
        db.classes = db.classes.filter((c) => c.subject_id !== rid);
        db.assignments.forEach((a) => { if (a.subject_id === rid) a.subject_id = null; });
      }
    },
  };
}

async function reload() {
  const [subjects, classes, assignments] = await Promise.all(['subjects', 'classes', 'assignments'].map((t) => api.list(t)));
  state = { subjects, classes, assignments };
  render();
}

/* ---------- render ---------- */

function render() {
  renderTimetable();
  renderHomework();
  renderToday();
  renderSubjectOptions();
}

function renderTimetable() {
  const el = $('#tt-grid');
  el.replaceChildren();
  const cls = state.classes;
  const days = cls.some((c) => c.weekday >= 6) ? 7 : 5;
  let start = 8 * 60;
  let end = 16 * 60;
  for (const c of cls) {
    start = Math.min(start, Math.floor(toMin(c.start_time) / 60) * 60);
    end = Math.max(end, Math.ceil(toMin(c.end_time) / 60) * 60);
  }
  const span = end - start;
  const today = isoDay(new Date());
  el.style.setProperty('--days', days);
  $('#tt-subjects').textContent = state.subjects.length;
  $('#tt-classes').textContent = cls.length;
  $('#toc-tt').textContent = cls.length ? `${cls.length} คาบ` : '';
  el.style.setProperty('--hours', span / 60);

  el.append(h('div', { class: 'tt-corner' }));
  for (let d = 1; d <= days; d++) {
    el.append(h('div', { class: `tt-day${d === today ? ' is-today' : ''}` }, DAYS[d - 1]));
  }
  const gutter = h('div', { class: 'tt-gutter', 'aria-hidden': 'true' });
  for (let m = start; m < end; m += 60) gutter.append(h('span', {}, fmtMin(m)));
  el.append(gutter);

  for (let d = 1; d <= days; d++) {
    const col = h('div', { class: `tt-col${d === today ? ' is-today' : ''}`, role: 'list', 'aria-label': `วัน${DAYS[d - 1]}` });
    const dayClasses = cls.filter((c) => c.weekday === d).sort((a, b) => toMin(a.start_time) - toMin(b.start_time));
    for (const c of dayClasses) {
      const s = subjectOf(c.subject_id);
      const top = ((toMin(c.start_time) - start) / span) * 100;
      const height = ((toMin(c.end_time) - toMin(c.start_time)) / span) * 100;
      const time = `${hm(c.start_time)}–${hm(c.end_time)}`;
      const mins = toMin(c.end_time) - toMin(c.start_time);
      const room = roomLabel(c.room);
      col.append(h('button', {
        class: `tt-block${mins < 45 ? ' is-short' : ''}`,
        type: 'button',
        role: 'listitem',
        style: `top:calc(${top}% + 1px);height:calc(${height}% - 2px);--c:${s?.color ?? COLORS[7]}`,
        'aria-label': `${s?.name ?? 'วิชา'} ${time}${room ? ` ${room}` : ''} แก้ไข`,
        onclick: () => openClassDialog(c),
      },
      h('strong', {}, s?.name ?? 'วิชา'),
      h('span', {}, room ? `${time}  ${room}` : time)));
    }
    if (d === today) {
      const n = nowMin();
      if (n >= start && n <= end) col.append(h('div', { class: 'tt-now', style: `top:${((n - start) / span) * 100}%`, 'aria-hidden': 'true' }));
    }
    el.append(col);
  }

  if (!state.subjects.length || !cls.length) {
    const first = !state.subjects.length;
    el.append(h('div', { class: 'tt-empty' },
      h('p', {}, first ? 'ยังไม่มีวิชาในตาราง' : 'ยังไม่มีคาบเรียน'),
      h('button', { class: 'btn primary', type: 'button', onclick: first ? openSubjectDialog : () => openClassDialog() },
        first ? 'เพิ่มวิชาแรก' : 'เพิ่มคาบแรก')));
  }
}

const fmtWeekday = new Intl.DateTimeFormat('th-TH', { weekday: 'long' });
const fmtEntryDate = new Intl.DateTimeFormat('th-TH', { day: 'numeric', month: 'short', year: 'numeric' });

function renderToday() {
  const now = new Date();
  const today = isoDay(now);
  const n = nowMin();
  $('#day-num').textContent = entryNo(now);
  $('#toc-entry').textContent = entryNo(now);
  $('#day-name').textContent = fmtWeekday.format(now);
  $('#today-date').textContent = fmtEntryDate.format(now);

  const classes = state.classes.filter((c) => c.weekday === today);
  const dueToday = state.assignments.filter((a) => !a.done && startOfDay(new Date(a.due_at)).getTime() === startOfDay(now).getTime());

  const sum = [];
  sum.push(classes.length ? `เรียน ${classes.length} คาบ` : 'ไม่มีคาบเรียน');
  if (dueToday.length) sum.push(`ส่งงาน ${dueToday.length} ชิ้น`);
  $('#day-sum').textContent = sum.join(' และ');

  // one timeline: classes and work due today, sorted by time, with a "now" line
  const rows = [
    ...classes.map((c) => ({ kind: 'class', at: toMin(c.start_time), end: toMin(c.end_time), c })),
    ...dueToday.map((a) => { const d = new Date(a.due_at); return { kind: 'due', at: d.getHours() * 60 + d.getMinutes(), a }; }),
  ].sort((x, y) => x.at - y.at || (x.kind === 'class' ? -1 : 1));

  const list = $('#today-list');
  list.replaceChildren();
  if (!rows.length) {
    list.append(h('li', { class: 'agenda-empty' },
      h('p', {}, today >= 6 ? 'วันหยุด ไม่มีคาบเรียนและไม่มีงานต้องส่ง' : 'วันนี้ไม่มีคาบเรียนและไม่มีงานต้องส่ง'),
      !state.classes.length && h('a', { class: 'link', href: '#timetable' }, 'ใส่ตารางเรียน')));
    return;
  }

  const nowRow = () => h('li', { class: 'agenda-now' }, h('span', { class: 'agenda-time' }, fmtMin(n)), h('span', { class: 'agenda-line' }, 'ตอนนี้'));
  let nowPlaced = false;
  let nextMarked = false;
  for (const r of rows) {
    const inside = r.kind === 'class' && n >= r.at && n < r.end;
    if (!nowPlaced && (r.at > n || inside)) {
      if (!inside) list.append(nowRow());
      nowPlaced = true;
    }
    if (r.kind === 'class') {
      const { c } = r;
      const s = subjectOf(c.subject_id);
      let status = 'later';
      let note = '';
      if (n >= r.end) status = 'past';
      else if (inside) { status = 'now'; note = `กำลังเรียน เหลือ ${r.end - n} นาที`; }
      else if (!nextMarked) { status = 'next'; nextMarked = true; if (r.at - n < 60) note = `อีก ${r.at - n} นาที`; }
      list.append(h('li', { class: `agenda-item is-class is-${status}`, style: `--c:${s?.color ?? COLORS[7]};--dur:${r.end - r.at}` },
        h('span', { class: 'agenda-time' }, hm(c.start_time), h('small', {}, hm(c.end_time))),
        h('button', { class: 'agenda-card', type: 'button', onclick: () => openClassDialog(c), 'aria-label': `${s?.name ?? 'วิชา'} แก้ไขคาบ` },
          h('strong', {}, s?.name ?? 'วิชา'),
          h('span', {}, roomLabel(c.room) || (s?.code ?? '')),
          note && h('em', {}, note))));
    } else {
      const { a } = r;
      const s = subjectOf(a.subject_id);
      const cid = `ag-${a.id}`;
      list.append(h('li', { class: `agenda-item is-due${r.at < n ? ' is-late' : ''}` },
        h('span', { class: 'agenda-time' }, fmtMin(r.at)),
        h('div', { class: 'agenda-task' },
          h('input', { type: 'checkbox', class: 'tick', id: cid, onchange: (e) => toggleDone(a, e.target.checked) }),
          h('label', { for: cid },
            h('span', { class: 'agenda-kind' }, a.kind === 'exam' ? 'สอบ' : 'ส่ง'),
            h('strong', {}, a.title),
            s && h('span', { class: 'chip', style: `--c:${s.color}` }, s.name)))));
    }
  }
  if (!nowPlaced) list.append(nowRow());

  // the coming week: overdue plus work due in the next 7 days (today is on the timeline)
  const week = $('#week-list');
  week.replaceChildren();
  const t0 = startOfDay(now).getTime();
  const soon = state.assignments
    .filter((a) => {
      if (a.done) return false;
      const d = new Date(a.due_at);
      const days = (startOfDay(d).getTime() - t0) / 86400000;
      return (d < now && days < 0) || (days >= 1 && days <= 7);
    })
    .sort((x, y) => new Date(x.due_at) - new Date(y.due_at));
  if (soon.length) week.append(h('ul', {}, soon.map((a) => homeworkItem(a, 'wk'))));
  else week.append(h('p', { class: 'empty' }, 'ไม่มีงานต้องส่งในสัปดาห์นี้'));
}

/* ---------- modules (notebook index tabs) ---------- */

const MODULES = ['plan', 'today', 'timetable', 'homework'];

function route() {
  const want = location.hash.slice(1);
  const mod = MODULES.includes(want) ? want : 'today';
  for (const sec of document.querySelectorAll('[data-module]')) sec.hidden = sec.dataset.module !== mod;
  for (const tab of document.querySelectorAll('[data-tab]')) {
    if (tab.dataset.tab === mod) tab.setAttribute('aria-current', 'page');
    else tab.removeAttribute('aria-current');
  }
}

function dueLabel(due) {
  const now = new Date();
  const days = Math.round((startOfDay(due) - startOfDay(now)) / 86400000);
  const time = fmtTime.format(due);
  if (due < now) {
    const late = Math.max(1, Math.round((now - due) / 86400000));
    return { text: days === 0 ? `เลยเวลา ${time}` : `เลยกำหนด ${late} วัน`, tone: 'late' };
  }
  if (days === 0) return { text: `วันนี้ ${time}`, tone: 'soon' };
  if (days === 1) return { text: `พรุ่งนี้ ${time}`, tone: 'soon' };
  if (days < 7) return { text: `${fmtShortDate.format(due)} (อีก ${days} วัน)`, tone: '' };
  return { text: fmtShortDate.format(due), tone: '' };
}

function homeworkItem(a, prefix = 'hw') {
  const s = subjectOf(a.subject_id);
  const due = new Date(a.due_at);
  const label = dueLabel(due);
  const cid = `${prefix}-${a.id}`;
  return h('li', { class: `hw-item${a.done ? ' is-done' : ''}` },
    h('input', { type: 'checkbox', class: 'tick', id: cid, checked: a.done, onchange: (e) => toggleDone(a, e.target.checked) }),
    h('label', { for: cid, class: 'hw-copy' },
      h('span', { class: 'hw-title' }, a.title),
      h('span', { class: 'hw-meta' },
        a.kind === 'exam' && h('span', { class: 'badge' }, 'สอบ'),
        s && h('span', { class: 'chip', style: `--c:${s.color}` }, s.name),
        !a.done && h('span', { class: `due ${label.tone}` }, label.text))),
    h('button', { class: 'icon-btn', type: 'button', 'aria-label': `ลบ ${a.title}`, onclick: () => removeAssignment(a) },
      h('span', { class: 'icon-x', 'aria-hidden': 'true' })));
}

function renderHomework() {
  const wrap = $('#hw-list');
  wrap.replaceChildren();
  const open = state.assignments.filter((a) => !a.done).sort((a, b) => new Date(a.due_at) - new Date(b.due_at));
  const done = state.assignments.filter((a) => a.done).sort((a, b) => new Date(b.done_at ?? b.due_at) - new Date(a.done_at ?? a.due_at));
  $('#hw-count').textContent = open.length || '';
  $('#hw-count').setAttribute('aria-label', open.length ? `ค้าง ${open.length} ชิ้น` : '');

  const today = startOfDay(new Date());
  $('#hw-open').textContent = open.length;
  $('#hw-week').textContent = open.filter((a) => (startOfDay(new Date(a.due_at)) - today) / 86400000 < 7).length;
  const groups = [
    ['เลยกำหนด', (d) => d < new Date()],
    ['วันนี้', (d) => startOfDay(d).getTime() === today.getTime()],
    ['พรุ่งนี้', (d) => (startOfDay(d) - today) / 86400000 === 1],
    ['ภายใน 7 วัน', (d) => (startOfDay(d) - today) / 86400000 < 7],
    ['หลังจากนั้น', () => true],
  ];
  const rest = [...open];
  for (const [title, test] of groups) {
    const items = rest.filter((a) => test(new Date(a.due_at)));
    if (!items.length) continue;
    items.forEach((a) => rest.splice(rest.indexOf(a), 1));
    wrap.append(h('section', { class: `hw-group${title === 'เลยกำหนด' ? ' is-late' : ''}` },
      h('h3', {}, title),
      h('ul', {}, items.map(homeworkItem))));
  }
  if (!open.length) wrap.append(h('p', { class: 'empty' }, 'ไม่มีงานค้าง'));
  if (done.length) {
    wrap.append(h('details', { class: 'hw-done' },
      h('summary', {}, `ทำเสร็จแล้ว (${done.length})`),
      h('ul', {}, done.slice(0, 15).map(homeworkItem))));
  }
}

function renderSubjectOptions() {
  const hw = $('#hw-subject');
  const keep = hw.value;
  hw.replaceChildren(h('option', { value: '' }, 'ไม่ระบุวิชา'), ...state.subjects.map((s) => h('option', { value: s.id }, s.name)));
  hw.value = state.subjects.some((s) => s.id === keep) ? keep : '';
  $('#class-subject').replaceChildren(...state.subjects.map((s) => h('option', { value: s.id }, s.code ? `${s.name} (${s.code})` : s.name)));

  const list = $('#subject-list');
  list.replaceChildren();
  if (!state.subjects.length) list.append(h('li', { class: 'empty' }, 'ยังไม่มีวิชา'));
  for (const s of state.subjects) {
    const count = state.classes.filter((c) => c.subject_id === s.id).length;
    list.append(h('li', { class: 'subject-row', style: `--c:${s.color}` },
      h('span', { class: 'swatch-dot', 'aria-hidden': 'true' }),
      h('span', { class: 'subject-name' }, s.name, s.code && h('span', { class: 'muted' }, ` ${s.code}`)),
      h('span', { class: 'muted small' }, `${count} คาบ/สัปดาห์`),
      h('button', { class: 'icon-btn', type: 'button', 'aria-label': `ลบวิชา ${s.name}`, onclick: () => removeSubject(s) },
        h('span', { class: 'icon-x', 'aria-hidden': 'true' }))));
  }
}

/* ---------- actions ---------- */

async function toggleDone(a, done) {
  await guard(async () => {
    await api.update('assignments', a.id, { done, done_at: done ? new Date().toISOString() : null });
    await reload();
  });
}

async function removeAssignment(a) {
  if (!confirm(`ลบ "${a.title}" ?`)) return;
  await guard(async () => { await api.remove('assignments', a.id); await reload(); }, 'ลบไม่สำเร็จ');
}

async function removeSubject(s) {
  const count = state.classes.filter((c) => c.subject_id === s.id).length;
  const msg = count ? `ลบวิชา "${s.name}" และคาบเรียนของวิชานี้ ${count} คาบ?` : `ลบวิชา "${s.name}"?`;
  if (!confirm(msg)) return;
  await guard(async () => { await api.remove('subjects', s.id); await reload(); }, 'ลบไม่สำเร็จ');
}

function openClassDialog(c = null) {
  if (!state.subjects.length) { openSubjectDialog(); return; }
  editingClass = c;
  const f = $('#class-form');
  $('#class-dialog-title').textContent = c ? 'แก้ไขคาบเรียน' : 'เพิ่มคาบเรียน';
  $('#class-delete').hidden = !c;
  $('#class-error').textContent = '';
  f.subject_id.value = c?.subject_id ?? state.subjects[0].id;
  f.weekday.value = c?.weekday ?? Math.min(isoDay(new Date()), 5);
  f.start_time.value = c ? hm(c.start_time) : '08:30';
  f.end_time.value = c ? hm(c.end_time) : '09:20';
  f.room.value = c?.room ?? '';
  $('#class-dialog').showModal();
}

function openSubjectDialog() {
  $('#subject-error').textContent = '';
  $('#subject-dialog').showModal();
  $('#subject-form').name.focus();
}

function bindEvents() {
  $('#class-weekday').replaceChildren(...DAYS.map((d, i) => h('option', { value: i + 1 }, d)));
  $('#swatches').append(...COLORS.map((c, i) => h('label', { class: 'swatch', style: `--c:${c}` },
    h('input', { type: 'radio', name: 'color', value: c, checked: i === 0 }),
    h('span', { class: 'sr-only' }, `สีที่ ${i + 1}`))));

  for (const btn of document.querySelectorAll('[data-close]')) btn.addEventListener('click', () => btn.closest('dialog').close());
  $('#add-class').addEventListener('click', () => openClassDialog());
  $('#manage-subjects').addEventListener('click', openSubjectDialog);

  $('#class-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = e.target;
    if (toMin(f.end_time.value) <= toMin(f.start_time.value)) {
      $('#class-error').textContent = 'เวลาจบต้องหลังเวลาเริ่ม';
      return;
    }
    const row = {
      subject_id: f.subject_id.value,
      weekday: Number(f.weekday.value),
      start_time: f.start_time.value,
      end_time: f.end_time.value,
      room: f.room.value.trim() || null,
    };
    const ok = await guard(async () => {
      if (editingClass) await api.update('classes', editingClass.id, row);
      else await api.insert('classes', row);
      await reload();
      return true;
    });
    if (ok) $('#class-dialog').close();
  });

  $('#class-delete').addEventListener('click', async () => {
    if (!editingClass || !confirm('ลบคาบเรียนนี้?')) return;
    const ok = await guard(async () => { await api.remove('classes', editingClass.id); await reload(); return true; }, 'ลบไม่สำเร็จ');
    if (ok) $('#class-dialog').close();
  });

  $('#subject-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = e.target;
    const name = f.name.value.trim();
    if (!name) { $('#subject-error').textContent = 'ใส่ชื่อวิชาก่อน'; return; }
    const ok = await guard(async () => {
      await api.insert('subjects', { name, code: f.code.value.trim() || null, color: f.color.value });
      await reload();
      return true;
    });
    if (ok) {
      const nextColor = COLORS[state.subjects.length % COLORS.length];
      f.reset();
      f.querySelector(`input[value="${nextColor}"]`).checked = true;
      $('#subject-error').textContent = '';
      f.name.focus();
    }
  });

  $('#hw-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = e.target;
    const title = f.title.value.trim();
    if (!title) { f.title.focus(); return; }
    const row = {
      title,
      subject_id: f.subject_id.value || null,
      kind: f.kind.value,
      due_at: new Date(`${f.due_date.value}T${f.due_time.value}`).toISOString(),
      done: false,
    };
    const ok = await guard(async () => { await api.insert('assignments', row); await reload(); return true; });
    if (ok) { f.title.value = ''; f.title.focus(); }
  });

  $('#sign-out').addEventListener('click', async () => {
    if (DEMO) { location.href = location.pathname; return; }
    await sb.auth.signOut();
  });

  $('#login-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = e.target;
    const err = $('#login-error');
    const go = f.querySelector('.go');
    const group = $('#login-group');
    const fail = (msg) => {
      err.textContent = msg;
      group.classList.remove('shake');
      void group.offsetWidth; // restart the shake
      group.classList.add('shake');
    };
    err.textContent = '';
    if (!f.email.value.trim() || !f.password.value) { fail('ใส่อีเมลและรหัสผ่าน'); return; }
    if (!sb) { fail('ยังเชื่อมต่อไม่ได้ ลองรีเฟรชหน้านี้'); return; }
    go.setAttribute('aria-busy', 'true');
    const { error } = await sb.auth.signInWithPassword({ email: f.email.value.trim(), password: f.password.value });
    go.removeAttribute('aria-busy');
    if (error) fail(error.message.includes('Email not confirmed')
      ? 'ยังไม่ได้ยืนยันอีเมล เปิดลิงก์ในอีเมลก่อน'
      : 'อีเมลหรือรหัสผ่านไม่ถูกต้อง');
  });
  $('#login-group').addEventListener('animationend', (e) => e.currentTarget.classList.remove('shake'));

  $('#sign-up').addEventListener('click', async () => {
    const f = $('#login-form');
    const err = $('#login-error');
    if (!f.email.checkValidity() || f.password.value.length < 8) {
      err.textContent = 'ใส่อีเมล และรหัสผ่านอย่างน้อย 8 ตัว แล้วกดสร้างบัญชีอีกครั้ง';
      return;
    }
    const { data, error } = await sb.auth.signUp({
      email: f.email.value.trim(),
      password: f.password.value,
      options: { emailRedirectTo: location.origin + location.pathname },
    });
    if (error) err.textContent = `สร้างบัญชีไม่สำเร็จ: ${error.message}`;
    else if (!data.session) err.textContent = 'ส่งอีเมลยืนยันแล้ว เปิดลิงก์ในอีเมลแล้วกลับมาเข้าสู่ระบบ';
  });
}

/* ---------- sign-in: the notebook cover ---------- */

function renderCover() {
  const view = $('#view-login');
  if (!view || view.hidden) return;
  const now = new Date();
  $('#cl-entry').textContent = entryNo(now);
  $('#cl-stamp').textContent = fmtEntryDate.format(now);
}

/* ---------- boot ---------- */

async function enterPlanner(name) {
  $('#account').hidden = false;
  $('#account-name').textContent = name;
  const due = $('#hw-form').due_date;
  if (!due.value) { const t = new Date(); t.setDate(t.getDate() + 1); due.value = dateInput(t); }
  show('planner');
  await guard(reload, 'โหลดข้อมูลไม่สำเร็จ');
}

async function boot() {
  bindEvents();
  initPlan({ toast, demo: DEMO });
  route();
  window.addEventListener('hashchange', () => { route(); window.scrollTo(0, 0); });
  setInterval(() => { renderTimetable(); renderToday(); }, 60_000);
  setInterval(renderCover, 60_000);

  if (DEMO) {
    api = demoApi();
    $('#demo-note').hidden = false;
    $('#sign-out').textContent = 'ออกจากโหมดตัวอย่าง';
    await enterPlanner('ข้อมูลตัวอย่าง');
    return;
  }
  if (!SUPABASE_URL || !SUPABASE_PUBLISHABLE_KEY) { show('setup'); return; }

  const { createClient } = await import('https://esm.sh/@supabase/supabase-js@2');
  sb = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);
  api = supabaseApi(sb);

  let current; // undefined until the first auth event
  sb.auth.onAuthStateChange((_event, session) => {
    const uid = session?.user?.id ?? null;
    if (uid === current) return;
    current = uid;
    if (session) setTimeout(() => enterPlanner(session.user.email), 0);
    else { $('#account').hidden = true; show('login'); }
  });
}

boot();
