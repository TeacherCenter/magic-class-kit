// Teacher-authored activities use the editor's regular objects, so layouts,
// photos, text, events and audio can be changed after inserting a page.
const lessonTools=(()=>{
  const games=[
    ["shareMat","Share equally","Grid2X2","Can we share equally?","","Take turns moving one picture at a time. Fill every space on each mat."],
    ["sort","Sorting","Layers","Where does it go?","Fruit | Apple, Pear, Peach\nVegetables | Pea, Corn, Carrot","Use 2–3 rows. Type a category, a vertical bar and up to four comma-separated cards."],
    ["order","Sequencing","ArrowRight","Put these in order","Seed\nSprout\nFlower","Enter 2–6 steps in the correct order."],
    ["memory","Memory pairs","Copy","Find the pairs","Sun\nMoon\nStar\nCloud","Enter 2–8 pairs. Use one label or two matching labels separated by |."],
    ["puzzle","Picture puzzle","Images","Put the picture together","", "Choose an image to split into six movable pieces."],
    ["paint","Tap to color","Paintbrush","Color the shapes","Star\nHeart\nCircle\nDiamond\nTriangle\nSquare","One shape per line. Tap to cycle colors."],
    ["trace","Tracing","Pencil","Trace with the pen","Aa","One letter or short word per page. Use the pen in Present."],
    ["frame","Ten-frame","Grid2X2","Fill the ten-frame","", "Drag counters onto the spaces."],
    ["count","Counting mat","Plus","Count the stars","5","Enter a number from 1 to 10."],
    ["pattern","Patterns","Shapes","What comes next?","A\nB\nA\nB\nA\nB","Enter 3–6 symbols. Children complete the last two spaces."],
    ["spell","Build a word","Type","Build the word","APPLE","One word per line, up to eight letters."],
    ["letters","Letter matching","Type","Match each letter","A | a\nB | b\nC | c","Use 2–5 rows with labels separated by |."],
    ["phonics","Sound matching","Volume2","Match the beginning sound","B | Ball\nF | Fish\nS | Sun","Use 2–5 sound and word pairs. Select a card in Studio to add a tap sound."],
    ["story","Interactive book","BookText","Our story","A tiny seed slept.\nThe rain fell.\nA flower bloomed.","One sentence per page. Add your pictures in the open space."],
    ["mystery","Mystery picture","Eye","What is hiding?","","Choose a picture, then tap the tiles to uncover it."],
    ["bingo","Bingo","Grid2X2","Picture words","Cat\nDog\nFish\nSun\nHat\nBee\nBus\nFox\nCup","Enter 4, 9 or 16 different words. Tap to mark each one."],
    ["choice","Choice board","MousePointerClick","What would you choose?","Books\nBlocks\nArt\nMusic","Tap to select. Tap again to clear a choice."],
    ["graph","Interactive graph","Layers","Which is your favorite?","Apple\nBanana\nPear","Use 2–5 options. Tap a column to vote."]
  ];
  const classroom=[
    ["calendar","Calendar","Grid2X2","Our calendar","","Shows the current month when the page opens. Tap dates to mark them."],
    ["days","Days of the week","Sun","What day is it?","","Highlights today automatically. Tap another day to explore."],
    ["weather","Weather","Cloud","How is the weather?","Sunny\nCloudy\nRainy\nSnowy\nWindy","Tap the weather to select it."],
    ["attendance","Attendance","Home","Who is here?","A\nB\nC\nD","Use classroom symbols or aliases. Tap to mark present."],
    ["schedule","Visual schedule","Check","Our day","Arrival\nBreakfast\nCircle time\nCenters\nOutside\nLunch","Tap an activity to mark it done."],
    ["jobs","Class jobs","Smile","Our helpers","Line leader\nDoor holder\nHelper\nLibrarian","Use one job per line. Edit the movable labels after inserting."],
    ["feelings","Feelings","Heart","How are you feeling?","Happy\nSad\nExcited\nWorried\nCalm","Tap a feeling to choose it."],
    ["vote","Question of the day","MessageCircle","Do you like snow?","Yes\nNo","Tap each answer to add a vote."],
    ["centers","Center rotations","RotateCcw","Center time","Blocks\nArt\nLibrary\nScience","One center per line. Tap Rotate to move groups."],
    ["first","First / Then","ArrowRight","Our plan","Clean up\nPlay outside","Two lines. Tap to mark each step complete."],
    ["jar","Reward jar","Star","Our star jar","10","Enter a goal from 1 to 30. Tap to add stars."],
    ["pick","Student picker","Sparkles","Whose turn is it?","Red\nBlue\nGreen","One public alias per line. Tap to pick at random."],
    ["time","Classroom clock","Timer","What time is it?","","Uses the Mac clock while presenting."],
    ["countdown","Countdown","Timer","Days until our celebration","","Choose a date. The number of days updates in Present."]
  ];
  const catalog=k=>k==="games"?games:classroom;
  const entry=k=>[...games,...classroom].find(a=>a[0]===k);
  const colors=["#e0d7ff","#c6f1e3","#ffdfb4","#cfe9ff","#ffd4de","#f5eca4"];
  const invalid=t=>{throw Error(t);};
  // The builder keeps the original list editor alongside visual picture groups.
  // Only the chosen mode is materialized into ordinary editable page objects.
  let groups, trial=null;
  function setupGroups(keys) {
    groups=["Red","Green"].map(name=>({name,items:Array(3).fill(name+" apple")}));
    const fields=$(".wkFields"), rows=$("#lsRows").closest("label");
    const hint=fields.querySelector("p");
    const box=document.createElement("div");
    rows.before(box);
    box.innerHTML='<div class="wkLine"><label>Sort by<select id="sortBy"><option>Pictures</option><option>Words</option></select></label><label id="sortStyleLabel">Layout<select id="sortStyle"><option>Baskets</option><option>Boxes</option></select></label></div><div id="groupList"></div><div id="sortPicker" hidden></div>';
    const list=$("#groupList"), picker=$("#sortPicker"),mode=$("#sortBy");
    const refresh=()=>fields.oninput();
    function show(){
      rows.hidden=hint.hidden=mode.value==="Pictures";
      list.hidden=$("#sortStyleLabel").hidden=!rows.hidden;picker.hidden=true;
      list.innerHTML=groups.map((g,i)=>'<div class="sortGroup"><div class="row"><input aria-label="Group '+(i+1)+'" maxlength="32" value="'+esc(g.name)+'">'+
        (groups.length>2?'<button title="Remove group" data-remove="'+i+'">'+icon("Trash2")+'</button>':'')+'</div><div class="row">'+
        g.items.map((k,j)=>'<button data-pick="'+i+','+j+'" title="Change '+esc(labelFor(k))+'">'+img(src(k))+'</button>').join("")+
        (g.items.length<4?'<button data-pick="'+i+','+g.items.length+'" title="Add picture">'+icon("Plus")+'</button>':'')+'</div></div>').join("")+
        (groups.length<3?'<button class="outline" data-group>Add group</button>':'');
      list.querySelectorAll("input").forEach((el,i)=>el.oninput=()=>groups[i].name=el.value);
    }
    mode.onchange=()=>{show();refresh();};
    list.onclick=e=>{
      const b=e.target.closest("button");
      if(!b)return;
      if(b.hasAttribute("data-group"))groups.push({name:"Group 3",items:[]});
      else if(b.hasAttribute("data-remove"))groups.splice(+b.dataset.remove,1);
      else if(b.dataset.pick){
        const [i,j]=b.dataset.pick.split(",").map(Number), items=groups[i].items;
        picker.innerHTML='<div class="spread"><b>Choose a picture</b><button title="Close pictures">'+icon("X")+'</button></div><input type="search" aria-label="Find picture" placeholder="Search pictures"><div class="sortArt"></div>'+
          (items[j]?'<button data-delete>Remove picture</button>':'');
        const search=picker.querySelector("input"),grid=picker.querySelector(".sortArt");
        const results=()=>{
          const term=search.value.toLowerCase().trim();
          const matches=keys.filter(k=>labelFor(k).toLowerCase().includes(term));
          grid.innerHTML=matches.slice(0,80).map(k=>'<button title="'+esc(labelFor(k))+'" data-picture="'+esc(k)+'">'+img(src(k))+'</button>').join("")||
            "<small>No matches</small>";
          if(matches.length>80)grid.insertAdjacentHTML("beforeend","<small>Search to narrow the results</small>");
        };
        search.oninput=e=>{e.stopPropagation();results();};
        picker.onclick=ev=>{
          const choice=ev.target.closest("button");
          if(!choice)return;
          if(choice.dataset.picture)items[j]=choice.dataset.picture;
          else if(choice.hasAttribute("data-delete"))items.splice(j,1);
          else{picker.hidden=true;return;}
          show();refresh();
        };
        picker.hidden=false;results();search.focus();picker.scrollIntoView({block:"nearest"});
        return;
      }
      show();refresh();
    };
    $("#lsTitle").value="Sort the apples";
    $("#lsBg").value="#e6f7ff";$("#lsAccent").value="#26496a";
    show();
  }
  function pictureSort(put,card,slots,drop,controls){
    const deck=[], baskets=$("#sortStyle").value==="Baskets";
    if(baskets)put(gameText("Drag each picture to its basket.",120,70,720,36,25,{color:"#524777"}));
    groups.forEach((g,i)=>{
      const title=g.name.trim();
      if(!title||!g.items.length)invalid("Give each group a name and at least one picture.");
      const w=880/groups.length-14,x=40+890/groups.length*i;
      let target;
      const props={capacity:4,arrange:true,alt:title};
      if(baskets){
        const mid=x+w/2;
        target=put(gamePicture("Basket",mid-111,203,222,222,{...props,name:title+" basket"}));
        card(title,mid-95,400,190,49,i);
      }else{
        card(title,x,82,w,48,i);
        target=card("",x,135,w,155,i,props);
      }
      for(const key of g.items)deck.push({key,target});
    });
    const pieces=mixList(deck);
    slots(pieces.length,(i,x,y,w,h)=>{
      const {key,target}=pieces[i],size=Math.min(w,h,76);
      put(gamePicture(key,x+(w-size)/2,y+(h-size)/2,size,size,drop(target)));
    },baskets?pieces.length:Math.min(6,pieces.length),baskets?111:304,baskets?95:154);
    controls();
  }
  function tryDraft(){
    if(!draft?.length || trial || playing)return;
    trial={pages:draft,idx,sel,extra,form:$("#workshop")};
    dialog.close();trial.form.remove();
    startLesson();
    live={...project,pages:copy(trial.pages)};
    idx=0;sel=null;extra=[];playing=true;playPage();
  }
  function endTrial(){
    const t=trial; trial=null;
    ({idx,sel,extra}=t);
    live=null;playing=false;
    if(document.fullscreenElement)document.exitFullscreen();
    render();dialog.replaceChildren(t.form);dialog.showModal();
  }
  let draft, visual;
  function setup(k,layout){
    const [,name,,title,sample,hint]=entry(k);
    const image=["mystery","puzzle"].includes(k);
    const iconOptions=[...uploadKeys().reverse(),...Object.keys(artwork),...Object.keys(collectionArt),...clipKeys];
    const date=new Date();date.setDate(date.getDate()+7);
    const body='<div class="wkBuilder"><div class="wkFields"><label>Title<input id="lsTitle" maxlength="58" value="'+esc(title)+'"></label>'+
      (sample?'<label>Content<textarea id="lsRows" maxlength="2500" rows="6">'+esc(sample)+'</textarea></label>':"")+
      (k==="shareMat"?'<div class="wkLine"><label>Mats<select id="matCount"><option>2</option><option selected>3</option><option>4</option></select></label>'+
        '<label>On each mat<select id="matSize"><option>1</option><option selected>2</option><option>3</option><option>4</option></select></label></div>'+
        '<label>What to share<select id="matAsset">'+[...new Set(["sticker-strawberry","sticker-apple","sticker-crayon","sticker-car","sticker-chick",...uploadKeys().reverse(),...Object.keys(collectionArt)])].map(a=>'<option value="'+esc(a)+'">'+esc(labelFor(a))+'</option>').join("")+'</select></label>':"")+
      (image?'<label>Picture<select id="lsPicture">'+iconOptions.map(key=>'<option value="'+esc(key)+'">'+esc(labelFor(key))+'</option>').join("")+'</select></label>':"")+
      (k==="countdown"?'<label>Event date<input id="lsDate" type="date" value="'+date.toLocaleDateString("sv-SE")+'"></label>':"")+
      info(hint)+(k==="attendance"||k==="pick"?info("Text here is part of the exported lesson. Use only labels you want to show on screen."):"")+
      '<div class="wkLine"><label>Background<input id="lsBg" type="color" value="#f7f4ff"></label><label>Accent<input id="lsAccent" type="color" value="#5434a3"></label></div>'+
      (["order","sort","spell","pattern","letters","phonics","puzzle"].includes(k)?'<label class="wkCheck"><input id="lsCheck" type="checkbox"> Wait for Check answers</label>':"")+
      '</div><div class="wkPreview"></div></div>';
    layout(name,body,"Add to lesson");
    visual=classroomCards.setup(k,iconOptions,colors);
    if(simpleStudio&&k==="sort")setupGroups(iconOptions);
    ($(".wkFields").oninput=()=>{
      draft=null;
      try{
        draft=build(k);
        $(".wkPreview").innerHTML=(simpleStudio||visual?'<div class="spread"><b>Live preview</b>'+btn("tryDraft","Play","Try it","outline")+'</div>':"")+thumb(draft[0],Math.max(120,Math.min(simpleStudio?495:383,$(".wkPreview").clientWidth-24)))+info(draft.length+" page"+(draft.length===1?"":"s")+" · Edit each piece after adding.");
        $("#wkIssue").textContent="";
      }catch(e){$(".wkPreview").innerHTML=visual?info(e.message):"";$("#wkIssue").textContent=e.message;}
    })();
  }
  function info(t){return "<p>"+esc(t)+"</p>";}
  function build(k){
    const title=$("#lsTitle").value.trim()||entry(k)[3], accent=$("#lsAccent").value;
    const rows=visual?.labels()||($("#sortBy")?.value==="Pictures"?"pictures":$("#lsRows")?.value||"").split("\n").map(t=>t.trim()).filter(Boolean);
    const columns=visual?.columns();
    const check=!!$("#lsCheck")?.checked;
    const pages=[];
    let p;
    function start(){
      p=gamePage(title);p.color=$("#lsBg").value;pages.push(p);
      put(gameText(title,26,14,908,62,Math.min(43,Math.floor(1310/title.length)),{color:accent}));
    }
    function put(o){p.items.push(o);return o;}
    function card(text,x,y,w,h,i=0,props={}){
      const size=Math.max(12,Math.min(40,h*.45,w*1.55/Math.max(2,text.length)));
      return put(gameNotice(text,x,y,w,h,size,i<0?accent:colors[i%colors.length],i<0?"#ffffff":gamePalette.ink,props));
    }
    function range(min,max,values=rows){
      if(values.length<min||values.length>max) invalid("Use "+(min===max?min:min+"–"+max)+" entries.");
    }
    function slots(n,fn,cols=Math.min(4,Math.ceil(Math.sqrt(n*1.5))),top=95,height=410){
      const w=900/cols,h=height/Math.ceil(n/cols);
      for(let i=0;i<n;i++){
        const last=visual&&n%cols&&i>=n-n%cols;
        const inset=last?(cols-n%cols)*w/2:0;
        fn(i,38+inset+i%cols*w,top+Math.floor(i/cols)*h,w-16,h-14);
      }
    }
    const drop=target=>({drag:true,snap:true,freeze:true,back:true,target:target.id,waitCheck:check,dropSound:"cue-ping"});
    const zone=(x,y,w,h,props={})=>put(piece("Answer space",x,y,w,h,{asset:"",zone:"drop",capacity:1,...props}));
    function controls(){
      card("Shuffle",42,465,165,53,0,{boardAction:"shuffle"});
      card("Start over",220,465,190,53,1,{boardAction:"return"});
      if(check)card("Check answers",645,465,275,53,-1,{boardAction:"check"});
    }
    if(!rows.length&&entry(k)[4])invalid("Enter at least one item.");
    if(rows.length>30)invalid("Use at most 30 lines.");
    if(rows.some(r=>r.length>130))invalid("Shorten each line to 130 characters.");
    if(["story","trace","spell"].includes(k)){
      for(const row of rows){
        start();
        if(k==="story"){
          card(row,55,344,850,92,0);
          if(pages.length>1)card("‹ Back",48,458,145,56,1,{school:"back"});
          if(pages.length<rows.length)card("Next ›",760,458,145,56,-1,{click:"Next page"});
        } else if(k==="trace"){
          if(row.length>12)invalid("Use 12 characters or fewer per line.");
          put(gameText(row,60,96,840,370,Math.min(210,1100/row.length),{color:"#b2a7d3",letterEffect:"trace"}));
        } else ordered(Array.from(row));
      }
      return pages;
    }
    function ordered(steps){
      range(2,8,steps);
      const w=880/steps.length;
      const targets=steps.map((text,i)=>{
        const x=43+w*i;
        card(String(i+1),x,105,w-8,108,i);
        return zone(x,105,w-8,108);
      });
      const deck=steps.map((text,i)=>({text,i}));
      const visible=k==="pattern"?deck.slice(0,-2):[];
      for(const {text,i} of visible)card(text,43+w*i,105,w-8,108,i);
      mixList(deck.slice(visible.length)).forEach(({text,i},j)=>{
        const a=card(text,47+w*j,284,w-16,100,1,drop(targets[i]));
        a.otherTargets=targets.filter((t,n)=>n!==i&&n>=visible.length&&steps[n]===text).map(t=>t.id);
      });
      controls();
    }
    start();
    if(k==="shareMat"){
      const mats=+$("#matCount").value,amount=+$("#matSize").value;
      const asset=$("#matAsset").value, width=900/mats,targets=[];
      put(gameText("Give each friend "+amount+".",50,75,860,40,28));
      for(let i=0;i<mats;i++){
        const cx=30+width*(i+.5);
        card("",cx-width/2+8,134,width-16,205,i);
        put(gamePicture("sticker-"+turnAnimals[i],cx-42,117,84,84));
        for(let j=0;j<amount;j++){
          const across=Math.min(2,amount), last=amount===3&&j===2;
          const x=cx+(last||amount===1?0:j%across?41:-41),y=amount<3?264:j<2?229:299;
          targets.push(card("",x-34,y-32,68,64,i,{capacity:1,labelColor:"#ffffff",radius:20,alt:"Space "+(j+1)+" for "+turnAnimals[i]}));
        }
      }
      const total=amount*mats,cols=Math.min(total,8);
      for(let i=0;i<total;i++){
        const n=Math.min(cols,total-Math.floor(i/cols)*cols),x=480+(i%cols-(n-1)/2)*97;
        put(gamePicture(asset,x-31,354+Math.floor(i/cols)*65,62,62,{...drop(targets[0]),otherTargets:targets.slice(1).map(a=>a.id)}));
      }
      card("Start over",365,488,230,44,-1,{boardAction:"return"});
    }else if(k==="order"||k==="pattern"){
      range(k==="order"?2:3,6);ordered(rows);
    }else if(k==="sort" && $("#sortBy")?.value==="Pictures"){
      pictureSort(put,card,slots,drop,controls);
    }else if(k==="sort"){
      range(2,3);
      const deck=[];
      rows.forEach((line,i)=>{
        const [title,words]=line.split("|").map(s=>s.trim());
        const list=words?.split(",").map(t=>t.trim()).filter(Boolean)||[];
        if(!title||!list.length||list.length>4)invalid("Use a category and 1–4 cards in each row.");
        const x=40+890/rows.length*i,w=880/rows.length-14;
        card(title,x,85,w,50,i);
        const target=card("",x,140,w,155,i,{capacity:4,arrange:true,alt:title});
        for(const text of list)deck.push({text,target});
      });
      const mixed=mixList(deck);
      slots(deck.length,(i,x,y,w,h)=>card(mixed[i].text,x,y,Math.min(125,w),Math.min(63,h),-1,drop(mixed[i].target)),Math.min(6,deck.length),311,145);
      controls();
    }else if(k==="letters"||k==="phonics"){
      range(2,5);
      const pairs=rows.map(r=>r.split("|").map(x=>x.trim()));
      if(pairs.some(r=>r.length!==2||!r[0]||!r[1]))invalid("Separate two matching labels with |.");
      const h=354/rows.length;
      const targets=pairs.map((a,i)=>{
        card(a[1],477,90+h*i,218,h-8,i);
        card("",707,90+h*i,183,h-8,i);
        return zone(707,90+h*i,183,h-8);
      });
      mixList(pairs).forEach((a,i)=>card(a[0],122,94+h*i,175,h-16,-1,drop(targets[pairs.indexOf(a)])));
      controls();
    }else if(k==="memory"){
      range(2,8);
      const deck=mixList(rows.flatMap((r,i)=>{
        const [a,b]=r.split("|");return [a,b||a].map(text=>({text:text.trim(),pair:i}));
      }));
      slots(deck.length,(i,x,y,w,h)=>card(deck[i].text,x,y,w,h,0,{school:"memory",pair:deck[i].pair,backColor:accent}));
    }else if(k==="mystery"){
      put(gamePicture($("#lsPicture").value,150,86,660,420));
      for(let i=0;i<12;i++)card(String(i+1),150+(i%4)*165,86+Math.floor(i/4)*140,165,140,i,{school:"hide",radius:0});
    }else if(k==="puzzle"){
      const ids=mixList([0,1,2,3,4,5]);
      put(gameTile("Puzzle board",32,101,408,298,"#ded6f8"));
      const slots=ids.map((_,i)=>zone(41+i%3*130,110+Math.floor(i/3)*140,130,140));
      ids.forEach((n,i)=>put(gamePicture($("#lsPicture").value,488+i%3*149,100+Math.floor(i/3)*165,130,140,{...drop(slots[n]),slice:n})));
      controls();
    }else if(k==="paint"){
      range(1,12);
      if(rows.some(key=>!Object.hasOwn(shapes,key)))invalid("Use Circle, Square, Rounded, Bubble, Triangle, Star, Heart, Arrow or Diamond.");
      slots(rows.length,(i,x,y,w,h)=>put(piece(rows[i],x,y,w,h,{asset:"",shape:rows[i],color:"#d6d2e2",school:"paint"})));
    }else if(k==="count"||k==="frame"){
      const count=k==="frame"?10:+rows[0];
      if(!Number.isInteger(count)||count<1||count>10)invalid("Use a whole number from 1 to 10.");
      const targets=[];
      for(let i=0;i<count;i++) {
        const x=45+i%5*137,y=132+Math.floor(i/5)*143;
        card(String(i+1),x,y,129,135,i);
        targets.push(zone(x,y,129,135));
      }
      put(gamePicture("Gold star",765,170,138,138,{...drop(targets[0]),infinite:true,otherTargets:targets.slice(1).map(o=>o.id)}));
      put(gameText("Drag a star",720,328,225,62,27));
    }else if(k==="graph"||k==="vote"){
      range(2,5);
      slots(rows.length,(i,x,y,w,h)=>card(rows[i],x,y,w,h,i,{school:"vote",votes:0,...visual?.props(i)}),columns||rows.length);
    }else if(k==="time"||k==="countdown"){
      if(k==="countdown"&&!$("#lsDate").value)invalid("Choose an event date.");
      card(k==="time"?"Clock":"Days left",110,139,740,285,-1,{school:k,until:$("#lsDate")?.value});
    }else if(k==="calendar"){
      put(gameText("Month",90,76,780,43,30,{school:"month"}));
      const days=["Sun","Mon","Tue","Wed","Thu","Fri","Sat"];
      for(let i=0;i<7;i++)put(gameText(days[i],49+i*124,121,118,36,22));
      slots(42,(i,x,y,w,h)=>card("",x,y,w,h,i%7,{school:"date",cell:i,radius:9}),7,163,366);
    }else if(k==="days"){
      slots(7,(i,x,y,w,h)=>card(["Sunday","Monday","Tuesday","Wednesday","Thursday","Friday","Saturday"][i],x,y,w,h,i,{school:"day",weekday:i}),4);
    }else if(k==="pick"){
      put(piece("Random picker",116,180,728,170,{asset:"",widget:"picker",choices:rows.join("\n")}));
    }else if(k==="jar"){
      const goal=+rows[0];
      if(!Number.isInteger(goal)||goal<1||goal>30)invalid("Choose a goal from 1 to 30.");
      card("Stars",129,108,702,371,0,{school:"jar",goal});
    }else if(k==="centers"||k==="jobs"){
      range(2,6);
      slots(rows.length,(i,x,y,w,h)=>{
        card(rows[i],x,y,w,h*.64,i,visual.props(i));
        card((k==="centers"?"Group ":"Helper ")+(i+1),x,y+h*.68,w,h*.32,-1,{school:k==="centers"?"group":"",drag:k==="jobs"});
      },columns,100,k==="jobs"?410:335);
      if(k==="centers")card("Rotate",362,456,236,62,-1,{school:"rotate"});
    }else{
      range(k==="first"?2:1,k==="first"?2:16);
      if(k==="bingo"&&(![4,9,16].includes(rows.length)||new Set(rows).size!==rows.length))invalid("Use 4, 9 or 16 unique entries.");
      const list=k==="bingo"?mixList(rows):rows;
      const single=["feelings","choice","weather"].includes(k)&&!visual?.multiple();
      slots(rows.length,(i,x,y,w,h)=>{
        const prefix=k==="first"?(i?"Then · ":"First · "):"";
        card(prefix+list[i],x,y,w,h,i,{school:single?"choice":"toggle",...visual?.props(i)});
      },k==="bingo"?Math.sqrt(rows.length):columns);
    }
    return pages;
  }
  function apply(){
    if(!draft?.length)invalid("Check the settings above.");
    const pages=draft, current=page();
    for(const p of pages)fitGamePage(p,W(),H());
    const replace=project.pages.length===1&&!current.items.length&&!current.bg&&!current.pageName&&!current.linkId&&current.color==="#ffffff";
    dialog.close();
    commit(()=>{
      idx=replace?0:project.pages.length;
      project.pages.splice(idx,replace?1:0,...pages);
      selectMany([]);left="Activities";right="";
    });
    draft=null;
    toast("Added to the lesson. Select any piece to edit it.", true);
  }
  const dateInfo=(o,now=new Date())=>{
    const first=new Date(now.getFullYear(),now.getMonth(),1).getDay();
    const day=o.cell-first+1;
    const end=new Date(now.getFullYear(),now.getMonth()+1,0).getDate();
    return {day:day>0&&day<=end?day:0, key:now.getFullYear()+"-"+now.getMonth()};
  };
  function art(o) {
    if(Number.isInteger(o.slice)&&o.slice>=0&&o.slice<6){
      return '<div class="art" style="position:relative;width:100%;height:100%;overflow:hidden"><img draggable="false" alt="" style="position:absolute;object-fit:cover;width:300%;height:200%;max-width:none;left:-'+100*(o.slice%3)+'%;top:-'+100*Math.floor(o.slice/3)+'%" src="'+esc(src(o.asset))+'"></div>';
    }
    if(o.classCard && o.cardPicture && src(o.asset) && o.school!=="vote"){
      const ink=hex(o.color,"#252240"), bg=hex(o.labelColor,"#ffffff");
      const size=Math.min(o.size,o.h*.22,o.w*1.48/Math.max(2,String(o.text||"").length));
      return '<div class="art ccFace'+(o.marked?' ccMarked':'')+'" style="background:'+bg+';color:'+ink+';border-radius:'+Number(o.radius||0)+'px;font-size:'+size+'px">'+
        img(src(o.asset),"")+(o.pictureOnly?"":"<strong>"+esc(o.text)+"</strong>")+
        (o.marked?'<b style="font-size:'+Math.min(32,o.w*.13,o.h*.2)+'px">✓</b>':"")+'</div>';
    }
    if(o.cardPicture && src(o.asset) && !(o.classCard&&o.school==="vote") && !(o.school==="memory" && playing&&!o.up&&!o.matched)){
      const selected=o.matched||o.marked;
      return '<div class="art lessonPic" style="border-radius:'+Number(o.radius||12)+'px;background:'+hex(o.labelColor,"#ffffff")+';box-shadow:'+(selected?"inset 0 0 0 5px #188764":"none")+'">'+img(src(o.asset),"")+
        '<strong style="color:'+hex(o.color,"#24183a")+';font-size:'+Math.min(o.size,o.h*.24)+'px">'+(selected?"✓ ":"")+esc(o.text)+'</strong></div>';
    }
    const now=new Date();
    const label=(text,extra={})=>textArt({...o,text,...extra});
    const selected={labelColor:"#226858",color:"#ffffff"};
    switch(o.school){
      case "date":{
        const {day,key}=dateInfo(o,now);
        if(!day)return '<div class="art"></div>';
        const marked=o.marked===key;
        return label(String(day),{size:o.h*.57,...(marked?selected:day===now.getDate()?{labelColor:"#6339aa",color:"#ffffff"}:{})});
      }
      case "month":return label(now.toLocaleDateString([],{month:"long",year:"numeric"}));
      case "day":return o.marked??(o.weekday===now.getDay()) ?label(o.text,selected):null;
      case "choice":case "toggle":return o.marked?label("✓ "+o.text,selected):null;
      case "memory":return playing&&!o.up&&!o.matched?label("?",{color:"#fff",labelColor:hex(o.backColor,"#5831a7"),size:o.h*.44}):o.matched?label(o.text,selected):null;
      case "vote":{
        const max=Math.max(1,...pageVotes(o));
        const amount=Number(o.votes)||0;
        const voteSize=o.classCard?Math.min(o.h*.085,o.w*.14,o.w*1.4/Math.max(2,o.text.length)):o.h*.065;
        return '<div class="art voteBox" style="background:'+hex(o.labelColor,"#d8f1e4")+';color:'+(o.classCard?hex(o.color,"#24213a"):"#24213a")+';font-size:'+voteSize+'px">'+
          (o.classCard&&o.cardPicture?img(src(o.asset),"ccVote"):"")+
          (o.pictureOnly&&o.cardPicture?"":'<span>'+esc(o.text)+'</span>')+'<div><i style="height:'+amount/max*100+'%"></i></div><b>'+amount+'</b></div>';
      }
      case "jar":return label("★".repeat(clamp(o.stars||0,0,30))+"☆".repeat(clamp(o.goal-(o.stars||0),0,30))+"\n"+(o.stars||0)+" / "+o.goal,{size:Math.min(o.w*.072,o.h*.136),color:"#764509",labelColor:"#fff1bb"});
      case "time":return label(now.toLocaleTimeString([],{hour:"numeric",minute:"2-digit"}),{size:o.w*.15});
      case "countdown":{
        const days=Math.max(0,Math.round((Date.parse(o.until)-Date.UTC(now.getFullYear(),now.getMonth(),now.getDate()))/86400000));
        return label(days===0?"Today or earlier":days+" day"+(days===1?"":"s"),{size:o.w*.115});
      }
    }
    return null;
  }
  function pageVotes(o){
    if(!playing||!live?.pages[idx]?.items.includes(o))return [Number(o.votes)||0];
    return page().items.filter(x=>x.school==="vote").map(x=>x.votes||0);
  }
  function tap(o) {
    const same=()=>page().items.filter(a=>a.school===o.school);
    switch(o.school){
      case "back":act("prev");return true;
      case "hide":show(o,true);break;
      case "jar":
        if((o.stars||0)<o.goal){
          o.stars=(o.stars||0)+1;redraw(o);
          if(o.stars===o.goal)celebrate();
        }
        break;
      case "date":{
        const {day,key}=dateInfo(o);
        if(day){o.marked=o.marked===key?"":key;redraw(o);}
        break;
      }
      case "day":case "choice":{
        const next=!o.marked;
        for(const a of same()){a.marked=a===o&&next;redraw(a);}break;
      }
      case "toggle":o.marked=!o.marked;redraw(o);break;
      case "paint":o.paintIndex=((o.paintIndex??-1)+1)%colors.length;o.color=colors[o.paintIndex];redraw(o);break;
      case "vote":o.votes=(o.votes||0)+1;same().forEach(a=>redraw(a));break;
      case "rotate":{
        const labels=page().items.filter(a=>a.school==="group");
        const text=labels.map(a=>a.text);text.unshift(text.pop());
        labels.forEach((a,i)=>{a.text=text[i];redraw(a);});break;
      }
      case "memory":{
        if(o.matched)break;
        const cards=same(), open=cards.filter(a=>a.up&&!a.matched);
        if(open.length>1){for(const a of open){a.up=false;redraw(a);}open.length=0;}
        if(o.up)break;
        o.up=true;redraw(o);
        if(open.length){
          const first=open[0],ok=first.pair===o.pair;
          if(ok) {
            first.matched=o.matched=true;redraw(first);redraw(o);ding();
            if(cards.every(a=>a.matched))celebrate();
          } else toast("Try another pair");
        }
        break;
      }
    }
    return false;
  }
  function tick(){
    if(!playing||!live?.pages[idx])return;
    for(const o of page().items) if(["time","date","month","countdown","day"].includes(o.school))redraw(o);
  }
  setInterval(tick,30000);
  return {catalog,setup,apply,art,tap,tryDraft,endTrial,get trial(){return trial;}};
})();
