import { test } from "node:test";
import assert from "node:assert/strict";
import { fresh } from "./character.js";
import { migrate, newRun, finish } from "./library.js";

function fixture() {
  const run = {
    ...fresh("First"),
    name: "Hero",
    level: 3,
    started: true,
    sheetKey: "sheet",
    notes: [{ title: "Clue" }],
    history: [{ page: 2 }],
    items: [
      { name: "Wand", count: 2 },
      { name: "Clue", quest: true },
    ],
    slots: [{ max: 3, count: 2 }],
    mods: { Arcana: 4 },
  };
  run.pos[0].page = 18;
  return { id: "one", books: { one: run, two: fresh("Second") } };
}

test("legacy libraries migrate once and retain every run field", () => {
  const old = fixture(),
    data = migrate(structuredClone(old));
  assert.equal(data.id, old.id);
  for (const [id, book] of Object.entries(old.books)) {
    for (const k of Object.keys(book))
      assert.deepEqual(data.books[id][k], book[k]);
    assert.equal(data.books[id].adventureId, id);
  }
  assert.deepEqual(migrate(structuredClone(data)), data);
  assert.equal(data.characters.one.items.length, 1);
});
test("same-book replays and other books isolate character data, sheet changes and journal", () => {
  const data = migrate(fixture()),
    source = structuredClone(data.characters.one);
  const second = data.books[newRun(data, "one", "one")],
    third = data.books[newRun(data, "two", "one")];
  assert.equal(second.number, 2);
  assert.equal(second.adventureId, "one");
  assert.equal(second.sheetKey, "sheet");
  assert.equal(second.pos[0].page, 1);
  assert.deepEqual(second.notes, []);
  assert.deepEqual(second.history, []);
  second.hp--;
  second.items[0].count--;
  second.slots[0].count--;
  second.mods.Arcana++;
  second.sheetKey = "new";
  assert.deepEqual(data.characters.one, source);
  for (const k of Object.keys(source)) assert.deepEqual(third[k], source[k]);
  assert.equal(data.books.one.sheetKey, "sheet");
});
test("completion changes only the selected library character and items", () => {
  const data = migrate(fixture());
  const id = newRun(data, "two", "one");
  data.books.one.level = 5;
  finish(data, "one", "keep");
  assert.equal(data.characters.one.level, 3);
  finish(data, "one", "copy", "Variant", [data.books.one.items[0]]);
  assert.equal(
    Object.values(data.characters).find((c) => c.name === "Variant").level,
    5,
  );
  assert.equal(data.characters.one.level, 3);
  finish(data, "one", "update", "", []);
  assert.equal(data.characters.one.level, 5);
  assert.equal(data.characters.one.items.length, 0);
  assert.equal(data.books[id].level, 3);
  assert.equal(data.books.one.notes.length, 1);
});
