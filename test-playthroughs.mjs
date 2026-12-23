import { chromium, webkit } from "playwright";
import { createServer } from "vite";
import assert from "node:assert/strict";
import { fresh } from "./character.js";
const server = await createServer({
  server: { host: "127.0.0.1", port: 5268 },
});
await server.listen();
const browser = await (process.env.WEBKIT_PATH ? webkit : chromium).launch({
  executablePath: process.env.WEBKIT_PATH || process.env.CHROME_PATH,
});
try {
  const p = await browser.newPage({ viewport: { width: 820, height: 1180 } });
  p.setDefaultTimeout(18000);
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  const click = (a) =>
    p
      .locator('[data-act="' + a + '"]')
      .first()
      .click();
  const submit = () => p.click("dialog form .primary");
  const state = () =>
    p.evaluate(() => JSON.parse(localStorage.getItem("tome-v1")));
  const legacy = {
    ...fresh("The Wolves of Langston"),
    name: "River",
    level: 3,
    hp: 7,
    started: true,
    notes: [{ kind: "Note", title: "Original", loc: { page: 8, z: 1 } }],
  };
  legacy.pos[0].page = 8;
  await p.addInitScript(
    (d) => {
      if (!localStorage.getItem("tome-v1"))
        localStorage.setItem("tome-v1", JSON.stringify(d));
    },
    { id: "sample", books: { sample: legacy } },
  );
  await p.goto(server.resolvedUrls.local[0]);
  await p.waitForSelector(".hero-name");
  assert.match(await p.innerText(".hero"), /River[\s\S]*Level 3/);
  await click("tab:Characters");
  await click("gear:sample");
  await click("gearItem:");
  await p.fill("[name=name]", "Wand");
  await p.fill("[name=max]", "3");
  await submit();
  await click("cancel");
  await click("hero");
  await p.fill("[name=name]", "Lake");
  await submit();
  await p.waitForSelector(".saved:nth-child(2)");
  await click("tab:Adventures");
  await click("start:sample");
  await p.selectOption("[name=character]", "sample");
  await p.fill("[name=label]", "New route");
  await submit();
  await p.waitForSelector(".reader");
  await click("tray:0");
  await click("dec:hp");
  await click("close");
  await click("home");
  await p.waitForSelector(".hero");
  const data = await state();
  assert.equal(data.books.sample.hp, 7);
  assert.equal(data.books[data.id].hp, 6);
  assert.equal(data.characters.sample.hp, 7);
  assert.equal(data.books[data.id].items[0].count, 3);
  assert.equal(data.books[data.id].notes.length, 0);
  assert.match(await p.innerText(".hero"), /Playthrough 2 · New route/);
  assert.equal(await p.locator(".hero").count(), 1);
  assert.doesNotMatch(
    await p.innerText("main"),
    /My adventures|Adventure tools/,
  );
  await p.screenshot({ path: "node_modules/library.png" });
  await click("tab:Adventures");
  await click("book:sample");
  await click("finish:" + data.id);
  await p.selectOption("[name=action]", "copy");
  await p.fill("[name=copyName]", "Variant");
  await submit();
  await click("journal:" + data.id);
  await click("cancel");
  assert.equal(Object.keys((await state()).characters).length, 3);
  await click("resume:sample");
  await p.getByText("8 / 102").waitFor();
  await click("home");
  await p.reload();
  await p.waitForSelector(".hero");
  assert.match(await p.innerText(".hero"), /Playthrough 1/);
  await p.setViewportSize({ width: 375, height: 812 });
  for (const screen of ["Home", "Adventures", "Playthroughs", "Characters"]) {
    await click("tab:" + screen);
    assert(
      await p.evaluate(() => document.body.scrollWidth <= innerWidth),
      screen,
    );
  }
  assert.deepEqual(errors, []);
  console.log(
    "Migration, library inventory, independent replay, completion and resume passed",
  );
} finally {
  await browser.close();
  await server.close();
}
