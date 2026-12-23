import {
  deleteAdventure,
  deleteCharacter,
  avatarFor,
  migrate,
  newRun,
  renameAdventure,
  runs,
  snapshot,
} from "./library.js";
import {
  tabs,
  heroName,
  runTitle,
  adventureList,
  recentPlaythroughs,
  runList,
  characterList,
  characterChoice,
  startFields,
  journal,
  complete,
} from "./library-ui.js";
import {
  $,
  main,
  modal,
  icons,
  esc,
  btn,
  field,
  num,
  row,
  tag,
  toast,
} from "./ui.js";
import { coverCache, file } from "./files.js";
import { compactJpeg, imageMarkup, uploadedArtwork } from "./artwork.js";
import { groups, fresh, skillAbility } from "./character.js";
import { rest, recoveryFields } from "./rest.js";
import { bindImporter, abilityInputs } from "./sheet-form.js";
import { renderTray, rollCheck } from "./panels.js";
import { openGuide } from "./guide.js";
import { display, stopReader } from "./reader.js";
import "@fontsource/cinzel/latin-600.css";
import "@fontsource/inter/latin-400.css";
import "@fontsource/inter/latin-600.css";
import "./style.css";
import "./dice.css";
import {
  getDocument,
  GlobalWorkerOptions,
} from "pdfjs-dist/legacy/build/pdf.mjs";
import worker from "pdfjs-dist/legacy/build/pdf.worker.min.mjs?url";
import { cloud, connect, sync, logout, accountBar, refresh } from "./sync.js";
GlobalWorkerOptions.workerSrc = worker;
function form(title, fields, submit, caption = "Save") {
  modal.innerHTML =
    row("<h2>" + title + "</h2>", btn("cancel", "", "x", "ghost")) +
    "<form>" +
    fields +
    '<button class="primary">' +
    caption +
    "</button></form>";
  modal.querySelector("form").onsubmit = async (e) => {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(e.target));
    if (!e.submitter) return;
    e.submitter.disabled = true;
    const cancel = modal.querySelector("[data-act=cancel]");
    cancel.disabled = true;
    modal.oncancel = (e) => e.preventDefault();
    const status = document.createElement("p");
    status.id = "progress";
    e.target.querySelector("#progress")?.remove();
    e.target.append(status);
    status.setAttribute("role", "status");
    try {
      const after = await submit(data);
      save();
      if (reading)
        $("footer button").lastChild.textContent = b.hp + "/" + b.max + " HP";
      modal.close();
      if (!reading) home();
      else if (panel) tray(panel);
      if (typeof after === "function") after();
    } catch (err) {
      status.textContent = err.message;
      e.submitter.disabled = false;
    } finally {
      cancel.disabled = false;
      modal.oncancel = null;
    }
  };
  icons();
  modal.showModal();
}
let data = cloud
  ? { books: {} }
  : JSON.parse(localStorage.getItem("tome-v1") || "null") || {
      id: "sample",
      books: { sample: fresh("The Wolves of Langston") },
    };
let screen = "Home",
  selectedBook = "",
  gearId = "";
let b = data.books[data.id],
  docs = [],
  reading = false,
  panel = "",
  side = 0,
  cover = "";
