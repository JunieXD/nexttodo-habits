import "./style.css";
import {
  type Habit,
  NOTE_MAX,
  count,
  day,
  daysInARow,
  daysMet,
  doneToday,
  dueToday,
  drawAtMidnight,
  glyph,
  goal,
  inWeekOf,
  isFor,
  met,
  monday,
  monthMet,
  note,
  notes,
  plus,
  progress,
  read,
  say,
  setCount,
  setNote,
  state,
  streak,
  tap,
  week,
  weekMet,
} from "./habits";
import { putCardsSoon } from "./cards";

const $ = <T extends HTMLElement>(selector: string) => document.querySelector<T>(selector)!;
type Field = HTMLElement & { value: string };

const shell = $(".shell");
const listView = $("#list");
const range = $("#range");
const rangeDays = $("#range-days");
const earlier = $("#earlier");
const later = $("#later");
const thisWeek = $("#this-week");
const newButton = $("#new");
const newLabel = $("#new-label");
const overview = $("#overview");
const weekdays = $("#weekdays");
const list = $("#habits");

const habitIn = $("#habit-in");
const habitGlyph = $("#habit-glyph");
const habitName = $("#habit-name");
const habitTarget = $("#habit-target");
const editButton = $("#edit");
const editLabel = $("#edit-label");
const closeButton = $("#close");
const statsBox = $("#stats");
const monthLabel = $("#month");
const monthMetLabel = $("#month-met");
const monthEarlier = $("#month-earlier");
const monthLater = $("#month-later");
const calendar = $("#calendar");
const dayLabel = $("#day-label");
const countStepper = $<Field>("#count");
const checkButton = $("#check");
const noteInput = $<HTMLTextAreaElement>("#note");
const noteClear = $("#note-clear");
const noteSave = $("#note-save");
const notesCard = $("#notes-card");
const notesList = $("#notes");
const habitPane = $("#habit");
const edge = $("#edge");

/** Wide enough for a habit beside the list (style.css): by the window's width, which a media query's `matches` and its
 * `change` may come after, a scroll the change makes coming first. */
const wide = () => innerWidth >= 760;
/** How wide the habit beside the list can be dragged to, the list keeping `LIST` (style.css). */
const [LEAST, MOST, LIST] = [360, 720, 360];

/** How many weeks before this one the week shown is: earlier ones, to make up check-ins in. */
let back = 0;
/** The habit shown: beside the list, or over it on a phone; none. */
let chosen: string | null = null;
/** The habit over the list on a phone as a level to go back from, under its name. */
let level: { title: string; drop(): void } | null = null;
/** Where the list was scrolled to: by the page on a phone, by itself beside the habit. Kept as it scrolls, for what
 * scrolls it to change over as the page gets narrower or wider, and for coming back to it on a phone. */
let listAt = 0;
const firstOf = (d: Date) => new Date(d.getFullYear(), d.getMonth(), 1, 12);
/** The month of the habit shown, and the day chosen in it. */
let month = firstOf(new Date());
let date = day(new Date());
/** The day the note being written is of, the note as it was kept, and as it was last sent to be kept. */
let writing: { key: string; date: string; kept: string; sent: string } | null = null;
/** How far round each day was as last drawn, by habit and day: one met since springs in, one checked in on since goes
 * round from there. */
let shares = new Map<string, number>();
/** The days of the month shown, by day, and of which habit and month: drawn again in place, for the day chosen to move
 * over smoothly. */
let monthDays = { of: "", days: new Map<string, HTMLButtonElement>() };
/** The habits' cards, by habit: drawn again in place, for the one shown to be tinted smoothly. */
const cards = new Map<string, HTMLElement>();
/** The habit just added, coming into the list; the habit drawn beside it last. */
let added: string | null = null;
let drawn: string | null = null;

const told = (e: unknown) => void nt.ui.toast((e as Error).message);
const span = (className: string, text: string) => Object.assign(document.createElement("span"), { className, textContent: text });
const div = (className: string) => Object.assign(document.createElement("div"), { className });
const locale = () => (nt.context.language === "zh" ? "zh-CN" : "en");
const still = matchMedia("(prefers-reduced-motion: reduce)");
/** How long the ring round a day's mark is: r 14.5 in its 32 (style.css). */
const ROUND = 2 * Math.PI * 14.5;

