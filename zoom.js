// Scales are relative to the visible reader, independent of screen density.
export function pageFit(sc, aspect) {
  return Math.min(1, (sc.clientHeight * aspect) / sc.clientWidth);
}

function clamp(scale, fit) {
  return Math.max(Math.min(0.6, fit), Math.min(3, scale));
}

function snap(scale, fit) {
  const nearest = Math.abs(scale - fit) < Math.abs(scale - 1) ? fit : 1;
  return Math.abs(scale - nearest) <= nearest * 0.04 + 1e-8 ? nearest : scale;
}

function step(scale, direction, fit) {
  const target = clamp(scale + direction * 0.2, fit);
  for (const stop of direction > 0 ? [fit, 1] : [1, fit]) {
    if (
      (stop - scale) * direction > 0.00001 &&
      (target - stop) * direction >= -0.00001
    )
      return stop;
  }
  return snap(target, fit);
}

function midpoint([a, b]) {
  return {
    x: (a.clientX + b.clientX) / 2,
    y: (a.clientY + b.clientY) / 2,
    distance: Math.max(
      1,
      Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY),
    ),
  };
}

export function bindZoom(sc, paper, position, aspect, redraw) {
  let pinch;
  function anchor(point) {
    const box = paper.getBoundingClientRect();
    return {
      x: (point.x - box.left) / box.width,
      y: (point.y - box.top) / box.height,
      scale: box.width / sc.clientWidth,
    };
  }
  // Resize the existing canvas and its links together. Rasterise only on release.
  function preview(origin, point, scale) {
    paper.style.width = scale * sc.clientWidth + "px";
    const box = paper.getBoundingClientRect();
    sc.scrollBy(
      box.left + origin.x * box.width - point.x,
      box.top + origin.y * box.height - point.y,
    );
  }
  function commit(scale, fit) {
    position.z = scale;
    position.fitPage = scale === fit && fit < 1;
    position.x = Math.max(0, sc.scrollLeft / paper.offsetWidth);
    position.y = Math.max(0, sc.scrollTop / paper.offsetHeight);
    redraw();
  }
  return {
    get active() {
      return !!pinch;
    },
    step(direction) {
      const box = sc.getBoundingClientRect();
      const point = {
        x: box.left + box.width / 2,
        y: box.top + box.height / 2,
      };
      const fit = pageFit(sc, aspect);
      const scale = step(position.z, direction, fit);
      preview(anchor(point), point, scale);
      commit(scale, fit);
    },
    start(touches) {
      const point = midpoint(touches);
      pinch = { origin: anchor(point), distance: point.distance };
    },
    move(touches) {
      if (!pinch || touches.length !== 2) return;
      const point = midpoint(touches);
      const { origin, distance } = pinch;
      pinch.point = point;
      pinch.scale = clamp(
        (origin.scale * point.distance) / distance,
        pageFit(sc, aspect),
      );
      preview(origin, point, pinch.scale);
    },
    end() {
      if (!pinch?.scale) {
        pinch = null;
        return;
      }
      const { scale, origin, point } = pinch;
      pinch = null;
      const fit = pageFit(sc, aspect);
      const finalScale = snap(scale, fit);
      if (finalScale !== scale) preview(origin, point, finalScale);
      commit(finalScale, fit);
    },
  };
}
