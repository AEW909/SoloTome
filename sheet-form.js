import { readSheet, modifier } from "./importer.js";
import { groups, skillAbility } from "./character.js";
import { field, num } from "./ui.js";

export function abilityInputs(b) {
  return groups[0]
    .map(
      (a) =>
        '<div class="ability-input">' +
        field(
          "score" + a,
          a + " score",
          b.scores?.[a],
          "number",
          'min="1" max="99" placeholder="—"',
        ) +
        num(a, "Mod", b.mods[a] || 0, -99) +
        "</div>",
    )
    .join("");
}

export function bindImporter(form, b, attached, pdf) {
  const get = (key) => form.elements.namedItem(key);
  const input = get("sheet");
  const submit = form.querySelector("[type=submit],.primary");
  const status = form.querySelector("#import-status");
  const scan = form.querySelector("#scan");
  const controls = [...form.querySelectorAll("input:not([type=file])")];
  let request = 0;
  const baseline = new Map(controls.map((c) => [c, c.value]));
  const pristine = !b.name && !Object.keys(b.mods).length && b.hp === b.max;
  const setMode = () =>
    groups[0].forEach((a) => (get(a).readOnly = !!get("score" + a).value));
  setMode();
  for (const a of groups[0]) {
    const score = get("score" + a);
    score.oninput = () => {
      setMode();
      if (!score.value || !score.validity.valid) return;
      const next = modifier(+score.value);
      const delta = next - Number(get(a).value);
      get(a).value = next;
      for (const k of [
        ...groups[1].filter((k) => skillAbility[k] === a),
        a + " save",
      ]) {
        get(k).value = Number(get(k).value) + delta;
      }
    };
  }
  function reset() {
    baseline.forEach((v, c) => {
      c.value = v;
      c.classList.remove("changed");
    });
    setMode();
  }
  async function apply(file) {
    const id = ++request;
    reset();
    if (!file && !attached) {
      submit.disabled = false;
      status.textContent = "Enter stats manually or choose a sheet.";
      return;
    }
    submit.disabled = true;
    status.textContent = "Reading character fields locally…";
    let doc;
    try {
      doc = file ? await pdf(file) : attached;
      const values = await readSheet(doc);
      if (id !== request || !form.isConnected) return;
      if (!values) {
        status.textContent =
          "No readable character fields. You can still attach this PDF and enter stats manually.";
        return;
      }
      if (pristine && values.max) values.hp = values.max;
      for (const [key, value] of Object.entries(values)) {
        const control = get(key);
        if (!control) continue;
        if (control.value !== String(value)) control.classList.add("changed");
        control.value = value;
      }
      setMode();
      const count = groups[1].filter((k) => k in values).length;
      const levels = Object.keys(values)
        .filter((k) => /^s\d$/.test(k))
        .map((k) => Number(k[1]) + 1);
      status.textContent =
        "Review " +
        values.name +
        " · " +
        count +
        " skills. " +
        (levels.length
          ? "Spell slots found for level " + levels.join(", ") + ". "
          : "No slot totals found. ") +
        "Check unlisted levels manually. Only Save applies changes.";
      const undo = document.createElement("button");
      undo.type = "button";
      undo.textContent = "Keep previous stats";
      undo.className = "ghost";
      undo.onclick = () => {
        reset();
        status.textContent =
          "Previous values restored. You can still save the PDF.";
      };
      status.append(undo);
    } catch {
      if (id === request)
        status.textContent =
          "Could not read this sheet. Check the PDF or enter the values manually.";
    } finally {
      if (id === request) submit.disabled = false;
      if (file && doc) await doc.loadingTask.destroy();
    }
  }
  input.onchange = () => apply(input.files[0]);
  if (scan) {
    scan.onclick = () => apply(input.files[0]);
    if (!b.name && !Object.keys(b.mods).length) apply();
  }
}