function icon(name: string, size: number) {
  const i = document.createElement("nt-icon");
  i.setAttribute("name", name);
  i.setAttribute("size", String(size));
  return i;
}

/** A habit's icon on a patch of its colour. */
function badge(habit: Habit, size: number) {
  const box = span("badge", "");
  box.style.setProperty("--tint", !habit.color ? "var(--nt-primary)" : habit.color.startsWith("#") ? habit.color : `var(--nt-color-${habit.color})`);
  box.append(glyph(habit, size));
  return box;
}

/** A day's mark, `inside` it: a ring as far round as the day was checked in on of what it needs (`share`), going round
 * from `was` as it was drawn before; filled once met; none on a day the habit isn't for (`rest`) with no check-in. */
function mark(inside: string | Node, share: number, today: boolean, was = share, rest = false) {
  const dot = span("dot", "");
  dot.classList.toggle("on", share >= 1);
  dot.classList.toggle("part", share > 0 && share < 1);
  dot.classList.toggle("today", today);
  dot.classList.toggle("rest", rest && !share);
  dot.classList.toggle("pop", share >= 1 && was < 1);
  dot.innerHTML = `<svg viewBox="0 0 32 32" aria-hidden="true"><circle class="track" cx="16" cy="16" r="14.5"/><circle class="arc" cx="16" cy="16" r="14.5"/></svg>`;
  const arc = dot.querySelector<SVGCircleElement>(".arc")!;
  const left = (share: number) => ROUND * (1 - Math.min(share, 1));
  arc.style.strokeDasharray = String(ROUND);
  arc.style.strokeDashoffset = String(left(share));
  if (was !== share && !still.matches) {
    arc.animate([{ strokeDashoffset: left(was) }, { strokeDashoffset: left(share) }], { duration: 450, easing: "cubic-bezier(0.2, 0.9, 0.25, 1)" });
  }
  dot.append(typeof inside === "string" ? span("num", inside) : inside);
  return dot;
}

/** A number of a total, beside its label, with a bar so full under them: kept, for the bar to move as it changes. */
function tile() {
  const box = div("tile sum");
  const [label, value, of] = [span("tile-label", ""), span("tile-value", ""), document.createElement("small")];
  const bar = div("bar");
  const fill = document.createElement("span");
  bar.append(fill);
  box.append(label, value, bar);
  return {
    box,
    set(said: string, n: number, total: number) {
      label.textContent = said;
      of.textContent = `/${total}`;
      value.replaceChildren(String(n), of);
      fill.style.width = `${total ? Math.round((n / total) * 100) : 0}%`;
    },
    /** With no total to speak of, `said` alone. */
    none(said: string) {
      label.textContent = said;
      value.replaceChildren();
      fill.style.width = "0%";
    },
  };
}
const weekTile = tile();
const todayTile = tile();
overview.append(weekTile.box, todayTile.box);

/** `date`, `YYYY-MM-DD`, as `12月14日` or `Dec 14`. */
const monthDay = (date: string) => new Intl.DateTimeFormat(locale(), { month: "short", day: "numeric" }).format(new Date(`${date}T12:00`));

async function load() {
  await read();
  openOn();
  // Not among them, it is gone.
  asked = undefined;
  await draw();
}

/** The context as last heard. */
let heard: { item?: string } = nt.context;
/** The habit the page was opened on, from a phone's widget, till it is shown: another picked since stays. */
let asked = heard.item;

/** Shows it, once the habits are read. */
function openOn() {
  if (!asked || !state.habits.some((h) => h.id === asked)) return;
  show(asked);
  asked = undefined;
}

/** The latest drawing: one that finishes after a later one started leaves the page as that draws it. */
let drawing = 0;

async function draw() {
  const n = ++drawing;
  drawAtMidnight(draw);
  // Deleted meanwhile, on another device say.
  if (chosen && !state.habits.some((h) => h.id === chosen)) show(null);
  const shown = state.habits.find((h) => h.id === chosen);
  backTo(!wide() && shown ? shown.name : null);
  document.body.classList.toggle("open", !!shown);
  // Under the habit on a phone, not to be reached.
  listView.inert = !wide() && !!shown;
  await Promise.all([drawList(n), shown && drawHabit(shown, n)]);
}

