import {
  $,
  main,
  modal,
  icons,
  esc,
  icon,
  btn,
  field,
  num,
  row,
  tag,
  toast,
} from "./ui.js";
import { file } from "./files.js";
import { groups, fresh, skillAbility } from "./character.js";
import { rest, recoveryFields } from "./rest.js";
import { bindImporter, abilityInputs } from "./sheet-form.js";
import { renderTray, roll } from "./panels.js";
import { display, watchSize, stopReader } from "./reader.js";
import "@fontsource/cinzel/latin-600.css";
import "@fontsource/inter/latin-400.css";
import "@fontsource/inter/latin-600.css";
import "./style.css";
import "./sky";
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
async function load(id) {
  let s = data.books[id],
    f = await file(id);
  if (!f && id === "sample" && import.meta.env.DEV) {
    const res = await fetch(
      "/Adventures/The%20Wolves%20of%20Langston%20v1.5%20(tablet%20or%20computer).pdf",
    );
    if (res.ok && res.headers.get("content-type")?.includes("pdf"))
      f = await res.blob();
  }
  if (!f) {
    if (id === "sample") {
      delete data.books.sample;
      return home();
    }
    throw Error("PDF unavailable");
  }
  const doc = await pdf(f),
    sheet = await file(
      cloud ? s.sheetKey : id + "-sheet",
      undefined,
      "character sheet",
    );
  docs.forEach((d) => d?.loadingTask.destroy());
  docs = [doc, sheet ? await pdf(sheet) : null];
  b = s;
  data.id = id;
  save();
  const page = await doc.getPage(1),
    canvas = document.createElement("canvas"),
    viewport = page.getViewport({
      scale: 620 / page.getViewport({ scale: 1 }).width,
    });
  canvas.width = viewport.width;
  canvas.height = viewport.height;
  await page.render({
    canvas,
    canvasContext: canvas.getContext("2d"),
    viewport,
  }).promise;
  cover = canvas.toDataURL("image/jpeg", 0.9);
  home();
}
const titles = ["Character", "Inventory", "Journal", "Dice"],
  symbols = ["user-round", "backpack", "notebook-pen", "dices"];
function home() {
  reading = false;
  panel = "";
  side = 0;
  stopReader();
  let others = Object.keys(data.books).filter((id) => id !== data.id);
  main.innerHTML =
    '<header><div class="brand">' +
    icon("book-open") +
    "Solo Tome</div>" +
    btn("new", "Add adventure", "plus") +
    '</header><div class="wrap">' +
    (docs[0]
      ? '<section class="hero"><img class="book" alt="Book cover" src="' +
        cover +
        '"><div>' +
        tag(b.started ? "Continue reading" : "Featured adventure") +
        "<h1>" +
        esc(b.title) +
        "</h1><p>" +
        (b.started ? "Page " + b.pos[0].page + " of " : "") +
        docs[0].numPages +
        (b.started ? "" : " pages") +
        " &nbsp; · &nbsp; " +
        (b.name ? esc(b.name) + " · Level " + b.level : "Solo adventure") +
        "</p>" +
        btn(
          "read",
          b.started ? "Resume adventure" : "Begin adventure",
          "book-open",
          "primary",
        ) +
        '</div></section><h2 class="line">Adventure tools</h2><div class="grid">' +
        titles
          .slice(0, 3)
          .map((t, i) =>
            btn(
              "open:" + i,
              "<span>" +
                t +
                "<small>" +
                [
                  b.name
                    ? esc(b.name) + " · " + b.hp + "/" + b.max + " HP"
                    : "Set up your character",
                  b.items.length
                    ? b.items.length + " items"
                    : "Items & resources",
                  b.notes.length
                    ? b.notes.length + " entries"
                    : "Notes & bookmarks",
                ][i] +
                "</small></span>" +
                icon("chevron-right"),
              symbols[i],
              "card",
            ),
          )
          .join("") +
        "</div>"
      : '<section class="hero"><div>' +
        tag("Your private library") +
        "<h1>Begin your story</h1><p>Add your adventure PDF and an optional character sheet.<br>Sign in on any device to pick up where you left off.</p>" +
        btn("new", "Import PDF", "book-open", "primary") +
        "</div></section>") +
    (others.length
      ? tag("Other adventures") +
        others
          .map((id) => btn("load:" + id, esc(data.books[id].title), "library"))
          .join("")
      : "") +
    (cloud ? accountBar() : tag("Local preview · Saved on this device")) +
    '<p class="dedication">Made with love for Sarah Wilkinson, using AI without stealing anyone’s work!</p>' +
    "</div>";
  icons();
}
const pos = () => b.pos[side];
watchSize(() => {
  if (reading) show();
});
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
    btn("out", "", "minus", "ghost") +
    btn("in", "", "plus", "ghost") +
    btn("bookmark", "", "bookmark", "ghost") +
    btn("full", "", "maximize", "ghost") +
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
    "</footer></div>";
  icons();
}
function setup() {
  form(
    "Character",
    field(
      "sheet",
      "Replace or attach character PDF",
      "",
      "file",
      'accept="application/pdf"',
    ) +
      (docs[1]
        ? '<button type="button" id="scan">Read attached sheet</button>'
        : "") +
      '<p id="import-status" role="status">Choose a D&amp;D Beyond export to fill these fields, or enter your stats manually.</p>' +
      field("name", "Character name", b.name) +
      row(
        num("level", "Level", b.level),
        num("ac", "AC", b.ac),
        num("init", "Initiative", b.init, -99),
      ) +
      row(
        num("hp", "HP", b.hp),
        num("max", "Max HP", b.max, 1),
        num("temp", "Temp HP", b.temp),
      ) +
      tag("Maximum spell slots") +
      '<div class="grid">' +
      Array.from({ length: 9 }, (_, i) =>
        num("s" + i, "Level " + (i + 1), b.slots[i]?.max || 0),
      ).join("") +
      "</div>" +
      groups
        .map(
          (g, i) =>
            '<details name="edit-stats"><summary>' +
            ["Abilities", "Skills", "Saving throws"][i] +
            '</summary><div class="stat-grid">' +
            (i === 0
              ? abilityInputs(b)
              : g
                  .map((k) =>
                    num(
                      k,
                      k + (skillAbility[k] ? " · " + skillAbility[k] : ""),
                      b.mods[k] || 0,
                      -99,
                    ),
                  )
                  .join("")) +
            "</div></details>",
        )
        .join(""),
    async (d) => {
      if (+d.hp > +d.max) throw Error("HP exceeds maximum");
      if (d.sheet.size) {
        const doc = await pdf(d.sheet);
        const key = cloud ? crypto.randomUUID() : data.id + "-sheet";
        await file(key, d.sheet, "character sheet");
        b.sheetKey = key;
        docs[1]?.loadingTask.destroy();
        docs[1] = doc;
        b.pos[1] = { page: 1, z: 1 };
      }
      b.name = d.name;
      for (const k of ["level", "ac", "init", "hp", "max", "temp"])
        b[k] = +d[k];
      b.scores = {};
      for (const key of groups[0])
        if (d["score" + key]) b.scores[key] = +d["score" + key];
      groups.flat().forEach((k) => (b.mods[k] = +d[k]));
      b.slots = Array.from({ length: 9 }, (_, i) => {
        const max = Math.min(99, +d["s" + i]),
          old = b.slots[i];
        return {
          max,
          count: Math.max(0, max - (old ? old.max - old.count : 0)),
        };
      });
      if (side) await show();
    },
  );
  bindImporter(modal.querySelector("form"), b, docs[1], pdf);
}

