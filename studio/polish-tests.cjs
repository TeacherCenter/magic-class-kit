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
    p.setDefaultTimeout(9500);
    await p.setViewportSize({ width: 1024, height: 720 });
    await p.goto(
      process.argv[2] || "file://" + process.cwd() + "/../Magic Class Kit.html",
    );
    await q(".area article").waitFor();
    if (await q("dialog").isVisible()) await c("dismiss");
    await v("openProject(demo())");
    await ok(
      '$("#status").offsetWidth && $("nav").scrollHeight<=$("nav").clientHeight && $("[data-act=guideOptions] svg").clientWidth',
    );
    await q(".jumpPanel").selectOption({ label: "When clicked" });
    await ok(
      '$(".right").scrollTop>0 && $("[data-field=click]").getBoundingClientRect().bottom<720',
    );
    await c("tab:Design");
    await q(".adjustments summary").click();
    await q("[data-field=verticalFlip]").check();
    await ok('$(".adjustments").open');
    await c("Images");
    await q("#search").fill("apple");
    await c("Frames");
    await c("Images");
    await ok('$("#search").value==="apple"');
    await q("#search").fill("");
    await v('$(".left").scrollTop=250');
    await c("Graphics");
    await c("Images");
    await ok('$(".left").scrollTop===250');
    await ok(
      '$(".left .topicBar").getBoundingClientRect().top>=$(".left h2").getBoundingClientRect().bottom',
    );
    await c("findTools");
    await q("#toolQuery").fill("guides");
    await p.keyboard.press("Enter");
    await q("#rulerToggle").waitFor();
    await p.keyboard.press("Escape");
    await p.keyboard.press("/");
    await q("#toolQuery").fill("reveal");
    await p.keyboard.press("Enter");
    await q("#ruleStudio").waitFor();
    await c("dismiss");
    await p.keyboard.press("Escape");
    await c("dupPage");
    await c("addPage");
    await c("page:0");
    await c("pageOverview");
    await q(".sortCard input").first().fill("Count the apples");
    await p.keyboard.press("Tab");
    await c("later:0");
    await ok('idx===1&&page().pageName==="Count the apples"');
    await c("copyPage:1");
    await ok(
      'project.pages.length===4&&project.pages[2].pageName.endsWith("copy")',
    );
    await c("pageUndo");
    await ok("project.pages.length===3&&idx===1");
    await q(".sortThumb").nth(1).dragTo(q(".sortThumb").nth(0));
    await ok('idx===0&&page().pageName==="Count the apples"');
    await c("jumpPage:0");
    await v(`selectMany(page().items.slice(-2));render()`);
    await c("previewMode");
    await c("page:2");
    await c("editMode");
    await ok("selection().length===2&&idx===0");
    await v('selectMany([page().items.at(-1)]);right="Interact";render()');
    await p.screenshot({ path: "/tmp/editor11.png" });
    await c("pageOverview");
    await q("dialog").screenshot({ path: "/tmp/pages11.png" });
    await c("dismiss");
    await c("findTools");
    await q("#toolQuery").fill("image");
    await q("dialog").screenshot({ path: "/tmp/tools11.png" });
    await c("dismiss");
    await p.reload();
    await q(".area article").waitFor();
    await ok(
      'project.pages[0].pageName==="Count the apples"&&project.pages.length===3',
    );
    assert.deepEqual(errors, []);
  } finally {
    await b.close();
  }
})();
