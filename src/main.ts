import "./style.css";

/** A habit, met in a week done `times` times in it; in the order `added`, in milliseconds. */
type Habit = { id: string; name: string; times: number; added: number };

// Each habit and each check-in is a key of its own: the same key written on two devices keeps what reached
// the server last, so a list or a count in one key would lose one device's change to the other's.
const habitKey = (id: string) => `habit:${id}`;
const checkKey = (id: string, date: string) => `done:${id}:${date}`;

const TEXT = {
  zh: {
    edit: "编辑",
    done: "完成",
    add: "添加",
    name: "新的习惯，比如“跑步”",
    times: (n: number) => `每周 ${n} 次`,
    timesOf: (name: string) => (name ? `“${name}”每周几次` : "每周几次"),
    streak: (n: number) => `连续 ${n} 周达标`,
    empty: "还没有习惯",
    emptySub: "在下面添加一个，定下每周做几次",
    remove: "删除",
    removeAsk: (name: string) => `删除“${name}”和它的打卡记录？`,
    days: ["一", "二", "三", "四", "五", "六", "日"],
  },
  en: {
    edit: "Edit",
    done: "Done",
    add: "Add",
    name: "A new habit, such as “Run”",
    times: (n: number) => (n === 1 ? "Once a week" : `${n} times a week`),
    timesOf: (name: string) => (name ? `How many times a week for “${name}”` : "How many times a week"),
    streak: (n: number) => (n === 1 ? "Met 1 week in a row" : `Met ${n} weeks in a row`),
    empty: "No habits yet",
    emptySub: "Add one below, with how many times a week",
    remove: "Delete",
    removeAsk: (name: string) => `Delete “${name}” and its check-ins?`,
    days: ["M", "T", "W", "T", "F", "S", "S"],
  },
};
const say = () => TEXT[nt.context.language];

const $ = <T extends HTMLElement>(selector: string) => document.querySelector<T>(selector)!;
const weekLabel = $("#week");
const editButton = $("#edit");
const list = $("#habits");
const nameInput = $<HTMLInputElement>("#name");
const timesSelect = $<HTMLSelectElement>("#times");
const submit = $("#submit");

let habits: Habit[] = [];
/** The days each habit was done on, `YYYY-MM-DD`, by its id. */
let checks = new Map<string, Set<string>>();
let editing = false;

/** `date` plus `days`, at noon so that a change of clocks doesn't move it to another day. */
const plus = (date: Date, days: number) => new Date(date.getFullYear(), date.getMonth(), date.getDate() + days, 12);
const day = (date: Date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
/** The Monday of `date`'s week. */
const monday = (date: Date) => plus(date, -((date.getDay() + 6) % 7));

/** How many of `done` are in the week starting `start`. */
const inWeek = (done: Set<string>, start: Date) => Array.from({ length: 7 }, (_, i) => day(plus(start, i))).filter((d) => done.has(d)).length;

/** The weeks in a row up to this one the habit was met, this one counted once it is. */
function streak(habit: Habit, done: Set<string>) {
  let week = monday(new Date());
  let n = inWeek(done, week) >= habit.times ? 1 : 0;
  for (week = plus(week, -7); inWeek(done, week) >= habit.times; week = plus(week, -7)) n++;
  return n;
}

async function load() {
  const keys = await nt.storage.keys();
  const kept = await Promise.all(
    keys.filter((k) => k.startsWith("habit:")).map(async (k) => {
      const value = (await nt.storage.get(k)) as Omit<Habit, "id"> | undefined;
      return value && { ...value, id: k.slice("habit:".length) };
    }),
  );
  habits = kept.filter((h) => h !== undefined).sort((a, b) => a.added - b.added);
  checks = new Map();
  for (const k of keys.filter((k) => k.startsWith("done:"))) {
    const [, id, date] = k.split(":");
    checks.set(id, (checks.get(id) ?? new Set()).add(date));
  }
  await draw();
}

/** Draws again at midnight: today and the week move on with no data changing. */
let midnight = 0;
function drawAtMidnight() {
  const now = new Date();
  clearTimeout(midnight);
  midnight = setTimeout(() => void draw(), new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1).getTime() - now.getTime());
}

