import { bindZoom, pageFit } from "./zoom.js";
// Cache only a few rasterised pages. Never queue the entire book on a tablet.
const pages = new Map();
const ids = new WeakMap();
let serial = 0,
  generation = 0,
  warmTimer,
  observer,
  resizeTimer;
const keyFor = (doc, page, width) => {
  if (!ids.has(doc)) ids.set(doc, ++serial);
  return [ids.get(doc), page, width, devicePixelRatio].join(":");
};
export function stopReader() {
  generation++;
  clearTimeout(warmTimer);
  clearTimeout(resizeTimer);
  observer?.disconnect();
  pages.clear();
}
async function destination(doc, ref) {
  const dest = typeof ref === "string" ? await doc.getDestination(ref) : ref;
  if (!dest) return;
  const page = Number.isInteger(dest[0])
    ? dest[0] + 1
    : (await doc.getPageIndex(dest[0])) + 1;
  const top = dest[1].name === "XYZ" ? dest[3] : dest[2];
  return { page, top };
}
async function draw(doc, page, width) {
  const pg = await doc.getPage(page);
  const paper = document.createElement("div");
  paper.className = "paper";
  paper.style.width = width + "px";
  const canvas = document.createElement("canvas");
  const base = pg.getViewport({ scale: 1 });
  const scale = Math.min(
    (width * Math.min(2, devicePixelRatio)) / base.width,
    Math.sqrt(4500000 / (base.width * base.height)),
  );
  const viewport = pg.getViewport({ scale });
  canvas.width = viewport.width;
  canvas.height = viewport.height;
  canvas.style.aspectRatio = base.width + " / " + base.height;
  paper.append(canvas);
  const targets = [];
  const annotations = pg.getAnnotations();
  await pg.render({ canvas, canvasContext: canvas.getContext("2d"), viewport })
    .promise;
  for (const a of await annotations) {
    if (!a.dest && !/^https?:/i.test(a.url || "")) continue;
    const link = document.createElement("a");
    const [l, t] = viewport.convertToViewportPoint(a.rect[0], a.rect[1]);
    const [r, d] = viewport.convertToViewportPoint(a.rect[2], a.rect[3]);
    Object.assign(link.style, {
      left: (100 * Math.min(l, r)) / viewport.width + "%",
      top: (100 * Math.min(t, d)) / viewport.height + "%",
      width: (100 * Math.abs(l - r)) / viewport.width + "%",
      height: (100 * Math.abs(t - d)) / viewport.height + "%",
    });
    if (a.dest) {
      link.href = "#";
      link.dataset.index = targets.length;
      link.ariaLabel = "Follow link " + (targets.length + 1);
      targets.push(destination(doc, a.dest).catch(() => null));
    } else {
      link.href = a.url;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
    }
    paper.append(link);
  }
  pg.cleanup();
  return { paper, targets };
}
function raster(doc, page, width) {
  const key = keyFor(doc, page, width);
  let result = pages.get(key);
  if (result) pages.delete(key);
  else
    result = draw(doc, page, width).catch((err) => {
      if (pages.get(key) === result) pages.delete(key);
      throw err;
    });
  pages.set(key, result);
  if (pages.size > 4) pages.delete(pages.keys().next().value);
  return result;
}
async function warm(doc, page, width, targets, seq) {
  // Keep space for this page and the last passage. Prefer choices to neighbouring pages.
  const choices = new Set();
  for (const target of await Promise.all(targets))
    if (target && target.page !== page) choices.add(target.page);
  choices.add(page + 1);
  for (const n of [...choices].slice(0, 2)) {
    if (seq !== generation || document.hidden) return;
    if (n <= doc.numPages && !pages.has(keyFor(doc, n, width)))
      await raster(doc, n, width);
  }
}
function gestures(sc, turn, swap, zoom) {
  let start;
  sc.ontouchstart = (e) => {
    if (e.touches.length >= 2) {
      start = null;
      if (e.cancelable) e.preventDefault();
      if (e.touches.length === 2) zoom.start(e.touches);
      return;
    }
    if (e.touches.length !== 1 || window.visualViewport?.scale > 1) {
      start = null;
      return;
    }
    const { clientX: x, clientY: y } = e.touches[0];
    start = {
      x,
      y,
      atTop: sc.scrollTop <= 1,
      atEnd: sc.scrollTop + sc.clientHeight >= sc.scrollHeight - 1,
    };
  };
  sc.ontouchcancel = () => {
    start = null;
    zoom.end();
  };
  // At a page boundary Safari can pass the drag to the browser chrome.
  // Keep single-finger panning native inside the page.
  sc.ontouchmove = (e) => {
    if (zoom.active || e.touches.length >= 2) {
      if (e.cancelable) e.preventDefault();
      zoom.move(e.touches);
      return;
    }
    if (
      !start ||
      !e.cancelable ||
      e.touches.length !== 1 ||
      sc.scrollWidth > sc.clientWidth + 1 ||
      window.visualViewport?.scale > 1
    )
      return;
    const dx = e.touches[0].clientX - start.x;
    const dy = e.touches[0].clientY - start.y;
    if (
      Math.abs(dy) > Math.abs(dx) &&
      ((dy < 0 && start.atEnd) || (dy > 0 && start.atTop))
    )
      e.preventDefault();
  };
  sc.ontouchend = (e) => {
    if (zoom.active) {
      if (e.cancelable) e.preventDefault();
      if (e.touches.length < 2) zoom.end();
      return;
    }
    if (!start) return;
    const { x, y, atTop, atEnd } = start;
    start = null;
    const dx = e.changedTouches[0].clientX - x,
      dy = e.changedTouches[0].clientY - y;
    if (sc.scrollWidth > sc.clientWidth + 1 || window.visualViewport?.scale > 1)
      return;
    if (Math.abs(dx) > 95 && Math.abs(dx) > 2 * Math.abs(dy))
      swap(-Math.sign(dx));
    else if (Math.abs(dy) > 85 && Math.abs(dy) > 2 * Math.abs(dx)) {
      if (dy < 0 && atEnd) turn(1);
      else if (dy > 0 && atTop) turn(-1);
    }
  };
}
// Slide the two viewports together, preserving the old page's scroll offset.
function swapPaper(sc, paper, previous, motion) {
  for (const animation of sc.getAnimations()) animation.cancel();
  sc.parentNode.querySelector(".departing")?.remove();
  const slide =
    motion &&
    previous &&
    previous !== paper &&
    !matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (slide) {
    const outgoing = document.createElement("div");
    outgoing.className = "departing";
    outgoing.inert = true;
    const { scrollTop, scrollLeft } = sc;
    previous.removeAttribute("id");
    outgoing.append(previous);
    sc.after(outgoing);
    outgoing.scrollTo(scrollLeft, scrollTop);
    const { axis, direction } = motion;
    const frame = (n) => ({
      transform: "translate" + axis + "(" + n * direction * 100 + "%)",
    });
    const timing = {
      duration: axis === "X" ? 420 : 380,
      easing: "cubic-bezier(.25,.1,.25,1)",
    };
    const exit = outgoing.animate([frame(0), frame(-1)], {
      ...timing,
      fill: "forwards",
    });
    exit.onfinish = () => outgoing.remove();
    sc.animate([frame(1), frame(0)], timing);
  }
  paper.id = "paper";
  sc.replaceChildren(paper);
}
export async function display({
  sc,
  doc,
  position,
  save,
  jump,
  turn,
  swap,
  onError,
  redraw,
  animate,
}) {
  const seq = ++generation;
  clearTimeout(warmTimer);
  if (!sc.dataset.zoomBound) {
    // Safari also sends proprietary gesture events, including in standalone apps.
    const prevent = (e) => e.preventDefault();
    for (const type of ["gesturestart", "gesturechange", "gestureend"])
      sc.addEventListener(type, prevent, { passive: false });
    sc.dataset.zoomBound = "true";
  }
  sc.onscroll = null;
  sc.ontouchstart = sc.ontouchmove = sc.ontouchend = sc.ontouchcancel = null;
  const previous = sc.querySelector("#paper");
  if (previous?.dataset.page !== String(position.page) || animate)
    sc.zoomPage = null;
  const key = previous?.dataset.cacheKey;
  if (pages.has(key)) {
    const value = pages.get(key);
    pages.delete(key);
    pages.set(key, value);
  }
  const { page, x = 0, y = 0 } = position;
  sc.setAttribute("aria-busy", "true");
  try {
    const pg = await doc.getPage(page);
    if (seq !== generation) return;
    const base = pg.getViewport({ scale: 1 });
    const aspect = base.width / base.height;
    if (position.fitPage) position.z = pageFit(sc, aspect);
    const width = sc.clientWidth * position.z;
    const { paper, targets } = await raster(doc, page, width);
    if (seq !== generation) return;
    // A cached canvas may have been stretched during a previous pinch.
    paper.style.width = width + "px";
    paper.dataset.page = page;
    paper.dataset.cacheKey = keyFor(doc, page, width);
    swapPaper(sc, paper, previous, animate);
    sc.scrollTo(x * width, y * paper.offsetHeight);
    const zoom = bindZoom(sc, paper, position, aspect, redraw);
    sc.zoomPage = zoom.step;
    sc.onscroll = () => {
      if (seq !== generation || zoom.active) return;
      position.y = Math.max(0, sc.scrollTop / paper.offsetHeight);
      position.x = Math.max(0, sc.scrollLeft / paper.offsetWidth);
      save();
    };
    gestures(sc, turn, swap, zoom);
    observer?.disconnect();
    clearTimeout(resizeTimer);
    observer = new ResizeObserver(() => {
      if (seq !== generation || zoom.active) return;
      // Ignore toolbar height changes unless fitting the entire page.
      const scale = position.fitPage ? pageFit(sc, aspect) : position.z;
      clearTimeout(resizeTimer);
      if (Math.abs(sc.clientWidth * scale - width) > 0.5)
        resizeTimer = setTimeout(() => {
          if (seq === generation && !zoom.active) redraw();
        }, 150);
    });
    observer.observe(sc);
    paper.onclick = async (e) => {
      const index = e.target.dataset.index;
      if (index === undefined) return;
      e.preventDefault();
      try {
        const target = await targets[index];
        if (!target) throw Error("This link has no destination");
        const pg = await doc.getPage(target.page);
        const top =
          target.top == null
            ? 0
            : Math.max(
                0,
                (pg.view[3] - target.top) / (pg.view[3] - pg.view[1]) - 0.02,
              );
        if (seq === generation) jump(target.page, top);
      } catch (err) {
        onError(err.message);
      }
    };
    warmTimer = setTimeout(
      () => warm(doc, page, width, targets, seq).catch(() => {}),
      120,
    );
  } finally {
    if (seq === generation) sc.removeAttribute("aria-busy");
  }
}
