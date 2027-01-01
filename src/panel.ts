// At the top of 接下来: the habits still to do today or this week, or checked in on today, to check in on today with a
// tap.
import "./panel.css";
import { count, day, drawAtMidnight, glyph, goal, inWeek, isFor, met, monday, progress, read, say, state, tap } from "./habits";
import { putCardsSoon } from "./cards";

const box = document.querySelector<HTMLElement>("#today")!;
const label = document.querySelector<HTMLElement>("#label")!;
const list = document.querySelector<HTMLElement>("#habits")!;

/** The buttons, by habit: drawn again in place, for a tap's colour to change smoothly. */
const drawn = new Map<string, HTMLButtonElement>();

function draw() {
  drawAtMidnight(draw);
  const today = day(new Date());
  const start = monday(new Date());
  const shown = state.habits.filter((h) => count(h, today) > 0 || (h.per === "day" ? isFor(h, today) && !met(h, today) : inWeek(h, start) < h.times));
  box.hidden = !shown.length;
  label.textContent = say().today;
  const buttons = shown.map((habit) => {
    const n = count(habit, today);
    let button = drawn.get(habit.id);
    if (!button) {
      button = document.createElement("button");
      button.addEventListener("click", () => void tap(habit.id, day(new Date())).then(putCardsSoon));
      drawn.set(habit.id, button);
    }
    // On a met one's colour, in the text's.
    button.replaceChildren(glyph({ icon: habit.icon, color: met(habit, today) ? undefined : habit.color }, 15), `${habit.name} ${progress(habit)}/${habit.times}`);
    button.classList.toggle("on", met(habit, today));
    button.classList.toggle("part", n > 0 && n < goal(habit));
    button.setAttribute("aria-pressed", String(met(habit, today)));
    return button;
  });
  for (const id of drawn.keys()) if (!shown.some((h) => h.id === id)) drawn.delete(id);
  // Put back only when they changed: one put back loses its focus, and its colour changes at once.
  if (buttons.length !== list.children.length || buttons.some((b, i) => list.children[i] !== b)) list.replaceChildren(...buttons);
}

async function load() {
  await read();
  draw();
}

nt.on("data", () => void load());
nt.on("context", draw);
void load();
