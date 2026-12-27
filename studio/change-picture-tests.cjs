const assert = require("node:assert/strict");
const { chromium } = require("playwright-core");
const { mkdtempSync, readFileSync, rmSync } = require("node:fs");
const os = require("node:os"), path = require("node:path");
const { pathToFileURL } = require("node:url");

(async () => {
  const b = await chromium.launch({ channel: "chrome" });
  const dir = mkdtempSync(path.join(os.tmpdir(), "mck-change-picture-"));
  try {
    const errors = [];
    const p = await b.newPage({ viewport: { width: 1360, height: 830 }, hasTouch: true });
    p.on("pageerror", (e) => errors.push(e.message));
    p.setDefaultTimeout(6500);
    const q = (s) => p.locator(s), v = (s) => p.evaluate(s);
    const c = (k) => q('[data-act="' + k + '"]').first().click();
    const object = (n) => q(".area .obj").nth(n);
    await p.goto(pathToFileURL(path.resolve("../Magic Class Kit.html")).href);
    await q(".area article").waitFor();
    await c("Projects"); await c("new");

    // Two original, different PNGs simulate classroom art imported from Finder.
    for (const [name, lit] of [["Cave Before", false], ["Cave With Light", true]]) {
      const png = await p.evaluate((lit) => {
        const a = document.createElement("canvas"); a.width = 160; a.height = 130;
        const ctx = a.getContext("2d");
        ctx.fillStyle = "#795950"; ctx.beginPath(); ctx.ellipse(80,88,78,58,0,Math.PI,0);
        ctx.lineTo(158,125);ctx.lineTo(2,125);ctx.fill();
        ctx.fillStyle = lit ? "#ffda63" : "#302940";
        ctx.beginPath();ctx.ellipse(83,105,35,45,0,Math.PI,0);
        ctx.lineTo(118,125);ctx.lineTo(48,125);ctx.fill();
        return a.toDataURL("image/png").split(",")[1];
      }, lit);
      const filename = name + ".png";
      await p.setInputFiles("#upload", { name:filename,mimeType:"image/png",buffer:Buffer.from(png,"base64") });
      await p.waitForFunction((name) => selected()?.name === name, filename);
    }
    const afterKey = await v("selected().asset");
    await p.keyboard.press("Backspace"); // The after art is in Uploads, not on the page.
    assert.equal(await v("page().items.length"),1);
    await p.evaluate(() => {
      const cave = page().items[0];
      Object.assign(cave,{x:575,y:125,w:290,h:245,layerName:"Cave"});
      page().items.push(piece("Bear",115,237,125,125,{asset:"paper-bear"}));
      page().items.push(piece("Gold star",760,16,105));
      sel = cave.id;
      render();
    });
    const beforeSrc = await object(0).locator(".art").getAttribute("src");
    await c("tab:Interact");
    await q(".right summary").filter({hasText:"Change picture"}).click();
    await c("face:afterAsset");
    await q("#faceQuery").fill("Cave With Light");
    await c("setFace:" + afterKey);
    await p.getByLabel("Change picture when").selectOption("drop");
    await p.getByLabel("Reveal after changing").selectOption({label:"Gold star"});
    await p.getByLabel("Reveal when").selectOption("next");
    const afterSrc = await p.evaluate((k) => src(k), afterKey);
    assert.notEqual(afterSrc,beforeSrc);
    await object(1).click();
    await q("[data-field=drag]").check();
    await q("[data-field=target]").selectOption(await v("page().items[0].id"));
    await q(".dropChoices summary").filter({hasText:"Drop feedback"}).click();
    await q("[data-field=consume]").check();
    async function dragTo(x,y) {
      const from = await object(1).boundingBox(), stage = await q(".area article").boundingBox();
      await p.mouse.move(from.x+from.width/2,from.y+from.height/2);
      await p.mouse.down();
      await p.mouse.move(stage.x+stage.width*x/960,stage.y+stage.height*y/540,{steps:12});
      await p.mouse.up();
    }
    const visibleArt = () => object(0).locator(".art").getAttribute("src");
    await c("previewMode");
    await object(0).tap();
    assert.equal(await visibleArt(),beforeSrc);
    assert.equal(await object(2).isVisible(),false);
    await dragTo(442,455);
    assert.equal(await visibleArt(),beforeSrc);
    assert.equal(await v("page().items[1].x"),115);
    assert.equal(await object(2).isVisible(),false);
    await dragTo(720,245);
    assert.equal(await visibleArt(),afterSrc);
    assert.equal(await object(1).isVisible(),false);
    assert.equal(await object(2).isVisible(),false);
    await object(0).tap(); assert(await object(2).isVisible());
    await c("reset");
    assert.equal(await visibleArt(),beforeSrc);
    assert(await object(1).isVisible());
    assert.equal(await object(2).isVisible(),false);
    await c("editMode");
    await c("play");
    await object(1).focus(); await p.keyboard.press("Enter");
    await object(0).focus(); await p.keyboard.press("Enter");
    assert.equal(await visibleArt(),afterSrc);
    assert.equal(await object(2).isVisible(),false);
    await object(0).focus(); await p.keyboard.press("Enter");
    assert(await object(2).isVisible());
    await c("exit");
    assert.equal(await visibleArt(),beforeSrc);
    await p.reload(); await q(".area article").waitFor();
    assert.equal(await v("page().items[0].afterAsset"),afterKey);

    async function exported(key) {
      await c("exportOptions");
      const pending = p.waitForEvent("download");
      await c(key);
      const dl = await pending, dest = path.join(dir, dl.suggestedFilename());
      await dl.saveAs(dest);
      return dest;
    }
    const file = await exported("export"), player = await exported("playFile");
    assert(JSON.parse(readFileSync(file,"utf8")).assets[afterKey]);
    const offline = await b.newPage({offline:true});
    offline.setDefaultTimeout(6500);
    offline.on("pageerror", (e) => errors.push(e.message));
    await offline.goto(pathToFileURL(player).href);
    const playable = offline.locator(".area .obj");
    await playable.nth(1).focus(); await offline.keyboard.press("Enter");
    await playable.nth(0).focus(); await offline.keyboard.press("Enter");
    assert.equal(await playable.nth(0).locator(".art").getAttribute("src"),afterSrc);
    assert.equal(await playable.nth(2).isVisible(),false);
    await playable.nth(0).click();
    assert(await playable.nth(2).isVisible());

    const imported = await b.newPage();
    imported.setDefaultTimeout(6500);
    imported.on("pageerror", (e) => errors.push(e.message));
    await imported.goto(p.url());
    await imported.locator(".area article").waitFor();
    await imported.locator('[data-act="Projects"]').first().click();
    await imported.setInputFiles("#importer",file);
    await imported.waitForFunction('document.querySelector("#toast").textContent.includes("Imported")');
    const remapped = await imported.evaluate("page().items[0].afterAsset");
    assert(remapped && await imported.evaluate((k)=>!!library.assets[k],remapped));
    const opened = imported.locator(".area .obj");
    await opened.nth(0).click();
    await imported.locator('[data-act="tab:Interact"]').first().click();
    await imported.getByLabel("Change picture when").selectOption("tap");
    await imported.getByLabel("Reveal when").selectOption("immediate");
    await imported.locator('[data-act="play"]').first().click();
    await opened.nth(0).click();
    assert.equal(await opened.nth(0).locator(".art").getAttribute("src"),afterSrc);
    assert(await opened.nth(2).isVisible());
    assert.deepEqual(errors,[]);
    console.log("Imported cave artwork, wrong/correct drops, separate tap reveal, reset, keyboard, tap trigger, save/reopen, import and offline export passed.");
  } finally {
    await b.close();
    rmSync(dir,{recursive:true,force:true});
  }
})().catch((e) => { console.error(e); process.exitCode=1; });
