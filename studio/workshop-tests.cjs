const {chromium}=require("playwright-core");
const assert=require("node:assert/strict");
const {pathToFileURL}=require("node:url");
const path=require("node:path");
(async()=>{
  const browser=await chromium.launch({channel:"chrome"});
  try{
    const p=await browser.newPage({viewport:{width:1360,height:820}});
    const errors=[];
    p.on("pageerror",err=>{errors.push(err.message);console.error(err.message)});
    p.setDefaultTimeout(6000);
    const q=s=>p.locator(s), c=k=>q('[data-act="'+k+'"]').first().click(), make=k=>q('dialog [data-act="make:'+k+'"]').click(), v=code=>p.evaluate(code);
    const shot=async k=>{if(process.env.KIT_SHOTS)await p.screenshot({path:path.join(process.env.KIT_SHOTS,k+".png")});};
    await p.goto(pathToFileURL(path.resolve("../Magic Class Kit.html")).href);
    await q(".area article").waitFor();
    await c("Projects");await c("new");await c("Create");
    await shot("design-panel");
    for(const group of ["games","class"]){
      const entries=await v('lessonTools.catalog("'+group+'").map(a=>a[0])');
      for(const k of entries) {
        await make(group);await make(k);
        const warning=await q("#wkIssue").textContent();
        assert.equal(warning,"",k+" "+warning);
        if(k==="sort"||k==="calendar")await shot(k+"-preview");
        await make("apply");await q("#workshop").waitFor({state:"hidden"});
        await c("previewMode");
        assert(await v('page().items.every(o=>o.x>=-0.01&&o.y>=-0.01&&o.x+o.w<=W()+0.01&&o.y+o.h<=H()+0.01)'),k+" out of bounds");
        assert(await v('page().items.every(o=>node(o))'));
        await v('validateProject(copy(project),new Map(),new Map())');
        if(k==="jar"){
          await q(".area .obj.hot").first().click();
          assert(await v('page().items.some(a=>a.stars===1)'));
        }
        if(k==="centers"){
          await v('interact(page().items.find(a=>a.school==="rotate"))');
          assert(await v('page().items.find(o=>o.school==="group").text==="Group 4"'));
        }
        if(k==="memory"){
          await v('page().items.filter(a=>a.pair===0).forEach(o=>interact(o))');
          assert(await v("page().items.filter(a=>a.matched).length===2"));
        }
        if(k==="graph"){
          await v('interact(page().items.find(a=>a.school==="vote"))');
          assert(await v("page().items.some(a=>a.votes===1)"));
        }
        if(k==="frame"){
          await q(".area .obj.grab").dragTo(q(".area .obj").nth(1),{force:true});
          assert(await v("page().items.some(a=>a.spawn&&a.placed)"));
        }
        if(k==="sort")await shot("sort-board");
        await c("editMode");await c("Create");
        console.log(k);
      }
    }
    await make("audit");assert(!await q(".wkContent").innerText().then(t=>t.includes("missing linked")));
    await c("dismiss");await c("Projects");await c("new");
    await c("Create");await make("games");await make("order");await q("#lsCheck").check();
    await make("apply");await c("play");
    const pieces=q(".area .obj.grab");
    for(let i=0;i<3;i++){
      const target=await pieces.nth(i).evaluate(el=>find(el.dataset.id).target);
      await pieces.nth(i).dragTo(q('.area [data-id="'+target+'"]'),{force:true});
    }
    assert(await v("page().items.filter(o=>o.placed).length===3&&!page().items.some(o=>o.scored)"));
    await q(".area").getByText("Check answers").click();
    assert(await v("page().items.filter(o=>o.scored).length===3"));
    await c("exit");
    await c("Create");await make("text");await q("#wkFind").fill("Seed");await q("#wkWith").fill("Tiny seed");
    await make("apply");assert(await v('page().items.some(a=>a.text==="Tiny seed")'));
    await c("undo");assert(await v('page().items.some(a=>a.text==="Seed")'));
    await v('commit(()=>{page().items.push({id:uid(),shape:"Circle",color:"#117733",x:0,y:0,w:64,h:64});sel=page().items.at(-1).id;extra=[];project.pages.push({items:[]})})');
    await c("Create");await make("gradient");await q("#wkKind").selectOption("radial");await make("apply");
    assert(await v('selected().radial&&!!selected().gradient'));
    for(let i=0;i<2;i++){
      await c("Create");await make("master");await make("apply");
      assert(await v('project.pages.every(p=>p.items.filter(o=>o.master===selected().master).length===1)'));
    }
    await c("Create");await make("grid");await make("apply");
    assert(await v('selected().x>0&&selected().y>0&&selected().w<=W()'));
    await c("undo");assert(await v('selected().x===0'));
    assert.deepEqual(errors,[]);
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
