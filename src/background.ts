// Runs while NextTodo is open: moves version 1's habits, reminds of habits, keeps the cards as the habits are, and does for
// agents what the page does.
import type { FolderColor, FolderIcon } from "@nexttodo/plugin";
import {
  type Fields,
  type Habit,
  MOST,
  MOST_REMINDERS,
  NEW_ICON,
  type Per,
  change,
  chosenDays,
  count,
  day,
  inWeek,
  met,
  monday,
  named,
  nextReminder,
  notes,
  progress,
  read,
  recount,
  saveHabit,
  say,
  setCount,
  setNote,
  setReminder,
  setUp,
  state,
  streak,
  title,
} from "./habits";
import { later, putCards, tapped } from "./cards";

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

/** The days of the week as agents name them, Monday first. */
const WEEK = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"];

/** How often an agent asks for, checked against what a habit can be: what it doesn't give as it is, of a habit that stays one of each day. */
function target(args: Record<string, unknown>, habit?: Habit): Pick<Fields, "times" | "per" | "days" | "legal"> {
  const [times, per] = [args.times as number, (args.per as Per | undefined) ?? habit?.per ?? "week"];
  if (times > MOST[per]) throw new Error(say().tooMany(per));
  if (per === "week") {
    if (args.days || args.by_days_off) throw new Error(say().daysOfWeek);
    return { times, per, days: undefined, legal: undefined };
  }
  const days = args.days === undefined ? habit?.days : args.days === null ? undefined : chosenDays((args.days as string[]).map((d) => WEEK.indexOf(d) + 1));
  const legal = args.by_days_off === undefined ? habit?.legal : args.by_days_off || undefined;
  return { times, per, days, legal: days && (legal as true | undefined) };
}

/** That as agents have it. */
const asked = ({ times, per, days, legal }: Pick<Fields, "times" | "per" | "days" | "legal">) => ({
  times,
  per,
  ...(per === "day" && { days: days?.map((d) => WEEK[d - 1]) ?? null, by_days_off: !!legal }),
});

const show = async (habit: Habit, since: string) => ({
  id: habit.id,
  name: habit.name,
  ...asked(habit),
  reminder: habit.at ?? null,
  icon: habit.icon ?? null,
  color: habit.color ?? null,
  today: count(habit, day(new Date())),
  this_week: inWeek(habit, monday(new Date())),
  [habit.per === "day" ? "days_in_a_row" : "weeks_in_a_row"]: streak(habit),
  check_ins: Object.fromEntries([...habit.counts].filter(([d]) => d >= since).sort()),
  notes: Object.fromEntries([...(await notes(habit.key))].filter(([d]) => d >= since)),
});

nt.actions.handle("habits", async ({ since }) => {
  moved();
  await read();
  return Promise.all(state.habits.map((h) => show(h, (since as string | undefined) ?? day(monday(new Date())))));
});

nt.actions.handle("add_habit", async (args) => {
  moved();
  const name = title(args.name as string);
  const often = target(args);
  await read();
  if (named(name).length) throw new Error(say().exists(name));
  return { id: await saveHabit(undefined, { name, ...often, ...look({ icon: NEW_ICON, ...args }) }) };
});

/** The icon and colour an agent gives, those given, none for `null`: as folders have them, which the schema lets
 * through alone, a colour of one's own in either case. */
const look = (args: Record<string, unknown>) => ({
  ...("icon" in args && { icon: (args.icon as FolderIcon | null) ?? undefined }),
  ...("color" in args && { color: ((args.color as string | null)?.toLowerCase() as FolderColor | null) ?? undefined }),
});

nt.actions.handle("set_look", async (args) => {
  const habit = await find(args.habit as string);
  const to = { icon: habit.icon, color: habit.color, ...look(args) };
  await change(habit, to);
  return { habit: habit.id, icon: to.icon ?? null, color: to.color ?? null };
});

nt.actions.handle("check_in", async (args) => {
  const habit = await find(args.habit as string);
  const on = date(args.date);
  // Once more, till it is done that day.
  await recount(habit.id, on, (h) => count(h, on) + (met(h, on) ? 0 : 1));
  await read();
  return { habit: habit.id, date: on, check_ins: count(state.habits.find((h) => h.id === habit.id)!, on) };
});

nt.actions.handle("uncheck", async (args) => {
  const habit = await find(args.habit as string);
  const on = date(args.date);
  await setCount(habit.id, on, 0);
  return { habit: habit.id, date: on, check_ins: 0 };
});

nt.actions.handle("set_target", async (args) => {
  const habit = await find(args.habit as string);
  const to = target(args, habit);
  await change(habit, to);
  return { habit: habit.id, ...asked(to) };
});

nt.actions.handle("set_note", async (args) => {
  const habit = await find(args.habit as string);
  const on = date(args.date);
  await setNote(habit.key, on, args.note as string);
  return { habit: habit.id, date: on };
});

nt.actions.handle("set_reminder", async (args) => {
  const habit = await find(args.habit as string);
  await setReminder(habit.id, (args.at as string | null) ?? undefined);
  return { habit: habit.id, reminder: args.at ?? null };
});

/** Asks for each habit's next reminder, telling how far it has come by that day; cancels those waiting on this device
 * no longer wanted, asked for before this background started too. Writes only what differs from what waits, as writing
 * is limited. The soonest 20, as many as a plugin may have waiting on a device: more habits have a time only when
 * two devices set them at once. The device's notifications come from the apps, not the web. */
async function remind() {
  if (!nt.context.can.notify) return;
  await read();
  // What waits first, then what is wanted from then on: one coming due between the two isn't asked for again, for now.
  const waiting = await nt.notify.list();
  const now = new Date();
  const wanted = state.habits
    .flatMap((h) => {
      const at = nextReminder(h, now);
      return at === undefined ? [] : [{ id: h.id, at, title: h.name, body: say().remindBody(h, progress(h, new Date(at))) }];
    })
    .sort((a, b) => a.at - b.at)
    .slice(0, MOST_REMINDERS);
  for (const n of waiting) if (!wanted.some((w) => w.id === n.id)) await nt.notify.cancel(n.id);
  for (const w of wanted) {
    const was = waiting.find((n) => n.id === w.id);
    if (was?.at !== w.at || was.title !== w.title || was.body !== w.body) await nt.notify.schedule(w);
  }
}

const tend = () => {
  void remind().catch(later);
  void putCards().catch(later);
};

const ready = setUp();
ready.then(
  () => {
    moving = false;
    // Check-ins come from the page, the panel, agents and other devices, none of which the background hears of.
    tend();
    setInterval(tend, 60_000);
  },
  (e: unknown) => {
    moving = e;
    throw e;
  },
);

// The buttons on today's card, in phones' widgets and the computer's panel; and those widgets' cards out of date with the
// app closed.
nt.on("card.action", ({ action, item }: { action: string; item?: string }) => ready.then(() => tapped(action, item)).catch(later));
nt.on("card.refresh", () => ready.then(putCards).catch(later));
