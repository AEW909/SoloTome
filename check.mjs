import { chromium, webkit } from "playwright";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { createServer } from "vite";
const server = await createServer({
  server: { host: "127.0.0.1", port: 5188 },
});
await server.listen();
const browser = await (process.env.WEBKIT_PATH ? webkit : chromium).launch({
  executablePath: process.env.WEBKIT_PATH || process.env.CHROME_PATH,
});
try {
  const p = await browser.newPage({
    viewport: { width: 1200, height: 800 },
    hasTouch: true,
  });
  p.setDefaultTimeout(25000);
  await p.addInitScript(() => {
    Object.defineProperty(navigator, "platform", { value: "MacIntel" });
    Object.defineProperty(navigator, "maxTouchPoints", { value: 5 });
  });
  p.on("pageerror", (e) => console.log(e.message));
  p.on("console", (m) => {
    if (m.type() === "error") console.log(m.text());
  });
  await p.goto(server.resolvedUrls.local[0]);
  const click = (a) =>
    p
      .locator('[data-act="' + a + '"]')
      .first()
      .click();
  await p.waitForSelector(".hero");
  await click("help");
  await p.getByRole("dialog", { name: "Solo Tome guide" }).waitFor();
  await p.getByText("Sync and install", { exact: true }).click();
  await p.getByText("Share → Add to Home Screen", { exact: true }).waitFor();
  await click("cancel");
  await p.screenshot({ path: "node_modules/preview.jpg" });
  await p.setViewportSize({ width: 375, height: 812 });
  await click("read");
  await click("readBlank");
  const tour = p.getByRole("dialog", { name: "Reader tour" });
  await tour.getByRole("heading", { name: "Move through the adventure" }).waitFor();
  assert(await p.locator('[data-act="back"]').evaluate(
    (button) => button.classList.contains("tour-highlight"),
  ));
  await tour.getByRole("button", { name: "Next" }).click();
  await tour.getByRole("heading", { name: "Adjust your view" }).waitFor();
  await tour.getByRole("button", { name: "Back" }).click();
  await tour.getByText("Step 1 of 4").waitFor();
  await tour.getByRole("button", { name: "Skip" }).click();
  await tour.waitFor({ state: "hidden" });
  await p.waitForSelector(".tour-highlight", { state: "detached" });
  await click("home");
  await click("read");
  await click("readBlank");
  await click("help");
  await p.getByRole("dialog", { name: "Solo Tome guide" }).waitFor();
  await p.getByRole("button", { name: "Replay reader tour" }).click();
  await tour.getByRole("checkbox", { name: "Don’t show this again" }).check();
  await tour.getByRole("button", { name: "Skip" }).click();
  await p.waitForSelector(".tour-highlight", { state: "detached" });
  await p.setViewportSize({ width: 1200, height: 800 });
  await p.reload();
  await click("read");
  await click("readBlank");
  await click("help");
  await p.getByRole("button", { name: "Replay reader tour" }).click();
  for (let step = 1; step < 4; step++)
    await tour.getByRole("button", { name: "Next" }).click();
  await tour.getByRole("heading", { name: "Save a place to return to" }).waitFor();
  await tour.getByRole("button", { name: "Done" }).click();
  await click("help");
  await p.getByRole("dialog", { name: "Solo Tome guide" }).waitFor();
  await p.keyboard.press("Escape");
  await p.locator("dialog").waitFor({ state: "hidden" });
  assert.equal(await p.locator('[data-act="goto"]').textContent(), "1 / 102");
  const ready = () => p.waitForSelector("#scroll:not([aria-busy]) #paper");
  const sizes = async () => {
    await ready();
    return p.locator("#scroll").evaluate((sc) => {
      const page = sc.querySelector("#paper");
      return {
        width: page.offsetWidth / sc.clientWidth,
        height: page.offsetHeight / sc.clientHeight,
        app: visualViewport.scale,
      };
    });
  };
  const zoomUntil = async (action, dimension) => {
    for (let i = 0; i < 6; i++) {
      await click(action);
      if ((await sizes())[dimension] === 1) return;
    }
    assert.fail("Missed fit-" + dimension + " while zooming " + action);
  };
  assert.equal((await sizes()).width, 1);
  const pinchBy = async (ratio) => {
    await p.locator("#scroll").evaluate((sc, ratio) => {
      const touches = (gap) =>
        [-gap, gap].map((dx) => ({ clientX: 600 + dx, clientY: 330 }));
      sc.ontouchstart({ touches: touches(100) });
      sc.ontouchmove({ touches: touches(100 * ratio) });
      sc.ontouchend({ touches: [] });
    }, ratio);
    return sizes();
  };
  assert.equal((await pinchBy(1.03)).width, 1);
  assert.equal((await pinchBy(0.97)).width, 1);
  const free = await pinchBy(1.06);
  assert(Math.abs(free.width - 1.06) < 0.01);
  assert.equal((await pinchBy(1.03 / free.height)).height, 1);
  await zoomUntil("in", "width");
  await zoomUntil("out", "height");
  assert((await sizes()).width < 1);
  await click("full");
  const waitFit = () =>
    p.waitForFunction(() => {
      const sc = document.querySelector("#scroll");
      return (
        !sc.hasAttribute("aria-busy") &&
        document.querySelector("#paper").offsetHeight === sc.clientHeight
      );
    });
  await waitFit();
  await click("collapse");
  await waitFit();
  await p.setViewportSize({ width: 820, height: 1180 });
  await p.waitForFunction(() => {
    const sc = document.querySelector("#scroll");
    const paper = document.querySelector("#paper");
    return (
      !sc.hasAttribute("aria-busy") &&
      Math.max(
        paper.offsetWidth / sc.clientWidth,
        paper.offsetHeight / sc.clientHeight,
      ) === 1
    );
  });
  await p.setViewportSize({ width: 1200, height: 800 });
  await waitFit();
  await zoomUntil("in", "width");
  const headerBefore = await p.locator(".reader header").boundingBox();
  if (browser.browserType() === chromium) {
    const session = await p.context().newCDPSession(p);
    const touch = (type, gap) =>
      session.send("Input.dispatchTouchEvent", {
        type,
        touchPoints: gap
          ? [-gap, gap].map((dx, id) => ({ x: 600 + dx, y: 330, id }))
          : [],
      });
    await touch("touchStart", 100);
    for (const gap of [110, 120, 130, 137]) await touch("touchMove", gap);
    await touch("touchEnd", 0);
  } else {
    await p.locator("#scroll").evaluate((sc) => {
      function send(type, gap) {
        const event = new Event(type, { bubbles: true, cancelable: true });
        event.touches = gap
          ? [-gap, gap].map((dx) => ({ clientX: 600 + dx, clientY: 330 }))
          : [];
        if (sc.dispatchEvent(event)) throw Error(type + " was not claimed");
      }
      send("gesturestart");
      send("touchstart", 100);
      send("touchmove", 137);
      send("touchend");
    });
  }
  const pinched = await sizes();
  assert(Math.abs(pinched.width - 1.37) < 0.01, JSON.stringify(pinched));
  assert.equal(pinched.app, 1);
  assert.deepEqual(
    await p.locator(".reader header").boundingBox(),
    headerBefore,
  );
  await zoomUntil("out", "width");
  console.log("Pinch and PDF fit stops passed", pinched);
  await click("tray:3");
  const d6 = p.locator("#types").getByText("d6", { exact: true });
  for (let i = 0; i < 3; i++) await d6.click();
  await p.click("#plus");
  assert.equal(await p.innerText("#roll"), "Roll 3d6 + 1");
  await p.click("#roll");
  const parts = (await p.innerText("#explain")).match(/\d+/g).map(Number);
  const [, , a, b, c, modifier, total] = parts;
  assert([a, b, c].every((n) => n >= 1 && n <= 6));
  assert.equal(modifier, 1);
  assert.equal(total, a + b + c + 1);
  await p.click("#reset");
  assert.equal(await p.innerText("#roll"), "Roll d20");
  for (const mode of ["Advantage", "Disadvantage"]) {
    await p.getByText(mode, { exact: true }).click();
    await p.click("#face");
    const discarded = Number(await p.innerText("#explain s"));
    const kept = Number(await p.innerText("#total"));
    assert(mode === "Advantage" ? kept >= discarded : kept <= discarded);
  }
  await p.locator("#types").getByText("d20").click();
  assert(await p.isHidden("#mode"));
  assert.equal(await p.innerText("#roll"), "Roll 2d20");
  await p.setViewportSize({ width: 375, height: 740 });
  assert(
    await p
      .locator(".tray-body")
      .evaluate((el) => el.scrollWidth <= el.clientWidth),
  );
  await p.setViewportSize({ width: 1200, height: 800 });
  await click("close");
  await click("tray:0");
  await p.locator("aside summary").first().click();
  await p.locator('aside [data-act^="roll:"]').first().click();
  assert.match(await p.innerText("#toast"), / = /);
  await click("close");
  await click("goto");
  await p.fill("[name=p]", "8");
  await p.click("form .primary");
  await p.waitForSelector("#paper a");
  await p.locator('#paper a[href="#"]').first().click();
  await p.getByText("12 / 102").waitFor();
  await click("bookmark");
  assert.equal(await p.inputValue("[name=kind]"), "Bookmark");
  assert.equal(await p.inputValue("[name=title]"), "Page 12");
  await p.fill("[name=title]", "Test bookmark");
  await p.click("form .primary");
  await click("tray:0");
  await click("setup");
  await p.fill("[name=name]", "Aldric");
  await p.fill("[name=s0]", "4");
  await p.click("form .primary");
  await click("slot:0:0");
  await click("dec:hp");
  await p.reload();
  await click("read");
  await click("tray:0");
  assert.match(await p.locator("aside").innerText(), /9\/10[\s\S]*3\/4/);
  await click("item");
  await p.fill("[name=name]", "Ki");
  await p.fill("[name=max]", "5");
  await p.selectOption("[name=recovery]", "short");
  await p.click("form .primary");
  await click("dec:c0");
  await click("setup");
  assert.match(
    await p.innerText(".sheet-import-note"),
    /Ki \(Qi\) points manually in Inventory/,
  );
  await p.setInputFiles("[name=sheet]", {
    name: "test-sheet.pdf",
    mimeType: "application/pdf",
    buffer: readFileSync(
      "Adventures/" + readdirSync("Adventures").find((f) => f.endsWith(".pdf")),
    ),
  });
  await p.fill("[name=level]", "2");
  await p.click("form .primary");
  await p.waitForSelector("dialog", { state: "hidden" }).catch(async (err) => {
    console.log(await p.locator("#progress").textContent());
    throw err;
  });
  assert.match(
    await p.locator("aside").innerText(),
    /9\/10[\s\S]*3\/4[\s\S]*4\/5/,
  );
  assert.equal(await p.innerText("aside h2"), "Aldric");
  assert.equal(await p.locator(".pinned button").count(), 2);
  await click("close");
  await click("tray:1");
  await p.locator('aside [data-act="refill:0"]').waitFor();
  await p.locator('aside [data-act="item:0"]').waitFor();
  assert.match(await p.innerText("aside"), /Short rest/);
  await click("close");
  await click("tray:0");
  await p.locator("aside").screenshot({ path: "node_modules/tray.png" });
  await click("rest");
  await p.getByText("Ki", { exact: true }).last().waitFor();
  await p.click("dialog form .primary");
  assert.match(await p.innerText("aside"), /9\/10[\s\S]*3\/4[\s\S]*5\/5/);
  await click("rest");
  await p.check("dialog [value=long]");
  await p.uncheck("dialog [name=restore0]");
  await p.click("dialog form .primary");
  assert.match(await p.innerText("aside"), /9\/10[\s\S]*4\/4/);
  for (const name of ["Abilities", "Saving throws", "Skills"]) {
    await p.locator("aside").getByText(name, { exact: true }).click();
    assert.equal(await p.locator("aside details[open]").count(), 1);
    const positions = await p
      .locator("aside details[open] .stat-grid .row")
      .evaluateAll((rows) =>
        rows.slice(0, 2).map((r) => r.getBoundingClientRect().x),
      );
    assert(positions[1] > positions[0] + 100);
  }
  const sheet = p.locator("aside [data-act=switch]");
  const footerY = (await sheet.boundingBox()).y;
  assert(footerY > 700 && footerY < 760);
  await p
    .locator(".tray-body")
    .evaluate((el) => (el.scrollTop = el.scrollHeight));
  assert.equal((await sheet.boundingBox()).y, footerY);
  assert((await p.locator("aside [data-act=close]").boundingBox()).y < 65);
  await p.mouse.click(65, 350);
  assert.equal(await p.locator("aside").count(), 0);
  async function swipe(dx, dy) {
    await p.waitForSelector("#scroll:not([aria-busy]) #paper");
    await p.locator("#scroll").evaluate(
      (sc, [dx, dy]) => {
        sc.ontouchstart({ touches: [{ clientX: 400, clientY: 300 }] });
        sc.ontouchend({
          changedTouches: [{ clientX: 400 + dx, clientY: 300 + dy }],
        });
      },
      [dx, dy],
    );
  }
  async function animatedSwipe(dx, dy) {
    // Watch before the swipe. A slow WebKit round trip can outlast the slide.
    await p.locator(".page-stage").evaluate((stage) => {
      delete stage.dataset.sawSlide;
      const observer = new MutationObserver(() => {
        const slide = stage.querySelector(".departing");
        if (slide?.querySelector("canvas") && slide.getAnimations().length) {
          stage.dataset.sawSlide = "true";
          observer.disconnect();
        }
      });
      observer.observe(stage, { childList: true });
    });
    await swipe(dx, dy);
    await p.waitForSelector(".page-stage[data-saw-slide]");
    await p.waitForSelector(".departing", { state: "detached" });
  }
  await animatedSwipe(-160, 0);
  await p.getByText("1 / 102", { exact: true }).waitFor();
  await swipe(0, -150);
  await p.getByText("1 / 102", { exact: true }).waitFor();
  await p.locator("#scroll").evaluate((sc) => (sc.scrollTop = sc.scrollHeight));
  const header = await p.locator(".reader header").boundingBox();
  assert(
    await p.locator("#scroll").evaluate((sc) => {
      let claimed = false;
      sc.ontouchstart({ touches: [{ clientX: 200, clientY: 300 }] });
      sc.ontouchmove({
        cancelable: true,
        touches: [{ clientX: 200, clientY: 270 }],
        preventDefault: () => (claimed = true),
      });
      return claimed;
    }),
  );
  await animatedSwipe(0, -150);
  await p.getByText("2 / 102", { exact: true }).waitFor();
  assert.deepEqual(await p.locator(".reader header").boundingBox(), header);
  await click("full");
  assert(await p.isHidden(".reader header"));
  assert(await p.evaluate(() => !document.fullscreenElement));
  await p.locator("#scroll").evaluate((sc) => (sc.scrollTop = 120));
  await swipe(0, 100);
  assert.equal(await p.textContent('[data-act="goto"]'), "2 / 102");
  await p.locator("#scroll").evaluate((sc) => (sc.scrollTop = 0));
  await swipe(0, 150);
  await p.getByText("1 / 102", { exact: true }).waitFor({ state: "attached" });
  assert(await p.isHidden(".reader header"));
  await click("collapse");
  assert(await p.isVisible(".reader header"));
  await swipe(160, 0);
  await p.getByText("12 / 102").waitFor();
  await click("back");
  await p.getByText("8 / 102").waitFor();
  await click("tray:2");
  await click("jump:0");
  await p.getByText("12 / 102").waitFor();
  await p.setViewportSize({ width: 390, height: 844 });
  await click("home");
  assert(await p.evaluate(() => document.body.scrollWidth <= innerWidth));
  console.log(
    "Reader, character update, pinned charges, journal and mobile library passed",
  );
} finally {
  await browser.close();
  await server.close();
}
