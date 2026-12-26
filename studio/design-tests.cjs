const { chromium } = require("playwright-core"),
  assert = require("node:assert/strict");
(async () => {
  let b = await chromium.launch({ channel: "chrome", headless: true }),
    errors = [];
  try {
    let p = await b.newPage({ viewport: { width: 1280, height: 800 } });
    p.on("pageerror", (e) => {
      errors.push(e);
      console.log(e.message);
    });
    p.setDefaultTimeout(3000);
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
    let move = async (x, y) => {
      let a = await q(".area article").boundingBox();
      await p.mouse.move(
        a.x + (x * a.width) / 960,
        a.y + (y * a.height) / 540,
        { steps: 8 },
      );
    };
    let drag = async (...z) => {
      await move(...z);
      await p.mouse.down();
      await move(...z.slice(2));
      await p.mouse.up();
    };
    await c("tab:Design");
    const pickFile = p.waitForEvent("filechooser");
    await c("replace");
    await (await pickFile).setFiles("test-image.png");
    await p.waitForFunction('selected().name==="test-image.png"');
    await ok(
      "selected().snap&&selected().target===page().items[1].id&&selected().x===302",
    );
    await c("undo");
    await c("tab:Design");
    await c("crop");
    await drag(318, 245, 422, 344);
    await c("applyCrop");
    await p.waitForFunction("selected().w<110");
    await ok("selected().target===page().items[1].id&&selected().w>95");
    await c("undo");
    await q(".area .obj")
      .nth(3)
      .click({ modifiers: ["Shift"] });
    await ok("selection().length===2");
    await c("align:top");
    await ok("selection()[0].y===selection()[1].y");
    await c("group");
    await drag(157, 236, 240, 344);
    await ok("selection().every(a=>a.x>150&&a.group)");
    await c("duplicate");
    await ok(
      "page().items.length===8&&new Set(page().items.filter(a=>a.group).map(a=>a.group)).size===2",
    );
    await c("undo");
    await c("ungroup");
    await drag(32, 470, 535, 60);
    await ok("selection().length===3");
    await c("align:across");
    await c("Projects");
    await c("new");
    await c("Elements");
    await c("shape:Star");
    await c("Text");
    await c("text");
    await q("textarea").fill("Good morning");
    await q("textarea").blur();
    await q("[data-field=font]").selectOption("Georgia");
    await c("format:italic");
    await q("aside.right summary").click();
    await q("[data-field=shadow]").check();
    await ok(
      'selected().italic&&selected().font==="Georgia"&&selected().shadow',
    );
    await p.screenshot({ path: "/tmp/style.png" });
    await c("zoom:in");
    await ok("magnification===1.25");
    await c("zoom:fit");
    await q(".workspaceTools [data-act=settings]").click();
    await c("size:540x960");
    await c("previewMode");
    await ok("W()===540&&H()===960");
    await c("editMode");
    await c("undo");
    await ok("W()===960");
    await q(".area .obj").last().click({ button: "right" });
    await q(".popMenu [data-act=duplicate]").click();
    await ok("page().items.length===3");
    let url = await v(
      `(()=>{let c=document.createElement("canvas"),a=c.getContext("2d");a.fillStyle="white";a.fillRect(0,0,300,150);a.fillStyle="red";a.fillRect(100,50,50,50);return c.toDataURL()})()`,
    );
    await p.setInputFiles("#upload", {
      name: "block.png",
      mimeType: "image/png",
      buffer: Buffer.from(url.split(",")[1], "base64"),
    });
    await p.waitForFunction('selected().name==="block.png"');
    await c("removeWhite");
    await p.waitForFunction(
      'library.assets[selected().asset].name.endsWith("cutout")',
    );
    await ok(
      `(async()=>{let c=document.createElement("canvas"),a=c.getContext("2d"),i=new Image;i.src=src(selected().asset);await i.decode();a.drawImage(i,0,0);return a.getImageData(0,0,1,1).data[3]===0&&a.getImageData(110,60,1,1).data[3]===255})()`,
    );
    assert.equal(errors.length, 0);
  } finally {
    await b.close();
  }
})();
