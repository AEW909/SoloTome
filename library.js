import { fresh } from "./character.js";

// Keep the V1.2 books map as the playthrough store so old progress stays intact.
// Documents are immutable. Only their keys are shared between copies.
export function snapshot(run, items = run.items) {
  const {
    name,
    level,
    ac,
    max,
    hp,
    temp,
    init,
    insp,
    scores,
    mods,
    slots,
    sheetKey,
  } = run;
  return structuredClone({
    name,
    level,
    ac,
    max,
    hp,
    temp,
    init,
    insp,
    scores,
    mods,
    slots,
    sheetKey,
    items,
  });
}
export function migrate(data) {
  if (data.version === 3) return data;
  if (data.version != null) throw Error("Unsupported library version");
  data.characters = {};
  data.adventures = {};
  for (const [id, run] of Object.entries(data.books)) {
    data.adventures[id] = { title: run.title };
    run.adventureId = id;
    run.number = 1;
    if (run.name || run.sheetKey || Object.keys(run.mods).length) {
      run.characterId = id;
      data.characters[id] = snapshot(
        run,
        run.items.filter((i) => !i.quest),
      );
    }
  }
  data.version = 3;
  return data;
}
export function runs(data, adventureId) {
  return Object.entries(data.books)
    .filter(([, r]) => !adventureId || r.adventureId === adventureId)
    .sort(
      ([a, x], [b, y]) =>
        Number(b === data.id) - Number(a === data.id) ||
        (y.lastPlayed || 0) - (x.lastPlayed || 0),
    );
}
export function newRun(data, adventureId, characterId, label = "") {
  const id = crypto.randomUUID();
  const character = data.characters[characterId];
  const number = runs(data, adventureId).length + 1;
  data.books[id] = {
    ...fresh(data.adventures[adventureId].title),
    ...(character ? structuredClone(character) : {}),
    adventureId,
    characterId: characterId || null,
    number,
    label: label.trim(),
  };
  return id;
}
export function finish(data, id, action, name, items) {
  const run = data.books[id];
  if (action !== "keep") {
    const update = action === "update";
    const target = update ? run.characterId : crypto.randomUUID();
    if (update && !data.characters[target])
      throw Error("Choose a library character first");
    const saved = snapshot(
      run,
      items ?? (update ? data.characters[target].items : []),
    );
    if (!update) saved.name = name.trim();
    if (!saved.name) throw Error("Enter a character name");
    data.characters[target] = saved;
  }
  run.completed = true;
}
