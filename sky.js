// A seeded landscape keeps the skyline still when the window resizes.
export function paint() {
  const canvas = document.querySelector("#sky"),
    c = canvas.getContext("2d");
  const w = (canvas.width = innerWidth * 1.5),
    h = (canvas.height = innerHeight * 1.5);
  let seed = 72;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  function circle(x, y, r, col) {
    c.fillStyle = col;
    c.beginPath();
    c.arc(x, y, r, 0, Math.PI * 2);
    c.fill();
  }
  const x = w * 0.8,
    y = h * 0.32,
    r = Math.min(w, h) * 0.078;
  let g = c.createRadialGradient(x, y, 0, x, y, w * 0.73);
  ["#efcb88", "#68877b", "#23444a", "#11292e", "#091619"].forEach((v, i) =>
    g.addColorStop([0, 0.18, 0.4, 0.67, 1][i], v),
  );
  c.fillStyle = g;
  c.fillRect(0, 0, w, h);
  for (let i = 0; i < 700; i++)
    circle(rnd() * w, rnd() * h * 0.56, rnd() * 1.45, "#fff4ce88");
  circle(x, y, r, "#fff1bd");
  for (let i = 0; i < 7; i++) {
    const color = [
      "#557471",
      "#405e5d",
      "#2d4a4c",
      "#1b3539",
      "#10292d",
      "#0c1e22",
      "#081417",
    ][i];
    c.fillStyle = color;
    let noise = 0;
    for (let a = 0; a < w; a += 2) {
      noise = noise * 0.98 + rnd() * 6 - 3;
      const b =
        h *
          (0.45 +
            0.058 * i +
            0.054 * Math.sin((a / w) * 12 + i * 4) +
            0.024 * Math.cos((a / w) * 27 + i * 8)) +
        noise;
      c.fillRect(a, b, 2, h);
      if (i < 2 || rnd() > 0.16) continue;
      const size =
        (0.1 + rnd()) * i * i * h * 0.008 * (0.55 + Math.pow(a / w, 9) * 2);
      c.fillRect(a, b - size, 2, size + 2);
      for (let j = 1; j < 40; j++) {
        const l = size * j * 0.004 * (0.35 + rnd() * 0.65);
        c.beginPath();
        c.moveTo(a, b - size + (size * j) / 40 - 4);
        c.lineTo(a - l, b - size + (size * j) / 40 + l * 0.5);
        c.lineTo(a + l, b - size + (size * j) / 40 + l * 0.4);
        c.fill();
      }
    }
  }
  const pixels = c.getImageData(0, 0, w, h);
  for (let i = 0; i < pixels.data.length; i += 4) {
    const n = rnd() * 12 - 6;
    for (let j = 0; j < 3; j++) pixels.data[i + j] += n;
  }
  c.putImageData(pixels, 0, 0);
}
paint();
window.addEventListener("resize", paint);
