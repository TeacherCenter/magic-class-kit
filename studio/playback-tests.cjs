// Use new, isolated browser profiles for editing, standalone playback and touch.
const { chromium } = require("playwright-core");
const assert = require("node:assert/strict");
const fs = require("node:fs"),
  path = require("node:path");
const { pathToFileURL } = require("node:url");
const work = fs.mkdtempSync(
  path.join(require("node:os").tmpdir(), "kit-motion-"),
);
const build = pathToFileURL(path.resolve("../Magic Class Kit.html")).href;

(async () => {
  const b = await chromium.launch({ channel: "chrome" }),
    errors = [];
  try {
    async function tab(url = build, options = {}) {
      const p = await b.newPage({
        viewport: { width: 1280, height: 800 },
        ...options,
      });
      p.setDefaultTimeout(6000);
      p.on("pageerror", (e) => {
        errors.push(e.message);
        console.error(e.message);
      });
      await p.goto(url);
      await p.locator(".area article").waitFor();
      return p;
    }
    const p = await tab(),
      q = (s) => p.locator(s),
      c = (k) =>
        q('[data-act="' + k + '"]')
          .first()
          .click(),
      v = (s) => p.evaluate(s);
    await c("tab:Animate");
    await c("anim:Wiggle");
    await c("anim:Pulse");
    await q('[data-timing="join"]').selectOption("After");
    await q("#fxStart").selectOption("tap");
    await c("fxTransport");
    await c("fxTransport");
    await p.waitForFunction(
      'sequencePreview.motions.every(m=>m.playState==="paused"&&!m.pending)',
    );
    await q("#fxSeek").fill("1350");
    assert(
      await v(
        "sequencePreview.motions.every(m=>Math.abs(m.currentTime-1350)<2)",
      ),
    );
    assert.equal(await q("#fxElapsed").textContent(), "1.35 / 1.80s");
    if (process.env.KIT_SHOTS)
      await p.screenshot({
        path: path.join(process.env.KIT_SHOTS, "controls.png"),
      });
    await c("fxTransport");
    await p.waitForFunction(
      'sequencePreview.motions.every(m=>m.playState==="finished")',
    );
    assert(
      await v(
        'sequencePreview.motions.every(m=>m.effect.getTiming().fill==="none")',
      ),
    );
    await c("fxReset");
    assert(
      await v(
        "!sequencePreview && !node(selected()).getAnimations({subtree:true}).length",
      ),
    );
    await c("afterMotion");
    await c("pickRuleTarget");
    await q(".area .obj").nth(2).click();
    await c("ruleSave");
    assert(
      await v(
        'selected().rules[0].event==="Animation ends" && selected().tapPlay && !selected().auto',
      ),
    );
    await c("previewMode");
    const fx =
      'node(page().items[5]).getAnimations({subtree:true}).filter(m=>m.id==="kit")';
    assert.equal(await v(fx + ".length"), 0);
    await q(".area .obj").nth(5).click();
    await v(fx + ".forEach(m=>{m.pause();m.currentTime=1310})");
    assert(await v("page().items[2].hidden"));
    await v(fx + ".forEach(m=>m.finish())");
    await p.waitForFunction("!page().items[2].hidden");
    await c("reset");
    assert(await v("page().items[2].hidden"));
    await v(
      "interact(page().items[5]);" +
        fx +
        '.forEach(m=>m.finish());act("reset")',
    );
    await p.evaluate(
      () =>
        new Promise((resolve) =>
          requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
        ),
    );
    assert(await v("page().items[2].hidden"));
    await c("editMode");
    await q("[data-field=loop]").check();
    assert.equal(await q("[data-act=afterMotion]").count(), 0);
    await c("tab:Interact");
    await c("ruleEdit:0");
    assert(await q("[data-act=ruleSave]").isDisabled());
    await c("dismiss");
    await c("undo");
    console.log(
      "Seeking, resuming, picking a target, resetting and preventing infinite completion passed",
    );

    // The sample is created in the throwaway profile only. Include a real
    // path, two simultaneous tracks, a revealed object and a follow-up action.
    await v(`{
    const rule=(action,to,event="Animation ends")=>({event,action,to,state:"Selected",when:""});
    const title=piece("Prompt",152,36,656,88,{text:"Tap the star!",size:66,color:"#fff5b5",locked:true});
    const answer=piece("Greeting",152,36,656,88,{text:"Hello, Bunny!",editHidden:true,size:66,color:"#fff5b5",hidden:true,anim:"Pop in",duration:560});
    const fox=piece("Fox",166,274,226,226,{asset:"paper-fox",anim:"Wiggle",duration:820,tapPlay:true});
    const bunny=piece("Bunny",557,269,229,229,{asset:"paper-bunny",hidden:true,anim:"Pop in",duration:740,rules:[rule("Animate",fox.id),rule("Reveal",answer.id),rule("Hide",title.id)]});
    const star=piece("Gold star",181,147,119,119,{tapPlay:true,anim:"Path",tracks:[
      {name:"Path",duration:1450,ease:"Smooth",times:1,join:"With"},
      {name:"Spin",duration:1450,ease:"Smooth",times:1,join:"With"}],
      path:Array.from({length:41},(_,i)=>[Math.round(i*10.75),Math.round(-24*Math.sin(Math.PI*i/40))]),
      rules:[rule("Reveal",bunny.id)]});
    openProject({...fresh(),name:"A star for Bunny",pages:[{...blank(),bg:"Starry night",items:[title,answer,fox,bunny,star]}]});
  }`);
    await c("tab:Animate");
    const prior = await v("JSON.stringify(project)");
    await c("play");
    await q(".area .obj").last().focus();
    await p.keyboard.press("Enter");
    await p.waitForFunction(
      "!page().items[1].hidden && page().items[0].hidden",
    );
    await c("exit");
    assert.equal(await v("JSON.stringify(project)"), prior);
    const exportFile = async (key, name) => {
      await c("exportOptions");
      const dl = p.waitForEvent("download");
      await c(key);
      const file = path.join(work, name);
      await (await dl).saveAs(file);
      if (process.env.KIT_SHOTS)
        fs.copyFileSync(file, path.join(process.env.KIT_SHOTS, name));
      return file;
    };
    const player = await exportFile("playFile", "A-star-for-Bunny.play.html");
    const saved = await exportFile("export", "A-star-for-Bunny.magic.json");
    await c("Projects");
    await p.setInputFiles("#importer", saved);
    await p.waitForFunction("library.projects.length===3");
    assert(
      await v('selected().tapPlay && hasEvent(selected(),"Animation ends")'),
    );
    const phone = await tab(pathToFileURL(player).href, {
      hasTouch: true,
      isMobile: true,
      offline: true,
      viewport: { width: 844, height: 390 },
    });
    const object = (i) => phone.locator(".area .obj").nth(i);
    await object(4).tap();
    await phone.waitForFunction(
      "!page().items[1].hidden && page().items[0].hidden",
    );
    assert(await object(3).isVisible());
    assert(
      await object(2).evaluate((el) =>
        el.getAnimations({ subtree: true }).some((a) => a.id === "kit"),
      ),
    );
    await phone.locator('[data-act="reset"]').tap();
    assert(!(await object(3).isVisible()));
    console.log(
      "Keyboard presentation, file import, offline touch playback and two-stage reveal passed",
    );
    // A cyclic link must terminate even at reduced-motion speed.
    await p.emulateMedia({ reducedMotion: "reduce" });
    await v(`{
    const [a,b]=page().items.slice(2,4);
    a.auto=true; a.rules=[{event:"Animation ends",action:"Animate",to:b.id}];
    b.hidden=false; b.rules=[{event:"Animation ends",action:"Animate",to:a.id}];
    window.ended=0; const original=fireRules;
    fireRules=(...args)=>{ if(args[1]==="Animation ends")window.ended++; original(...args); };
    act("play");
  }`);
    await p.waitForFunction("window.ended>=2");
    await p.evaluate(
      () =>
        new Promise((resolve) => {
          let count = 10;
          function tick() {
            if (--count) requestAnimationFrame(tick);
            else resolve();
          }
          tick();
        }),
    );
    assert.equal(await v("window.ended"), 2);
    assert.deepEqual(errors, []);
    console.log("Cyclic links stopped safely");
  } finally {
    await b.close();
    fs.rmSync(work, { recursive: true, force: true });
  }
})();
