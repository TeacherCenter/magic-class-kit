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
    await p.setInputFiles("#upload", "test-image.png");
    await p.waitForFunction('selected()?.name==="test-image.png"');
    let key = await v("selected().asset");
    await c("manage:" + key);
    await c("inlineFolder:fileUnder");
    await q("#folderName").fill("Apples");
    await c("createInline:fileUnder");
    await ok('$("#fileUnder").selectedOptions[0].text==="Apples"');
    await c("saveEntry:" + key);
    await ok("!!library.filing[selected().asset]");
    await c("bg");
    await c("bgEdit");
    await c("bgFit:fit");
    await q("#bgScale").fill("150");
    let r = await q(".area article").boundingBox();
    await p.mouse.move(r.x + r.width / 2, r.y + r.height / 2);
    await p.mouse.down();
    await p.mouse.move(r.x + r.width * 0.65, r.y + r.height * 0.4);
    await p.mouse.up();
    await c("bgApply");
    await ok(
      "page().placement.zoom===1.5&&page().placement.y>.5&&page().placement.fit==='fit'",
    );
    await c("bgEdit");
    await c("bgCenter");
    await c("bgCancel");
    await ok("page().placement.y>.5");
    await c("trashUpload:" + key);
    await ok("!localResults().includes(page().bg)&&src(page().bg).length>0");
    await c("trashView");
    await ok('!!$("[data-act^=purge]").disabled');
    await c("restoreUpload:" + key);
    await c("dismiss");
    await ok("localResults().includes(page().bg)");
    await c("previewMode");
    await ok('$(".area article").style.backgroundSize!=="cover"');
    await c("editMode");
    await p.reload();
    await q(".area article").waitFor();
    await ok("page().placement.y>.5&&library.folders.length===1");
    await v(
      "online={items:[{name:'Demo',thumb:'https://example.invalid/image.png'}]};inspectWeb(0)",
    );
    await c("inlineFolder:webFolder");
    await q("#folderName").fill("Flowers");
    await q("#folderName").press("Enter");
    await ok('$("#webFolder").selectedOptions[0].text==="Flowers"');
    await c("dismiss");
    await p.setInputFiles("#upload", "test-image.png");
    await p.waitForFunction("selected()?.name==='test-image.png'");
    let id = await v("selected().asset");
    await c("trashUpload:" + id);
    await c("undo");
    await c("Projects");
    await c("new");
    await c("Uploads");
    await c("trashView");
    p.once("dialog", (d) => d.accept());
    await c("purge:" + id);
    await ok(
      "Object.keys(library.trash).length===0&&Object.keys(library.assets).length===1",
    );
    assert.equal(errors.length, 0);
  } finally {
    await b.close();
  }
})();
