const fs = require("node:fs");
const { chromium } = require("playwright-core"),
  assert = require("node:assert/strict");
const path = require("node:path"),
  { pathToFileURL } = require("node:url");
(async () => {
  const dir = fs.mkdtempSync(
    path.join(require("node:os").tmpdir(), "mck-routes-"),
  );
  const b = await chromium.launch({ channel: "chrome" }),
    errors = [];
  try {
    const p = await b.newPage({
      viewport: { width: 1360, height: 830 },
      hasTouch: true,
    });
    p.on("pageerror", (e) => {
      console.log(e.message);
      errors.push(e.message);
    });
    p.setDefaultTimeout(5000);
    const q = (s) => p.locator(s),
      c = (k) =>
        q('[data-act="' + k + '"]')
          .first()
          .click(),
      v = (s) => p.evaluate(s),
      obj = (i) => q(".area .obj").nth(i);
    const shots = process.env.KIT_SHOTS;
    const shot = async (name, el = p) => {
      if (shots) await el.screenshot({ path: path.join(shots, name + ".png") });
    };
    await p.goto(pathToFileURL(path.resolve("../Magic Class Kit.html")).href);
    await q(".area article").waitFor();
    await v(`{
  const flower=piece("Sunflower",690,214,200,200,{asset:"paper-sunflower"}),
   butterfly=piece("Butterfly",65,206,136,136,{asset:"paper-butterfly",tapPlay:true,anim:"Path",tracks:[{name:"Path",duration:5000},{name:"Pulse",duration:5000,join:"With"}],
   path:Array.from({length:61},(_,i)=>[i*10,Math.round(-130*Math.sin(i*Math.PI/60)-53*Math.sin(i*Math.PI/30))]),
   rules:[{event:"Animation ends",action:"Animate",to:flower.id,state:"Normal",when:""}]});
   const labels=["Pause","Resume","Restart"].map((s,i)=>piece(s,110+i*260,439,220,72,{text:s,color:"#233355",size:37,labelFill:true,labelColor:["#fff3bf","#d1fae4","#f9e1ff"][i],radius:36}));
   flower.anim="Wiggle";
   project.name="Butterfly flight";
   project.pages=[{...blank(),bg:"Meadow",items:[butterfly,flower,...labels,piece("Prompt",480,50,465,58,{text:"Tap the butterfly!",size:43,color:"#154367",locked:true})]}];sel=butterfly.id;render()
 }`);
    await c("tab:Animate");
    const prior = await v("JSON.stringify(selected().path)");
    await c("editRoute");
    assert.equal(await v("JSON.stringify(selected().path)"), prior);
    await c("route:add");
    assert.equal(await q("[data-point]").count(), 7);
    await c("route:remove");
    assert.equal(await q("[data-point]").count(), 6);
    await c("route:straight");
    const straight = await v("JSON.stringify(selected().path)");
    await c("route:smooth");
    assert.notEqual(await v("JSON.stringify(selected().path)"), straight);
    const handle = q('[data-point="3"]');
    const before = await handle.boundingBox();
    const x = before.x + before.width / 2,
      y = before.y + before.height / 2;
    await p.mouse.move(x, y);
    await p.mouse.down();
    await p.mouse.move(x + 30, y - 28, { steps: 6 });
    await p.mouse.up();
    const after = await handle.boundingBox();
    assert(
      Math.abs(after.x - before.x - 30) < 2 &&
        Math.abs(after.y - before.y + 28) < 2,
    );
    await handle.focus();
    await p.keyboard.press("Shift+ArrowUp");
    assert((await handle.boundingBox()).y < after.y - 3);
    await handle.blur();
    await p.waitForFunction('saveLabel==="Saved"');
    await shot("Butterfly-path");
    await c("editRoute");
    const changed = await v("JSON.stringify(selected().path)");
    await c("undo");
    assert.notEqual(await v("JSON.stringify(selected().path)"), changed);
    await c("redo");
    assert.equal(await v("JSON.stringify(selected().path)"), changed);
    console.log("Editing, smoothing, dragging, keyboard and undo passed");
    for (const [i, action] of [
      "Pause animation",
      "Resume animation",
      "Restart animation",
    ].entries()) {
      await obj(i + 2).click();
      await c("tab:Interact");
      await c("ruleEdit:new");
      await c("rulePick:action|" + action);
      assert(await q("[data-act=ruleSave]").isDisabled());
      await c("rulePick:to|" + (await v("page().items[0].id")));
      await c("ruleSave");
    }
    await c("linkMap");
    assert.equal(await q("[data-link]").count(), 5);
    await q('[data-link="0"]').click();
    await shot("Butterfly-connections", q("dialog"));
    await c("editConnection");
    assert(await q("#ruleStudio").isVisible());
    await c("dismiss");
    await c("previewMode");
    await obj(0).tap();
    const fx =
      'node(page().items[0]).getAnimations({subtree:true}).filter(a=>a.id==="kit")';
    await obj(2).tap();
    await p.waitForFunction(
      fx +
        ".length===2&&" +
        fx +
        '.every(a=>a.playState==="paused"&&!a.pending)',
    );
    const times = await v(fx + ".map(a=>a.currentTime)");
    await obj(3).tap();
    await p.waitForFunction(
      fx +
        '.every(a=>a.playState==="running"&&a.currentTime>' +
        times[0] +
        "+100)",
    );
    await v(fx + ".forEach(a=>a.currentTime=3100)");
    await obj(4).tap();
    assert(await v(fx + ".every(a=>a.currentTime<1500)"));
    await v(fx + ".forEach(a=>a.finish())");
    await p.waitForFunction(
      'node(page().items[1]).getAnimations({subtree:true}).some(a=>a.id==="kit")',
    );
    await c("editMode");
    console.log("Linked actions, pause/resume/restart and end trigger passed");
    const save = async (k, name) => {
      await c("exportOptions");
      const download = p.waitForEvent("download");
      await c(k);
      const file = await download;
      const dest = path.join(shots || dir, name);
      await file.saveAs(dest);
      return dest;
    };
    const file = await save("export", "Butterfly-flight.magic.json");
    const player = await save("playFile", "Butterfly-flight.play.html");
    await c("Projects");
    await p.setInputFiles("#importer", file);
    await p.waitForFunction("library.projects.length===2");
    assert.equal(await v("JSON.stringify(page().items[0].path)"), changed);
    await v(`{
 const basket=piece("Basket",350,160,180,180,{anim:"Path",path:[[0,0],[240,0]],auto:true,duration:240});
 const apple=piece("Red apple",100,180,100,100,{drag:true,snap:true,back:true,target:basket.id,tapPlay:true,anim:"Spin"});
 page().items=[apple,basket];sel=apple.id;render();
 }`);
    await c("play");
    await p.waitForFunction("liveBox(page().items[1]).x>589");
    const session = await p.context().newCDPSession(p);
    const rect = await q(".area article").boundingBox(),
      z = rect.width / 960;
    async function touch(type, x, y) {
      await session.send("Input.dispatchTouchEvent", {
        type,
        touchPoints:
          x === undefined ? [] : [{ x: rect.x + x * z, y: rect.y + y * z }],
      });
    }
    await touch("touchStart", 150, 230);
    await touch("touchMove", 155, 230);
    await touch("touchEnd");
    await p.waitForFunction(fx + ".length===1");
    assert(await v("page().items[0].x===100"));
    await touch("touchStart", 150, 230);
    await touch("touchMove", 775, 230);
    await q(".touchLanding").waitFor();
    await touch("touchCancel");
    await p.waitForFunction('!$(".touchLanding")&&page().items[0].x===100');
    await touch("touchStart", 150, 230);
    await touch("touchMove", 805, 230);
    await touch("touchEnd");
    assert(await v("page().items[0].x===100"));
    await touch("touchStart", 150, 230);
    await touch("touchMove", 775, 230);
    await touch("touchEnd");
    assert(await v('Math.abs(page().items[0].x-630)<1&&!$(".touchLanding")'));
    console.log(
      "Touch tolerance, canceled drag, outside miss and moving target snap passed",
    );
    await p.context().setOffline(true);
    await p.goto(pathToFileURL(player).href);
    await obj(0).tap();
    await obj(2).tap();
    await p.waitForFunction(
      fx + ".length===2&&" + fx + '.every(a=>a.playState==="paused")',
    );
    await obj(3).tap();
    await p.waitForFunction(fx + '.every(a=>a.playState==="running")');
    assert.deepEqual(errors, []);
    console.log("Reimport and offline player passed");
  } finally {
    await b.close();
    fs.rmSync(dir, { recursive: true, force: true });
  }
})();
