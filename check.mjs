import { chromium } from "playwright";
import fs from "node:fs";
import assert from "node:assert/strict";
const browser = await chromium.launch({ channel: "chrome" });
try {
  const baseURL = "http://127.0.0.1:3211";
  const p = await browser.newPage({
    baseURL,
    viewport: { width: 1440, height: 900 },
  });
  p.setDefaultTimeout(4500);
  p.on("pageerror", console.error);
  p.on("console", (m) => {
    if (m.type() === "error") console.error(m.text());
  });
  p.on("requestfailed", (r) => console.log(r.url(), r.failure()));
  const click = (name) => p.getByRole("button", { name, exact: true }).click();
  for (const [name, width, height] of [
    ["desktop", 1440, 900],
    ["mobile", 390, 844],
  ]) {
    await p.setViewportSize({ width, height });
    await p.goto("/");
    await p.waitForTimeout(1700);
    await p.screenshot({ path: name + ".jpg" });
    console.log(
      name,
      await p.evaluate(() => [
        document.documentElement.scrollWidth,
        performance.getEntriesByType("paint").map((e) => e.startTime),
      ]),
    );
    await click("Next");
    await p.getByText("Highlands", { exact: true }).first().waitFor();
  }
  await p.goto("/photo/0");
  await click("Save");
  await click("Like");
  await p.locator("[aria-label=Like][aria-pressed=true]").waitFor();
  await click("Like");
  await p.locator("[aria-label=Like][aria-pressed=false]").waitFor();
  await p.goto("/favorites");
  await p.getByText("Still Waters").waitFor();
  await p.goto("/admin");
  await p
    .locator("[name=password]")
    .fill(fs.readFileSync(".env.local", "utf8").trim().split("=")[1]);
  await click("Sign in");
  await p
    .locator("[name=images]")
    .setInputFiles({
      name: "test.jpg",
      mimeType: "image/jpeg",
      buffer: await (
        await import("sharp")
      )
        .default("desktop.jpg")
        .resize(20)
        .toBuffer(),
    });
  await click("Import photographs");
  const d = p.locator("details").filter({ hasText: "test.jpg" });
  await d.locator("summary").first().click();
  const url = await d.locator("img").first().getAttribute("src");
  assert.equal((await p.request.get(url)).status(), 200);
  await click("Sign out");
  await p.locator("[name=password]").waitFor();
  assert.equal((await p.request.get(url)).status(), 404);
  console.log("passed");
} finally {
  await browser.close();
}
