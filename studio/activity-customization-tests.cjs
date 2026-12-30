const assert = require("node:assert/strict");
const { chromium } = require("playwright-core");
const path = require("node:path");
const { pathToFileURL } = require("node:url");

(async () => {
  const browser = await chromium.launch(process.env.MCK_TEST_CHROME
    ? {executablePath:process.env.MCK_TEST_CHROME} : {channel:"chrome"});
  try {
    const p = await browser.newPage({viewport:{width:1280,height:820},hasTouch:true});
    const errors = [];
    p.on("pageerror", e => errors.push(e.message));
    p.setDefaultTimeout(6000);
    const q = s => p.locator(s);
    const v = s => p.evaluate(s);
    const click = key => q('[data-act="'+key+'"]').first().click();
    const obj = id => q('.area [data-id="'+id+'"]');
    const option = (key,val) => q('[data-game-option="'+key+'"]').selectOption(String(val));
    const previewText = () => q("#gameLayoutPreview").textContent();
    const verifyQuietChoices = async (expectedCues) => {
      // All three answers must be announced as buttons and reachable by Tab.
      const answers = await v("page().items.filter(o=>o.asset&&!o.hidden).map(o=>o.id)");
      assert.equal(answers.length,3);
      for (const id of answers) {
        assert.equal(await obj(id).getAttribute("role"),"button");
        assert.equal(await obj(id).getAttribute("tabindex"),"0");
      }
      await obj(answers[0]).focus();
      await p.keyboard.press("Tab");
      assert.equal(await v("document.activeElement.dataset.id"),answers[1]);
      await p.keyboard.press("Tab");
      assert.equal(await v("document.activeElement.dataset.id"),answers[2]);
      await p.keyboard.press("Enter"); // Incorrect third answer.
      const next = await v("page().items.find(o=>o.click==='Go to page').id");
      assert(!await obj(next).isVisible());
      assert.deepEqual(await v("window.testCues"),[]);
      assert.equal(await p.getByText("Try another picture",{exact:true}).count(),0);
      await p.keyboard.press("Shift+Tab"); // Correct middle answer.
      assert.equal(await v("document.activeElement.dataset.id"),answers[1]);
      await p.keyboard.press("Enter");
      assert(await obj(next).isVisible());
      assert.deepEqual(await v("window.testCues"),expectedCues);
    };
    await p.goto(pathToFileURL(path.resolve("../Magic Class Kit.html")).href);
    await q(".area article").waitFor();
    await click("Projects"); await click("new"); await click("Activities");
    await click("preset:pictureMatch");
    await q(".gameCustomize summary").click();
    const original = await v("JSON.stringify(project.pages)");
    const previous = await q("#gameLayoutPreview").innerHTML();
    await option("size",2);
    assert.notEqual(await q("#gameLayoutPreview").innerHTML(),previous);
    await option("spacing",2);
    await option("feedback",1); // Visual, no sound.
    await q("#gamePreviewCorrect").check();
    assert.match(await previewText(), /3 \/ 3.*All matched!/);
    assert.equal(await v("JSON.stringify(project.pages)"),original);

    await click("gamePick:0-0");
    await q("#gameImageSearch").fill("Red apple");
    await q("#gameImageResults").getByRole("button",{name:"Red apple",exact:true}).first().click();
    assert.equal(await q('[data-game-option="size"]').inputValue(),"2");
    assert.equal(await q('[data-game-option="spacing"]').inputValue(),"2");
    assert.equal(await q('[data-game-option="feedback"]').inputValue(),"1");
    assert(await q("#gamePreviewCorrect").isChecked());
    await click("gameBuild");
    assert(await v("page().items.filter(o=>o.drag).every(o=>!o.dropSound)"));
    assert.equal(await v("page().items.filter(o=>o.drag)[0].w"),97);
    assert.equal(await v("page().items.filter(o=>o.zone==='drop')[0].h"),99);
    const match = await v("JSON.stringify(project.pages[0])");

    // Picture and preview behavior remain usable with the widest possible choices.
    await click("preset:pictureQuiz");
    await q(".gameCustomize summary").click();
    await option("size",2);
    await option("spacing",2);
    await option("feedback",2); // Sound, no visual answer decoration.
    await option("previewQuestion",1);
    assert.match(await previewText(), /Tap the green apple/);
    await q('[data-game-prompt="1"]').fill("Which apple is green?");
    assert.match(await previewText(), /Which apple is green/);
    await option("previewQuestion",0);
    await q("#gamePreviewCorrect").check();
    assert.match(await previewText(), /Next question/);
    assert.doesNotMatch(await previewText(), /You got it|Try another/);
    assert.equal(await v("JSON.stringify(project.pages[0])"),match);
    await click("gameBuild");
    assert.equal(await v("project.pages.length"),3);
    assert.equal(await v("JSON.stringify(project.pages[0])"),match);

    await click("play");
    await v('window.testCues=[]; playSound = key => window.testCues.push(key)');
    const first=await v(`({
      wrong:page().items.find(o=>o.asset&&o.asset==="Red apple"&&!o.hidden).id,
      next:page().items.find(o=>o.click==="Go to page").id
    })`);
    await obj(first.wrong).tap();
    assert.equal(await obj(first.next).isVisible(),false);
    assert.deepEqual(await v("window.testCues"),[]);
    await verifyQuietChoices(["cue-ping"]);
    assert.equal(await p.getByText("✓ You got it!",{exact:true}).count(),0);
    await obj(first.next).tap();
    assert.equal(await v("idx"),2);
    await click("exit");
    await p.reload();
    await q(".area article").waitFor();
    assert(await v('project.pages[1].items.some(o=>o.clickSound==="cue-ping" && o.actions)'));
    assert(!await v('project.pages[1].items.some(o=>o.name==="Correct answer highlight")'));

    await click("Activities");
    await click("preset:pictureQuiz");
    await q(".gameCustomize summary").click();
    await option("feedback",3); // Off, but still keyboard-operable.
    await click("gameBuild");
    await click("play");
    await v('window.testCues=[]; playSound = key => window.testCues.push(key)');
    await verifyQuietChoices([]);
    await click("exit");

    // Every setting combination stays in bounds, including portrait projects.
    assert(await v(`(() => {
      const pics=gameStarterImages();
      const clear=(a,b)=>a.x+a.w<=b.x+0.00001||b.x+b.w<=a.x+0.00001||a.y+a.h<=b.y+0.00001||b.y+b.h<=a.y+0.00001;
      for (const [w,h] of [[960,540],[640,880]]) for(const size of [0,1,2]) for(const spacing of [0,1,2]) {
        for (const count of [2,3,4,5]) {
          const d={size,spacing,feedback:3,pairs:Array.from({length:count},(_,i)=>[pics[i%4],pics[i%4]])};
          const p=makeMatchPage(d,"Test"); fitGamePage(p,w,h);
          const tray=p.items.filter(o=>o.name==="Match tray");
          const refs=p.items.filter(o=>o.alt?.startsWith("Match for "));
          const slots=p.items.filter(o=>o.name==="Place picture here");
          const drags=p.items.filter(o=>o.drag);
          if(tray.some((a,i)=>i>0&&!clear(a,tray[i-1])) ||
            refs.some((a,i)=>!clear(a,slots[i])) ||
            p.items.some(o=>o.dropSound) || p.items.some(o=>o.name==="✓ All matched!") ||
            drags.some(o=>o.w>p.items.find(t=>t.id===o.target).h+0.00001)) return false;
        }
        for (const withClue of [false,true]) {
          const choices=pics.slice(0,4);
          const d={size,spacing,feedback:0,questions:[{prompt:"Sample",image:withClue?pics[0]:"",choices,correct:0}]};
          const p=makeQuizPages(d,"Test")[0]; fitGamePage(p,w,h);
          const cards=p.items.filter(o=>o.name.startsWith("Answer card"));
          const clue=p.items.find(o=>o.alt?.startsWith("Clue: "));
          const done=p.items.find(o=>o.text==="✓ You finished!");
          if(p.items.some(o=>o.x<0||o.y<0||o.x+o.w>w+0.00001||o.y+o.h>h+0.00001)||
            cards.some((a,i)=>(i>0&&!clear(a,cards[i-1]))||(clue&&!clear(a,clue))||!clear(a,done))) return false;
        }
      }
      return true;
    })()`));
    assert.deepEqual(errors,[]);
    console.log("Activity customization: live preview, picker, preset sizes and spacing, feedback, saving, and layout bounds verified.");
  } finally {
    await browser.close();
  }
})().catch(e=>{console.error(e);process.exitCode=1;});
