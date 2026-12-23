import {
  createIcons,
  BookOpen,
  Plus,
  ChevronRight,
  ChevronLeft,
  ArrowLeft,
  Bookmark,
  Minus,
  UserRound,
  Backpack,
  NotebookPen,
  Dices,
  X,
  Settings,
  FlameKindling,
  ScrollText,
  Library,
  Maximize,
  Minimize,
  Undo2,
  CircleHelp,
} from "lucide";
const $ = (s) => document.querySelector(s),
  main = $("main"),
  modal = $("dialog");
const icons = () =>
  createIcons({
    icons: {
      BookOpen,
      Plus,
      ChevronRight,
      ChevronLeft,
      ArrowLeft,
      Bookmark,
      Minus,
      UserRound,
      Backpack,
      NotebookPen,
      Dices,
      X,
      Settings,
      FlameKindling,
      ScrollText,
      Library,
      Maximize,
      Minimize,
      Undo2,
      CircleHelp,
    },
  });
const esc = (s) =>
  String(s ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
const icon = (i) => '<i data-lucide="' + i + '"></i>';
const btn = (a, t = "", i = "", cl = "", tip = "") =>
  '<button type="button" data-act="' +
  a +
  '" class="' +
  cl +
  '" title="' +
  esc(tip || t || a) +
  (tip && !t ? '" aria-label="' + esc(tip) : "") +
  '">' +
  (i ? icon(i) : "") +
  t +
  "</button>";
const field = (k, t, v = "", type = "text", extra = "") =>
  "<label>" +
  t +
  '<input name="' +
  k +
  '" type="' +
  type +
  '" value="' +
  esc(v) +
  '" ' +
  extra +
  "></label>";
const num = (k, t, v, min = 0) =>
  field(k, t, v, "number", 'required min="' + min + '"');
const row = (...s) => '<div class="row">' + s.join("") + "</div>";
const tag = (t) => '<div class="tag">' + t + "</div>";
let timer;
function toast(t) {
  $("#toast").textContent = t;
  clearTimeout(timer);
  timer = setTimeout(() => ($("#toast").textContent = ""), 3200);
}
export { $, main, modal, icons, esc, icon, btn, field, num, row, tag, toast };
