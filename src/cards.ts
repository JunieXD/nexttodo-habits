// The cards for the widgets, the computer's panel and other plugins' pages: today's habits, to check in with, and the week's
// check-ins.
import type { Card } from "@nexttodo/plugin";
import { type Habit, count, day, doneToday, dueToday, goal, inWeek, inWeekOf, isFor, met, monday, plus, progress, read, recount, say, state, streak, week, weekMet } from "./habits";

/** How many habits today's card has a button for, and the week's a row: as many as a widget has room for, and well within a
 * card's 4 KB. */
const BUTTONS = 12;
const ROWS = 8;
/** How much of a habit's name a button has room for. */
const NAME = 16;
/** How long a card's text may be. */
const TEXT = 200;
const cut = (s: string, to: number) => ([...s].length > to ? `${[...s].slice(0, to - 1).join("")}…` : s);

const escaped = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
const monthDay = (date: Date) => new Intl.DateTimeFormat(nt.context.language === "zh" ? "zh-CN" : "en-US", { month: "short", day: "numeric" }).format(date);

/** A habit's button on today's card: says what a tap on it is to do as it shows, one more check-in or none any more, for a
 * second tap before the card is drawn anew not to take the first one back. */
function button(h: Habit, today: string) {
  const t = say();
  const [n, of, on, due] = [count(h, today), goal(h), met(h, today), dueToday(h)];
  const name = escaped(cut(h.name, NAME));
  const how = on ? t.checkedIn : !due ? t.weekMet(true) : n ? t.checkedSome(n, of) : t.missed;
  const far = h.per === "week" || of > 1 ? `<small>${progress(h)}/${h.times}</small>` : "";
  return `<span data-action="${on ? "clear" : "check"} ${h.id}" aria-label="${name}${t.comma}${how}"${on ? ' class="on"' : due ? "" : ' class="more"'}><i${n && !on ? ` style="--part:${Math.round((n / of) * 100)}%"` : ""}></i><b>${name}</b>${far}</span>`;
}

/** What a phone's widget lists of today's card, a row a habit to do today, or done, to tick off: since API 1.13, newer than this plugin asks for. */
const LISTED = 40;
const row = (h: Habit) => ({
  id: h.id,
  title: cut(h.name, 100),
  done: doneToday(h),
  open: "week",
  ...((h.per === "week" || h.times > 1) && { value: `${progress(h)}/${h.times}` }),
  ...(streak(h) > 1 && { text: say().inARow(h, streak(h)) }),
});

/** Today's: a button for each habit there is to do, or was, and how many are done; last, those of a week met on other days
 * already, to be done once more. It says the day it is of: where nothing
 * runs to bring it up to date, it stays as it was. */
function today(): Card {
  const t = say();
  const now = new Date();
  const due = state.habits.filter(dueToday);
  const left = due.filter((h) => !doneToday(h));
  const done = due.length - left.length;
  const text = !due.length ? t.noneToday : left.length ? t.cardLeft(left.map((h) => (h.per === "day" && h.times > 1 ? `${h.name} ${progress(h)}/${h.times}` : h.name))) : t.allDone;
  const more = state.habits.filter((h) => h.per === "week" && !dueToday(h));
  const shown = [...(due.length > BUTTONS ? [...left, ...due.filter(doneToday)] : due), ...more].slice(0, BUTTONS);
  const head = `<div class="top"><b>${t.cardToday}</b><small>${monthDay(now)}</small>${due.length ? `<span>${done}/${due.length}</span>` : ""}</div>`;
  return {
    title: t.cardToday,
    text: cut(`${monthDay(now)} · ${text}`, TEXT),
    ...(due.length > 0 && { value: `${done}/${due.length}`, progress: done / due.length }),
    html: `<div class="today">${head}${shown.length ? `<div class="buttons" style="--n:${shown.length}">${shown.map((h) => button(h, day(now))).join("")}</div>` : `<small>${t.noneToday}</small>`}</div>`,
    rows: due.slice(0, LISTED).map(row),
  } as Card;
}

