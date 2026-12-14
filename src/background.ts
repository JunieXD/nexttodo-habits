// Runs while NextTodo is open: moves version 1's habits, and does for agents what the page does.
import { type Habit, addHabit, checkInOps, day, inWeek, monday, named, read, say, setTimes, setUp, state, streak, title, uncheckOps } from "./habits";

/** While version 1's habits move in, `true`; what stopped them, should something; then `false`. */
let moving: unknown = true;

/** Actions don't wait for the move: while one that changes nothing runs, the background can't write. */
function moved() {
  if (moving === true) throw new Error(say().moving);
  if (moving) throw moving;
}

/** The habit an agent names, by its ID or its name. */
async function find(name: string): Promise<Habit> {
  moved();
  await read();
  const byId = state.habits.find((h) => h.id === name);
  if (byId) return byId;
  const found = named(title(name));
  if (found.length > 1) throw new Error(say().twice(name));
  if (!found.length) throw new Error(say().noHabit(name));
  return found[0];
}

/** The day an agent gives, today when none: not after today, when nothing can be checked in on yet. */
function date(given: unknown) {
  const today = day(new Date());
  if (given === undefined) return today;
  if ((given as string) > today) throw new Error(say().afterToday(given as string, today));
  return given as string;
}

const show = (habit: Habit, since: string) => ({
  id: habit.id,
  name: habit.name,
  times_a_week: habit.times,
  this_week: inWeek(habit.days, monday(new Date())),
  weeks_in_a_row: streak(habit),
  days: [...habit.days].filter((d) => d >= since).sort(),
});

nt.actions.handle("habits", async ({ since }) => {
  moved();
  await read();
  return state.habits.map((h) => show(h, (since as string | undefined) ?? day(monday(new Date()))));
});

nt.actions.handle("add_habit", async (args) => {
  moved();
  const name = title(args.name as string);
  await read();
  if (named(name).length) throw new Error(say().exists(name));
  return { id: await addHabit(name, args.times as number) };
});

nt.actions.handle("check_in", async (args) => {
  const habit = await find(args.habit as string);
  const on = date(args.date);
  const ops = checkInOps(habit, on);
  if (ops.length) await nt.apply(ops);
  return { habit: habit.id, date: on, checked_in: true };
});

nt.actions.handle("uncheck", async (args) => {
  const habit = await find(args.habit as string);
  const on = date(args.date);
  const ops = uncheckOps(habit, on);
  if (ops.length) await nt.apply(ops);
  return { habit: habit.id, date: on, checked_in: false };
});

nt.actions.handle("set_times", async (args) => {
  const habit = await find(args.habit as string);
  await setTimes(habit, args.times as number);
  return { habit: habit.id, times_a_week: args.times };
});

setUp().then(
  () => (moving = false),
  (e: unknown) => {
    moving = e;
    throw e;
  },
);
