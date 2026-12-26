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
    await c("Text");
    await c("text");
    let text = q(".area .obj"),
      editor = q('[contenteditable="plaintext-only"]');
    const key = (k) => p.keyboard.press(k);
    await text.dblclick();
    await editor.waitFor();
    await p.keyboard.type("Hello class");
    await ok('selected().text==="Hello class"');
    await key("Meta+a");
    await key("ArrowLeft");
    for (let i = 0; i < 5; i++) await key("Shift+ArrowRight");
    await p.waitForFunction("writing.from===0&&writing.to===5");
    await ok("writing.from===0&&writing.to===5");
    await q("[data-inline=italic]").click();
    await q("#wordColor").fill("#dd2255");
    await q("#wordFont").selectOption("Georgia");
    await q("#wordSize").fill("64");
    await key("Enter");
    await ok(
      'selected().runs[0].to===5&&selected().runs[0].color==="#dd2255"&&selected().runs[0].font==="Georgia"&&selected().runs[0].italic&&selected().runs[0].size===64',
    );
    await p.screenshot({ path: "/tmp/writing85.png" });
    await q("[data-inline=done]").click();
    await c("fontBook");
    await q('[data-favorite="Georgia"]').click();
    await q("[data-group=Favorites]").click();
    await ok('$("#faceList").querySelectorAll(".faceChoice").length===1');
    await q("[data-group=All]").click();
    await q("#sampleWords").fill("Little learners");
    await q("dialog").screenshot({ path: "/tmp/fonts85.png" });
    await c("dismiss");
    await q("[data-field=tight]").check();
    await ok("selected().w<490");
    await q("[data-field=pad]").fill("14");
    await q("[data-field=labelFill]").check();
    await q("[data-field=radius]").fill("30");
    await c("letterFx:rainbow");
    await ok(
      '$(".area .type-rainbow span")&&selected().labelFill&&selected().pad===14',
    );
    await q("[data-field=curve]").fill("67");
    await ok('!!$(".area textPath")');
    await p.screenshot({ path: "/tmp/curve85.png" });
    await c("previewMode");
    await ok('!!$(".area textPath")&&!$(".writing")');
    await c("editMode");
    await c("straighten");
    await c("typeHere");
    await key("Meta+a");
    await key("ArrowRight");
    await key("Enter");
    await p.keyboard.type("Today");
    await key("Meta+Enter");
    await ok(
      'selected().text==="Hello class\\nToday"&&selected().runs[0].font==="Georgia"',
    );
    await c("changeWords:lower");
    await c("changeWords:bullets");
    await ok('selected().text==="• hello class\\n• today"');
    await c("changeWords:numbers");
    await ok('selected().text==="1. hello class\\n2. today"');
    await c("undo");
    await c("undo");
    await c("undo");
    await c("letterFx:trace");
    await c("letterFx:hollow");
    await c("letterFx:sticker");
    await c("letterFx:plain");
    await q("[data-field=tight]").uncheck();
    await q("[data-field=valign]").selectOption("end");
    await ok('selected().valign==="end"');
    await p.waitForFunction('saveLabel==="Saved"');
    await p.reload();
    await q(".area article").waitFor();
    if (await q("dialog").isVisible()) await c("dismiss");
    await ok(
      'library.favoriteFaces.includes("Georgia")&&selected().text.includes("Today")&&selected().runs[0].italic',
    );
    await c("Media");
    await c("addMedia:font");
    await p.setInputFiles(
      "#mediaFile",
      "/System/Library/Fonts/Supplemental/Arial.ttf",
    );
    await p.waitForFunction('mediaOf("font").length===1');
    let fid = await v('mediaOf("font")[0][0]');
    await c("tab:Design");
    await c("typeHere");
    await key("ArrowLeft");
    await key("Shift+ArrowRight");
    await p.waitForFunction("writing.to===1");
    await q("#wordFont").selectOption(fid);
    await q("[data-inline=done]").click();
    let backup = await v("projectFile().text()");
    assert.equal(JSON.parse(backup).media[fid].kind, "font");
    await p.setInputFiles("#importer", {
      name: "rich.magic.json",
      mimeType: "application/json",
      buffer: Buffer.from(backup),
    });
    await p.waitForFunction("library.projects.length===3");
    await ok(
      'selected().runs[0].to===1&&library.media[selected().runs[0].font].kind==="font"',
    );
    // An exact match must reuse the imported font, including on a second import.
    assert.equal(await v("selected().runs[0].font"), fid);
    assert.equal(await v('mediaOf("font").length'), 1);
    await c("tab:Design");
    await c("typeHere");
    await p.keyboard.type("Today");
    await q("[data-inline=done]").click();
    await q("[data-field=tight]").check();
    await c("typeHere");
    await p.keyboard.type("Hi");
    let w = await v("selected().w");
    await p.keyboard.type(" there");
    assert((await v("selected().w")) > w);
    await c("previewMode");
    await ok('playing&&!writing&&selected().text==="Hi there"');
    await c("editMode");
    await q("[data-field=text]").fill("ABC");
    await q("[data-field=text]").blur();
    await c("letterFx:trace");
    await p.screenshot({ path: "/tmp/trace85.png" });
    await c("letterFx:rainbow");
    await c("play");
    await ok('!!$(".area .type-rainbow")');
    await c("exit");
    assert.deepEqual(errors, []);
  } finally {
    await b.close();
  }
})();
