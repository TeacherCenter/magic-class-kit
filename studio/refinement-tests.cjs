// Run in fresh browser contexts, never against the teacher's project database.
const { chromium } = require("playwright-core");
const assert = require("node:assert/strict");
const { pathToFileURL } = require("node:url");
const fs = require("node:fs");
const path = require("node:path");
const tmp = fs.mkdtempSync(
  path.join(require("node:os").tmpdir(), "kit-check-"),
);
(async () => {
  const browser = await chromium.launch({ channel: "chrome" });
  const errors = [];
  async function tab() {
    const p = await browser.newPage({ viewport: { width: 1360, height: 820 } });
    p.setDefaultTimeout(6000);
    p.on("pageerror", (e) => {
      errors.push(e.message);
      console.error(e.message);
    });
    return p;
  }
  try {
    const p = await tab(),
      q = (s) => p.locator(s),
      click = (key) =>
        q('[data-act="' + key + '"]')
          .first()
          .click();
    const shot = async (name) => {
      if (process.env.KIT_SHOTS)
        await p.screenshot({
          path: path.join(process.env.KIT_SHOTS, name + ".png"),
        });
    };
    const size = async () =>
      Math.round((await q(".area article").boundingBox()).width);
    await p.goto(pathToFileURL(path.resolve("../Magic Class Kit.html")).href);
    await q(".area article").waitFor();
    const id = await p.evaluate(() => project.id);
    console.log("Desktop canvas", await size());
    await shot("editor");
    await click("exportOptions");
    await shot("export");
    await q("#exports summary").click();
    await q("#hostedKit").fill("file:///private/test");
    assert(await q('[data-act="copyEmbed"]').isDisabled());
    await q("#hostedKit").fill("https://example.org/lesson.play.html");
    assert(
      (await q("#embedKit").inputValue()).includes(
        'src="https://example.org/lesson.play.html"',
      ),
    );
    const picture = p.waitForEvent("download");
    await click("savePicture");
    const png = fs.readFileSync(await (await picture).path());
    assert.equal(png.readUInt32BE(16), 960);
    assert.equal(png.readUInt32BE(20), 540);
    assert(
      png.length > 120000,
      "Expected the illustration and background in the PNG",
    );
    if (process.env.KIT_SHOTS)
      fs.writeFileSync(path.join(process.env.KIT_SHOTS, "activity.png"), png);
    if (process.env.KIT_SHOTS) {
      await click("exportOptions");
      const download = p.waitForEvent("download");
      await click("playFile");
      await (
        await download
      ).saveAs(path.join(process.env.KIT_SHOTS, "Apple-picking.play.html"));
    }
    for (const width of [390, 480, 600, 768]) {
      await p.setViewportSize({ width, height: 720 });
      await p.waitForFunction(() => {
        const header = document.querySelector("header");
        const tools = document.querySelector(".workspaceTools");
        const canvas = document.querySelector(".area article").getBoundingClientRect();
        const panel = document.querySelector(".right").getBoundingClientRect();
        return header.scrollWidth <= innerWidth && tools.scrollWidth <= tools.clientWidth &&
          canvas.width > 200 && (canvas.bottom <= panel.top || canvas.right <= panel.left + 1);
      });
      for (const key of ["play", "exportOptions", "focusCanvas"]) {
        await q('[data-act="' + key + '"]').first().click({ trial: true });
      }
    }
    await p.setViewportSize({ width: 1024, height: 720 });
    await p.waitForFunction(() => Math.round(document.querySelector(".area article").getBoundingClientRect().width) >= 665);
    assert((await size()) >= 665);
    console.log("Laptop canvas", await size());
    await shot("compact");
    await click("focusCanvas");
    console.log("Focused canvas", await size());
    assert((await size()) > 930);
    assert(!(await q("nav").isVisible()));
    await shot("focus");
    await click("previewMode");
    await click("editMode");
    await p.keyboard.press("Escape");
    assert(await q(".right").isVisible());
    assert.equal(await p.evaluate(() => selected().name), "Red apple");
    await click("Images");
    await q("#search").fill("apple");
    await click("tab:Interact");
    await click("Images");
    assert.equal(await q("#search").inputValue(), "apple");
    await click("tab:Interact");
    await click("quickReveal");
    await shot("connect");
    await q(".area .obj").nth(2).click();
    await click("ruleSave");
    assert(
      await p.evaluate(() => selected().rules[0].to === page().items[2].id),
    );
    await click("previewMode");
    await q(".area .obj").nth(5).click();
    assert(await q(".area .obj").nth(2).isVisible());
    await click("editMode");
    await click("undo");
    await q(".area .obj").nth(4).click();
    await click("choose");
    await p.keyboard.press("Escape");
    assert(!(await p.evaluate(() => selected().drag)));
    await click("choose");
    await q(".area .obj").nth(1).focus();
    await p.keyboard.press("Enter");
    assert(await p.evaluate(() => selected().target === page().items[1].id));
    await click("undo");
    await click("scenes");
    await shot("scenes");
    await click("setScene:Under the sea");
    assert.equal(await p.evaluate(() => page().bg), "Under the sea");
    await click("scenes");
    await click("bgEdit");
    await q("#bgScale").fill("140");
    await click("bgApply");
    await click("scenes");
    await click("setScene:Sunny classroom");
    await click("undo");
    assert(await p.evaluate(() => page().placement.zoom === 1.4));
    await click("Projects");
    await click("startDesk:scene");
    await click("newScene:Starry night");
    await q("#title").fill("Night sky");
    await q("#title").blur();
    await click("Projects");
    await shot("projects");
    await click("presentDesk:" + id);
    assert(await q(".player").isVisible());
    await click("exit");
    assert(await q("#desk").isVisible());
    await click("open:" + id);
    await click("addPage");
    await p.setInputFiles("#upload", "test-image.png");
    await p.waitForFunction(() => selected()?.name === "test-image.png");
    await q("#title").fill("A <" + "/script> and B");
    await q("#title").blur();
    await click("page:0");
    await click("exportOptions");
    const downloaded = p.waitForEvent("download");
    await click("playFile");
    const file = path.join(tmp, "activity.html");
    await (await downloaded).saveAs(file);
    const html = fs.readFileSync(file, "utf8");
    assert(!html.includes("Night sky"));
    assert(!html.includes("A <" + "/script> and B"));
    const viewer = await tab();
    await viewer.context().setOffline(true);
    await viewer.goto(pathToFileURL(file).href);
    await viewer.locator(".player article").waitFor();
    assert.equal(await viewer.title(), "A <" + "/script> and B");
    assert.equal(await viewer.locator("[data-act=exit],aside,nav").count(), 0);
    await viewer.keyboard.press("Escape");
    assert(await viewer.locator(".player").isVisible());
    assert(
      await viewer.evaluate(
        () => !db && !tabChannel && page().bg === "Under the sea",
      ),
    );
    await viewer.locator(".area .obj").nth(4).click();
    assert(await viewer.locator(".area .obj").nth(2).isVisible());
    await viewer.locator("[data-act=reset]").click();
    assert(!(await viewer.locator(".area .obj").nth(2).isVisible()));
    await viewer.locator("[data-act=next]").click();
    await viewer
      .locator(".area .obj img")
      .first()
      .evaluate((i) => i.decode());
    assert(
      await viewer.evaluate(
        () =>
          idx === 1 &&
          document.querySelector(".area .obj img").naturalWidth > 0,
      ),
    );
    // Capture the print layout while printKit has its pages mounted.
    await p.evaluate(() => {
      window.print = () => {
        window.printCount =
          document.querySelectorAll("#printKit article").length;
        window.printClone = document.querySelector("#printKit").cloneNode(true);
      };
    });
    await click("exportOptions");
    await click("printKit");
    await p.waitForFunction(() => window.printCount === 2);
    assert.equal(await q("#printKit").count(), 0);
    await p.evaluate(() => document.body.append(window.printClone));
    const pdf = await p.pdf({ preferCSSPageSize: true, printBackground: true });
    assert.equal(
      (pdf.toString("latin1").match(/\/Type \/Page\b/g) || []).length,
      2,
    );
    if (process.env.KIT_SHOTS)
      fs.writeFileSync(path.join(process.env.KIT_SHOTS, "print.pdf"), pdf);
    assert.deepEqual(errors, []);
    console.log(
      "Panel switching, focus, links, backgrounds, direct launch, offline HTML and print layout passed.",
    );
  } finally {
    await browser.close();
    fs.rmSync(tmp, { recursive: true, force: true });
  }
})();
