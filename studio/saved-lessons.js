// Saved boards use their own database. A frozen design is shared across versions.
const savedLessons = (() => {
  let previewPack, connection, catalog, active, busy = false;
  const empty = () => ({ rev:0, tasks:[] });
  const enabled = () => !sharedActivity && !document.querySelector('meta[name="magic-kit-preview"]');
  const getDB = () => connection ||= new Promise((resolve, reject) => {
    const req = indexedDB.open("MagicClassKit.Lessons", 1);
    req.onupgradeneeded = () => req.result.createObjectStore("records");
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => { connection = null; reject(req.error); };
  });
  async function read(key) {
    const db = await getDB();
    return new Promise((resolve, reject) => {
      const r = db.transaction("records").objectStore("records").get(key);
      r.onsuccess = () => resolve(r.result);
      r.onerror = () => reject(r.error);
    });
  }
  // Check and write within the same transaction so stale windows can't replace
  // later work. Keep the unsaved live attempt open if the commit fails.
  async function write(key, record, additions = [], remove = []) {
    const db = await getDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction("records", "readwrite"), store = tx.objectStore("records");
      const r = store.get(key);
      if(key.startsWith("s/")){
        const owner=store.get("catalog");
        owner.onsuccess=()=>{
          if(!owner.result?.tasks.some(t=>"s/"+t.id===key)){stale=true;tx.abort();}
        };
      }
      let stale = false;
      r.onsuccess = () => {
        if ((r.result?.rev || 0) !== record.rev) {
          stale = true;
          return tx.abort();
        }
        // List views need only the page and date. Keep the lightweight index
        // in the same transaction as each board, including imports and copies.
        function summarize(id, board) {
          if(!id.startsWith("s/"))return;
          const {index,at,done}=board;
          store.put({index,at,done,id:id.slice(2)},"summary/"+id.slice(2));
        }
        summarize(key,record);
        for (const [id,value] of additions) {store.add(value,id);summarize(id,value);}
        for (const id of remove) {
          store.delete(id);
          if(id.startsWith("s/"))store.delete("summary/"+id.slice(2));
        }
        store.put({...record, rev:record.rev + 1}, key);
      };
      tx.oncomplete = () => { record.rev++; resolve(); };
      tx.onabort = () => reject(Error(stale ? "A newer copy exists. Reopen Lessons or save a separate copy." :
        "Could not save. Check available storage and try again."));
    });
  }
  async function change(edit, additions, remove) {
    const next = copy(catalog);
    edit(next);
    await write("catalog", next, additions, remove);
    catalog = next;
  }
  const date = time => new Date(time).toLocaleString([], { month:"short", day:"numeric", year:"numeric", hour:"numeric", minute:"2-digit" });
  const button = (cmd, text, kind="outline", i) => btn("saved:" + cmd, i, text, kind);
  const taskOf = id => catalog.tasks.find(t => t.id === id);
  const input = (id, label, value="", max=90) => '<label>'+esc(label)+'<input autocomplete="off" id="rm'+id+'" maxlength="'+max+'" value="'+esc(value)+'"></label>';
  const list = (items, selected) => items.map(([k,n]) => '<option value="'+esc(k)+'" '+(selected===k?"selected":"")+'>'+esc(n)+'</option>').join("");
  const row = (main, sub, actions, prefix="") => '<div class="rmRow">'+prefix+'<div><strong>'+esc(main)+'</strong><small>'+esc(sub)+'</small></div>'+actions+'</div>';
  const hint = text => '<p class="rmHint">'+esc(text)+'</p>';
  const modal = (title,body) => {
    dialog.innerHTML='<div id="room"><div class="rmTop"><h2>'+esc(title)+'</h2>'+
      btn("dismiss","X","","","Close lessons")+'</div><div class="rmScroll">'+body+
      '</div><div id="roomStatus" role="status"></div></div>';
    dialog.scrollTop = 0;
    if (!dialog.open) dialog.showModal();
    $("#room .rmScroll").scrollTop=0;
  };
  function warn(message) {
    const status = $("#roomStatus");
    if (dialog.open && status) status.textContent = message;
    else toast(message);
  }
  async function sessions(tasks) {
    if(!tasks.length)return [];
    const db=await getDB();
    const summaries=await new Promise((resolve,reject)=>{
      const req=db.transaction("records").objectStore("records").getAll(IDBKeyRange.bound("summary/","summary0",false,true));
      req.onerror=()=>reject(req.error);
      req.onsuccess=()=>resolve(new Map(req.result.map(s=>[s.id,s])));
    });
    return tasks.map(t=>({t,s:summaries.get(t.id)}));
  }
  function taskRow({t,s}) {
    const state = s?.done ? "Finished" : s ? "Continue · page "+(s.index+1) : "Ready";
    return row(t.name, state+" · "+date(s?.at || t.at),
      (!s?.done ? button((s&&simpleStudio?"resume/":"run/")+t.id,s?"Resume":"Start","primary","Play"):"")+button("detail/"+t.id,"Details"));
  }
  async function home() {
    const all = await sessions(catalog.tasks);
    all.sort((a,b)=>(b.s?.at||b.t.at)-(a.s?.at||a.t.at));
    const open = all.filter(r=>!r.s?.done), past=all.filter(r=>r.s?.done);
    modal("Lessons",'<div class="rmHero"><div><small>Current design</small><h3>'+esc(project.name)+'</h3><p>Save a separate board and come back to it later.</p></div>'+
      button("track","Start & save","primary","Play")+'</div>'+
      hint("Saved boards stay in this browser profile. Present starts fresh. Your original design stays unchanged.")+
      '<h3>In progress</h3>'+(open.map(taskRow).join("") || hint("No lessons in progress."))+
      (past.length?'<h3>Finished lessons</h3>'+past.map(taskRow).join(""):""));
  }

  // One-way compatibility for unassigned boards only. Never update or delete
  // the previous database. Commit imports and the marker atomically.
  async function importBoards() {
    if(catalog.imported || !indexedDB.databases) return;
    const name="MagicClassKit.Teacher";
    if(!(await indexedDB.databases()).some(d=>d.name===name)) return;
    const db=await new Promise((resolve,reject)=>{
      const req=indexedDB.open(name);
      req.onupgradeneeded=()=>req.transaction.abort();
      req.onsuccess=()=>resolve(req.result);
      req.onerror=()=>reject(req.error);
    });
    const get=key=>new Promise((resolve,reject)=>{
      const req=db.transaction("records","readonly").objectStore("records").get(key);
      req.onsuccess=()=>resolve(req.result);
      req.onerror=()=>reject(req.error);
    });
    try {
      const previous=await get("roster"), additions=new Map(), boards=[];
      for(const t of previous?.tasks||[]) {
        if(!Array.isArray(t.people)||t.people.length!==0) continue;
        const s=await get("s/"+t.id);
        if(!s) continue;
        const key="p/"+t.pack;
        if(!additions.has(key)) {
          const pack=await get(key);
          if(!pack) throw Error("Cannot read an earlier lesson.");
          additions.set(key,pack);
        }
        const {index,live,clock,pages,flags,at,rev,done}=s;
        additions.set("s/"+t.id,{index,live,clock,pages,flags,at,rev,done});
        boards.push({id:t.id,pack:t.pack,name:t.name,at:t.at});
      }
      await change(c=>{c.tasks.push(...boards);c.imported=true;},[...additions]);
    } finally {db.close();}
  }
  async function create(p) {
    const t={id:uid(),pack:uid(),at:Date.now(),name:p.name};
    await change(c=>c.tasks.push(t),[["p/"+t.pack,portable(p)]]);
    return t;
  }
  function sample(container,pack,s,i,w) {
    const p=s.live.pages[i];
    for(const [j,o] of p.items.entries())flags().forEach((f,k)=>{if(s.flags[i][j][k]) f.add(o);});
    previewPack=pack;
    try{
      const visible={...p,items:p.items.filter(a=>!a.hidden&&!a.zone).map(a=>{
        if(changedPictures.has(a)) return {...a,asset:a.afterAsset};
        if(a.step&&a.sequence?.[a.step-1])return {...a,asset:a.sequence[a.step-1]};
        if(a.school==="memory"&&!a.up&&!a.matched)return {...a,text:"?",cardPicture:false};
        return a;
      })};
      container.innerHTML=thumb(visible,w);
      const root=container.querySelector("article"), canvas=document.createElement("canvas");
      canvas.width=W(p); canvas.height=H(p);root.append(canvas);
      const covers=document.createElement("div");root.append(covers);
      drawMarks(canvas,covers,new Map(s.pages).get(i)||[],p);
      covers.querySelectorAll("button").forEach(el=>el.remove());
    }finally{previewPack=null;}

  }
  async function latest(slot){
    if(!enabled())return;
    try {
      const c=await read("catalog");
      if(!c)return;
      const [entry]= (await sessions(c.tasks)).filter(x=>x.s&&!x.s.done).sort((a,b)=>b.s.at-a.s.at);
      if(!entry || !slot.isConnected)return;
      const {t}=entry, [s,pack]=await Promise.all([read("s/"+t.id),read("p/"+t.pack)]);
      if(!slot.isConnected||!pack||!s||s.done)return;
      slot.innerHTML='<div class="continueCard"><div class="lessonPreview"></div><div><b>Continue teaching</b><h2>'+esc(t.name)+'</h2>'+
        '<progress value="'+(s.index+1)+'" max="'+s.live.pages.length+'"></progress><p>Page '+(s.index+1)+' of '+s.live.pages.length+' · '+esc(date(s.at))+'</p></div>'+
        button("resume/"+t.id,"Resume","primary","Play")+'</div>';
      sample(slot.querySelector(".lessonPreview"),pack,s,s.index,Math.min(300,innerWidth*.22));
    }catch{if(slot.isConnected)slot.textContent="Open Saved lessons to review your boards.";}
  }
  async function resume(id){
    const t=taskOf(id),s=await read("s/"+id),pack=await read("p/"+t.pack);
    if(!dialog.open)return;
    if(!s||s.done||!pack)return home();
    const original=library.projects.find(p=>p.id===pack.project.id&&!library.desks[p.id]?.trashed);
    modal(t.name,hint("Page "+(s.index+1)+" of "+s.live.pages.length+" · "+date(s.at))+
      '<div class="lessonPreview"></div><div class="rmActions">'+
      (original?btn("open:"+original.id,"Pencil","Edit original"):"")+
      button("detail/"+id,"More options")+button("again/"+id,"Start fresh","outline","RotateCcw")+
      button("run/"+id,"Resume","primary","Play")+'</div>'+hint("Starting fresh keeps this board in your history."));
    sample($("#room .lessonPreview"),pack,s,s.index,Math.min(645,innerWidth*.75,innerHeight*.79));
  }
  async function detail(id) {
    const t=taskOf(id), s=await read("s/"+id);
    const actions=(s?.done?"":button("run/"+id,s?"Resume":"Start","primary","Play"))+
      (s?button("again/"+id,"Start fresh"):"")+(s&&!s.done?button("complete/"+id,"Mark finished"):"");
    const reset=s?'<details><summary>Start a new day</summary>'+hint("Check pages to keep. All other pages reset. The old board stays in history.")+
      s.live.pages.map((p,i)=>'<label class="rmKeep"><input type="checkbox" name="keepPage" value="'+i+'">'+esc((i+1)+" · "+(p.pageName||"Page "+(i+1)))+'</label>').join("")+
      button("day/"+id,"Start new day","primary")+'</details>':"";
    modal(t.name,button("home","All lessons")+"<div class='rmActions'>"+actions+"</div>"+reset+
      (s?button("review/"+id,"Review saved work","outline","Eye"):"")+
      input("Name","Saved board name",t.name)+button("rename/"+id,"Rename")+
      "<hr>"+button("delete/"+id,"Delete saved board","danger"));
  }
  const flags = () => [openedLocks, changedPictures, revealedAfterChange];
  function snapshotBoard() {
    const clock={...lesson.clock};
    if(clock.end) clock.remaining=Math.max(0,clock.end-Date.now());
    clock.end=null;
    return {index:idx, live:copy(live),turns:copy(lesson.turns||null),clock, pages:[...lesson.pages].map(([i,m])=>[i,copy(m.marks)]),
      flags:live.pages.map(p=>p.items.map(o=>flags().map(f=>f.has(o))))};
  }
  function restoreBoard(s) {
    idx=s.index;
    live=s.live;
    lesson.clock=s.clock;
    lesson.turns=s.turns||null;
    lesson.pages=new Map(s.pages.map(([i,marks])=>[i,{marks,undo:[],redo:[]}]));
    live.pages.forEach((p,i)=>p.items.forEach((o,j)=>flags().forEach((f,k)=>{
      if(s.flags[i][j][k]) f.add(o);
    })));
  }
  function status(text) {
    const el=$("#rmSaved");
    if(el) el.textContent=text;
  }
  function mark() {
    if(!active||active.closing) return;
    active.dirty=true;
    status("Saving…");
    clearTimeout(active.delay);
    active.delay=setTimeout(()=>flush().catch(()=>{}),230);
  }
  async function flush(done=false) {
    const a=active;
    if(!a) return;
    clearTimeout(a.delay);
    while(a.pending) await a.pending;
    if(!a.dirty&&!done) return;
    if(holds.size || lesson.stroke || (carried&&carried.page===page())) {
      if(a.closing) throw Error("Finish moving the piece or drawing before saving.");
      return mark();
    }
    a.dirty=false;
    const state={...snapshotBoard(),at:Date.now(),rev:a.rev,done};
    a.pending=write("s/"+a.task.id,state);
    try {
      await a.pending;
      a.rev=state.rev;
      status(a.dirty?"Saving…":"Saved");
    } catch(err) {
      a.dirty=true;
      status("Save failed");
      toast(err.message);
      throw err;
    } finally { a.pending=null; }
  }
  function bind(task, pack, saved) {
    active={task,pack,rev:saved?.rev||0,
      previous:{idx,sel,extra,fromProjects}};
    active.ticker=setInterval(()=>{if(lesson?.clock.end) mark();},4000);
  }
  async function run(id) {
    const t=taskOf(id), pack=await read("p/"+t.pack), s=await read("s/"+id);
    if(!pack||s?.done) throw Error("Reopen Lessons to load the latest record.");
    if(!dialog.open||!$("#room"))return;
    for(const [key,m] of Object.entries(pack.media)) if(m.kind==="font"&&!library.media[key])
      loadFace(key,m).catch(()=>toast("Could not load a stored font."));
    bind(t,pack,s);
    dialog.close();
    startLesson();
    playing=true; idx=0; sel=null; extra=[]; fromProjects=false;
    if(s) restoreBoard(s);
    else live=copy(pack.project);
    playPage(null,!!s);
    mark();
  }
  async function finish(done) {
    const a=active;
    if(!a||a.closing) return;
    a.closing=true;
    main.inert=true;
    try {
      a.dirty=true;
      await flush(done);
    } catch(e) {
      a.closing=false;
      toast(e.message);
      return;
    } finally { main.inert=false; }
    clearInterval(a.ticker);
    clearTimeout(a.delay);
    active=null;
    ({idx,sel,extra,fromProjects}=a.previous);
    act("exit");
    toast(done?"Lesson finished · review in Lessons":"Progress saved · resume in Lessons");
  }
  async function saveOrdinary() {
    if(!playing||previewOrigin||active||sharedActivity) return;
    const design=copy(portable(project)), original=live;
    catalog=await read("catalog")||empty();
    if(!playing||live!==original) return;
    const t=await create(project);
    if(!playing||live!==original) return;
    bind(t,design);
    active.previous.idx=idx;
    render();mountLesson();
    await finish(false);
  }
  async function dispatch(cmd) {
    if(busy||!enabled()) return;
    busy=true;
    const [k,id]=cmd.split("/");
    try {
      if(k==="exit"||k==="finish") return await finish(k==="finish");
      if(k==="save") return await saveOrdinary();
      if(k==="fork"&&active) {
        const old=active;
        if(old.pending) await old.pending.catch(()=>{});
        clearTimeout(old.delay);
        const task={...old.task,id:uid(),at:Date.now()};
        catalog=await read("catalog");
        if(!await read("p/"+task.pack)) throw Error("The original saved board was removed.");
        await change(r=>r.tasks.push(task));
        old.task=task; old.rev=0;
        return await finish(false);
      }
      if(playing) return;
      if(k==="open"||k==="resume") {
        finishSaving();
        if(diskQueued) saveToDisk(0);
        catalog=await read("catalog")||empty();
        let warning="";
        try {await importBoards();} catch {warning="Earlier boards could not be copied. Originals are safe. Reopen Lessons to retry.";}
        askForStorage();
        if(k==="resume"&&taskOf(id))return await resume(id);
        await home();
        if(warning)warn(warning);
        return;
      }
      if(!catalog||!dialog.open||!$("#room")) return;
      switch(k) {
        case "home":return await home();
        case "rename": {
          const name=$("#rmName").value.trim();
          if(!name) throw Error("Enter a board name.");
          await change(c=>c.tasks.find(t=>t.id===id).name=name);
          return await home();
        }
        case "track": return await run((await create(project)).id);
        case "run": return await run(id);
        case "detail": return await detail(id);
        case "review": {
          const t=taskOf(id), s=await read("s/"+id), pack=await read("p/"+t.pack);
          modal("Work sample",'<div class="rmActions">'+button("detail/"+id,"Back")+'<select aria-label="Saved page" id="rmPage">'+
            list(s.live.pages.map((p,i)=>[i,(i+1)+" · "+(p.pageName||"Page "+(i+1))]))+'</select></div><div id="rmSample"></div>');
          const draw=()=>{
            const i=+$("#rmPage").value, p=s.live.pages[i], w=Math.min(600,$("#rmSample").clientWidth-8);
            sample($("#rmSample"),pack,s,i,w);
          };
          $("#rmPage").value=String(s.index);$("#rmPage").onchange=draw;draw();return;
        }
        case "day": {
          const t={...taskOf(id),id:uid(),at:Date.now()}, s=await read("s/"+id), pack=await read("p/"+t.pack);
          const keep=new Set(Array.from(dialog.querySelectorAll("[name=keepPage]:checked"),el=>+el.value));
          for(const [i,p] of pack.project.pages.entries()) if(!keep.has(i)){
            s.live.pages[i]=p;s.flags[i]=p.items.map(()=>[false,false,false]);
          }
          Object.assign(s,{at:t.at,rev:1,pages:s.pages.filter(([i])=>keep.has(i)),index:0,done:false,
            clock:{length:60000,remaining:60000}});
          await change(r=>r.tasks.push(t),[["s/"+t.id,s]]);
          return await run(t.id);
        }
        case "again": {
          const t={...taskOf(id),id:uid(),at:Date.now()};
          await change(r=>r.tasks.push(t));
          return await run(t.id);
        }
        case "complete": {
          const s=await read("s/"+id);
          if(s) await write("s/"+id,{...s,done:true,at:Date.now()});
          return await detail(id);
        }
        case "delete": {
          if(!confirm("Delete this saved board? Your original design will stay.")) return;
          const t=taskOf(id), remove=["s/"+id];
          if(!catalog.tasks.some(x=>x.id!==id&&x.pack===t.pack)) remove.push("p/"+t.pack);
          await change(r=>r.tasks=r.tasks.filter(x=>x.id!==id),[],remove);
          return await home();
        }
      }
    } catch(e) {warn(e.message||"Could not open the saved lessons.");}
    finally {busy=false;}
  }
  function controls() {
    if(!enabled()) return "";
    return active?'<small id="rmSaved" role="status">'+(active.dirty?"Saving…":"Saved")+'</small>'+
      button("finish","Finish","","Check")+button("fork","Save copy","","Copy") : button("save","Save & exit","","Check");
  }
  for(const event of ["click","pointerup","keydown","change"])
    document.addEventListener(event,()=>{ if(active) queueMicrotask(mark); },true);
  document.addEventListener("visibilitychange",()=>{
    if(document.hidden&&active) flush().catch(()=>{});
  });
  window.addEventListener("beforeunload",e=>{
    if(active&&(active.dirty||active.pending)){
      flush().catch(()=>{});
      e.preventDefault(); e.returnValue=true;
    }
  });
  return {latest,enabled,dispatch,controls,mark,
    get active(){return active;}, get pack(){return active?.pack||previewPack;}};
})();
