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
    await c("settings");
    await c("dupPage");
    await c("page:0");
    await c("play");
    let box = await q(".area article").boundingBox();
    let move = (x, y) =>
      p.mouse.move(
        box.x + (box.width * x) / 960,
        box.y + (box.height * y) / 540,
        { steps: 9 },
      );
    async function drag(x, y, a, b) {
      await move(x, y);
      await p.mouse.down();
      await move(a, b);
      await p.mouse.up();
    }
    let grip = await q("[data-grip=toolbar]").boundingBox();
    await p.mouse.move(grip.x + 5, grip.y + 5);
    await p.mouse.down();
    await p.mouse.move(32, 35, { steps: 6 });
    await p.mouse.up();
    await ok("lesson.toolbar.x<40&&lesson.toolbar.y<40");
    await c("tool:pen");
    await drag(320, 282, 490, 360);
    await ok("notes().marks.length===1&&page().items[5].x===302");
    await c("tool:highlight");
    await drag(380, 160, 700, 160);
    await p.screenshot({ path: "/tmp/live6.png" });
    await c("tool:erase");
    await drag(322, 281, 430, 330);
    await ok('notes().marks[2].kind==="erase"');
    await c("note:undo");
    await ok("notes().marks.length===2");
    await c("note:redo");
    await ok("notes().marks.length===3");
    await c("next");
    await ok("notes().marks.length===0");
    await c("prev");
    await ok("notes().marks.length===3");
    await c("note:clear");
    await ok("notes().marks.length===0");
    await c("tool:cover");
    await drag(280, 208, 493, 386);
    await ok("notes().marks.length===1&&notes().marks[0].w>200");
    await drag(300, 230, 345, 270);
    await ok("notes().marks[0].x>306");
    let handle = await q("[data-resize]").boundingBox();
    await p.mouse.move(handle.x + 4, handle.y + 4);
    await p.mouse.down();
    await move(590, 469);
    await p.mouse.up();
    await ok("notes().marks[0].w>235");
    await c("tool:select");
    await q(".screenCover").click({ position: { x: 22, y: 25 } });
    await ok("notes().marks.length===1");
    await c("uncover:0");
    await ok("notes().marks.length===0");
    await drag(365, 286, 755, 373);
    await ok("!page().items[2].hidden");
    await c("tool:restore");
    await q(".area .obj").nth(5).click();
    await ok("page().items[5].x===302&&!page().items[2].hidden");
    await c("tool:spot");
    await move(380, 290);
    await p.mouse.click(box.x + box.width * 0.4, box.y + box.height * 0.5);
    await ok("lesson.pin===true");
    await c("tool:lens");
    await move(370, 282);
    await ok('!!$(".mirror")');
    await p.mouse.click(box.x + box.width * 0.39, box.y + box.height * 0.53);
    grip = await q("[data-grip=toolbar]").boundingBox();
    await p.mouse.move(grip.x + 5, grip.y + 5);
    await p.mouse.down();
    await p.mouse.move(284, 685, { steps: 6 });
    await p.mouse.up();
    await p.waitForTimeout(450);
    await p.screenshot({ path: "/tmp/lens6.png" });
    await c("tool:laser");
    await move(380, 260);
    await ok('!$("#focusTool").hidden');
    await p.keyboard.press("Escape");
    await ok('lesson.mode==="select"');
    await c("clock:show");
    await q("#timerLength").fill("0.05");
    await c("clock:toggle");
    await c("clock:toggle");
    await ok("!lesson.clock.end&&lesson.clock.remaining>0");
    await c("clock:toggle");
    await c("next");
    await p.waitForFunction("lesson.clock.remaining===0");
    await ok('$("#classClock").classList.contains("expired")');
    await c("clock:reset");
    await c("clock:hide");
    await c("tool:pen");
    await drag(120, 200, 220, 250);
    await ok("notes().marks.length===1");
    await c("reset");
    await ok("notes().marks.length===0&&lesson.mode==='select'");
    await c("prev");
    await ok("!page().items[2].hidden");
    await c("reset");
    await ok("page().items[2].hidden");
    await c("tool:fold");
    await ok("lesson.fold");
    await c("exit");
    await ok("!lesson&&project.pages[0].items[2].hidden");
    assert.equal(errors.length, 0);
  } finally {
    await b.close();
  }
})();