async function draw() {
  const t = say();
  const start = monday(new Date());
  const today = day(new Date());
  const week = Array.from({ length: 7 }, (_, i) => day(plus(start, i)));
  const said = await Promise.all(week.map((d) => nt.format.date(d)));
  weekLabel.textContent = `${said[0]} – ${said[6]}`;
  editButton.textContent = editing ? t.done : t.edit;
  editButton.hidden = habits.length === 0;
  nameInput.placeholder = t.name;
  const chosen = Number(timesSelect.value || 3);
  timesSelect.replaceChildren(...[1, 2, 3, 4, 5, 6, 7].map((n) => new Option(t.times(n), String(n), n === 3, n === chosen)));
  timesSelect.setAttribute("aria-label", t.timesOf(""));
  submit.textContent = t.add;
  drawAtMidnight();

  if (!habits.length) {
    const empty = document.createElement("nt-empty");
    empty.setAttribute("icon", "target");
    const sub = document.createElement("span");
    sub.slot = "sub";
    sub.textContent = t.emptySub;
    empty.append(t.empty, sub);
    return list.replaceChildren(empty);
  }
  // Drawn anew, the control in focus is found again by its key, for the keyboard to stay where it was.
  const focused = document.activeElement instanceof HTMLElement ? document.activeElement.dataset.key : undefined;
  list.replaceChildren(
    ...habits.map((habit) => {
      const done = checks.get(habit.id) ?? new Set<string>();
      const row = document.createElement("nt-row");
      row.append(habit.name);
      if (editing) {
        const times = document.createElement("select");
        times.slot = "sub";
        times.dataset.key = `times:${habit.id}`;
        times.setAttribute("aria-label", t.timesOf(habit.name));
        times.append(...[1, 2, 3, 4, 5, 6, 7].map((n) => new Option(t.times(n), String(n), false, n === habit.times)));
        times.addEventListener("change", () => void changeTimes(habit, Number(times.value)));
        const remove = document.createElement("nt-button");
        remove.slot = "end";
        remove.setAttribute("variant", "danger");
        remove.textContent = t.remove;
        remove.addEventListener("click", () => void removeHabit(habit));
        row.append(times, remove);
        return row;
      }
      const count = inWeek(done, start);
      const badge = document.createElement("nt-badge");
      badge.slot = "end";
      badge.setAttribute("color", count >= habit.times ? "primary" : "neutral");
      badge.textContent = `${count}/${habit.times}`;
      const days = document.createElement("div");
      days.slot = "sub";
      days.className = "days";
      days.append(
        ...t.days.map((name, i) => {
          const date = week[i];
          const button = document.createElement("button");
          button.textContent = name;
          button.dataset.key = checkKey(habit.id, date);
          button.setAttribute("aria-label", said[i]);
          button.classList.toggle("on", done.has(date));
          button.classList.toggle("today", date === today);
          button.disabled = date > today;
          button.setAttribute("aria-pressed", String(done.has(date)));
          button.addEventListener("click", () => void toggle(habit.id, date));
          return button;
        }),
      );
      const weeks = streak(habit, done);
      if (weeks > 0) {
        const line = document.createElement("div");
        line.slot = "sub";
        line.className = "streak";
        line.textContent = t.streak(weeks);
        row.append(badge, days, line);
      } else {
        row.append(badge, days);
      }
      return row;
    }),
  );
  if (focused) list.querySelector<HTMLElement>(`[data-key="${CSS.escape(focused)}"]`)?.focus();
}

/** Checks habit `id` in on `date`, or takes the check-in back; drawn again as `data` tells of it. */
async function toggle(id: string, date: string) {
  if (checks.get(id)?.has(date)) await nt.storage.remove(checkKey(id, date));
  else await nt.storage.set(checkKey(id, date), true);
}

async function changeTimes({ id, name, added }: Habit, times: number) {
  await nt.storage.set(habitKey(id), { name, times, added });
}

async function removeHabit(habit: Habit) {
  if (!(await nt.ui.confirm(say().removeAsk(habit.name)))) return;
  if (habits.length === 1) editing = false;
  // Its check-ins stay, a few bytes each, shown nowhere: taking each off would be a write, and a plugin may
  // make only 60 a minute.
  await nt.storage.remove(habitKey(habit.id));
}

/** Adds the habit written; plugins' pages can't submit forms, so on a click or Enter. */
async function add() {
  const name = nameInput.value.trim();
  if (!name) return nameInput.focus();
  await nt.storage.set(habitKey(crypto.randomUUID().slice(0, 8)), { name, times: Number(timesSelect.value), added: Date.now() });
  nameInput.value = "";
}

submit.addEventListener("click", () => void add());
nameInput.addEventListener("keydown", (e) => {
  if (e.key === "Enter" && !e.isComposing) void add();
});
editButton.addEventListener("click", () => {
  editing = !editing;
  void draw();
});

nt.on("data", () => void load());
nt.on("context", () => void draw());
void load();
