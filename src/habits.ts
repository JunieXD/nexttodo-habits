import type { Completion, Due, PluginOp, Task } from "@nexttodo/plugin";

/** A habit is a task in the plugin's hidden folder, repeating every day and done on each day checked in on; met in
 * a week done `times` times in it. */
export type Habit = { id: string; name: string; times: number; from?: string; records: Completion[]; days: Set<string> };

/** What a habit's task keeps in its description, the plugin's own in a hidden folder: made, changed, synced, undone
 * and imported along with it, and kept as it is when the plugin is rolled back. `from` is the habit of version 1 it
 * was moved from. */
type About = { times: number; from?: string };
const about = (t: Task) => JSON.parse(t.description) as About;

const DAILY: NonNullable<Due["repeat"]> = { every: 1, unit: "day", from: "due" };


const TEXT = {
  zh: {
    edit: "编辑",
    done: "完成",
    add: "添加",
    name: "新习惯，如“跑步”",
    times: (n: number) => `每周 ${n} 次`,
    timesOf: (name: string) => (name ? `“${name}”每周次数` : "每周次数"),
    streak: (n: number) => `连续 ${n} 周达标`,
    empty: "暂无习惯",
    emptySub: "在下方添加习惯，设定每周次数",
    remove: "删除",
    removeAsk: (name: string) => `删除“${name}”及其打卡记录？`,
    days: ["一", "二", "三", "四", "五", "六", "日"],
    earlier: "上一周",
    later: "下一周",
    today: "今天打卡",
    noHabit: (name: string) => `没有习惯“${name}”，habits 动作列出所有习惯`,
    afterToday: (date: string, today: string) => `${date} 晚于今天（${today}）`,
    exists: (name: string) => `已有习惯“${name}”`,
    twice: (name: string) => `有不止一个习惯叫“${name}”，请用 habits 动作列出的 ID`,
    moving: "正在搬入旧版的习惯，请稍后再试",
    untitled: "未命名习惯",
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
    noHabit: (name: string) => `No habit “${name}”; the habits action lists them`,
    afterToday: (date: string, today: string) => `${date} is after today, ${today}`,
    exists: (name: string) => `There is a habit “${name}” already`,
    twice: (name: string) => `More than one habit is called “${name}”; give its ID from the habits action`,
    moving: "Moving the habits of the old version in; try again in a moment",
    untitled: "Untitled habit",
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
  /** Where new habits go. */
  folder: undefined as string | undefined,
  /** In the order they were added. */
  habits: [] as Habit[],
};

/** How many of `days` are in the week starting `start`. */
export const inWeek = (days: Set<string>, start: Date) => week(start).filter((d) => days.has(d)).length;

/** The weeks in a row up to this one the habit was met, this one counted once it is. */
export function streak(habit: Habit) {
  let start = monday(new Date());
  let n = inWeek(habit.days, start) >= habit.times ? 1 : 0;
  for (start = plus(start, -7); inWeek(habit.days, start) >= habit.times; start = plus(start, -7)) n++;
  return n;
}

export async function read() {
  const { folders, tasks, completions } = await nt.data();
  // One, unless an import brought in another.
  const mine = folders.filter((f) => f.plugin?.id === nt.context.plugin).map((f) => f.id);
  state.folder = mine[0];
  state.habits = tasks
    .filter((t) => t.folder_id && mine.includes(t.folder_id))
    // Made at the same time (moved from version 1 at once, or synced through a drive together): in the order the
    // server numbered them, those not numbered yet after, in the order of one change.
    .sort((a, b) => a.created_at - b.created_at || (a.number || Infinity) - (b.number || Infinity) || (a.sort_key < b.sort_key ? -1 : 1))
    .map((t) => {
      const records = completions.filter((c) => c.task_id === t.id);
      const days = new Set(records.filter((c) => !c.deleted).map((c) => c.done));
      return { id: t.id, name: t.title, ...about(t), records, days };
    });
}

/** A name as NextTodo takes a title: no control characters, a tab a space, no blanks around. */
export const title = (name: string) => name.replace(/[^\P{Cc}\n\r\t]/gu, "").replace(/\t/g, " ").trim();

export const named = (name: string) => state.habits.filter((h) => h.name === name);

/** Checks `habit` in on `date`: a time done on that day, due that day for the record to tell of it. */
const checkIn = (habit: string, date: string): PluginOp => ({ op: "task.update", id: habit, due: { date, repeat: DAILY }, done: true, today: date });

/** What checks `habit` in on `date`, bringing back a check-in taken back rather than adding one. */
export function checkInOps(habit: Habit, date: string): PluginOp[] {
  if (habit.days.has(date)) return [];
  const taken = habit.records.find((c) => c.deleted && c.done === date);
  return [taken ? { op: "completion.restore", task_id: habit.id, due: taken.due, again: taken.again } : checkIn(habit.id, date)];
}

/** What takes back `habit`'s check-ins on `date`: two devices offline may each have made one. */
export const uncheckOps = (habit: Habit, date: string): PluginOp[] =>
  habit.records
    .filter((c) => !c.deleted && c.done === date)
    .map((c) => ({ op: "completion.delete", task_id: habit.id, due: c.due, again: c.again }));

export const toggle = (habit: Habit, date: string) => nt.apply(habit.days.has(date) ? uncheckOps(habit, date) : checkInOps(habit, date));

const folderOps = (): { folder: string; ops: PluginOp[] } => {
  if (state.folder) return { folder: state.folder, ops: [] };
  const folder = nt.id();
  return { folder, ops: [{ op: "folder.create", id: folder, name: "habits", access: "hidden" }] };
};

const create = (id: string, folder: string, name: string, about: About): PluginOp => ({
  op: "task.create",
  id,
  folder_id: folder,
  title: name,
  description: JSON.stringify(about),
  due: { date: day(new Date()), repeat: DAILY },
});

/** Adds a habit, making the plugin's folder the first time; gives its ID. */
export async function addHabit(name: string, times: number) {
  const id = nt.id();
  const { folder, ops } = folderOps();
  await nt.apply([...ops, create(id, folder, name, { times })]);
  return id;
}

export const setTimes = ({ id, times, from }: Habit, to: number) =>
  times === to ? Promise.resolve() : nt.apply([{ op: "task.update", id, description: JSON.stringify({ times: to, from }) }]);

export async function removeHabit(habit: Habit) {
  // Not to be moved again from version 1.
  if (habit.from) await nt.storage.remove(`habit:${habit.from}`);
  await nt.apply([{ op: "task.delete", id: habit.id }]);
}

/** Version 1 kept a habit in `nt.storage` under `habit:<id>` and each check-in under `done:<id>:<date>`. */
type Old = { name: string; times: number; added: number };

/** Moves version 1's habits and check-ins not moved yet, as NextTodo opens. Their keys stay: a check-in made offline
 * in version 1 can still arrive, and rolling the plugin back brings back the keys there were, with what is added in
 * version 1 then. Only what is added moves: a habit moved already keeps what version 2 has, and a day with a record,
 * taken back or not, was moved. */
export async function setUp() {
  await read();
  const keys = await nt.storage.keys();
  const olds = await Promise.all(
    keys.filter((k) => k.startsWith("habit:")).map(async (k) => ({ key: k.slice("habit:".length), ...((await nt.storage.get(k)) as Old) })),
  );
  const { folder, ops } = folderOps();
  const moves: PluginOp[] = [];
  for (const old of olds.sort((a, b) => a.added - b.added)) {
    const moved = state.habits.find((h) => h.from === old.key);
    const id = moved?.id ?? nt.id();
    // Version 1 took a name of control characters alone, as some chat apps copy emoji.
    if (!moved) moves.push(create(id, folder, title(old.name) || say().untitled, { times: old.times, from: old.key }));
    const dates = keys.filter((k) => k.startsWith(`done:${old.key}:`)).map((k) => k.split(":")[2]);
    moves.push(...dates.filter((d) => !moved?.records.some((c) => c.done === d)).sort().map((d) => checkIn(id, d)));
  }
  if (!moves.length) return;
  // Two devices making the folder at once: the second to reach the server has its change refused.
  const all = [...ops, ...moves];
  for (let i = 0; i < all.length; i += 1000) await nt.apply(all.slice(i, i + 1000));
}

/** Draws again at midnight: today and the week move on with no data changing. */
let midnight = 0;
export function drawAtMidnight(draw: () => unknown) {
  const now = new Date();
  clearTimeout(midnight);
  midnight = setTimeout(() => void draw(), new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1).getTime() - now.getTime());
}
