import { esc, field, num } from "./ui.js";

import { restOptions } from "./character.js";
const policies = {
  manual: "Manual",
  short: "Short or long rest",
  long: "Long rest",
  other: "Other trigger",
};
export function recoveryFields(item) {
  return (
    '<label>Recover charges<select name="recovery">' +
    Object.entries(policies)
      .map(
        ([key, label]) =>
          '<option value="' +
          key +
          '" ' +
          (item.recovery === key ? "selected" : "") +
          ">" +
          label +
          "</option>",
      )
      .join("") +
    "</select></label>" +
    field(
      "trigger",
      "Other trigger (optional)",
      item.trigger,
      "text",
      'placeholder="e.g. At dawn"',
    )
  );
}
export function recoveryText(item) {
  return item.recovery === "other"
    ? item.trigger || "Other trigger"
    : policies[item.recovery] || "Manual";
}
export function rest(b, long, form) {
  const choices = restOptions(b, long);
  const checkboxes = choices
    .map(
      ({ label, from, to }, i) =>
        '<label class="rest-choice"><input type="checkbox" name="restore' +
        i +
        '" checked><span>' +
        esc(label) +
        "</span><strong>" +
        from +
        " → " +
        to +
        "</strong></label>",
    )
    .join("");
  form(
    long ? "Long rest" : "Short rest",
    "<p>" +
      (choices.length
        ? "Choose what to recover."
        : "No automatic recoveries are due.") +
      " Manual and custom triggers stay unchanged.</p>" +
      checkboxes +
      (long ? "" : num("heal", "HP to regain from hit dice", 0)),
    (data) => {
      choices.forEach((choice, i) => {
        if (data["restore" + i]) choice.apply();
      });
      if (!long) b.hp = Math.min(b.max, b.hp + Number(data.heal));
    },
    "Complete rest",
  );
}
