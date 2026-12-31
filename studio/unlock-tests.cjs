const assert = require("node:assert/strict");
const { chromium } = require("playwright-core");
const { mkdtempSync, rmSync } = require("node:fs");
const os = require("node:os"), path = require("node:path");
const { pathToFileURL } = require("node:url");

(async () => {
  const b = await chromium.launch({ channel: "chrome" });
  const dir = mkdtempSync(path.join(os.tmpdir(), "mck-unlock-"));
  try {
    const errors = [];
    const p = await b.newPage({ viewport: { width: 1360, height: 830 }, hasTouch: true });
    p.on("pageerror", (e) => errors.push(e.message));
    p.setDefaultTimeout(6500);
    const q = (s) => p.locator(s), v = (s) => p.evaluate(s);
    const c = (k) => q('[data-act="' + k + '"]').first().click();
    const lock = () => q(".area .obj:has(.unlockArt)");
    const state = () => lock().locator(".unlockArt").getAttribute("data-lock-state");
    const reward = () => q(".area .obj").first();
    const helper = 'document.querySelector(".area .unlockShackle")';
    const isHidden = "page().items[0].hidden";
    await p.goto(pathToFileURL(path.resolve("../Magic Class Kit.html")).href);
    await q(".area article").waitFor();

    await c("Projects"); await c("new"); await c("asset:Gold star");
    const art = await reward().boundingBox(), stage = await q(".area article").boundingBox();
    await p.mouse.move(art.x + art.width / 2, art.y + art.height / 2);
    await p.mouse.down();
    await p.mouse.move(stage.x + stage.width * 0.78, stage.y + stage.height * 0.45, {steps:9});
    await p.mouse.up();
    await c("Activities"); await c("preset:unlock");
    await p.getByLabel("Reveal after unlocking").selectOption({ label: "Gold star" });
    assert(await v(isHidden));
    await c("linkMap");
    assert.match(await q("#linkMap").innerText(), /Unlock, then reveal → Gold star/);
    await q('#linkMap [data-act="dismiss"]').click();

    await c("previewMode");
    assert.equal(await state(), "closed"); assert.equal(await reward().isVisible(), false);
    await lock().click();
    await v(`window.testMotion=${helper}.getAnimations()[0]; testMotion.pause(); testMotion.currentTime=180`);
    assert.notEqual(await v(`getComputedStyle(${helper}).transform`), "matrix(1, 0, 0, 1, 0, 0)");
    assert.equal(await state(), "closed"); assert.equal(await reward().isVisible(), false);
    await lock().click();
    assert(await v(`${helper}.getAnimations()[0]===testMotion`));
    await v("testMotion.play()");
    await p.waitForFunction('document.querySelector(".area .unlockArt").dataset.lockState==="open"');
    assert(await reward().isVisible());
    await lock().click(); assert.equal(await state(), "open");
    assert.equal(await v(`${helper}.getAnimations().length`), 0);
    await c("reset");
    assert.equal(await state(), "closed"); assert.equal(await reward().isVisible(), false);
    await lock().click();
    await v(`window.testMotion=${helper}.getAnimations()[0]; testMotion.pause()`);
    await c("reset");
    await v("testMotion.finish()");
    await p.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
    assert.equal(await state(), "closed"); assert.equal(await reward().isVisible(), false);
    await c("editMode");

    await c("play"); await lock().tap();
    await reward().waitFor({state:"visible"});
    await c("reset"); await lock().focus(); await p.keyboard.press("Enter");
    await reward().waitFor({state:"visible"});
    assert.match(await lock().getAttribute("aria-label"), /open$/);
    await c("exit");
    assert(await v(isHidden));
    await p.reload(); await q(".area article").waitFor();
    assert(await v(`page().items[1].unlockReveal===page().items[0].id && ${isHidden}`));

    async function exported(key) {
      await c("exportOptions");
      const pending = p.waitForEvent("download");
      await c(key);
      const dl = await pending, dest = path.join(dir, dl.suggestedFilename());
      await dl.saveAs(dest);
      return dest;
    }
    const file = await exported("export"), player = await exported("playFile");
    await c("Projects"); await p.setInputFiles("#importer", file);
    await p.waitForFunction('document.querySelector("#toast").textContent.includes("Imported")');
    assert(await v("page().items[1].unlockReveal===page().items[0].id"));
    const offline = await b.newPage({ offline:true, reducedMotion:"reduce" });
    offline.setDefaultTimeout(6500);
    offline.on("pageerror", (e) => errors.push(e.message));
    await offline.goto(pathToFileURL(player).href);
    const offlineLock = offline.locator(".area .obj:has(.unlockArt)");
    await offlineLock.click();
    assert.equal(await offlineLock.locator(".unlockArt").getAttribute("data-lock-state"), "open");
    assert(await offline.locator(".area .obj").first().isVisible());
    assert.equal(await offlineLock.locator(".unlockShackle").evaluate((el)=>el.getAnimations().length), 0);

    await reward().click();
    await p.keyboard.press("Backspace");
    assert(await v('page().items.length===1 && !page().items[0].unlockReveal'));
    await c("previewMode"); await lock().tap();
    await lock().locator('[data-lock-state="open"]').waitFor();

    // Finishing the small shackle animation must leave the SVG and its
    // longer tap-to-play Path in place, at their current position.
    await c("editMode");
    await v(`Object.assign(page().items[0], {
      tapPlay: true, path: [[0, 0], [105, 0]],
      tracks: [{ name: "Path", duration: 2000 }]
    })`);
    await c("previewMode");
    await lock().click();
    await v(`
      window.pathArt = document.querySelector(".area .unlockArt");
      window.pathMotion = pathArt.getAnimations().find(a => a.id === "kit");
      pathMotion.pause();
      pathMotion.currentTime = 900;
      window.pathTransform = getComputedStyle(pathArt).transform;
      ${helper}.getAnimations()[0].finish();
    `);
    await lock().locator('[data-lock-state="open"]').waitFor();
    assert(await v('document.querySelector(".area .unlockArt") === pathArt'),
      "opening the lock must not replace the animated SVG");
    assert(await v("pathArt.getAnimations().includes(pathMotion) && pathMotion.currentTime === 900"));
    assert.notEqual(await v("pathTransform"), "none");
    assert.equal(await v("getComputedStyle(pathArt).transform"), await v("pathTransform"));
    assert.equal(await v(`${helper}.getAnimations().length`), 0);
    await v("pathMotion.finish()");
    assert.equal(await v("pathMotion.currentTime"), 2000);

    assert.deepEqual(errors, []);
    console.log("Unlock motion, one-shot reveal, reset during motion, touch/keyboard, save/import, offline playback, reduced motion and removed target passed.");
  } finally {
    await b.close();
    rmSync(dir, {recursive:true, force:true});
  }
})().catch((e) => { console.error(e); process.exitCode = 1; });
