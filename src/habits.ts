import type { Completion, Due, FolderColor, FolderIcon, PluginOp, Task } from "@nexttodo/plugin";

/** How often a habit is to be done: on `times` days a week, or `times` times a day. */
export type Per = "week" | "day";

/** Which days a habit of each day is for: `days` of the week, Monday 1 to Sunday 7, where not all of them; by the official days off
 * where `legal`, as NextTodo's repeats go by them. */
export type Days = { days?: number[]; legal?: true };

/** A habit is a task in the plugin's hidden folder, repeating every day and done once for each check-in: met in a
 * week checked in on `times` days of it, or met on a day checked in `times` times in it. `at` is when to be reminded,
 * `HH:MM`, on this device's clock; on the days it is for. `icon` and `color` are as folders have them. `key` keeps its notes. `since` is the
 * first day it counts on: the day it was made, or of its first check-in, made up or moved from version 1. */
export type Habit = Days & {
  id: string;
  name: string;
  times: number;
  per: Per;
  at?: string;
  icon?: FolderIcon;
  color?: FolderColor;
  from?: string;
  key: string;
  since: string;
  records: Completion[];
  counts: Map<string, number>;
};

/** What a habit is made with or changed to, all of it, in the page's form. */
export type Fields = Pick<Habit, "name" | "times" | "per" | "days" | "legal" | "at" | "icon" | "color">;

/** What a habit's task keeps in its description, the plugin's own in a hidden folder: made, changed, synced, undone
 * and imported along with it, and kept as it is when the plugin is rolled back. `per` is there for a habit of each
 * day alone, as version 2 started out weekly; `from` is the habit of version 1 it was moved from. `key` is the ID the
 * habit was made with, which its notes are kept under: an import gives the task a new ID and keeps the description. */
type About = Days & { times: number; per?: "day"; at?: string; icon?: FolderIcon; color?: FolderColor; from?: string; key: string };
const about = (t: Task) => JSON.parse(t.description) as About;
type Described = Pick<Habit, "times" | "per" | "days" | "legal" | "at" | "icon" | "color" | "from" | "key">;
const describe = ({ times, per, days, legal, at, icon, color, from, key }: Described): string =>
  JSON.stringify({
    times,
    ...(per === "day" && { per, ...(days && { days, ...(legal && { legal }) }) }),
    ...(at && { at }),
    ...(icon && { icon }),
    ...(color && { color }),
    ...(from && { from }),
    key,
  } satisfies About);

/** The icon a habit is made with, unless another is chosen: one of its own, as a folder's is for none. */
export const NEW_ICON: FolderIcon = "target";

/** The most times a habit can be done in its time. */
export const MOST: Record<Per, number> = { week: 7, day: 10 };
/** The most habits with a reminder: as many as a plugin may have waiting on a device, one each. */
export const MOST_REMINDERS = 20;

const DAILY: NonNullable<Due["repeat"]> = { every: 1, unit: "day", from: "due" };

export const WEEKDAYS = [1, 2, 3, 4, 5];
export const WEEKEND = [6, 7];
/** What goes for `days` of the week: all of them, Monday to Friday, the weekend, or some others. */
function pickOf(days: number[] | undefined, said: { all: string; weekdays: string; weekend: string; some(days: number[]): string }) {
  const are = (some: number[]) => String(days) === String(some);
  return !days ? said.all : are(WEEKDAYS) ? said.weekdays : are(WEEKEND) ? said.weekend : said.some(days);
}
/** `days` of the week as a habit keeps them, in order: none for all of them. */
export const chosenDays = (days: number[]) => (days.length === 7 ? undefined : [...days].sort((a, b) => a - b));

