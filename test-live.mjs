import { chromium, webkit } from "playwright";
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH,
});
const email = "test-" + crypto.randomUUID() + "@example.com",
  password = crypto.randomUUID();
console.log(email);
let p, w;
const click = (a) =>
  p
    .locator('[data-act="' + a + '"]')
    .first()
    .click();
async function enter(browser, signup) {
  p = await browser.newPage({
    viewport: { width: 820, height: 1180 },
    hasTouch: true,
  });
  p.setDefaultTimeout(150000);
  await p.addInitScript(() => {
    window.sawProgress = false;
    new MutationObserver(() => {
      const meter = document.querySelector("progress");
      if (meter?.value > 0 && meter.value < meter.max)
        window.sawProgress = true;
    }).observe(document, {
      attributes: true,
      subtree: true,
      attributeFilter: ["value"],
    });
  });
  p.on("pageerror", (e) => console.log(e.message));
  p.on("response", async (r) => {
    if (r.url().includes("api/tome") || r.url().includes("storage."))
      console.log(r.request().method(), new URL(r.url()).hostname, r.status());
  });
  await p.goto("https://solo-tome.vercel.app/");
  if (signup) await p.click(".login .ghost");
  await p.fill("[name=email]", email);
  await p.fill("[name=password]", password);
  await p.click("form .primary");
  await p.waitForSelector(".library-tabs");
}
try {
  await enter(browser, true);
  const doc = await browser.newPage();
  await doc.setContent("<h1>Solo Tome test</h1>");
  const raw = await doc.pdf();
  const index = raw.lastIndexOf("startxref");
  const buffer = Buffer.concat([
    raw.subarray(0, index),
    Buffer.alloc((process.env.LARGE_PDF ? 44540736 : 1000000) - raw.length, 32),
    raw.subarray(index),
  ]);
  await click("tab:Adventures");
  await click("new");
  await p.fill("[name=title]", "Test adventure");
  await p.setInputFiles("[name=book]", {
    name: "test.pdf",
    mimeType: "application/pdf",
    buffer,
  });
  await p.click("form .primary");
  await click("read");
  await click("readBlank");
  await p.getByRole("dialog", { name: "Reader tour" })
    .getByRole("button", { name: "Skip" }).click();
  console.log(
    "Intermediate upload progress",
    await p.evaluate(() => window.sawProgress),
  );
  await click("tray:0");
  await click("setup");
  await p.fill("[name=name]", "Test hero");
  await p.fill("[name=level]", "4");
  await p.click("dialog form .primary");
  await click("dec:hp");
  await p.getByText("Synced · Refresh").waitFor();
  const first = p;
  w = await (process.env.USE_CHROME ? chromium : webkit).launch({
    timeout: 12000,
    executablePath: process.env.USE_CHROME
      ? process.env.CHROME_PATH
      : process.env.WEBKIT_PATH,
  });
  await enter(w, false);
  await p.locator(".hero-name").getByText("Level 4").waitFor();
  await click("read");
  await p.getByRole("dialog", { name: "Reader tour" })
    .getByRole("button", { name: "Skip" }).click();
  console.log(
    "Intermediate download progress",
    await p.evaluate(() => window.sawProgress),
  );
  await p.getByText("9/10 HP").waitFor();
  await click("tray:0");
  await click("dec:hp");
  await p.getByText("Synced · Refresh").waitFor();
  await click("close");
  await click("home");
  await p.locator('[data-act^="start:"]').first().click();
  await p.selectOption("select[name=character]", { index: 1 });
  await p.click("dialog form .primary");
  await p.getByText("10/10 HP").waitFor();
  await click("home");
  await click("tab:Playthroughs");
  await p
    .locator(".saved")
    .filter({ hasText: "Playthrough 1" })
    .getByText("Continue")
    .click();
  await p.getByText("8/10 HP").waitFor();
  await click("home");
  await p.getByText("Synced · Refresh").waitFor();
  await click("logout");
  await p.waitForSelector(".login");
  p = first;
  await p.click("#sync");
  await click("read");
  await p.getByText("8/10 HP").waitFor();
  console.log("PASS");
} catch (e) {
  console.log(
    e.message.slice(0, 210),
    await p
      .locator("body")
      .innerText()
      .catch(() => ""),
  );
  process.exitCode = 1;
} finally {
  await w?.close();
  await browser.close();
}
