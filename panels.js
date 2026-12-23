import { $, main, icons, esc, btn, num, row, tag, toast } from "./ui.js";
import { groups, skillAbility } from "./character.js";
import { recoveryText } from "./rest.js";
function counter(k, t, n, max) {
  return row(
    "<span>" + esc(t) + "</span>",
    "<nav>" +
      btn("dec:" + k, "", "minus", "ghost") +
      n +
      (max ? "/" + max : "") +
      btn("inc:" + k, "", "plus", "ghost") +
      "</nav>",
  );
}
function pinned(it, i) {
  if (!it.pin) return "";
  if (!it.max || it.qty !== "") return itemView(it, i);
  return (
    '<article class="pinned">' +
    counter("c" + i, it.name, it.count, it.max) +
    row(
      "<small>" + esc(recoveryText(it)) + "</small>",
      "<nav>" +
        btn("item:" + i, "Edit", "", "ghost") +
        btn("refill:" + i, "Refill", "", "ghost") +
        "</nav>",
    ) +
    "</article>"
  );
}
function itemView(it, i) {
  return (
    "<article>" +
    row(
      "<strong>" + esc(it.name) + "</strong>",
      btn("item:" + i, "Edit", "", "ghost"),
    ) +
    "<small>" +
    esc(it.description) +
    "</small>" +
    (it.qty !== "" ? counter("q" + i, "Quantity", it.qty) : "") +
    (it.max ? counter("c" + i, "Charges", it.count, it.max) : "") +
    (it.max
      ? '<div class="row"><small>' +
        esc(recoveryText(it)) +
        "</small>" +
        btn("refill:" + i, "Refill", "", "ghost") +
        "</div>"
      : "") +
    "</article>"
  );
}
export function renderTray(t, b, docs, close) {
  const old = $("aside");
  const reuse = old && old.dataset.panel === t;
  const top = reuse ? old.querySelector(".tray-body").scrollTop : 0;
  const open = reuse
    ? [...old.querySelectorAll("details")].map((d) => d.open)
    : [];
  if (!reuse) {
    old?.remove();
    $(".shade")?.remove();
  }
  if (!t) return;
  const el = reuse ? old : document.createElement("aside");
  if (!reuse) {
    const shade = document.createElement("div");
    shade.className = "shade";
    shade.onclick = close;
    el.dataset.panel = t;
    el.setAttribute("aria-label", t);
    let start;
    el.ontouchstart = (e) =>
      (start = e.touches.length === 1 ? e.touches[0] : null);
    el.ontouchend = (e) => {
      const end = e.changedTouches[0];
      if (
        start &&
        end.clientX - start.clientX > 95 &&
        Math.abs(start.clientY - end.clientY) < 45
      )
        close();
    };
    main.append(shade, el);
  }
  let content = "";
  const dismiss = btn("close", "", "x", "ghost", "Close panel");
  let heading = row("<h2>" + t + "</h2>", dismiss);
  if (t === "Character") {
    heading = row(
      '<div class="identity"><h2>' +
        esc(b.name || "Adventurer") +
        "</h2>" +
        '<div class="defences"><span>Level ' +
        b.level +
        "</span><span>AC <strong>" +
        b.ac +
        "</strong></span><span>Init <strong>" +
        signed(b.init) +
        "</strong></span></div></div>",
      btn("rest", "", "flame-kindling", "camp", "Take a rest"),
      btn("setup", "", "settings", "ghost", "Edit character"),
      dismiss,
    );
    content =
      counter("hp", "Hit points", b.hp, b.max) +
      counter("temp", "Temporary HP", b.temp) +
      counter("insp", "Inspiration", b.insp) +
      (b.slots.some((s) => s.max)
        ? row(
            tag("Spell slots"),
            btn("restore", "Restore slots", "", "ghost"),
          ) +
          b.slots
            .map((s, i) =>
              !s.max
                ? ""
                : row(
                    "Level " + (i + 1),
                    '<div class="pips">' +
                      Array.from({ length: s.max }, (_, j) =>
                        btn("slot:" + i + ":" + j, j < s.count ? "●" : "○"),
                      ).join("") +
                      "</div>",
                    s.count + "/" + s.max,
                  ),
            )
            .join("")
        : "") +
      groups
        .map(
          (g, i) =>
            '<details name="character-stats"><summary>' +
            ["Abilities", "Skills", "Saving throws"][i] +
            '</summary><div class="stat-grid">' +
            g
              .map((k) => {
                const base = skillAbility[k];
                const hint = base
                  ? base + " " + signed(b.mods[base] || 0)
                  : b.scores?.[k]
                    ? "Score " + b.scores[k]
                    : "";
                return row(
                  "<span>" +
                    k +
                    (hint ? "<small>" + hint + "</small>" : "") +
                    "</span>",
                  btn(
                    "roll:" + k,
                    signed(b.mods[k] || 0),
                    "dices",
                    "",
                    k + " check",
                  ),
                );
              })
              .join("") +
            "</div></details>",
        )
        .join("") +
      (b.items.some((it) => it.pin) ? tag("Pinned resources") : "") +
      b.items.map(pinned).join("") +
      btn("item", "Add resource", "plus");
  } else if (t === "Inventory")
    content =
      btn("item", "Add item", "plus", "primary") +
      b.items.map(itemView).join("");
  else if (t === "Journal")
    content =
      btn("note", "New entry", "plus", "primary") +
      b.notes
        .map(
          (n, i) =>
            "<article>" +
            tag(n.kind) +
            row(
              "<strong>" + esc(n.title) + "</strong>",
              btn("note:" + i, "Edit", "", "ghost"),
            ) +
            "<p>" +
            esc(n.body) +
            "</p>" +
            btn("jump:" + i, "Page " + n.loc.page, "bookmark") +
            "</article>",
        )
        .join("");
  else
    content =
      '<div class="grid">' +
      [4, 6, 8, 10, 12, 20, 100]
        .map((n) => btn("die:" + n, "d" + n, "", n === 20 ? "primary" : ""))
        .join("") +
      num("bonus", "Modifier", 0, -99) +
      '<select id="mode"><option>Normal</option><option>Advantage</option><option>Disadvantage</option></select><div id="result"></div>';
  el.innerHTML =
    heading +
    '<div class="tray-body">' +
    content +
    "</div>" +
    (t === "Character"
      ? '<div class="tray-actions">' +
        btn("switch", docs[1] ? "View sheet" : "Attach sheet", "scroll-text") +
        "</div>"
      : "");
  el.querySelectorAll("details").forEach((d, i) => (d.open = !!open[i]));
  icons();
  el.querySelector(".tray-body").scrollTop = top;
}
const signed = (n) => (n >= 0 ? "+" + n : n);
export function roll(n, bonus, mode = 0) {
  const die = () => 1 + Math.floor(Math.random() * n),
    a = die(),
    d = die();
  const value =
    n === 20 && mode ? (mode === 1 ? Math.max(a, d) : Math.min(a, d)) : a;
  const result =
    (n === 20 && mode ? "(" + a + ", " + d + ")" : value) +
    " " +
    signed(bonus) +
    " = " +
    (value + bonus);
  if ($("#result")) $("#result").innerHTML = "<h2>" + result + "</h2>";
  else toast(result);
}
