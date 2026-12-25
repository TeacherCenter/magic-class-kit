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
    let url = await v(
      '(()=>{let c=document.createElement("canvas"),a=c.getContext("2d");a.fillStyle="white";a.fillRect(0,0,300,150);a.fillStyle="red";a.fillRect(60,20,180,110);a.fillStyle="white";a.fillRect(100,45,30,35);return c.toDataURL()})()',
    );
    await p.setInputFiles(
      "#upload",
      ["A", "B"].map((name) => ({
        name: name + ".png",
        mimeType: "image/png",
        buffer: Buffer.from(url.split(",")[1], "base64"),
      })),
    );
    await p.waitForFunction("page().items.length===2");
    let id = await v("selected().asset");
    await c("cutStudio");
    let canvas = q("#pixelCanvas");
    await canvas.waitFor();
    let check = async (x, y) =>
      v(
        'Array.from($("#pixelCanvas").getContext("2d").getImageData(' +
          x +
          "," +
          y +
          ",1,1).data)",
      );
    let rect = await canvas.boundingBox(),
      move = (x, y) =>
        p.mouse.move(
          rect.x + (rect.width * x) / 300,
          rect.y + (rect.height * y) / 150,
          { steps: 5 },
        );
    let click = async (x, y) => {
      await move(x, y);
      await p.mouse.down();
      await p.mouse.up();
    };
    await q("#clearEdge").click();
    assert.equal((await check(5, 4))[3], 0);
    assert.equal((await check(115, 55))[3], 255);
    await click(150, 75);
    assert.equal((await check(150, 75))[3], 0);
    await q("[data-cut=restore]").click();
    await click(150, 75);
    assert.equal((await check(150, 75))[3], 255);
    await q("[data-cut=clear]").click();
    await click(115, 60);
    assert.equal((await check(115, 60))[3], 0);
    await q("[data-cut=replace]").click();
    await q("#cutColor").fill("#00ff00");
    await click(160, 80);
    assert.deepEqual(await check(150, 75), [0, 255, 0, 255]);
    await q("#cutUndo").click();
    assert.deepEqual(await check(150, 75), [255, 0, 0, 255]);
    await q("#cutRedo").click();
    await q("[data-cut=lasso]").click();
    await move(120, 30);
    await p.mouse.down();
    await move(210, 30);
    await move(210, 120);
    await move(120, 120);
    await p.mouse.up();
    assert.equal((await check(85, 80))[3], 0);
    assert.deepEqual(await check(150, 75), [0, 255, 0, 255]);
    await q("#cutSave").click();
    await ok(
      'uploadKeys().length===3&&library.assets[selected().asset].name==="B.png edit"',
    );
    await c("undo");
    assert.equal(await v("selected().asset"), id);
    await c("redo");
    await q(".adjustments summary").click();
    await q("[data-field=light]").fill("80");
    await q("[data-field=contrast]").fill("135");
    await q("[data-field=saturation]").fill("120");
    await q("[data-field=softness]").fill("2");
    await q("[data-field=verticalFlip]").check();
    await ok(
      'node(selected()).querySelector("img").style.filter.includes("brightness(80%)")&&selected().verticalFlip',
    );
    await c("organizeMany");
    await c("bulkAll");
    await c("inlineFolder:bulkFolder");
    await q("#folderName").fill("New Year");
    await c("createInline:bulkFolder");
    await c("bulkMove");
    await ok(
      "uploadKeys().every(k=>library.filing[k]===library.folders[0].id)",
    );
    await c("organizeMany");
    await c("bulkAll");
    await c("bulkTrash");
    await ok(
      "uploadKeys().length===0&&!!src(selected().asset)&&Object.keys(library.trash).length===3",
    );
    await c("Graphics");
    await c("series:sticker");
    await c("asset:sticker-fox");
    await c("cutStudio");
    await q("#pixelCanvas").waitFor();
    await p.screenshot({ path: "/tmp/editor9.png" });
    await q("#cutStudio [data-act=dismiss]").last().click();
    await c("series:coloring");
    await v(
      'Promise.all(Array.from(document.querySelectorAll("#seriesCards img"),el=>el.decode()))',
    );
    await p.screenshot({ path: "/tmp/coloring9.png" });
    await p.setViewportSize({ width: 1200, height: 960 });
    await v(
      'document.body.innerHTML="<div id=checkArt style=display:grid;grid-template-columns:repeat(6,1fr);background:#dcd6f5></div>";for(const [k,v] of Object.entries(collectionArt)){let i=new Image;i.style="height:150px;max-width:195px;object-fit:contain";i.src=v;$("#checkArt").append(i)}',
    );
    await v("Promise.all([...document.images].map(i=>i.decode()))");
    await p.screenshot({ path: "/tmp/check9.png" });
    assert.deepEqual(errors, []);
  } finally {
    await b.close();
  }
})();