/** Has the habit over the list on a phone be a level to go back from, under its name `title`; none for `null`. */
function backTo(title: string | null) {
  if (level && level.title !== title) {
    level.drop();
    level = null;
  }
  if (level || title === null) return;
  level = {
    title,
    drop: nt.ui.onBack(
      () => {
        level = null;
        show(null);
        void draw();
      },
      { title },
    ),
  };
}

/** Shows habit `id` from today, at its top, none for `null`. On a phone the list keeps its place under it. */
function show(id: string | null) {
  keepNote();
  if (!wide() && !chosen && id) scrollTo(0, 0);
  if (!wide() && chosen && !id) {
    const at = listAt;
    requestAnimationFrame(() => {
      scrollTo(0, at);
      if (!steady) return;
      // Turned meanwhile, its cards on one line or two: the one opened where it was, or as near as the window shows it.
      const { top, height } = steady.box.getBoundingClientRect();
      scrollBy(0, top - Math.max(0, Math.min(steady.top, innerHeight - height)));
    });
  }
  // Put away, it leaves as it was.
  if (id && id !== chosen) habitIn.scrollTop = 0;
  chosen = id;
  month = firstOf(new Date());
  date = day(new Date());
  // Not to be changed till it shows the habit, what was shown before being of another; put away, not to be reached.
  habitIn.inert = true;
}

/** The habit tapped shown, or put away when it is the one shown. */
function toggle(id: string) {
  const box = cards.get(id);
  steady = box ? { box, top: box.getBoundingClientRect().top } : null;
  show(chosen === id ? null : id);
  void draw();
}

/** The card opened or put away just now, and where it was: kept there as the list gets narrower or wider and its cards
 * go onto one line or two, till the user scrolls; on a phone, come back to from the habit. */
let steady: { box: HTMLElement; top: number } | null = null;
for (const type of ["wheel", "touchstart", "keydown"]) listView.addEventListener(type, () => (steady = null), { passive: true });
// Cards on one line where the list is wide enough: a class, not a container query, which in WebKit moves the list's
// scroll as cards are drawn anew. On a phone the list is as wide as the window; beside a habit it scrolls by itself, and
// only there may the class change as the list is watched: elsewhere it changes the page's height, watched too (by
// @nexttodo/plugin), which the browser reports as an error.
const roomy = (width: number) => document.body.classList.toggle("roomy", width >= 540);
const fit = () => !wide() && roomy(innerWidth);
fit();
addEventListener("resize", fit);
new ResizeObserver(([e]) => {
  if (!wide()) return;
  roomy(e.contentRect.width);
  if (steady) listView.scrollTop += steady.box.getBoundingClientRect().top - steady.top;
}).observe(listView);

