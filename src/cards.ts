// The cards for the widgets, the computer's panel and other plugins' pages: today's habits, and the week's check-ins.
import type { Card } from "@nexttodo/plugin";
import { type Habit, count, day, doneToday, dueToday, inWeek, met, monday, progress, read, say, state, week, weekMet } from "./habits";

/** How many habits the week's card has a row for: as many as a widget has room for, and well within a card's 4 KB. */
const ROWS = 8;
/** How long a card's text may be. */
const TEXT = 200;
const cut = (s: string) => ([...s].length > TEXT ? `${[...s].slice(0, TEXT - 1).join("")}…` : s);

const escaped = (s: string) => s.replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[c]!);
const monthDay = (date: Date) => new Intl.DateTimeFormat(nt.context.language === "zh" ? "zh-CN" : "en-US", { month: "short", day: "numeric" }).format(date);

/** Today's: how many are done of those there are to do, and which are left. It says the day it is of: with no app open, it
 * stays as it was. */
function today(): Card {
  const t = say();
  const now = new Date();
  const due = state.habits.filter(dueToday);
  const left = due.filter((h) => !doneToday(h));
  const done = due.length - left.length;
  const text = !due.length ? t.noneToday : left.length ? t.cardLeft(left.map((h) => (h.per === "day" && h.times > 1 ? `${h.name} ${progress(h)}/${h.times}` : h.name))) : t.allDone;
  return {
    title: t.cardToday,
    text: cut(`${monthDay(now)} · ${text}`),
    ...(due.length > 0 && { value: `${done}/${due.length}`, progress: done / due.length }),
  };
}

/** The week's: a row a habit, a dot a day. */
function thisWeek(): Card {
  const t = say();
  const now = day(new Date());
  const start = monday(new Date());
  const dates = week(start);
  const dot = (h: Habit, d: string) => {
    const of = met(h, d) ? "on" : count(h, d) > 0 ? "part" : d > now || d < h.since ? "off" : "";
    return `<i${of && ` class="${of}"`}></i>`;
  };
  const shown = state.habits.slice(0, ROWS);
  const rows = shown.map((h) => `<div class="row"><span>${escaped(h.name)}</span>${dates.map((d) => dot(h, d)).join("")}</div>`).join("");
  const more = state.habits.length - shown.length;
  const head = `<div class="row head"><span>${escaped(t.cardWeek)}</span>${t.days.map((d, i) => (dates[i] === now ? `<b>${d}</b>` : `<small>${d}</small>`)).join("")}</div>`;
  const done = state.habits.filter((h) => weekMet(h, start)).length;
  return {
    title: t.cardWeek,
    value: `${done}/${state.habits.length}`,
    text: cut(`${t.weekFrom(monthDay(start))} · ${state.habits.map((h) => t.weekOf(h.name, inWeek(h, start), h.per === "week" ? h.times : 7)).join(t.comma)}`),
    progress: done / state.habits.length,
    html: `<div class="habits">${head}${rows}${more ? `<small class="more">${t.more(more)}</small>` : ""}</div>`,
  };
}

/** What the cards were last made of, for every device to see that there is nothing to write: the cards themselves may be in
 * another device's language. `day` is the day they are of: one behind, in another time zone, leaves them. */
const MADE = "cards";
type Made = { day: string; of: string };

/** Puts the cards as they are now, should what they are made of have changed; none without habits. */
export async function putCards() {
  await read();
  const now = day(new Date());
  const dates = week(monday(new Date()));
  const of = JSON.stringify(state.habits.map((h) => [h.name, h.times, h.per, h.since, ...dates.map((d) => count(h, d))]));
  const made = (await nt.storage.get(MADE)) as Made | undefined;
  if (made && (made.day > now || (made.day === now && made.of === of))) return;
  if (!made && !state.habits.length) return;
  await nt.cards.set(state.habits.length ? { today: today(), week: thisWeek() } : { today: null, week: null });
  await nt.storage.set(MADE, { day: now, of } satisfies Made);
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
