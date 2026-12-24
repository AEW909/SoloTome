import { chromium, webkit } from "playwright";
import { createServer } from "vite";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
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
  assert.equal(await p.locator("header [data-act=new]").count(), 0);
  await p
    .locator(".wrap > .row")
    .filter({ hasText: "Adventures" })
    .getByRole("button", { name: "Add adventure" })
    .waitFor();
  await click("start:sample");
  await p.selectOption("[name=character]", "sample");
  await p.fill("[name=label]", "New route");
  await submit();
  await p.waitForSelector(".reader");
  const tour = p.getByRole("dialog", { name: "Reader tour" });
  await tour.getByRole("checkbox", { name: "Don’t show this again" }).check();
  await tour.getByRole("button", { name: "Skip" }).click();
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
  assert.match(await p.innerText(".recent-runs"), /River[\s\S]*Page 8/);
  assert.doesNotMatch(
    await p.innerText("main"),
    /My adventures|Adventure tools/,
  );
  await p.screenshot({ path: "node_modules/library.png" });
  await click("tab:Adventures");
  await p.waitForFunction(() => {
    const cover = document.querySelector("[data-adventure-cover]");
    return cover && !cover.hidden && cover.naturalWidth > 0;
  });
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
  await click("hero:sample");
  for (const viewport of [
    { width: 820, height: 1180 },
    { width: 375, height: 812 },
  ]) {
    await p.setViewportSize(viewport);
    const dimensions = await p
      .locator('dialog input[name="level"]')
      .evaluate((input) => {
        const label = input.labels[0];
        const text = document.createRange();
        text.selectNodeContents(label.firstChild);
        return {
          gap:
            input.getBoundingClientRect().top -
            text.getBoundingClientRect().bottom,
          width: input.getBoundingClientRect().width,
        };
      });
    assert(
      dimensions.gap >= 4 && dimensions.width <= 88,
      JSON.stringify(dimensions),
    );
    assert(
      await p
        .locator("dialog")
        .evaluate((dialog) => dialog.scrollWidth <= dialog.clientWidth),
    );
  }
  await p.setInputFiles('dialog [name="avatar"]', "public/tome-192.png");
  await submit();
  await p.waitForSelector(".saved .avatar");
  assert.match(
    (await state()).characters.sample.avatar,
    /^data:image\/jpeg;base64,/,
  );
  await click("tab:Home");
  const avatar = (await state()).characters.sample.avatar;
  assert.equal(await p.locator(".hero .avatar").getAttribute("src"), avatar);
  assert.equal(
    await p.locator(".recent-runs .avatar").getAttribute("src"),
    avatar,
  );
  await click("tab:Playthroughs");
  assert.equal(await p.locator(".saved .avatar").count(), 2);
  await click("tab:Characters");
  await click("archiveHero:sample");
  await click("tab:Adventures");
  await click("renameBook:sample");
  await p.fill("dialog [name=title]", "Langston renamed");
  await p.setInputFiles('dialog [name="cover"]', "public/tome-192.png");
  await submit();
  await p.getByRole("heading", { name: "Langston renamed" }).waitFor();
  await p.waitForSelector(".adventure-card .custom-cover");
  await click("start:sample");
  assert.equal(
    await p.locator('dialog [name="character"] option[value="sample"]').count(),
    0,
  );
  await submit();
  await p.getByRole("heading", { name: "Set up your adventurer?" }).waitFor();
  await click("setupBlank");
  await p.fill('dialog [name="name"]', "Ash");
  await submit();
  await p.waitForSelector(".reader");
  const ash = await state();
  assert.equal(ash.books[ash.id].name, "Ash");
  await click("home");
  await click("tab:Playthroughs");
  await click("removeRun:" + ash.id);
  await p.getByRole("heading", { name: "Delete playthrough?" }).waitFor();
  await submit();
  await p.waitForFunction(
    (id) => !JSON.parse(localStorage.getItem("tome-v1")).books[id],
    ash.id,
  );
  assert((await state()).adventures.sample);
  assert.equal(
    (await state()).characters[ash.books[ash.id].characterId].name,
    "Ash",
  );
  const ashCharacter = ash.books[ash.id].characterId;
  await click("tab:Characters");
  await click("archiveHero:" + ashCharacter);
  await p.getByText("Archived", { exact: true }).click();
  await click("removeHero:" + ashCharacter);
  await p
    .getByRole("heading", { name: "Delete archived character?" })
    .waitFor();
  await submit();
  assert.equal((await state()).characters[ashCharacter], undefined);
  await click("tab:Adventures");
  await click("archiveBook:sample");
  await p.getByText("Archived", { exact: true }).click();
  await click("restoreBook:sample");
  await click("archiveBook:sample");
  await click("tab:Home");
  await p.getByRole("button", { name: "Import PDF" }).waitFor();
  assert.equal(await p.locator(".adventure-card").count(), 0);
  await p.getByRole("button", { name: "View archived adventures" }).click();
  await p.getByText("Archived", { exact: true }).click();
  await click("removeBook:sample");
  assert.match(await p.innerText("dialog"), /2 linked playthroughs/);
  await click("cancel");
  await click("removeBook:sample");
  await submit();
  const remaining = await state();
  assert.equal(Object.keys(remaining.books).length, 0);
  assert.equal(Object.keys(remaining.adventures).length, 0);
  assert.equal(remaining.characters.sample.archived, true);
  assert.equal(Object.keys(remaining.characters).length, 3);
  await click("tab:Home");
  await p.getByRole("heading", { name: "Begin your story" }).waitFor();
  assert.equal(
    await p.getByRole("button", { name: "View archived adventures" }).count(),
    0,
  );
  await p.getByRole("button", { name: "Import PDF" }).click();
  await p.fill('dialog [name="title"]', "Fresh import");
  await p.setInputFiles('dialog [name="book"]', {
    name: "adventure.pdf",
    mimeType: "application/pdf",
    buffer: await readFile(
      "Adventures/The Wolves of Langston v1.5 (tablet or computer).pdf",
    ),
  });
  await submit();
  await p
    .getByRole("heading", { name: "Fresh import" })
    .waitFor({ timeout: 60000 })
    .catch(async (error) => {
      const message = await p
        .locator("#progress")
        .textContent({ timeout: 1000 })
        .catch(() => "");
      if (message)
        throw Error("PDF import failed: " + message, { cause: error });
      throw error;
    });
  const imported = await state();
  const thumbnail = Object.values(imported.adventures)[0].thumbnail;
  assert.match(thumbnail, /^data:image\/jpeg;base64,/);
  assert(thumbnail.length <= 14500);
  await click("tab:Playthroughs");
  await p.waitForSelector(".adventure-card .custom-cover");
  await click("finish:" + imported.id);
  await submit();
  await click("tab:Home");
  await p.setViewportSize({ width: 375, height: 812 });
  const available = p.getByRole("heading", { name: "Available adventures" });
  await available.waitFor();
  await p.reload();
  await available.waitFor();
  const adventure = p
    .locator(".adventure-card")
    .filter({ hasText: "Fresh import" });
  await adventure.locator(".custom-cover").waitFor();
  assert(await p.evaluate(() => document.body.scrollWidth <= innerWidth));
  await p.getByRole("button", { name: "View journal" }).click();
  await p.getByRole("heading", { name: "Journal", exact: true }).waitFor();
  await click("cancel");
  await adventure.getByRole("button", { name: "New playthrough" }).click();
  await p.getByRole("heading", { name: "New playthrough" }).waitFor();
  assert.equal(
    await p.locator("dialog select[name=book]").inputValue(),
    imported.books[imported.id].adventureId,
  );
  await click("cancel");
  assert.deepEqual(errors, []);
  console.log(
    "Migration, library inventory, independent replay, completion and resume passed",
  );
} finally {
  await browser.close();
  await server.close();
}
