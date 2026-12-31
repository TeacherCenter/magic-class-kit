// The workshop builds ordinary Studio objects. All batch operations use a
// single history entry and leave the source project untouched on cancel.
const workshop=(()=>{
  let section="design", tool="", strokes=[], pageDraft=null;
  const designs=[
    ["palette","Theme & colors","Palette"],["gradient","Gradient fill","Sun"],["ink","Draw artwork","Pencil"],
    ["shapes","Combine shapes","Shapes"],["vector","SVG colors","Paintbrush"],["grid","Arrange in a grid","Grid2X2"],
    ["master","Master elements","Layers"],["bulk","Make copies from a list","Copy"],["text","Find & replace text","Type"],
    ["swap","Replace a picture","Images"],["pages","Copy a page from…","FilePlus2"],["audit","Check lesson","Check"],["ppt","Import PowerPoint · beta","Upload"]
  ];
  const button=(k,name,i,style="outline")=>btn("make:"+k,i,name,style);
  const choices=(id,title,values)=>'<label>'+esc(title)+'<select id="wk'+id+'">'+values.map(([k,v])=>'<option value="'+esc(k)+'">'+esc(v)+'</option>').join("")+'</select></label>';
  const field=(k,title,v="",type="text")=>'<label>'+esc(title)+'<input id="wk'+k+'" type="'+type+'" value="'+esc(v)+'"></label>';
  const val=id=>$("#wk"+id).value;
  const num=(id,max)=>clamp(Math.floor(+val(id)||1),1,max);
  const info=t=>'<p>'+esc(t)+'</p>';
  function issue(t) {throw Error(t);}
  const edit=fn=>{dialog.close();commit(fn);};
  function layout(title,body,apply="Apply") {
    const header='<div class="spread"><h2>'+esc(title)+'</h2>'+btn("dismiss","X","","","Close")+'</div>';
    const tabs=[["design","Design"],["games","Activity builders"],["class","Classroom tools"]];
    dialog.innerHTML='<div id="workshop">'+header+'<div class="wkTabs">'+tabs.map(([k,n])=>button(k,n,null,k===section?"active":"")).join("")+'</div>'+
      '<div class="wkContent">'+body+'</div><div class="wkFoot"><span id="wkIssue" role="status"></span>'+
      (apply?button("apply",apply,"Check","primary"):"")+'</div></div>';
    if(!dialog.open) dialog.showModal();
    dialog.scrollTop=0;
  }
  function menu(k) {
    section=k; tool="";
    const all=k==="design"?designs:lessonTools.catalog(k);
    layout("Create",'<div class="wkTiles">'+all.map(([id,name,ico])=>button(id,name,ico,"wkTile")).join("")+'</div>',"");
  }
  const picks=()=>selection().filter(o=>!o.locked);
  const color=(key,label,v)=>field(key,label,hex(v,"#5630ad"),"color");
  const pictureList=()=>[...new Set([...uploadKeys().reverse(),...Object.keys(artwork),...Object.keys(collectionArt),...clipKeys])];
  function inspector(k) {
    tool=k;
    const o=selected(), count=picks().length;
    const title=designs.find(d=>d[0]===k)[1];
    let html="",apply="Apply";
    if(k==="palette") {
      const colors=project.theme||["#f7f4ff","#392773","#a5dfce"];
      html=info("Save three reusable colors to this project. Applying a theme changes unlocked text, shapes and solid page backgrounds.")+
        '<div class="wkLine">'+colors.map((c,i)=>color(i,["Paper","Text","Shapes"][i],c)).join("")+'</div>'+
        choices("Scope","Apply to",[["save","Palette only"],["page","This page"],["all","All pages"]]);
    } else if(k==="gradient") {
      html=info("Select one or more unlocked shapes. The first color is the shape fill.")+
        '<div class="wkLine">'+color("First","Start",o?.color)+color("End","End",o?.gradient||"#13b5b0")+field("Angle","Angle in degrees",o?.gradientAngle??120,"number")+'</div>'+
        '<div id="wkGradient"></div>'+choices("Kind","Fill",[["linear","Linear gradient"],["radial","Radial gradient"],["solid","Solid"]]);
    } else if(k==="ink") {
      strokes=[];
      html='<div class="wkLine">'+color("Pen","Ink","#5934b7")+field("Stroke","Width",8,"number")+button("undoInk","Undo stroke","Undo2")+'</div><canvas width="1000" height="470" id="wkCanvas"></canvas>';
      apply="Add drawing";
    } else if(k==="shapes") {
      html=info("Select at least two unlocked shapes. Creates a new transparent image from their silhouettes. The original shapes stay editable underneath.")+
        choices("Kind","Operation",[["join","Union"],["cut","Cut the front from the back"],["keep","Intersection"]])+color("Fill","Result color",o?.color);
    } else if(k==="vector") {
      const palette=vectorColors(o);
      html=palette.length?info("Recolor solid hexadecimal fills and strokes. The original stays in Uploads.")+
        '<div class="wkLine">'+palette.map((c,i)=>color(i,c,c)).join("")+'</div>':info("Select an uploaded SVG with solid hexadecimal colors. Bitmap images cannot be recolored here.");
      if(!palette.length) apply="";
    } else if(k==="grid") {
      html=info(count+" unlocked objects selected. Fit the selection into even rows and columns across this page.")+
        field("Cols","Columns",Math.max(1,Math.ceil(Math.sqrt(count))),"number")+field("Gap","Spacing",16,"number");
    } else if(k==="master") {
      html=info("Repeat selected elements on every page. Edit a linked copy, then apply again to update its siblings. Positions scale with each page. Use for non-interactive headers, artwork and footers.")+
        choices("Kind","Action",[["sync","Repeat or update on all pages"],["unlink","Detach this selection"]]);
    } else if(k==="bulk"||k==="text") {
      html=info(k==="bulk"?"Use a placeholder in text on the current page. Add one new page per value, keeping your original.":"Replace matching plain text across the project. Matching boxes adopt their base style.")+
        field("Find",k==="bulk"?"Placeholder":"Find",k==="bulk"?"{word}":"")+
        (k==="bulk"?'<label>One value per line, up to 80<textarea rows="5" id="wkValues"></textarea></label>':field("With","Replace with"))+
        '<p id="wkCount"></p>';
      apply=k==="bulk"?"Add pages":"Replace all";
    } else if(k==="swap") {
      html=info("Select an image first. Every use of that picture in this project will change, including backgrounds, flips and picture sequences.")+
        '<div class="wkLine">'+(o?.asset?img(src(o.asset)):"")+choices("Picture","New picture",pictureList().map(a=>[a,labelFor(a)]))+'<span id="wkNew"></span></div>';
    } else if(k==="pages") {
      html=choices("Project","Copy from",library.projects.filter(p=>!library.desks[p.id]?.trashed).map(p=>[p.id,p.name]))+
        '<div id="wkPages"></div><div id="wkPreview"></div>'+info("Links to pages outside this project need a new destination.");
      apply="Copy into this lesson";
    } else if(k==="audit") {
      const issues=[];
      project.pages.forEach((p,i)=>{
        const ids=new Set(p.items.map(o=>o.id));
        if(p.bg&&!src(p.bg)) issues.push("Page "+(i+1)+" · missing background");
        for(const a of p.items) {
          const prefix="Page "+(i+1)+" · "+describe(a)+" · ";
          if(a.click==="Go to page"&&!project.pages.some(b=>b.linkId&&b.linkId===a.pageTarget)) issues.push(prefix+"missing page link");
          if(a.click==="Open website"&&!websiteAddress(a.websiteUrl)) issues.push(prefix+"invalid website");
          if([...refs.map(k=>a[k]),...(a.otherTargets||[]),...[...(a.actions||[]),...rulesOf(a)].map(r=>r.to)].some(id=>id&&!ids.has(id))) issues.push(prefix+"missing linked object");
          if([a.asset,a.reverse,a.afterAsset,...(a.sequence||[])].some(x=>x&&!src(x))) issues.push(prefix+"missing image");
          if(a.waitCheck&&!p.items.some(b=>b.boardAction==="check")) issues.push(prefix+"add a Check answers control");
        }
      });
      html=info("Checks saved destinations, picture references and deferred answers. External sites still need a live test.")+
        (issues.length?issues.map(info).join(""):info("No missing references found."));apply="";
    }
    layout(title,html,apply);
    if(k==="ink") drawPad();
    if(k==="swap") ($("#wkPicture").onchange=()=>$("#wkNew").innerHTML=img(src(val("Picture"))))();
    if(k==="pages") ($("#wkProject").onchange=()=>{
      const p=library.projects.find(a=>a.id===val("Project"));
      $("#wkPages").innerHTML=choices("Page","Page",p.pages.map((a,i)=>[i,(i+1)+" · "+(a.pageName||"Untitled")]));
      ($("#wkPage").onchange=()=>{
        pageDraft=p.pages[+val("Page")];$("#wkPreview").innerHTML=thumb(pageDraft,290);
      })();
    })();
    if(k==="gradient") ($(".wkContent").oninput=()=>$("#wkGradient").style.background=gradient({color:val("First"),gradient:val("End"),gradientAngle:+val("Angle"),radial:val("Kind")==="radial"}))();
    if(k==="bulk"||k==="text") ($("#wkFind").oninput=()=>{
      $("#wkCount").textContent=val("Find")?matching().length+" matching text boxes":"";
    })();
  }
  function matching() {
    return (tool==="bulk"?[page()]:project.pages).flatMap(p=>p.items.filter(a=>a.text?.includes(val("Find"))));
  }
  function gradient(o) {
    const colors=hex(o.color,"#7041ca")+","+hex(o.gradient,"#ffffff")+")";
    return (o.radial?"radial-gradient(circle,":"linear-gradient("+(Number(o.gradientAngle)||0)+"deg,")+colors;
  }
  function addArt(url,name,w,h,x,y) {
    const id=uid();
    library.assets[id]={url,name,ratio:w/h};
    fileIn(id);
    const a=piece(name,x,y,w,h,{asset:id});
    page().items.push(a);selectMany([a]); right="Design";
  }
  function drawPad() {
    const c=$("#wkCanvas"), ctx=c.getContext("2d");
    const xy=e=>{const r=c.getBoundingClientRect();return [(e.clientX-r.left)*c.width/r.width,(e.clientY-r.top)*c.height/r.height];};
    c.onpointerdown=e=>{
      c.setPointerCapture(e.pointerId);
      strokes.push({points:[xy(e)],color:val("Pen"),width:num("Stroke",100)});
    };
    c.onpointermove=e=>{
      if(!c.hasPointerCapture(e.pointerId)||!strokes.length) return;
      strokes.at(-1).points.push(xy(e));paint();
    };
    function paint(){
      ctx.clearRect(0,0,c.width,c.height);
      for(const line of strokes){
        ctx.lineWidth=line.width;ctx.strokeStyle=line.color;ctx.lineCap=ctx.lineJoin="round";
        ctx.beginPath();for(const pt of line.points) ctx.lineTo(...pt);ctx.stroke();
      }
    }
    paint();
  }
  function vectorText(o) {
    const url=library.assets[o?.asset]?.url||"";
    if(!/^data:image\/svg\+xml;base64,/.test(url)) return "";
    return new TextDecoder().decode(Uint8Array.from(atob(url.split(",")[1]),c=>c.charCodeAt(0)));
  }
  function vectorColors(o) {
    return [...new Set(vectorText(o).match(/#[0-9a-f]{6}\b/gi)||[])].slice(0,32);
  }
  function assemble(items) {
    if(items.length<2) issue("Select two or more shapes.");
    const b=bounds(items), c=document.createElement("canvas"), g=c.getContext("2d");
    const scale=Math.min(2,4096/Math.max(b.w,b.h));
    c.width=Math.ceil(b.w*scale); c.height=Math.ceil(b.h*scale);
    g.scale(scale,scale);g.translate(-b.x,-b.y);
    g.fillStyle=val("Fill");
    items.forEach((a,i)=>{
      if(i)g.globalCompositeOperation={join:"source-over",cut:"destination-out",keep:"source-in"}[val("Kind")];
      g.save();g.translate(a.x+a.w/2,a.y+a.h/2);g.rotate((a.angle||0)*Math.PI/180);g.scale(a.w/100,a.h/100);g.translate(-50,-50);
      const p=new Path2D();
      if(a.shape==="Circle") p.ellipse(50,50,50,50,0,0,Math.PI*2);
      else if(polygons[a.shape]) for(const pair of polygons[a.shape].split(",")){
        const [x,y]=pair.split(" ");p.lineTo(parseFloat(x),parseFloat(y));
      }
      else if(["Bubble","Heart"].includes(a.shape)) p.addPath(new Path2D(shapeArt(a).match(/ d="([^"]+)"/)[1]));
      else p.roundRect(0,0,100,100,a.shape==="Rounded"?18:0);
      g.fill(p);g.restore();
    });
    if(!g.getImageData(0,0,c.width,c.height).data.some((v,i)=>i%4===3&&v)) issue("That operation would be empty.");
    edit(()=>addArt(c.toDataURL(),"Combined shape",b.w,b.h,b.x,b.y));
  }
  function apply() {
    const items=picks(), o=selected();
    if(tool==="palette") {
      const theme=[0,1,2].map(val);
      return edit(()=>{
        project.theme=theme;
        const pages=val("Scope")==="all"?project.pages:val("Scope")==="page"?[page()]:[];
        for(const p of pages){
          p.color=theme[0];
          for(const a of p.items) if(!a.locked){
            if(a.shape) a.color=theme[2]; else if(a.text!=null) a.color=theme[1];
          }
        }
      });
    }
    if(tool==="gradient") {
      const shapes=items.filter(a=>a.shape);
      if(!shapes.length) issue("Select a shape, then open Gradient fill.");
      return edit(()=>shapes.forEach(a=>Object.assign(a,{color:val("First"),gradient:val("Kind")==="solid"?"":val("End"),radial:val("Kind")==="radial",gradientAngle:+val("Angle")})));
    }
    if(tool==="ink") {
      if(!strokes.some(s=>s.points.length>1)) issue("Draw a line first.");
      const w=Math.min(W()*.65,H()),h=w*.47;
      return edit(()=>addArt($("#wkCanvas").toDataURL(),"Drawing",w,h,(W()-w)/2,(H()-h)/2));
    }
    if(tool==="shapes") return assemble(items.filter(a=>a.shape));
    if(tool==="vector"){
      const colors=vectorColors(o);
      const svg=vectorText(o).replace(/#[0-9a-f]{6}\b/gi,k=>colors.includes(k)?val(colors.indexOf(k)):k);
      const url="data:image/svg+xml;base64,"+btoa(Array.from(new TextEncoder().encode(svg),n=>String.fromCharCode(n)).join(""));
      return edit(()=>{
        const id=uid();library.assets[id]={...library.assets[o.asset],url,name:"Recolored artwork"};fileIn(id);o.asset=id;
      });
    }
    if(tool==="grid") {
      if(!items.length) issue("Select objects first.");
      const cols=Math.min(items.length,num("Cols",30)),rows=Math.ceil(items.length/cols);
      const gap=Math.max(0,+val("Gap")||0), w=(W()-gap*(cols+1))/cols,h=(H()-gap*(rows+1))/rows;
      if(Math.min(w,h)<24) issue("Reduce the spacing or select fewer items.");
      return edit(()=>items.forEach((a,i)=>{
        const scale=Math.min(w/a.w,h/a.h);a.w*=scale;a.h*=scale;
        if(a.size) a.size*=scale;
        a.x=gap+(i%cols)*(w+gap)+(w-a.w)/2;
        a.y=gap+Math.floor(i/cols)*(h+gap)+(h-a.h)/2;
      }));
    }
    if(tool==="master") {
      if(!items.length) issue("Select objects to repeat.");
      if(items.some(a=>a.drag||a.click||a.widget||a.site||a.zone||a.rules?.length||a.group)) issue("Choose ungrouped decoration or text without interactions.");
      return edit(()=>items.forEach(a=>{
        if(val("Kind")==="unlink"){delete a.master;return;}
        a.master ||= uid();
        for(const p of project.pages) if(p!==page()){
          const t=p.items.find(x=>x.master===a.master);
          const next=copy(a), sx=W(p)/W(),sy=H(p)/H();
          next.id=t?.id||uid();next.x*=sx;next.w*=sx;next.y*=sy;next.h*=sy;
          if(next.size)next.size*=Math.min(sx,sy);
          if(t) p.items[p.items.indexOf(t)]=next;else p.items.push(next);
        }
      }));
    }
    if(tool==="text"||tool==="bulk"){
      const search=val("Find");
      if(!search||!matching().length) issue("Enter text that appears in the lesson.");
      function replace(a,v) {
        a.text=a.text.replaceAll(search,()=>v);delete a.runs;
      }
      if(tool==="text")return edit(()=>matching().forEach(a=>replace(a,val("With"))));
      const rows=val("Values").split(/\n/).map(t=>t.trim()).filter(Boolean);
      if(!rows.length||rows.length>80) issue("Enter 1 to 80 values.");
      const source=page();
      return edit(()=>rows.forEach(v=>{
        const p=duplicatePage(source);
        p.pageName=v.slice(0,72);
        p.items.filter(a=>a.text?.includes(search)).forEach(a=>replace(a,v));project.pages.push(p);
      }));
    }
    if(tool==="swap"){
      if(!o?.asset||!src(o.asset)) issue("Select a picture first.");
      const old=o.asset, key=val("Picture");
      if(old===key) issue("Choose a different picture.");
      return edit(()=>project.pages.forEach(p=>{
        if(p.bg===old)p.bg=key;
        for(const a of p.items) {
          for(const f of ["asset","afterAsset","reverse"]) if(a[f]===old) a[f]=key;
          if(a.sequence) a.sequence=a.sequence.map(v=>v===old?key:v);
        }
      }));
    }
    if(tool==="pages")return edit(()=>{
      const p=duplicatePage(pageDraft);
      for(const a of p.items) delete a.master;
      project.pages.splice(++idx,0,p);selectMany([]);
    });
  }
  function route(k) {
    try{
      if(["design","games","class"].includes(k)) return menu(k);
      if(designs.some(d=>d[0]===k)) section="design";
      else if(lessonTools.catalog("class").some(d=>d[0]===k)) section="class";
      else if(lessonTools.catalog("games").some(d=>d[0]===k)) section="games";
      if(k==="ppt")return deckPanel(layout);
      if(k==="undoInk"){strokes.pop();return drawPad();}
      if(k==="apply")return section==="design"?apply():lessonTools.apply(tool);
      if(designs.some(d=>d[0]===k))return inspector(k);
      tool=k;lessonTools.setup(k,layout);
    }catch(e){if($("#wkIssue"))$("#wkIssue").textContent=e.message;else toast(e.message);}
  }
  return {route,gradient,designs};
})();