function save() {
  if (cloud) return sync(data);
  localStorage.setItem("tome-v1", JSON.stringify(data));
}
const pdf = async (f) => getDocument({ data: await f.arrayBuffer() }).promise;
async function renderCover(doc, width) {
  const page = await doc.getPage(1);
  const canvas = document.createElement("canvas");
  const base = page.getViewport({ scale: 1 });
  const viewport = page.getViewport({
    scale: Math.min(width / base.width, (width * 1.6) / base.height),
  });
  canvas.width = Math.max(1, viewport.width);
  canvas.height = Math.max(1, viewport.height);
  await page.render({
    canvas,
    canvasContext: canvas.getContext("2d"),
    viewport,
  }).promise;
  page.cleanup();
  return width <= 240
    ? compactJpeg(canvas)
    : canvas.toDataURL("image/jpeg", 0.84);
}
async function showAdventureCovers() {
  for (const image of main.querySelectorAll("img[data-adventure-cover]")) {
    if (!image.isConnected) return;
    const key = image.dataset.adventureCover;
    let doc;
    try {
      let thumbnail = await coverCache(key).catch(() => undefined);
      if (!thumbnail && b?.adventureId === key) thumbnail = cover;
      if (!thumbnail) {
        const blob = await file(key, undefined, "adventure cover", true);
        if (!blob || !image.isConnected) continue;
        doc = await pdf(blob);
        thumbnail = await renderCover(doc, 240);
        await coverCache(key, thumbnail).catch(() => {});
      }
      if (image.isConnected && thumbnail) {
        image.src = thumbnail;
        image.hidden = false;
      }
    } catch {
      // An unavailable PDF leaves the book icon in place.
    } finally {
      await doc?.loadingTask.destroy();
    }
  }
}
async function load(id) {
  let s = data.books[id],
    f = await file(s.adventureId);
  if (!f && s.adventureId === "sample" && import.meta.env.DEV) {
    const res = await fetch(
      "/Adventures/The%20Wolves%20of%20Langston%20v1.5%20(tablet%20or%20computer).pdf",
    );
    if (res.ok && res.headers.get("content-type")?.includes("pdf"))
      f = await res.blob();
  }
  if (!f) {
    if (id === "sample") {
      delete data.books.sample;
      delete data.adventures.sample;
      delete data.id;
      return home();
    }
    throw Error("PDF unavailable");
  }
  const doc = await pdf(f),
    sheet = await file(s.sheetKey, undefined, "character sheet");
  const heroCover = await renderCover(doc, 620);
  if (
    !data.adventures[s.adventureId].thumbnail &&
    !(await coverCache(s.adventureId).catch(() => undefined))
  )
    await coverCache(s.adventureId, await renderCover(doc, 240)).catch(
      () => {},
    );
  const next = [doc, sheet ? await pdf(sheet) : null];
  cover = heroCover;
  docs.forEach((d) => d?.loadingTask.destroy());
  docs = next;
  b = s;
  data.id = id;
  save();
  home();
}
async function selectActiveRun() {
  const next = runs(data).find(
    ([, run]) => !run.completed && !data.adventures[run.adventureId]?.archived,
  );
  if (next?.[0] === data.id && docs[0]) {
    save();
    return home();
  }
  docs.forEach((doc) => doc?.loadingTask.destroy());
  docs = [];
  cover = "";
  b = undefined;
  if (next) data.id = next[0];
  else delete data.id;
  save();
  if (!next) return home();
  try {
    await load(next[0]);
  } catch (error) {
    home();
    throw error;
  }
}
const titles = ["Character", "Inventory", "Journal", "Dice"],
  symbols = ["user-round", "backpack", "notebook-pen", "dices"];
