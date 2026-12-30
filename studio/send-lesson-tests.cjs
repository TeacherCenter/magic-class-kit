"use strict";
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { pathToFileURL } = require("node:url");
const { chromium, webkit, devices } = require("playwright-core");

(async () => {
  const safari = process.env.MCK_WEBKIT;
  const browser = safari
    ? await webkit.launch({ executablePath: safari })
    : await chromium.launch({ channel: "chrome" });
  const url = pathToFileURL(path.join(__dirname, "..", "Magic Class Kit.html")).href;
  const selector = (p, a) => p.locator(`[data-act="${a}"]`);
  try {
    const context = await browser.newContext(safari ? devices["iPad Pro 11"] : { viewport: { width: 1280, height: 800 } });
    const page = await context.newPage();
    const errors = [], traffic = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("request", (r) => { if (/^https?:/.test(r.url())) traffic.push(r.url()); });
    page.setDefaultTimeout(10000);
    await page.addInitScript(() => {
      window.lessonShareMode = "native";
      window.shares = [];
      Object.defineProperties(navigator, {
        canShare: { configurable: true, value: ({ files }) => window.lessonShareMode !== "download" && files?.length === 1 },
        share: { configurable: true, value: async ({ files, ...rest }) => {
          window.shares.push({ filename: files[0].name, type: files[0].type, text: await files[0].text(), rest });
          if (window.lessonShareMode === "cancel") throw new DOMException("Canceled", "AbortError");
          if (window.lessonShareMode === "blocked") throw new DOMException("Not allowed", "NotAllowedError");
        }},
      });
    });
    await page.goto(url);
    await page.locator("#title").waitFor();
    await page.evaluate(() => {
      commit(() => { project.name = "Monday / Apples"; });
      library.desks[project.id] = { versions: [{ p: { name: "PRIVATE HISTORY" }, date: 123 }] };
      library.projects.push({ ...fresh(), name: "UNRELATED LESSON" });
      library.assets["UNRELATED ART"] = "data:image/png;base64,QUJD";
    });
    const before = await page.evaluate(() => JSON.stringify(project));
    const send = page.locator("header [data-act=sendLesson]");
    await send.click();
    await page.waitForFunction(() => window.shares.length === 1 && !sharingLesson);
    const first = await page.evaluate(() => window.shares[0]);
    assert.equal(first.type, "application/json");
    assert.equal(first.filename, "Monday - Apples.magic.json");
    assert.deepEqual(first.rest, {});
    assert.equal(JSON.stringify(JSON.parse(first.text).project), before);
    assert.deepEqual(Object.keys(JSON.parse(first.text)).sort(), ["assets", "media", "project"]);
    assert.ok(!/PRIVATE HISTORY|UNRELATED LESSON|UNRELATED ART/.test(first.text));

    let downloads = 0;
    page.on("download", () => downloads++);
    await page.evaluate(() => { window.lessonShareMode = "cancel"; });
    await send.click();
    await page.waitForFunction(() => window.shares.length === 2 && !sharingLesson);
    assert.equal(downloads, 0);
    assert.equal(await page.locator("dialog").evaluate((d) => d.open), false);

    await page.evaluate(() => { window.lessonShareMode = "blocked"; });
    await send.click();
    await page.locator("#downloadLessonCopy").waitFor();
    assert.equal(downloads, 0);
    const [retry] = await Promise.all([
      page.waitForEvent("download"), page.getByRole("button", {name:"Download lesson copy"}).click(),
    ]);
    assert.equal(retry.suggestedFilename(), first.filename);

    await page.evaluate(() => { window.lessonShareMode = "download"; });
    await selector(page, "exportOptions").click();
    const [file] = await Promise.all([
      page.waitForEvent("download"), page.getByRole("button", {name:"Send lesson to another device"}).click(),
    ]);
    assert.equal(file.suggestedFilename(), first.filename);
    const actual = fs.readFileSync(await file.path(), "utf8");
    assert.equal(actual, first.text);
    assert.equal(await page.evaluate(() => JSON.stringify(project)), before);

    // Import a copy into the same library as the existing activity. It must
    // get a fresh project ID; neither the source nor other projects may change.
    const list = await page.evaluate(() => JSON.stringify(library.projects));
    await page.locator("#importer").setInputFiles({ name: first.filename, mimeType: first.type, buffer: Buffer.from(actual) });
    const original = JSON.parse(before);
    await page.waitForFunction((id) => project.id !== id && project.name === "Monday / Apples", original.id);
    const result = await page.evaluate(() => ({ newCopy: project, oldProjects: library.projects.slice(0, -1) }));
    assert.equal(JSON.stringify(result.oldProjects), list);
    assert.deepEqual({ ...result.newCopy, id: original.id }, original);
    assert.deepEqual(errors, []);
    assert.deepEqual(traffic, []);
    console.log("Passed: native share handoff (stubbed), cancellation, download fallback, one-project scope, import as new copy and no network.");
  } finally { await browser.close(); }
})().catch((error) => { console.error(error); process.exitCode = 1; });
