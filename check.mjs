import { chromium } from "playwright";
import fs from "node:fs";
import assert from "node:assert/strict";
const browser = await chromium.launch({ channel: "chrome" });
try {
  const baseURL = process.env.TEST_URL || "http://127.0.0.1:3211";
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
    assert.equal(await p.locator("footer").count(), 0);
    assert(
      await p.evaluate(
        () => document.documentElement.scrollHeight <= innerHeight,
      ),
    );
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
  await p.route("**/7.jpg", async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 1200));
    await route.continue();
  });
  await p.goto("/");
  await p.locator(".exposed .scene").waitFor();
  await click("Next");
  await p.locator(".hero > .focusing").waitFor();
  assert(await p.locator(".prior").isVisible());
  await p.waitForTimeout(420);
  await p.screenshot({ path: "data/loading.jpg" });
  await p.locator(".exposed .scene").waitFor();
  assert.equal(
    await p.locator(".exposed .scene").getAttribute("src"),
    "/7.jpg",
  );
  await p.unroute("**/7.jpg");
  await p.goto("/photo/0");
  await p.getByLabel("Next photograph").click();
  await p.waitForURL("**/photo/7");
  await p.locator(".viewer .exposed img").waitFor();
  await p.getByLabel("Previous photograph").click();
  await p.waitForURL("**/photo/0");
  await click("Save");
  await p.route("**/api/like", async (route) => {
    await new Promise((r) => setTimeout(r, 900));
    await route.continue();
  });
  await p.getByRole("button", { name: /^Like,/ }).click();
  await p
    .locator("[aria-label^=Like][aria-pressed=true][aria-busy=true]")
    .waitFor({ timeout: 500 });
  await p.locator("[aria-label^=Like][aria-busy=false]").waitFor();
  await p.unroute("**/api/like");
  await p.reload();
  assert.equal(
    await p.locator("[aria-label^=Like]").getAttribute("aria-pressed"),
    "true",
  );
  await p.getByRole("button", { name: /^Like,/ }).click();
  await p
    .locator("[aria-label^=Like][aria-pressed=false][aria-busy=false]")
    .waitFor();
  await p.route("**/api/like", (route) => route.fulfill({ status: 503 }));
  await p.getByRole("button", { name: /^Like,/ }).click();
  await p.locator(".likeError").waitFor();
  assert.equal(
    await p.locator("[aria-label^=Like]").getAttribute("aria-pressed"),
    "false",
  );
  await p.unroute("**/api/like");
  await p.goto("/favorites");
  await p.getByText("Still Waters").waitFor();
  await p.goto("/admin");
  const endpoint = "**/api/studio/login";
  await p.route(endpoint, async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 800));
    await route.continue();
  });
  await p.locator("[name=password]").fill("incorrect-test-value");
  const failed = p.waitForResponse(endpoint);
  await click("Sign in");
  await p.locator(".studioSpinner").waitFor();
  assert(await p.getByRole("button", { name: "Signing in…" }).isDisabled());
  await p.screenshot({ path: "data/login-mobile.jpg" });
  assert.equal((await failed).status(), 401);
  await p.locator(".gate .alert").waitFor();
  assert.equal(await p.locator("[name=password]").inputValue(), "");
  assert.equal(
    (await p.context().cookies()).some((c) => c.name === "session"),
    false,
  );
  await p.unroute(endpoint);
  const signedIn = p.waitForResponse(endpoint);
  await p
    .locator("[name=password]")
    .fill(
      process.env.ADMIN_PASSWORD ||
        fs.readFileSync(".env.local", "utf8").trim().split("=")[1],
    );
  await click("Sign in");
  assert.equal((await signedIn).status(), 200);

  await p.getByRole("button", { name: "Upload", exact: true }).waitFor();
  for (const [name, width, height] of [
    ["studio-mobile", 390, 844],
    ["studio-desktop", 1440, 900],
  ]) {
    await p.setViewportSize({ width, height });
    await p.waitForTimeout(300);
    assert(
      await p.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
    await p.screenshot({ path: "data/" + name + ".jpg" });
  }
  await click("Collections");
  await click("Settings");
  const timing = p.locator("[name=slideSeconds]");
  const look = p.locator("[name=heroLook]");
  await look.selectOption("Subtle");
  await timing.fill("8");
  await click("Save settings");
  await p.getByText("Settings saved").waitFor();
  await p.reload();
  await click("Settings");
  assert.equal(await timing.inputValue(), "8");
  assert.equal(await look.inputValue(), "Subtle");
  // Simulate an older Studio tab that predates the treatment selector.
  await look.evaluate((select) => select.remove());
  await timing.fill("2");
  await p.locator("[name=slideAuto]").check();
  await p.locator("[name=heroLabel]").fill("Begin");
  await p.locator("[name=heroTarget]").selectOption("play");
  await p.locator("[name=startLabel]").fill("Start show");
  await p.screenshot({ path: "data/slideshow-settings.jpg" });
  await click("Save settings");
  await p.getByText("Settings saved").waitFor();
  await p.reload();
  await click("Settings");
  assert.equal(await timing.inputValue(), "2");
  assert.equal(await look.inputValue(), "Subtle");
  const slides = await browser.newPage({
    baseURL,
    reducedMotion: "no-preference",
  });
  let releaseSlide;
  const gate = new Promise((resolve) => {
    releaseSlide = resolve;
  });
  let requests = 0;
  await slides.route("**/7.jpg", async (route) => {
    requests++;
    await gate;
    await route.continue();
  });
  await slides.goto("/", { waitUntil: "domcontentloaded" });
  await slides.getByText("Pause slideshow").waitFor({ timeout: 2000 });
  await slides.locator(".exposed .scene").waitFor();
  await slides.waitForTimeout(500);
  assert.equal(requests, 1);
  const queued = await slides.locator("[data-queued] img").elementHandle();
  await slides.waitForTimeout(1800);
  assert.equal(await slides.locator(".hero > .focusing").count(), 0);
  assert.equal(
    await slides.locator(".exposed .scene").getAttribute("src"),
    "/0.jpg",
  );
  releaseSlide();
  await slides
    .getByRole("heading", { name: "Highlands" })
    .waitFor({ timeout: 3500 });
  assert(await queued.evaluate((img) => img.matches(".exposed .scene")));
  assert.equal(requests, 1);
  await slides.getByText("Pause slideshow").click();
  await slides.unroute("**/7.jpg");
  await slides.getByTitle("Start show").waitFor();
  await slides.emulateMedia({ reducedMotion: "reduce" });
  await slides.reload();
  await slides.getByText("Begin").click();
  await slides.getByText("Pause slideshow").waitFor({ timeout: 2000 });
  await slides.close();
  await click("Collections");
  await click("Rename Architecture");
  await p.locator("[name=collection]").fill("Structures");
  await click("Save collection");
  await p.getByRole("button", { name: /Structures.*1 photographs/ }).click();
  await click("Edit White Space");
  assert.equal(await p.locator("[name=category]").inputValue(), "Structures");
  await click("Close");
  await click("Collections");
  await click("Rename Structures");
  await p.locator("[name=collection]").fill("Architecture");
  await click("Save collection");
  await p.getByRole("button", { name: "Rename Architecture" }).waitFor();
  await click("Library");
  await click("New collection");
  await p.locator("[name=collection]").fill("Night walks");
  await click("Save collection");
  await p.getByText("Collection created · Night walks").waitFor();
  await p.getByRole("button", { name: /Night walks.*0 photographs/ }).click();
  await click("Upload");
  assert.equal(
    await p.locator(".destination select").inputValue(),
    "Night walks",
  );
  await p.locator("[name=images]").setInputFiles({
    name: "test.jpg",
    mimeType: "image/jpeg",
    buffer: await (
      await import("sharp")
    )
      .default("desktop.jpg")
      .resize(20)
      .toBuffer(),
  });
  await p
    .locator("dialog")
    .getByRole("button", { name: "New collection" })
    .click();
  await p.locator("[name=collection]").fill("Film studies");
  await click("Create collection");
  await p.locator(".destination select").waitFor();
  assert.equal(
    await p.locator(".destination select").inputValue(),
    "Film studies",
  );
  await p.route("**/api/studio/upload", async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 1300));
    await route.continue();
  });
  await click("Import photographs");
  await p.locator(".uploadActions .studioSpinner").waitFor({ timeout: 500 });
  await p.screenshot({ path: "data/upload-desktop.jpg" });
  await p.setViewportSize({ width: 390, height: 844 });
  await p.screenshot({ path: "data/upload-mobile.jpg" });
  assert(
    await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
  );
  await p.setViewportSize({ width: 1440, height: 900 });
  await click("Edit test.jpg");
  assert.equal(await p.locator("[name=category]").inputValue(), "Film studies");
  const url = await p.locator("dialog img").getAttribute("src");
  assert.equal((await p.request.get(url)).status(), 200);
  await p.locator("[name=alt]").fill("Test image");
  await click("Save photograph");
  await p.locator("dialog").waitFor({ state: "hidden" });
  await click("Music");
  const wav = Buffer.alloc(16044);
  wav.write("RIFF");
  wav.writeUInt32LE(16036, 4);
  wav.write("WAVEfmt ", 8);
  wav.writeUInt32LE(16, 16);
  wav.writeUInt16LE(1, 20);
  wav.writeUInt16LE(1, 22);
  wav.writeUInt32LE(8000, 24);
  wav.writeUInt32LE(16000, 28);
  wav.writeUInt16LE(2, 32);
  wav.writeUInt16LE(16, 34);
  wav.write("data", 36);
  wav.writeUInt32LE(16000, 40);
  await p.locator("[name=song]").setInputFiles(
    process.env.TEST_MP4 || {
      name: "demo.wav",
      mimeType: "audio/wav",
      buffer: wav,
    },
  );
  await p.getByText(/Audio preview/).waitFor();
  if (process.env.TEST_MP4)
    assert.match(
      await p.locator(".musicPrefs [role=status]").innerText(),
      /\.m4a/,
    );
  await p.locator("[name=autoplay]").check();
  await click("Save music");
  await p.getByText("Music saved").waitFor();
  if (process.env.TEST_MP4) {
    const audio = await p.request.get("/soundtrack");
    assert.equal(audio.headers()["content-type"], "audio/mp4");
    const { format } = await (
      await import("music-metadata")
    ).parseBuffer(await audio.body());
    console.log("Extracted audio", format.codec, format.duration);
    assert.match(format.codec, /AAC/);
  }
  await p.screenshot({ path: "data/music.jpg" });
  assert.equal(
    (
      await p.request.get("/soundtrack", { headers: { Range: "bytes=0-43" } })
    ).status(),
    206,
  );
  const visitor = await browser.newPage({ baseURL });
  await visitor.goto("/");
  await visitor.waitForFunction(() =>
    document
      .querySelector(".sound button")
      ?.textContent.match(/Sound ready|Sound on/),
  );
  const play = visitor.getByRole("button", { name: "Play music" });
  if (await play.isVisible())
    await visitor.getByRole("button", { name: "Next", exact: true }).click();
  await visitor.getByRole("button", { name: "Pause music" }).click();
  await visitor.reload();
  await visitor.getByRole("button", { name: "Play music" }).waitFor();
  await visitor.close();
  await p.locator("[name=audio]").uncheck();
  await click("Save music");
  await p.waitForFunction(
    () => !document.querySelector("[name=audio]").checked,
  );
  await p.waitForTimeout(600);
  await p.reload();
  await click("Music");
  assert.equal(await p.locator("[name=audio]").isChecked(), false);
  await click("Sign out");
  await p.locator("[name=password]").waitFor();
  assert.equal((await p.request.get(url)).status(), 404);
  assert.equal((await p.request.get("/soundtrack")).status(), 404);
  console.log("passed");
} finally {
  await browser.close();
}