function home() {
  reading = false;
  panel = "";
  side = 0;
  stopReader();

  main.innerHTML =
    '<header><div class="brand">' +
    '<img src="/tome-mark.svg" width="36" height="36" alt="">' +
    "Solo Tome</div>" +
    btn("help", "", "circle-help", "ghost guide-button", "Solo Tome guide") +
    '</header><div class="wrap">' +
    tabs(screen) +
    (screen === "Characters"
      ? characterList(data)
      : screen === "Playthroughs"
        ? runList(data, selectedBook)
        : screen === "Adventures"
          ? adventureList(data)
          : docs[0]
            ? '<section class="hero">' +
              (imageMarkup(
                data.adventures[b.adventureId]?.customCover,
                "book",
              ) || '<img class="book" alt="Book cover" src="' + cover + '">') +
              "<div>" +
              tag(
                b.completed
                  ? "Completed"
                  : b.started
                    ? "Most recently played"
                    : "Featured adventure",
              ) +
              "<h1>" +
              esc(b.title) +
              "</h1>" +
              heroName(b, avatarFor(data, b)) +
              "<p>" +
              runTitle(b) +
              " · " +
              (b.started
                ? "Page " + b.pos[0].page + " of " + docs[0].numPages
                : docs[0].numPages + " pages") +
              "</p>" +
              (b.completed
                ? btn(
                    "journal:" + data.id,
                    "View journal",
                    "notebook-pen",
                    "primary",
                  )
                : btn(
                    "read",
                    b.started ? "Resume adventure" : "Begin adventure",
                    "book-open",
                    "primary",
                  )) +
              "</div></section>" +
              recentPlaythroughs(data)
            : homeWithoutRun()) +
    (cloud ? accountBar() : tag("Local preview · Saved on this device")) +
    '<p class="dedication">Made with love for Sarah Wilkinson, using AI without stealing anyone’s work!</p>' +
    "</div>";
  icons();
  if (screen === "Adventures" || screen === "Playthroughs")
    showAdventureCovers();
}
function homeWithoutRun() {
  const adventures = Object.values(data.adventures);
  const active = adventures.some((book) => !book.archived);
  if (!adventures.length)
    return (
      '<section class="hero"><div><h1>Begin your story</h1>' +
      btn("new", "Import PDF", "book-open", "primary") +
      "</div></section>"
    );
  return (
    '<section class="hero"><div><h1>No active playthrough</h1>' +
    (active
      ? btn("start", "New playthrough", "plus", "primary")
      : btn(
          "tab:Adventures",
          "View archived adventures",
          "library",
          "primary",
        )) +
    "</div></section>" +
    recentPlaythroughs(data, 3)
  );
}
const pos = () => b.pos[side];
async function show(
  page = pos().page,
  remember = false,
  y = pos().y || 0,
  x = pos().x || 0,
  animate = 0,
) {
  const doc = docs[side];
  if (remember && !side) b.history.push({ ...pos() });
  Object.assign(pos(), {
    page: Math.max(1, Math.min(doc.numPages, page)),
    x,
    y,
  });
  save();
  renderShell(doc);
  const turn = (delta) => {
    const target = pos().page + delta;
    if (target >= 1 && target <= doc.numPages)
      show(target, true, 0, 0, { axis: "Y", direction: delta });
  };
  try {
    await display({
      sc: $("#scroll"),
      doc,
      position: pos(),
      redraw: () => show(),
      save,
      turn,
      animate,
      jump: (n, top) => show(n, true, top, 0),
      swap: (direction) => {
        if (docs[1]) act("switch:" + direction);
      },
      onError: toast,
    });
  } catch (err) {
    toast(err.message);
  }
}
function renderShell(doc) {
  if ($(".reader")) {
    const toggle = $("[data-act=switch]");
    const label = side ? "Adventure" : "Sheet";
    if (toggle.textContent !== label) {
      toggle.outerHTML = btn(
        "switch",
        label,
        side ? "book-open" : "scroll-text",
      );
      icons();
    }
    $("[data-act=goto]").textContent = pos().page + " / " + doc.numPages;
    return;
  }
  main.innerHTML =
    '<div class="reader"><header><nav>' +
    btn("home", "", "library", "ghost", "Library") +
    btn(
      "switch",
      side ? "Adventure" : "Sheet",
      side ? "book-open" : "scroll-text",
    ) +
    btn("back", "", "undo-2", "ghost", "Return to previous passage") +
    "</nav><nav>" +
    btn("prev", "", "chevron-left", "ghost") +
    btn("goto", pos().page + " / " + doc.numPages, "", "ghost") +
    btn("next", "", "chevron-right", "ghost") +
    "</nav><nav>" +
    btn("out", "", "minus", "ghost", "Zoom out") +
    btn("in", "", "plus", "ghost", "Zoom in") +
    btn("bookmark", "", "bookmark", "ghost") +
    btn("full", "", "maximize", "ghost", "Expand reader") +
    btn("help", "", "circle-help", "ghost guide-button", "Solo Tome guide") +
    '</nav></header><div class="page-stage"><div id="scroll"></div></div><footer>' +
    titles
      .map((t, i) =>
        btn(
          "tray:" + i,
          i === 0 ? b.hp + "/" + b.max + " HP" : t,
          symbols[i],
          "ghost",
        ),
      )
      .join("") +
    btn("collapse", "", "minimize", "ghost", "Show reader toolbar") +
    "</footer></div>";
  icons();
}
function artworkField(key, label, current, resetLabel) {
  return (
    imageMarkup(current, "artwork-preview") +
    field(key, label, "", "file", 'accept="image/jpeg,image/png,image/webp"') +
    (current && resetLabel
      ? '<label><input type="checkbox" name="clearArtwork"> ' +
        resetLabel +
        "</label>"
      : "")
  );
}
function setup(target = b, templateId = "", attached = docs[1], start = false) {
  const portrait = avatarFor(data, target);
  form(
    templateId ? "Library character" : "Playthrough character",
    field("name", "Character name", target.name, "text", "required") +
      '<div class="character-avatar-editor">' +
      artworkField(
        "avatar",
        portrait ? "Replace avatar" : "Upload avatar (optional)",
        portrait,
        "Remove avatar",
      ) +
      "</div>" +
      field(
        "sheet",
        "Replace or attach character PDF",
        "",
        "file",
        'accept="application/pdf"',
      ) +
      (attached
        ? '<button type="button" id="scan">Read attached sheet</button>'
        : "") +
      '<p id="import-status" role="status">Choose a D&amp;D Beyond export to fill these fields, or enter your stats manually.</p>' +
      '<p class="sheet-import-note">Saving a new PDF replaces the attached sheet and applies the stats you review here. Inventory stays as it is. Update custom resources such as Ki (Qi) points manually in Inventory.</p>' +
      row(
        num("level", "Level", target.level),
        num("ac", "AC", target.ac),
        num("init", "Initiative", target.init, -99),
      ) +
      row(
        num("hp", "HP", target.hp),
        num("max", "Max HP", target.max, 1),
        num("temp", "Temp HP", target.temp),
      ) +
      tag("Maximum spell slots") +
      '<div class="grid">' +
      Array.from({ length: 9 }, (_, i) =>
        num("s" + i, "Level " + (i + 1), target.slots[i]?.max || 0),
      ).join("") +
      "</div>" +
      groups
        .map(
          (g, i) =>
            '<details name="edit-stats"><summary>' +
            ["Abilities", "Skills", "Saving throws"][i] +
            '</summary><div class="stat-grid">' +
            (i === 0
              ? abilityInputs(target)
              : g
                  .map((k) =>
                    num(
                      k,
                      k + (skillAbility[k] ? " · " + skillAbility[k] : ""),
                      target.mods[k] || 0,
                      -99,
                    ),
                  )
                  .join("")) +
            "</div></details>",
        )
        .join(""),
    async (d) => {
      const name = d.name.trim();
      if (!name) throw Error("Enter a character name.");
      if (+d.hp > +d.max) throw Error("HP exceeds maximum");
      const avatar = d.avatar.size
        ? await uploadedArtwork(d.avatar, true)
        : target.avatar;
      if (d.sheet.size) {
        const doc = await pdf(d.sheet);
        const key = crypto.randomUUID();
        await file(key, d.sheet, "character sheet");
        target.sheetKey = key;
        if (templateId) await doc.loadingTask.destroy();
        else {
          docs[1]?.loadingTask.destroy();
          docs[1] = doc;
          target.pos[1] = { page: 1, z: 1 };
        }
      }
      target.name = name;
      if (d.avatar.size || d.clearArtwork) {
        if (!templateId && target.characterId) target.avatarOverride = true;
        if (d.avatar.size) target.avatar = avatar;
        else target.avatar = null;
      }
      for (const k of ["level", "ac", "init", "hp", "max", "temp"])
        target[k] = +d[k];
      target.scores = {};
      for (const key of groups[0])
        if (d["score" + key]) target.scores[key] = +d["score" + key];
      groups.flat().forEach((k) => (target.mods[k] = +d[k]));
      target.slots = Array.from({ length: 9 }, (_, i) => {
        const max = Math.min(99, +d["s" + i]),
          old = target.slots[i];
        return {
          max,
          count: Math.max(0, max - (old ? old.max - old.count : 0)),
        };
      });
      if (templateId) data.characters[templateId] = snapshot(target);
      else if (!target.characterId && target.name) {
        target.characterId = crypto.randomUUID();
        data.characters[target.characterId] = snapshot(
          target,
          target.items.filter((i) => !i.quest),
        );
      }
      if (side) await show();
      if (start) return () => act("read");
    },
  );
  if (templateId && attached)
    modal.addEventListener("close", () => attached.loadingTask.destroy(), {
      once: true,
    });
  const editor = modal.querySelector("form");
  editor.classList.add("character-editor");
  bindImporter(editor, target, attached, pdf);
}

