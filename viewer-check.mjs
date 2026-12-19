import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({ channel: "chrome" });
try {
  for (const width of [1440, 390]) {
    const p = await browser.newPage({
      baseURL: process.env.TEST_URL || "http://127.0.0.1:3211",
      viewport: { width, height: 844 },
      hasTouch: width === 390,
    });
    p.setDefaultTimeout(9000);
    p.on("pageerror", console.error);
    p.on("console", (m) => {
      if (m.type() === "error") console.error(m.text());
    });
    p.on("requestfailed", (r) => {
      if (r.failure()?.errorText !== "net::ERR_ABORTED")
        console.log(r.failure());
    });
    const requests = [];
    p.on("request", (r) => {
      if (r.url().includes("/media/")) requests.push(r.url());
    });
    await p.goto("/");
    const scene = p.locator(".exposed .scene");
    if (await p.locator(".hero").count()) {
      const url = await scene.evaluate((el) => el.currentSrc);
      if (url.includes("/media/")) {
        assert.match(url, /\?preview=(1|stage)$/);
        assert(requests.every((u) => u.includes("?preview=")));
      }
    }
    await p.goto("/explore");
    await p.locator(".grid a").first().click();
    const image = p.locator(".viewer .exposed img");
    await image.waitFor();
    assert(
      !(await image.evaluate((el) => el.currentSrc)).includes("?preview="),
    );
    const tap = async (el) => (width === 390 ? el.tap() : el.click());
    await tap(image);
    assert.equal(
      await image.evaluate((el) => getComputedStyle(el).cursor),
      "default",
    );
    assert.equal(await p.locator(".viewer .zoom").count(), 0);
    await tap(p.getByLabel("Fullscreen", { exact: true }));
    const exit = p.getByLabel("Exit fullscreen", { exact: true });
    await exit.waitFor();
    await tap(image);
    await p.locator(".viewer .zoom").waitFor();
    await tap(exit);
    await p.getByLabel("Fullscreen", { exact: true }).waitFor();
    await tap(image);
    assert.equal(await p.locator(".viewer .zoom").count(), 0);
    assert(
      await p
        .locator(".viewer")
        .evaluate(
          (v) =>
            v.scrollWidth === v.clientWidth &&
            v.scrollHeight === v.clientHeight,
        ),
    );
    await p.screenshot({ path: "data/fitted-" + width + ".jpg" });
    console.log(width, "fit, expand, zoom, exit, reset passed");
    await p.close();
  }
} finally {
  await browser.close();
}
