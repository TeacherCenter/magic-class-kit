const {chromium}=require("playwright-core");
const assert=require("node:assert/strict");
const path=require("node:path");
(async()=>{
  const b=await chromium.launch({channel:"chrome"});
  try {
    const p=await b.newPage({viewport:{width:1360,height:830}});
    const errors=[];
    p.on("pageerror",e=>{errors.push(e.message);console.error(e.message)});
    p.setDefaultTimeout(5000);
    const q=s=>p.locator(s), click=k=>q('[data-act="'+k+'"]:visible').first().click();
    const shot=async name=>{
      if(!process.env.KIT_SHOTS)return;
      await p.evaluate(()=>Promise.all([...document.images].map(a=>a.decode().catch(()=>{}))));
      await p.screenshot({path:path.join(process.env.KIT_SHOTS,name+".png")});
    };
    await p.route("http://127.0.0.1:49371/**",r=>r.request().resourceType()==="document"?
      r.fulfill({path:path.resolve("../Magic Class Kit.html"),contentType:"text/html"}):r.fulfill({status:404}));
    await p.goto("http://127.0.0.1:49371/");
    await click("new");
    async function open(k){
      if(k==="choice"){await click("Activities");await click("make:games");}
      else if(!await q('[data-act="make:'+k+'"]:visible').count())await click("classShelf");
      await click("make:"+k);
      await q("#ccMode").waitFor();
    }
    for(const k of ["feelings","schedule","first","jobs","centers","attendance","vote","choice","weather"]){
      await open(k);
      if(k==="attendance"){
        await q(".classCards summary").click();
        await q(".classCards textarea").fill("Blue\nGreen\nRed");
        await q(".classCards details button").click();
        assert.equal(await q(".ccRow").count(),3);
        assert.equal(await q(".ccRow input").first().inputValue(),"Blue");
      }
      if(k==="vote")await q("#ccMode").selectOption("both");
      assert.equal(await q("#wkIssue").innerText(),"");
      await shot(k);
      await click("tryDraft");
      await shot(k+"-board");
      if(k!=="attendance")assert.equal(await q(".area .ccFace img,.area .ccVote").count(),await p.evaluate(()=>lessonTools.trial.form.querySelectorAll(".ccRow").length));
      if(k==="vote"){
        await q(".area .voteBox").first().click();
        assert.equal(await q(".area .voteBox b").first().innerText(),"1");
      }
      await click("exit");
      if(k!=="weather")await click("dismiss");
    }
    await q("#ccMulti").check();
    await q("#ccMode").selectOption("pictures");
    await q("#ccLayout").selectOption("row");
    assert.equal(await q(".wkPreview .ccFace strong").count(),0);
    await click("tryDraft");
    await q(".area .ccFace").first().click();
    await q(".area .ccFace").last().click();
    assert.equal(await q(".area .ccMarked").count(),2);
    await shot("multiple");
    await click("exit");
    await q("#ccMode").selectOption("words");
    assert.equal(await q(".wkPreview .ccFace").count(),0);
    await q("#ccMode").selectOption("both");
    await q("#ccLayout").selectOption("0");
    const rows=q(".ccRow");
    await rows.first().locator("button").first().dragTo(rows.nth(2));
    assert.equal(await rows.nth(2).locator("input").first().inputValue(),"Sunny");
    await rows.nth(2).locator("button").first().press("ArrowUp");
    assert.equal(await rows.nth(1).locator("input").first().inputValue(),"Sunny");
    await q('[data-cc="add"]').click();
    assert.match(await q("#wkIssue").innerText(),/label/);
    await rows.last().locator('[data-cc="pick"]').click();
    await shot("picker");
    await q(".ccPicker input[type=search]").fill("rainbow");
    await q('[data-art="sticker-rainbow"]').click();
    assert.equal(await rows.last().locator("input").first().inputValue(),"Rainbow");
    await rows.last().locator('[data-cc="delete"]').click();
    await rows.first().locator('[data-cc="pick"]').click();
    await q('.ccPicker input[type=file]').setInputFiles(path.resolve("test-image.png"));
    await q(".ccPicker").waitFor({state:"hidden"});
    await rows.first().locator("input").first().fill("My photo");
    await rows.first().locator("input[type=color]").fill("#283459");
    await click("make:apply");
    await click("play");
    assert.equal(await q("#toast").innerText(),"");
    await q(".area .ccFace").first().click();
    await click("saved:save");await q("nav").waitFor();await p.reload();
    await q(".continueCard").waitFor();
    await click(await q(".continueCard button").getAttribute("data-act"));
    await q('#room [data-act^="saved:run/"]').click();
    await q("#rmSaved").waitFor();
    assert.match(await q(".area .ccMarked").innerText(),/My photo/);
    assert(await p.evaluate(async()=>{
      const o=page().items.find(a=>a.text==="My photo");
      await document.querySelector(".area .ccMarked img").decode();
      return o.labelColor==="#283459" && !!portable(project).assets[o.asset];
    }));
    assert.deepEqual(errors,[]);
  }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
