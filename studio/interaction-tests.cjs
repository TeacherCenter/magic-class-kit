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
    async function start(k) {
      await c("Projects");
      await c("new");
      await c("Activities");
      await c("preset:" + k);
    }
    async function drag(x, y, u, w) {
      let r = await q(".area article").boundingBox();
      await p.mouse.move(r.x + (x * r.width) / 960, r.y + (y * r.height) / 540);
      await p.mouse.down();
      await p.mouse.move(
        r.x + (u * r.width) / 960,
        r.y + (w * r.height) / 540,
        { steps: 8 },
      );
      await p.mouse.up();
    }
    await start("kit");
    await p.screenshot({ path: "/tmp/act4.png" });
    await c("previewMode");
    await drag(180, 280, 431, 452);
    await ok("page().items.length===4&&page().items[2].count===undefined");
    for (let i = 0; i < 5; i++) await drag(180, 280, 640, 310);
    await ok(
      'page().items.length===4&&page().items[2].count===5&&!page().items[1].hidden&&!!$(".confetti")',
    );
    await c("reset");
    await ok("page().items[1].hidden&&!page().items[2].count");
    await c("editMode");
    await c("saveKit");
    await c("storeKit");
    await c("Projects");
    await c("new");
    await c("Activities");
    await c("useKit:" + (await v("library.kits[0].id")));
    await ok(
      "page().items.length===4&&!!find(page().items[3].target)&&find(page().items[3].counter).reward===page().items[1].id",
    );
    await start("flip");
    await c("face:reverse");
    await c("setFace:Gold star");
    await c("previewMode");
    await q(".area .obj").first().click();
    await ok("page().items[0].flipped");
    await c("editMode");
    await c("play");
    await q(".area .obj").first().click();
    await ok("page().items[0].flipped");
    await c("exit");
    await start("scratch");
    await c("play");
    await drag(420, 270, 540, 270);
    await ok(
      '$(".area canvas").getContext("2d").getImageData(240,240,1,1).data[3]===0',
    );
    await c("reset");
    await ok(
      '$(".area canvas").getContext("2d").getImageData(240,240,1,1).data[3]===255',
    );
    await c("exit");
    for (let k of ["picker", "dice", "wheel"]) {
      await start(k);
      await c("previewMode");
      await q(".area .obj").first().click();
      await ok("page().items[0].answer||page().items[0].roll>=0");
      await c("editMode");
    }
    await start("zone");
    await drag(480, 270, 140, 140);
    await c("preset:zone");
    await drag(480, 270, 810, 380);
    await c("preset:clone");
    await q("[data-field=target]").selectOption(await v("page().items[0].id"));
    await q("[data-field=addTarget]").selectOption(
      await v("page().items[1].id"),
    );
    await c("play");
    await drag(480, 270, 800, 380);
    await drag(480, 270, 145, 145);
    await ok(
      "page().items.length===5&&page().items[3].x>640&&page().items[4].x<80&&page().items[2].x>300",
    );
    await c("reset");
    await ok("page().items.length===3");
    await c("exit");
    await p.evaluate(() => {
      window.showSaveFilePicker = async () => ({
        name: "local-test",
        createWritable: async () => ({
          write: async (b) => (window.backupText = await b.text()),
          close: async () => {},
        }),
      });
    });
    await c("Projects");
    await c("driveSave");
    await p.waitForFunction("window.backupText");
    await ok(
      "JSON.parse(backupText).project.pages[0].items[2].otherTargets.length===1",
    );
    let dl = p.waitForEvent("download");
    await c("exportOptions");
    await c("export");
    let file = await (await dl).path();
    await c("Projects");
    await c("driveOpen");
    await p.setInputFiles("#importer", file);
    await p.waitForFunction(
      'document.querySelector("#toast").textContent.includes("Imported")',
    );
    await ok("eligible(selected()).length===2&&selected().infinite");
    await c("previewMode");
    await drag(480, 270, 145, 145);
    await ok("page().items.length===4");
    await c("editMode");
    await start("hot");
    await q("[data-field=click]").selectOption("Celebrate");
    await c("previewMode");
    await q(".area .obj").first().click();
    await ok("!!$('.confetti')");
    await c("editMode");
    assert.equal(errors.length, 0);
  } finally {
    await b.close();
  }
})();
