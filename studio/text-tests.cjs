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
    let dims = () => v("(({x,y,w,h})=>({x,y,w,h}))(selected())");
    async function pull(selector, dx, dy) {
      const b = await q(".area .chosen " + selector).boundingBox();
      const x = b.x + b.width / 2,
        y = b.y + b.height / 2;
      await p.mouse.move(x, y);
      await p.mouse.down();
      await p.mouse.move(x + dx, y + dy, { steps: 6 });
      await p.mouse.up();
    }
    await c("Text");
    await c("text");
    const edit = async (value) => {
      let el = q("textarea[data-field=text]");
      await el.fill(value);
      await el.blur();
    };
    await edit("Hi");
    const initial = await dims();
    await c("fitText");
    const fit = await dims();
    console.log(initial, fit);
    await ok("selected().size===54&&selected().h<80&&selected().w<100");
    assert.equal(initial.x + initial.w / 2, fit.x + fit.w / 2);
    await c("undo");
    assert.deepEqual(await dims(), initial);
    await pull("[data-edge=right]", -80, 10);
    await ok("selected().size===54&&selected().w<490&&selected().h===115");
    await pull("[data-edge=top]", 0, 65);
    await ok("selected().size===54&&selected().h<115&&selected().h>=60");
    await pull("[data-edge=bottom]", 0, 30);
    await pull("[data-edge=left]", 50, 0);
    await ok("selected().size===54&&selected().w<400&&selected().h>70");
    await edit("Good\nmorning");
    await c("fitText");
    await ok("selected().size===54&&selected().h>=122&&selected().h<130");
    await pull("[data-edge=right]", -60, 0);
    await ok(
      'selected().h>=180&&selected().size===54&&node(selected()).querySelector(".txt>div").offsetHeight<=selected().h',
    );
    const last = await dims();
    await p.reload();
    await q(".area article").waitFor();
    if (await q("dialog").isVisible()) await c("dismiss");
    assert.deepEqual(await dims(), last);
    await c("previewMode");
    await ok('!$(".area .edgeGrip")');
    assert.deepEqual(errors, []);
  } finally {
    await b.close();
  }
})();
