/*
 * Magic Class Kit — interactive widget generators.
 * Every widget renders to one self-contained HTML page (no outside files),
 * which can be pasted into Google Sites via Insert > Embed > Embed code.
 */
(function (global) {
  'use strict';

  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const json = (o) => JSON.stringify(o).replace(/</g, '\\u003c').replace(/\u2028|\u2029/g, '');
  const lines = (s) => String(s || '').split('\n').map((x) => x.trim()).filter(Boolean);

  /* Shared snippets injected into widget pages (plain ES5, no backticks). */
  const SOUND_JS = [
    'var AC=null;function ac(){if(!AC){var C=window.AudioContext||window.webkitAudioContext;AC=new C();}if(AC.state==="suspended")AC.resume();return AC;}',
    'function tone(f,t0,d,type,vol){if(!CFG.sound)return;try{var a=ac(),o=a.createOscillator(),g=a.createGain(),t=a.currentTime+t0;o.type=type||"sine";o.frequency.value=f;g.gain.setValueAtTime(0.0001,t);g.gain.exponentialRampToValueAtTime(vol||0.25,t+0.02);g.gain.exponentialRampToValueAtTime(0.0001,t+d);o.connect(g);g.connect(a.destination);o.start(t);o.stop(t+d+0.05);}catch(e){}}',
    'function chime(){[523,659,784,1047,1319].forEach(function(f,i){tone(f,i*0.13,0.7,"sine",0.22);});}',
    'function tada(){[523,659,784].forEach(function(f,i){tone(f,i*0.09,0.25,"triangle",0.25);});[523,659,784,1047].forEach(function(f){tone(f,0.32,0.9,"triangle",0.15);});}',
    'function ding(){tone(880,0,0.8,"sine",0.3);tone(1760,0,0.4,"sine",0.08);}',
    'function boop(){tone(300,0,0.18,"triangle",0.25);tone(240,0.12,0.2,"triangle",0.2);}',
    'function pop(){tone(660,0,0.08,"triangle",0.2);}',
    'function tick(){tone(1500,0,0.03,"square",0.04);}',
    'function say(t){if(!CFG.speak||!window.speechSynthesis)return;try{speechSynthesis.cancel();var u=new SpeechSynthesisUtterance(t);u.rate=0.9;u.pitch=1.15;speechSynthesis.speak(u);}catch(e){}}',
  ].join('\n');

  const CONFETTI_JS = [
    'function confetti(x,y,n){var c=document.getElementById("fx");if(!c){c=document.createElement("canvas");c.id="fx";c.style.cssText="position:fixed;left:0;top:0;width:100%;height:100%;pointer-events:none;z-index:99";document.body.appendChild(c);c.ps=[];}',
    'var W=c.width=innerWidth,H=c.height=innerHeight,ctx=c.getContext("2d");if(x==null){x=W/2;y=H*0.65;}',
    'var cols=["#ff5d8f","#ffd23f","#3bceac","#4d96ff","#9b5de5","#ff8c42"];',
    'for(var i=0;i<(n||120);i++){var a=-Math.PI/2+(Math.random()-0.5)*1.8,s=5+Math.random()*9;c.ps.push({x:x,y:y,vx:Math.cos(a)*s,vy:Math.sin(a)*s,r:4+Math.random()*4,c:cols[i%cols.length],rot:Math.random()*6,vr:(Math.random()-0.5)*0.3,l:0});}',
    'if(c.run)return;c.run=true;(function step(){ctx.clearRect(0,0,W,H);for(var i=c.ps.length-1;i>=0;i--){var p=c.ps[i];p.vy+=0.25;p.vx*=0.99;p.x+=p.vx;p.y+=p.vy;p.rot+=p.vr;p.l++;if(p.y>H+20||p.l>400){c.ps.splice(i,1);continue;}ctx.save();ctx.translate(p.x,p.y);ctx.rotate(p.rot);ctx.fillStyle=p.c;ctx.fillRect(-p.r,-p.r/2.5,p.r*2,p.r/1.25);ctx.restore();}',
    'if(c.ps.length)requestAnimationFrame(step);else{c.run=false;ctx.clearRect(0,0,W,H);}})();}',
  ].join('\n');

  function baseCss(cfg) {
    const a = cfg.accent || '#9b5de5', bg = cfg.bg || '#fff8ec';
    return [
      '*{box-sizing:border-box}',
      'html,body{margin:0;height:100%}',
      'body{font-family:ui-rounded,"Nunito","Segoe UI Rounded","Segoe UI",system-ui,sans-serif;background:' + bg + ';color:#2b2350;display:flex;align-items:center;justify-content:center;padding:16px;-webkit-tap-highlight-color:transparent;user-select:none;overflow:hidden}',
      ':root{--a:' + a + '}',
      'h1{margin:0 0 12px;font-size:clamp(22px,5vw,40px);font-weight:900;text-align:center}',
      'button{font-family:inherit;cursor:pointer;border:0;border-radius:16px;font-weight:800;transition:transform .15s}',
      'button:active{transform:scale(.92)}',
      '.btn{background:var(--a);color:#fff;padding:12px 20px;font-size:18px;box-shadow:0 5px 0 rgba(0,0,0,.18)}',
      '.btn.soft{background:#fff;color:#2b2350;box-shadow:0 4px 0 rgba(0,0,0,.1),0 0 0 2px rgba(0,0,0,.06)}',
      '.row{display:flex;gap:10px;flex-wrap:wrap;justify-content:center;margin-top:14px}',
      '.wrap{width:100%;max-width:900px;display:flex;flex-direction:column;align-items:center}',
      '@keyframes pop{0%{transform:scale(.3);opacity:0}60%{transform:scale(1.15);opacity:1}100%{transform:scale(1)}}',
      '@keyframes wiggle{0%,100%{transform:rotate(0)}25%{transform:rotate(-10deg)}75%{transform:rotate(10deg)}}',
      '@keyframes bob{0%,100%{transform:translateY(0)}50%{transform:translateY(-8px)}}',
      '.wig{animation:wiggle .4s 2}',
      '@media (prefers-reduced-motion:reduce){*{animation-duration:.01s!important;animation-iteration-count:1!important}}',
    ].join('\n');
  }

  function page(cfg, css, body, js, opts) {
    opts = opts || {};
    return '<!DOCTYPE html>\n<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">' +
      '<title>' + esc(cfg.title || 'Class widget') + '</title><style>' + baseCss(cfg) + '\n' + css + '</style></head><body>' + body +
      '<script>\nvar CFG=' + json(cfg) + ';\n' + SOUND_JS + '\n' + (opts.confetti === false ? '' : CONFETTI_JS) + '\n' + js + '\n</' + 'script></body></html>';
  }

  const COMMON = [
    { key: 'accent', label: 'Main color', type: 'color', def: '#9b5de5' },
    { key: 'bg', label: 'Background', type: 'color', def: '#fff8ec' },
    { key: 'sound', label: 'Sounds', type: 'checkbox', def: true },
  ];
  const SPEAK = { key: 'speak', label: 'Read words aloud (great for pre-readers)', type: 'checkbox', def: true };

  const W = [];

  /* 1. Visual timer */
  W.push({
    id: 'timer', name: 'Visual timer', emoji: '⏱️', height: 520,
    blurb: 'A big ring that shrinks and changes color from green to red, then celebrates.',
    fields: [
      { key: 'title', label: 'Title', type: 'text', def: 'Clean-up time!' },
      { key: 'minutes', label: 'Start at (minutes)', type: 'number', def: 3, min: 0.5, max: 60, step: 0.5 },
      { key: 'endMessage', label: 'Message when time is up', type: 'text', def: 'All done! Great job! 🎉' },
      ...COMMON,
    ],
    render(cfg) {
      const css = '.ring{position:relative;width:min(70vw,60vh,340px);aspect-ratio:1}.ring svg{width:100%;height:100%;transform:rotate(-90deg)}' +
        'circle{fill:none;stroke-width:22;stroke-linecap:round}.bg{stroke:rgba(0,0,0,.07)}.arc{transition:stroke .6s}' +
        '.time{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font-size:clamp(40px,12vw,84px);font-weight:900}' +
        '.msg{font-size:clamp(22px,5vw,36px);font-weight:900;margin-top:12px;min-height:1.3em;color:var(--a)}.msg.show{animation:pop .6s}' +
        '.p{padding:8px 14px;font-size:15px}';
      const body = '<div class="wrap"><h1>' + esc(cfg.title) + '</h1><div class="ring"><svg viewBox="0 0 200 200"><circle class="bg" cx="100" cy="100" r="88"/><circle id="arc" class="arc" cx="100" cy="100" r="88"/></svg><div class="time" id="time"></div></div>' +
        '<div class="row"><button class="btn" id="go">▶ Start</button><button class="btn soft" id="plus">+1 min</button><button class="btn soft" id="reset">↺ Reset</button></div>' +
        '<div class="row" id="presets"></div><div class="msg" id="msg"></div></div>';
      const js = [
        'var total=Math.round(CFG.minutes*60),left=total,run=false,last=0,C=2*Math.PI*88;',
        'var arc=document.getElementById("arc"),tm=document.getElementById("time"),go=document.getElementById("go"),msg=document.getElementById("msg");',
        'arc.style.strokeDasharray=C;',
        'function fmt(s){s=Math.ceil(s);var m=Math.floor(s/60),r=s%60;return m+":"+(r<10?"0":"")+r;}',
        'function col(f){return f>0.5?"#06d6a0":(f>0.2?"#ffb703":"#ef476f");}',
        'function draw(){var f=total?left/total:0;arc.style.strokeDashoffset=C*(1-f);arc.style.stroke=col(f);tm.textContent=fmt(left);}',
        'function loop(t){if(!run)return;if(last)left-=(t-last)/1000;last=t;if(left<=0){left=0;run=false;draw();done();return;}draw();requestAnimationFrame(loop);}',
        'function set(m){total=left=Math.round(m*60);run=false;go.textContent="▶ Start";msg.textContent="";draw();}',
        'function done(){go.textContent="▶ Start";msg.textContent=CFG.endMessage;msg.classList.remove("show");void msg.offsetWidth;msg.classList.add("show");chime();confetti();}',
        'go.onclick=function(){ac();if(left<=0)left=total;run=!run;last=0;msg.textContent="";go.textContent=run?"❚❚ Pause":"▶ Start";pop();if(run)requestAnimationFrame(loop);};',
        'document.getElementById("plus").onclick=function(){total+=60;left+=60;draw();};',
        'document.getElementById("reset").onclick=function(){set(total/60);};',
        '[1,2,3,5,10].forEach(function(m){var b=document.createElement("button");b.className="btn soft p";b.textContent=m+" min";b.onclick=function(){set(m);};document.getElementById("presets").appendChild(b);});',
        'draw();',
      ].join('\n');
      return page(cfg, css, body, js);
    },
  });

  /* 2. Name spinner */
  W.push({
    id: 'spinner', name: 'Name spinner', emoji: '🎡', height: 600,
    blurb: 'Spin a colorful wheel to pick a helper, a friend, or a song.',
    fields: [
      { key: 'title', label: 'Title', type: 'text', def: 'Who is our helper today?' },
      { key: 'names', label: 'Names or choices (one per line)', type: 'textarea', def: 'Ava\nLeo\nMia\nNoah\nZoe\nEli' },
      ...COMMON, SPEAK,
    ],
    render(cfg) {
      cfg = { ...cfg, list: lines(cfg.names) };
      const css = '.box{position:relative;width:min(78vw,58vh,420px);aspect-ratio:1}canvas{width:100%;height:100%;cursor:pointer;filter:drop-shadow(0 10px 18px rgba(0,0,0,.18))}' +
        '.win{position:fixed;inset:0;display:none;flex-direction:column;align-items:center;justify-content:center;background:rgba(43,35,80,.6);z-index:50}' +
        '.win.on{display:flex}.wn{font-size:clamp(48px,14vw,120px);font-weight:900;color:#fff;text-shadow:0 6px 0 var(--a),0 12px 28px rgba(0,0,0,.35);animation:pop .7s}';
      const body = '<div class="wrap"><h1>' + esc(cfg.title) + '</h1><div class="box"><canvas id="w" width="800" height="800"></canvas></div>' +
        '<div class="row"><button class="btn" id="spin">🎡 Spin!</button><button class="btn soft" id="all">↺ Everyone back</button></div></div>' +
        '<div class="win" id="win"><div class="wn" id="wn"></div><div class="row"><button class="btn" id="again">Spin again</button><button class="btn soft" id="rm">Take off for now</button><button class="btn soft" id="cl">Close</button></div></div>';
      const js = [
        'var names=CFG.list.slice(),cv=document.getElementById("w"),ctx=cv.getContext("2d"),rot=0,busy=false,cur=-1;',
        'var PAL=["#ff5d8f","#ffd23f","#3bceac","#4d96ff","#9b5de5","#ff8c42","#06d6a0","#f15bb5"];',
        'function draw(){var c=400,r=380,n=names.length||1,seg=Math.PI*2/n;ctx.clearRect(0,0,800,800);',
        'for(var i=0;i<names.length;i++){var a0=rot+i*seg;ctx.beginPath();ctx.moveTo(c,c);ctx.arc(c,c,r,a0,a0+seg);ctx.closePath();ctx.fillStyle=PAL[i%PAL.length];ctx.fill();ctx.strokeStyle="#fff";ctx.lineWidth=6;ctx.stroke();',
        'ctx.save();ctx.translate(c,c);ctx.rotate(a0+seg/2);ctx.fillStyle="#fff";ctx.font="800 "+Math.max(22,Math.min(52,480/n))+"px ui-rounded,system-ui,sans-serif";ctx.textAlign="right";ctx.textBaseline="middle";ctx.shadowColor="rgba(0,0,0,.35)";ctx.shadowBlur=5;ctx.fillText(names[i].slice(0,14),r-28,0);ctx.restore();}',
        'ctx.beginPath();ctx.arc(c,c,48,0,Math.PI*2);ctx.fillStyle="#fff";ctx.fill();ctx.font="50px serif";ctx.textAlign="center";ctx.textBaseline="middle";ctx.fillText("⭐",c,c+3);',
        'ctx.beginPath();ctx.moveTo(c-30,0);ctx.lineTo(c+30,0);ctx.lineTo(c,62);ctx.closePath();ctx.fillStyle="#2b2350";ctx.fill();}',
        'function idx(){var seg=Math.PI*2/names.length,a=(-Math.PI/2-rot)%(Math.PI*2);if(a<0)a+=Math.PI*2;return Math.floor(a/seg)%names.length;}',
        'function spin(){if(busy||!names.length)return;ac();busy=true;var from=rot,d=Math.PI*2*(5+Math.random()*3),t0=performance.now(),li=idx();',
        '(function st(t){var k=Math.min(1,(t-t0)/4200),e=1-Math.pow(1-k,4);rot=from+d*e;draw();var i=idx();if(i!==li){tick();li=i;}if(k<1)requestAnimationFrame(st);else{busy=false;win(idx());}})(t0);}',
        'function win(i){cur=i;document.getElementById("wn").textContent=names[i];document.getElementById("win").classList.add("on");tada();confetti();say(names[i]+"!");}',
        'function hide(){document.getElementById("win").classList.remove("on");}',
        'document.getElementById("spin").onclick=spin;cv.onclick=spin;',
        'document.getElementById("again").onclick=function(){hide();spin();};',
        'document.getElementById("cl").onclick=hide;',
        'document.getElementById("rm").onclick=function(){if(cur>=0)names.splice(cur,1);hide();draw();};',
        'document.getElementById("all").onclick=function(){names=CFG.list.slice();draw();};',
        'draw();',
      ].join('\n');
      return page(cfg, css, body, js);
    },
  });

  /* 3. Weather + what to wear */
  W.push({
    id: 'weather', name: 'Weather & what to wear', emoji: '🌦️', height: 640,
    blurb: 'Kids tap today\u2019s weather to see it come alive, then pick the right clothes.',
    fields: [
      { key: 'title', label: 'Title', type: 'text', def: 'What is the weather today?' },
      { key: 'wearTitle', label: 'Clothes question', type: 'text', def: 'What should we wear?' },
      ...COMMON, SPEAK,
    ],
    render(cfg) {
      const css = '.wx{display:flex;gap:10px;flex-wrap:wrap;justify-content:center}' +
        '.wb{display:flex;flex-direction:column;align-items:center;gap:4px;background:#fff;border-radius:22px;padding:10px 12px;width:104px;font-size:15px;color:#2b2350;box-shadow:0 5px 0 rgba(0,0,0,.1)}' +
        '.wb span{font-size:46px;line-height:1}.wb.on{background:var(--a);color:#fff;transform:translateY(-4px)}' +
        '.scene{position:relative;width:100%;max-width:640px;height:170px;border-radius:26px;margin-top:14px;overflow:hidden;background:#cfe8ff;transition:background .8s}' +
        '.scene .big{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);font-size:96px;animation:pop .7s}' +
        '.sunny{background:linear-gradient(#8ecdf7,#ffeaa7)}.sunny .big{animation:pop .7s,spinS 14s linear infinite .7s}' +
        '.cloudy{background:linear-gradient(#b8c6d6,#e6edf3)}.rainy{background:linear-gradient(#6c7a89,#a9b8c6)}.snowy{background:linear-gradient(#cfdff0,#ffffff)}.windy{background:linear-gradient(#9fd6e8,#e8f8ff)}' +
        '@keyframes spinS{to{transform:translate(-50%,-50%) rotate(360deg)}}' +
        '.p{position:absolute;top:-30px;font-size:24px;animation:fall linear infinite}.windy .p{top:auto;left:-40px;animation:blow linear infinite}' +
        '.cl{position:absolute;font-size:64px;animation:drift linear infinite}' +
        '@keyframes fall{to{transform:translateY(230px)}}@keyframes blow{to{transform:translateX(720px) rotate(720deg)}}@keyframes drift{from{transform:translateX(-120px)}to{transform:translateX(760px)}}' +
        'h2{margin:16px 0 4px;font-size:clamp(20px,4.5vw,30px);font-weight:900;text-align:center}' +
        '.clothes{display:flex;gap:10px;flex-wrap:wrap;justify-content:center;margin-top:8px}' +
        '.cb{background:#fff;border-radius:20px;width:88px;padding:8px 4px;font-size:13px;color:#2b2350;box-shadow:0 4px 0 rgba(0,0,0,.1);position:relative}' +
        '.cb span{display:block;font-size:44px}.cb.ok{background:#d8f8e8;animation:pop .5s}.cb.ok::after{content:"⭐";position:absolute;top:-10px;right:-8px;font-size:26px;animation:bob 1.4s infinite}' +
        '.say{font-size:clamp(20px,4.5vw,30px);font-weight:900;color:var(--a);min-height:1.4em;margin-top:10px;text-align:center}.say.on{animation:pop .5s}' +
        '#wear{width:100%;display:flex;flex-direction:column;align-items:center}.hide{display:none!important}';
      const body = '<div class="wrap"><h1>' + esc(cfg.title) + '</h1><div class="wx" id="wx"></div><div class="scene" id="scene"></div>' +
        '<div id="wear" class="hide"><h2>' + esc(cfg.wearTitle) + '</h2><div class="clothes" id="clothes"></div></div><div class="say" id="say"></div></div>';
      const js = [
        'var WX={sunny:["☀️","Sunny"],cloudy:["☁️","Cloudy"],rainy:["🌧️","Rainy"],snowy:["❄️","Snowy"],windy:["🌬️","Windy"]};',
        'var CL={sunglasses:["🕶️","Sunglasses"],cap:["🧢","Hat"],shorts:["🩳","Shorts"],tshirt:["👕","T-shirt"],sunscreen:["🧴","Sunscreen"],coat:["🧥","Coat"],pants:["👖","Pants"],sneakers:["👟","Sneakers"],umbrella:["☂️","Umbrella"],boots:["🥾","Boots"],mittens:["🧤","Mittens"],scarf:["🧣","Scarf"]};',
        'var RIGHT={sunny:["sunglasses","cap","shorts","sunscreen"],cloudy:["pants","sneakers","tshirt"],rainy:["umbrella","boots","coat"],snowy:["coat","mittens","scarf","boots"],windy:["coat","pants","scarf"]};',
        'var wx=document.getElementById("wx"),scene=document.getElementById("scene"),wear=document.getElementById("wear"),clothes=document.getElementById("clothes"),sayEl=document.getElementById("say"),found=0,need=0;',
        'function tell(t){sayEl.textContent=t;sayEl.classList.remove("on");void sayEl.offsetWidth;sayEl.classList.add("on");say(t);}',
        'function shuffle(a){for(var i=a.length-1;i>0;i--){var j=Math.floor(Math.random()*(i+1)),t=a[i];a[i]=a[j];a[j]=t;}return a;}',
        'function el(tag,cls,txt){var e=document.createElement(tag);if(cls)e.className=cls;if(txt!=null)e.textContent=txt;return e;}',
        'function paint(k){scene.className="scene "+k;scene.innerHTML="";var big=el("div","big",WX[k][0]);scene.appendChild(big);',
        'if(k==="rainy"||k==="snowy"){for(var i=0;i<26;i++){var p=el("div","p",k==="rainy"?"💧":"❄️");p.style.left=(Math.random()*100)+"%";p.style.animationDuration=(k==="rainy"?0.8+Math.random()*0.6:3+Math.random()*3)+"s";p.style.animationDelay=(-Math.random()*4)+"s";p.style.fontSize=(k==="rainy"?16:18+Math.random()*14)+"px";scene.appendChild(p);}}',
        'if(k==="windy"){for(var j=0;j<12;j++){var l=el("div","p",["🍃","🍂","🍁"][j%3]);l.style.top=(10+Math.random()*75)+"%";l.style.animationDuration=(2+Math.random()*2)+"s";l.style.animationDelay=(-Math.random()*4)+"s";scene.appendChild(l);}}',
        'if(k==="cloudy"||k==="rainy"){for(var m=0;m<3;m++){var c=el("div","cl","☁️");c.style.top=(m*30-10)+"%";c.style.animationDuration=(14+m*6)+"s";c.style.animationDelay=(-m*5)+"s";scene.appendChild(c);}}}',
        'function choose(k,btn){Array.prototype.forEach.call(wx.children,function(b){b.classList.remove("on");});btn.classList.add("on");ding();paint(k);tell("It is "+WX[k][1].toLowerCase()+"!");',
        'var right=RIGHT[k],others=Object.keys(CL).filter(function(x){return right.indexOf(x)<0;});var pick=shuffle(right.concat(shuffle(others).slice(0,8-right.length)));need=right.length;found=0;clothes.innerHTML="";wear.classList.remove("hide");',
        'pick.forEach(function(id){var b=el("button","cb");b.appendChild(el("span",null,CL[id][0]));b.appendChild(document.createTextNode(CL[id][1]));b.onclick=function(){if(b.classList.contains("ok"))return;',
        'if(right.indexOf(id)>=0){b.classList.add("ok");found++;ding();if(found===need){tada();confetti();tell("We are ready to go outside!");}else tell("Yes! "+CL[id][1]+"!");}',
        'else{b.classList.remove("wig");void b.offsetWidth;b.classList.add("wig");boop();tell("Hmm, not today!");}};clothes.appendChild(b);});}',
        'Object.keys(WX).forEach(function(k){var b=el("button","wb");b.appendChild(el("span",null,WX[k][0]));b.appendChild(document.createTextNode(WX[k][1]));b.onclick=function(){ac();choose(k,b);};wx.appendChild(b);});',
      ].join('\n');
      return page(cfg, css, body, js);
    },
  });

  /* 4. Feelings check-in */
  W.push({
    id: 'feelings', name: 'Feelings check-in', emoji: '😊', height: 560,
    blurb: 'Tap a face to name a feeling. Big feelings get a calm-down breathing bubble.',
    fields: [
      { key: 'title', label: 'Title', type: 'text', def: 'How do you feel today?' },
      ...COMMON, SPEAK,
    ],
    render(cfg) {
      const css = '.faces{display:grid;grid-template-columns:repeat(4,1fr);gap:10px;max-width:560px;width:100%}' +
        '.f{background:#fff;border-radius:22px;padding:10px 4px;font-size:15px;color:#2b2350;box-shadow:0 5px 0 rgba(0,0,0,.1)}.f span{display:block;font-size:52px;line-height:1.1}.f:hover span{animation:wiggle .4s}' +
        '.show{display:none;flex-direction:column;align-items:center;text-align:center;margin-top:14px}.show.on{display:flex}' +
        '.bigf{font-size:110px;animation:pop .6s,bob 2s ease-in-out .6s infinite}.line{font-size:clamp(20px,4.5vw,30px);font-weight:900;max-width:560px}' +
        '.calm{position:fixed;inset:0;display:none;flex-direction:column;align-items:center;justify-content:center;gap:30px;background:radial-gradient(circle,#dff7f1,#b9e3ff);z-index:40}.calm.on{display:flex}' +
        '.bub{width:min(50vw,40vh);aspect-ratio:1;border-radius:50%;background:radial-gradient(circle at 35% 30%,#fff,#8fd3fe 40%,#5aa9e6);box-shadow:0 0 60px rgba(90,169,230,.6);animation:br 8s ease-in-out infinite}' +
        '@keyframes br{0%,100%{transform:scale(.55)}50%{transform:scale(1.1)}}.bt{font-size:clamp(28px,6vw,52px);font-weight:900;color:#2b5d8a}';
      const body = '<div class="wrap"><h1>' + esc(cfg.title) + '</h1><div class="faces" id="faces"></div><div class="show" id="show"><div class="bigf" id="bf"></div><div class="line" id="ln"></div><div class="row" id="act"></div></div></div>' +
        '<div class="calm" id="calm"><div class="bub"></div><div class="bt" id="bt">Breathe in…</div><button class="btn soft" id="done">I feel calmer 💙</button></div>';
      const js = [
        'var F=[["😊","Happy","You feel happy! Your smile makes the room brighter."],["😢","Sad","It is okay to feel sad. A hug or a friend can help."],["😠","Mad","It is okay to feel mad. Let\'s take big breaths together."],["😨","Scared","Feeling scared is okay. You are safe here."],["🤪","Silly","You feel silly! Let\'s wiggle it out!"],["😴","Tired","You feel tired. Let\'s rest our bodies for a minute."],["😌","Calm","You feel calm and ready to learn."],["🤩","Excited","You feel excited! What are you excited about?"]];',
        'var BIG=["Sad","Mad","Scared"],faces=document.getElementById("faces"),iv=null;',
        'F.forEach(function(f){var b=document.createElement("button");b.className="f";var s=document.createElement("span");s.textContent=f[0];b.appendChild(s);b.appendChild(document.createTextNode(f[1]));b.onclick=function(){pick(f);};faces.appendChild(b);});',
        'function pick(f){ac();var bf=document.getElementById("bf");bf.textContent=f[0];bf.style.animation="none";void bf.offsetWidth;bf.style.animation="";document.getElementById("ln").textContent=f[2];document.getElementById("show").classList.add("on");say(f[2]);',
        'var act=document.getElementById("act");act.innerHTML="";if(BIG.indexOf(f[1])>=0){var b=document.createElement("button");b.className="btn";b.textContent="🫧 Breathe with me";b.onclick=calm;act.appendChild(b);ding();}else{chime();confetti(null,null,60);}}',
        'function calm(){var c=document.getElementById("calm"),t=document.getElementById("bt"),i=0;c.classList.add("on");t.textContent="Breathe in…";say("Breathe in");clearInterval(iv);iv=setInterval(function(){i++;var w=i%2?"Breathe out":"Breathe in";t.textContent=w+"…";say(w);},4000);}',
        'document.getElementById("done").onclick=function(){clearInterval(iv);document.getElementById("calm").classList.remove("on");chime();say("Great job calming your body!");};',
      ].join('\n');
      return page(cfg, css, body, js);
    },
  });

  /* 5. Flip cards */
  W.push({
    id: 'flipcards', name: 'Flip cards', emoji: '🃏', height: 560,
    blurb: 'Cards that flip over with a 3D spin, for letters, numbers, shapes or vocabulary.',
    fields: [
      { key: 'title', label: 'Title', type: 'text', def: 'Animal sounds' },
      { key: 'cards', label: 'Cards — one per line as: front | back', type: 'textarea', def: '🐶 | Woof!\n🐱 | Meow!\n🐮 | Moo!\n🐷 | Oink!\n🦆 | Quack!\n🐑 | Baa!' },
      ...COMMON, SPEAK,
    ],
    render(cfg) {
      const list = lines(cfg.cards).map((l) => { const i = l.indexOf('|'); return i < 0 ? [l, ''] : [l.slice(0, i).trim(), l.slice(i + 1).trim()]; });
      cfg = { ...cfg, list };
      const css = '.cards{display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:14px;width:100%;max-width:820px}' +
        '.card{perspective:800px;height:170px;background:none;padding:0;box-shadow:none}.in{position:relative;width:100%;height:100%;transition:transform .6s cubic-bezier(.3,1.4,.5,1);transform-style:preserve-3d}' +
        '.card.on .in{transform:rotateY(180deg)}.fc,.bc{position:absolute;inset:0;border-radius:22px;display:flex;align-items:center;justify-content:center;text-align:center;padding:10px;backface-visibility:hidden;-webkit-backface-visibility:hidden;font-weight:900;box-shadow:0 6px 0 rgba(0,0,0,.12)}' +
        '.fc{background:#fff;color:#2b2350;font-size:clamp(28px,6vw,54px)}.bc{background:var(--a);color:#fff;transform:rotateY(180deg);font-size:clamp(20px,4vw,32px)}';
      const body = '<div class="wrap"><h1>' + esc(cfg.title) + '</h1><div class="cards" id="cards"></div><div class="row"><button class="btn soft" id="shuf">🔀 Shuffle</button><button class="btn soft" id="back">↺ Flip all back</button></div></div>';
      const js = [
        'var box=document.getElementById("cards");',
        'function build(list){box.innerHTML="";list.forEach(function(c,i){var b=document.createElement("button");b.className="card";b.style.animation="pop .5s "+(i*0.06)+"s both";var inn=document.createElement("div");inn.className="in";var f=document.createElement("div");f.className="fc";f.textContent=c[0];var k=document.createElement("div");k.className="bc";k.textContent=c[1];inn.appendChild(f);inn.appendChild(k);b.appendChild(inn);',
        'b.onclick=function(){ac();b.classList.toggle("on");pop();if(b.classList.contains("on"))say(c[1]);else say(c[0]);};box.appendChild(b);});}',
        'document.getElementById("shuf").onclick=function(){var a=CFG.list.slice();for(var i=a.length-1;i>0;i--){var j=Math.floor(Math.random()*(i+1)),t=a[i];a[i]=a[j];a[j]=t;}build(a);};',
        'document.getElementById("back").onclick=function(){Array.prototype.forEach.call(box.children,function(b){b.classList.remove("on");});};',
        'build(CFG.list);',
      ].join('\n');
      return page(cfg, css, body, js, { confetti: false });
    },
  });

  /* 6. Picture graph vote */
  W.push({
    id: 'vote', name: 'Picture graph vote', emoji: '📊', height: 600,
    blurb: 'Kids tap their choice and watch the picture graph grow, one icon at a time.',
    fields: [
      { key: 'title', label: 'Question', type: 'text', def: 'What is your favorite fruit?' },
      { key: 'options', label: 'Choices — one per line as: emoji label', type: 'textarea', def: '🍎 Apple\n🍌 Banana\n🍓 Strawberry\n🍇 Grapes' },
      ...COMMON, SPEAK,
    ],
    render(cfg) {
      const list = lines(cfg.options).map((l) => { const m = l.match(/^(\S+)\s+(.*)$/); return m ? [m[1], m[2]] : [l, '']; });
      cfg = { ...cfg, list };
      const css = '.graph{display:flex;gap:12px;align-items:flex-end;justify-content:center;width:100%;max-width:760px;height:min(52vh,340px);border-bottom:4px solid rgba(0,0,0,.15);padding:0 8px}' +
        '.col{flex:1;max-width:130px;display:flex;flex-direction:column-reverse;align-items:center;gap:2px;height:100%;overflow:hidden}' +
        '.ic{font-size:clamp(22px,4.5vw,34px);line-height:1;animation:pop .45s}.n{font-weight:900;font-size:22px;color:var(--a)}' +
        '.opts{display:flex;gap:12px;justify-content:center;width:100%;max-width:760px;margin-top:10px}' +
        '.o{flex:1;max-width:130px;background:#fff;border-radius:20px;padding:8px 4px;font-size:14px;color:#2b2350;box-shadow:0 5px 0 rgba(0,0,0,.1)}.o span{display:block;font-size:42px}';
      const body = '<div class="wrap"><h1>' + esc(cfg.title) + '</h1><div class="graph" id="g"></div><div class="opts" id="o"></div><div class="row"><button class="btn soft" id="win">🏆 Which has the most?</button><button class="btn soft" id="reset">↺ Start over</button></div></div>';
      const js = [
        'var g=document.getElementById("g"),o=document.getElementById("o"),counts=[],cols=[];',
        'CFG.list.forEach(function(c,i){counts.push(0);var col=document.createElement("div");col.className="col";var n=document.createElement("div");n.className="n";n.textContent="0";col.appendChild(n);g.appendChild(col);cols.push(col);',
        'var b=document.createElement("button");b.className="o";var s=document.createElement("span");s.textContent=c[0];b.appendChild(s);b.appendChild(document.createTextNode(c[1]));b.onclick=function(){vote(i);};o.appendChild(b);});',
        'function vote(i){ac();counts[i]++;var ic=document.createElement("div");ic.className="ic";ic.textContent=CFG.list[i][0];cols[i].insertBefore(ic,cols[i].firstChild.nextSibling);cols[i].firstChild.textContent=counts[i];pop();say(CFG.list[i][1]);}',
        'document.getElementById("win").onclick=function(){var m=Math.max.apply(null,counts);if(!m)return;var w=[];counts.forEach(function(c,i){if(c===m)w.push(CFG.list[i][1]);});tada();confetti();say(w.length>1?"It is a tie!":w[0]+" has the most!");};',
        'document.getElementById("reset").onclick=function(){counts=counts.map(function(){return 0;});cols.forEach(function(c){while(c.children.length>1)c.removeChild(c.children[1]);c.firstChild.textContent="0";});};',
      ].join('\n');
      return page(cfg, css, body, js);
    },
  });

  /* 7. Animated banner */
  W.push({
    id: 'banner', name: 'Animated title', emoji: '🌈', height: 220,
    blurb: 'A bouncy, wavy or rainbow heading for the top of a page.',
    fields: [
      { key: 'text', label: 'Text', type: 'text', def: 'Welcome, Superstars!' },
      { key: 'style', label: 'Animation', type: 'select', def: 'wave', options: [['wave', 'Wave'], ['bounce', 'Bounce in'], ['rainbow', 'Rainbow'], ['jelly', 'Jelly wobble']] },
      { key: 'size', label: 'Size (px)', type: 'number', def: 64, min: 24, max: 140, step: 4 },
      ...COMMON,
    ],
    render(cfg) {
      const s = Number(cfg.size) || 64;
      const css = '.t{font-size:min(' + s + 'px,11vw);font-weight:900;text-align:center;line-height:1.15;color:var(--a);cursor:pointer}' +
        '.t span{display:inline-block;text-shadow:0 5px 0 rgba(0,0,0,.12)}' +
        '.wave span{animation:wv 1.6s ease-in-out infinite}@keyframes wv{0%,100%{transform:translateY(0)}50%{transform:translateY(-.25em)}}' +
        '.bounce span{animation:pop .7s cubic-bezier(.2,.9,.3,1.5) both}' +
        '.rainbow span{animation:rb 3s linear infinite}@keyframes rb{0%{color:#ff5d8f}20%{color:#ffb703}40%{color:#06d6a0}60%{color:#4d96ff}80%{color:#9b5de5}100%{color:#ff5d8f}}' +
        '.jelly span{animation:jl 2.2s ease-in-out infinite}@keyframes jl{0%,100%{transform:scale(1,1)}30%{transform:scale(1.25,.8)}45%{transform:scale(.85,1.15)}60%{transform:scale(1.08,.95)}}';
      const body = '<div class="t ' + esc(cfg.style) + '" id="t" title="Tap me!"></div>';
      const js = [
        'var t=document.getElementById("t");',
        'function build(){t.innerHTML="";var k=0;String(CFG.text).split(" ").forEach(function(w,wi){if(wi)t.appendChild(document.createTextNode(" "));var wd=document.createElement("div");wd.style.cssText="display:inline-block;white-space:nowrap";Array.from(w).forEach(function(ch){var s=document.createElement("span");s.textContent=ch;s.style.animationDelay=(k++*0.07)+"s";wd.appendChild(s);});t.appendChild(wd);});}',
        't.onclick=function(){ac();build();chime();confetti(null,null,80);};build();',
      ].join('\n');
      return page(cfg, css, body, js);
    },
  });

  /* 8. Celebration button */
  W.push({
    id: 'celebrate', name: 'Celebration button', emoji: '🎉', height: 380,
    blurb: 'One giant button that bursts confetti and cheers. Great for "we did it!" moments.',
    fields: [
      { key: 'label', label: 'Button text', type: 'text', def: 'We did it!' },
      { key: 'emoji', label: 'Button emoji', type: 'text', def: '🎉' },
      { key: 'cheers', label: 'Cheers (one per line, picked at random)', type: 'textarea', def: 'Great job!\nYou did it!\nSuper star!\nHigh five!\nWay to go, friends!' },
      ...COMMON, SPEAK,
    ],
    render(cfg) {
      cfg = { ...cfg, list: lines(cfg.cheers) };
      const css = '.big{font-size:clamp(28px,7vw,56px);padding:26px 42px;border-radius:999px;background:var(--a);color:#fff;box-shadow:0 10px 0 rgba(0,0,0,.2),0 20px 40px rgba(0,0,0,.15);animation:bob 2s ease-in-out infinite}' +
        '.big:active{transform:translateY(8px);box-shadow:0 2px 0 rgba(0,0,0,.2)}.big span{display:inline-block;margin-right:10px}' +
        '.cheer{font-size:clamp(26px,6vw,48px);font-weight:900;margin-top:24px;min-height:1.3em;color:var(--a);text-align:center}.cheer.on{animation:pop .6s}';
      const body = '<div class="wrap"><button class="big" id="b"><span>' + esc(cfg.emoji) + '</span>' + esc(cfg.label) + '</button><div class="cheer" id="c"></div></div>';
      const js = [
        'var b=document.getElementById("b"),c=document.getElementById("c");',
        'b.onclick=function(){ac();var r=b.getBoundingClientRect();confetti(r.left+r.width/2,r.top+r.height/2,180);tada();var t=CFG.list.length?CFG.list[Math.floor(Math.random()*CFG.list.length)]:"";c.textContent=t;c.classList.remove("on");void c.offsetWidth;c.classList.add("on");say(t);};',
      ].join('\n');
      return page(cfg, css, body, js);
    },
  });

  function defaults(w) {
    const o = {};
    w.fields.forEach((f) => { o[f.key] = f.def; });
    return o;
  }

  global.MagicWidgets = { list: W, defaults, esc };
})(typeof window !== 'undefined' ? window : globalThis);
