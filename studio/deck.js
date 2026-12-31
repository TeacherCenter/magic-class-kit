// Local-only reader for common PowerPoint and Canva PPTX exports. No macro,
// HTML, font, remote image or media execution. Never extract paths to disk.
async function readSlides(file) {
  const invalid=()=>{throw Error("Choose an unencrypted .pptx up to 40 MB with 1–100 slides.");};
  if(!file || file.size>40*1024*1024) invalid();
  const bytes=new Uint8Array(await file.arrayBuffer()), view=new DataView(bytes.buffer);
  const u16=i=>view.getUint16(i,true), u32=i=>view.getUint32(i,true);
  const files=new Map(), decoder=new TextDecoder();
  let end=bytes.length-22;
  while(end>=0&&end>=bytes.length-65557&&u32(end)!==0x06054b50)end--;
  if(end<0||u32(end)!==0x06054b50||u16(end+10)>6000)invalid();
  let cursor=u32(end+16), budget=96*1024*1024;
  for(let n=0;n<u16(end+10);n++) {
    if(u32(cursor)!==0x02014b50||u16(cursor+8)&1)invalid();
    const length=u16(cursor+28), offset=u32(cursor+42), size=u32(cursor+24), compressed=u32(cursor+20);
    const name=decoder.decode(bytes.subarray(cursor+46,cursor+46+length));
    const start=offset+30+u16(offset+26)+u16(offset+28);
    if(u32(offset)!==0x04034b50||start+compressed>end||files.has(name))invalid();
    files.set(name,{start,size,compressed,method:u16(cursor+10)});
    cursor+=46+length+u16(cursor+30)+u16(cursor+32);
  }
  async function read(path) {
    const entry=files.get(path);
    if(!entry)invalid();
    const {start,size,compressed,method}=entry;
    if((budget-=size)<0||size>25*1024*1024||![0,8].includes(method))invalid();
    const source=bytes.subarray(start,start+compressed);
    if(!method){if(size!==compressed)invalid();return source;}
    const out=new Uint8Array(size);
    const reader=new Blob([source]).stream().pipeThrough(new DecompressionStream("deflate-raw")).getReader();
    let i=0;
    for(;;) {
      const {value,done}=await reader.read();
      if(done)break;
      if(i+value.length>size){await reader.cancel();invalid();}
      out.set(value,i);i+=value.length;
    }
    if(i!==size) invalid();
    return out;
  }
  async function xml(path){
    if(files.get(path)?.size>6*1024*1024)invalid();
    const text=decoder.decode(await read(path));
    if(/<!DOCTYPE/i.test(text))invalid();
    const doc=new DOMParser().parseFromString(text,"application/xml");
    if(doc.querySelector("parsererror"))invalid();
    return doc;
  }
  const tags=(el,key)=>Array.from(el?.getElementsByTagNameNS("*",key)||[]);
  const first=(el,key)=>el?.getElementsByTagNameNS("*",key)[0];
  const direct=(el,key)=>Array.from(el?.children||[]).find(n=>n.localName===key);
  const attr=(el,k)=>el?.getAttribute(k)||"";
  const number=(el,k)=>Number(attr(el,k))||0;
  const rgb=(el,fallback)=>hex("#"+attr(first(el,"srgbClr"),"val"),fallback);
  async function relations(path){
    const name=path.replace(/([^/]+)$/,"_rels/$1.rels");
    const map=new Map();
    if(files.has(name))for(const el of tags(await xml(name),"Relationship")){
      const target=attr(el,"Target");
      if(attr(el,"TargetMode")==="External"){
        const url=websiteAddress(target);
        if(url)map.set(attr(el,"Id"),url.href);
      }else{
        const url=new URL(target,"https://local.invalid/"+path);
        if(url.origin==="https://local.invalid")map.set(attr(el,"Id"),decodeURIComponent(url.pathname.slice(1)));
      }
    }
    return map;
  }
  const source="ppt/presentation.xml", pres=await xml(source), rels=await relations(source);
  const slides=tags(pres,"sldId").map(el=>rels.get(attr(el,"r:id")));
  if(!slides.length||slides.length>100||slides.some(p=>!files.has(p)))invalid();
  const ids=slides.map(()=>uid()), dim=first(pres,"sldSz");
  const cx=number(dim,"cx"),cy=number(dim,"cy");
  if(!(cx>0&&cy>0))invalid();
  const scale=1280/Math.max(cx,cy),width=Math.round(cx*scale),height=Math.round(cy*scale);
  if(Math.min(width,height)<320)invalid();
  const assets={}, cached=new Map(), pages=[], skipped=[];
  let total=0;
  async function imageKey(path){
    if(cached.has(path))return cached.get(path);
    const ext=path?.split(".").pop().toLowerCase();
    const type={png:"png",jpeg:"jpeg",jpg:"jpeg",gif:"gif",webp:"webp"}[ext];
    if(!type||!files.has(path))return null;
    const url=await dataURL(new Blob([await read(path)],{type:"image/"+type}));
    const im=new Image(); im.src=url;
    try{await im.decode();}catch{return null;}
    const id=uid();
    assets[id]={url,name:path.split("/").pop(),ratio:im.naturalWidth/im.naturalHeight};
    cached.set(path,id);return id;
  }
  for(const [i,path] of slides.entries()) {
    const doc=await xml(path), links=await relations(path);
    const bg=first(doc,"bg");
    const p={...blank(),linkId:ids[i],width,height,color:rgb(bg,"#ffffff"),pageName:"Slide "+(i+1)};
    if(first(bg,"blip"))p.bg=await imageKey(links.get(attr(first(bg,"blip"),"r:embed")))||"";
    pages.push(p);
    async function walk(parent,ox=0,oy=0,sx=scale,sy=scale,depth=0){
      if(depth>16)invalid();
      for(const el of parent?.children||[]){
        if(!["pic","sp","grpSp","cxnSp","graphicFrame"].includes(el.localName))continue;
        if(++total>5000)invalid();
        const props=direct(el,"spPr")||direct(el,"grpSpPr"), xf=direct(props,"xfrm");
        const off=direct(xf,"off"),ext=direct(xf,"ext");
        if(!xf){skipped.push(i+1);continue;}
        const x=ox+number(off,"x")*sx,y=oy+number(off,"y")*sy;
        const w=Math.max(1,number(ext,"cx")*sx),h=Math.max(1,number(ext,"cy")*sy);
        if(![x,y,w,h].every(n=>Number.isFinite(n)&&Math.abs(n)<=16000)){skipped.push(i+1);continue;}
        if(el.localName==="grpSp"){
          const origin=direct(xf,"chOff"), size=direct(xf,"chExt");
          const ax=w/number(size,"cx"), ay=h/number(size,"cy");
          if(!Number.isFinite(ax+ay)){skipped.push(i+1);continue;}
          await walk(el,x-number(origin,"x")*ax,y-number(origin,"y")*ay,ax,ay,depth+1);continue;
        }
        const title=attr(first(el,"cNvPr"),"name")||"Slide element";
        const dest=links.get(attr(first(el,"hlinkClick"),"r:id"));
        const action=slides.includes(dest)?{click:"Go to page",pageTarget:ids[slides.indexOf(dest)]}:
          websiteAddress(dest)?{click:"Open website",websiteUrl:dest}:{};
        const base={asset:"",angle:number(xf,"rot")/60000,...action};
        const pic=first(el,"blip"), textBox=direct(el,"txBody");
        const text=tags(textBox,"p").map(a=>tags(a,"t").map(n=>n.textContent).join("")).join("\n").trimEnd();
        const fill=rgb(direct(props,"solidFill"),null);
        let added=false;
        if(pic) {
          const key=await imageKey(links.get(attr(pic,"r:embed")));
          if(key) {
            const crop=first(el,"srcRect")||first(el,"fillRect");
            const inset=["l","t","r","b"].map(k=>number(crop,k)/100000);
            p.items.push(piece(title,x,y,w,h,{...base,asset:key,stretch:true,flip:attr(xf,"flipH")==="1",inset}));
            added=true;
          }
        } else if(first(props,"pathLst")&&(fill||first(props,"ln"))){
          // Recreate freeforms from numeric points only. Source XML never
          // enters the page. Preserve separate vector objects for editing.
          const line=direct(props,"ln"), stroke=rgb(line,"none");
          const pen=Math.max(0.4,number(line,"w")*scale);
          const paths=[];
          for(const shape of tags(props,"path")){
            const dx=w/number(shape,"w"),dy=h/number(shape,"h");
            if(!Number.isFinite(dx+dy))continue;
            let d="";
            for(const op of shape.children) {
              const cmd=({moveTo:"M",lnTo:"L",cubicBezTo:"C",quadBezTo:"Q",close:"Z"})[op.localName];
              if(!cmd)continue;
              d+=cmd+tags(op,"pt").map(pt=>(number(pt,"x")*dx).toFixed(3)+" "+(number(pt,"y")*dy).toFixed(3)).join(" ");
            }
            if(d)paths.push('<path d="'+d+'" fill="'+(fill||"none")+'" stroke="'+stroke+'" stroke-width="'+pen+'" stroke-linejoin="round"/>');
          }
          if(paths.length&&(fill||stroke!=="none")){
            const id=uid();
            const svg='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 '+w+' '+h+'" preserveAspectRatio="none">'+paths.join("")+'</svg>';
            assets[id]={url:"data:image/svg+xml;base64,"+btoa(svg),ratio:w/h,name:title};
            p.items.push(piece(title,x,y,w,h,{...base,asset:id,stretch:true}));
            added=true;
          }
        } else if(fill){
          const shape=({ellipse:"Circle",roundRect:"Rounded",triangle:"Triangle",star5:"Star",heart:"Heart"})[attr(first(props,"prstGeom"),"prst")]||"Square";
          p.items.push(piece(title,x,y,w,h,{...base,color:fill,shape}));added=true;
        }
        if(text){
          const run=first(textBox,"rPr")||first(textBox,"defRPr");
          const font=attr(first(run,"latin"),"typeface");
          p.items.push(piece(title,x,y,w,h,{...base,text,font:fonts.includes(font)?font:"Arial",
            size:clamp(number(run,"sz")*127*scale||Math.min(32,h*.75),8,220),
            bold:["true","1"].includes(attr(run,"b")),italic:["true","1"].includes(attr(run,"i")),
            align:({ctr:"center",r:"right"})[attr(first(textBox,"pPr"),"algn")]||"left",
            color:rgb(run,"#28253e")}));
          added=true;
        }
        if(!added&&base.click){p.items.push(piece(title,x,y,w,h,{...base,zone:"hot"}));added=true;}
        if(!added)skipped.push(i+1);
      }
    }
    await walk(first(doc,"spTree"));
  }
  if(!pages.some(p=>p.items.length||p.bg))throw Error("No supported objects were found in these slides.");
  return {project:{name:file.name.replace(/\.pptx$/i,""),pages,id:uid()},assets,skipped};
}
function deckPanel(layout){
  layout("Import PowerPoint · beta",'<p>Choose a .pptx file, including a PowerPoint export from Canva. Studio opens a new project and leaves the original file alone.</p>'+
    '<p>Basic text, pictures, shapes and supported links are editable. Fonts, crops, layouts and grouping may differ. Masters, animations, charts, audio and video are not imported.</p>'+
    '<input type="file" id="deckFile" accept=".pptx"><div id="deckSummary" role="status"></div><div id="deckPreview"></div>'+
    btn("make:openDeck","FilePlus2","Open a new project","primary","",true),"");
  const el=$("#deckFile"), button=$('[data-act="make:openDeck"]');
  let deck;
  el.onchange=async()=>{
    const file=el.files[0];
    if(!file)return;
    el.disabled=true;button.disabled=true;
    $("#deckSummary").textContent="Reading slides on this Mac…";
    $("#deckPreview").replaceChildren();
    try{
      deck=await readSlides(file);
      if(!el.isConnected||!dialog.open)return;
      const pages=deck.project.pages;
      $("#deckSummary").textContent=pages.length+" pages · "+pages.reduce((n,p)=>n+p.items.length,0)+" editable objects · "+deck.skipped.length+" skipped objects";
      const prior=library;
      try {
        library={...prior,assets:{...prior.assets,...deck.assets}};
        $("#deckPreview").innerHTML=pages.slice(0,12).map(p=>thumb(p,195)).join("");
      }finally{library=prior;}
      button.disabled=false;
    }catch(e){
      if(el.isConnected)$("#deckSummary").textContent="Could not read this file. "+e.message;
    }finally{el.disabled=false;}
  };
  button.onclick=e=>{
    e.stopPropagation();
    try{importData(deck);}catch{toast("Import failed. Check the source file.");}
  };
}