function tray(t) {
  panel = t;
  renderTray(t, b, docs, () => tray(""), avatarFor(data, b));
}
function gear() {
  const c = data.characters[gearId];
  modal.innerHTML =
    row("<h2>Starting inventory</h2>", btn("cancel", "", "x", "ghost")) +
    heroName(c) +
    btn("gearItem:", "Add item", "plus") +
    c.items
      .map((it, i) => row(esc(it.name), btn("gearItem:" + i, "Edit")))
      .join("");
  icons();
  modal.showModal();
}
async function act(action) {
  const [a, k, j] = action.split(":");
  if (a === "logout") return logout();
  if (a === "refresh") return refresh();
  if (a === "cancel") return modal.close();
  if (a === "help") return openGuide();
  if (a === "tab") {
    screen = k;
    selectedBook = "";
    gearId = "";
    return home();
  }
  if (a === "book") {
    screen = "Playthroughs";
    selectedBook = k;
    return home();
  }
  if (a === "renameBook") {
    const book = data.adventures[k];
    return form(
      "Edit adventure",
      field("title", "Adventure title", book.title, "text", "required") +
        artworkField(
          "cover",
          "Replace cover (optional)",
          book.customCover || book.thumbnail,
          book.customCover ? "Use the PDF front cover" : "",
        ),
      async (d) => {
        const next = d.cover.size ? await uploadedArtwork(d.cover) : undefined;
        renameAdventure(data, k, d.title);
        if (next) book.customCover = next;
        else if (d.clearArtwork) delete book.customCover;
      },
    );
  }
  if (a === "archiveBook" || a === "restoreBook") {
    data.adventures[k].archived = a === "archiveBook";
    return selectActiveRun();
  }
  if (a === "archiveHero" || a === "restoreHero") {
    data.characters[k].archived = a === "archiveHero";
    save();
    return home();
  }
  if (a === "removeHero")
    return form(
      "Delete archived character?",
      "<p>Delete <strong>" +
        esc(data.characters[k].name || "Adventurer") +
        "</strong> and their starting inventory? Existing playthroughs keep their character copies. An attached PDF is removed from storage if no other character or playthrough uses it.</p>",
      () => deleteCharacter(data, k),
      "Delete permanently",
    );
  if (a === "removeBook") {
    const count = runs(data, k).length;
    return form(
      "Delete archived adventure?",
      "<p>Delete <strong>" +
        esc(data.adventures[k].title) +
        "</strong> and " +
        count +
        " linked playthrough" +
        (count === 1 ? "" : "s") +
        "? This permanently removes the adventure PDF, journals, progress, inventory and customised characters. Character PDFs used by other saved characters or playthroughs are kept.</p>",
      () => {
        deleteAdventure(data, k);
        if (selectedBook === k) selectedBook = "";
        if (!data.books[data.id]) delete data.id;
      },
      "Delete permanently",
    );
  }
  if (a === "journal")
    return journal(data.books[k], avatarFor(data, data.books[k]));
  if (a === "removeRun") {
    const run = data.books[k];
    return form(
      "Delete playthrough?",
      "<p>Delete <strong>" +
        esc(run.title) +
        " · " +
        runTitle(run) +
        "</strong>? This permanently removes its progress, journal, inventory and character copy. Its character PDF is removed if no other saved record uses it. The adventure and reusable characters are kept.</p>",
      async () => {
        delete data.books[k];
        if (data.id === k) await selectActiveRun();
      },
      "Delete permanently",
    );
  }
  if (a === "setupBlank") {
    modal.close();
    return setup(b, "", docs[1], true);
  }
  if (a === "readBlank") {
    modal.close();
    return act("read:continue");
  }
  if (a === "finish") return complete(data, k, form, selectActiveRun);
  if (a === "reopen") {
    data.books[k].completed = false;
    return selectActiveRun();
  }
  if (a === "resume") {
    await load(k);
    screen = "Home";
    selectedBook = "";
    return act("read");
  }
  if (a === "start") {
    if (!Object.values(data.adventures).some((book) => !book.archived))
      return act("new");
    return form(
      "New playthrough",
      startFields(data, k, j),
      async (d) => {
        const id = newRun(data, d.book, d.character, d.label);
        try {
          await load(id);
        } catch (e) {
          delete data.books[id];
          throw e;
        }
        screen = "Home";
        selectedBook = "";
        return () => act("read");
      },
      "Start playthrough",
    );
  }
  if (a === "hero") {
    const character = k ? structuredClone(data.characters[k]) : fresh("");
    const sheet = character.sheetKey
      ? await file(character.sheetKey, undefined, "character sheet")
      : null;
    return setup(
      character,
      k || crypto.randomUUID(),
      sheet ? await pdf(sheet) : null,
    );
  }
  if (a === "gear") {
    gearId = k;
    return gear();
  }
  if (a === "gearItem") {
    modal.close();
    return act("item:" + k + ":" + gearId);
  }

  if (a === "new")
    return form(
      "Add adventure",
      field("title", "Adventure title", "", "text", "required") +
        field(
          "book",
          "Adventure PDF",
          "",
          "file",
          'accept="application/pdf" required',
        ) +
        characterChoice(data) +
        field(
          "sheet",
          "New character PDF (optional)",
          "",
          "file",
          'accept="application/pdf"',
        ),
      async (d) => {
        const id = crypto.randomUUID();
        if (d.sheet.size && d.character)
          throw Error("Choose a library character or attach a new PDF.");
        const sheetKey = crypto.randomUUID();
        let thumbnail;
        for (const [key, f] of [
          [id, d.book],
          [sheetKey, d.sheet],
        ])
          if (f.size) {
            const doc = await pdf(f);
            try {
              if (key === id) thumbnail = await renderCover(doc, 240);
            } finally {
              await doc.loadingTask.destroy();
            }
            await file(key, f, key === id ? "adventure" : "character sheet");
          }
        data.adventures[id] = { title: d.title, thumbnail };
        const runId = newRun(data, id, d.character);
        if (d.sheet.size) data.books[runId].sheetKey = sheetKey;
        try {
          await load(runId);
        } catch (e) {
          delete data.books[runId];
          delete data.adventures[id];
          throw e;
        }
        screen = "Home";
        selectedBook = "";
        if (d.sheet.size) return () => setup();
      },
    );
  if (a === "home") return home();
  if (a === "read") {
    if (!b.name?.trim() && k !== "continue") {
      modal.innerHTML =
        row(
          "<h2>Set up your adventurer?</h2>",
          btn("cancel", "", "x", "ghost", "Close"),
        ) +
        "<p>This playthrough has a blank adventurer. Enter your character details or import a character PDF before you begin.</p>" +
        btn("setupBlank", "Set up character", "", "primary") +
        btn("readBlank", "Continue with blank adventurer", "", "ghost");
      icons();
      return modal.showModal();
    }
    reading = true;
    b.started = true;
    b.lastPlayed = Date.now();
    show();
    return;
  }
  if (a === "tray") return tray(titles[k]);
  if (a === "close") return tray("");
  if (a === "setup") return setup();
  if (a === "rest") return rest(b, form);
  if (a === "refill") b.items[k].count = b.items[k].max;
  if (a === "switch") {
    if (!docs[1]) return setup();
    tray("");
    side = 1 - side;
    return show(pos().page, false, pos().y, pos().x, {
      axis: "X",
      direction: Number(k) || (side ? 1 : -1),
    });
  }
  if (a === "collapse") {
    $(".reader").classList.remove("expanded");
    return $('[data-act="full"]').focus({ preventScroll: true });
  }
  if (a === "full") {
    if (document.fullscreenElement) return document.exitFullscreen();
    // iPadOS can report a desktop Mac. Native fullscreen reserves a
    // downward swipe for dismissal even inside a scrolling PDF.
    const appleTouch =
      /iPad|iPhone|iPod/.test(navigator.userAgent) ||
      (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
    if (!appleTouch && document.fullscreenEnabled)
      return document.documentElement.requestFullscreen();
    $(".reader").classList.add("expanded");
    return $('[data-act="collapse"]').focus({ preventScroll: true });
  }
  if (a === "prev" || a === "next") {
    const page = pos().page + (a === "prev" ? -1 : 1);
    if (page >= 1 && page <= docs[side].numPages)
      return show(page, true, 0, 0, {
        axis: "Y",
        direction: a === "prev" ? -1 : 1,
      });
    return;
  }
  if (a === "goto")
    return form(
      "Go to page",
      num("p", "Page", pos().page, 1),
      (d) => show(+d.p, true, 0, 0),
      "Go",
    );
  if (a === "back") {
    if (side) return act("switch");
    if (!b.history.length) return toast("No previous passage");
    b.pos[0] = b.history.pop();
    return show();
  }
  if (a === "in" || a === "out") {
    return $("#scroll").zoomPage?.(a === "in" ? 1 : -1);
  }
  if (a === "jump") {
    side = 0;
    b.history.push({ ...pos() });
    b.pos[0] = { ...b.notes[k].loc };
    tray("");
    return show();
  }
  if (a === "bookmark" && side)
    return toast("Switch to the adventure to bookmark it");
  if (a === "note" || a === "bookmark") {
    const bookmark = a === "bookmark";
    const n = b.notes[k] || {
      loc: { ...b.pos[0] },
      ...(bookmark ? { title: "Page " + pos().page, kind: "Bookmark" } : {}),
    };
    return form(
      bookmark ? "New bookmark" : "Journal entry",
      '<select name="kind">' +
        ["Note", "Person", "Evidence", "Decision", "Objective", "Bookmark"]
          .map(
            (t) =>
              "<option " +
              (t === n.kind ? "selected" : "") +
              ">" +
              t +
              "</option>",
          )
          .join("") +
        "</select>" +
        field("title", "Title", n.title, "text", "required") +
        '<textarea name="body" placeholder="What happened?">' +
        esc(n.body) +
        "</textarea>" +
        (k ? btn("deleteNote:" + k, "Delete", "", "ghost") : ""),
      (d) => {
        Object.assign(n, d);
        if (!k) b.notes.unshift(n);
      },
    );
  }
  if (a === "item") {
    const items = j ? data.characters[j].items : b.items;
    const it = items[k] || { pin: panel === "Character" };
    return form(
      "Item or resource",
      field("name", "Name", it.name, "text", "required") +
        field("description", "Description", it.description) +
        field("qty", "Quantity (optional)", it.qty, "number", 'min="0"') +
        row(
          field("count", "Charges", it.count, "number", 'min="0"'),
          field("max", "Max charges", it.max || "", "number", 'min="1"'),
        ) +
        recoveryFields(it) +
        '<label><input type="checkbox" name="quest" ' +
        (it.quest ? "checked" : "") +
        "> Quest item</label>" +
        '<label><input type="checkbox" name="pin" ' +
        (it.pin ? "checked" : "") +
        "> Pin to character</label>" +
        (k
          ? btn("deleteItem:" + k + (j ? ":" + j : ""), "Delete", "", "ghost")
          : ""),
      (d) => {
        if (+d.count > +d.max) throw Error("Check maximum charges");
        Object.assign(it, d, {
          pin: !!d.pin,
          quest: !!d.quest,
          count: d.count === "" ? +d.max : +d.count,
          max: +d.max,
        });
        if (!k) items.push(it);
        if (j) return gear;
      },
    );
  }
  if (a.startsWith("delete")) {
    if (!confirm("Delete this entry?")) return;
    if (j) {
      data.characters[j].items.splice(+k, 1);
      save();
      modal.close();
      return gear();
    }
    (a === "deleteItem" ? b.items : b.notes).splice(+k, 1);
    modal.close();
  }
  if (a === "roll") return rollCheck(b.mods[k] || 0);
  if (a === "restore") b.slots.forEach((s) => (s.count = s.max));
  if (a === "slot") {
    const s = b.slots[k];
    s.count += +j < s.count ? -1 : 1;
  }
  if (a === "inc" || a === "dec") {
    const item = /^[qc]\d+$/.test(k),
      obj = item ? b.items[k.slice(1)] : b,
      key = item ? (k[0] === "q" ? "qty" : "count") : k;
    obj[key] = Math.max(
      0,
      Math.min(
        ["count", "hp"].includes(key) ? obj.max : Infinity,
        +obj[key] + (a === "inc" ? 1 : -1),
      ),
    );
    $("footer button").lastChild.textContent = b.hp + "/" + b.max + " HP";
  }
  save();
  tray(panel);
}
document.onclick = (e) => {
  const button = e.target.closest("[data-act]");
  if (button) act(button.dataset.act).catch((err) => toast(err.message));
};
document.onkeydown = (e) => {
  if (e.key !== "Escape" || modal.open) return;
  if (panel) tray("");
  else if ($(".reader.expanded")) act("collapse");
};
main.innerHTML =
  '<div class="brand" style="height:100dvh;justify-content:center">' +
  '<img src="/tome-mark.svg" width="48" height="48" alt="">Solo Tome</div>';
async function initialise(payload) {
  if (!cloud && !payload.version) {
    for (const [id, run] of Object.entries(payload.books)) {
      if (!run.sheetKey && (await file(id + "-sheet")))
        run.sheetKey = id + "-sheet";
    }
  }
  data = migrate(payload);
  await selectActiveRun();
}
if (cloud) connect(initialise);
else
  initialise(data).catch((err) => {
    home();
    toast(err.message);
  });
