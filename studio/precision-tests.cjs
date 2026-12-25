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
    await c("Elements");
    await c("shape:Square");
    const set = async (id, val) => q("#" + id).fill(String(val));
    async function place(x, y, w, h) {
      await c("measure");
      await q("#keepRatio").uncheck();
      for (const [key, n] of Object.entries({ X: x, Y: y, W: w, H: h }))
        await set("pos" + key, n);
      await q("#measureForm button").click();
    }
    await place(100, 200, 140, 90);
    await ok(
      "selected().x===100&&selected().y===200&&selected().w===140&&selected().h===90",
    );
    await p.keyboard.press("Shift+ArrowRight");
    await ok("selected().x===110");
    await p.keyboard.press("Meta+z");
    await ok("selected().x===100");
    let first = await v("sel");
    await q("[data-field=color]").fill("#22ab78");
    await c("takeStyle");
    await c("shape:Circle");
    await c("putStyle");
    await ok('selected().color==="#22ab78"&&selected().shape==="Circle"');
    await place(500, 200, 140, 90);
    let second = await v("sel");
    await c("shape:Star");
    await place(300, 350, 140, 90);
    let third = await v("sel");
    await c("Layers");
    await c("renameLayer:" + third);
    await set("layerTitle", "My star");
    await q("#layerForm button").click();
    await c("fixLayer:" + second);
    await ok("page().items[1].locked");
    await c("visibleLayer:" + first);
    await ok('node(page().items[0]).style.display==="none"');
    await c("previewMode");
    await ok('node(page().items[0]).style.display!=="none"&&!$(".quickTools")');
    await c("editMode");
    await c("visibleLayer:" + first);
    let row = (id) => q('[data-layer="' + id + '"]');
    await row(first).dragTo(row(third), { targetPosition: { x: 15, y: 4 } });
    await ok('page().items.at(-1).shape==="Square"');
    await c("guideOptions");
    await q("#rulerToggle").check();
    await set("guideAt", 720);
    await q("#newGuide button").click();
    await q("dialog [data-act=dismiss]").last().click();
    await ok(
      'document.querySelectorAll(".pageRuler").length===2&&$(".pageGuide")',
    );
    await p.screenshot({ path: "/tmp/precision8.png" });
    async function dragTo(x, y, check) {
      let b = await q(".area .chosen").boundingBox(),
        a = await q(".area article").boundingBox();
      await p.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
      await p.mouse.down();
      await p.mouse.move(
        a.x + (a.width * x) / 960 + b.width / 2,
        a.y + (a.height * y) / 540 + b.height / 2,
        { steps: 6 },
      );
      if (check) await ok(check);
      await p.mouse.up();
    }
    await dragTo(302, 201, 'document.querySelectorAll(".gapLine").length===2');
    await ok("Math.abs(selected().x-300)<.01");
    await dragTo(722, 320);
    await ok("Math.abs(selected().x-720)<.01");
    await c("Images");
    await c("asset:Red apple");
    let id = await v("sel");
    await c("tab:Interact");
    await q("[data-field=drag]").check();
    await c("tab:Design");
    await c("swapImage");
    await set("swapQuery", "frog");
    await q("#swapGrid button").first().click();
    await ok('selected().drag&&selected().asset==="clip-frog"');
    assert.equal(await v("sel"), id);
    await c("measure");
    await ok('$("#keepRatio").checked');
    await set("posW", 120);
    await ok('$("#posH").value==="120"');
    await q("#keepRatio").uncheck();
    await set("posH", 80);
    await q("#measureForm button").click();
    await ok(
      'selected().w===120&&selected().h===80&&!!$(".chosen .stretched")&&!!$(".chosen .edgeGrip")',
    );
    await p.waitForFunction('saveLabel==="Saved"');
    await ok(
      "(()=>{let prev=saveLabel;saveLabel='Saving…';let e=new Event('beforeunload',{cancelable:true}); window.dispatchEvent(e); saveLabel=prev;return e.defaultPrevented})()",
    );
    await p.reload();
    await q(".area article").waitFor();
    if (await q("dialog").isVisible()) await c("dismiss");
    await ok(
      'selected().w===120&&page().guides.length===1&&page().items.some(a=>a.layerName==="My star")',
    );
    assert.deepEqual(errors, []);
  } finally {
    await b.close();
  }
})();
