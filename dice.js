export const diceMarkup = `<div id="stage">
<button id="face" aria-label="Roll selected dice">
<svg viewBox="0 0 240 240" aria-hidden="true">
<defs>
<radialGradient id="ink"><stop stop-color="#245751"/><stop offset="1" stop-color="#103233"/></radialGradient>
<linearGradient id="metal" x2=".7" y2="1"><stop stop-color="#ffe9ab"/><stop offset=".52" stop-color="#c39c60"/><stop offset="1" stop-color="#ebc781"/></linearGradient>
</defs>
<g stroke="#e1bc78" fill="none" opacity=".44"><circle cx="120" cy="120" r="110" stroke-dasharray="1 6.2" stroke-width="3"/><circle cx="120" cy="120" r="103"/><path d="M0 120H35 M205 120H240 M120 0V24 M120 216V240"/></g>
<g id="art" fill="url(#ink)" stroke="url(#metal)" stroke-width="1.7" stroke-linejoin="round"></g>
</svg>
<span id="total">20</span>
</button>
<div id="explain" aria-live="polite">Tap to roll</div>
</div>
<div id="types" aria-label="Dice"></div>
<div id="mode" aria-label="Roll mode"><button>Normal</button><button>Advantage</button><button>Disadvantage</button></div>
<div class="bonus">Modifier<div><button id="minus" aria-label="Decrease modifier">−</button><input id="bonus" aria-label="Modifier" type="text" inputmode="text" value="+0"><button id="plus" aria-label="Increase modifier">+</button></div></div>
<button class="primary" id="roll">Roll d20</button>
<div id="recent"></div>
`;
const shapes = {
  4: "M120 27L220 194H20Z M20 194L120 174L220 194 M120 27L85 100L20 194 M120 27L155 100L220 194",
  6: "M43 42H197V198H43Z M43 42L61 60H179L197 42 M61 60V180H179V60 M43 198L61 180 M179 180L197 198",
  8: "M120 19L212 120L120 221L28 120Z M120 19L178 120L120 221L62 120Z M28 120H62 M178 120H212",
  10: "M120 20L208 91L181 174L120 220L59 174L32 91Z M120 20L178 90L120 220L62 90Z M32 91L62 90 M178 90L208 91",
  12: "M120 23L177 42L212 91L212 150L177 198L120 217L63 198L28 150L28 91L63 42Z M120 52L185 101L160 175H80L55 101Z M120 23V52 M212 91L185 101 M177 198L160 175 M63 198L80 175 M28 91L55 101",
  20: "M120 22L205 71V169L120 218L35 169V71Z M120 22L64 73L35 71L53 157L35 169L120 186L120 218 M205 71L176 73L120 22 M205 71L187 157L205 169L120 186 M64 73L176 73L187 157L120 186L53 157Z M35 169L64 73 M205 169L176 73 M53 157L120 218L187 157",
  100: "M120 20L207 70L207 170L120 220L33 170V70Z M120 20L170 74L207 70L186 147L207 170L120 179L120 220 M33 70L70 74L120 20 M33 70L54 147L33 170L120 179 M70 74L170 74L186 147L120 179L54 147Z",
};

