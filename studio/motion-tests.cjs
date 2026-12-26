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
    await c("tab:Animate");
    for (let tab of ["Enter", "Exit", "Loop", "Emphasis"]) {
      await c("fxTab:" + tab);
      await ok(
        "document.querySelectorAll('[data-effect]').length===8&&[...document.querySelectorAll('.fxSample .art')].every(a=>a.getAnimations().length===1)",
      );
    }
    await c("anim:Bounce");
    await c("anim:Spin");
    await p.screenshot({ path: "/tmp/anim5.png" });
    await ok(
      "selected().tracks.length===2&&arrange(selected().tracks).total===900",
    );
    let fx =
      'node(selected()).getAnimations({subtree:true}).filter(a=>a.id==="kit")';
    await ok(fx + ".length===2");
    await c("timeline");
    await q(".timeObject [type=number]").last().fill("0.4");
    await c("timePreview");
    await ok(fx + ".every(a=>a.effect.getTiming().delay===400)");
    await ok(fx + ".length===2");
    await v(fx + ".forEach(a=>{a.pause();a.currentTime=660})");
    await ok(
      fx +
        '.every(a=>getComputedStyle(a.effect.target).transform!=="none"&&getComputedStyle(a.effect.target).transform!=="matrix(1, 0, 0, 1, 0, 0)")',
    );
    await c("editMode");
    await q("[data-timing=join]").selectOption("After");
    await q("[data-timing=delay]").fill("0.3");
    await q("[data-timing=delay]").blur();
    await ok("arrange(selected().tracks).total===2100");
    await c("fxUp");
    await ok("selected().tracks[0].name==='Spin'");
    await c("fxDown");
    await c("fxTab:Exit");
    await c("anim:Fade out");
    await ok("selected().tracks.length===3");
    await c("play");
    await ok(fx + ".length===3");
    await c("exit");
    await c("fxRemove");
    await c("fxSave");
    await c("saveFxName");
    await c("asset:Green apple");
    await c("tab:Animate");
    await c("applyFx:" + (await v("library.motionPresets[0].id")));
    await ok("selected().tracks.length===2");
    await c("draw");
    let box = await q(".area article").boundingBox();
    let move = (x, y) =>
      p.mouse.move(
        box.x + (x * box.width) / 960,
        box.y + (y * box.height) / 540,
        { steps: 12 },
      );
    await move(480, 270);
    await p.mouse.down();
    await move(675, 220);
    await p.mouse.up();
    await ok("selected().tracks.length===3&&!!selected().path");
    await c("editRoute");
    await ok('!!$(".routeOverlay circle")');
    await c("test");
    await ok(fx + ".length===3");
    await c("previewMode");
    await ok(fx + ".length===3");
    await c("editMode");
    let dl = p.waitForEvent("download");
    await c("exportOptions");
    await c("export");
    let file = await (await dl).path();
    await c("Projects");
    await p.setInputFiles("#importer", file);
    await p.waitForFunction("library.projects.length===2");
    await ok("selected().tracks.length===3&&!!selected().path");
    await c("tab:Animate");
    await c("tileToggle");
    await ok('!$(".fxSample .art").getAnimations().length');
    await c("Projects");
    await c("new");
    await c("text");
    await q("textarea").blur();
    await c("tab:Animate");
    await ok("!!$('.fxSample .txt')");
    await c("fxTab:Emphasis");
    await c("anim:Pulse");
    await c("anim:Wiggle");
    await q("[data-field=loop]").check();
    await c("previewMode");
    await ok(fx + ".every(a=>a.effect.getTiming().iterations===Infinity)");
    await c("editMode");
    await c("tab:Interact");
    await q("[data-field=click]").selectOption("Animate");
    await c("tab:Animate");
    await q("#fxStart").selectOption("manual");
    await c("previewMode");
    await ok(fx + ".length===0");
    await q(".area .obj").click();
    await ok(fx + ".length===2");
    await c("editMode");
    await c("settings");
    await c("dupPage");
    await q("#transition").selectOption("Match");
    await c("page:0");
    await c("previewMode");
    await c("page:1");
    await ok('$(".area .obj").getAnimations().length===1');
    assert.equal(errors.length, 0);
  } finally {
    await b.close();
  }
})();
