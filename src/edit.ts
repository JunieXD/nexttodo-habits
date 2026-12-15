// The dialog making a habit or changing one, opened by the page with the habit's ID in `args`, or none for a new one:
// it closes with the ID of the habit saved, `{ removed: true }` once it is deleted, or nothing when cancelled.
import "./edit.css";
import { type Fields, type Habit, MOST, NEW_ICON, type Per, glyph, named, read, removeHabit, saveHabit, say, state, title } from "./habits";

const $ = <T extends HTMLElement>(selector: string) => document.querySelector<T>(selector)!;
type Field = HTMLElement & { value: string };

const nameLabel = $("#name-label");
const nameInput = $<HTMLInputElement>("#name");
const oftenCard = $("#often-card");
const often = $(".often");
const lead = $("#lead");
const perWheel = $<Field>("#per");
const timesWheel = $<Field>("#times");
const unit = $("#unit");
const lookRow = $("#look");
const lookLabel = $("#look-label");
const lookGlyph = $("#look-glyph");
const remindRow = $("#remind");
const remindLabel = $("#remind-label");
const atTime = $<Field>("#at");
const saveButton = $("#save");
const cancelButton = $("#cancel");
const removeButton = $("#remove");

const args = nt.context.args as { habit?: string } | undefined;
/** What the form started from, and the look chosen in it. */
let was: Fields = { name: "", times: 3, per: "week", icon: NEW_ICON };
let look: Pick<Fields, "icon" | "color"> = { icon: NEW_ICON };
let habit: Habit | undefined;
/** Saving or deleting it: once, the dialog closing once it is done. */
let busy = false;

const per = () => perWheel.value as Per;

/** The counts how often can be, as many as `per` has room for; the one chosen kept within them. */
function fillTimes() {
  const most = MOST[per()];
  const n = Math.min(Number(timesWheel.value) || was.times, most);
  timesWheel.replaceChildren(...Array.from({ length: most }, (_, i) => new Option(String(i + 1), String(i + 1))));
  timesWheel.value = String(n);
}

/** What is said around the wheels, as they are now. */
const sayUnit = () => (unit.textContent = say().unit(per(), Number(timesWheel.value)));

function draw() {
  const t = say();
  nameLabel.textContent = t.name;
  nameInput.placeholder = t.namePlaceholder;
  // 每 [周] [3] 天, or 3 days a [week]: in the order the language says it.
  lead.textContent = t.lead;
  lead.hidden = !t.lead;
  for (const o of perWheel.querySelectorAll("option")) o.textContent = t.perName[o.value as Per];
  oftenCard.setAttribute("label", t.often);
  perWheel.setAttribute("aria-label", t.often);
  timesWheel.setAttribute("aria-label", t.often);
  sayUnit();
  if (nt.context.language === "zh") often.replaceChildren(lead, perWheel, timesWheel, unit);
  else often.replaceChildren(timesWheel, unit, perWheel);
  lookLabel.textContent = t.look;
  lookGlyph.replaceChildren(glyph(look, 22));
  // Notifications come from the apps, not the web.
  remindRow.hidden = !nt.context.can.notify;
  remindLabel.textContent = t.remind;
  atTime.setAttribute("aria-label", t.remind);
  saveButton.textContent = habit ? t.save : t.create;
  cancelButton.textContent = t.cancel;
  removeButton.textContent = t.remove;
  removeButton.hidden = !habit;
}

async function pickLook() {
  const chosen = await nt.ui.pickLook({ name: title(nameInput.value) || say().newHabit, ...look });
  if (!chosen) return;
  look = { icon: chosen.icon ?? undefined, color: chosen.color ?? undefined };
  draw();
}

/** What the form says, `fields`, changed from what it started from onto `habit` as it is now: what was changed
 * elsewhere meanwhile stays. How often, as one. */
function onto(habit: Habit, fields: Fields): Fields {
  const mine = <K extends keyof Fields>(key: K) => (fields[key] !== was[key] ? fields : habit)[key];
  const often = fields.per !== was.per || fields.times !== was.times ? fields : habit;
  return { name: mine("name"), times: often.times, per: often.per, at: mine("at"), icon: mine("icon"), color: mine("color") };
}

/** Saves what the form says: plugins' pages can't submit forms, so on a click or Enter. */
async function save() {
  // Where reminders can't be set, the one it had stays.
  const fields: Fields = { name: title(nameInput.value), times: Number(timesWheel.value), per: per(), at: nt.context.can.notify ? atTime.value || undefined : was.at, ...look };
  if (!fields.name) return nameInput.focus();
  if (busy) return;
  busy = true;
  try {
    // Changed or deleted elsewhere since it opened.
    await read();
    habit = state.habits.find((h) => h.id === args?.habit);
    if (args?.habit && !habit) return await nt.ui.close();
    const to = habit ? onto(habit, fields) : fields;
    if (named(to.name).some((h) => h.id !== habit?.id)) return await nt.ui.toast(say().exists(to.name));
    await nt.ui.close(await saveHabit(habit, to));
  } catch (e) {
    await nt.ui.toast((e as Error).message);
  } finally {
    busy = false;
  }
}

async function remove() {
  if (!habit || busy) return;
  busy = true;
  try {
    if (!(await nt.ui.confirm(say().removeAsk(habit.name)))) return;
    await removeHabit(habit);
    await nt.ui.close({ removed: true });
  } catch (e) {
    await nt.ui.toast((e as Error).message);
  } finally {
    busy = false;
  }
}

async function start() {
  await read();
  habit = state.habits.find((h) => h.id === args?.habit);
  if (habit) was = { name: habit.name, times: habit.times, per: habit.per, at: habit.at, icon: habit.icon, color: habit.color };
  look = { icon: was.icon, color: was.color };
  nameInput.value = was.name;
  perWheel.value = was.per;
  timesWheel.value = String(was.times);
  fillTimes();
  atTime.value = was.at ?? "";
  draw();
  if (!habit) nameInput.focus();
}

perWheel.addEventListener("change", () => {
  fillTimes();
  sayUnit();
});
timesWheel.addEventListener("change", sayUnit);
lookRow.addEventListener("click", () => void pickLook());
saveButton.addEventListener("click", () => void save());
cancelButton.addEventListener("click", () => {
  if (!busy) void nt.ui.close();
});
removeButton.addEventListener("click", () => void remove());
nameInput.addEventListener("keydown", (e) => {
  if (e.key === "Enter" && !e.isComposing) void save();
});
nt.on("context", draw);
void start();
