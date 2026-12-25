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
    await c("Elements");
    await c("shape:Square");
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
    const initial = await dims();
    await pull("[data-edge=right]", 62, 22);
    let a = await dims();
    assert(a.w > initial.w && initial.h === a.h && a.x === initial.x);
    await c("undo");
    assert.deepEqual(await dims(), initial);
    await c("redo");
    await pull("[data-edge=left]", -30, 13);
    let d = await dims();
    assert(
      d.x < a.x &&
        d.w > a.w &&
        Math.abs(d.x + d.w - a.x - a.w) < 0.01 &&
        d.h === a.h,
    );
    await pull("[data-edge=top]", 15, -20);
    let t = await dims();
    assert(t.y < d.y && t.h > d.h && t.w === d.w);
    await pull("[data-edge=bottom]", 24, 25);
    let u = await dims();
    assert(u.h > t.h && u.w === t.w && u.y === t.y);
    await pull(".handle", 25, 25);
    let z = await dims();
    assert(z.w > u.w && Math.abs(z.w / z.h - u.w / u.h) < 0.001);
    for (const n of [16, 40, 64]) {
      assert.equal(await q(".left .card").count(), n);
      if (n < 64) await c("more");
    }
    await q(".left .card").nth(43).locator(".tile").click();
    await ok("page().items.length===2&&!!selected().asset");
    await p.reload();
    await q(".area article").waitFor();
    assert.deepEqual(await v("(({x,y,w,h})=>({x,y,w,h}))(page().items[0])"), z);
    assert.deepEqual(errors, []);
    console.log(
      "passed all edges, corner, undo/redo, pagination, insertion, reload",
    );
  } finally {
    await b.close();
  }
})();