async function drawList(n: number) {
  const t = say();
  const { habits } = state;
  const today = day(new Date());
  const start = plus(monday(new Date()), -7 * back);
  const dates = week(start);
  const said = await Promise.all(dates.map((d) => nt.format.date(d)));
  if (n !== drawing) return;
  range.textContent = back === 0 ? t.thisWeek : back === 1 ? t.lastWeek : t.weeksAgo(back);
  rangeDays.textContent = `${monthDay(dates[0])} – ${monthDay(dates[6])}`;
  earlier.setAttribute("aria-label", t.earlierWeek);
  later.setAttribute("aria-label", t.laterWeek);
  later.toggleAttribute("disabled", back === 0);
  thisWeek.textContent = t.backToThisWeek;
  newLabel.textContent = t.add;
  for (const shownWith of [earlier, range.parentElement!, later, overview, weekdays]) shownWith.hidden = !habits.length;
  thisWeek.hidden = !habits.length || back === 0;

  if (!habits.length) {
    const empty = document.createElement("nt-empty");
    empty.setAttribute("icon", "target");
    empty.append(t.empty, Object.assign(span("", t.emptySub), { slot: "sub" }));
    const add = document.createElement("nt-button");
    add.textContent = t.addFirst;
    add.addEventListener("click", () => void edit());
    const box = div("empty");
    box.append(empty, add);
    shares = new Map();
    cards.clear();
    steady = null;
    return list.replaceChildren(box);
  }

  // Of those the week has a day for: one made since has none, nor is it met then.
  const counted = habits.filter((h) => inWeekOf(h, start));
  weekTile.set(t.weekMet(back === 0), counted.filter((h) => weekMet(h, start)).length, counted.length);
  const due = habits.filter(dueToday);
  if (due.length) todayTile.set(t.todayDone, due.filter(doneToday).length, due.length);
  else todayTile.none(t.noneToday);

  weekdays.replaceChildren(
    ...dates.map((d, i) => {
      const cell = div("weekday");
      cell.classList.toggle("today", d === today);
      const date = document.createElement("b");
      date.append(span("num", String(Number(d.slice(8)))));
      cell.append(span("", t.days[i]), date);
      return cell;
    }),
  );

  // Drawn anew, the control in focus is found again by its key, for the keyboard to stay where it was.
  const focused = document.activeElement instanceof HTMLElement ? document.activeElement.dataset.key : undefined;
  const nowShares = new Map<string, number>();
  const boxes = habits.map((habit) => card(habit, dates, said, today, nowShares));
  for (const [id, box] of cards) {
    if (habits.some((h) => h.id === id)) continue;
    cards.delete(id);
    if (steady?.box === box) steady = null;
  }
  // Put back only when they changed: one put back comes in afresh, without its tint fading.
  if (boxes.length !== list.children.length || boxes.some((box, i) => list.children[i] !== box)) list.replaceChildren(...boxes);
  shares = nowShares;
  added = null;
  if (focused) list.querySelector<HTMLElement>(`[data-key="${CSS.escape(focused)}"]`)?.focus({ preventScroll: true });
}

/** A habit's card: its name and how far it has come, opening it; its days of the week shown, to check in on. */
function card(habit: Habit, dates: string[], said: string[], today: string, nowShares: Map<string, number>) {
  const t = say();
  let box = cards.get(habit.id);
  if (!box) {
    box = div("habit");
    cards.set(habit.id, box);
  }
  box.classList.toggle("chosen", habit.id === chosen);
  box.classList.toggle("enter", habit.id === added);
  const top = document.createElement("button");
  top.className = "habit-top";
  top.dataset.key = `open:${habit.id}`;
  top.setAttribute("aria-expanded", String(habit.id === chosen));
  const done = progress(habit);
  const off = habit.per === "day" && !done && !isFor(habit, today);
  const names = span("names", "");
  names.append(span("name", habit.name), span("progress", off ? t.target(habit) : t.progress(habit, done)));
  const left = done >= habit.times ? span("left met", t.met) : span("left", off ? t.notToday : t.left(habit, habit.times - done));
  if (done >= habit.times) left.prepend(icon("circle-check", 16));
  top.append(badge(habit, 22), names, left);
  top.addEventListener("click", () => toggle(habit.id));
  const days = div("cells");
  days.append(...dates.map((d, i) => cell(habit, d, said[i], today, nowShares)));
  box.replaceChildren(top, days);
  return box;
}

/** A day of `habit` to check in on: met, part of the way, or not; not after today. */
function cell(habit: Habit, date: string, said: string, today: string, nowShares: Map<string, number>) {
  const [n, of, on, rest] = [count(habit, date), goal(habit), met(habit, date), !isFor(habit, date)];
  const key = `${habit.id}:${date}`;
  nowShares.set(key, n / of);
  const button = document.createElement("button");
  button.className = "cell";
  button.dataset.key = key;
  button.disabled = date > today;
  button.setAttribute("aria-label", rest && !n ? `${said}${say().comma}${say().notThen}` : of > 1 ? `${said} ${n}/${of}` : said);
  button.setAttribute("aria-pressed", String(on));
  button.append(mark(on ? icon("check", 18) : n ? String(n) : "", n / of, date === today, shares.get(key), rest));
  button.addEventListener("click", () => void tap(habit.id, date).then(putCardsSoon, told));
  return button;
}

/** The month of `month` as the user's language writes it. */
const monthOf = (month: Date) => new Intl.DateTimeFormat(locale(), { year: "numeric", month: "long" }).format(month);

