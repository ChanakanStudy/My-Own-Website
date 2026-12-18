/*
  วันนี้ต้องทำอะไร: the day plan.
  Lives only in this browser (localStorage), separate from Supabase,
  so it works the moment the page opens and survives closing the tab.

  data = {
    v: 1,
    template: [block],                 // the usual day, copied into any day without its own
    days: { 'YYYY-MM-DD': { blocks?: [block], top3: [str, str, str] } },
    tasks: [task],
  }
  block = { id, start: 'HH:MM', end: 'HH:MM', title, cat }
  task  = { id, title, cat, day: 'YYYY-MM-DD', time: 'HH:MM' | '', due: 'YYYY-MM-DD' | '', done, from? }
*/

export const CATS = [
  { id: 'study', name: 'เรียน', color: '#8cc8ef' },
  { id: 'toi', name: 'สอวน. TOI', color: '#b9a6f0' },
  { id: 'school', name: 'งานโรงเรียน', color: '#e6d48a' },
  { id: 'camp', name: 'เสื้อค่าย', color: '#8cefc9' },
  { id: 'me', name: 'ส่วนตัว', color: '#ef8ca9' },
];

const DEFAULT_BLOCKS = [
  ['10:00', '11:25', 'TOI23', 'toi'],
  ['11:25', '11:35', 'พัก', 'me'],
  ['11:35', '13:00', 'เคลียร์งาน', 'school'],
  ['13:00', '13:45', 'กินข้าว + ตามฟอร์มเสื้อค่าย', 'camp'],
  ['13:45', '15:10', 'O-NET', 'study'],
  ['15:10', '15:20', 'พัก', 'me'],
  ['15:20', '16:00', 'TPAT3 หรือ TGAT', 'study'],
];

/* ---------- small helpers ---------- */

const $ = (sel) => document.querySelector(sel);

function h(tag, props = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v == null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k === 'style') el.style.cssText = v;
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'checked' || k === 'value') el[k] = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const c of kids.flat()) {
    if (c == null || c === false) continue;
    el.append(c instanceof Node ? c : String(c));
  }
  return el;
}

const svg = (d) => {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  s.setAttribute('viewBox', '0 0 24 24');
  s.setAttribute('class', 'icon');
  s.setAttribute('aria-hidden', 'true');
  const p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  p.setAttribute('d', d);
  s.append(p);
  return s;
};
const ICON_EDIT = 'M4 20h4L19 9l-4-4L4 16v4zM14 6l4 4';
const ICON_NEXT = 'M5 12h12M13 7l5 5-5 5';

const pad = (n) => String(n).padStart(2, '0');
const keyOf = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const fromKey = (k) => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); };
const addDays = (k, n) => { const d = fromKey(k); d.setDate(d.getDate() + n); return keyOf(d); };
const todayKey = () => keyOf(new Date());
const toMin = (t) => { const [hh, mm] = t.split(':').map(Number); return hh * 60 + mm; };
const nowMin = () => { const d = new Date(); return d.getHours() * 60 + d.getMinutes(); };
const uid = () => (crypto.randomUUID ? crypto.randomUUID() : `${Date.now().toString(36)}${Math.random().toString(36).slice(2)}`);
const catOf = (id) => CATS.find((c) => c.id === id) ?? CATS[4];
const byStart = (a, b) => toMin(a.start) - toMin(b.start) || toMin(a.end) - toMin(b.end);

const fmtDate = new Intl.DateTimeFormat('th-TH', { day: 'numeric', month: 'short', year: 'numeric' });
const fmtShort = new Intl.DateTimeFormat('th-TH', { day: 'numeric', month: 'short' });
const fmtWeekday = new Intl.DateTimeFormat('th-TH', { weekday: 'long' });

function fmtDur(m) {
  if (m < 60) return `${m} นาที`;
  const hh = Math.floor(m / 60);
  return m % 60 ? `${hh} ชม. ${m % 60} นาที` : `${hh} ชม.`;
}

