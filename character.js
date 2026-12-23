const abilities = "STR DEX CON INT WIS CHA".split(" ");
export const skillAbility = {
  Acrobatics: "DEX",
  "Animal Handling": "WIS",
  Arcana: "INT",
  Athletics: "STR",
  Deception: "CHA",
  History: "INT",
  Insight: "WIS",
  Intimidation: "CHA",
  Investigation: "INT",
  Medicine: "WIS",
  Nature: "INT",
  Perception: "WIS",
  Performance: "CHA",
  Persuasion: "CHA",
  Religion: "INT",
  "Sleight of Hand": "DEX",
  Stealth: "DEX",
  Survival: "WIS",
};
const groups = [
  abilities,
  Object.keys(skillAbility),
  abilities.map((a) => a + " save"),
];
function fresh(title) {
  return {
    title,
    name: "",
    level: 1,
    hp: 10,
    max: 10,
    temp: 0,
    ac: 10,
    init: 0,
    insp: 0,
    slots: [],
    mods: {},
    items: [],
    notes: [],
    pos: [
      { page: 1, z: 1 },
      { page: 1, z: 1 },
    ],
    history: [],
  };
}

export { groups, fresh };
export function restOptions(b, long) {
  const options = [];
  const add = (label, obj, key, target) => {
    if (obj[key] !== target)
      options.push({
        label,
        from: obj[key],
        to: target,
        apply: () => (obj[key] = target),
      });
  };
  if (long) {
    add("Hit points", b, "hp", b.max);
    add("Temporary HP", b, "temp", 0);
    b.slots.forEach((slot, i) =>
      add("Level " + (i + 1) + " spell slots", slot, "count", slot.max),
    );
  }
  for (const it of b.items) {
    if (it.max && (it.recovery === "short" || (long && it.recovery === "long")))
      add(it.name, it, "count", it.max);
  }
  return options;
}
