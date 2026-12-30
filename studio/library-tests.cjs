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
    p.setDefaultTimeout(5000);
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
    await c("shelf:clip");
    await q("#search").fill("apple");
    await c("asset:clip-red-apple");
    await ok('selected().asset==="clip-red-apple"');
    await c("fav:clip-red-apple");
    await c("shelf:all");
    await c("folder");
    await q("#entryName").fill("Fall");
    await c("saveFolder");
    await c("folder");
    await q("#entryName").fill("Week 1");
    await c("saveFolder");
    await ok('folderNames()[1][1]==="Fall / Week 1"');
    await q("#collection").selectOption("favorites");
    await c("manage:clip-red-apple");
    await q("#fileUnder").selectOption({ label: "Fall / Week 1" });
    await c("saveEntry:clip-red-apple");
    await q("#collection").selectOption({ label: "Fall / Week 1" });
    await ok("localResults().length===1");
    await c("shelf:web");
    await q("#search").fill("sunflower");
    await q("#search").press("Enter");
    await p.waitForFunction("online.items.length>0||online.error", null, {
      timeout: 20000,
    });
    console.log(await v("online.error||online.items.length"));
    await q(".webCard img")
      .first()
      .evaluate((i) => i.decode());
    await p.screenshot({ path: "/tmp/web3.png" });
    await c("inspectWeb:0");
    await c("saveWeb:0");
    await p.waitForFunction(
      "Object.values(library.assets).some(a=>a.webOriginal)",
      null,
      { timeout: 23000 },
    );
    await ok("page().items.length===1");
    await c("online:0");
    await p.waitForFunction(
      "!!library.assets[selected().asset]?.webOriginal",
      null,
      { timeout: 24000 },
    );
    await p.waitForFunction('saveLabel==="Saved"');
    await p.context().setOffline(true);
    await p.reload();
    await q(".area article").waitFor();
    await ok(
      "!!library.assets[selected().asset].link&&library.recent.length===2",
    );
    await q(".area .obj img")
      .last()
      .evaluate((i) => i.decode());
    await c("tab:Design");
    await c("flip");
    await c("keepGraphic");
    await c("asset:" + (await v("library.favorites[0]")));
    await ok("selected().flip===true");
    await c("undo");
    await c("Media");
    let file = "#mediaFile";
    await c("addMedia:font");
    await p.setInputFiles(file, "/System/Library/Fonts/Supplemental/Arial.ttf");
    await p.waitForFunction('mediaOf("font").length===1');
    let wav = Buffer.alloc(44 + 16000 * 2);
    wav.write("RIFF");
    wav.writeUInt32LE(wav.length - 8, 4);
    wav.write("WAVEfmt ", 8);
    wav.writeUInt32LE(16, 16);
    wav.writeUInt16LE(1, 20);
    wav.writeUInt16LE(1, 22);
    wav.writeUInt32LE(8000, 24);
    wav.writeUInt32LE(16000, 28);
    wav.writeUInt16LE(2, 32);
    wav.writeUInt16LE(16, 34);
    wav.write("data", 36);
    wav.writeUInt32LE(wav.length - 44, 40);
    await c("addMedia:audio");
    await p.setInputFiles(file, {
      name: "test.wav",
      mimeType: "audio/wav",
      buffer: wav,
    });
    await p.waitForFunction('mediaOf("audio").length===1');
    await c("Text");
    await c("text");
    await q("[data-field=font]").selectOption(await v('mediaOf("font")[0][0]'));
    await c("tab:Interact");
    await q("[data-field=clickSound]").selectOption({ label: "test" });
    await c("previewMode");
    await q(".area .obj").last().click();
    await p.waitForFunction("[...playingClips].some(audio=>audio.currentTime>0)");
    await c("editMode");
    let promise = p.waitForEvent("download");
    await c("exportOptions");
    await c("export");
    let path = await (await promise).path();
    await c("Projects");
    await p.setInputFiles("#importer", path);
    await p.waitForFunction("library.projects.length===3");
    await ok(
      'library.media[selected().font].kind==="font"&&library.media[selected().clickSound].kind==="audio"',
    );
    await ok(
      'library.assets[page().items[1].asset].url.startsWith("data:image")',
    );
    assert.equal(errors.length, 0);
  } finally {
    await b.close();
  }
})();
