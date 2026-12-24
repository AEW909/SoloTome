import { btn, esc, tag, field, icon, row, modal, icons } from "./ui.js";
import { avatarFor, runs, finish } from "./library.js";
import { imageMarkup } from "./artwork.js";

export const heroName = (r, avatar = r.avatar) =>
  '<div class="hero-name">' +
  (imageMarkup(avatar, "avatar") || icon("user-round")) +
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
export function recentPlaythroughs(data, limit = 2) {
  const recent = runs(data)
    .filter(
      ([id, run]) =>
        id !== data.id &&
        (run.started || run.completed) &&
        !data.adventures[run.adventureId]?.archived,
    )
    .slice(0, limit);
  if (!recent.length) return "";
  return (
    '<section class="recent-runs" aria-labelledby="recent-heading">' +
    '<h2 id="recent-heading">Recently played</h2><ul>' +
    recent
      .map(
        ([id, run]) =>
          '<li><div class="recent-details"><h3>' +
          esc(run.title) +
          '</h3><span class="recent-character">' +
          imageMarkup(avatarFor(data, run), "avatar") +
          esc(run.name || "Adventurer") +
          " · Level " +
          esc(run.level) +
          "</span><span>" +
          runTitle(run) +
          "</span><span>Page " +
          run.pos[0].page +
          "</span></div>" +
          (run.completed
            ? btn("journal:" + id, "View journal")
            : btn("resume:" + id, "Resume")) +
          "</li>",
      )
      .join("") +
    "</ul></section>"
  );
}
function shelves(entries, card) {
  const shelf = (items) =>
    items.length
      ? '<div class="shelf">' +
        items.map(([id, entry]) => card(id, entry)).join("") +
        "</div>"
      : "";
  const archived = shelf(entries.filter(([, entry]) => entry.archived));
  return (
    shelf(entries.filter(([, entry]) => !entry.archived)) +
    (archived
      ? "<details><summary>Archived</summary>" + archived + "</details>"
      : "")
  );
}
function coverFrame(id, adventure) {
  return (
    '<div class="cover-frame">' +
    (imageMarkup(
      adventure?.customCover || adventure?.thumbnail,
      "custom-cover",
    ) ||
      icon("book-open") +
        '<img hidden alt="" data-adventure-cover="' +
        esc(id) +
        '">') +
    "</div>"
  );
}
function runCard(id, r, data) {
  return (
    '<article class="saved adventure-card">' +
    coverFrame(r.adventureId, data.adventures[r.adventureId]) +
    "<div>" +
    tag(runTitle(r)) +
    "<h3>" +
    esc(r.title) +
    "</h3>" +
    heroName(r, avatarFor(data, r)) +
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
          btn("removeRun:" + id, "Delete", "", "ghost"),
        )
      : actions(
          btn("resume:" + id, r.started ? "Continue" : "Begin", "book-open"),
          btn("finish:" + id, "Complete"),
          btn("removeRun:" + id, "Delete", "", "ghost"),
        )) +
    "</div></article>"
  );
}
export function runList(data, book) {
  const all = runs(data, book).filter(
    ([, run]) => !data.adventures[run.adventureId]?.archived,
  );
  let html = book
    ? actions(
        btn("tab:Adventures", "All adventures", "arrow-left"),
        btn("start:" + book, "New playthrough", "plus", "primary"),
      ) + line(data.adventures[book].title)
    : row("<h2>Playthroughs</h2>", btn("start", "New playthrough", "plus"));
  if (!all.length) return html + "<p>No playthroughs yet.</p>";
  for (const done of [false, true]) {
    const matches = all.filter(([, r]) => !!r.completed === done);
    if (matches.length)
      html +=
        tag(done ? "Completed" : "In progress") +
        '<div class="shelf">' +
        matches.map(([id, r]) => runCard(id, r, data)).join("") +
        "</div>";
  }
  return html;
}
function adventureCard(id, adventure, body) {
  return (
    '<article class="saved adventure-card">' +
    coverFrame(id, adventure) +
    "<div><h3>" +
    esc(adventure.title) +
    "</h3>" +
    body +
    "</div></article>"
  );
}
export function availableAdventures(data) {
  const books = Object.entries(data.adventures);
  const available = books.filter(([, book]) => !book.archived);
  if (!available.length)
    return (
      '<section class="hero"><div><h1>Begin your story</h1>' +
      "<p>Import a solo adventure PDF to start playing.</p>" +
      actions(
        btn("new", "Import PDF", "book-open", "primary"),
        books.length
          ? btn("tab:Adventures", "View archived adventures", "library")
          : "",
      ) +
      "</div></section>"
    );
  return (
    row("<h1>Available adventures</h1>", btn("new", "Add adventure", "plus")) +
    '<div class="shelf">' +
    available
      .map(([id, book]) =>
        adventureCard(
          id,
          book,
          actions(btn("start:" + id, "New playthrough", "plus", "primary")),
        ),
      )
      .join("") +
    "</div>"
  );
}
export function adventureList(data) {
  const books = Object.entries(data.adventures);
  const heading = row(
    "<h2>Adventures</h2>",
    btn("new", "Add adventure", "plus"),
  );
  if (!books.length) return heading + "<p>Add an adventure to begin.</p>";
  return (
    heading +
    shelves(books, (id, a) => {
      const list = runs(data, id);
      return adventureCard(
        id,
        a,
        "<p>" +
        list.filter(([, r]) => !r.completed).length +
        " in progress · " +
        list.filter(([, r]) => r.completed).length +
        " completed</p>" +
        (a.archived
          ? actions(
              btn("restoreBook:" + id, "Restore"),
              btn("removeBook:" + id, "Delete permanently", "", "ghost"),
            )
          : actions(
              btn("book:" + id, "Playthroughs", "library"),
              btn("start:" + id, "New", "plus"),
              btn("renameBook:" + id, "Edit"),
              btn("archiveBook:" + id, "Archive", "", "ghost"),
            )),
      );
    })
  );
}
export function characterList(data) {
  const all = Object.entries(data.characters);
  return (
    row("<h2>Characters</h2>", btn("hero", "Add character", "plus")) +
    "<p>Each new playthrough starts with a copy. Editing a library character leaves existing runs untouched.</p>" +
    shelves(
      all,
      (id, c) =>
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
        (c.archived
          ? actions(
              btn("restoreHero:" + id, "Restore"),
              btn("removeHero:" + id, "Delete permanently", "", "ghost"),
            )
          : actions(
              btn("hero:" + id, "Edit", "settings"),
              btn("gear:" + id, "Inventory", "backpack"),
              Object.values(data.adventures).some((a) => !a.archived)
                ? btn("start::" + id, "Play", "book-open")
                : "",
              btn("archiveHero:" + id, "Archive", "", "ghost"),
            )) +
        "</article>",
    )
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
      ...Object.entries(data.characters)
        .filter(([, c]) => !c.archived)
        .map(([id, c]) => [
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
      Object.entries(data.adventures)
        .filter(([, a]) => !a.archived)
        .map(([id, a]) => [id, a.title]),
      book,
    ) +
    characterChoice(data, character) +
    field("label", "Playthrough name (optional)") +
    "<p>New journal, bookmarks and progress. The original character stays in your library.</p>"
  );
}
export function journal(run, avatar) {
  modal.innerHTML =
    row("<h2>Journal</h2>", btn("cancel", "", "x", "ghost")) +
    heroName(run, avatar) +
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
export function complete(data, id, form, onComplete) {
  const r = data.books[id],
    source = data.characters[r.characterId];
  form(
    "Finish adventure",
    heroName(r, avatarFor(data, r)) +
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
    async (d) => {
      finish(
        data,
        id,
        d.action,
        d.copyName,
        d.carry ? r.items.filter((_, i) => d["item" + i]) : undefined,
      );
      await onComplete();
    },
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
