import "./style.css";
import { type Habit, addHabit, day, drawAtMidnight, inWeek, monday, named, plus, read, removeHabit, say, setTimes, state, streak, title, toggle, week } from "./habits";

const $ = <T extends HTMLElement>(selector: string) => document.querySelector<T>(selector)!;
const weekLabel = $("#week");
const earlier = $("#earlier");
const later = $("#later");
const editButton = $("#edit");
const list = $("#habits");
const nameInput = $<HTMLInputElement>("#name");
const timesSelect = $<HTMLElement & { value: string }>("#times");
const submit = $("#submit");

/** How many weeks before this one the week shown is: an earlier one, to make up check-ins in. */
let back = 0;
let editing = false;

async function load() {
  await read();
  await draw();
}

async function draw() {
  const t = say();
  const { habits } = state;
  const start = plus(monday(new Date()), -7 * back);
  const today = day(new Date());
  const dates = week(start);
  const said = await Promise.all(dates.map((d) => nt.format.date(d)));
  weekLabel.textContent = `${said[0]} – ${said[6]}`;
  earlier.setAttribute("aria-label", t.earlier);
  later.setAttribute("aria-label", t.later);
  later.toggleAttribute("disabled", back === 0);
  editButton.textContent = editing ? t.done : t.edit;
  editButton.hidden = habits.length === 0;
  nameInput.placeholder = t.name;
  timesSelect.replaceChildren(...[1, 2, 3, 4, 5, 6, 7].map((n) => new Option(t.times(n), String(n))));
  timesSelect.setAttribute("aria-label", t.timesOf(""));
  submit.textContent = t.add;
  drawAtMidnight(draw);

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
      const done = habit.days;
      const row = document.createElement("nt-row");
      row.append(habit.name);
      if (editing) {
        const times = document.createElement("nt-select") as HTMLElement & { value: string };
        times.slot = "sub";
        times.dataset.key = `times:${habit.id}`;
        times.setAttribute("aria-label", t.timesOf(habit.name));
        times.setAttribute("value", String(habit.times));
        times.append(...[1, 2, 3, 4, 5, 6, 7].map((n) => new Option(t.times(n), String(n))));
        times.addEventListener("change", () => void setTimes(habit, Number(times.value)));
        const remove = document.createElement("nt-button");
        remove.slot = "end";
        remove.setAttribute("variant", "danger");
        remove.textContent = t.remove;
        remove.addEventListener("click", () => void askRemove(habit));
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
          const date = dates[i];
          const button = document.createElement("button");
          button.textContent = name;
          button.dataset.key = `${habit.id}:${date}`;
          button.setAttribute("aria-label", said[i]);
          button.classList.toggle("on", done.has(date));
          button.classList.toggle("today", date === today);
          button.disabled = date > today;
          button.setAttribute("aria-pressed", String(done.has(date)));
          button.addEventListener("click", () => void toggle(habit, date));
          return button;
        }),
      );
      const weeks = streak(habit);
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

async function askRemove(habit: Habit) {
  if (!(await nt.ui.confirm(say().removeAsk(habit.name)))) return;
  if (state.habits.length === 1) editing = false;
  await removeHabit(habit);
}

/** Adds the habit written; plugins' pages can't submit forms, so on a click or Enter. */
async function add() {
  const name = title(nameInput.value);
  if (!name) return nameInput.focus();
  if (named(name).length) return nt.ui.toast(say().exists(name));
  await addHabit(name, Number(timesSelect.value));
  nameInput.value = "";
}

submit.addEventListener("click", () => void add());
nameInput.addEventListener("keydown", (e) => {
  if (e.key === "Enter" && !e.isComposing) void add();
});
earlier.addEventListener("click", () => {
  back++;
  void draw();
});
later.addEventListener("click", () => {
  back = Math.max(0, back - 1);
  void draw();
});
editButton.addEventListener("click", () => {
  editing = !editing;
  void draw();
});

nt.on("data", () => void load());
nt.on("context", () => void draw());
void load();