export function rollDice(sides, count = 1, mode = 0) {
  const compare = sides === 20 && count === 1 && mode;
  const values = Array.from(
    { length: compare ? 2 : count },
    () => Math.floor(Math.random() * sides) + 1,
  );
  const [a, b] = values;
  const sum = compare
    ? mode === 1
      ? Math.max(a, b)
      : Math.min(a, b)
    : values.reduce((sum, v) => sum + v, 0);
  return { values, sum };
}
export function bindDice(panel) {
  const $ = (id) => panel.querySelector("#" + id);
  let sides = 20,
    count = 0,
    mode = 0,
    bonus = 0,
    last = "";
  const notation = () => (count > 1 ? count : "") + "d" + sides;
  function stopAnimation() {
    for (const id of ["art", "total", "explain"])
      $(id)
        .getAnimations()
        .forEach((a) => a.cancel());
  }
  function select(n) {
    stopAnimation();
    count = n === sides ? Math.min(count + 1, 100) : 1;
    sides = n;
    $("types")
      .querySelectorAll("button")
      .forEach((b) => {
        const selected = b.textContent === "d" + n;
        b.setAttribute("aria-pressed", selected);
        if (selected && count > 1) b.dataset.count = count;
        else delete b.dataset.count;
      });
    $("mode").hidden = n !== 20 || count !== 1;
    if ($("mode").hidden) mode = 0;
    $("art").innerHTML = '<path d="' + shapes[n] + '"/>';
    $("total").textContent = notation();
    $("explain").textContent =
      count === 100
        ? "Maximum 100 dice"
        : "Tap d" + sides + " again to add a die";
    update();
  }
  function update() {
    $("total").classList.toggle("wide", $("total").textContent.length >= 3);
    $("total").classList.toggle("long", $("total").textContent.length >= 5);
    $("mode")
      .querySelectorAll("button")
      .forEach((b, i) => b.setAttribute("aria-pressed", i === mode));
    $("bonus").value = (bonus >= 0 ? "+" : "") + bonus;
    $("roll").textContent =
      "Roll " +
      notation() +
      (bonus ? " " + (bonus > 0 ? "+ " : "− ") + Math.abs(bonus) : "");
  }
  for (const [n, path] of Object.entries(shapes)) {
    const b = document.createElement("button");
    b.innerHTML =
      '<svg viewBox="0 0 240 240" aria-hidden="true"><path stroke-width="12" d="' +
      path +
      '"/></svg>d' +
      n;
    b.onclick = () => select(+n);
    $("types").append(b);
  }
  $("mode")
    .querySelectorAll("button")
    .forEach(
      (b, i) =>
        (b.onclick = () => {
          mode = i;
          update();
        }),
    );
  function adjust(n) {
    bonus = Math.max(-99, Math.min(99, n));
    update();
  }
  $("minus").onclick = () => adjust(bonus - 1);
  $("plus").onclick = () => adjust(bonus + 1);
  $("bonus").onfocus = (e) => e.target.select();
  $("bonus").onchange = (e) => adjust(parseInt(e.target.value, 10) || 0);

  function roll() {
    stopAnimation();
    const { values, sum: best } = rollDice(sides, count, mode);
    const [a, b] = values;
    $("recent").textContent = last ? "Previous roll  ·  " + last : "";
    const raw = mode
      ? a === best
        ? a + "   <s>" + b + "</s>"
        : "<s>" + a + "</s>   " + b
      : values.join(" + ");
    const total = best + bonus;
    $("total").textContent = total;
    const math =
      (bonus ? (bonus > 0 ? " + " : " − ") + Math.abs(bonus) : "") +
      " = " +
      total;
    $("explain").innerHTML = notation() + " &nbsp;·&nbsp; " + raw + math;
    last = notation() + "  ·  " + best + math;
    update();
    if (!matchMedia("(prefers-reduced-motion:reduce)").matches) {
      $("art").animate(
        [
          { transform: "rotate(-120deg) scale(.72)" },
          { transform: "rotate(7deg) scale(1.04)", offset: 0.76 },
          { transform: "rotate(0deg) scale(1)" },
        ],
        { duration: 820, easing: "cubic-bezier(.22,.65,.35,1)" },
      );
      $("total").animate(
        [
          { opacity: 0, transform: "translateY(8px)" },
          { opacity: 1, transform: "none" },
        ],
        { delay: 320, duration: 420, fill: "backwards" },
      );
      $("explain").animate([{ opacity: 0 }, { opacity: 1 }], {
        delay: 450,
        duration: 330,
        fill: "backwards",
      });
    }
  }
  $("face").onclick = $("roll").onclick = roll;

  function reset() {
    count = 0;
    mode = bonus = 0;
    select(20);
  }
  $("reset").onclick = reset;
  reset();
}
