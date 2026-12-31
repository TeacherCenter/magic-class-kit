// Authoring shortcuts write ordinary animation tracks and interaction rules.
// Turn information lives only in a teaching session or a saved board.
const turnAnimals=["fox","bunny","frog","bear","butterfly","bee","turtle","duckling"];
function teachingDialog(title,body){
  dialog.innerHTML='<div class="stack teachDialog"><div class="spread"><h2>'+esc(title)+'</h2>'+
    btn("teachClose","X","","","Close")+'</div>'+body+'</div>';
  if(!dialog.open)dialog.showModal();
  dialog.scrollTop=0;
}
function lessonNavigation(){
  const label=(idx+1)+" / "+live.pages.length;
  return btn("teachPages","Grid2X2",label,"","Jump to a page");
}
function turnControls(){
  if(!lesson||sharedActivity||lessonTools.trial)return "";
  const t=lesson.turns;
  if(!t)return btn("turnSetup","Smile","Turns","","Set up small-group turns");
  const animal=turnAnimals[t.step%t.count];
  return '<div id="turnStrip"><button data-act="turnSetup" title="Change turns or goal">'+
    img(src("sticker-"+animal),"")+'<span>'+esc(labelFor("sticker-"+animal))+
    (t.goal?' · '+t.points+'/'+t.goal:'')+'</span></button>'+
    (t.goal?btn("turnPoint","Plus","","","Add a group point",t.points>=t.goal):"")+
    btn("turnNext","ArrowRight","Next turn")+'</div>';
}
function refreshTurns(){
  savedLessons.mark();
  const strip=$("#turnStrip")||$('footer [data-act="turnSetup"]');
  if(strip)strip.outerHTML=turnControls();
  fit();
}
function turnSetup(){
  const t=lesson.turns||{count:3,step:0,points:0,goal:0};
  teachingDialog("Small-group turns",
    '<p>Each seat gets a picture. Tap Next turn to pass the activity around the group.</p>'+
    '<label>Players<select id="turnCount">'+turnAnimals.slice(1).map((_,i)=>'<option '+(i+2===t.count?'selected':'')+'>'+(i+2)+'</option>').join("")+
    '</select></label><div id="turnSeats"></div>'+
    '<label>Shared goal<select id="turnGoal">'+[0,3,5,8,10,12,15,20].map(n=>'<option value="'+n+'" '+(n===t.goal?'selected':'')+'>'+(n?n+" group points":"Off")+'</option>').join("")+'</select></label>'+
    '<p>Give the whole group a point with +. The goal follows you across pages.</p>'+
    (lesson.turns?'<div class="row">'+btn("turnBack","ArrowLeft","Previous turn","outline","Go back one turn",!t.step)+
    (t.goal?btn("turnMinus","Undo2","Undo point","outline","Remove one point",!t.points):"")+'</div>':"")+
    btn("turnStart","Play",lesson.turns?"Apply changes":"Start turns","primary")+
    (lesson.turns?btn("turnEnd","X","End turns and clear points","outline"):""));
  const count=$("#turnCount");
  (count.oninput=()=>{
    $("#turnSeats").innerHTML=turnAnimals.slice(0,+count.value).map((a,i)=>
      '<div class="'+(i===t.step%(+count.value)?"currentSeat":"")+'">'+img(src("sticker-"+a),"")+
      '<small>'+esc(labelFor("sticker-"+a))+'</small></div>').join("");
  })();
}
function teachPages(){
  teachingDialog("Go to a page",'<div class="lessonJump">'+live.pages.map((p,i)=>
    '<button data-act="teachJump:'+i+'" aria-current="'+(i===idx)+'">'+
    '<span>'+String(i+1)+'</span>'+esc(pageName(p,i))+'</button>').join("")+'</div>');
}
const sequenceChoices=[
  ["Pop in","Wiggle"],["Rise","Pulse"],["Slide in","Bounce"],["Fade","Spin"],["Pulse","Fade out"]
];
function motionSetup(){
  const list=selection();
  if(!list.length||list.some(o=>o.locked||o.site||o.zone))return toast("Select unlocked pictures, shapes or text.");
  const many=list.length>1;
  teachingDialog(many?"Animate in order":"Motion sequences",
    '<p>'+ (many?'Choose how '+list.length+' objects enter. Each one plays both effects.':'Choose two effects to play one after the other.')+'</p>'+
    '<div class="sequenceChoices">'+sequenceChoices.map(([first,second],i)=>
      '<button data-seq="'+i+'" aria-pressed="'+(i===0)+'">'+icon("WandSparkles")+first+' → '+second+'</button>').join("")+'</div>'+
    (many?'<label>Object order<select id="motionOrder"><option>Left to right</option><option>Top to bottom</option><option>Layer order</option></select></label>'+
      '<label>Between starts<select id="motionGap"><option value="350">0.35 seconds</option><option value="700">0.7 seconds</option><option value="1300">One at a time</option><option value="0">Together</option></select></label>':
      '<label>Start<select id="motionStart"><option>When page opens</option><option>On tap</option><option>Both</option></select></label>')+
    '<div class="motionSample" aria-label="Preview"></div>'+
    (list.some(o=>tracks(o).length)?'<strong>This replaces the selected animation tracks, including paths. Undo restores them.</strong>':"")+
    '<div class="pair">'+btn("sequenceDemo","Play","Preview","outline")+btn("sequenceApply","Check","Apply sequence","primary")+'</div>');
  $(".sequenceChoices").onclick=e=>{
    const b=e.target.closest("[data-seq]");if(!b)return;
    for(const el of dialog.querySelectorAll("[data-seq]"))el.setAttribute("aria-pressed",String(b===el));
    sequenceRun(false);
  };
  for(const s of dialog.querySelectorAll("select"))s.onchange=()=>sequenceRun(false);
  sequenceRun(false);
}
function sequenceRun(apply){
  const list=selection(),order=$("#motionOrder")?.selectedIndex;
  if(order===0)list.sort((a,b)=>a.x-b.x||a.y-b.y);
  if(order===1)list.sort((a,b)=>a.y-b.y||a.x-b.x);
  const start=$("#motionStart")?.selectedIndex||0;
  const gap=Number($("#motionGap")?.value||0);
  const pair=sequenceChoices[+dialog.querySelector('[data-seq][aria-pressed=true]').dataset.seq];
  const items=pair.map(name=>({name,duration:650,times:1,delay:0,join:"After"}));
  if(!apply){
    const strip=$(".motionSample");
    strip.innerHTML=list.slice(0,6).map(o=>'<div>'+(src(o.asset)?img(src(o.asset),""):esc(String(o.text||o.name).slice(0,10)))+'</div>').join("");
    [...strip.children].forEach((el,i)=>items.forEach((t,j)=>{
      el.animate(frames(t,list[i],true),{duration:650,delay:i*gap+j*650,easing:"ease-in-out",fill:j?"none":"backwards"});
    }));
    return;
  }
  if(gap*(list.length-1)>120000)return toast("Choose a shorter gap or fewer objects.");
  dialog.close();
  commit(()=>list.forEach((o,i)=>{
    writeTracks(o,copy(items));Object.assign(o,{auto:start!==1,tapPlay:start!==0,loop:false,cycles:1,startDelay:i*gap});
  }));
}
function teachingAction(k,v){
  if(k==="teachClose"){dialog.close();return true;}
  if(!playing){
    if(k==="motionSetup")motionSetup();
    else if(k==="sequenceApply"||k==="sequenceDemo")sequenceRun(k==="sequenceApply");
    else if(k==="tapSetup")teachingDialog("When this is tapped",
      '<p>Choose another object on the page, then review and save the interaction.</p>'+
      ["Reveal","Toggle","Animate","Hide"].map(a=>btn("tapChoose:"+a,"MousePointerClick",a==="Toggle"?"Show or hide":a,"outline")).join("")+
      btn("tapAdvanced","Settings2","All interaction rules","outline"));
    else if(k==="tapAdvanced"){dialog.close();ruleCommand("ruleEdit","new",selected());}
    else if(k==="tapChoose"){
      ruleDraft={event:"Click",action:v,to:"",state:"Selected",when:"",index:-1,hide:v==="Reveal"};
      dialog.close();startConnection("rule");
    }else return false;
    return true;
  }
  if(!lesson||previewOrigin)return false;
  if(k==="teachPages"){teachPages();return true;}
  if(k==="teachJump"){dialog.close();if(+v!==idx)displayPage(+v);return true;}
  if(sharedActivity||lessonTools.trial||!k.startsWith("turn"))return false;
  const t=lesson.turns;
  switch(k){
    case "turnSetup":turnSetup();return true;
    case "turnStart":{
      const count=+$("#turnCount").value,goal=+$("#turnGoal").value;
      lesson.turns={count,goal,step:t?.count===count?t.step:0,points:Math.min(t?.points||0,goal)};break;
    }
    case "turnNext":t.step++;break;
    case "turnBack":t.step=Math.max(0,t.step-1);break;
    case "turnPoint":if(t.points<t.goal&&++t.points===t.goal)celebrate();break;
    case "turnMinus":t.points=Math.max(0,t.points-1);break;
    case "turnEnd":lesson.turns=null;break;
    default:return false;
  }
  if(dialog.open)dialog.close();
  refreshTurns();return true;
}