/** The week's: a row a habit, a dot a day. */
function thisWeek(): Card {
  const t = say();
  const now = day(new Date());
  const start = monday(new Date());
  const dates = week(start);
  const dot = (h: Habit, d: string) => {
    const of = met(h, d) ? "on" : count(h, d) > 0 ? "part" : d > now || d < h.since || !isFor(h, d) ? "off" : "";
    return `<i${of && ` class="${of}"`}></i>`;
  };
  const shown = state.habits.slice(0, ROWS);
  const rows = shown.map((h) => `<div class="row"><span>${escaped(h.name)}</span>${dates.map((d) => dot(h, d)).join("")}</div>`).join("");
  const more = state.habits.length - shown.length;
  const head = `<div class="row head"><span>${escaped(t.cardWeek)}</span>${t.days.map((d, i) => (dates[i] === now ? `<b>${d}</b>` : `<small>${d}</small>`)).join("")}</div>`;
  const counted = state.habits.filter((h) => inWeekOf(h, start));
  const done = counted.filter((h) => weekMet(h, start)).length;
  return {
    title: t.cardWeek,
    value: `${done}/${counted.length}`,
    text: cut(`${t.weekFrom(monthDay(start))} · ${state.habits.map((h) => t.weekOf(h.name, inWeek(h, start), h.per === "week" ? h.times : dates.filter((d) => isFor(h, d) || met(h, d)).length)).join(t.comma)}`, TEXT),
    progress: counted.length ? done / counted.length : 0,
    html: `<div class="habits">${head}${rows}${more ? `<small class="more">${t.more(more)}</small>` : ""}</div>`,
  };
}

/** What the cards were last made of, for every device to see that there is nothing to write: the cards themselves may be in
 * another device's language. `day` is the day they are of: one a day behind, in another time zone, leaves them. */
const MADE = "cards";
type Made = { day: string; of: string };

async function put() {
  await read();
  const now = day(new Date());
  const dates = week(monday(new Date()));
  const of = JSON.stringify(state.habits.map((h) => [h.id, h.name, h.times, h.per, h.since, dueToday(h), streak(h), ...dates.map((d) => [count(h, d), isFor(h, d)])]));
  const made = (await nt.storage.get(MADE)) as Made | undefined;
  // Further ahead, they are of a clock set wrong, and would stay as they are till then.
  const ahead = made && made.day > now && made.day <= day(plus(new Date(), 1));
  if (ahead || (made?.day === now && made.of === of)) return;
  if (!made && !state.habits.length) return;
  await nt.cards.set(state.habits.length ? { today: today(), week: thisWeek() } : { today: null, week: null });
  await nt.storage.set(MADE, { day: now, of } satisfies Made);
}

let putting: Promise<unknown> = Promise.resolve();

/** Puts the cards as they are now, should what they are made of have changed, one after another; none without habits. */
export function putCards() {
  const done = putting.then(put);
  putting = done.catch(() => undefined);
  return done;
}

/** Writing too fast, or while an agent's action that changes nothing runs: what is left waits for the next round. */
export const later = (e: unknown) => {
  const { name, code } = e as { name?: string; code?: string };
  if (name !== "NtError" || (code !== "too_fast" && code !== "forbidden")) throw e;
};

let soon: ReturnType<typeof setTimeout> | undefined;

/** After a change here: once a run of taps is over, as writing is limited. */
export function putCardsSoon() {
  clearTimeout(soon);
  soon = setTimeout(() => void putCards().catch(later), 1000);
}

/** Does as the button of today's card says that was tapped, `action`, or the circle of its row of habit `item`, and puts the cards as they are then. */
export async function tapped(action: string, item?: string) {
  const [what, habit = item!] = action.split(" ");
  const today = day(new Date());
  await recount(habit, today, (h) => (what === "check" ? count(h, today) + (met(h, today) ? 0 : 1) : 0));
  await putCards();
}
