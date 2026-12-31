// Play-time helpers. Only the working board is changed during a lesson.
function boardControls(o) {
  let html="";
  if(canChangePicture(o)) {
    const pictures=o.sequence||[];
    html+='<p>Cycle through pictures in order. Start with the original, then add each step.</p>'+
      pictures.map((k,i)=>'<div class="spread">'+img(src(k))+'<span>'+esc(labelFor(k))+'</span>'+btn("removeStep:"+i,"X","","","Remove step")+'</div>').join("")+
      btn("face:sequence","Plus","Add picture step","outline")+
      (pictures.length?options("stepOn",[["tap","Advance on tap"],["drop","On correct drop here"],["action","From a rule"]],o.stepOn||"tap","Advance picture"):"");
  }
  if(o.drag) html+='<label>Movement'+options("dragAxis",[["","Free"],["x","Horizontal"],["y","Vertical"]],o.dragAxis||"","Movement")+'</label>'+
    '<label>Keep inside'+targets("boundary",o,"Whole page")+'</label>'+
    (o.target?check("waitCheck","Wait for Check answers",o):"");
  return '<details class="dropChoices"><summary>More interactions</summary><div class="stack">'+html+
    '<label>Move with'+targets("follow",o,"No linked piece")+'</label>'+
    '<label>Drop capacity<input type="number" min="0" max="60" value="'+(Number(o.capacity)||0)+'" data-field="capacity"></label>'+
    '<p>0 allows unlimited drops. Set capacity for evenly spaced slots. Size pieces to fit each slot.</p>'+
    check("arrange","Arrange drops in a grid",o)+
    '<label>Page control'+options("boardAction",[["","None"],["check","Check answers"],["shuffle","Shuffle pieces"],["return","Return pieces"]],o.boardAction||"","Page control")+'</label>'+
    '</div></details>';
}
function stepPicture(o) {
  if (!o?.sequence?.length) return;
  o.step=((o.step||0)+1)%(o.sequence.length+1);
  redraw(o,{keepMotion:true});
  teacherRoom.mark();
}
function limitMove(o,orig) {
  if(o.dragAxis==="x") o.y=orig.y;
  if(o.dragAxis==="y") o.x=orig.x;
  const t=find(o.boundary);
  if(t&&t!==o) {
    const box=liveBox(t);
    o.x=clamp(o.x,box.x,Math.max(box.x,box.x+box.w-o.w));
    o.y=clamp(o.y,box.y,Math.max(box.y,box.y+box.h-o.h));
  }
}
function moveFollowers(o,dx,dy) {
  for(const t of page().items) if(t!==o&&t.follow===o.id) {
    t.x=clamp(t.x+dx,0,W()-t.w); t.y=clamp(t.y+dy,0,H()-t.h);
    if(node(t)) Object.assign(node(t).style,{left:t.x+"px",top:t.y+"px"});
  }
}
function settle(o) {
  const el=node(o);
  if(!el) return;
  el.style.cssText=pos(o)+(o.hidden?";display:none":"");
  el.classList.toggle("grab",!!o.drag);
  el.dataset.look=lookOf(o);
}
const occupants=(t,o)=>page().items.filter(a=>a!==o&&!a.hidden&&a.placed===t.id);
function slotFor(t,o) {
  const used=occupants(t,o);
  const capacity=clamp(Math.floor(+t.capacity||0),0,60);
  if(capacity&&used.length>=capacity) return null;
  const box={...liveBox(t)};
  let slot=0;
  while(used.some(a=>a.slot===slot)) slot++;
  if(t.arrange) {
    const size=capacity||Math.max(1,Math.floor(box.w/o.w)*Math.floor(box.h/o.h));
    const cols=Math.min(size,Math.max(1,Math.round(Math.sqrt(size*box.w/box.h))));
    const rows=Math.ceil(size/cols);
    if(slot>=cols*rows) return null;
    box.w/=cols;box.h/=rows;
    box.x+=box.w*(slot%cols);box.y+=box.h*Math.floor(slot/cols);
  }
  return {slot,box};
}
function placeBoardPiece(o,t,orig) {
  const entry=slotFor(t,o);
  if(!entry) {
    if(o.spawn&&!orig.spawn) discardClone(o);
    else {o.x=orig.x;o.y=orig.y;settle(o);}
    toast("That space is full.");
    return false;
  }
  o.placed=t.id; o.slot=entry.slot;
  if(o.snap||t.arrange) {
    const box=entry.box;
    o.x=clamp(box.x+(box.w-o.w)/2,0,W()-o.w);
    o.y=clamp(box.y+(box.h-o.h)/2,0,H()-o.h);
  }
  return true;
}
function pendingDrop(o,orig,e) {
  const [x,y]=point(e);
  const targets=new Set(page().items.filter(a=>a.waitCheck).flatMap(eligible));
  const t=[...targets].find(t=>!t.hidden&&lookOf(t)!=="Disabled"&&gapToBox(liveBox(t),x,y)===0);
  if(t&&!placeBoardPiece(o,t,orig)) return;
  if(!t) delete o.placed;
  o.look="Normal";o.checked=false;
  settle(o);
}
function checkBoard() {
  const list=page().items.filter(a=>a.waitCheck&&a.target&&!a.hidden&&!a.infinite);
  if(!list.length) return toast("Add pieces set to wait for Check answers.");
  let total=0;
  for(const a of list) {
    const ok=eligible(a).some(t=>t.id===a.placed);
    if(ok) total++;
    if(!a.checked&&a.placed) {
      teacherRoom.record(a,ok);
      if(ok) acceptPiece(a,find(a.placed));
      else { fireRules(a,"Missed drop");show(find(a.missReveal)); }
      a.checked=true;
    }
    a.look=ok?"Correct":a.placed?"Try again":"Normal"; settle(a);
  }
  if(total===list.length) celebrate();
  toast(total+" of "+list.length+" correct"+(total===list.length?"!":" · Move a piece and check again."));
}
function allPlaced() {
  const items=page().items.filter(a=>a.target&&!a.infinite);
  if(!items.length||!items.every(a=>a.scored)||page().allDone) return;
  page().allDone=true;
  for(const o of page().items) fireRules(o,"All matched");
}
function acceptPiece(o,t) {
  if(t.stepOn==="drop") stepPicture(t);
  tryPictureChange(t,"drop");
  fireRules(o,"Correct drop");
  if(o.dropSound) playSound(o.dropSound);
  else if(o.chime) ding();
  show(find(o.reveal));
  if(!o.scored) {
    adjust(find(o.counter),"Add one");
    o.scored=true;
  }
  if(o.freeze) o.drag=false;
  allPlaced();
  if(o.consume) {
    show(o,true);
    if(o.spawn) discardClone(o);
  } else if(!o.path?.length) animate(o);
}
function mixList(items) {
  const result=items.slice();
  for(let i=result.length-1;i>0;i--) {
    const j=Math.floor(Math.random()*(i+1));
    [result[i],result[j]]=[result[j],result[i]];
  }
  return result;
}
function boardAction(k) {
  if(k==="check") return checkBoard();
  if(!["return","shuffle"].includes(k)) return;
  const design=(teacherRoom.pack?.project||project).pages[idx];
  const source=design.items.filter(o=>o.drag);
  const slots=k==="shuffle"?mixList(source):source;
  page().items=page().items.filter(a=>!a.spawn);
  source.forEach((a,i)=>{
    const o=find(a.id);
    if(!o) return;
    const slot=slots[i], x=clamp(slot.x,0,W()-o.w),y=clamp(slot.y,0,H()-o.h);
    moveFollowers(o,x-o.x,y-o.y);
    Object.assign(o,{x,y,drag:true,hidden:a.hidden,look:a.look,checked:false});
    delete o.placed; delete o.slot;
  });
  playPage(null,true);
}
let lastBoardTap;
function boardTap(o) {
  if(o.sequence?.length&&(!o.stepOn||o.stepOn==="tap")) stepPicture(o);
  if(o.boardAction) boardAction(o.boardAction);
  if(lastBoardTap?.o===o&&performance.now()-lastBoardTap.time<400) {
    fireRules(o,"Double tap"); lastBoardTap=null;
  } else lastBoardTap={o,time:performance.now()};
}