/** A number of the habit, beside its label, as the list's tiles are. */
function stat(value: number, unit: string, label: string) {
  const box = div("tile sum");
  const number = span("tile-value", String(value));
  number.append(Object.assign(document.createElement("small"), { textContent: unit }));
  box.append(span("tile-label", label), number);
  return box;
}

async function drawHabit(habit: Habit, n: number) {
  const t = say();
  const [shownMonth, shownDate] = [month, date];
  const today = day(new Date());
  const prefix = day(shownMonth).slice(0, 7);
  const [written, kept, label] = await Promise.all([notes(habit.key, prefix), note(habit.key, shownDate), nt.format.date(shownDate)]);
  const said = await Promise.all([...written.keys()].map((d) => nt.format.date(d)));
  // Drawn at once: the day's label and its note box always go together.
  if (n !== drawing) return;
  // Another habit in place of the one shown comes in afresh.
  if (drawn && drawn !== habit.id) {
    habitIn.classList.remove("swap");
    void habitIn.offsetWidth;
    habitIn.classList.add("swap");
  }
  drawn = habit.id;

  habitGlyph.replaceChildren(badge(habit, 28));
  habitName.textContent = habit.name;
  habitTarget.textContent = [t.target(habit), ...(habit.at && nt.context.can.notify ? [t.remindAt(habit.at)] : [])].join(" · ");
  editLabel.textContent = t.edit;
  closeButton.setAttribute("aria-label", t.close);
  statsBox.replaceChildren(
    stat(daysMet(habit), t.dayUnit, t.total(habit)),
    ...(habit.per === "week" ? [stat(daysInARow(habit), t.dayUnit, t.running), stat(streak(habit), t.weekUnit, t.streak)] : [stat(streak(habit), t.dayUnit, t.streak)]),
  );

  monthLabel.textContent = monthOf(shownMonth);
  const inMonth = monthMet(habit, shownMonth);
  monthMetLabel.textContent = inMonth.days ? t.monthMet(habit, inMonth, prefix === today.slice(0, 7)) : "";
  monthEarlier.setAttribute("aria-label", t.earlierMonth);
  monthLater.setAttribute("aria-label", t.laterMonth);
  monthLater.toggleAttribute("disabled", prefix >= today.slice(0, 7));

  // Monday first, as the weeks of the list.
  if (monthDays.of !== `${habit.id} ${prefix}`) {
    const length = new Date(shownMonth.getFullYear(), shownMonth.getMonth() + 1, 0).getDate();
    const blanks = (shownMonth.getDay() + 6) % 7;
    const days = Array.from({ length }, (_, i) => {
      const d = day(plus(shownMonth, i));
      const button = document.createElement("button");
      button.className = "cell";
      button.dataset.key = `day:${d}`;
      button.addEventListener("click", () => choose(d));
      return [d, button] as const;
    });
    monthDays = { of: `${habit.id} ${prefix}`, days: new Map(days) };
    calendar.replaceChildren(
      ...t.days.map((weekday) => span("weekday", weekday)),
      ...Array.from({ length: blanks }, () => document.createElement("span")),
      ...days.map(([, button]) => button),
    );
  }
  for (const [d, button] of monthDays.days) {
    const share = count(habit, d) / goal(habit);
    button.classList.toggle("chosen", d === shownDate);
    button.classList.toggle("noted", written.has(d));
    button.disabled = d > today;
    button.setAttribute("aria-pressed", String(d === shownDate));
    const was = Number(button.dataset.share ?? share);
    button.dataset.share = String(share);
    button.replaceChildren(mark(String(Number(d.slice(8))), share, d === today, was, !isFor(habit, d)));
  }

  dayLabel.textContent = label;
  // Once a day, a button; more times, how many.
  const times = count(habit, shownDate);
  const once = goal(habit) === 1;
  checkButton.hidden = !once;
  countStepper.hidden = once;
  checkButton.replaceChildren(...(met(habit, shownDate) ? [icon("check", 16), t.checkedIn] : [t.checkIn]));
  checkButton.setAttribute("variant", met(habit, shownDate) ? "tonal" : "");
  checkButton.setAttribute("aria-pressed", String(met(habit, shownDate)));
  countStepper.setAttribute("aria-label", t.checkIns);
  countStepper.setAttribute("max", String(Math.max(goal(habit), times)));
  countStepper.setAttribute("value", String(times));
  noteInput.maxLength = NOTE_MAX;
  noteInput.placeholder = t.notePlaceholder;
  noteInput.setAttribute("aria-label", t.note);
  // Of the day chosen, whichever month is shown; a note not kept yet in place of what is. Not over what is being written.
  if (writing?.key !== habit.key || writing.date !== shownDate || noteInput.value.trim() === writing.kept) {
    const draft = drafts.get(`${habit.key} ${shownDate}`);
    writing = { key: habit.key, date: shownDate, kept, sent: draft?.sending ? draft.text : kept };
    noteInput.value = draft?.text ?? kept;
  }
  noteButtons();
  habitIn.inert = false;

  notesCard.setAttribute("label", t.notes);
  notesList.replaceChildren(
    ...(written.size
      ? [...written].map(([d, text], i) => {
          const line = document.createElement("button");
          line.className = "noted-day";
          line.dataset.key = `note:${d}`;
          const [n, of, on] = [count(habit, d), goal(habit), met(habit, d)];
          const how = Object.assign(document.createElement("small"), {
            className: on ? "met" : "",
            textContent: `${said[i]} ${weekdayOf(d)} · ${on ? (of > 1 ? t.met : t.checkedIn) : n ? t.checkedSome(n, of) : t.missed}`,
          });
          const words = span("noted-text", "");
          words.append(span("", text), how);
          line.append(mark(String(Number(d.slice(8))), n / of, d === today), words);
          line.addEventListener("click", () => choose(d));
          return line;
        })
      : [Object.assign(document.createElement("p"), { className: "none", textContent: t.noNotes })]),
  );
}

