// Draft choices stay with the workshop until Add to lesson. Each becomes
// a normal editable card with its own asset reference and tap behavior.
const classroomCards = (() => {
  const presets = {
    weather:"sunny cloudy rainy snowy windy",
    feelings:"happy sad excited worried calm",
    schedule:"arrival breakfast circle-time blocks outside lunch",
    first:"clean-up outside", choice:"books blocks art music",
    centers:"blocks art library science", jobs:"line-leader door-holder helper library",
    attendance:"", vote:"clip-thumbs-up clip-thumbs-down"
  };
  const starters=[...new Set(Object.values(presets).flatMap(names=>names.split(" "))
    .filter(name=>name&&!name.startsWith("clip-")).map(name=>"sticker-"+name))];
  function setup(k,keys,colors){
    if(!Object.hasOwn(presets,k))return null;
    const source=$("#lsRows"), fields=$(".wkFields");
    const paired=["centers","jobs"].includes(k), fixed=k==="first";
    const min=fixed||paired||k==="vote"?2:1, max=fixed?2:paired?6:k==="vote"?5:16;
    const defaults=presets[k].split(" ");
    const rows=source.value.split("\n").map((label,i)=>({
      label, color:colors[i%colors.length],
      asset:defaults[i]?(defaults[i].startsWith("clip-")?defaults[i]:"sticker-"+defaults[i]):""
    }));
    const root=document.createElement("div");
    root.className="classCards";
    source.closest("label").replaceWith(root);
    root.innerHTML=`<div class="wkLine"><label>Show<select id="ccMode">
      <option value="both">Pictures + words</option><option value="pictures">Pictures only</option><option value="words">Words only</option></select></label>
      <label>Layout<select id="ccLayout"><option value="0">Auto grid</option>
      <option value="2">2 across</option><option value="3">3 across</option><option value="4">4 across</option>
      <option value="1">One column</option><option value="row">One row</option></select></label></div>
      <div id="ccStyles" class="seriesRow">${["sticker","paper","coloring"].map(style=>
        '<button type="button" data-style="'+style+'" aria-pressed="'+(style==="sticker")+'">'+img(src(style+"-"+(k==="feelings"?"happy":k==="weather"?"sunny":"arrival")))+artSeries[style]+'</button>').join("")}</div>
      ${k==="weather"?'<label class="wkCheck"><input type="checkbox" id="ccMulti"> Allow more than one weather choice</label>':""}
      <div class="spread"><b>Cards</b><small>Drag to reorder</small></div>
      <div class="ccList"></div>
      <button class="outline" data-cc="add">+ Add card</button>`;
    // Keep multi-line entry available for teachers bringing their own list.
    const bulk=document.createElement("details");
    bulk.innerHTML='<summary>Edit labels as a list</summary><label>One label per line<textarea rows="5" maxlength="2500"></textarea></label><button class="outline" type="button">Use these labels</button><small role="status"></small>';
    root.append(bulk);
    const text=bulk.querySelector("textarea");
    bulk.querySelector("summary").onclick=()=>{if(!bulk.open)text.value=rows.map(r=>r.label).join("\n");};
    bulk.oninput=e=>e.stopPropagation();
    bulk.querySelector("button").onclick=()=>{
      const labels=text.value.split("\n").map(t=>t.trim()).filter(Boolean);
      const error=bulk.querySelector("small");
      if(labels.length<min||labels.length>max||labels.some(t=>t.length>80)){
        error.textContent="Use "+(min===max?min:min+"–"+max)+" labels of up to 80 characters.";
        return;
      }
      const next=labels.map((label,i)=>({...rows[i],label,color:rows[i]?.color||colors[i%colors.length]}));
      rows.splice(0,rows.length,...next);bulk.open=false;error.textContent="";render();refresh();
    };
    const mode=$("#ccMode"), layout=$("#ccLayout"), list=root.querySelector(".ccList");
    if(k==="attendance"||k==="vote")mode.value="words";
    const refresh=()=>fields.oninput();
    const action=(key,title,content)=>'<button type="button" data-cc="'+key+'" title="'+esc(title)+'" aria-label="'+esc(title)+'">'+content+'</button>';
    function render(){
      bulk.open=false;
      $("#ccStyles").hidden=mode.value==="words"||!rows.some(r=>Object.hasOwn(collectionArt,r.asset));
      root.querySelector('[data-cc="add"]').hidden=rows.length>=max;
      list.innerHTML=rows.map((r,i)=>`<div class="ccRow" data-index="${i}">
        ${action("move","Drag or use arrow keys to move card "+(i+1),'<span aria-hidden="true">⠿</span>')}
        ${mode.value==="words"?"":action("pick","Change picture "+(i+1),r.asset?img(src(r.asset),""):icon("Images"))}
        <input aria-label="Card ${i+1} label" placeholder="${fixed?(i?"Then":"First"):"Card label"}" maxlength="80" value="${esc(r.label)}">
        <input type="color" aria-label="Card ${i+1} color" value="${r.color}">
        ${rows.length>min?action("delete","Remove card "+(i+1),icon("Trash2")):""}
      </div>`).join("");
    }
    function move(from,to){
      if(to===from||to<0||to>=rows.length)return;
      rows.splice(to,0,rows.splice(from,1)[0]);render();refresh();
      list.children[to].querySelector("button").focus();
    }
    list.onkeydown=e=>{
      if(!e.target.closest('[data-cc="move"]')||!["ArrowUp","ArrowDown"].includes(e.key))return;
      e.preventDefault();e.stopPropagation();
      const i=+e.target.closest(".ccRow").dataset.index;
      move(i,i+(e.key==="ArrowUp"?-1:1));
    };
    list.onpointerdown=e=>{
      const grip=e.target.closest('[data-cc="move"]');
      if(!grip)return;
      const row=grip.closest(".ccRow"), from=+row.dataset.index;
      let to=from;
      grip.setPointerCapture(e.pointerId);
      grip.onpointermove=ev=>{
        const target=document.elementFromPoint(ev.clientX,ev.clientY)?.closest(".ccRow");
        if(!target)return;
        list.querySelector(".ccTarget")?.classList.remove("ccTarget");
        target.classList.add("ccTarget");to=+target.dataset.index;
      };
      grip.onpointerup=()=>{grip.onpointercancel();move(from,to);};
      grip.onpointercancel=()=>{
        list.querySelector(".ccTarget")?.classList.remove("ccTarget");
        grip.onpointermove=grip.onpointerup=grip.onpointercancel=null;
      };
    };
    function picker(row,r){
      const old=list.querySelector(".ccPicker"),closing=row.nextElementSibling===old&&old;
      old?.remove();if(closing)return;
      const box=document.createElement("div");
      box.className="ccPicker";
      row.after(box);
      box.innerHTML=`<div class="spread"><b>Choose a picture</b>${action("close","Close pictures",icon("X"))}</div>
        <input type="search" placeholder="Search pictures" aria-label="Search pictures">
        <div class="wkLine"><select aria-label="Picture source"><option>All pictures</option><option>My uploads</option><option>Stickers</option></select>
        <button class="outline" data-cc="upload">Upload</button><input hidden type="file" accept="image/*"></div>
        <div class="ccArt"></div><small role="status"></small>`;
      const search=box.querySelector("input"), filter=box.querySelector("select"), file=box.querySelector('[type=file]');
      const status=box.querySelector("small"), grid=box.querySelector(".ccArt");
      function results(){
        const term=search.value.trim().toLowerCase();
        const options=filter.selectedIndex===1?uploadKeys().reverse():filter.selectedIndex===2?keys.filter(a=>a.startsWith("sticker-")):
          [...new Set([...uploadKeys().reverse(),...starters,...keys])];
        const matches=options.filter(a=>labelFor(a).toLowerCase().includes(term));
        grid.innerHTML=matches.slice(0,80).map(a=>'<button data-art="'+esc(a)+'" title="'+esc(labelFor(a))+'">'+img(src(a),"")+'</button>').join("");
        grid.scrollTop=0;
        status.textContent=!matches.length?"No pictures found. Try another search or upload a picture.":matches.length>80?"Showing 80 pictures. Search to narrow the results.":"";
      }
      function select(a){
        r.asset=a;
        if(!r.label.trim())r.label=labelFor(a).replace(/\.[a-z0-9]+$/i,"").slice(0,80);
        render();refresh();
      }
      box.oninput=e=>{e.stopPropagation();if(e.target!==file)results();};
      box.onclick=e=>{
        e.stopPropagation();
        const b=e.target.closest("button");
        if(b?.dataset.art)select(b.dataset.art);
        else if(b?.dataset.cc==="close")box.remove();
        else if(b?.dataset.cc==="upload")file.click();
      };
      file.onchange=async()=>{
        if(!file.files.length)return;
        try{
          const data=await readPictureFile(file.files[0]);
          if(!box.isConnected)return;
          const id=uid();library.assets[id]=data;persist();select(id);
        }catch{status.textContent="Could not open that picture. Try PNG or JPEG.";}
      };
      results();search.focus({preventScroll:true});box.scrollIntoView({block:"nearest"});
    }
    root.onclick=e=>{
      const b=e.target.closest("button"),row=b?.closest(".ccRow"),i=+row?.dataset.index;
      if(b?.dataset.style){
        for(const r of rows){
          if(!Object.hasOwn(collectionArt,r.asset))continue;
          const key=b.dataset.style+r.asset.slice(r.asset.indexOf("-"));
          if(Object.hasOwn(collectionArt,key))r.asset=key;
        }
        for(const button of root.querySelectorAll("[data-style]"))button.setAttribute("aria-pressed",String(b===button));
        render();refresh();return;
      }
      switch(b?.dataset.cc){
        case "pick":return picker(row,rows[i]);
        case "add":rows.push({label:"",asset:"",color:colors[rows.length%colors.length]});break;
        case "delete":rows.splice(i,1);break;
        default:return;
      }
      render();refresh();
      if(b.dataset.cc==="add")list.lastElementChild.querySelector("input").focus();
    };
    root.oninput=e=>{
      const row=e.target.closest(".ccRow");
      if(row)bulk.open=false;
      if(row)rows[+row.dataset.index][e.target.type==="color"?"color":"label"]=e.target.value;
      if(e.target===mode)render();
    };
    render();
    return {
      labels(){
        return rows.map(({label,asset},i)=>{
          if(mode.value==="pictures"&&!asset)throw Error("Choose a picture for card "+(i+1)+".");
          if(mode.value!=="pictures"&&!label.trim())throw Error("Give card "+(i+1)+" a label.");
          return label.trim()||labelFor(asset);
        });
      },
      columns(){
        const n=rows.length;
        const cols=layout.value==="row"?n:Math.min(+layout.value,n)||(
          k==="vote"?n:n===4?2:paired?Math.min(n,3):Math.min(4,Math.ceil(Math.sqrt(n*1.5))));
        if(cols>6||Math.ceil(n/cols)>(paired?3:k==="vote"?2:5))throw Error("Choose Auto grid to give these cards more room.");
        return cols;
      },
      props(i){
        const {color,asset}=rows[i];
        const rgb=color.slice(1).match(/../g).map(x=>parseInt(x,16));
        const ink=rgb[0]*.299+rgb[1]*.587+rgb[2]*.114<138?"#ffffff":"#252240";
        return {labelColor:color,color:ink,classCard:true,...(mode.value!=="words"&&asset?
          {asset,cardPicture:true,pictureOnly:mode.value==="pictures"}:{})};
      },
      multiple:()=>!!$("#ccMulti")?.checked
    };
  }
  return {setup};
})();
