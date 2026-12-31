// The Mac launcher uses the streamlined workspace. Keep the layout preference
// in this browser, separate from projects, exports and undo history.
let simpleStudio = !document.querySelector('meta[name="magic-kit-preview"]') && ["127.0.0.1","localhost"].includes(location.hostname);
try {
  const pref=localStorage.getItem("mck.layout");
  if(pref) simpleStudio=pref==="studio";
} catch {}
const studioRail=[
  ["Projects","FolderOpen","Projects"],["designShelf","WandSparkles","Design"],
  ["Elements","Shapes","Elements"],["Text","Type","Text"],
  ["mediaShelf","Images","Media"],["Activities","MousePointerClick","Activities"],
  ["classShelf","Sun","Class tools"]
];
const mediaShelves=[["Images","Images","Image library"],["Uploads","Upload","Uploads"],["Media","Music","Audio & fonts"],["YouTube","MonitorPlay","YouTube"],["Embed","CodeXml","Embed"]];
const hasMediaShelf=()=>mediaShelves.some(([k])=>k===left);
function studioNav(){
  const key=hasMediaShelf()?"mediaShelf":["Graphics","Frames"].includes(left)?"Elements":left;
  return studioRail.map(([id,i,label])=>btn(id,i,label,key===id?"active":"")).join("");
}
const studioLinks=entries=>'<div class="studioLinks">'+entries.map(([k,i,t])=>btn(k,i,t)).join("")+'</div>';
function studioShelf(){
  if(left==="designShelf")return panel("Design",
    studioLinks([["scenes","Images","Backgrounds"],["settings","Settings2","Page settings"],["make:palette","Palette","Theme & colors"],["make:gradient","Sun","Gradient fill"]])+
    '<h3>Artwork & layout</h3>'+studioLinks([["make:ink","Pencil","Draw artwork"],["make:shapes","Shapes","Combine shapes"],["make:vector","Paintbrush","SVG colors"],["make:grid","Grid2X2","Arrange in grid"],["make:master","Layers","Master elements"],["make:pages","Copy","Copy a page"]])+
    btn("Create","WandSparkles","All design tools","outline"));
  if(left==="mediaShelf")return panel("Media",studioLinks(mediaShelves));
  if(left==="classShelf")return panel("Class tools",studioLinks(lessonTools.catalog("class").map(([k,n,i])=>["make:"+k,i,n])));
}
function studioBack(){
  if(left==="Elements"){
    const recent=library.recent.filter(k=>!library.trash[k]&&src(k)).slice(0,3);
    return studioLinks([["Graphics","Palette","Graphics"],["Frames","Scaling","Frames"],["Images","Images","Pictures"],["make:ink","Pencil","Drawing"]])+
      (recent.length?'<h3>Recently used</h3><div class="recentStudio">'+recent.map(k=>'<button data-act="asset:'+esc(k)+'" title="'+esc(labelFor(k))+'">'+img(src(k))+'</button>').join("")+'</div>':"");
  }
  if(["Frames","Graphics"].includes(left))return btn("Elements","ArrowLeft","All elements");
  if(hasMediaShelf())return btn("mediaShelf","ArrowLeft","All media");
  return "";
}
function studioActions(k,v){
  if(k==="layoutSwitch"){
    simpleStudio=!simpleStudio;
    try {localStorage.setItem("mck.layout",simpleStudio?"studio":"expanded");} catch {}
    left=simpleStudio?"":"Images"; right=simpleStudio?"":"Design";
    showSide("right");dialog.close();render();return true;
  }
  if(!simpleStudio)return false;
  if(["designShelf","mediaShelf","classShelf"].includes(k)){openShelf(k);return true;}
  if(k==="moreStudio"){
    dialog.innerHTML='<div class="stack"><div class="spread"><h2>More tools</h2>'+btn("dismiss","X","","","Close")+'</div>'+
      [["findTools","Search","Find a tool"],["Create","WandSparkles","All design tools"],["Lessons","History","Saved lessons"],["sendLesson","Upload","Send lesson"],["make:ppt","FilePlus2","Import PowerPoint · beta"],["layoutSwitch","PanelLeft","Use expanded workspace"]]
        .map(([key,i,n])=>btn("studioGo:"+key.replace(":","/"),i,n,"outline")).join("")+'</div>';
    dialog.showModal();return true;
  }
  if(k==="studioGo"){dialog.close();act(v.replace("/",":"));return true;}
  if(k==="deskMore"){
    const p=library.projects.find(t=>t.id===v);
    if(p)deskForm(p.name,btn("copyDesk:"+v,"Copy",library.desks[v].template?"Use template":"Duplicate","outline")+
      btn("manageDesk:"+v,"Pencil","Rename, move or mark as template","outline")+
      btn("versions:"+v,"History","Version history","outline")+btn("trashProject:"+v,"Trash2","Delete project","danger"));
    return true;
  }
  return false;
}