/** The day of the week of `date`, `YYYY-MM-DD`, short: `周一`, `Mon`. */
const weekdayOf = (date: string) => new Intl.DateTimeFormat(locale(), { weekday: "short" }).format(new Date(`${date}T12:00`));

/** The note's buttons as it is now: clearing one there is, saving one changed. */
function noteButtons() {
  const t = say();
  const text = noteInput.value.trim();
  const changed = text !== (writing?.kept ?? "");
  noteClear.textContent = t.clear;
  noteClear.hidden = !text;
  noteSave.textContent = changed || !text ? t.save : t.saved;
  noteSave.toggleAttribute("disabled", !changed);
}

/** Notes written and not kept yet, by habit key and day, and whether on their way to be: shown for the day in place of
 * what is kept. One that could not be kept, writing too fast say, is sent again as the day is left. */
const drafts = new Map<string, { text: string; sending: boolean }>();

/** Keeps the note written, if it differs from what was last sent: once, however often it is left, and again when changed
 * back while the change is on its way. Going to another day or back doesn't wait for it. One not kept is sent again as
 * the day is next left. */
function keepNote() {
  const w = writing;
  if (!w) return;
  const text = noteInput.value.trim();
  const at = `${w.key} ${w.date}`;
  if (text === w.sent) {
    // Back to what is kept: one that could not be kept is let go.
    if (text === w.kept && !drafts.get(at)?.sending) drafts.delete(at);
    return;
  }
  w.sent = text;
  const draft = { text, sending: true };
  drafts.set(at, draft);
  setNote(w.key, w.date, text).then(
    () => {
      w.kept = text;
      if (drafts.get(at) === draft) drafts.delete(at);
      if (writing === w) noteButtons();
    },
    (e: unknown) => {
      draft.sending = false;
      if (drafts.get(at) === draft) w.sent = w.kept;
      told(e);
    },
  );
}

function choose(d: string) {
  keepNote();
  date = d;
  // Not to be changed till it shows the day: the note and the check-ins shown are of the one before.
  habitIn.inert = true;
  void draw();
}

function moveMonth(by: number) {
  month = new Date(month.getFullYear(), month.getMonth() + by, 1, 12);
  void draw();
}

/** Opens the dialog for `habit` or a new one: a new one comes into the list. */
async function edit(habit?: Habit) {
  keepNote();
  const t = say();
  const saved = await nt.ui.dialog("edit", { title: habit ? t.editHabit : t.newHabit, args: habit ? { habit: habit.id } : {} });
  if (typeof saved === "string" && !habit) added = saved;
  await load();
}

function moveWeek(to: number) {
  back = to;
  void draw();
}

