import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({ channel: "chrome" });
try {
  for (const mobile of [false, true]) {
    const p = await browser.newPage({
      baseURL: process.env.TEST_URL || "http://127.0.0.1:3211",
      viewport: mobile
        ? { width: 390, height: 844 }
        : { width: 1440, height: 900 },
      hasTouch: mobile,
    });
    p.on("pageerror", console.error);
    p.on("requestfailed", (r) => {
      if (r.failure()?.errorText !== "net::ERR_ABORTED")
        console.log(r.failure());
    });
    await p.goto("/", { waitUntil: "domcontentloaded" });
    await p.waitForFunction(
      () =>
        document.querySelector(".musicHint") ||
        document.querySelector("audio")?.currentTime > 0,
    );
    await p.screenshot({ path: "data/audio-" + mobile + ".jpg" });
    const next = p.getByRole("button", { name: "Next", exact: true });
    if (await p.locator(".musicHint").isVisible()) {
      if (mobile) await next.tap();
      else await next.click();
    }
    await p.waitForFunction(
      () => document.querySelector("audio")?.currentTime > 0.2,
    );
    console.log(mobile ? "mobile" : "desktop", "playback confirmed");
    await p.getByLabel("Pause music").click();
    await next.click();
    assert(await p.locator("audio").evaluate((a) => a.paused));
    await p.reload();
    await p.locator(".exposed img").first().waitFor();
    await next.click();
    assert(await p.locator("audio").evaluate((a) => a.paused));
    console.log("mute persisted");
    await p.close();
  }
} finally {
  await browser.close();
}
