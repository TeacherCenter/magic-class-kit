// Local, disposable hosting only. The server serves the sample HTML and nothing else.
const { chromium } = require("playwright-core");
const { pathToFileURL } = require("node:url"),
  http = require("node:http"),
  fs = require("node:fs"),
  path = require("node:path"),
  assert = require("node:assert/strict");
(async () => {
  const dir = fs.mkdtempSync(
    path.join(require("node:os").tmpdir(), "mck-protected-"),
  );
  const b = await chromium.launch({ channel: "chrome" }),
    errors = [];
  let server;
  try {
    const p = await b.newPage(),
      c = (k) =>
        p
          .locator('[data-act="' + k + '"]')
          .first()
          .click();
    p.setDefaultTimeout(5000);
    p.on("pageerror", (e) => {
      console.log(e.message);
      errors.push(e.message);
    });
    await p.goto(pathToFileURL(path.resolve("../Magic Class Kit.html")).href);
    await p.locator(".area article").waitFor();
    await c("Graphics");
    await c("asset:paper-ladybug");
    for (const style of ["sticker", "coloring", "paper"]) {
      await c("switchArt:" + style + "-ladybug");
      assert(
        await p.evaluate(
          (style) => selected().asset === style + "-ladybug",
          style,
        ),
      );
    }
    assert(
      await p.evaluate(async () => {
        for (const url of Object.values(collectionArt)) {
          const img = new Image();
          img.src = url;
          await img.decode();
          if (img.naturalWidth < 100) return false;
        }
        return true;
      }),
    );
    await p.evaluate(() => {
      project.name = "After school pond 5749";
      selected().layerName = "Polka-dot friend 8456";
      selected().anim = "Spin";
      selected().tapPlay = true;
      persist();
      render();
    });
    await c("exportOptions");
    await c("protectedPlayer");
    await p.waitForFunction('!$("#downloadKit").disabled');
    const secret = await p.locator("#kitCode").inputValue();
    assert.equal(secret.length, 39);
    const download = p.waitForEvent("download");
    await p.locator("#downloadKit").click();
    const file = path.join(dir, "demo.play.html");
    await (await download).saveAs(file);
    const data = fs.readFileSync(file, "utf8");
    assert(
      !data.includes(secret) &&
        !data.includes(secret.replaceAll("-", "")) &&
        !data.includes("Polka-dot friend 8456") &&
        !data.includes("After school pond 5749"),
    );
    await c("dismiss");
    await p.locator("#kitCode").waitFor({ state: "detached" });
    await c("exportOptions");
    await c("protectedPlayer");
    await p.waitForFunction('!$("#downloadKit").disabled');
    assert(secret !== (await p.locator("#kitCode").inputValue()));
    server = http.createServer((req, res) => {
      if (req.url !== "/") {
        res.writeHead(404);
        res.end();
        return;
      }
      res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
      res.end(data);
    });
    await new Promise((r) => server.listen(0, "127.0.0.1", r));
    const viewer = await b.newPage({
      hasTouch: true,
      viewport: { width: 844, height: 390 },
    });
    viewer.setDefaultTimeout(5000);
    viewer.on("pageerror", (e) => {
      console.log(e.message);
      errors.push(e.message);
    });
    await viewer.goto("http://127.0.0.1:" + server.address().port + "/");
    const input = viewer.locator("#unlockKit input"),
      start = viewer.locator("#unlockKit button");
    await input.fill("0000-".repeat(7) + "0000");
    await start.click();
    await viewer.getByText("This code didn’t open", { exact: false }).waitFor();
    assert.equal(await viewer.locator(".area article").count(), 0);
    await input.fill(secret);
    await start.click();
    await viewer.locator(".player article").waitFor();
    assert(
      await viewer.evaluate(
        () =>
          project.name === "After school pond 5749" &&
          page().items.at(-1).layerName === "Polka-dot friend 8456",
      ),
    );
    await viewer.locator(".area .obj").last().tap();
    assert(
      await viewer.evaluate(() =>
        node(page().items.at(-1))
          .getAnimations({ subtree: true })
          .some((a) => a.id === "kit"),
      ),
    );
    await viewer.reload();
    await input.waitFor();
    assert.equal(await input.inputValue(), "");
    assert.equal(await viewer.locator(".area article").count(), 0);
    await viewer.context().setOffline(true);
    await viewer.goto(pathToFileURL(file).href);
    await input.fill(secret.toLowerCase().replaceAll("-", " "));
    await start.click();
    await viewer.locator(".player article").waitFor();
    assert.deepEqual(errors, []);
    console.log(
      "Art decoding and swaps, unique codes, local server playback, wrong code, reload and offline unlock passed.",
    );
  } finally {
    server?.close();
    await b.close();
    fs.rmSync(dir, { recursive: true, force: true });
  }
})();
