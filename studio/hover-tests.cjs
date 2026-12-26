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
    await p.goto("file://" + process.cwd() + "/../Magic Class Kit.html");
    await q(".area article").waitFor();
    await c("Projects");
    await c("new");
    await c("asset:Red apple");
    await c("tab:Animate");
    await c("fxTab:Loop");
    await c("anim:Float");
    await c("fxSave");
    await c("saveFxName");
    await c("tab:Interact");
    await q("[data-field=hover]").check();
    await c("overEffect:Glow");
    await q("[data-field=overLoop]").check();
    await q("[data-field=tapEffect]").selectOption("Wiggle");
    await p.screenshot({ path: "/tmp/hover55.png" });
    await c("previewMode");
    let piece = q(".area .obj").first();
    await piece.hover();
    let fx =
      "(id)=>document.querySelector('.area .obj').getAnimations({subtree:true}).some(a=>a.id===id)";
    await ok("['over','kit'].every(" + fx + ")");
    await piece.click();
    await ok("['over','tap','kit'].every(" + fx + ")");
    await p.mouse.move(4, 4);
    await p.waitForTimeout(550);
    await ok("!(" + fx + ')("over")&&(' + fx + ')("kit")');
    await c("editMode");
    await q("[data-field=overEffect]").selectOption(
      await v("library.motionPresets[0].id"),
    );
    await q("[data-field=overDelay]").fill("0.3");
    await q("[data-field=overDelay]").blur();
    await c("play");
    await piece.hover();
    await p.mouse.move(5, 5);
    await p.waitForTimeout(400);
    await ok("!(" + fx + ')("over")');
    await piece.hover();
    await p.waitForTimeout(450);
    await ok("(" + fx + ')("over")');
    await c("exit");
    await c("asset:Gold star");
    let r = await q(".area article").boundingBox();
    async function move(x, y) {
      await p.mouse.move(
        r.x + (x * r.width) / 960,
        r.y + (y * r.height) / 540,
        { steps: 6 },
      );
    }
    await move(480, 270);
    await p.mouse.down();
    await move(780, 240);
    await p.mouse.up();
    await piece.click();
    await c("tab:Interact");
    let id = await v("page().items[1].id");
    await q("[data-field=overTarget]").selectOption(id);
    await q("[data-field=overReveal]").selectOption(id);
    await q("[data-field=overDelay]").fill("0");
    await q("[data-field=overDelay]").blur();
    await q("[data-field=drag]").check();
    await c("previewMode");
    await piece.hover();
    await ok(
      "!page().items[1].hidden&&node(page().items[1]).querySelector('.overLayer').getAnimations().length===1",
    );
    await p.mouse.down();
    await move(260, 260);
    await ok("page().items[1].hidden");
    await p.mouse.up();
    await c("reset");
    await ok("page().items[1].hidden");
    await c("editMode");
    let dl = p.waitForEvent("download");
    await c("exportOptions");
    await c("export");
    let f = await (await dl).path();
    await c("Projects");
    await p.setInputFiles("#importer", f);
    await p.waitForFunction("library.projects.length===3");
    await ok(
      'page().items[0].overPreset.tracks.length===1&&page().items[0].tapEffect==="Wiggle"',
    );
    assert.equal(errors.length, 0);
  } finally {
    await b.close();
  }
})();
