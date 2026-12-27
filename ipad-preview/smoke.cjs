const assert = require("node:assert/strict");
const fs = require("node:fs");
const http = require("node:http");
const os = require("node:os");
const path = require("node:path");
const { webkit, devices } = require("playwright-core");
const build = require("./build.cjs");

const temp = fs.mkdtempSync(path.join(os.tmpdir(), "mck-ipad-smoke-"));
const { dir } = build(path.join(temp, "client"));
const mime = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css",
  ".png": "image/png", ".webmanifest": "application/manifest+json" };
let requests = [];
const server = http.createServer((req, res) => {
  requests.push(req.url);
  const match = /^\/preview\/(index\.html|manifest\.webmanifest|icon\.png|install\.js|touch\.css|sw\.js)?$/.exec(req.url);
  if (!match) return res.writeHead(404).end();
  const file = match[1] || "index.html";
  res.writeHead(200, { "Content-Type": mime[path.extname(file)] });
  fs.createReadStream(path.join(dir, file)).pipe(res);
});
const action = (p, name) => p.locator(`[data-act="${name}"]`).first();
const opened = (p) => p.locator('header input[aria-label="Project name"]').waitFor({ timeout: 12000 });
async function gesture(locator, dx, dy) {
  await locator.evaluate((el, [dx, dy]) => {
    const r = el.getBoundingClientRect(), x = r.x + r.width / 2, y = r.y + r.height / 2;
    const ev = (name, xx, yy) => new PointerEvent(name, {
      bubbles: true, cancelable: true, pointerId: 41, pointerType: "touch", isPrimary: true,
      clientX: xx, clientY: yy, buttons: name === "pointerup" ? 0 : 1,
    });
    el.dispatchEvent(ev("pointerdown", x, y));
    el.dispatchEvent(ev("pointermove", x + dx, y + dy));
    el.dispatchEvent(ev("pointerup", x + dx, y + dy));
  }, [dx, dy]);
}
async function run() {
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const base = `http://127.0.0.1:${server.address().port}/preview/`;
  const launch = process.env.MCK_WEBKIT ? { executablePath: process.env.MCK_WEBKIT } : {};
  const browser = await webkit.launch(launch);
  try {
    const ipad = await browser.newContext(devices["iPad Pro 11 landscape"]), errors = [];
    const p = await ipad.newPage();
    p.setDefaultTimeout(8000);
    p.on("pageerror", (e) => errors.push(e.message));
    await p.goto(base);
    await opened(p);
    await p.waitForFunction(() => navigator.serviceWorker.controller, null, {timeout: 15000});
    assert.equal(await p.evaluate(() => matchMedia("(pointer: coarse)").matches), true);
    assert.equal(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);

    const title = p.getByRole("textbox", { name: "Project name" });
    await title.tap();
    await title.fill("iPad smoke lesson");
    await title.press("Tab");
    const apple = p.locator('.area .obj.grab[aria-label="Red apple"]');
    await apple.tap();
    const id = await apple.getAttribute("data-id");
    const active = p.locator(`.area .obj[data-id="${id}"]`);
    const before = await active.boundingBox();
    await gesture(active, 34, 16);
    const moved = await active.boundingBox();
    assert.ok(moved.x > before.x + 20, "editor did not move the object");
    const handle = active.locator(".handle");
    await handle.waitFor();
    await gesture(handle, 28, 22);
    assert.ok((await active.boundingBox()).width > moved.width + 12, "editor did not resize the object");

    const ids = await p.evaluate((id) => ({ basket: find(id).target, star: find(id).reveal }), id);
    await action(p, "play").tap();
    await p.locator("main.player").waitFor();
    const star = p.locator(`.area .obj[data-id="${ids.star}"]`);
    assert.equal(await star.isVisible(), false);
    const from = await active.boundingBox();
    const to = await p.locator(`.area .obj[data-id="${ids.basket}"]`).boundingBox();
    await gesture(active, to.x + to.width / 2 - from.x - from.width / 2,
                  to.y + to.height / 2 - from.y - from.height / 2);
    await star.waitFor();
    await action(p, "reset").tap();
    assert.equal(await star.isVisible(), false);
    await action(p, "exit").tap();
    await opened(p);

    await action(p, "addPage").tap();
    assert.equal(await p.locator('section footer [data-act^="page:"]').count(), 2);
    await action(p, "exportOptions").tap();
    const copy = p.getByRole("button", { name: "Editable project · .magic.json" });
    const [download] = await Promise.all([p.waitForEvent("download"), copy.tap()]);
    const exported = path.join(temp, "sample.magic.json");
    await download.saveAs(exported);
    assert.ok(JSON.stringify(JSON.parse(fs.readFileSync(exported, "utf8"))).includes("iPad smoke lesson"));

    const clean = await browser.newContext(devices["iPad Pro 11"]);
    const q = await clean.newPage(); q.setDefaultTimeout(8000);
    q.on("pageerror", (e) => errors.push(e.message));
    await q.goto(base);
    await opened(q);
    assert.notEqual(await q.getByRole("textbox", {name:"Project name"}).inputValue(), "iPad smoke lesson");
    await q.locator("#importer").setInputFiles(exported);
    await q.waitForFunction(() => document.querySelector("#title")?.value === "iPad smoke lesson");
    assert.equal(await q.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
    await clean.close();

    await p.waitForFunction(() => document.querySelector("#status")?.textContent?.startsWith("Saved"));
    await p.close();
    const previous = requests.length;
    const offline = await ipad.newPage();
    offline.on("pageerror", (e) => errors.push(e.message));
    // Disable the actual server. This tests a cold navigation, not an already-open tab.
    server.closeAllConnections();
    await new Promise((resolve) => server.close(resolve));
    await offline.goto(base);
    await opened(offline);
    assert.equal(await offline.getByRole("textbox", {name:"Project name"}).inputValue(), "iPad smoke lesson");
    assert.equal(requests.length, previous);
    assert.ok(!requests.some((url) => /^\/(library|awake)/.test(url)), "preview touched Mac save endpoints");
    assert.deepEqual(errors, []);
    console.log("Passed: iPad-sized WebKit touch taps, simulated touch drag and resize, Present drop/reset, portrait import, export, isolated storage and offline reopen.");
  } finally {
    await browser.close();
    if (server.listening) server.close();
    fs.rmSync(temp, { recursive: true, force: true });
  }
}
run().catch((e) => {console.error(e);process.exitCode = 1;});
