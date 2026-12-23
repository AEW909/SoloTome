import { test } from "node:test";
import assert from "node:assert/strict";
import { readSheet, modifier } from "./importer.js";
import { fresh, groups, skillAbility } from "./character.js";
import { restOptions } from "./character.js";
const mock = (pages) => ({
  numPages: pages.length,
  getPage: async (n) => ({
    getAnnotations: async () =>
      Object.entries(pages[n - 1]).map(([fieldName, fieldValue]) => ({
        fieldName,
        fieldValue,
      })),
  }),
});
test("use explicit skill totals and only reported slot headers", async () => {
  const result = await readSheet(
    mock([
      {
        CharacterName: "Sample",
        STR: "17",
        Athletics: "+7",
        "CLASS  LEVEL": "Fighter 2 / Wizard 3",
        "ST Strength": "+6",
        Animal: "-1",
        "Stealth ": " +2",
      },
      { spellHeader5: "=== 2nd LEVEL ===", spellSlotHeader5: "2 Slots OO" },
    ]),
  );
  assert.equal(result.STR, 3);
  assert.equal(result.Athletics, 7);
  assert.equal(result["STR save"], 6);
  assert.equal(result["Animal Handling"], -1);
  assert.equal(result.Stealth, 2);
  assert.equal(result.level, 5);
  assert.equal(result.s1, 2);
  assert.equal(result.s0, undefined);
  assert.equal(modifier(9), -1);
  assert(groups[1].every((s) => groups[0].includes(skillAbility[s])));
});
test("image-only sheets stay manual", async () =>
  assert.equal(await readSheet(mock([{}])), null));
test("short and long recovery are selective and do not consume quantities", () => {
  const b = fresh("Example");
  b.items = ["short", "long", "manual", "other"].map((recovery) => ({
    max: 4,
    count: 1,
    qty: 5,
    recovery,
  }));
  b.slots = [{ max: 2, count: 1 }];
  b.hp = 6;
  b.temp = 3;
  restOptions(b, false).forEach((c) => c.apply());
  assert.deepEqual(
    b.items.map((i) => i.count),
    [4, 1, 1, 1],
  );
  assert.deepEqual([b.hp, b.temp, b.slots[0].count], [6, 3, 1]);
  b.items[0].count = 0;
  restOptions(b, true).forEach((c) => c.apply());
  assert.deepEqual([b.hp, b.temp, b.slots[0].count], [10, 0, 2]);
  assert.deepEqual(
    b.items.map((i) => i.count),
    [4, 4, 1, 1],
  );
  assert(b.items.every((i) => i.qty === 5));
});
