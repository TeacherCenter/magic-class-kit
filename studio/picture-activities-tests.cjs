const assert = require("node:assert/strict");
const { chromium } = require("playwright-core");
const { mkdtempSync, rmSync } = require("node:fs");
const { tmpdir } = require("node:os");
const path = require("node:path");
const { pathToFileURL } = require("node:url");

(async () => {
  const b=await chromium.launch(process.env.MCK_TEST_CHROME
    ? {executablePath:process.env.MCK_TEST_CHROME} : {channel:"chrome"});
  const folder=mkdtempSync(path.join(tmpdir(),"picture-activities-"));
  try {
    const p=await b.newPage({viewport:{width:1280,height:820},hasTouch:true});
    const errs=[];
    p.on("pageerror",error=>errs.push(error.message));
    p.setDefaultTimeout(6000);
    const q=s=>p.locator(s), v=s=>p.evaluate(s);
    const click=key=>q('[data-act="'+key+'"]').first().click();
    const ready=()=>q(".area article").waitFor();
    const obj=id=>q('.area [data-id="'+id+'"]');
    await p.goto(pathToFileURL(path.resolve("../Magic Class Kit.html")).href);
    await ready();
    await click("Projects"); await click("new"); await click("Activities");
    await click("preset:pictureMatch");
    await q("#gameTitle").fill("Match the pictures");
    await click("gameAdd"); await click("gameBuild");
    assert.match(await q("#gameStatus").textContent(),/Choose both pictures/);
    await click("gamePick:3-0");
    await q("#gameImageSearch").fill("Basket");
    await q("#gameImageResults").getByRole("button",{name:"Basket",exact:true}).first().click();
    await click("gameSame:3"); await click("gameBuild");
    assert.equal(await v("project.pages.length"),1);
    let source=await v("page().items.filter(o=>o.drag).map(o=>({id:o.id,target:o.target,x:o.x,y:o.y}))");
    assert.equal(source.length,4);
    assert(await v("page().items.filter(o=>o.drag).every(o=>o.snap&&o.back&&o.freeze&&find(o.target)?.zone==='drop')"));
    await click("undo"); assert.equal(await v("page().items.length"),0);
    await click("redo"); assert.equal(await v("page().items.filter(o=>o.drag).length"),4);

    await click("previewMode");
    async function drag(a,d){
      const from=await obj(a).boundingBox(), to=await obj(d).boundingBox();
      await p.mouse.move(from.x+from.width/2,from.y+from.height/2);
      await p.mouse.down();
      await p.mouse.move(to.x+to.width/2,to.y+to.height/2,{steps:12});
      await p.mouse.up();
    }
    await drag(source[0].id,source[1].target);
    assert.deepEqual(await v(`[find("${source[0].id}").x,find("${source[0].id}").y]`),[source[0].x,source[0].y]);
    assert.equal(await v("page().items.find(o=>o.widget==='counter').count||0"),0);
    for(const a of source)await drag(a.id,a.target);
    assert(await v("page().items.filter(o=>o.scored).every(o=>!o.drag)"));
    assert.equal(await v("page().items.find(o=>o.widget==='counter').count"),4);
    assert.equal(await v("page().items.find(o=>o.text==='✓ All matched!').hidden"),false);
    await click("reset");
    assert(await v("page().items.find(o=>o.text==='✓ All matched!').hidden"));
    await obj(source[0].id).focus(); await p.keyboard.press("Enter");
    await obj(source[0].target).focus(); await p.keyboard.press("Enter");
    assert.equal(await v("page().items.find(o=>o.widget==='counter').count"),1);
    await click("editMode");
    assert(await v("page().items.filter(o=>o.drag).length===4 && !page().items.some(o=>o.scored)"));

    await click("preset:pictureQuiz");
    await q("#gameTitle").fill("Point to it");
    await click("gamePick:0-prompt"); await q("#gameImageSearch").fill("Gold star");
    await q("#gameImageResults").getByRole("button",{name:"Gold star",exact:true}).first().click();
    await click("gameAdd"); await click("gameBuild");
    assert.match(await q("#gameStatus").textContent(),/question 3/i);
    await click("gameRemove:2"); await click("gameBuild");
    assert.equal(await v("project.pages.length"),3);
    assert.equal(await v("idx"),1);
    assert(await v("page().items.some(o=>o.alt==='Clue: Gold star')"));
    assert(await v("page().items.find(o=>o.click==='Go to page').pageTarget===project.pages[2].linkId"));
    // Selecting the answer on the canvas must edit the same picture that plays.
    const editableAnswer=await v("page().items.find(o=>o.click==='Reveal'&&o.actions).id");
    const answerBox=await obj(editableAnswer).boundingBox();
    await p.mouse.click(answerBox.x+answerBox.width/2,answerBox.y+answerBox.height/2);
    assert.equal(await v("sel"),editableAnswer,"a completion picture intercepted the answer selection");
    await click("tab:Design");
    await click("swapImage");
    await q("#swapQuery").fill("frog");
    await q("#swapGrid button").first().click();
    assert.equal(await v("selected().asset"),"clip-frog");
    await click("play");
    const ids=async()=>v(`Object.fromEntries(Object.entries({
      wrong:page().items.find(o=>o.click==='Reveal'&&!o.actions),
      right:page().items.find(o=>o.click==='Reveal'&&o.actions),
      next:page().items.find(o=>o.click==='Go to page')
    }).map(([k,o])=>[k,o?.id]))`);
    const first=await ids();
    const expectEditedPicture=async()=> {
      assert(await obj(editableAnswer).isVisible());
      assert(await v(`node(find("${editableAnswer}")).querySelector(".art img, img.art")?.getAttribute("src")===src("clip-frog")`));
    };
    await expectEditedPicture();
    assert.equal(await obj(first.next).isVisible(),false);
    await obj(first.wrong).tap();
    assert(await p.getByText("Try another picture",{exact:true}).isVisible());
    assert.equal(await obj(first.next).isVisible(),false);
    await obj(first.right).tap();
    assert(await p.getByText("✓ You got it!",{exact:true}).isVisible());
    await expectEditedPicture();
    assert.equal(await obj(editableAnswer).getAttribute("tabindex"),null);
    assert.equal(await obj(first.wrong).getAttribute("tabindex"),null);
    assert.equal(await p.getByText("Try another picture",{exact:true}).isVisible(),false);
    await obj(first.next).tap();
    assert.equal(await v("idx"),2);
    const second=await ids();
    await obj(second.right).focus(); await p.keyboard.press("Enter");
    assert(await p.getByText("✓ You finished!",{exact:true}).isVisible());
    await click("reset");
    assert.equal(await p.getByText("✓ You finished!",{exact:true}).isVisible(),false);
    await click("exit");
    await p.reload(); await ready();
    assert(await v("project.pages.length===3&&project.pages[1].items.find(o=>o.click==='Go to page').hidden"));
    async function download(key){
      await click("exportOptions");
      const pending=p.waitForEvent("download");
      await click(key);
      const item=await pending, file=path.join(folder,item.suggestedFilename());
      await item.saveAs(file);
      return file;
    }
    const exported=await download("export"), playable=await download("playFile");
    await click("Projects"); await p.setInputFiles("#importer",exported);
    await p.waitForFunction('document.querySelector("#toast").textContent.includes("Imported")');
    assert(await v("project.pages.length===3&&project.pages[1].items.find(o=>o.click==='Go to page').pageTarget===project.pages[2].linkId"));
    const off=await b.newPage({offline:true,reducedMotion:"reduce"});
    off.on("pageerror",e=>errs.push(e.message));
    await off.goto(pathToFileURL(playable).href);
    await off.locator(".area article").waitFor();
    assert.equal(await off.evaluate("page().items.filter(o=>o.drag).length"),4);
    await off.locator('[data-act="next"]').first().click();
    const right=await off.evaluate("page().items.find(o=>o.click==='Reveal'&&o.actions).id");
    await off.locator('.area [data-id="'+right+'"]').click();
    await off.getByText("✓ You got it!",{exact:true}).waitFor();
    assert.deepEqual(errs,[]);
    console.log("Picture Match and Quiz: setup, wrong/right feedback, reset, touch taps, keyboard, Undo, reload, editable import and offline player verified.");
  } finally {
    await b.close();
    rmSync(folder,{recursive:true,force:true});
  }
})().catch(error=>{console.error(error);process.exitCode=1;});
