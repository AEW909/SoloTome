import { chromium, webkit } from "playwright";
import { createServer } from "vite";
const server = await createServer({
  server: { host: "127.0.0.1", port: 5208 },
});
await server.listen();
const browser = await (process.env.WEBKIT_PATH ? webkit : chromium).launch({
  executablePath: process.env.WEBKIT_PATH || process.env.CHROME_PATH,
});
try {
  const p = await browser.newPage({
    viewport: { width: 820, height: 1180 },
    deviceScaleFactor: 2,
    hasTouch: true,
  });
  p.on("pageerror", (e) => console.log(e.message));
  await p.goto(server.resolvedUrls.local[0]);
  await p.click("[data-act=read]");
  await p.click("[data-act=readBlank]");
  await p.getByRole("dialog", { name: "Reader tour" })
    .getByRole("button", { name: "Skip" }).click();
  await p.click("[data-act=goto]");
  await p.fill("[name=p]", "8");
  await p.click("form .primary");
  await p.waitForSelector("#paper a");
  console.log(
    await p.evaluate(async () => {
      const results = [];
      for (let i = 0; i < 4; i++) {
        await new Promise((done) => setTimeout(done, 450));
        for (const selector of ['#paper a[href="#"]', "[data-act=back]"]) {
          const old = document.querySelector("#paper");
          const start = performance.now();
          document.querySelector(selector).click();
          await new Promise((done, fail) => {
            function check() {
              if (performance.now() - start > 4000)
                return fail(Error("page timeout"));
              if (
                old !== document.querySelector("#paper") &&
                document.querySelector("#paper a")
              )
                return done();
              requestAnimationFrame(check);
            }
            requestAnimationFrame(check);
          });
          results.push(Math.round(performance.now() - start));
        }
      }
      return results;
    }),
  );
} finally {
  await browser.close();
  await server.close();
}
