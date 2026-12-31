const {chromium}=require("playwright-core"),assert=require("node:assert/strict"),path=require("node:path");
(async()=>{
 const b=await chromium.launch({channel:"chrome"});
 try{
 const p=await b.newPage({viewport:{width:1360,height:830}});
 const errors=[];
 p.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});
 p.setDefaultTimeout(5000);
 const q=s=>p.locator(s),click=key=>q('[data-act="'+key+'"]:visible').first().click(),v=code=>p.evaluate(code);
 const shot=async name=>{if(process.env.KIT_SHOTS)await p.screenshot({path:path.join(process.env.KIT_SHOTS,name+".png")})};
 await p.route('http://127.0.0.1:49371/**',r=>r.request().resourceType()==='document'?r.fulfill({path:path.resolve('../Magic Class Kit.html'),contentType:"text/html"}):r.fulfill({status:404}));
 await p.goto("http://127.0.0.1:49371/");
 await q("#desk").waitFor();await shot("start");
 await click("dismiss");
 assert.equal(await q("nav button").count(),7);
 await shot("editor");await click("Elements");await shot("elements");
 for(const k of ["Graphics","Frames"]){await click(k);await click("Elements")}
 await click("mediaShelf");
 for(const k of ["Images","Uploads","Media","Embed","YouTube"]){await click(k);await click("mediaShelf")}
 await click("designShelf");await shot("design");await click("Create");await q("#workshop").waitFor();await click("dismiss");
 await click("classShelf");assert.equal(await q(".studioLinks button:visible").count(),14);
 await click("make:calendar");await q(".wkPreview article").waitFor();await click("dismiss");
 await click("Activities");await click("make:games");await click("make:sort");await shot("builder");
 const original=await v("JSON.stringify(project)");
 await q('[data-pick="0,0"]').click();await q('#sortPicker input').fill("pear");
 await q('[data-picture="clip-pear"]').click();await q("#lsCheck").check();
 await click("tryDraft");assert.equal(await q("#rmSaved").count(),0);
 assert(await v('page().items.some(o=>o.asset==="clip-pear"&&o.waitCheck)'));
 const piece=q(".area .obj.grab").first();
 const target=await piece.evaluate(el=>find(el.dataset.id).target);
 await piece.dragTo(q('.area [data-id="'+target+'"]'),{force:true});
 assert(await v("page().items.some(o=>o.placed)"));
 await click("reset");assert(!await v("page().items.some(o=>o.placed)"));
 await click("exit");await q("#workshop").waitFor();
 assert.equal(await v("JSON.stringify(project)"),original);
 await q("#sortBy").selectOption({label:"Words"});await q("#lsRows").waitFor();
 await q("#sortBy").selectOption({label:"Pictures"});await click("make:apply");
 assert(await v('page().items.some(o=>o.asset==="clip-pear"&&o.waitCheck)'));
 await click("undo");assert.equal(await v("JSON.stringify(project)"),original);
 await click("closeleft");
 await click("tab:Interact");await shot("interact");
 await click("tab:Animate");await q(".right:visible").waitFor();
 await click("tab:Design");await click("Layers");await q(".left:visible").waitFor();
 await click("closeleft");await click("previewMode");await click("editMode");
 await click("play");await shot("present");
 await click("tool:pen");await q("#teacherBar:visible").waitFor();
 await click("tool:select");await click("saved:save");await q("nav").waitFor();
 await click("Projects");await q(".continueCard").waitFor();await shot("projects");
 await click(await q('.continueCard button').getAttribute('data-act'));await q("#room .lessonPreview article").waitFor();await shot("resume");
 await q('#room [data-act^="saved:run/"]').click();await q('#rmSaved').waitFor();
 await click('exit');await q("nav").waitFor();
 // Check every workshop entry from the actual Mac shelves. The expanded
 // suite separately inserts and plays each activity in a multi-page lesson.
 await click("findTools");await q("#toolQuery").fill("sorting");await p.keyboard.press("Enter");
 await q("#sortBy").waitFor();await click("dismiss");
 await click("Projects");await click("new");
 const blankProject=await v("JSON.stringify(project)");
 for(const key of ["games","class"]){
   await click(key==="games"?"Activities":"classShelf");
   const items=await v('lessonTools.catalog("'+key+'").map(a=>a[0])');
   assert.equal(items.length,key==="games"?17:14);
   for(const id of items){
     if(key==="games")await click("make:games");
     await click("make:"+id);
     assert.equal(await q("#wkIssue").innerText(),"",id);
     await click("tryDraft");
     assert(await v("playing && !!lessonTools.trial && page().items.every(o=>node(o))"),id);
     await click("exit");await q("#workshop").waitFor();
     await click("dismiss");assert.equal(await v("JSON.stringify(project)"),blankProject);
   }
 }
 await click("designShelf");
 await click("Create");
 const designTools=await q(".wkTiles button").evaluateAll(a=>a.map(e=>e.dataset.act));
 assert.equal(designTools.length,13);
 for(const key of designTools){
   await q("dialog [data-act='"+key+"']").click();
   await q("#workshop h2").waitFor();await click("make:design");
 }
 await click("dismiss");
 await click("moreStudio");await click("studioGo:layoutSwitch");assert.equal(await q("nav button").count(),14);
 await click("Projects");await click("layoutSwitch");assert.equal(await q("nav button").count(),7);
 for(const width of [1024,1280,1440]){
   await p.setViewportSize({width,height:720});await click("Elements");await shot("screen"+width);
   assert(await v('["header","nav","main"].every(k=>$(k).scrollWidth<=$(k).clientWidth+1)'));
   await click("closeleft");
 }
 assert.deepEqual(errors,[]);
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
