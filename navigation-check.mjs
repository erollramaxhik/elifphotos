import { chromium } from "playwright";
const browser = await chromium.launch({ channel: "chrome" });
try {
  for (const width of [1400, 390]) {
    const p = await browser.newPage({
      baseURL: process.env.TEST_URL || "http://127.0.0.1:3211",
      viewport: { width, height: 800 },
    });
    await p.route(/\/(about|contact)(\?|$)/, async (route) => {
      await new Promise((resolve) => setTimeout(resolve, 850));
      await route.continue();
    });
    await p.goto("/");
    await p.waitForSelector(".exposed");
    for (const name of ["About", "Contact"]) {
      if (width === 390) await p.click(".menu");
      await p.getByRole("link", { name, exact: true }).click();
      await p
        .locator(".routeLens")
        .getByText("Loading " + name)
        .waitFor({ timeout: 3000 });
      await p.waitForTimeout(330);
      await p.screenshot({ path: "data/" + width + name + ".jpg" });
      await p.locator("h1").filter({ hasText: name.toLowerCase() }).waitFor();
      await p.locator(".routeLens").waitFor({ state: "detached" });
      console.log(width, name, "passed");
    }
    await p.close();
  }
} finally {
  await browser.close();
}