function dayName(k) {
  const diff = Math.round((fromKey(k) - fromKey(todayKey())) / 86400000);
  if (diff === 0) return 'วันนี้';
  if (diff === 1) return 'พรุ่งนี้';
  if (diff === -1) return 'เมื่อวาน';
  return `วัน${fmtWeekday.format(fromKey(k)).replace(/^วัน/, '')}`;
}

/* ---------- module ---------- */

export function initPlan({ toast = () => {}, demo = false } = {}) {
  const KEY = demo ? 'everyday.plan.demo' : 'everyday.plan.v1';
  let data = load();
  let viewKey = todayKey();
  let followToday = true; // keep showing today after midnight
  let editingTask = null;
  let editingBlock = null;

  function fresh() {
    return {
      v: 1,
      template: DEFAULT_BLOCKS.map(([start, end, title, cat]) => ({ id: uid(), start, end, title, cat })),
      days: {},
      tasks: [],
    };
  }

  function load() {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) {
        const d = JSON.parse(raw);
        if (d && d.v === 1 && Array.isArray(d.template) && Array.isArray(d.tasks)) return { days: {}, ...d };
      }
    } catch { /* unreadable: start fresh */ }
    const d = fresh();
    if (demo) seedDemo(d);
    return d;
  }

  function seedDemo(d) {
    const t = todayKey();
    d.days[t] = { top3: ['ทำ TOI23 ให้ได้ 2 ข้อ', 'ตามฟอร์มเสื้อค่ายให้ครบ', 'O-NET ภาษาอังกฤษ 1 ชุด'] };
    d.tasks.push(
      { id: uid(), title: 'อ่านเฉลย TOI22 ข้อ 3', cat: 'toi', day: t, time: '10:00', due: '', done: true },
      { id: uid(), title: 'เขียนโค้ด TOI23 ข้อ 1', cat: 'toi', day: t, time: '10:30', due: '', done: false },
      { id: uid(), title: 'ส่งรายงานเคมี', cat: 'school', day: t, time: '12:00', due: t, done: false },
      { id: uid(), title: 'เช็กรายชื่อสั่งเสื้อค่าย', cat: 'camp', day: t, time: '13:00', due: addDays(t, 2), done: false },
      { id: uid(), title: 'ข้อสอบ O-NET อังกฤษ ปี 66', cat: 'study', day: t, time: '13:45', due: '', done: false },
      { id: uid(), title: 'ซื้อสมุดใหม่', cat: 'me', day: addDays(t, -1), time: '', due: '', done: false },
    );
  }

  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(data)); }
    catch { toast('บันทึกในเบราว์เซอร์ไม่ได้ พื้นที่อาจเต็ม หรือเปิดโหมดส่วนตัวอยู่'); }
  }

  const dayOf = (k) => data.days[k] ?? { top3: ['', '', ''] };
  const blocksOf = (k) => data.days[k]?.blocks ?? data.template;
  const tasksOf = (k) => data.tasks.filter((t) => t.day === k);
  function ownDay(k) {
    const d = data.days[k] ?? (data.days[k] = { top3: ['', '', ''] });
    if (!d.top3) d.top3 = ['', '', ''];
    return d;
  }
  // editing the schedule of one day gives that day its own copy
  function ownBlocks(k) {
    const d = ownDay(k);
    if (!d.blocks) d.blocks = data.template.map((b) => ({ ...b, id: uid() }));
    return d.blocks;
  }

  /* ---------- render ---------- */

  function render() {
    if (followToday) viewKey = todayKey();
    const isToday = viewKey === todayKey();
    const tasks = tasksOf(viewKey);
    const done = tasks.filter((t) => t.done).length;

    $('#plan-date').textContent = fmtDate.format(fromKey(viewKey));
    $('#plan-done').textContent = tasks.length ? `${done}/${tasks.length}` : '0';
    $('#plan-day-label').textContent = isToday
      ? `วันนี้ ${fmtWeekday.format(fromKey(viewKey))}`
      : `${dayName(viewKey)} ${fmtShort.format(fromKey(viewKey))}`;
    $('#plan-today').hidden = isToday;
    const todays = tasksOf(todayKey());
    $('#toc-plan').textContent = todays.length ? `${todays.filter((t) => t.done).length}/${todays.length}` : '';

    renderCarry(isToday);
    renderTop3();
    renderNow(isToday);
    renderSchedule(isToday);
    renderTasks(tasks, done);
  }

  function renderCarry(isToday) {
    const el = $('#plan-carry');
    const left = data.tasks.filter((t) => !t.done && t.day < todayKey());
    el.hidden = !isToday || !left.length;
    if (el.hidden) return;
    el.replaceChildren(
      h('span', {}, `มีงานค้างจากวันก่อน ${left.length} งาน`),
      h('button', { class: 'btn', type: 'button', onclick: () => moveTasks(left, todayKey()) }, 'ย้ายมาวันนี้'),
    );
  }

  function renderTop3() {
    const top3 = dayOf(viewKey).top3 ?? ['', '', ''];
    document.querySelectorAll('#plan-top3 input').forEach((input, i) => {
      if (input !== document.activeElement || input.dataset.day !== viewKey) input.value = top3[i] ?? '';
      input.dataset.day = viewKey;
    });
  }

  function renderNow(isToday) {
    const el = $('#plan-now');
    el.hidden = !isToday;
    if (!isToday) return;
    const n = nowMin();
    const blocks = [...blocksOf(viewKey)].sort(byStart);
    const cur = blocks.find((b) => toMin(b.start) <= n && n < toMin(b.end));
    const next = blocks.find((b) => b !== cur && toMin(b.start) >= (cur ? toMin(cur.end) : n));

    const kids = [];
    if (cur) {
      const total = toMin(cur.end) - toMin(cur.start);
      const left = toMin(cur.end) - n;
      const c = catOf(cur.cat);
      kids.push(
        h('div', { class: 'now-head' }, h('span', { class: 'now-label' }, 'ตอนนี้'), h('span', { class: 'now-left' }, `เหลือ ${fmtDur(left)}`)),
        h('p', { class: 'now-title' }, cur.title),
        h('p', { class: 'now-meta' }, h('span', { class: 'num' }, `${cur.start}–${cur.end}`), h('span', { class: 'chip', style: `--c:${c.color}` }, c.name)),
        h('div', { class: 'now-bar', 'aria-hidden': 'true' }, h('span', { style: `inline-size:${((total - left) / total) * 100}%` })),
      );
    } else {
      const msg = !blocks.length ? 'ยังไม่มีตารางเวลา'
        : next && n < toMin(blocks[0].start) ? 'ยังไม่ถึงเวลาเริ่มตาราง'
        : next ? 'ช่วงว่าง' : 'ตารางวันนี้จบแล้ว';
      kids.push(h('div', { class: 'now-head' }, h('span', { class: 'now-label' }, 'ตอนนี้')), h('p', { class: 'now-title is-quiet' }, msg));
    }
    if (next) {
      kids.push(h('p', { class: 'now-next' },
        h('span', { class: 'now-next-label' }, 'ถัดไป'),
        h('span', { class: 'num' }, next.start),
        h('strong', {}, next.title),
        h('span', { class: 'now-in' }, `อีก ${fmtDur(toMin(next.start) - n)}`)));
    }
    el.replaceChildren(...kids);
  }

  function renderSchedule(isToday) {
    const list = $('#plan-sched');
    const own = !!data.days[viewKey]?.blocks;
    const blocks = [...blocksOf(viewKey)].sort(byStart);
    const n = nowMin();
    $('#plan-sched-note').textContent = own ? `แก้เฉพาะ${dayName(viewKey)}` : 'ตารางประจำ';
    $('#plan-set-template').hidden = !own;
    $('#plan-use-template').hidden = !own;
    list.replaceChildren();
    if (!blocks.length) list.append(h('li', { class: 'empty' }, 'ยังไม่มีช่วงเวลา'));
    for (const b of blocks) {
      const c = catOf(b.cat);
      const mins = toMin(b.end) - toMin(b.start);
      let status = '';
      if (isToday) {
        if (n >= toMin(b.end)) status = ' is-past';
        else if (n >= toMin(b.start)) status = ' is-now';
      }
      list.append(h('li', { class: `sched-item${status}${mins <= 15 ? ' is-brief' : ''}`, style: `--c:${c.color}` },
        h('span', { class: 'sched-time num' }, b.start, h('small', {}, b.end)),
        h('button', { class: 'sched-card', type: 'button', 'aria-label': `${b.start} ถึง ${b.end} ${b.title} แก้ไข`, onclick: () => openBlock(b) },
          h('strong', {}, b.title),
          h('span', { class: 'chip', style: `--c:${c.color}` }, c.name),
          status === ' is-now' && h('em', {}, 'ตอนนี้'))));
    }
  }

  function dueText(t) {
    if (!t.due) return null;
    const diff = Math.round((fromKey(t.due) - fromKey(todayKey())) / 86400000);
    if (t.done) return { text: `ส่ง ${fmtShort.format(fromKey(t.due))}`, tone: '' };
    if (diff < 0) return { text: `เลยกำหนดส่ง ${fmtShort.format(fromKey(t.due))}`, tone: 'late' };
    if (diff === 0) return { text: 'ส่งวันนี้', tone: 'late' };
    if (diff === 1) return { text: 'ส่งพรุ่งนี้', tone: 'soon' };
    return { text: `ส่ง ${fmtShort.format(fromKey(t.due))}`, tone: '' };
  }

  function renderTasks(tasks, done) {
    const pct = tasks.length ? Math.round((done / tasks.length) * 100) : 0;
    const meter = $('#plan-meter');
    meter.setAttribute('aria-valuenow', pct);
    meter.setAttribute('aria-valuetext', `เสร็จ ${done} จาก ${tasks.length}`);
    meter.firstElementChild.style.inlineSize = `${pct}%`;
    meter.classList.toggle('is-full', tasks.length > 0 && done === tasks.length);
    $('#plan-meter-text').textContent = !tasks.length ? 'ยังไม่มีกิจกรรม'
      : done === tasks.length ? `เสร็จครบ ${tasks.length} อย่างแล้ว`
      : `เสร็จ ${done} จาก ${tasks.length} อย่าง`;
    $('#plan-meter-pct').textContent = `${pct}%`;

    const list = $('#plan-tasks');
    list.replaceChildren();
    const sorted = [...tasks].sort((a, b) =>
      (a.done - b.done) || ((a.time || '99:99') < (b.time || '99:99') ? -1 : (a.time || '99:99') > (b.time || '99:99') ? 1 : 0));
    const nextLabel = viewKey === todayKey() ? 'ย้ายไปพรุ่งนี้' : 'ย้ายไปวันถัดไป';
    if (!tasks.length) {
      list.append(h('li', { class: 'task-empty' },
        h('p', {}, 'ยังไม่มีกิจกรรมของวันนี้'),
        h('button', { class: 'btn', type: 'button', onclick: () => openTask() }, 'เพิ่มกิจกรรมแรก')));
    }
    for (const t of sorted) {
      const c = catOf(t.cat);
      const due = dueText(t);
      const id = `pt-${t.id}`;
      list.append(h('li', { class: `task${t.done ? ' is-done' : ''}` },
        h('input', { type: 'checkbox', class: 'tick', id, checked: t.done, onchange: (e) => toggleTask(t, e.target.checked, id) }),
        h('label', { for: id, class: 'task-copy' },
          h('span', { class: 'task-title' }, t.title),
          h('span', { class: 'task-meta' },
            h('span', { class: 'chip', style: `--c:${c.color}` }, c.name),
            t.time && h('span', { class: 'num' }, t.time),
            due && h('span', { class: `due ${due.tone}` }, due.text),
            t.from && !t.done && h('span', { class: 'carried' }, `ยกมาจาก ${fmtShort.format(fromKey(t.from))}`))),
        h('div', { class: 'task-tools' },
          !t.done && h('button', { class: 'tool', type: 'button', 'aria-label': `${nextLabel}: ${t.title}`, title: nextLabel, onclick: () => moveTasks([t], addDays(t.day, 1)) },
            svg(ICON_NEXT), h('span', { class: 'tool-text' }, viewKey === todayKey() ? 'พรุ่งนี้' : 'วันถัดไป')),
          h('button', { class: 'tool', type: 'button', 'aria-label': `แก้ไข ${t.title}`, title: 'แก้ไข', onclick: () => openTask(t) }, svg(ICON_EDIT)))));
    }
    const open = tasks.filter((t) => !t.done);
    const all = $('#plan-move-all');
    all.hidden = open.length < 2;
    all.textContent = `${nextLabel}ทั้งหมดที่ยังไม่เสร็จ (${open.length})`;
  }

  /* ---------- actions ---------- */

  function toggleTask(t, done, focusId) {
    t.done = done;
    save(); render();
    document.getElementById(focusId)?.focus();
  }

  function moveTasks(tasks, toKey) {
    for (const t of tasks) { if (!t.from) t.from = t.day; t.day = toKey; if (t.from === toKey) delete t.from; }
    save(); render();
    toast(`ย้าย ${tasks.length} งานไป${dayName(toKey)} ${fmtShort.format(fromKey(toKey))} แล้ว`);
  }

  function catPicker(name, value) {
    const box = $(`#${name}-cats`);
    box.querySelectorAll('label').forEach((l) => l.remove());
    box.append(...CATS.map((c) => h('label', { style: `--c:${c.color}` },
      h('input', { type: 'radio', name: 'cat', value: c.id, checked: c.id === value }),
      h('span', {}, c.name))));
  }

  function openTask(t = null) {
    editingTask = t;
    const f = $('#plan-task-form');
    $('#plan-task-title').textContent = t ? 'แก้ไขกิจกรรม' : 'เพิ่มกิจกรรม';
    $('#plan-task-delete').hidden = !t;
    $('#plan-task-error').textContent = '';
    f.title.value = t?.title ?? '';
    f.day.value = t?.day ?? viewKey;
    f.time.value = t?.time ?? '';
    f.due.value = t?.due ?? '';
    catPicker('plan-task', t?.cat ?? 'study');
    $('#plan-task-dialog').showModal();
    if (!t) f.title.focus();
  }

  function openBlock(b = null) {
    editingBlock = b;
    const f = $('#plan-block-form');
    $('#plan-block-title').textContent = b ? 'แก้ไขช่วงเวลา' : 'เพิ่มช่วงเวลา';
    $('#plan-block-delete').hidden = !b;
    $('#plan-block-error').textContent = '';
    const last = [...blocksOf(viewKey)].sort(byStart).at(-1);
    f.title.value = b?.title ?? '';
    f.start.value = b?.start ?? last?.end ?? '09:00';
    f.end.value = b?.end ?? '';
    catPicker('plan-block', b?.cat ?? 'study');
    $('#plan-block-dialog').showModal();
    if (!b) f.title.focus();
  }

  // find the block by id in the day's own copy (the template copy gets new ids)
  function blockIndex(blocks, b) {
    const i = blocks.findIndex((x) => x.id === b.id);
    if (i >= 0) return i;
    return blocks.findIndex((x) => x.start === b.start && x.end === b.end && x.title === b.title);
  }

  function bind() {
    // three lines for the three things that matter most
    const ol = $('#plan-top3');
    ol.replaceChildren(...[0, 1, 2].map((i) => h('li', {},
      h('span', { class: 'top3-n num', 'aria-hidden': 'true' }, i + 1),
      h('label', { class: 'sr-only', for: `plan-top-${i}` }, `เรื่องสำคัญที่ ${i + 1}`),
      h('input', {
        id: `plan-top-${i}`, maxlength: '120', autocomplete: 'off', enterkeyhint: i < 2 ? 'next' : 'done',
        placeholder: ['สำคัญที่สุด', 'รองลงมา', 'อันดับสาม'][i],
        oninput: (e) => {
          const d = ownDay(e.target.dataset.day || viewKey);
          d.top3[i] = e.target.value;
          save();
        },
        onkeydown: (e) => {
          if (e.key !== 'Enter') return;
          e.preventDefault();
          if (i < 2) $(`#plan-top-${i + 1}`).focus(); else e.target.blur();
        },
      }))));

    const go = (n) => { viewKey = addDays(viewKey, n); followToday = viewKey === todayKey(); render(); };
    $('#plan-prev').addEventListener('click', () => go(-1));
    $('#plan-next').addEventListener('click', () => go(1));
    $('#plan-today').addEventListener('click', () => { followToday = true; render(); });

    $('#plan-add-task').addEventListener('click', () => openTask());
    $('#plan-add-block').addEventListener('click', () => openBlock());
    $('#plan-move-all').addEventListener('click', () => {
      moveTasks(tasksOf(viewKey).filter((t) => !t.done), addDays(viewKey, 1));
    });
    $('#plan-set-template').addEventListener('click', () => {
      if (!confirm(`ใช้ตารางของ${dayName(viewKey)}เป็นตารางประจำทุกวัน?`)) return;
      data.template = blocksOf(viewKey).map((b) => ({ ...b, id: uid() }));
      delete data.days[viewKey].blocks;
      save(); render();
      toast('ตั้งเป็นตารางประจำแล้ว');
    });
    $('#plan-use-template').addEventListener('click', () => {
      if (!confirm(`ทิ้งตารางที่แก้ของ${dayName(viewKey)} แล้วกลับไปใช้ตารางประจำ?`)) return;
      delete data.days[viewKey].blocks;
      save(); render();
    });

    $('#plan-task-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const f = e.target;
      const title = f.title.value.trim();
      if (!title) { $('#plan-task-error').textContent = 'ใส่ชื่อกิจกรรมก่อน'; f.title.focus(); return; }
      const row = { title, cat: f.cat.value || 'study', day: f.day.value || viewKey, time: f.time.value, due: f.due.value };
      if (editingTask) Object.assign(editingTask, row);
      else data.tasks.push({ id: uid(), done: false, ...row });
      save(); render();
      $('#plan-task-dialog').close();
      if (row.day !== viewKey) toast(`บันทึกไว้ที่${dayName(row.day)} ${fmtShort.format(fromKey(row.day))}`);
    });
    $('#plan-task-delete').addEventListener('click', () => {
      if (!editingTask || !confirm(`ลบ "${editingTask.title}"?`)) return;
      data.tasks = data.tasks.filter((t) => t !== editingTask);
      save(); render();
      $('#plan-task-dialog').close();
    });

    $('#plan-block-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const f = e.target;
      const title = f.title.value.trim();
      const err = $('#plan-block-error');
      if (!title) { err.textContent = 'ใส่ชื่อช่วงเวลาก่อน'; f.title.focus(); return; }
      if (!f.start.value || !f.end.value) { err.textContent = 'ใส่เวลาเริ่มและเวลาจบ'; return; }
      if (toMin(f.end.value) <= toMin(f.start.value)) { err.textContent = 'เวลาจบต้องหลังเวลาเริ่ม'; return; }
      const row = { title, start: f.start.value, end: f.end.value, cat: f.cat.value || 'study' };
      const blocks = ownBlocks(viewKey);
      const i = editingBlock ? blockIndex(blocks, editingBlock) : -1;
      if (i >= 0) Object.assign(blocks[i], row);
      else blocks.push({ id: uid(), ...row });
      save(); render();
      $('#plan-block-dialog').close();
    });
    $('#plan-block-delete').addEventListener('click', () => {
      if (!editingBlock || !confirm(`ลบช่วง "${editingBlock.title}"?`)) return;
      const blocks = ownBlocks(viewKey);
      const i = blockIndex(blocks, editingBlock);
      if (i >= 0) blocks.splice(i, 1);
      save(); render();
      $('#plan-block-dialog').close();
    });

    // another tab changed the plan
    window.addEventListener('storage', (e) => { if (e.key === KEY) { data = load(); render(); } });
    document.addEventListener('visibilitychange', () => { if (!document.hidden) render(); });
  }

  bind();
  render();
  setInterval(render, 30_000);
}
