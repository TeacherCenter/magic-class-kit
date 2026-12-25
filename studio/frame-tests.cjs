const { chromium } = require("playwright-core"),
  assert = require("node:assert/strict");
(async () => {
  let b = await chromium.launch({ channel: "chrome" }),
    errors = [];
  try {
    let p = await b.newPage({ viewport: { width: 1360, height: 820 } });
    p.on("pageerror", (e) => {
      errors.push(e);
      console.log(e.message);
    });
    p.setDefaultTimeout(4500);
    let q = (x) => p.locator(x),
      c = (k) =>
        q('[data-act="' + k + '"]')
          .first()
          .click(),
      v = (s) => p.evaluate(s),
      ok = async (s) => {
        assert.ok(await v(s), s);
        console.log("ok", s);
      };
    await p.goto(
      process.argv[2] || "file://" + process.cwd() + "/../Magic Class Kit.html",
    );
    await q(".area article").waitFor();
    if (!(await q("dialog").isVisible())) await c("Projects");
    await c("new");
    await c("Frames");
    await ok('document.querySelectorAll(".frameTile").length===48');
    await c("frameShape:Heart");
    await q("[data-field=frameFill]").check();
    await q("[data-field=frameColor]").fill("#aadbee");
    await ok('selected().frameFill&&selected().frameColor==="#aadbee"');
    await p.screenshot({ path: "/tmp/frames9.png" });
    await c("Graphics");
    await q('[data-act="asset:paper-fox"]').dragTo(q(".area .chosen"));
    await ok(
      'selected().asset==="paper-fox"&&page().items.length===1&&selected().mask==="Heart"',
    );
    await c("switchArt:sticker-fox");
    await ok('selected().asset==="sticker-fox"');
    await q(".area .chosen").dblclick();
    await q("#photoZoom").fill("1.6");
    let r = await q("#cropPreview").boundingBox();
    await p.mouse.move(r.x + r.width / 2, r.y + r.height / 2);
    await p.mouse.down();
    await p.mouse.move(r.x + r.width * 0.6, r.y + r.height * 0.55, {
      steps: 8,
    });
    await p.mouse.up();
    await p.screenshot({ path: "/tmp/reposition9.png" });
    await c("savePhoto");
    await ok("selected().photoZoom===1.6&&selected().photoX<0.45");
    await c("tab:Interact");
    await q("[data-field=drag]").check();
    await c("tab:Design");
    await c("applyMask");
    await c("frameShape:Circle");
    await ok(
      'selected().drag&&selected().mask==="Circle"&&page().items.length===1',
    );
    await c("Graphics");
    await c("series:sticker");
    await v(
      'Promise.all(Array.from(document.querySelectorAll("#seriesCards img"),i=>i.decode()))',
    );
    await p.screenshot({ path: "/tmp/graphics9.png" });
    await c("previewMode");
    await ok('!!$(".area .maskWindow img")');
    await c("editMode");
    await c("movePhoto");
    await c("fitPhoto");
    await c("savePhoto");
    await c("swapImage");
    await q("#swapQuery").fill("Meadow");
    await q("#swapGrid button").first().click();
    await ok(
      'selected().asset==="Meadow"&&selected().drag&&selected().mask==="Circle"',
    );
    await c("Frames");
    await c("frameShape:A");
    await ok('selected().mask==="A"&&page().items.length===2');
    await c("swapImage");
    await q("#swapQuery").fill("rainbow");
    await q("#swapGrid button").first().click();
    await c("play");
    await ok('document.querySelectorAll(".area .maskWindow").length===2');
    await c("exit");
    await c("unmask");
    await ok("!selected().mask&&!!selected().asset");
    await c("undo");
    await ok('selected().mask==="A"');
    await c("emptyMask");
    await ok('selected().mask==="A"&&!selected().asset');
    await c("undo");
    await c("drawMask");
    r = await q("#maskSketch").boundingBox();
    await p.mouse.move(r.x + 50, r.y + 30);
    await p.mouse.down();
    for (let [x, y] of [
      [0.91, 0.2],
      [0.8, 0.91],
      [0.4, 0.6],
      [0.12, 0.9],
    ])
      await p.mouse.move(r.x + r.width * x, r.y + r.height * y, { steps: 5 });
    await p.mouse.up();
    await c("useSketch");
    await ok('selected().mask==="Drawn"');
    const backup = await v("projectFile().text()");
    await q("#importer").setInputFiles({
      name: "frame.magic.json",
      mimeType: "application/json",
      buffer: Buffer.from(backup),
    });
    await p.waitForFunction("library.projects.length===3");
    await ok(
      'page().items[0].asset==="Meadow"&&page().items[1].mask==="A"&&selected().maskPoints.length>10',
    );
    assert.deepEqual(errors, []);
  } finally {
    await b.close();
  }
})();
