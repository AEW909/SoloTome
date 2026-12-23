import { groups } from "./character.js";
const [abilities, skills] = groups;
const saveNames = [
  "Strength",
  "Dexterity",
  "Constitution",
  "Intelligence",
  "Wisdom",
  "Charisma",
];
const normalize = (name) => name.toLowerCase().replace(/[^a-z0-9]/g, "");
const integer = (value) =>
  /^[+-]?\d+$/.test(value) ? Number(value) : undefined;
export const modifier = (score) => Math.floor((score - 10) / 2);

// Read the named widget values, including exports with no document-level AcroForm.
export async function readSheet(doc) {
  const fields = new Map();
  const result = {};
  const collect = async (page) => {
    const annotations = await (await doc.getPage(page)).getAnnotations();
    for (const { fieldName, fieldValue } of annotations) {
      if (!fieldName || typeof fieldValue !== "string" || !fieldValue.trim())
        continue;
      fields.set(normalize(fieldName), fieldValue.trim());
    }
  };
  await collect(1);
  const get = (k) => fields.get(normalize(k));
  if (!get("CharacterName") || !abilities.some((a) => get(a) || get(a + "mod")))
    return null;
  result.name = get("CharacterName");
  const levels = [...(get("Class Level") || "").matchAll(/\b(\d{1,2})\b/g)];
  if (levels.length)
    result.level = levels.reduce((n, m) => n + Number(m[1]), 0);
  function set(key, value) {
    if (Number.isSafeInteger(value)) result[key] = value;
  }
  set("ac", integer(get("AC")));
  set("init", integer(get("Init")));
  set("max", integer(get("MaxHP")));
  abilities.forEach((a, i) => {
    const score = integer(get(a));
    set("score" + a, score);
    set(a, score === undefined ? integer(get(a + "mod")) : modifier(score));
    set(a + " save", integer(get("ST " + saveNames[i])));
  });
  for (const skill of skills)
    set(
      skill,
      integer(
        get(skill) ?? (skill === "Animal Handling" ? get("Animal") : undefined),
      ),
    );
  // Spell headings can be repeated on continuation pages. Never infer missing tiers.
  for (let n = 2; n <= doc.numPages; n++) {
    fields.clear();
    await collect(n);
    for (const [key, value] of fields) {
      const header = /^spellheader(\d+)$/.exec(key);
      const level = /\b([1-9])(?:st|nd|rd|th)\s+level\b/i.exec(value);
      if (!header || !level) continue;
      const slots = /^(\d+)\s+slots?\b/i.exec(
        get("spellSlotHeader" + header[1]),
      );
      if (slots) set("s" + (Number(level[1]) - 1), Number(slots[1]));
    }
  }
  return result;
}
