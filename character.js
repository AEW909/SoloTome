const abilities = "STR DEX CON INT WIS CHA".split(" ");
const skills =
  "Acrobatics,Animal Handling,Arcana,Athletics,Deception,History,Insight,Intimidation,Investigation,Medicine,Nature,Perception,Performance,Persuasion,Religion,Sleight of Hand,Stealth,Survival".split(
    ",",
  );
const groups = [abilities, skills, abilities.map((a) => a + " save")];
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
