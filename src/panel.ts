// At the top of 接下来: the habits still to do this week, or done today, to check in on today with a tap.
import "./panel.css";
import { day, doneOn, drawAtMidnight, inWeek, monday, read, say, state, toggle } from "./habits";

const box = document.querySelector<HTMLElement>("#today")!;
const label = document.querySelector<HTMLElement>("#label")!;
const list = document.querySelector<HTMLElement>("#habits")!;

function draw() {
  drawAtMidnight(draw);
  const today = day(new Date());
  const start = monday(new Date());
  const shown = state.habits.filter((h) => doneOn(h).has(today) || inWeek(doneOn(h), start) < h.times);
  box.hidden = !shown.length;
  label.textContent = say().today;
  // Drawn anew, the button in focus is found again by its habit, for the keyboard to stay where it was.
  const focused = document.activeElement instanceof HTMLElement ? document.activeElement.dataset.habit : undefined;
  list.replaceChildren(
    ...shown.map((habit) => {
      const done = doneOn(habit);
      const button = document.createElement("button");
      button.textContent = `${habit.name} ${inWeek(done, start)}/${habit.times}`;
      button.dataset.habit = habit.id;
      button.classList.toggle("on", done.has(today));
      button.setAttribute("aria-pressed", String(done.has(today)));
      button.addEventListener("click", () => void toggle(habit.id, today));
      return button;
    }),
  );
  if (focused) list.querySelector<HTMLElement>(`[data-habit="${CSS.escape(focused)}"]`)?.focus();
}

async function load() {
  await read();
  draw();
}

nt.on("data", () => void load());
nt.on("context", draw);
void load();