const TEXT = {
  zh: {
    thisWeek: "本周",
    lastWeek: "上周",
    weeksAgo: (n: number) => `${n} 周前`,
    earlierWeek: "上一周",
    laterWeek: "下一周",
    backToThisWeek: "回到本周",
    add: "新建",
    create: "添加",
    addFirst: "添加习惯",
    newHabit: "新建习惯",
    editHabit: "编辑习惯",
    edit: "编辑",
    close: "收起",
    save: "保存",
    cancel: "取消",
    name: "名字",
    namePlaceholder: "如“跑步”",
    often: "目标",
    look: "图标和颜色",
    target: ({ times, per, ...days }: Days & { times: number; per: Per }) =>
      per === "week" ? `每周 ${times} 天` : `${TEXT.zh.daysNamed(days)}${days.days ? "每天" : ""} ${times} 次`,
    which: "哪几天",
    daysNamed: ({ days, legal }: Days): string =>
      pickOf(days, {
        all: "每天",
        weekdays: legal ? "法定工作日" : "周一至周五",
        weekend: legal ? "休息日" : "周末",
        some: (days) => `周${days.map((d) => TEXT.zh.days[d - 1]).join("、")}${legal ? "（按调休）" : ""}`,
      }),
    weekday: ["周一", "周二", "周三", "周四", "周五", "周六", "周日"],
    legal: "按调休",
    legalSub: "放假的日子当周末，补班的日子当工作日",
    notToday: "今天无须打卡",
    notThen: "无须打卡",
    lead: "每",
    perName: { week: "周", day: "天" } as Record<Per, string>,
    unit: (per: Per, _times: number) => (per === "week" ? "天" : "次"),
    empty: "从一个小习惯开始",
    emptySub: "设定每周几天或每天几次，做了就打卡",
    weekMet: (now: boolean) => (now ? "本周达标" : "这周达标"),
    todayDone: "今天完成",
    noneToday: "今天没有要打卡的",
    allDone: "今天的都打卡了",
    cardToday: "今天的习惯",
    inARow: ({ per }: Habit, n: number) => `连续 ${n} ${per === "week" ? "周" : "天"}`,
    cardLeft: (names: string[]) => `还差${names.join("、")}`,
    cardWeek: "本周打卡",
    weekFrom: (date: string) => `${date}起`,
    weekOf: (name: string, n: number, of: number) => `${name} ${n}/${of} 天`,
    comma: "，",
    more: (n: number) => `另有 ${n} 个`,
    progress: ({ per, times }: Habit, done: number) => (per === "week" ? `本周 ${done}/${times} 天` : `今天 ${done}/${times} 次`),
    left: ({ per }: Habit, n: number) => (per === "week" ? `还差 ${n} 天` : `还差 ${n} 次`),
    met: "已达标",
    total: ({ per }: Habit) => (per === "week" ? "累计打卡" : "累计达标"),
    running: "当前连续",
    streak: "连续达标",
    dayUnit: "天",
    weekUnit: "周",
    monthMet: ({ per }: Habit, { days, met }: { days: number; met: number }, now: boolean) =>
      `${now ? "本月" : ""}${per === "week" ? `打卡 ${met} 天` : `达标 ${met}/${days} 天 · ${Math.round((met / days) * 100)}%`}`,
    remove: "删除习惯",
    removeAsk: (name: string) => `删除“${name}”及其打卡记录？`,
    days: ["一", "二", "三", "四", "五", "六", "日"],
    earlierMonth: "上个月",
    laterMonth: "下个月",
    today: "今天打卡",
    checkIn: "打卡",
    checkedIn: "已打卡",
    checkedSome: (n: number, of: number) => `打卡 ${n}/${of} 次`,
    missed: "未打卡",
    checkIns: "打卡次数",
    note: "备注",
    notePlaceholder: "这一天的情况，如没做的原因",
    clear: "清空",
    clearAsk: "清空这一天的备注？",
    saved: "已保存",
    notes: "本月备注",
    noNotes: "本月没有备注",
    remind: "提醒",
    remindAt: (at: string) => `${at} 提醒`,
    remindFull: `最多给 ${MOST_REMINDERS} 个习惯设提醒`,
    remindBody: (h: Habit, count: number) => (h.per === "day" ? `今天已打卡 ${count}/${h.times} 次` : `本周已打卡 ${count}/${h.times} 天`),
    noHabit: (name: string) => `没有习惯“${name}”，habits 动作列出所有习惯`,
    afterToday: (date: string, today: string) => `${date} 晚于今天（${today}）`,
    tooMany: (per: Per) => (per === "week" ? "每周最多 7 天" : "每天最多 10 次"),
    daysOfWeek: "days 只用于每天的习惯（per 为 day）；按周的习惯用 times 设每周几天",
    exists: (name: string) => `已有习惯“${name}”`,
    twice: (name: string) => `有不止一个习惯叫“${name}”，请用 habits 动作列出的 ID`,
    moving: "正在搬入旧版的习惯，请稍后再试",
    untitled: "未命名习惯",
  },
  en: {
    thisWeek: "This week",
    lastWeek: "Last week",
    weeksAgo: (n: number) => `${n} weeks ago`,
    earlierWeek: "Previous week",
    laterWeek: "Next week",
    backToThisWeek: "This week",
    add: "New",
    create: "Add",
    addFirst: "Add a habit",
    newHabit: "New habit",
    editHabit: "Edit habit",
    edit: "Edit",
    close: "Close",
    save: "Save",
    cancel: "Cancel",
    name: "Name",
    namePlaceholder: "Such as “Run”",
    often: "Goal",
    look: "Icon and color",
    target: ({ times, per, ...days }: Days & { times: number; per: Per }) =>
      per === "week"
        ? times === 1
          ? "1 day a week"
          : `${times} days a week`
        : `${times === 1 ? "Once a day" : `${times} times a day`}${days.days ? ` on ${TEXT.en.daysNamed(days)}` : ""}`,
    which: "On",
    daysNamed: ({ days, legal }: Days): string =>
      pickOf(days, {
        all: "every day",
        weekdays: legal ? "official workdays" : "weekdays",
        weekend: legal ? "days off" : "weekends",
        some: (days) => `${days.map((d) => TEXT.en.weekday[d - 1]).join(", ")}${legal ? " (by official days off)" : ""}`,
      }),
    weekday: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"],
    legal: "By official days off",
    legalSub: "Days off count as weekend days, weekend workdays as weekdays",
    notToday: "Not today",
    notThen: "not a day it is for",
    lead: "",
    perName: { week: "week", day: "day" } as Record<Per, string>,
    unit: (per: Per, times: number) => `${per === "week" ? "day" : "time"}${times === 1 ? "" : "s"} a`,
    empty: "Start with a small habit",
    emptySub: "Set how many days a week or times a day, and check in when done",
    weekMet: (now: boolean) => (now ? "Met this week" : "Met that week"),
    todayDone: "Done today",
    noneToday: "Nothing to check in today",
    allDone: "All checked in today",
    cardToday: "Today's habits",
    inARow: ({ per }: Habit, n: number) => `${n} ${per === "week" ? "weeks" : "days"} in a row`,
    cardLeft: (names: string[]) => `Left: ${names.join(", ")}`,
    cardWeek: "This week",
    weekFrom: (date: string) => `From ${date}`,
    weekOf: (name: string, n: number, of: number) => `${name} ${n}/${of} days`,
    comma: ", ",
    more: (n: number) => `${n} more`,
    progress: ({ per, times }: Habit, done: number) => (per === "week" ? `This week ${done}/${times} days` : `Today ${done}/${times} times`),
    left: ({ per }: Habit, n: number) => (per === "week" ? `${n} ${n === 1 ? "day" : "days"} to go` : `${n} ${n === 1 ? "time" : "times"} to go`),
    met: "Met",
    total: ({ per }: Habit) => (per === "week" ? "Days checked in" : "Days met"),
    running: "Days in a row",
    streak: "Met in a row",
    dayUnit: "d",
    weekUnit: "wk",
    monthMet: ({ per }: Habit, { days, met }: { days: number; met: number }, now: boolean) =>
      per === "week"
        ? `${now ? "This month: " : ""}checked in on ${met} ${met === 1 ? "day" : "days"}`
        : `${now ? "This month: " : ""}met on ${met} of ${days} days · ${Math.round((met / days) * 100)}%`,
    remove: "Delete habit",
    removeAsk: (name: string) => `Delete “${name}” and its check-ins?`,
    days: ["M", "T", "W", "T", "F", "S", "S"],
    earlierMonth: "Previous month",
    laterMonth: "Next month",
    today: "Check in today",
    checkIn: "Check in",
    checkedIn: "Checked in",
    checkedSome: (n: number, of: number) => `${n} of ${of} times`,
    missed: "Not checked in",
    checkIns: "Check-ins",
    note: "Note",
    notePlaceholder: "How the day went, such as why it was missed",
    clear: "Clear",
    clearAsk: "Clear this day's note?",
    saved: "Saved",
    notes: "Notes this month",
    noNotes: "No notes this month",
    remind: "Reminder",
    remindAt: (at: string) => `Reminder at ${at}`,
    remindFull: `At most ${MOST_REMINDERS} habits can have a reminder`,
    remindBody: (h: Habit, count: number) => (h.per === "day" ? `Checked in ${count} of ${h.times} times today` : `Checked in on ${count} of ${h.times} days this week`),
    noHabit: (name: string) => `No habit “${name}”; the habits action lists them`,
    afterToday: (date: string, today: string) => `${date} is after today, ${today}`,
    tooMany: (per: Per) => (per === "week" ? "At most 7 days a week" : "At most 10 times a day"),
    daysOfWeek: "days is for a habit of each day (per: day); for a weekly one, times says on how many days",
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

/** The official days off and the weekend days worked for them, by day, in the region the settings name, as of the last reading. */
let official = new Map<string, "off" | "work" | undefined>();
/** How many days from today on are looked up, past the longest run of days off to the next day a reminder may be for; and as many before a
 * habit's first day, in the month it is first shown with. */
const AHEAD = 31;

/** Those of the days of `habits` they were not met on, which alone it matters for: each time anew, as the region may have been changed. */
async function lookUp(habits: Habit[]) {
  const end = day(plus(new Date(), AHEAD));
  const unmet = new Set<string>();
  for (const h of habits) {
    for (let date = plus(new Date(`${h.since}T12:00`), -AHEAD); day(date) <= end; date = plus(date, 1)) if (!met(h, day(date))) unmet.add(day(date));
  }
  return new Map(await Promise.all([...unmet].map(async (d) => [d, (await nt.dates.day(d)).holiday] as const)));
}

/** Whether `habit` is for `date`. By the official days off, as NextTodo's repeats: one is a weekend day, for a habit of both; a weekend day
 * worked is a weekday, for one of all five, as none says which of them it makes up for. */
export function isFor({ days, legal }: Habit, date: string) {
  if (!days) return true;
  const has = (some: number[]) => some.every((d) => days.includes(d));
  const is = legal && official.get(date);
  return is === "off" ? has(WEEKEND) : is === "work" ? has(WEEKDAYS) : has([new Date(`${date}T12:00`).getDay() || 7]);
}

/** How many times `habit` was checked in on `date`. */
export const count = (habit: Habit, date: string) => habit.counts.get(date) ?? 0;
/** How many check-ins make a day of `habit` done. */
export const goal = (habit: Habit) => (habit.per === "day" ? habit.times : 1);
export const met = (habit: Habit, date: string) => count(habit, date) >= goal(habit);
/** On how many days of the week starting `start` `habit` was met. */
export const inWeek = (habit: Habit, start: Date) => week(start).filter((d) => met(habit, d)).length;

/** How far `habit` has come on the day of `on`: check-ins that day for a habit of each day, days that week for a
 * weekly one. */
export const progress = (habit: Habit, on = new Date()) => (habit.per === "day" ? count(habit, day(on)) : inWeek(habit, monday(on)));

/** The days in a row up to today `habit` was met, today counted once it is; those it isn't for come between. */
export function daysInARow(habit: Habit) {
  let n = 0;
  for (let date = met(habit, day(new Date())) ? new Date() : plus(new Date(), -1); day(date) >= habit.since; date = plus(date, -1)) {
    if (met(habit, day(date))) n++;
    else if (isFor(habit, day(date))) break;
  }
  return n;
}

/** The days, or the weeks, in a row up to today `habit` was met, today or this week counted once it is. */
export function streak(habit: Habit) {
  if (habit.per === "day") return daysInARow(habit);
  let start = monday(new Date());
  let n = inWeek(habit, start) >= habit.times ? 1 : 0;
  for (start = plus(start, -7); inWeek(habit, start) >= habit.times; start = plus(start, -7)) n++;
  return n;
}

/** Whether `habit` is met in the week starting `start`: on enough days of it, or, of each day, on each of its days it is for and
 * counts on up to today. */
export function weekMet(habit: Habit, start: Date) {
  if (habit.per === "week") return inWeek(habit, start) >= habit.times;
  const today = day(new Date());
  return week(start).every((d) => d < habit.since || d > today || met(habit, d) || !isFor(habit, d));
}

/** Whether the week starting `start` has a day for `habit`, since the first one it counts on. */
export const inWeekOf = (habit: Habit, start: Date) => week(start).some((d) => d >= habit.since && (isFor(habit, d) || met(habit, d)));

/** Whether `habit` was done today: met, or, of a weekly one, checked in. */
export const doneToday = (habit: Habit) => met(habit, day(new Date()));

/** Whether today is one of the days `habit` is to be done on, or it was begun: not of a weekly one met this week on other days, nor of one
 * not for today. */
export const dueToday = (habit: Habit) =>
  count(habit, day(new Date())) > 0 || (habit.per === "day" ? isFor(habit, day(new Date())) : !weekMet(habit, monday(new Date())));

/** On how many days `habit` was met, all told. */
export const daysMet = (habit: Habit) => [...habit.counts.keys()].filter((d) => met(habit, d)).length;

/** Of the days of `month`, its first at noon, `habit` is for and counts on up to today: how many there are, with those it was met on
 * besides, and on how many it was met. */
export function monthMet(habit: Habit, month: Date) {
  const today = day(new Date());
  const length = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
  const days = Array.from({ length }, (_, i) => day(plus(month, i))).filter((d) => d >= habit.since && d <= today && (isFor(habit, d) || met(habit, d)));
  return { days: days.length, met: days.filter((d) => met(habit, d)).length };
}

/** `look`'s icon in its colour, as folders draw theirs. */
export function glyph(look: Pick<Habit, "icon" | "color">, size: number) {
  const g = document.createElement("nt-glyph");
  if (look.icon) g.setAttribute("icon", look.icon);
  if (look.color) g.setAttribute("color", look.color);
  g.setAttribute("size", String(size));
  return g;
}

let reading: Promise<unknown> = Promise.resolve();

/** Reads the habits as they are, one reading after another: an earlier one still looking up its days doesn't put what was before over
 * what a later one read. */
export function read() {
  const done = reading.then(readNow);
  reading = done.catch(() => undefined);
  return done;
}

async function readNow() {
  const { folders, tasks, completions } = await nt.data();
  // One, unless an import brought in another.
  const mine = folders.filter((f) => f.plugin?.id === nt.context.plugin).map((f) => f.id);
  const habits: Habit[] = tasks
    .filter((t) => t.folder_id && mine.includes(t.folder_id))
    // Made at the same time (moved from version 1 at once, or synced through a drive together): in the order the
    // server numbered them, those not numbered yet after, in the order of one change.
    .sort((a, b) => a.created_at - b.created_at || (a.number || Infinity) - (b.number || Infinity) || (a.sort_key < b.sort_key ? -1 : 1))
    .map((t) => {
      const { times, per = "week", days, legal, at, icon, color, from, key } = about(t);
      const records = completions.filter((c) => c.task_id === t.id);
      const counts = new Map<string, number>();
      for (const c of records) if (!c.deleted) counts.set(c.done, (counts.get(c.done) ?? 0) + 1);
      const since = [...counts.keys(), day(new Date(t.created_at))].sort()[0];
      return { id: t.id, name: t.title, times, per, days, legal, at, icon, color, from, key, since, records, counts };
    });
  official = await lookUp(habits.filter((h) => h.legal));
  [state.folder, state.habits] = [mine[0], habits];
}

/** A name as NextTodo takes a title: no control characters, a tab a space, no blanks around. */
export const title = (name: string) => name.replace(/[^\P{Cc}\n\r\t]/gu, "").replace(/\t/g, " ").trim();

export const named = (name: string) => state.habits.filter((h) => h.name === name);

/** Checks `habit` in once on `date`: a time done on that day, due that day for the record to tell of it. */
const checkIn = (habit: string, date: string): PluginOp => ({ op: "task.update", id: habit, due: { date, repeat: DAILY }, done: true, today: date });

/** What makes `habit` checked in `n` times on `date`: check-ins taken back come back before new ones are made, and
 * the latest go first. Two devices offline may each have made one. */
export function countOps(habit: Habit, date: string, n: number): PluginOp[] {
  const kept = habit.records.filter((c) => c.done === date && !c.deleted).sort((a, b) => b.again - a.again || (a.due < b.due ? 1 : -1));
  if (n < kept.length) return kept.slice(0, kept.length - n).map((c) => ({ op: "completion.delete", task_id: habit.id, due: c.due, again: c.again }));
  const taken = habit.records.filter((c) => c.done === date && c.deleted).slice(0, n - kept.length);
  const ops: PluginOp[] = taken.map((c) => ({ op: "completion.restore", task_id: habit.id, due: c.due, again: c.again }));
  for (let i = kept.length + taken.length; i < n; i++) ops.push(checkIn(habit.id, date));
  return ops;
}

let counting: Promise<unknown> = Promise.resolve();

/** Checks `habit` in on `date` as many times as `to` gives for it as it is then: one after another, each by what the one
 * before left, as two taps in a row would otherwise both count from before either. */
export function recount(habit: string, date: string, to: (habit: Habit) => number) {
  const done = counting.then(async () => {
    await read();
    const now = state.habits.find((h) => h.id === habit);
    const ops = now ? countOps(now, date, to(now)) : [];
    if (ops.length) await nt.apply(ops);
  });
  counting = done.catch(() => undefined);
  return done;
}

export const setCount = (habit: string, date: string, n: number) => recount(habit, date, () => n);

/** One more check-in on `date`, or none once it is done that day. */
export const tap = (habit: string, date: string) => recount(habit, date, (h) => (met(h, date) ? 0 : count(h, date) + 1));

const folderOps = (): { folder: string; ops: PluginOp[] } => {
  if (state.folder) return { folder: state.folder, ops: [] };
  const folder = nt.id();
  return { folder, ops: [{ op: "folder.create", id: folder, name: "habits", access: "hidden" }] };
};

const create = (id: string, folder: string, name: string, habit: Omit<Described, "key">): PluginOp => ({
  op: "task.create",
  id,
  folder_id: folder,
  title: name,
  description: describe({ ...habit, key: id }),
  due: { date: day(new Date()), repeat: DAILY },
});

/** Adds a habit of `fields`, making the plugin's folder the first time, or changes `habit` to them, in one change; gives
 * its ID. At most `MOST_REMINDERS` habits have a reminder. */
export async function saveHabit(habit: Habit | undefined, { name, ...about }: Fields) {
  if (about.at && !habit?.at && state.habits.filter((h) => h.at).length >= MOST_REMINDERS) throw new Error(say().remindFull);
  if (habit) {
    await nt.apply([{ op: "task.update", id: habit.id, title: name, description: describe({ ...habit, ...about }) }]);
    return habit.id;
  }
  const id = nt.id();
  const { folder, ops } = folderOps();
  await nt.apply([...ops, create(id, folder, name, about)]);
  return id;
}

/** Changes what `habit` keeps in its description. */
export function change(habit: Habit, to: Partial<Omit<Fields, "name">>) {
  const description = describe({ ...habit, ...to });
  return description === describe(habit) ? Promise.resolve() : nt.apply([{ op: "task.update", id: habit.id, description }]);
}

/** Sets when `habit` reminds, none for `undefined`, by the habits as they are then: at most `MOST_REMINDERS` have a
 * time. */
export async function setReminder(habit: string, at?: string) {
  await read();
  const now = state.habits.find((h) => h.id === habit);
  if (!now) return;
  if (at && !now.at && state.habits.filter((h) => h.at).length >= MOST_REMINDERS) throw new Error(say().remindFull);
  await change(now, { at });
}

export async function removeHabit(habit: Habit) {
  // Not to be moved again from version 1.
  if (habit.from) await nt.storage.remove(`habit:${habit.from}`);
  // Its notes stay: undoing the deletion brings it back with them.
  await nt.apply([{ op: "task.delete", id: habit.id }]);
}

/** A note on a day of a habit, by the habit's `key`, under a key each: two devices writing notes on different days don't
 * overwrite each other. Kept apart from the check-ins, as a day not checked in can have one: why it was missed. */
const noteKey = (key: string, date: string) => `note:${key}:${date}`;
const noteKeys = async (key: string, month = "") => (await nt.storage.keys()).filter((k) => k.startsWith(noteKey(key, month)));

/** The note of the habit of `key` on `date`, `""` for none. */
export const note = async (key: string, date: string) => ((await nt.storage.get(noteKey(key, date))) as string | undefined) ?? "";

/** The notes of the habit of `key` on the days starting `prefix` (`2026-12`, say, or all), by day. */
export async function notes(key: string, prefix = ""): Promise<Map<string, string>> {
  const keys = (await noteKeys(key, prefix)).sort();
  const values = await Promise.all(keys.map((k) => nt.storage.get(k) as Promise<string | undefined>));
  return new Map(keys.flatMap((k, i) => (values[i] ? [[k.slice(noteKey(key, "").length), values[i]] as const] : [])));
}

/** The longest note, as a few paragraphs, in characters as the actions' schema counts them. */
export const NOTE_MAX = 500;

/** Writes the note on `date` of the habit of `key`, none when `text` has nothing to say. */
export function setNote(key: string, date: string, text: string) {
  const note = [...text.trim()].slice(0, NOTE_MAX).join("");
  return note ? nt.storage.set(noteKey(key, date), note) : nt.storage.remove(noteKey(key, date));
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
    if (!moved) moves.push(create(id, folder, title(old.name) || say().untitled, { times: old.times, per: "week", icon: NEW_ICON, from: old.key }));
    const dates = keys.filter((k) => k.startsWith(`done:${old.key}:`)).map((k) => k.split(":")[2]);
    moves.push(...dates.filter((d) => !moved?.records.some((c) => c.done === d)).sort().map((d) => checkIn(id, d)));
  }
  if (!moves.length) return;
  // Two devices making the folder at once: the second to reach the server has its change refused.
  const all = [...ops, ...moves];
  for (let i = 0; i < all.length; i += 1000) await nt.apply(all.slice(i, i + 1000));
}

/** When `habit` is next to remind of itself, in milliseconds since 1970, none without a time: today at its time when
 * that is still to come and it is not met yet, else the next day it is for; a weekly habit met this week waits for Monday. */
export function nextReminder(habit: Habit, now = new Date()): number | undefined {
  if (!habit.at) return undefined;
  const [h, m] = habit.at.split(":").map(Number);
  const at = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate(), h, m).getTime();
  const weekMet = habit.per === "week" && inWeek(habit, monday(now)) >= habit.times;
  const from = weekMet ? plus(monday(now), 7) : at(now) > now.getTime() && !met(habit, day(now)) ? now : plus(now, 1);
  const next = Array.from({ length: AHEAD }, (_, i) => plus(from, i)).find((d) => isFor(habit, day(d)));
  return next && at(next);
}

/** Draws again at midnight: today and the week move on with no data changing. */
let midnight = 0;
export function drawAtMidnight(draw: () => unknown) {
  const now = new Date();
  clearTimeout(midnight);
  midnight = setTimeout(() => void draw(), new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1).getTime() - now.getTime());
}
