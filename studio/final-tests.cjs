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
    await p.goto("file://" + process.cwd() + "/../Magic Class Kit.html");
    await q(".area article").waitFor();
    await c("Projects");
    await c("deskFolder");
    await q("#deskName").fill("Circle time");
    await c("makeFolder");
    await c("new");
    let id = await v("project.id");
    await c("Embed");
    await q("#embedUrl").fill("javascript:alert(1)");
    await c("insertSite");
    await ok("!page().items.length");
    await q("#embedUrl").fill(
      '<iframe src="https://example.org/lesson" allow="camera"></iframe>',
    );
    await c("insertSite");
    await ok('selected().site==="https://example.org/lesson"');
    await p.route("https://example.org/lesson", (r) =>
      r.fulfill({
        contentType: "text/html",
        body: '<button onclick="this.innerText=42">Try</button>',
      }),
    );
    await c("previewMode");
    await c("loadSite:" + (await v("page().items[0].id")));
    let frame = p.frameLocator(".area iframe");
    await frame.locator("button").click();
    assert.equal(await frame.locator("button").textContent(), "42");
    await c("editMode");
    await c("YouTube");
    await q("#embedUrl").fill("https://youtu.be/abcdefghijk?t=1m2s");
    await c("insertSite");
    await ok(
      'parseSite(selected().site).frame.endsWith("abcdefghijk?start=62")',
    );
    await p.route("https://www.youtube-nocookie.com/**", (r) =>
      r.fulfill({ contentType: "text/html", body: "<p>Player test</p>" }),
    );
    await c("play");
    await c("loadSite:" + (await v("page().items[1].id")));
    await frame.locator("p").waitFor();
    await c("exit");
    await c("Projects");
    await c("starProject:" + id);
    await c("manageDesk:" + id);
    await q("#deskName").fill("Morning meeting");
    await q("#deskTemplate").check();
    await c("saveDesk:" + id);
    await ok("library.desks[project.id].folder===library.projectFolders[0].id");
    await c("versions:" + id);
    await q("#deskName").fill("Before Friday");
    await c("saveVersion");
    await c("recover:0");
    await ok('project.name.includes("restored")&&page().items.length===2');
    await c("Projects");
    await c("deskView:template");
    await c("open:" + id);
    await ok('project.name.includes("copy")');
    await q("#title").fill("Friday's activities");
    await q("#title").blur();
    await c("Projects");
    await p.screenshot({ path: "/tmp/home7.png" });
    await c("deskView:star");
    await ok('document.querySelectorAll(".deskCard").length===1');
    await c("dismiss");
    let backup = await v("projectFile().text()"),
      bundle = await v("fullBackup().text()");
    await p.reload();
    await q(".area article").waitFor();
    await ok("library.projects.length===4&&page().items.length===2");
    // Use an independent browser profile for the restore test. Never write to the live desktop library.
    const oldPage = p;
    p = await b.newPage({ viewport: { width: 1360, height: 820 } });
    p.on("pageerror", e => errors.push(e));
    p.setDefaultTimeout(6500);
    await p.goto(oldPage.url());
    await q(".area article").waitFor();
    if (!(await q("dialog").isVisible())) await c("Projects");
    await q("#importer").setInputFiles({
      name: "old.magic.json",
      mimeType: "application/json",
      buffer: Buffer.from(backup),
    });
    await p.waitForFunction("library.projects.length===2");
    await ok('page().items[0].site.includes("example.org")');
    await c("YouTube");
    await q(".left details summary").first().click();
    await q("#videoKey").fill("dummy");
    await c("videoConnect");
    await p.route("https://www.googleapis.com/**", (r) =>
      r.fulfill({
        json: {
          items: [
            {
              id: { videoId: "12345678901" },
              snippet: { title: "Garden", channelTitle: "Test" },
            },
          ],
        },
      }),
    );
    await p.route("https://i.ytimg.com/**", (r) => r.abort());
    await q("#ytQuery").fill("trees");
    await c("findVideo");
    await c("videoHit:0");
    await ok('selected().name==="Garden"&&page().items.length===3');
    assert(!(await v("projectFile().text()")).includes("dummy"));
    await c("Projects");
    await q("#importer").setInputFiles({
      name: "transfer.magic.json",
      mimeType: "application/json",
      buffer: Buffer.from(bundle),
    });
    await p.waitForFunction("library.projects.length===6");
    await ok(
      'library.projectFolders[0].name==="Circle time"&&Object.values(library.desks).some(d=>d.template&&d.star)',
    );
    assert.equal(errors.length, 0);
  } finally {
    await b.close();
  }
})();
