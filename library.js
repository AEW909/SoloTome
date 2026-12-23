import { fresh } from "./character.js";

export function avatarFor(data, character) {
  if (character.avatarOverride) return character.avatar;
  const original = data.characters[character.characterId];
  return original && Object.hasOwn(original, "avatar")
    ? original.avatar
    : character.avatar;
}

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
    ...(run.avatar !== undefined ? { avatar: run.avatar } : {}),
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
export function renameAdventure(data, id, title) {
  title = title.trim();
  if (!title) throw Error("Enter an adventure title.");
  data.adventures[id].title = title;
  for (const [, run] of runs(data, id)) run.title = title;
}
export function deleteAdventure(data, id) {
  if (!data.adventures[id]?.archived)
    throw Error("Archive the adventure before deleting it.");
  for (const [runId] of runs(data, id)) delete data.books[runId];
  delete data.adventures[id];
}
export function deleteCharacter(data, id) {
  if (!data.characters[id]?.archived)
    throw Error("Archive the character before deleting it.");
  for (const run of Object.values(data.books)) {
    if (run.characterId === id) {
      run.avatar = avatarFor(data, run);
      run.characterId = null;
    }
  }
  delete data.characters[id];
}
export function newRun(data, adventureId, characterId, label = "") {
  if (!data.adventures[adventureId] || data.adventures[adventureId].archived)
    throw Error("Choose an active adventure.");
  const id = crypto.randomUUID();
  const character = data.characters[characterId];
  if (characterId && (!character || character.archived))
    throw Error("Choose an active character.");
  const number =
    Math.max(0, ...runs(data, adventureId).map(([, run]) => run.number)) + 1;
  data.books[id] = {
    ...fresh(data.adventures[adventureId].title),
    ...(character ? structuredClone(character) : {}),
    adventureId,
    characterId: characterId || null,
    number,
    label: label.trim(),
  };
  if (character) delete data.books[id].avatar;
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
      { ...run, avatar: avatarFor(data, run) },
      items ?? (update ? data.characters[target].items : []),
    );
    if (!update) saved.name = name.trim();
    if (!saved.name) throw Error("Enter a character name");
    if (update && data.characters[target].archived) saved.archived = true;
    data.characters[target] = saved;
  }
  run.completed = true;
}
