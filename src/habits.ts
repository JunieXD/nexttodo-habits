import type { NtError } from "@nexttodo/plugin";

/** A habit, met in a week done `times` times in it; in the order `added`, in milliseconds. */
export type Habit = { id: string; name: string; times: number; added: number };

// Each habit and each check-in is a key of its own: the same key written on two devices keeps what reached
// the server last, so a list or a count in one key would lose one device's change to the other's.
export const habitKey = (id: string) => `habit:${id}`;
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
    earlier: "上一周",
    later: "下一周",
    today: "今天打卡",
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
    earlier: "Previous week",
    later: "Next week",
    today: "Check in today",
  },
};
export const say = () => TEXT[nt.context.language];

/** `date` plus `days`, at noon so that a change of clocks doesn't move it to another day. */
export const plus = (date: Date, days: number) => new Date(date.getFullYear(), date.getMonth(), date.getDate() + days, 12);
export const day = (date: Date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
/** The Monday of `date`'s week. */
export const monday = (date: Date) => plus(date, -((date.getDay() + 6) % 7));
/** The days of the week starting `start`. */
export const week = (start: Date) => Array.from({ length: 7 }, (_, i) => day(plus(start, i)));

export const state = {
  habits: [] as Habit[],
  /** The days each habit was done on, `YYYY-MM-DD`, by its id. */
  checks: new Map<string, Set<string>>(),
};

export const doneOn = (habit: Habit) => state.checks.get(habit.id) ?? new Set<string>();

/** How many of `done` are in the week starting `start`. */
export const inWeek = (done: Set<string>, start: Date) => week(start).filter((d) => done.has(d)).length;

/** The weeks in a row up to this one the habit was met, this one counted once it is. */
export function streak(habit: Habit) {
  const done = doneOn(habit);
  let start = monday(new Date());
  let n = inWeek(done, start) >= habit.times ? 1 : 0;
  for (start = plus(start, -7); inWeek(done, start) >= habit.times; start = plus(start, -7)) n++;
  return n;
}

export async function read() {
  const keys = await nt.storage.keys();
  const kept = await Promise.all(
    keys.filter((k) => k.startsWith("habit:")).map(async (k) => {
      const value = (await nt.storage.get(k)) as Omit<Habit, "id"> | undefined;
      return value && { ...value, id: k.slice("habit:".length) };
    }),
  );
  state.habits = kept.filter((h) => h !== undefined).sort((a, b) => a.added - b.added);
  state.checks = new Map();
  for (const k of keys.filter((k) => k.startsWith("done:"))) {
    const [, id, date] = k.split(":");
    state.checks.set(id, (state.checks.get(id) ?? new Set()).add(date));
  }
}

/** Checks habit `id` in on `date`, or takes the check-in back; drawn again as `data` tells of it. */
export async function toggle(id: string, date: string) {
  if (state.checks.get(id)?.has(date)) await nt.storage.remove(checkKey(id, date));
  else await nt.storage.set(checkKey(id, date), true);
}

/** Takes off up to `most` check-ins of habits deleted, each a write of its own: a plugin makes 60 a minute at
 * most, and check-ins want some of them. What is left goes the next time, as does all once they run out. */
export async function tidy(most: number) {
  const kept = new Set(state.habits.map((h) => h.id));
  const gone = [...state.checks].filter(([id]) => !kept.has(id)).flatMap(([id, dates]) => [...dates].map((d) => checkKey(id, d)));
  try {
    for (const key of gone.slice(0, most)) await nt.storage.remove(key);
  } catch (e) {
    if ((e as NtError).code !== "too_fast") throw e;
  }
}

/** Draws again at midnight: today and the week move on with no data changing. */
let midnight = 0;
export function drawAtMidnight(draw: () => unknown) {
  const now = new Date();
  clearTimeout(midnight);
  midnight = setTimeout(() => void draw(), new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1).getTime() - now.getTime());
}
