const { chromium } = require("playwright-core");
const assert = require("node:assert/strict");
const { mkdtempSync, rmSync } = require("node:fs");
const os = require("node:os"), path = require("node:path");
const { pathToFileURL } = require("node:url");

(async () => {
  const b = await chromium.launch({ channel: "chrome" });
  const dir = mkdtempSync(path.join(os.tmpdir(), "mck-sound-cues-"));
  try {
    const errors = [];
    const probe = () => {
      window.playedCues = 0;
      for (const type of [OscillatorNode, AudioBufferSourceNode]) {
        const start = type.prototype.start;
        type.prototype.start = function (...args) {
          window.playedCues++;
          return start.apply(this, args);
        };
      }
    };
    const p = await b.newPage({ viewport: { width: 1360, height: 830 }, hasTouch: true });
    await p.addInitScript(probe);
    p.on("pageerror", (e) => errors.push(e.message));
    p.setDefaultTimeout(6500);
    const q = (s) => p.locator(s), v = (s) => p.evaluate(s);
    const c = (k) => q('[data-act="' + k + '"]').first().click();
    const obj = (n) => q(".area .obj").nth(n);
    const count = () => v("window.playedCues");
    const nextCue = async (operation, voices = 1) => {
      const prior = await count();
      await operation();
      await p.waitForFunction((n) => window.playedCues === n, prior + voices);
    };
    await p.goto(pathToFileURL(path.resolve("../Magic Class Kit.html")).href);
    await q(".area article").waitFor();
    await v(`{
      const basket = piece("Basket",640,230,245,225);
      const apple = piece("Red apple",105,280,128,128,{drag:true,target:basket.id,snap:true,back:true});
      const lock = piece("Unlock & Reveal",415,40,180,180,{asset:"",widget:"unlock"});
      const picture = piece("Green apple",650,48,115,115,{afterAsset:"Red apple"});
      const upload = piece("Gold star",814,45,110,110);
      const button = piece("Gold star",100,64,125,125);
      openProject({...fresh(),name:"Sound test",pages:[{...blank(),items:[button,basket,apple,lock,picture,upload]}]});
    }`);
    await obj(0).click(); await c("tab:Interact");
    const tapSound = p.getByLabel("Tap sound");
    for (const name of ["Bubble pop", "Soft thud", "Wood knock", "Paper swish",
                        "Soft clap", "Tiny boing", "Toy squeak", "Magic whoosh"]) {
      assert.equal(await tapSound.getByRole("option", {name, exact:true}).count(), 1);
    }
    for (const cue of ["cue-bubble", "cue-paper", "cue-boing", "cue-whoosh"]) {
      await tapSound.selectOption(cue);
      await nextCue(() => c("previewSound:clickSound"), 2);
    }
    await tapSound.selectOption("cue-pop");
    await nextCue(() => c("previewSound:clickSound"));
    await c("tab:Animate"); await c("anim:Wiggle");
    await q("#fxStart").selectOption("tap");
    await p.getByLabel("Animation-end sound").selectOption("cue-ping");
    await nextCue(() => c("previewSound:endSound"));

    await obj(2).click(); await c("tab:Interact");
    await q("summary").filter({hasText:"Drop feedback"}).click();
    await p.getByLabel("Correct-drop sound").selectOption("cue-latch");
    await obj(3).click();
    await p.getByLabel("Unlock sound").selectOption("cue-latch");
    await obj(4).click();
    await p.getByLabel("Picture-change sound").selectOption("cue-sparkle");

    // An original silent two-second WAV lets us verify muting uploaded clips too.
    const data = Buffer.alloc(44 + 16000 * 2);
    data.write("RIFF"); data.writeUInt32LE(data.length-8,4); data.write("WAVEfmt ",8);
    data.writeUInt32LE(16,16); data.writeUInt16LE(1,20); data.writeUInt16LE(1,22);
    data.writeUInt32LE(8000,24); data.writeUInt32LE(16000,28);
    data.writeUInt16LE(2,32); data.writeUInt16LE(16,34); data.write("data",36);
    data.writeUInt32LE(data.length-44,40);
    await p.evaluate((url)=> {
      const id = uid();
      library.media[id] = {kind:"audio",name:"Silent test clip",url};
      page().items[5].clickSound = id;
      render();
    }, "data:audio/wav;base64," + data.toString("base64"));

    await c("play");
    await nextCue(() => obj(0).tap(), 2); // Tap and non-looping animation completion.
    const drag = async (x,y) => {
      const from = await obj(2).boundingBox(), a = await q(".area article").boundingBox();
      await p.mouse.move(from.x+from.width/2,from.y+from.height/2);
      await p.mouse.down();
      await p.mouse.move(a.x+a.width*x/960,a.y+a.height*y/540,{steps:12});
      await p.mouse.up();
    };
    let prior = await count();
    await drag(440,477);
    assert.equal(await count(),prior); // Wrong drop is quiet.
    await nextCue(() => drag(760,344), 2);
    await nextCue(() => obj(3).click(), 2);
    assert.equal(await obj(3).locator(".unlockArt").getAttribute("data-lock-state"),"open");
    prior = await count();
    await obj(3).click(); assert.equal(await count(),prior);
    await nextCue(() => obj(4).tap(), 2);

    await obj(5).click();
    await p.waitForFunction("audioPlayer && !audioPlayer.paused");
    await c("muteSounds");
    assert.equal(await q('[data-act="muteSounds"]').getAttribute("aria-pressed"),"true");
    assert(await v("audioPlayer.paused && sounding.size===0"));
    await c("reset");
    assert.equal(await q('[data-act="muteSounds"]').getAttribute("aria-pressed"),"true");
    prior = await count();
    await obj(0).tap(); await obj(3).tap(); await obj(5).tap();
    await obj(3).locator('[data-lock-state="open"]').waitFor();
    await p.waitForFunction('node(page().items[0]).getAnimations({subtree:true}).every(m=>m.playState==="finished")');
    assert.equal(await count(),prior);
    assert(await v("audioPlayer.paused"));
    await c("muteSounds");
    await nextCue(() => obj(4).tap(), 2);
    await c("exit");
    await p.reload(); await q(".area article").waitFor();
    assert(await v('page().items[0].endSound==="cue-ping" && page().items[3].unlockSound==="cue-latch"'));
    await c("exportOptions");
    const pending = p.waitForEvent("download");
    await c("playFile");
    const dl = await pending, dest = path.join(dir, dl.suggestedFilename());
    await dl.saveAs(dest);
    const offline = await b.newPage({offline:true});
    await offline.addInitScript(probe);
    offline.on("pageerror", (e) => errors.push(e.message));
    offline.setDefaultTimeout(6500);
    await offline.goto(pathToFileURL(dest).href);
    assert.equal(await offline.evaluate("window.playedCues"),0);
    await offline.locator(".area .obj").first().click();
    await offline.waitForFunction("window.playedCues===2");
    const levels = await offline.evaluate(async () => {
      const peaks = [];
      for (const [, voices] of Object.values(builtInSounds)) {
        const ctx = new OfflineAudioContext(1,48000,48000);
        startCue(ctx, voices);
        const rendered = await ctx.startRendering();
        peaks.push(rendered.getChannelData(0).reduce((max, x) => Math.max(max, Math.abs(x)),0));
      }
      return peaks;
    });
    assert.equal(levels.length, 13);
    assert(levels.every((peak) => peak > 0.001 && peak < 0.35), "Cues are audible without clipping or large peaks");
    assert.deepEqual(errors,[]);
    console.log("Preview, tap, correct drop, animation end, unlock, picture change, muted upload and offline playback passed.");
  } finally {
    await b.close();
    rmSync(dir,{recursive:true,force:true});
  }
})().catch((e) => { console.error(e); process.exitCode=1; });
