const assert = require("node:assert/strict");
const { chromium } = require("playwright-core");
const { mkdtempSync, rmSync } = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { pathToFileURL } = require("node:url");

(async () => {
  const b = await chromium.launch({ channel: "chrome" });
  const dir = mkdtempSync(path.join(os.tmpdir(), "mck-website-links-"));
  try {
    const context = await b.newContext({ viewport: { width: 1360, height: 830 }, hasTouch: true });
    const requests = [], errors = [];
    const first = "https://sorting.example.test/lesson?set=1&level=2";
    const second = "https://matching.example.test/game";
    await context.route("https://*.example.test/**", (route) => {
      requests.push(route.request().url());
      return route.fulfill({ contentType: "text/html", body: "<h1>Test destination</h1>" });
    });
    const p = await context.newPage();
    p.setDefaultTimeout(6500);
    context.on("page", (page) => page.on("pageerror", (e) => errors.push(e.message)));
    p.on("pageerror", (e) => errors.push(e.message));
    const q = (s) => p.locator(s), v = (s) => p.evaluate(s);
    const c = (k) => q('[data-act="' + k + '"]').first().click();
    const obj = (n) => q(".area .obj").nth(n);
    await p.goto(pathToFileURL(path.resolve("../Magic Class Kit.html")).href);
    await q(".area article").waitFor();
    await v(`openProject({...fresh(),name:"Website link test",pages:[{
      ...blank(),pageName:"Menu",items:[piece("Red apple",100,150,140),piece("Basket",430,150,140)]
    }]})`);
    async function link(i, url) {
      await obj(i).click();
      await c("tab:Interact");
      await q("[data-field=click]").selectOption("Open website");
      const input = p.getByLabel("Website address");
      await input.fill(url);
      await input.blur();
    }
    await link(0, first);
    await link(1, second);
    const input = p.getByLabel("Website address");
    await input.fill("not a website");
    await input.blur();
    assert.equal(await input.inputValue(), second);
    assert.match(await q("#toast").innerText(), /valid address/);
    await c("linkMap");
    assert.match(await q("#linkMap").innerText(), /Open website → sorting\.example\.test/);
    await q('#linkMap [data-act="dismiss"]').click();
    assert.deepEqual(requests, []);
    async function opens(action, url) {
      const pending = context.waitForEvent("page", { timeout: 6500 });
      await action();
      const popup = await pending;
      await popup.waitForURL(url, { timeout: 6500 });
      assert.equal(await popup.getByRole("heading").innerText(), "Test destination");
      assert.equal(await popup.evaluate("window.opener"), null);
      await popup.close();
    }
    await c("previewMode");
    assert.deepEqual(requests, []);
    await opens(() => obj(0).click(), first);
    assert.equal(await v("page().pageName"), "Menu");
    await c("editMode");
    await c("play");
    await opens(() => obj(1).tap(), second);
    await obj(0).focus();
    await opens(() => p.keyboard.press("Enter"), first);
    await c("exit");
    assert.deepEqual(requests, [first, second, first]);

    async function exported(key) {
      await c("exportOptions");
      const pending = p.waitForEvent("download");
      await c(key);
      const dl = await pending;
      const dest = path.join(dir, dl.suggestedFilename());
      await dl.saveAs(dest);
      return dest;
    }
    const file = await exported("export"), player = await exported("playFile");
    await c("Projects");
    await p.setInputFiles("#importer", file);
    await p.waitForFunction('document.querySelector("#toast").textContent.includes("Imported")');
    assert.equal(await v("project.pages[0].items[1].websiteUrl"), second);
    const exportedPage = await context.newPage();
    await exportedPage.goto(pathToFileURL(player).href);
    await opens(() => exportedPage.locator(".area .obj").nth(1).click(), second);
    assert.equal(await exportedPage.evaluate("page().pageName"), "Menu");

    await obj(0).click();
    await c("tab:Interact");
    await c("copyRules");
    await obj(1).click();
    await c("pasteRules");
    assert.equal(await v("selected().click"), "Open website");
    assert.equal(await p.getByLabel("Website address").inputValue(), first);
    await c("previewMode");
    await opens(() => obj(1).click(), first);
    await c("editMode");

    assert.deepEqual(errors, []);
    console.log("Two distinct HTTPS links, no automatic website loads, invalid-address handling, mouse/touch/keyboard, editable import, playable export, and copy/paste passed.");
  } finally {
    await b.close();
    rmSync(dir, {recursive:true, force:true});
  }
})().catch((e) => { console.error(e); process.exitCode = 1; });
