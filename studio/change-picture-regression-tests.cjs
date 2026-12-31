const assert = require("node:assert/strict");
const { before, after, test } = require("node:test");
const path = require("node:path");
const { pathToFileURL } = require("node:url");
const { chromium } = require("playwright-core");

let browser;
before(async () => { browser = await chromium.launch({ channel: "chrome" }); });
after(async () => { await browser?.close(); });

async function withEditor(run) {
  const p = await browser.newPage({ viewport: { width: 1360, height: 830 } });
  const errors = [];
  p.on("pageerror", e => errors.push(e.message));
  p.setDefaultTimeout(6500);
  try {
    await p.goto(pathToFileURL(path.resolve("../Magic Class Kit.html")).href);
    await p.locator(".area article").waitFor();
    await p.locator('[data-act="Projects"]').first().click();
    await p.locator('[data-act="new"]').first().click();
    await run(p);
    assert.deepEqual(errors, []);
  } finally {
    await p.close();
  }
}

test("replacement-only uploads cannot be permanently deleted from a lesson or copied interactions", () => withEditor(async p => {
  const state = await p.evaluate(() => {
    const fromLesson = uid(), fromClipboard = uid(), unused = uid();
    for (const key of [fromLesson, fromClipboard, unused]) {
      library.assets[key] = { name:"Test upload", url:src("Green apple") };
      library.trash[key] = Date.now();
    }
    const scene = piece("Red apple", 80, 140, 120, 120, { afterAsset:fromLesson });
    page().items.push(scene);
    activityCommand("copyRules", "", { ...scene, afterAsset:fromClipboard });
    window.confirm = () => true;
    fileTools("trashView");
    const locked = [fromLesson, fromClipboard, unused].map(key =>
      document.querySelector('[data-act="purge:' + key + '"]').disabled);
    for (const key of [fromLesson, fromClipboard, unused]) fileTools("purge", key);
    return { locked, present: [fromLesson, fromClipboard, unused].map(key => !!library.assets[key]) };
  });
  assert.deepEqual(state, {locked: [true, true, false], present: [true, true, false]});
}));

test("a replacement retargets a running Path without restarting or losing its final position", () => withEditor(async p => {
  const state = await p.evaluate(async () => {
    const scene = piece("Red apple", 80, 140, 120, 120, {
      afterAsset:"Green apple", changeTrigger:"tap",
      duration:2000, path:[[0,0],[210,50]], auto:true,
    });
    page().items.push(scene);
    render();
    act("previewMode");
    const liveScene = find(scene.id);
    const original = node(liveScene).querySelector(".art");
    const motion = original.getAnimations().find(a => a.id === "kit");
    await motion.ready;
    motion.pause();
    await motion.ready;
    motion.currentTime = 900;
    const prior = getComputedStyle(original).transform;
    tryPictureChange(liveScene, "tap");
    const current = node(liveScene).querySelector(".art");
    const sameMotion = current.getAnimations().includes(motion);
    const transform = getComputedStyle(current).transform;
    const positionUnchanged = transform === prior && prior !== "none";
    const timePreserved = motion.currentTime === 900 && motion.playState === "paused";
    motion.play();
    motion.finish();
    return {
      updated:current.getAttribute("src") === src("Green apple"),
      sameMotion,
      positionUnchanged,
      timePreserved,
      finalTransform: getComputedStyle(current).transform,
    };
  });
  assert.deepEqual(state, {
    updated:true, sameMotion:true, positionUnchanged:true, timePreserved:true,
    finalTransform:"matrix(1, 0, 0, 1, 210, 50)",
  });
}));

test("Flip shows the reverse after changing and then returns to the changed front", () => withEditor(async p => {
  await p.evaluate(() => {
    page().items.push(piece("Red apple", 80, 140, 120, 120, {
      afterAsset:"Green apple", changeTrigger:"tap", reverse:"Gold star", click:"Flip",
    }));
    render();
  });
  await p.locator('[data-act="previewMode"]').first().click();
  const object = p.locator(".area .obj").first();
  const currentAsset = () => p.evaluate(() => {
    const url = document.querySelector(".area .obj .art").getAttribute("src");
    return ["Red apple", "Green apple", "Gold star"].find(key => src(key) === url);
  });
  assert.equal(await currentAsset(), "Red apple");
  await object.click();
  assert.equal(await currentAsset(), "Gold star");
  await object.click();
  assert.equal(await currentAsset(), "Green apple");
}));
