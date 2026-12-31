const { strict: assert } = require("node:assert");
const { spawn, execFileSync } = require("node:child_process");
const fs = require("node:fs");
const { createServer } = require("node:net");
const { join } = require("node:path");
const { tmpdir } = require("node:os");
const { randomUUID } = require("node:crypto");
const { chromium } = require("playwright-core");

(async () => {
  const tmp = fs.mkdtempSync(join(tmpdir(), "mck-youtube-test-"));
  const fixture = join(tmp, "fixture.cjs");
  const helper = join(tmp, "youtube-keychain");
  const account = "test-" + randomUUID();
  const keyOne = "fake-youtube-key-001", keyTwo = "fake-youtube-key-002";
  const realKeychain = process.env.MCK_TEST_NATIVE_KEYCHAIN === "1";
  let server, browser;
  try {
    for (const file of ["desktop.cjs", "desktop-youtube.cjs"])
      fs.copyFileSync(join(__dirname, file), join(tmp, file));
    fs.copyFileSync(join(__dirname, "../Magic Class Kit.html"), join(tmp, "Magic Class Kit.html"));
    fs.writeFileSync(fixture, `
      global.fetch = async (url, options) => {
        const u = new URL(url);
        const key = options.headers["X-Goog-Api-Key"];
        if (u.origin !== "https://www.googleapis.com" || !["${keyOne}", "${keyTwo}"].includes(key))
          return new Response("server-only diagnostics " + key, {status: 403});
        if (u.pathname.endsWith("/i18nRegions"))
          return Response.json({items: [{id: "US"}]});
        if (u.pathname.endsWith("/search") && u.searchParams.get("safeSearch") === "strict" && !u.searchParams.has("key"))
          return Response.json({items: [{ id: {videoId: "12345678901"}, snippet: {
            title: key === "${keyOne}" ? "Garden" : "Flowers", channelTitle: "Fixture"
          }, extra: "discard me"}]});
        return new Response("", {status: 500});
      };
    `);
    if (realKeychain) {
      execFileSync("xcrun", ["swiftc", "-O", "-D", "KIT_TEST", join(__dirname, "youtube-keychain.swift"), "-o", helper]);
    } else {
      fs.writeFileSync(helper, `#!${process.execPath}
        const fs = require("node:fs");
        const p = require("node:path").join(__dirname, "fake-keychain");
        if (process.argv[2] === "save") fs.writeFileSync(p, fs.readFileSync(0));
        else if (!fs.existsSync(p)) process.exit(3);
        else if (process.argv[2] === "read") process.stdout.write(fs.readFileSync(p));
        else fs.unlinkSync(p);
      `, { mode: 0o700 });
    }
    const port = await new Promise((resolve, reject) => {
      const s = createServer().on("error", reject).listen(0, "127.0.0.1", () => {
        const p = s.address().port;
        s.close(() => resolve(p));
      });
    });
    const origin = "http://127.0.0.1:" + port, folder = join(tmp, "lessons");
    const start = async () => {
      server = spawn(process.execPath, ["--require", fixture, join(tmp, "desktop.cjs")], {
        env: { ...process.env, KIT_PORT: String(port), KIT_FOLDER: folder, KIT_TEST_ACCOUNT: account },
        stdio: "ignore",
      });
      for (let i = 0; i < 60; i++) {
        if (server.exitCode !== null) throw Error("Desktop server stopped");
        if (await fetch(origin + "/awake").then(r => r.ok).catch(() => false)) return;
        await new Promise(resolve => setTimeout(resolve, 50));
      }
      throw Error("Desktop server did not start");
    };
    const stop = () => new Promise(resolve => {
      if (server.exitCode !== null) return resolve();
      server.once("exit", resolve);
      server.kill();
    });
    await start();
    const headers = { "X-Kit": "youtube" };
    assert.equal((await fetch(origin + "/youtube/key", { headers })).status, 404);
    assert.equal((await fetch(origin + "/youtube/key", {
      method: "DELETE", headers: { ...headers, origin: "https://example.org", "sec-fetch-site": "cross-site" },
    })).status, 404);
    browser = await chromium.launch({ channel: "chrome" });
    let page = await browser.newPage({viewport:{width:1360,height:820}});
    const errors = [];
    const click = act => page.locator('[data-act="' + act + '"]:visible').first().click();
    const status = text => page.waitForFunction(wanted => document.querySelector("#ytNotice")?.textContent === wanted, text);
    const youtube = async () => {
      await page.locator(".area article").waitFor();
      if (await page.locator('dialog:modal [data-act="dismiss"]').first().isVisible())
        await page.locator('dialog:modal [data-act="dismiss"]').first().click();
      const link = page.locator('[data-act="YouTube"]:visible').first();
      if (!await link.isVisible()) await click("mediaShelf");
      await click("YouTube");
    };
    const open = async () => {
      page.setDefaultTimeout(10000);
      page.on("pageerror", error => errors.push(error.message));
      await page.route("https://i.ytimg.com/**", route => route.abort());
      await page.goto(origin);
      await youtube();
    };
    await open();
    await page.locator("#ytSettings summary").click();
    await page.locator("#rememberVideo").waitFor();
    assert.equal(await page.locator("#rememberVideo").isChecked(), true);
    await page.locator("#videoKey").fill(keyOne);
    await click("videoConnect");
    await status("Connected. This Mac will remember your key.");
    await click("videoTest");
    await status("YouTube connection works.");
    // The only page-visible API response is status, not the stored credential.
    const result = await page.evaluate(() => fetch("/youtube/key", {headers:{"X-Kit":"youtube"}}).then(r => r.json()));
    assert.deepEqual(result, {remembered:true});
    await page.context().close();
    await stop();
    await start();
    page = await browser.newPage({viewport:{width:1360,height:820}});
    await open();
    await page.getByText("Search inside the editor · Connected").waitFor();
    await page.locator("#ytQuery").fill("plants");
    await click("findVideo");
    await page.getByText("Garden", {exact:true}).waitFor();
    await page.locator("#ytSettings summary").click();
    await click("videoReplace");
    await page.locator("#videoKey").fill("rejected-key-001");
    await click("videoConnect");
    await status("Couldn’t verify the key. Check the key, API restrictions, and quota.");
    assert((await page.locator("#ytSettings").innerText()).includes("Saved in macOS Keychain"));
    await page.locator("#videoKey").fill(keyTwo);
    await click("videoConnect");
    await status("Connected. This Mac will remember your key.");
    await click("findVideo");
    await page.getByText("Flowers", {exact:true}).waitFor();
    await click("videoHit:0");
    await page.waitForFunction("page().items.some(o => o.site?.includes('12345678901'))");
    const serialized = await page.evaluate(async () =>
      JSON.stringify(library) + await projectFile().text() + await fullBackup().text() + await playerBlob(JSON.stringify(portable(project))).text()
    );
    assert(!serialized.includes(keyOne) && !serialized.includes(keyTwo));
    await click("videoDisconnect");
    await status("Disconnected.");
    await page.reload();
    await youtube();
    await page.locator("#ytSettings summary").click();
    await page.locator("#rememberVideo").waitFor();
    assert.deepEqual(errors, []);
    console.log("Verified remember, resume after restart, search, replace, disconnect, and no key in exports.");
  } finally {
    await browser?.close();
    if (server && server.exitCode === null && server.signalCode === null) {
      await new Promise(resolve => { server.once("exit", resolve); server.kill(); });
    }
    if (realKeychain && fs.existsSync(helper))
      try { execFileSync(helper, ["remove"], { env:{...process.env, KIT_TEST_ACCOUNT:account} }); } catch {}
    fs.rmSync(tmp, { recursive:true, force:true });
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
