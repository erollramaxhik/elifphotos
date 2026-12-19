import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({ channel: "chrome" });
try {
  for (const width of [1440, 390]) {
    const p = await browser.newPage({
      baseURL: process.env.TEST_URL || "http://127.0.0.1:3211",
      viewport: { width, height: 850 },
    });
    p.setDefaultTimeout(10000);
    p.on("pageerror", console.error);
    p.on("console", (m) => {
      if (m.type() === "error") console.error(m.text());
    });
    p.on("requestfailed", (r) => {
      if (r.failure()?.errorText !== "net::ERR_ABORTED")
        console.log(r.failure());
    });
    let release;
    const gate = new Promise((resolve) => {
      release = resolve;
    });
    await p.route("**/t*.webp", async (r) => {
      await gate;
      await r.continue();
    });
    await p.goto("/explore", { waitUntil: "domcontentloaded" });
    await p
      .locator(".previewFrame .iris")
      .first()
      .waitFor({ state: "attached" });
    const positions = () =>
      p
        .locator(".grid a")
        .evaluateAll((nodes) =>
          nodes.map((n) => [n.offsetLeft, n.offsetTop, n.offsetHeight]),
        );
    const before = await positions();
    await p.waitForTimeout(450);
    await p.screenshot({ path: "data/wait" + width + ".jpg" });
    release();
    await p.locator(".previewFrame.ready").first().waitFor();
    await p.waitForTimeout(900);
    assert.deepEqual(await positions(), before);
    await p.screenshot({ path: "data/explore" + width + ".jpg" });
    console.log(width, before.length, "positions stable");
    await p.goto("/collections");
    await p.locator(".grid .ready").first().waitFor();
    await p.route("**/collections/*", async (r) => {
      await new Promise((done) => setTimeout(done, 550));
      await r.continue();
    });
    await p.locator(".grid a").first().click();
    await p.locator(".routeLens").waitFor({ state: "attached" });
    await p.waitForURL("**/collections/*");
    await p.locator(".grid a").first().click();
    await p.waitForURL("**/photo/*");
    await p.locator(".viewer .exposed img").waitFor();
    await p.getByLabel("Next photograph").click();
    await p.waitForURL("**/photo/7");
    await p.locator(".viewer .exposed img").waitFor();
    console.log(width, "collection navigation passed");
    await p.close();
  }
} finally {
  await browser.close();
}
