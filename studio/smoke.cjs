const { chromium } = require("playwright-core");
(async () => {
  let b = await chromium.launch({ channel: "chrome", headless: true });
  try {
    let p = await b.newPage({ viewport: { width: 1360, height: 820 } });
    p.on("pageerror", (e) => console.log(e.message));
    p.setDefaultTimeout(2500);
    await p.goto("file://" + process.cwd() + "/../Magic Class Kit.html");
    let c = (a) =>
        p
          .locator('[data-act="' + a + '"]')
          .first()
          .click(),
      wait = () => p.waitForSelector(".area article");
    await wait();
    await p.screenshot({ path: "/tmp/magic-ui.png" });
    let run = async (s) => p.evaluate(s),
      check = async (s) => {
        if (!(await run(s))) throw Error(s);
        console.log("ok", s);
      };
    await c("previewMode");
    await check(
      "playing && previewOrigin && !!document.querySelector('.previewing aside[inert]')",
    );
    await drag(5, 750, 370);
    await check("!page().items[2].hidden&&project.pages[0].items[2].hidden");
    await c("reset");
    await check("page().items[2].hidden");
    await p.locator(".area .obj").nth(4).click();
    await check("!page().items[2].hidden");
    await c("editMode");
    await check("!playing&&selected().x===302&&page().items[2].hidden");
    await c("play");
    async function drag(i, x, y) {
      let a = await p.locator(".area article").boundingBox(),
        r = await p.locator(".area .obj").nth(i).boundingBox();
      await p.mouse.move(r.x + r.width / 2, r.y + r.height / 2);
      await p.mouse.down();
      await p.mouse.move(
        a.x + (x * a.width) / 960,
        a.y + (y * a.height) / 540,
        { steps: 10 },
      );
      await p.mouse.up();
    }
    await drag(5, 500, 450);
    await check("page().items[5].x===302");
    await drag(5, 750, 370);
    await check("page().items[5].x===706.5&&!page().items[2].hidden");
    await drag(3, 320, 390);
    await check("page().items[3].x>210");
    await c("reset");
    await p.locator(".area .obj").nth(4).click();
    await check("!page().items[2].hidden");
    await c("exit");
    await check("page().items[2].hidden");
    await c("Projects");
    await c("new");
    await c("asset:Red apple");
    await c("tab:Interact");
    await p.locator("[data-field=drag]").check();
    await c("addPage");
    await c("text");
    await p.locator("textarea").fill("Hello");
    await p.locator("textarea").blur();
    await p.waitForTimeout(200);
    await c("previewMode");
    await c("page:0");
    await check("idx===0&&playing");
    await c("editMode");
    await check("idx===1&&!playing&&selected().text==='Hello'");
    await p.reload();
    await wait();
    await check(
      "project.pages[1].items[0].text==='Hello'&&page().items[0].drag",
    );
    await c("duplicate");
    await c("undo");
    await check("page().items.length===1");
    await p.setInputFiles("#upload", "./test-image.png");
    await p.waitForTimeout(400);
    await check("page().items.length===2");
    let download = p.waitForEvent("download");
    await c("exportOptions");
    await c("export");
    let f = await (await download).path();
    await c("Projects");
    await p.setInputFiles("#importer", f);
    await p.waitForFunction("library.projects.length===3");
    await check(
      'library.projects.length===3&&library.assets[page().items[1].asset].url.startsWith("data:image")',
    );
    await c("Projects");
    await c("new");
    await c("asset:Gold star");
    await c("tab:Animate");
    await c("draw");
    await drag(0, 700, 200);
    await check("selected().path.length>3");
    await c("previewMode");
    await check(
      'node(page().items[0]).querySelector(".art").getAnimations().length===1',
    );
    await p.keyboard.press("Escape");
    await check("!playing&&selected().path.length>3");
    await c("play");
    await check(
      'node(page().items[0]).querySelector(".art").getAnimations().length===1',
    );
    await c("exit");
    await c("asset:Green apple");
    await c("tab:Interact");
    await p.selectOption("[data-field=click]", "Reveal");
    await p.selectOption("[data-field=to]", await run("page().items[0].id"));
    await c("addAction");
    await p.selectOption("[data-field=action-0]", "Hide");
    await c("play");
    await p.locator(".area .obj").nth(1).click();
    await check("!page().items[0].hidden&&page().items[1].hidden");
    await c("exit");
    await c("Projects");
    await c("new");
    await c("asset:Basket");
    await c("asset:Red apple");
    await c("tab:Interact");
    await p.locator("[data-field=drag]").check();
    await p.selectOption(
      "[data-field=target]",
      await run("page().items[0].id"),
    );
    await check("selected().snap&&selected().back");
  } finally {
    await b.close();
  }
})();
