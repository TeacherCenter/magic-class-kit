// Teacher data is never a property of library, project, or a playable export.
// A pack freezes a design and its dependencies once per assignment. Separate
// attempts share that pack but never share a working page or score.
const teacherRoom = (() => {
  let previewPack, connection, roster, active, busy = false, view = "home", folder = "", filter = "";
  const enabled = () => !sharedActivity && !document.querySelector('meta[name="magic-kit-preview"]');
  const empty = () => ({ rev: 0, people: [], groups: [], tasks: [], notes: [] });
  const getDB = () => connection ||= new Promise((resolve, reject) => {
    const req = indexedDB.open("MagicClassKit.Teacher", 1);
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
        const owner=store.get("roster");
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
        for (const [id, value] of additions) store.add(value, id);
        for (const id of remove) store.delete(id);
        store.put({...record, rev:record.rev + 1}, key);
      };
      tx.oncomplete = () => { record.rev++; resolve(); };
      tx.onabort = () => reject(Error(stale ? "A newer copy exists. Reopen Classroom or save a separate attempt." :
        "Could not save. Check available storage and try again."));
    });
  }
  async function change(edit, additions, remove) {
    const next = copy(roster);
    edit(next);
    await write("roster", next, additions, remove);
    roster = next;
  }
  const person = id => roster.people.find(p => p.id === id);
  const names = ids => ids.map(id => person(id)?.name || "Former student").join(", ");
  const date = time => new Date(time).toLocaleString([], { month:"short", day:"numeric", year:"numeric", hour:"numeric", minute:"2-digit" });
  const button = (cmd, text, kind="outline", i) => btn("room:" + cmd, i, text, kind);
  const taskOf = id => roster.tasks.find(t => t.id === id);
  const input = (id, label, value="", max=90) => '<label>'+esc(label)+'<input autocomplete="off" id="rm'+id+'" maxlength="'+max+'" value="'+esc(value)+'"></label>';
  const value = id => $("#rm"+id).value.trim();
  const list = (items, selected) => items.map(([k,n]) => '<option value="'+esc(k)+'" '+(selected===k?"selected":"")+'>'+esc(n)+'</option>').join("");
  const byId = obj => [obj.id, obj.name];
  const current = () => roster.people.filter(p => !p.archived);
  const levels = ["Not observed","Independent","Verbal prompt","Visual support","Physical assistance","Not yet"];
  const avatar = p => '<span class="rmAvatar" style="--ink:'+["#5832a1","#08786d","#a34363","#205ba3","#985005"][p.color || 0]+'">'+esc(p.symbol || p.name.slice(0,1).toUpperCase())+'</span>';
  const row = (main, sub, actions, prefix="") => '<div class="rmRow">'+prefix+'<div><strong>'+esc(main)+'</strong><small>'+esc(sub)+'</small></div>'+actions+'</div>';
  const hint = text => '<p class="rmHint">'+esc(text)+'</p>';
  const choices = ids => '<div class="rmPick">'+current().map(p => '<label><input type="checkbox" name="classMember" value="'+p.id+'" '+(ids.includes(p.id)?"checked":"")+'>'+avatar(p)+esc(p.name)+'</label>').join("")+'</div>';
  const checked = () => Array.from(dialog.querySelectorAll('[name=classMember]:checked'), e => e.value);
  const modal = (title, body, tab=view) => {
    const tabs = [["home","Lessons","FolderOpen"],["people","Students","Smile"],["groups","Groups","Layers"],["reports","Progress","ArrowUp"],["backup","Backup","Download"]];
    dialog.innerHTML = '<div id="room"><div class="rmSide"><h2>My classroom</h2>'+
      tabs.map(([k,label,ico])=>button(k,label,k===tab?"active":"",icons[ico]?ico:"Grid2X2")).join("")+
      '<small>Teacher records<br>On this Mac only</small></div><div class="rmBody"><div class="rmTop"><h2>'+esc(title)+'</h2>'+
      btn("dismiss","X","","","Close classroom")+'</div><div class="rmScroll">'+body+'</div><div id="roomStatus" role="status"></div></div></div>';
    dialog.scrollTop = 0;
    if (!dialog.open) dialog.showModal();
    $("#room .rmScroll").scrollTop=0;
  };
  function warn(message) {
    const status = $("#roomStatus");
    if (dialog.open && status) status.textContent = message;
    else toast(message);
  }
  function attempts(task) { return task.people.length>1 ? "Shared · "+names(task.people) : names(task.people) || "Unassigned"; }
  async function sessions(tasks) {
    return Promise.all(tasks.map(async t => ({t, s:await read("s/"+t.id)})));
  }
  function score(s) {
    const events = s?.events || [], first = new Map();
    for (const e of events) if (!first.has(e.item)) first.set(e.item, e);
    const correct = [...first.values()].filter(e=>e.ok).length;
    return { total:first.size, correct, tries:events.length, retries:events.length-first.size };
  }
  function scoreText(s) {
    const r = score(s);
    return r.total ? r.correct+"/"+r.total+" right on first try · "+r.retries+" retries" : "No scored responses";
  }
  function taskRow({t,s}) {
    const state = s?.done ? "Finished" : s ? "Continue · page "+(s.index+1) : "Assigned";
    return row(t.name, attempts(t)+" · "+state+" · "+date(s?.at || t.at),
      (!s?.done ? button("run/"+t.id,s?"Resume":"Start","primary","Play"):"")+button("detail/"+t.id,"Details"));
  }
  async function home() {
    view="home"; folder="";
    const all = await sessions(roster.tasks);
    all.sort((a,b)=>(b.s?.at||b.t.at)-(a.s?.at||a.t.at));
    const open = all.filter(r=>!r.s?.done), past=all.filter(r=>r.s?.done);
    modal("Lessons",'<div class="rmHero"><div><small>Current design</small><h3>'+esc(project.name)+'</h3><p>Save a separate board and come back to it later.</p></div>'+
      button("track","Start & save","primary","Play")+button("assign","Assign","outline","Plus")+'</div>'+
      hint("Present still starts fresh. Saved boards keep their own copy of the design. Stop mirroring before opening student records.")+
      '<h3>In progress & assigned</h3>'+(open.map(taskRow).join("") || hint("No open lessons. Start a saved board or assign a lesson."))+
      (past.length?'<h3>Finished lessons</h3>'+past.map(taskRow).join(""):""));
  }
  function people(groups=false) {
    view=groups?"groups":"people"; folder="";
    const noun=groups?"group":"student";
    modal(groups?"Groups":"Student folders",'<div class="spread">'+button(groups?"group":"student","Add "+noun,"primary","Plus")+
      (groups?"":button("bulk","Add a list","outline"))+'</div>'+
      hint(groups?"Changing a group does not change its previous assignments.":"Use first names or classroom aliases. Folders keep attempts and observations together.")+
      (groups ? roster.groups.map(g=>row(g.name,names(g.people),button("group/"+g.id,"Edit")+button("assignGroup/"+g.id,"Assign"))).join("") :
      roster.people.map(p=>row(p.name,(p.archived?"Archived · ":"")+roster.tasks.filter(t=>t.people.includes(p.id)).length+" lessons",
      button("student/"+p.id,"Edit")+button("folder/"+p.id,"Open"),avatar(p))).join("")));
  }
  function editPerson(id) {
    const p=person(id);
    modal(p?"Edit student":"Add student",input("Name","Name or alias",p?.name,60)+
      '<label>Folder symbol<select id="rmSymbol">'+list(["","★","♥","☀","✿","◆","☁","♫"].map(k=>[k,k||"Initial"]),p?.symbol)+'</select></label>'+
      '<label>Folder color<select id="rmColor">'+list(["Plum","Teal","Berry","Blue","Amber"].map((n,i)=>[String(i),n]),String(p?.color??roster.people.length%5))+'</select></label>'+
      button("savePerson/"+(id||""),"Save student","primary")+(p?button("archive/"+id,p.archived?"Restore":"Archive"):""),"people");
    $("#rmName").focus();
  }
  function assign(ids=[]) {
    const projects=library.projects.filter(p=>!library.desks[p.id]?.trashed);
    modal("Assign a lesson",'<label>Lesson<select id="rmProject">'+list(projects.map(byId),project.id)+'</select></label>'+
      input("Skill","Skill or learning goal (optional)")+
      '<label>Who will work on it?<select id="rmGroup">'+list([["","Choose students"],["all","Whole class"],...roster.groups.map(byId)])+'</select></label>'+
      choices(ids)+(current().length?"":hint("Add students before assigning a lesson.")+button("student","Add student"))+
      '<label>How will they work?<select id="rmMode"><option value="each">Individual · a separate board for each child</option><option value="shared">Shared · one board for the group</option></select></label>'+
      hint("Shared scores stay with the group. Record individual observations separately.")+
      button("create","Assign lesson","primary","Check"),"home");
    $("#rmGroup").onchange=e=>{
      const ids=roster.groups.find(g=>g.id===e.target.value)?.people || [];
      dialog.querySelectorAll("[name=classMember]").forEach(c=>c.checked=e.target.value==="all"||ids.includes(c.value));
    };
  }
  async function create(p, members, skill) {
    const pack=uid(), at=Date.now();
    const tasks=members.map(people=>({id:uid(),pack,people,at,name:p.name,skill}));
    await change(r=>r.tasks.push(...tasks),[["p/"+pack,portable(p)]]);
    return tasks[0];
  }
  async function detail(id) {
    const t=taskOf(id), s=await read("s/"+id);
    const actions=(s?.done?"":button("run/"+id,s?"Resume":"Start","primary","Play"))+
      (s?button("again/"+id,"New attempt"):"")+(s&&!s.done?button("complete/"+id,"Mark finished"):"");
    const reset=s?'<details><summary>Start a new day</summary>'+hint("Check pages to keep. All other pages reset. The old board and scores stay in history.")+
      s.live.pages.map((p,i)=>'<label class="rmKeep"><input type="checkbox" name="keepPage" value="'+i+'">'+esc((i+1)+" · "+(p.pageName||"Page "+(i+1)))+'</label>').join("")+
      button("day/"+id,"Start new day","primary")+'</details>':"";
    modal(t.name,hint(attempts(t)+(t.skill?" · "+t.skill:""))+'<div class="rmActions">'+actions+'</div>'+reset+
      (s?'<h3>'+esc(scoreText(s))+'</h3>'+hint("First tries count only items attempted. Resets and retries stay in this attempt.")+
      (s.events.length?'<details><summary>Response history</summary>'+s.events.map(e=>row(e.label,(e.ok?"Correct":"Try again")+" · Page "+(e.page+1)+" · "+date(e.at),"")).join("")+'</details>':"")+
      button("review/"+id,"Review saved work","outline","Eye"):"")+
      (t.people.length?'<h3>Individual observations</h3>'+t.people.map(k=>row(person(k).name,"",button("observe/"+k+"/"+id,"Add note")+button("folder/"+k,"Folder"))).join(""):"")+
      '<hr>'+button("delete/"+id,"Delete this assignment","danger"));
  }
  function observe(id,task,note) {
    modal("Observation · "+person(id).name,input("Skill","Skill",taskOf(task)?.skill)+
      '<label>Level of support<select id="rmLevel">'+list(levels.map(k=>[k,k]))+'</select></label>'+
      '<label>What did you notice?<textarea id="rmNote" rows="4" maxlength="1800"></textarea></label>'+
      button((note?"updateNote/"+note.id:"saveNote/"+id+"/"+(task||"")),"Save observation","primary","Check")+
      (note?button("removeNote/"+note.id,"Delete observation","danger"):""),"people");
    if(note){
      $("#rmSkill").value=note.skill;
      $("#rmLevel").value=note.level;
      $("#rmNote").value=note.note;
    }
  }
  async function report(id,skill="") {
    folder=id||""; filter=skill; view=folder?"people":"reports";
    const tasks=roster.tasks.filter(t=>!folder||t.people.includes(folder));
    const notes=roster.notes.filter(n=>!folder||n.person===folder);
    const goals=[...new Set([...tasks,...notes].map(t=>t.skill).filter(Boolean))];
    const all=await sessions(tasks.filter(t=>!skill||t.skill===skill));
    all.sort((a,b)=>(b.s?.at||b.t.at)-(a.s?.at||a.t.at));
    const observations=notes.filter(n=>!skill||n.skill===skill).reverse();
    const individual=all.filter(({t,s})=>s&&t.people.length===1);
    const graph=individual.filter(({s})=>score(s).total).map(({t,s})=>{
      const r=score(s);
      return '<div class="rmGraph"><strong>'+esc(folder?t.name:names(t.people)+" · "+t.name)+'</strong><meter min="0" max="'+r.total+'" value="'+r.correct+'"></meter><span>'+r.correct+" / "+r.total+'</span><small>'+esc(date(s.at))+' · '+esc(t.skill)+'</small></div>';
    }).join("");
    const summary = '<div id="roomPrint"><h2>'+esc(folder?person(folder).name:"Class progress")+'</h2>'+
      hint((skill||"All skills")+" · "+individual.length+" individual attempts · "+observations.length+" observations")+
      '<h3>First try · individual responses only</h3>'+(graph||hint("Scored picture questions and targeted drops will appear here."))+
      '<h3>Observations</h3>'+observations.map(n=>row((folder?"":person(n.person).name+" · ")+n.skill+" · "+n.level,
        date(n.at)+(taskOf(n.task)?" · "+taskOf(n.task).name:"")+"\n"+n.note,button("editNote/"+n.id,"Edit"))).join("")+'</div>';
    modal(folder?"Student folder":"Progress",'<div class="rmActions"><select id="rmFilter" aria-label="Filter by skill">'+
      list([["","All skills"],...goals.map(g=>[g,g])],skill)+'</select>'+
      (folder?button("observe/"+folder,"Add note","primary","Plus")+button("assignOne/"+folder,"Assign"):"")+
      button("print","Print report")+'</div>'+summary+
      '<h3>Lessons</h3>'+hint("Shared work is listed as an assignment, never as an individual score.")+all.map(taskRow).join(""));
    $("#rmFilter").onchange=e=>dispatch("filter",e.target.value);
  }
  const flags = () => [openedLocks, changedPictures, revealedAfterChange];
  function snapshotBoard() {
    const clock={...lesson.clock};
    if(clock.end) clock.remaining=Math.max(0,clock.end-Date.now());
    clock.end=null;
    return {index:idx, live:copy(live),clock, pages:[...lesson.pages].map(([i,m])=>[i,copy(m.marks)]),
      flags:live.pages.map(p=>p.items.map(o=>flags().map(f=>f.has(o))))};
  }
  function restoreBoard(s) {
    idx=s.index;
    live=s.live;
    lesson.clock=s.clock;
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
    const state={...snapshotBoard(),at:Date.now(),rev:a.rev,done,events:copy(a.events)};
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
  function record(o, ok, item=o.id) {
    if (!active || active.closing) return;
    active.events.push({item:idx+"/"+item, page:idx, at:Date.now(), label:describe(o), ok:!!ok});
    mark();
  }
  function quiz(o) {
    if (!active) return;
    // Track only explicit quiz answers. Arbitrary clicks are unscored.
    const right=page().items.find(a=>a.quizAnswer && a.rules?.some(r=>r.state==="Disabled"));
    if (o.quizAnswer && right) record(o, o===right, "question");
  }
  function bind(task, pack, saved) {
    active={task,pack,rev:saved?.rev||0,events:saved?.events||[],
      previous:{idx,sel,extra,fromProjects}};
    active.ticker=setInterval(()=>{if(lesson?.clock.end) mark();},4000);
  }
  async function run(id) {
    const t=taskOf(id), pack=await read("p/"+t.pack), s=await read("s/"+id);
    if(!pack||s?.done) throw Error("Reopen Classroom to load the latest record.");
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
    toast(done?"Lesson finished · review in Classroom":"Progress saved · resume in Classroom");
  }
  async function saveOrdinary() {
    if(!playing||previewOrigin||active||sharedActivity) return;
    const design=copy(portable(project)), original=live;
    roster=await read("roster")||empty();
    if(!playing||live!==original) return;
    const t=await create(project,[[]],"");
    if(!playing||live!==original) return;
    bind(t,design);
    active.previous.idx=idx;
    render();mountLesson();
    await finish(false);
  }
  function backupScreen() {
    view="backup";
    modal("Private classroom backup",hint("Records are in this Chrome profile on this Mac. Clearing site data can erase them. Regular lesson exports and Mac project backups exclude this folder.")+
      hint("Choose a password of at least 12 characters. Keep it somewhere safe. A forgotten backup password cannot be recovered.")+
      '<label>Backup password<input id="rmPass" type="password" autocomplete="new-password"></label>'+
      button("download","Download protected backup","primary","Download")+
      '<hr><h3>Restore a backup</h3>'+hint("Restore your own trusted backup into an empty classroom. Enter its password above first. Existing records are never overwritten.")+
      '<input id="rmFile" type="file" accept=".mckroom">'+button("recover","Restore classroom"));
  }
  async function backup(restore) {
    const password=$("#rmPass").value;
    if(password.length<12) throw Error("Enter at least 12 characters.");
    if(restore && (roster.tasks.length||roster.people.length||roster.groups.length||roster.notes.length))
      throw Error("Restore needs an empty classroom.");
    const file=$("#rmFile").files[0];
    if(restore&&!file) throw Error("Choose your .mckroom backup.");
    const bytes=restore?new Uint8Array(await file.arrayBuffer()):crypto.getRandomValues(new Uint8Array(28));
    const encoder=new TextEncoder(), salt=bytes.slice(0,16), iv=bytes.slice(16,28);
    const material=await crypto.subtle.importKey("raw",encoder.encode(password),"PBKDF2",false,["deriveKey"]);
    const key=await crypto.subtle.deriveKey({name:"PBKDF2",salt,iterations:600000,hash:"SHA-256"},material,
      {name:"AES-GCM",length:256},false,["encrypt","decrypt"]);
    if(restore) {
      let result;
      try {
        const raw=await crypto.subtle.decrypt({name:"AES-GCM",iv},key,bytes.slice(28));
        result=JSON.parse(new TextDecoder().decode(raw));
      } catch { throw Error("Check the password and backup file."); }
      if(result.format!=="classroom-1") throw Error("This is not a classroom backup.");
      const data=new Map(result.data), next=data.get("roster");
      data.delete("roster");
      for(const arr of [next.groups,next.people,next.tasks,next.notes])
        if(!Array.isArray(arr)||arr.some(v=>!safeId(v.id))) throw Error("Invalid classroom data.");
      for(const t of next.tasks) {
        const pack=data.get("p/"+t.pack), s=data.get("s/"+t.id);
        if(!pack||!safeId(t.pack)||!t.people.every(id=>next.people.some(p=>p.id===id))) throw Error("Incomplete lesson.");
        for(const design of [pack.project,...(s?[s.live]:[])]) validateProject(copy(design),new Map(),new Map());
      }
      next.rev=roster.rev;
      await write("roster",next,[...data]);
      roster=next;
      return home();
    }
    const db=await getDB();
    const data=await new Promise((resolve,reject)=>{
      const tx=db.transaction("records"), store=tx.objectStore("records");
      const keys=store.getAllKeys(), values=store.getAll();
      tx.oncomplete=()=>resolve(keys.result.map((k,i)=>[k,values.result[i]]));
      tx.onabort=()=>reject(tx.error);
    });
    if(!data.length) throw Error("Add a student or save a lesson first.");
    const raw=encoder.encode(JSON.stringify({format:"classroom-1",data}));
    const encrypted=await crypto.subtle.encrypt({name:"AES-GCM",iv},key,raw);
    saveBlob(new Blob([bytes,encrypted]),"Classroom-"+new Date().toISOString().slice(0,10)+".mckroom");
    $("#rmPass").value="";
    warn("Backup prepared. Check Downloads before clearing any local data.");
  }
  async function dispatch(cmd, arg) {
    if(busy||!enabled()) return;
    busy=true;
    const [k,id,extraId]=cmd.split("/");
    try {
      if(k==="exit"||k==="finish") return await finish(k==="finish");
      if(k==="save") return await saveOrdinary();
      if(k==="fork"&&active) {
        const old=active;
        if(old.pending) await old.pending.catch(()=>{});
        clearTimeout(old.delay);
        const task={...old.task,id:uid(),at:Date.now()};
        roster=await read("roster");
        if(!await read("p/"+task.pack)) throw Error("The original assignment was removed.");
        await change(r=>r.tasks.push(task));
        old.task=task; old.rev=0;
        return await finish(false);
      }
      if(playing) return;
      if(k==="open") {
        finishSaving();
        if(diskQueued) saveToDisk(0);
        roster=await read("roster")||empty();
        askForStorage();
        return await home();
      }
      if(!roster||!dialog.open||!$("#room")) return;
      const name=$("#rmName")&&value("Name");
      if(["saveGroup","savePerson"].includes(k)&&!name) throw Error("Enter a name.");
      switch(k) {
        case "home": return await home();
        case "people": return people();
        case "groups": return people(true);
        case "student": return editPerson(id);
        case "bulk":
          return modal("Add students",'<label>One name or alias per line<textarea id="rmList" rows="9" maxlength="3500"></textarea></label>'+button("saveList","Create folders","primary"));
        case "saveList": {
          const lines=value("List").split(/\n/).map(x=>x.trim()).filter(Boolean);
          if(!lines.length||lines.some(n=>n.length>60)) throw Error("Use one name per line, up to 60 characters.");
          await change(r=>{
            for(const n of lines) {
              if(r.people.some(p=>p.name.toLowerCase()===n.toLowerCase())) throw Error("Use distinct aliases for students with the same name.");
              r.people.push({id:uid(),name:n,color:r.people.length%5});
            }
          });
          return people();
        }
        case "savePerson": {
          const values={name,symbol:value("Symbol"),color:+value("Color")};
          if(roster.people.some(p=>p.id!==id&&p.name.toLowerCase()===name.toLowerCase())) throw Error("That name is taken. Use a different alias.");
          await change(r=>id?Object.assign(r.people.find(p=>p.id===id),values):r.people.push({id:uid(),...values}));
          return people();
        }
        case "archive":
          await change(r=>{r.people.find(p=>p.id===id).archived=!person(id).archived;});
          return people();
        case "group": {
          const g=roster.groups.find(g=>g.id===id);
          return modal(g?"Edit group":"New group",input("Name","Group name",g?.name)+choices(g?.people||[])+button("saveGroup/"+(id||""),"Save group","primary"));
        }
        case "saveGroup": {
          const members=checked();
          if(!members.length) throw Error("Select at least one student.");
          await change(r=>{
            const g={id:id||uid(),name,people:members};
            if(id) r.groups[r.groups.findIndex(x=>x.id===id)]=g;
            else r.groups.push(g);
          });
          return people(true);
        }
        case "assign": return assign();
        case "assignGroup": return assign(roster.groups.find(g=>g.id===id).people);
        case "assignOne": return assign([id]);
        case "create": {
          const ids=checked();
          if(!ids.length) throw Error("Select one or more students.");
          if(value("Mode")==="shared"&&ids.length<2) throw Error("Choose at least two students for a shared board, or select Individual.");
          const p=library.projects.find(p=>p.id===value("Project"));
          await create(p,value("Mode")==="each"?ids.map(id=>[id]):[ids],value("Skill"));
          return await home();
        }
        case "track": return await run((await create(project,[[]],"")).id);
        case "run": return await run(id);
        case "detail": return await detail(id);
        case "review": {
          const t=taskOf(id), s=await read("s/"+id), pack=await read("p/"+t.pack);
          modal("Work sample",'<div class="rmActions">'+button("detail/"+id,"Back")+'<select aria-label="Saved page" id="rmPage">'+
            list(s.live.pages.map((p,i)=>[i,(i+1)+" · "+(p.pageName||"Page "+(i+1))]))+'</select></div><div id="rmSample"></div>');
          const draw=()=>{
            const i=+$("#rmPage").value, p=s.live.pages[i], w=Math.min(600,$("#rmSample").clientWidth-8);
            for(const [j,o] of p.items.entries())flags().forEach((f,k)=>{if(s.flags[i][j][k]) f.add(o);});
            previewPack=pack;
            try{
              const visible={...p,items:p.items.filter(a=>!a.hidden&&!a.zone).map(a=>{
                if(changedPictures.has(a)) return {...a,asset:a.afterAsset};
                if(a.step&&a.sequence?.[a.step-1])return {...a,asset:a.sequence[a.step-1]};
                if(a.school==="memory"&&!a.up&&!a.matched)return {...a,text:"?",cardPicture:false};
                return a;
              })};
              $("#rmSample").innerHTML=thumb(visible,w);
              const root=$("#rmSample article"), canvas=document.createElement("canvas");
              canvas.width=W(p); canvas.height=H(p);root.append(canvas);
              const covers=document.createElement("div");root.append(covers);
              drawMarks(canvas,covers,new Map(s.pages).get(i)||[],p);
              covers.querySelectorAll("button").forEach(el=>el.remove());
            }finally{previewPack=null;}
          };
          $("#rmPage").value=String(s.index);$("#rmPage").onchange=draw;draw();return;
        }
        case "day": {
          const t={...taskOf(id),id:uid(),at:Date.now()}, s=await read("s/"+id), pack=await read("p/"+t.pack);
          const keep=new Set(Array.from(dialog.querySelectorAll("[name=keepPage]:checked"),el=>+el.value));
          for(const [i,p] of pack.project.pages.entries()) if(!keep.has(i)){
            s.live.pages[i]=p;s.flags[i]=p.items.map(()=>[false,false,false]);
          }
          Object.assign(s,{at:t.at,rev:1,events:[],pages:s.pages.filter(([i])=>keep.has(i)),index:0,done:false,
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
          if(!confirm("Delete this assignment and saved board? Observations and the original lesson will stay.")) return;
          const t=taskOf(id), remove=["s/"+id];
          if(!roster.tasks.some(x=>x.id!==id&&x.pack===t.pack)) remove.push("p/"+t.pack);
          await change(r=>r.tasks=r.tasks.filter(x=>x.id!==id),[],remove);
          return await home();
        }
        case "reports": return await report();
        case "folder": return await report(id);
        case "filter": return await report(folder,arg);
        case "observe": return observe(id,extraId);
        case "editNote": case "updateNote": case "removeNote": {
          const n=roster.notes.find(n=>n.id===id);
          if(k==="editNote")return observe(n.person,n.task,n);
          if(k==="removeNote"){
            if(!confirm("Delete this observation permanently?"))return;
            await change(r=>r.notes=r.notes.filter(item=>item.id!==id));
          }else{
            const fields={skill:value("Skill"),level:value("Level"),note:value("Note")};
            if(!fields.skill)throw Error("Add the skill to track.");
            await change(r=>Object.assign(r.notes.find(item=>item.id===id),fields));
          }
          return await report(n.person);
        }
        case "saveNote": {
          const n={id:uid(),person:id,task:extraId,at:Date.now(),skill:value("Skill"),level:value("Level"),note:value("Note")};
          if(!n.skill) throw Error("Add the skill to track.");
          await change(r=>r.notes.push(n));
          return await report(id);
        }
        case "print": {
          const sheet=$("#roomPrint").cloneNode(true);
          sheet.id="teacherPrint";
          sheet.querySelectorAll("button").forEach(el=>el.remove());
          document.body.append(sheet);
          try {window.print();} finally {sheet.remove();}
          break;
        }
        case "backup": return backupScreen();
        case "download": case "recover": return await backup(k==="recover");
      }
    } catch(e) {warn(e.message||"Could not open the local classroom.");}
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
  return {enabled,dispatch,controls,mark,record,quiz,
    get active(){return active;}, get pack(){return active?.pack||previewPack;}};
})();