earlier.addEventListener("click", () => moveWeek(back + 1));
later.addEventListener("click", () => moveWeek(Math.max(0, back - 1)));
thisWeek.addEventListener("click", () => moveWeek(0));
newButton.addEventListener("click", () => void edit());
editButton.addEventListener("click", () => void edit(state.habits.find((h) => h.id === chosen)));
closeButton.addEventListener("click", () => toggle(chosen!));
monthEarlier.addEventListener("click", () => moveMonth(-1));
monthLater.addEventListener("click", () => moveMonth(1));
countStepper.addEventListener("change", () => void setCount(chosen!, date, Number(countStepper.value)).then(putCardsSoon, told));
checkButton.addEventListener("click", () => void tap(chosen!, date).then(putCardsSoon, told));
noteInput.addEventListener("input", noteButtons);
noteInput.addEventListener("change", keepNote);
noteSave.addEventListener("click", keepNote);
noteClear.addEventListener("click", async () => {
  if (!(await nt.ui.confirm(say().clearAsk))) return;
  noteInput.value = "";
  keepNote();
  noteButtons();
});
addEventListener(
  "scroll",
  () => {
    if (!wide() && !document.body.classList.contains("open")) listAt = scrollY;
  },
  { passive: true },
);
listView.addEventListener(
  "scroll",
  () => {
    if (wide()) listAt = listView.scrollTop;
  },
  { passive: true },
);
// The list keeps its place, scrolled by itself now or by the page; on a phone, a habit shown is over it, from its top.
const wideness = matchMedia("(min-width: 760px)");
wideness.addEventListener("change", () => {
  const at = listAt;
  requestAnimationFrame(() => {
    if (wide()) listView.scrollTop = at;
    else if (!chosen) scrollTo(0, at);
  });
  void draw();
});

/** The width the habit was dragged to beside the list, kept on this device; none for its own. */
let kept: number | null = null;

/** The habit `w` wide beside the list; its own width for `null`. */
function widen(w: number | null) {
  if (w === null) shell.style.removeProperty("--w");
  else shell.style.setProperty("--w", `${w}px`);
}

edge.addEventListener("pointerdown", (e) => {
  if (e.button !== 0 || !e.isPrimary) return;
  const finger = e.pointerId;
  edge.setPointerCapture(finger);
  document.body.classList.add("resizing");
  const [from, was] = [e.clientX, habitPane.getBoundingClientRect().width];
  let to = was;
  const dragging = new AbortController();
  const { signal } = dragging;
  edge.addEventListener(
    "pointermove",
    (e) => {
      if (e.pointerId !== finger) return;
      to = Math.round(Math.max(LEAST, Math.min(MOST, innerWidth - LIST, was + from - e.clientX)));
      widen(to);
    },
    { signal },
  );
  const end = (e: Event) => {
    // Another finger's, not this drag's.
    if (e instanceof PointerEvent && e.pointerId !== finger) return;
    dragging.abort();
    document.body.classList.remove("resizing");
    // Called off, back where it started, or no room beside the list now: as it was, not as the window squeezed it.
    if (e.type !== "pointerup" || to === was || !wide()) return widen(kept);
    kept = to;
    void nt.device.storage.set("width", to).catch(told);
  };
  for (const type of ["pointerup", "pointercancel", "lostpointercapture"]) edge.addEventListener(type, end, { signal });
  wideness.addEventListener("change", end, { signal });
});
edge.addEventListener("dblclick", () => {
  kept = null;
  widen(null);
  void nt.device.storage.remove("width").catch(told);
});

void nt.device.storage.get("width").then((w) => {
  if (typeof w !== "number") return;
  kept = w;
  widen(w);
}, told);
nt.on("data", () => void load());
nt.on("context", (now: { item?: string }) => {
  // The same again as it is opened again, on the same one maybe; else something of it changed, the theme say.
  if (now.item !== heard.item || JSON.stringify(now) === JSON.stringify(heard)) asked = now.item;
  heard = now;
  openOn();
  void draw();
});
// Nothing here goes sideways. Since API 1.13, newer than this plugin asks for.
(nt.ui as { sidebarSwipe?(on: boolean): void }).sidebarSwipe?.(true);
void load();
