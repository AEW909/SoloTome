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
  const p = await browser.newPage({ viewport: { width: 1200, height: 800 } });
  p.setDefaultTimeout(25000);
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
  await p.screenshot({ path: "node_modules/preview.jpg" });
  await click("read");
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
  await swipe(-160, 0);
  await p.waitForSelector(".departing canvas");
  await p.waitForSelector(".departing", { state: "detached" });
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
  await swipe(0, -150);
  await p.getByText("2 / 102", { exact: true }).waitFor();
  assert.deepEqual(await p.locator(".reader header").boundingBox(), header);
  await p.waitForSelector(".departing canvas");
  await p.waitForSelector(".departing", { state: "detached" });
  await swipe(0, 150);
  await p.getByText("1 / 102", { exact: true }).waitFor();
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