function tray(t) {
  panel = t;
  renderTray(t, b, docs, () => tray(""));
}
async function act(action) {
  const [a, k, j] = action.split(":");
  if (a === "logout") return logout();
  if (a === "refresh") return refresh();
  if (a === "cancel") return modal.close();
  if (a === "load") return load(k);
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
        field(
          "sheet",
          "Character PDF (optional)",
          "",
          "file",
          'accept="application/pdf"',
        ),
      async (d) => {
        const id = crypto.randomUUID();
        const sheetKey = cloud ? crypto.randomUUID() : id + "-sheet";
        for (const [key, f] of [
          [id, d.book],
          [sheetKey, d.sheet],
        ])
          if (f.size) {
            const doc = await pdf(f);
            await doc.loadingTask.destroy();
            await file(key, f, key === id ? "adventure" : "character sheet");
          }
        data.books[id] = fresh(d.title);
        if (d.sheet.size) data.books[id].sheetKey = sheetKey;
        await load(id);
        if (d.sheet.size) return setup;
      },
    );
  if (a === "home") return home();
  if (a === "read" || a === "open") {
    reading = true;
    b.started = true;
    show();
    if (k !== undefined) {
      tray(titles[k]);
      if (k === "0" && !b.name) setup();
    }
    return;
  }
  if (a === "tray") return tray(titles[k]);
  if (a === "close") return tray("");
  if (a === "setup") return setup();
  if (a === "rest") return rest(b, k === "long", form);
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
  if (a === "full")
    return document.fullscreenElement
      ? document.exitFullscreen()
      : document.documentElement.requestFullscreen();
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
    pos().z = Math.max(0.6, Math.min(3, pos().z + (a === "in" ? 0.2 : -0.2)));
    return show();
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
    const it = b.items[k] || { pin: panel === "Character" };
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
        '<label><input type="checkbox" name="pin" ' +
        (it.pin ? "checked" : "") +
        "> Pin to character</label>" +
        (k ? btn("deleteItem:" + k, "Delete", "", "ghost") : ""),
      (d) => {
        if (+d.count > +d.max) throw Error("Check maximum charges");
        Object.assign(it, d, {
          pin: !!d.pin,
          count: d.count === "" ? +d.max : +d.count,
          max: +d.max,
        });
        if (!k) b.items.push(it);
      },
    );
  }
  if (a.startsWith("delete")) {
    if (!confirm("Delete this entry?")) return;
    (a === "deleteItem" ? b.items : b.notes).splice(+k, 1);
    modal.close();
  }
  if (a === "die")
    return roll(+k, +$("input[name=bonus]").value, $("#mode").selectedIndex);
  if (a === "roll") return roll(20, b.mods[k] || 0);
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
  if (e.key === "Escape" && !modal.open) tray("");
};
main.innerHTML =
  '<div class="brand" style="height:100dvh;justify-content:center">' +
  icon("book-open") +
  "Solo Tome</div>";
icons();
if (cloud) {
  connect(async (payload) => {
    data = payload;
    if (!data.id) return home();
    await load(data.id);
  });
} else
  load(data.id).catch((err) => {
    home();
    toast(err.message);
  });
