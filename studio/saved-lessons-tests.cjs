const assert=require("node:assert/strict");
const {chromium}=require("playwright-core");
const {pathToFileURL}=require("node:url");
const path=require("node:path");
(async()=>{
 const b=await chromium.launch({channel:"chrome"}), errors=[];
 try {
 const url=pathToFileURL(path.resolve("../Magic Class Kit.html")).href;
 const p=await b.newPage({viewport:{width:1280,height:800}});
 p.on("pageerror",err=>{errors.push(err.message);console.error(err.message)});
 p.setDefaultTimeout(5500);
 const q=s=>p.locator(s), click=a=>q('[data-act="'+a+'"]').first().click(), room=a=>click("saved:"+a);
 const v=s=>p.evaluate(s);
 const prefix=a=>q('[data-act^="saved:'+a+'/"]').first().click();
 await p.goto(url);await q(".area article").waitFor();
 const original=await v('JSON.stringify(project)');
 assert.equal(await q('[data-act="Classroom"]').count(),0);
 await click("Lessons");await room("track");await q("#rmSaved").waitFor();
 const drag=q(".area .obj.grab").last();
 await drag.dragTo(q(".area .obj").nth(1),{force:true});
 await p.waitForFunction('live.pages[0].items.some(o=>o.scored)');
 await v('lesson.clock.remaining=7777; notes().marks.push({kind:"cover",color:"#222222",x:20,y:20,w:30,h:25});savedLessons.mark()');
 await click("exit");await q("nav").waitFor();
 assert.equal(await v("JSON.stringify(project)"),original);
 await p.reload();await click("Lessons");await prefix("run");
 await q("#rmSaved").waitFor();
 assert(await v("page().items.some(o=>o.scored)&&notes().marks.length===1&&lesson.clock.remaining===7777"));
 await room("finish");await click("Lessons");
 await q(".rmRow").filter({hasText:"Finished"}).first().getByText("Details").click();
 await prefix("review");await q("#rmSample .screenCover").waitFor();
 await prefix("detail");await q("#room summary").filter({hasText:"Start a new day"}).click();
 await q('[name=keepPage]').first().check();await prefix("day");await q("#rmSaved").waitFor();
 assert(await v("page().items.some(o=>o.scored)&&notes().marks.length===1&&!('events' in savedLessons.active)"));
 await click("exit");await click("Lessons");
 await prefix("detail");await q("#rmName").fill("Tuesday");await prefix("rename");
 await p.getByText("Tuesday",{exact:true}).waitFor();
 await prefix("detail");await prefix("again");await q("#rmSaved").waitFor();
 assert(await v("!page().items.some(o=>o.scored)&&notes().marks.length===0"));
 await click("exit");await click("Lessons");await q("#room").waitFor();
 await click("dismiss");await click("play");await room("save");await q("nav").waitFor();
 await click("Lessons");await q("#room").waitFor();
 assert.equal(await q(".rmRow").count(),4);
 assert(!await v('(async()=> (await indexedDB.databases()).some(d=>d.name==="MagicClassKit.Teacher"))()'));
 await click("dismiss");
 // Simulate a previous profile with unassigned work and private assignments.
 const before=await p.evaluate(async()=>{
   window.openKit=name=>new Promise(resolve=>{
     const r=indexedDB.open(name);
     r.onupgradeneeded=()=>r.result.createObjectStore("records");
     r.onsuccess=()=>resolve(r.result);
   });
   window.dumpKit=async name=>{
     const db=await openKit(name);
     return new Promise(resolve=>{
       const r=db.transaction("records").objectStore("records").getAll();
       r.onsuccess=()=>{db.close();resolve(JSON.stringify(r.result))};
     });
   };
   const db=await openKit("MagicClassKit.Teacher");
   const tx=db.transaction("records","readwrite"),store=tx.objectStore("records");
   const tasks=[[],["a"],["a","b"]].map((people,i)=>({people,id:uid(),pack:uid(),name:i?"Private sample":"Older board",at:Date.now(),skill:"Private sample"}));
   store.put({tasks,rev:1,people:[{id:"a",name:"Private sample"}],notes:[{note:"Private sample"}]},"roster");
   for(const t of tasks){
     store.put(portable(project),"p/"+t.pack);
     store.put({live:copy(project),index:0,at:t.at,clock:{remaining:4500},pages:[],flags:project.pages.map(p=>p.items.map(()=>[])),rev:1,events:[{label:"Private sample"}]},"s/"+t.id);
   }
   await new Promise(resolve=>tx.oncomplete=resolve);db.close();
   return dumpKit("MagicClassKit.Teacher");
 });
 for(let i=0;i<2;i++){
   await click("Lessons");await p.getByText("Older board",{exact:true}).waitFor();
   assert.equal(await q(".rmRow").count(),5);
   assert(!await v('(async()=> (await dumpKit("MagicClassKit.Lessons")).includes("Private sample"))()'));
   await q(".rmRow").filter({hasText:"Older board"}).getByText("Resume").click();
   await q("#rmSaved").waitFor();assert(await v("lesson.clock.remaining===4500"));
   await click("exit");await q("nav").waitFor();
 }
 assert.equal(await v('dumpKit("MagicClassKit.Teacher")'),before);
 assert.deepEqual(errors,[]);
 console.log("Passed saved lessons, new day, fresh copies, migration and privacy.");
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
