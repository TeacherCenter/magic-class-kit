const assert = require("node:assert/strict");
const { chromium } = require("playwright-core");
const path = require("node:path");
const fs = require("node:fs");
const os = require("node:os");
const { pathToFileURL } = require("node:url");

(async () => {
  const b = await chromium.launch({ channel: "chrome" }), errors = [];
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "mck-page-link-"));
  try {
    const p = await b.newPage({ viewport: { width: 1360, height: 830 } });
    const q = (s) => p.locator(s), v = (s) => p.evaluate(s);
    const c = (k) => q('[data-act="' + k + '"]').first().click();
    const obj = (n) => q(".area .obj").nth(n);
    p.on("pageerror", (e) => errors.push(e.message));
    p.setDefaultTimeout(6500);
    await p.goto(pathToFileURL(path.resolve("../Magic Class Kit.html")).href);
    await q(".area article").waitFor();
    await v(`{
      const menu = {...blank(), pageName:"Activity menu", items:[
        piece("Red apple",100,150,140), piece("Basket",410,150,140),
        piece("Gold star",700,150,140)]};
      const sort = {...blank(), pageName:"Sorting", items:[piece("Gold star",100,150,140)]};
      const match = {...blank(), pageName:"Matching", items:[piece("Gold star",100,150,140)]};
      openProject({...fresh(),name:"Menu test",pages:[menu,sort,match]});
    }`);
    async function link(o, name) {
      await obj(o).click();
      await c("tab:Interact");
      await q("[data-field=click]").selectOption("Go to page");
      await p.getByLabel("Destination page").selectOption({ label: name });
    }
    await link(0, "Sorting");
    await link(1, "Matching");
    await obj(2).click();
    await q("[data-field=click]").selectOption("Next page");
    assert.equal(await p.getByLabel("Destination page").count(), 0);
    await c("page:1"); await link(0, "Activity menu");
    await c("page:2"); await link(0, "Activity menu");
    await c("page:0");
    await c("linkMap");
    assert.match(await q("#linkMap").innerText(), /Go to page → Matching/);
    await q('#linkMap [data-act="dismiss"]').click();
    await c("previewMode"); await obj(1).click();
    assert.equal(await v("page().pageName"), "Matching");
    await obj(0).click(); assert.equal(await v("page().pageName"), "Activity menu");
    await c("editMode");

    await c("pageOverview");
    const rename = p.getByLabel("Name page 3");
    await rename.fill("Picture matching"); await rename.blur();
    await c("earlier:2");
    await c("copyPage:1");
    const linkedId = await v("project.pages[0].items[1].pageTarget");
    assert.equal(await p.evaluate((id) => project.pages.filter((p) => p.linkId === id).length, linkedId), 1);
    await q('#sortStudio button[data-act="dismiss"]').last().click();
    await c("play");
    await obj(0).click(); assert.equal(await v("page().pageName"), "Sorting");
    await obj(0).click(); assert.equal(await v("page().pageName"), "Activity menu");
    await obj(1).click(); assert.equal(await v("page().pageName"), "Picture matching");
    await obj(0).click(); await obj(2).click();
    assert.equal(await v("page().pageName"), "Picture matching"); // old sequential action
    await c("exit");

    async function exported(key) {
      await c("exportOptions");
      const pending = p.waitForEvent("download");
      await c(key);
      const dl = await pending;
      const dest = path.join(dir, dl.suggestedFilename());
      await dl.saveAs(dest);
      return dest;
    }
    const file = await exported("export");
    const player = await exported("playFile");
    await c("Projects");
    await p.setInputFiles("#importer", file);
    await p.waitForFunction('document.querySelector("#toast").textContent.includes("Imported")');
    await c("page:0");
    assert.equal(await v("project.pages[0].items[1].pageTarget"), linkedId);
    await c("play"); await obj(1).click();
    assert.equal(await v("page().pageName"), "Picture matching"); await c("exit");
    const offline = await b.newPage({ offline: true });
    offline.on("pageerror", (e) => errors.push(e.message));
    offline.setDefaultTimeout(6500);
    await offline.goto(pathToFileURL(player).href);
    await offline.locator(".area .obj").nth(1).click();
    assert.equal(await offline.evaluate("page().pageName"), "Picture matching");
    await offline.locator(".area .obj").first().click();
    assert.equal(await offline.evaluate("page().pageName"), "Activity menu");

    await c("page:1");
    await c("settings");
    await c("delPage");
    await c("page:0"); await obj(1).click(); await c("tab:Interact");
    assert.match(await q(".right").innerText(), /The linked page was removed/);
    await c("previewMode"); await obj(1).click();
    assert.equal(await v("page().pageName"), "Activity menu");
    assert.match(await q("#toast").innerText(), /linked page is missing/i);
    await c("editMode");
    await p.getByLabel("Destination page").selectOption({ label: "Sorting" });
    await c("play"); await obj(1).click(); assert.equal(await v("page().pageName"), "Sorting");
    assert.deepEqual(errors, []);
    console.log("Two-way named page links, rename, reorder, duplicate, export/import, offline Present, deleted target, and repair passed.");
  } finally {
    await b.close();
    fs.rmSync(dir, { recursive: true, force: true });
  }
})().catch((e) => { console.error(e); process.exitCode = 1; });
