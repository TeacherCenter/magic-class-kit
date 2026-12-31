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
    const choose = async (name) =>
      q(".topicGrid button").filter({ hasText: name }).first().click();
    await c("browseTopics");
    console.log("topics", await q(".topicGrid button").count());
    await q(".topicGrid img").evaluateAll((list) =>
      Promise.all(list.map((i) => i.decode())),
    );
    await q("dialog").screenshot({ path: "/tmp/topics.png" });
    await q("#topicSearch").fill("farm");
    assert.equal(await q(".topicGrid button:visible").count(), 1);
    await choose("Farm");
    await q("#search").fill("cow");
    // Farm now includes all three illustrated versions as well as the original clips.
    assert.deepEqual((await v("localResults()")).sort(), [
      "clip-cow", "clip-cow-face", "clip-ox", "coloring-cow", "paper-cow", "sticker-cow"
    ]);
    await c("fav:clip-cow");
    await q("#collection").selectOption("favorites");
    await c("browseTopics");
    await choose("Farm");
    await ok('localResults().join()==="clip-cow"');
    await c("shelf:clip");
    await c("browseTopics");
    await choose("Weather");
    await ok(
      'localResults().includes("clip-rainbow")&&!localResults().includes("clip-cow")',
    );
    await p.setViewportSize({ width: 1100, height: 660 });
    await c("Elements");
    await c("browseTopics");
    await choose("Fruit");
    await c("more");
    await ok(
      'localResults().includes("clip-watermelon")&&document.querySelectorAll("#tiles .card").length>16',
    );
    await c("asset:clip-watermelon");
    await ok('selected().asset==="clip-watermelon"');
    await c("topic:all");
    await c("shape:Star");
    await q("#search").fill("frog");
    await c("asset:clip-frog");
    await p.setInputFiles("#upload", "test-image.png");
    await p.waitForFunction('selected()?.name==="test-image.png"');
    let key = await v("selected().asset");
    await c("manage:" + key);
    await q("#imageTopic").selectOption({ label: "School" });
    await c("saveEntry:" + key);
    await p.reload();
    await q(".area article").waitFor();
    if (await q("dialog").isVisible()) await c("dismiss");
    await c("Uploads");
    await c("browseTopics");
    await choose("School");
    await ok('localResults().length===1&&category==="School"');
    assert.equal(errors.length, 0);
  } finally {
    await b.close();
  }
})();
