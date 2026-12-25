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
    await v(
      `page().items=[piece("Fox",100,150,200,200,{asset:"sticker-fox"}),piece("Gold star",380,100,180,180),piece("Basket",630,200,240,240)];sel=page().items[0].id;render()`,
    );
    await c("tab:Interact");
    const pick = (k, val) => c("rulePick:" + k + "|" + val),
      obj = (i) => q(".area .obj").nth(i),
      star = await v("page().items[1].id");
    await c("ruleEdit:new");
    await pick("action", "Toggle selection");
    await c("ruleSave");
    await c("ruleEdit:new");
    await pick("action", "Reveal");
    await pick("to", star);
    await q("#ruleWhen").selectOption("Selected");
    await p.screenshot({ path: "/tmp/rules10.png" });
    await c("ruleSave");
    await ok("page().items[1].hidden&&selected().rules.length===2");
    for (let mode of ["previewMode", "play"]) {
      await c(mode);
      await obj(0).click();
      await ok('page().items[0].look==="Selected"&&page().items[1].hidden');
      await obj(0).click();
      await ok('page().items[0].look==="Normal"&&!page().items[1].hidden');
      await c("reset");
      await ok('lookOf(page().items[0])==="Normal"&&page().items[1].hidden');
      await c(mode === "play" ? "exit" : "editMode");
    }
    await v('commit(()=>copySet(page().items.slice(0,2)))');
    await ok("page().items[3].rules[1].to===page().items[4].id");
    await v("act('undo');right='Interact';render()");
    await ok("page().items.length===3");
    await c("ruleRemove:0");
    await c("ruleRemove:0");
    await q("[data-field=drag]").check();
    await q("[data-field=target]").selectOption(await v("page().items[2].id"));
    for (let [event, state] of [
      ["Hover in", "Selected"],
      ["Hover out", "Normal"],
      ["Correct drop", "Correct"],
      ["Missed drop", "Try again"],
    ]) {
      await c("ruleEdit:new");
      await pick("event", event);
      await pick("state", state);
      await c("ruleSave");
    }
    await c("previewMode");
    await obj(0).hover();
    await ok('page().items[0].look==="Selected"');
    await p.mouse.move(4, 4);
    await ok('page().items[0].look==="Normal"');
    const box = await obj(0).boundingBox();
    await p.mouse.move(box.x + 30, box.y + 30);
    await p.mouse.down();
    await p.mouse.move(box.x + box.width * 1.6, box.y + 20, { steps: 7 });
    await p.mouse.up();
    await ok('page().items[0].look==="Try again"');
    await obj(0).dragTo(obj(2));
    await ok('page().items[0].look==="Correct"');
    await c("editMode");
    await c("ruleEdit:0");
    await pick("state", "Dimmed");
    await c("ruleSave");
    await ok('selected().rules[0].state==="Dimmed"');
    await q("[data-field=look]").selectOption("Disabled");
    await c("previewMode");
    await obj(0).dragTo(obj(2));
    await ok('page().items[0].look==="Disabled"&&page().items[0].x===100');
    await c("editMode");
    let file = await v("projectFile().text()");
    await q("#importer").setInputFiles({
      name: "rules.magic.json",
      mimeType: "application/json",
      buffer: Buffer.from(file),
    });
    await p.waitForFunction("library.projects.length===2");
    await ok(
      'page().items[0].rules.length===4&&page().items[0].look==="Disabled"',
    );
    assert.deepEqual(errors, []);
  } finally {
    await b.close();
  }
})();
