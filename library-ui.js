import { btn, esc, tag, field, icon, row, modal, icons } from "./ui.js";
import { runs, finish } from "./library.js";

export const heroName = (r) =>
  '<div class="hero-name">' +
  icon("user-round") +
  "<strong>" +
  esc(r.name || "Adventurer") +
  "</strong><span>Level " +
  esc(r.level) +
  "</span></div>";
export const runTitle = (r) =>
  "Playthrough " + r.number + (r.label ? " · " + esc(r.label) : "");
export const tabs = (screen) =>
  '<nav class="library-tabs">' +
  ["Home", "Adventures", "Characters", "Playthroughs"]
    .map((t) => btn("tab:" + t, t, "", screen === t ? "active" : "ghost"))
    .join("") +
  "</nav>";
const line = (t) => '<h2 class="line">' + esc(t) + "</h2>";
const actions = (...controls) =>
  '<div class="library-actions">' + controls.join("") + "</div>";
function runCard(id, r) {
  return (
    '<article class="saved">' +
    tag(runTitle(r)) +
    "<h3>" +
    esc(r.title) +
    "</h3>" +
    heroName(r) +
    "<p>" +
    r.hp +
    " / " +
    r.max +
    " HP · Page " +
    r.pos[0].page +
    " · " +
    r.notes.length +
    " journal entries</p>" +
    (r.completed
      ? actions(
          btn("journal:" + id, "View journal", "notebook-pen"),
          btn("reopen:" + id, "Reopen"),
        )
      : actions(
          btn("resume:" + id, r.started ? "Continue" : "Begin", "book-open"),
          btn("finish:" + id, "Complete"),
        )) +
    "</article>"
  );
}
export function runList(data, book) {
  const all = runs(data, book);
  let html = book
    ? actions(
        btn("tab:Adventures", "All adventures", "arrow-left"),
        btn("start:" + book, "New playthrough", "plus", "primary"),
      ) + line(data.adventures[book].title)
    : row("<h2>Playthroughs</h2>", btn("start", "New playthrough", "plus"));
  if (!all.length) return html + "<p>Add an adventure to begin.</p>";
  for (const done of [false, true]) {
    const matches = all.filter(([, r]) => !!r.completed === done);
    if (matches.length)
      html +=
        tag(done ? "Completed" : "In progress") +
        '<div class="shelf">' +
        matches.map(([id, r]) => runCard(id, r)).join("") +
        "</div>";
  }
  return html;
}
export function adventureList(data) {
  const books = Object.entries(data.adventures);
  if (!books.length) return "<p>Add an adventure to begin.</p>";
  return (
    line("My adventures") +
    '<div class="shelf">' +
    books
      .map(([id, a]) => {
        const list = runs(data, id);
        return (
          '<article class="saved"><h3>' +
          esc(a.title) +
          "</h3><p>" +
          list.filter(([, r]) => !r.completed).length +
          " in progress · " +
          list.filter(([, r]) => r.completed).length +
          " completed</p>" +
          actions(
            btn("book:" + id, "Playthroughs", "library"),
            btn("start:" + id, "New", "plus"),
          ) +
          "</article>"
        );
      })
      .join("") +
    "</div>"
  );
}
export function characterList(data) {
  const all = Object.entries(data.characters);
  return (
    row("<h2>Characters</h2>", btn("hero", "Add character", "plus")) +
    "<p>Each new playthrough starts with a copy. Editing a library character leaves existing runs untouched.</p>" +
    '<div class="shelf">' +
    all
      .map(
        ([id, c]) =>
          '<article class="saved">' +
          heroName(c) +
          "<p>" +
          c.hp +
          " / " +
          c.max +
          " HP · AC " +
          c.ac +
          " · " +
          c.items.length +
          " items</p>" +
          actions(
            btn("hero:" + id, "Edit", "settings"),
            btn("gear:" + id, "Inventory", "backpack"),
            Object.keys(data.adventures).length
              ? btn("start::" + id, "Play", "book-open")
              : "",
          ) +
          "</article>",
      )
      .join("") +
    "</div>"
  );
}
function select(name, label, options, selected) {
  return (
    "<label>" +
    label +
    '<select name="' +
    name +
    '">' +
    options
      .map(
        ([id, title]) =>
          '<option value="' +
          esc(id) +
          '" ' +
          (selected === id ? "selected" : "") +
          ">" +
          esc(title) +
          "</option>",
      )
      .join("") +
    "</select></label>"
  );
}
export function characterChoice(data, selected) {
  return select(
    "character",
    "Starting character",
    [
      ["", "New character"],
      ...Object.entries(data.characters).map(([id, c]) => [
        id,
        (c.name || "Adventurer") + " · Level " + c.level,
      ]),
    ],
    selected,
  );
}
export function startFields(data, book, character) {
  return (
    select(
      "book",
      "Adventure",
      Object.entries(data.adventures).map(([id, a]) => [id, a.title]),
      book,
    ) +
    characterChoice(data, character) +
    field("label", "Playthrough name (optional)") +
    "<p>New journal, bookmarks and progress. The original character stays in your library.</p>"
  );
}
export function journal(run) {
  modal.innerHTML =
    row("<h2>Journal</h2>", btn("cancel", "", "x", "ghost")) +
    heroName(run) +
    tag(runTitle(run)) +
    (run.notes.length
      ? run.notes
          .map(
            (n) =>
              "<article>" +
              tag(esc(n.kind) + " · Page " + n.loc.page) +
              "<strong>" +
              esc(n.title) +
              "</strong><p>" +
              esc(n.body) +
              "</p></article>",
          )
          .join("")
      : "<p>No entries yet.</p>");
  icons();
  modal.showModal();
}
export function complete(data, id, form) {
  const r = data.books[id],
    source = data.characters[r.characterId];
  form(
    "Finish adventure",
    heroName(r) +
      tag(runTitle(r)) +
      select(
        "action",
        "Character progression",
        [
          ["keep", "Keep changes in this playthrough"],
          ...(source
            ? [
                [
                  "update",
                  "Update " +
                    (source.name || "library character") +
                    " · Level " +
                    source.level,
                ],
              ]
            : []),
          ["copy", "Save as a new character"],
        ],
        "keep",
      ) +
      '<div id="progression" hidden>' +
      field(
        "copyName",
        "New character name",
        r.name ? r.name + " (copy)" : "",
      ) +
      "<p>Save the current stats, HP, resources and sheet. Journals and bookmarks stay here.</p>" +
      '<label><input name="carry" type="checkbox"> Replace starting inventory with selected items</label>' +
      '<div id="carry-list" hidden>' +
      r.items
        .map(
          (it, i) =>
            '<label><input name="item' +
            i +
            '" type="checkbox" ' +
            (it.quest ? "" : "checked") +
            "> " +
            esc(it.name) +
            (it.quest ? " · Quest item" : "") +
            "</label>",
        )
        .join("") +
      "</div></div>",
    (d) =>
      finish(
        data,
        id,
        d.action,
        d.copyName,
        d.carry ? r.items.filter((_, i) => d["item" + i]) : undefined,
      ),
    "Complete playthrough",
  );
  const f = modal.querySelector("form");
  f.onchange = () => {
    const action = f.elements.namedItem("action").value;
    f.querySelector("#progression").hidden = action === "keep";
    f.elements.namedItem("copyName").parentElement.hidden = action !== "copy";
    f.querySelector("#carry-list").hidden =
      !f.elements.namedItem("carry").checked;
  };
}
