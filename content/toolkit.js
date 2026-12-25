/*
 * Magic Class Kit — overlay toolkit for Google Slides and Google Sites.
 * Builds all UI with DOM calls (no innerHTML), because Google pages enforce Trusted Types.
 */
(() => {
  'use strict';
  if (window.__magicClassKit) return;
  window.__magicClassKit = true;

  const IS_TOP = window === window.top;
  let TOP_HOST, TOP_PATH;
  try {
    TOP_HOST = window.top.location.hostname;
    TOP_PATH = window.top.location.pathname;
  } catch (e) {
    return; // cross-origin frame: nothing to do
  }
  const ON_SLIDES = TOP_HOST === 'docs.google.com';
  const ON_SITES = TOP_HOST === 'sites.google.com';
  if (!ON_SLIDES && !ON_SITES) return;
  const SITES_EDITOR = ON_SITES && (/\/d\/[^/]+/.test(TOP_PATH) || /\/edit\b/.test(TOP_PATH));

  const DEFAULTS = { slidesOn: true, sitesOn: true, sound: true, roster: '', barPos: null };
  let S = { ...DEFAULTS };

  /* ---------- tiny DOM helper ---------- */
  function h(tag, props, ...kids) {
    const el = document.createElement(tag);
    if (props) {
      for (const [k, v] of Object.entries(props)) {
        if (v == null || v === false) continue;
        if (k === 'class') el.className = v;
        else if (k === 'style') el.style.cssText = v;
        else if (k === 'text') el.textContent = v;
        else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2), v);
        else el.setAttribute(k, v === true ? '' : v);
      }
    }
    for (const k of kids.flat()) if (k != null) el.append(k.nodeType ? k : String(k));
    return el;
  }

  /* ---------- styles ---------- */
  const CSS = `
  :host{all:initial}
  *{box-sizing:border-box;font-family:ui-rounded,"Nunito","Segoe UI Rounded","Segoe UI",system-ui,sans-serif}
  .stage{position:fixed;inset:0;pointer-events:none;overflow:hidden}
  .fx,.ink{position:absolute;inset:0;width:100%;height:100%;pointer-events:none}
  .ink.live{pointer-events:auto;cursor:crosshair}
  .bar{position:fixed;left:20px;bottom:20px;display:flex;align-items:center;gap:6px;padding:6px;background:rgba(255,255,255,.97);border-radius:999px;box-shadow:0 10px 30px rgba(43,35,80,.28),0 0 0 1px rgba(110,80,200,.14);pointer-events:auto;user-select:none}
  .wand{flex:none;width:46px;height:46px;border-radius:50%;border:0;background:linear-gradient(135deg,#9b5de5,#f15bb5 55%,#fee440);font-size:22px;cursor:grab;box-shadow:inset 0 -3px 0 rgba(0,0,0,.15);transition:transform .25s}
  .wand:hover{transform:rotate(-12deg) scale(1.06)}
  .bar.open .wand{transform:rotate(20deg)}
  .tools{display:flex;gap:4px;max-width:0;overflow:hidden;transition:max-width .4s cubic-bezier(.2,.9,.3,1.15)}
  .bar.open .tools{max-width:900px;overflow:visible}
  .tool{flex:none;width:40px;height:40px;border:0;border-radius:12px;background:#f4f1ff;font-size:20px;cursor:pointer;position:relative;transition:transform .15s,background .15s}
  .tool:hover{transform:translateY(-3px) scale(1.08);background:#e6defe}
  .tool.on{background:#cdb4ff;box-shadow:0 0 0 3px #9b5de5}
  .tool:hover::after{content:attr(data-tip);position:absolute;bottom:50px;left:50%;transform:translateX(-50%);background:#2b2350;color:#fff;font-size:12px;font-weight:700;padding:5px 9px;border-radius:8px;white-space:nowrap;pointer-events:none}
  .sep{width:1px;height:28px;background:#e7e1fb;margin:0 2px;flex:none}
  .panel{position:fixed;pointer-events:auto;background:#fff;border-radius:20px;box-shadow:0 18px 50px rgba(43,35,80,.3),0 0 0 1px rgba(110,80,200,.12);min-width:230px;color:#2b2350;animation:pop .35s cubic-bezier(.2,.9,.3,1.3)}
  .ph{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:10px 12px 10px 16px;cursor:grab;font-weight:800;font-size:15px;border-bottom:1px solid #f0ecff}
  .x{border:0;background:#f4f1ff;border-radius:50%;width:28px;height:28px;cursor:pointer;font-size:13px;color:#4a3b8f}
  .pb{padding:14px;display:flex;flex-direction:column;align-items:center}
  .btn{border:0;border-radius:12px;padding:9px 14px;font-weight:800;font-size:14px;cursor:pointer;background:#9b5de5;color:#fff;transition:transform .12s}
  .btn:hover{transform:translateY(-2px)}
  .btn.soft{background:#f4f1ff;color:#4a3b8f}
  .row{display:flex;gap:6px;flex-wrap:wrap;justify-content:center;margin-top:10px}
  .grid{display:grid;grid-template-columns:repeat(4,1fr);gap:6px}
  .emo{font-size:30px;border:0;background:#f8f6ff;border-radius:12px;width:52px;height:52px;cursor:pointer;transition:transform .15s}
  .emo:hover{transform:scale(1.15) rotate(-6deg)}
  .emo.sel{background:#cdb4ff}
  .snd{display:flex;flex-direction:column;align-items:center;gap:2px;border:0;background:#f8f6ff;border-radius:14px;width:78px;padding:8px 4px;cursor:pointer;font-weight:800;font-size:12px;color:#4a3b8f;transition:transform .15s}
  .snd span{font-size:28px}
  .snd:active{transform:scale(.9)}
  textarea{width:240px;height:120px;border:2px solid #e7e1fb;border-radius:12px;padding:8px;font-size:14px;resize:vertical}
  canvas.ring{width:180px;height:180px}
  .panel.big canvas.ring{width:360px;height:360px}
  canvas.wheel{width:300px;height:300px;cursor:pointer}
  .shake{animation:shake .5s 3}
  .swatch{width:26px;height:26px;border-radius:50%;border:3px solid #fff;box-shadow:0 0 0 1px #ddd;cursor:pointer}
  .swatch.sel{box-shadow:0 0 0 3px #9b5de5}
  .hint{font-size:12px;color:#7a70a8;margin-top:8px;text-align:center;max-width:260px}
  .winner{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;background:rgba(43,35,80,.55);pointer-events:auto;animation:fade .3s}
  .wname{font-size:clamp(48px,10vw,140px);font-weight:900;color:#fff;text-shadow:0 6px 0 #9b5de5,0 12px 30px rgba(0,0,0,.35);animation:bounceIn .8s cubic-bezier(.2,.9,.3,1.4)}
  .spot{position:absolute;inset:0;transition:background .05s}
  .cur{position:absolute;top:0;bottom:0;width:50.5%;pointer-events:auto;cursor:pointer;background:repeating-linear-gradient(90deg,#8b0f2b 0 26px,#b0183a 26px 44px,#7a0b24 44px 60px);box-shadow:inset 0 -40px 60px rgba(0,0,0,.35);transition:transform 1.6s cubic-bezier(.6,0,.2,1)}
  .cur.l{left:0;transform-origin:left}.cur.r{right:0;transform-origin:right}
  .cur.l.open{transform:translateX(-102%)}.cur.r.open{transform:translateX(102%)}
  .val{position:absolute;left:0;right:0;top:0;height:70px;background:linear-gradient(#c9a227,#8a6d12);box-shadow:0 6px 18px rgba(0,0,0,.35);pointer-events:none;transition:transform 1.6s}
  .val.open{transform:translateY(-110%)}
  .curtip{position:absolute;left:50%;top:55%;transform:translate(-50%,-50%);color:#fff;font-weight:900;font-size:28px;text-shadow:0 3px 8px #000;pointer-events:none}
  .breathe{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:40px;background:radial-gradient(circle at 50% 45%,#dff7f1,#b9e3ff 70%);pointer-events:auto;cursor:pointer;animation:fade .5s}
  .bubble{width:38vmin;height:38vmin;border-radius:50%;background:radial-gradient(circle at 35% 30%,#fff,#8fd3fe 40%,#5aa9e6);box-shadow:0 0 80px rgba(90,169,230,.6);animation:breathe 8s ease-in-out infinite}
  .btext{font-size:clamp(32px,6vw,72px);font-weight:900;color:#2b5d8a}
  .sticker{position:absolute;font-size:84px;line-height:1;transform:translate(-50%,-50%);pointer-events:none;animation:stickIn .5s cubic-bezier(.2,.9,.3,1.5) both}
  .sticker span{display:inline-block;animation:bob 2.4s ease-in-out .5s infinite}
  .catch{position:absolute;inset:0;pointer-events:auto;cursor:copy}
  .catch .sticker{pointer-events:auto;cursor:pointer}
  @keyframes pop{from{transform:scale(.6);opacity:0}to{transform:scale(1);opacity:1}}
  @keyframes fade{from{opacity:0}}
  @keyframes bounceIn{0%{transform:scale(.2) rotate(-10deg);opacity:0}60%{transform:scale(1.15) rotate(3deg);opacity:1}100%{transform:scale(1)}}
  @keyframes shake{0%,100%{transform:rotate(0)}25%{transform:rotate(-4deg)}75%{transform:rotate(4deg)}}
  @keyframes breathe{0%,100%{transform:scale(.55)}50%{transform:scale(1.15)}}
  @keyframes stickIn{from{transform:translate(-50%,-50%) scale(0) rotate(-30deg)}to{transform:translate(-50%,-50%) scale(1)}}
  @keyframes bob{0%,100%{transform:translateY(0) rotate(-4deg)}50%{transform:translateY(-10px) rotate(4deg)}}
  @media (prefers-reduced-motion:reduce){.bubble,.sticker span{animation-duration:16s}}
  `;

  /* ---------- sound (synthesized, no files needed) ---------- */
  let AC = null;
  function ac() {
    if (!AC) AC = new (window.AudioContext || window.webkitAudioContext)();
    if (AC.state === 'suspended') AC.resume();
    return AC;
  }
  function tone(freq, t0, dur, type = 'sine', vol = 0.25) {
    if (!S.sound) return;
    const a = ac(), o = a.createOscillator(), g = a.createGain();
    const t = a.currentTime + t0;
    o.type = type; o.frequency.setValueAtTime(freq, t);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(a.destination);
    o.start(t); o.stop(t + dur + 0.05);
    return o;
  }
  function noise(t0, dur, { vol = 0.3, freq = 1800, q = 0.8, type = 'bandpass', sweepTo } = {}) {
    if (!S.sound) return;
    const a = ac(), len = Math.max(1, Math.floor(a.sampleRate * dur));
    const buf = a.createBuffer(1, len, a.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    const src = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain();
    const t = a.currentTime + t0;
    src.buffer = buf; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(freq, t);
    if (sweepTo) f.frequency.exponentialRampToValueAtTime(sweepTo, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + Math.min(0.02, dur / 4));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f).connect(g).connect(ac().destination);
    src.start(t); src.stop(t + dur + 0.05);
  }
  const SOUNDS = {
    ding: () => { tone(880, 0, 0.9, 'sine', 0.3); tone(1760, 0, 0.4, 'sine', 0.08); },
    tada: () => { [523, 659, 784].forEach((f, i) => tone(f, i * 0.09, 0.25, 'triangle', 0.25)); [523, 659, 784, 1047].forEach(f => tone(f, 0.32, 0.9, 'triangle', 0.16)); },
    chime: () => [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, i * 0.13, 0.7, 'sine', 0.22)),
    drumroll: () => { for (let i = 0; i < 34; i++) noise(i * 0.045, 0.06, { vol: 0.12 + i * 0.006, freq: 2500, q: 0.6 }); noise(1.6, 1.2, { vol: 0.35, freq: 6000, q: 0.3, type: 'highpass' }); tone(98, 1.6, 0.5, 'sine', 0.4); },
    applause: () => { for (let i = 0; i < 90; i++) noise(Math.random() * 2.2, 0.03 + Math.random() * 0.03, { vol: 0.15 + Math.random() * 0.2, freq: 1200 + Math.random() * 1800, q: 1.2 }); },
    whoosh: () => noise(0, 0.7, { vol: 0.35, freq: 300, q: 1.5, sweepTo: 4000 }),
    uhoh: () => { tone(494, 0, 0.25, 'triangle', 0.3); tone(370, 0.3, 0.45, 'triangle', 0.3); },
    quiet: () => [784, 659, 523, 392].forEach((f, i) => tone(f, i * 0.35, 0.8, 'sine', 0.18)),
    boing: () => { const o = tone(180, 0, 0.6, 'sine', 0.35); if (o) o.frequency.exponentialRampToValueAtTime(620, ac().currentTime + 0.25); },
    tick: () => tone(1500, 0, 0.03, 'square', 0.04),
    pop: () => tone(660, 0, 0.08, 'triangle', 0.2),
  };
  const play = (name) => { try { SOUNDS[name] && SOUNDS[name](); } catch (e) { /* audio blocked */ } };

  /* ---------- shell ---------- */
  let hostEl, root, stage, over, bar, toolsEl;
  const panels = {};
  const toolBtns = {};
  let mode = null; // 'draw' | 'sticker' | 'spot' | null

  function boot() {
    hostEl = h('div', { id: 'magic-class-kit' });
    hostEl.style.cssText = 'all:initial;position:fixed;inset:0;z-index:2147483647;pointer-events:none;display:block;';
    root = hostEl.attachShadow({ mode: 'open' });
    root.append(h('style', { text: CSS }));
    stage = h('div', { class: 'stage' });
    root.append(stage);
    buildBar();
    over = h('div', { class: 'stage', style: 'z-index:5' }); // full-screen moments sit above panels
    root.append(over);
    mount();
    document.addEventListener('fullscreenchange', mount);
    if (!IS_TOP) {
      try { window.top.document.addEventListener('fullscreenchange', mount); } catch (e) { /* ignore */ }
      setInterval(mount, 1500);
    }
    window.addEventListener('keydown', onKey, true);
    window.addEventListener('resize', () => { sizeFx(); sizeInk(true); });
  }

  function wanted() {
    if (!(ON_SLIDES ? S.slidesOn : S.sitesOn)) return false;
    let topFs = null;
    try { topFs = window.top.document.fullscreenElement; } catch (e) { /* ignore */ }
    if (IS_TOP) return !(topFs && topFs.tagName === 'IFRAME');
    // A sub-frame only shows the kit when it is the frame being presented full-screen.
    return !!(topFs && window.frameElement && topFs === window.frameElement);
  }

  function mount() {
    if (!hostEl) return;
    const fs = document.fullscreenElement;
    const parent = fs && fs.tagName !== 'IFRAME' && fs !== document.documentElement ? fs : document.documentElement;
    if (hostEl.parentNode !== parent) parent.appendChild(hostEl);
    hostEl.style.display = wanted() ? 'block' : 'none';
  }
  const visible = () => hostEl && hostEl.style.display !== 'none';

  /* ---------- toolbar ---------- */
  const TOOLS = [
    ['confetti', '🎉', 'Confetti (Alt+Shift+C)', () => { burst(); play('tada'); }],
    ['stars', '⭐', 'Star shower', () => { shower(['⭐', '🌟', '✨', '💫']); play('chime'); }],
    ['timer', '⏱️', 'Visual timer (Alt+Shift+T)', () => togglePanel('timer', openTimer)],
    ['spinner', '🎡', 'Name spinner (Alt+Shift+W)', () => togglePanel('spinner', openSpinner)],
    ['sounds', '🔔', 'Sound board', () => togglePanel('sounds', openSounds)],
    'sep',
    ['draw', '✏️', 'Draw on screen (Alt+Shift+D)', () => setMode(mode === 'draw' ? null : 'draw')],
    ['sticker', '🦄', 'Stickers', () => setMode(mode === 'sticker' ? null : 'sticker')],
    ['spot', '🔦', 'Spotlight ( [ ] to resize )', () => setMode(mode === 'spot' ? null : 'spot')],
    ['curtain', '🎭', 'Curtain reveal', () => curtain()],
    ['breathe', '🫧', 'Calm-down breathing (Alt+Shift+B)', () => breathe()],
  ];

  function buildBar() {
    const wand = h('button', { class: 'wand', title: 'Magic Class Kit', text: '✨' });
    toolsEl = h('div', { class: 'tools' });
    for (const t of TOOLS) {
      if (t === 'sep') { toolsEl.append(h('div', { class: 'sep' })); continue; }
      const [id, icon, tip, fn] = t;
      const b = h('button', { class: 'tool', 'data-tip': tip, 'aria-label': tip, text: icon, onclick: fn });
      toolBtns[id] = b;
      toolsEl.append(b);
    }
    if (SITES_EDITOR) {
      toolsEl.append(h('div', { class: 'sep' }));
      toolsEl.append(h('button', {
        class: 'tool', 'data-tip': 'Make an interactive widget for this site', text: '🧩',
        onclick: () => chrome.runtime.sendMessage({ type: 'openBuilder' }),
      }));
    }
    bar = h('div', { class: 'bar' }, wand, toolsEl);
    if (S.barPos) { bar.style.left = S.barPos.x + 'px'; bar.style.top = S.barPos.y + 'px'; bar.style.bottom = 'auto'; }
    root.append(bar);

    // Click the wand to open/close; drag it to move the bar.
    let start = null, moved = false;
    wand.addEventListener('pointerdown', (e) => {
      const r = bar.getBoundingClientRect();
      start = { x: e.clientX, y: e.clientY, l: r.left, t: r.top }; moved = false;
      wand.setPointerCapture(e.pointerId);
    });
    wand.addEventListener('pointermove', (e) => {
      if (!start) return;
      const dx = e.clientX - start.x, dy = e.clientY - start.y;
      if (!moved && Math.hypot(dx, dy) < 5) return;
      moved = true;
      const x = clamp(start.l + dx, 0, innerWidth - 60), y = clamp(start.t + dy, 0, innerHeight - 60);
      Object.assign(bar.style, { left: x + 'px', top: y + 'px', bottom: 'auto' });
    });
    wand.addEventListener('pointerup', () => {
      if (!start) return;
      if (moved) {
        const r = bar.getBoundingClientRect();
        chrome.storage.sync.set({ barPos: { x: Math.round(r.left), y: Math.round(r.top) } });
      } else {
        bar.classList.toggle('open');
        play('pop');
      }
      start = null;
    });
  }

  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  /* ---------- panels ---------- */
  function makePanel(id, title, body, pos) {
    const close = h('button', { class: 'x', text: '✕', title: 'Close', onclick: () => closePanel(id) });
    const head = h('div', { class: 'ph' }, h('span', { text: title }), close);
    const p = h('div', { class: 'panel' }, head, body);
    const w = 300;
    const x = pos ? pos.x : innerWidth / 2 - w / 2, y = pos ? pos.y : Math.max(20, innerHeight / 2 - 220);
    p.style.left = clamp(x, 10, innerWidth - w) + 'px';
    p.style.top = clamp(y, 10, innerHeight - 120) + 'px';
    let s = null;
    head.addEventListener('pointerdown', (e) => {
      if (e.target === close) return;
      const r = p.getBoundingClientRect();
      s = { x: e.clientX, y: e.clientY, l: r.left, t: r.top };
      head.setPointerCapture(e.pointerId);
    });
    head.addEventListener('pointermove', (e) => {
      if (!s) return;
      p.style.left = clamp(s.l + e.clientX - s.x, 0, innerWidth - 80) + 'px';
      p.style.top = clamp(s.t + e.clientY - s.y, 0, innerHeight - 40) + 'px';
    });
    head.addEventListener('pointerup', () => { s = null; });
    root.append(p);
    panels[id] = p;
    if (toolBtns[id]) toolBtns[id].classList.add('on');
    return p;
  }
  function closePanel(id) {
    const p = panels[id];
    if (!p) return;
    if (p._cleanup) p._cleanup();
    p.remove();
    delete panels[id];
    if (toolBtns[id]) toolBtns[id].classList.remove('on');
  }
  function togglePanel(id, open) { panels[id] ? closePanel(id) : open(); }

  /* ---------- particles: confetti + emoji showers ---------- */
  let fx, fctx, parts = [], fxRun = false;
  const COLORS = ['#ff5d8f', '#ffd23f', '#3bceac', '#4d96ff', '#9b5de5', '#ff8c42', '#06d6a0'];
  function sizeFx() {
    if (!fx) return;
    const d = devicePixelRatio || 1;
    fx.width = innerWidth * d; fx.height = innerHeight * d;
    fctx.setTransform(d, 0, 0, d, 0, 0);
  }
  function ensureFx() {
    if (fx) return;
    fx = h('canvas', { class: 'fx', style: 'z-index:6' });
    over.append(fx);
    fctx = fx.getContext('2d');
    sizeFx();
  }
  function runFx() {
    if (fxRun) return;
    fxRun = true;
    const step = () => {
      fctx.clearRect(0, 0, innerWidth, innerHeight);
      for (let i = parts.length - 1; i >= 0; i--) {
        const p = parts[i];
        p.vy += p.g; p.vx *= 0.99; p.x += p.vx + (p.sway ? Math.sin(p.life / 18) * p.sway : 0); p.y += p.vy;
        p.rot += p.vr; p.life++;
        if (p.y > innerHeight + 60 || p.life > 600) { parts.splice(i, 1); continue; }
        fctx.save(); fctx.translate(p.x, p.y); fctx.rotate(p.rot);
        if (p.emoji) { fctx.font = p.r + 'px serif'; fctx.textAlign = 'center'; fctx.textBaseline = 'middle'; fctx.fillText(p.emoji, 0, 0); }
        else { fctx.fillStyle = p.c; fctx.fillRect(-p.r, -p.r / 2.5, p.r * 2, p.r / 1.25); }
        fctx.restore();
      }
      if (parts.length) requestAnimationFrame(step);
      else { fxRun = false; fctx.clearRect(0, 0, innerWidth, innerHeight); }
    };
    requestAnimationFrame(step);
  }
  function burst(x, y, n = 160) {
    ensureFx();
    const points = x == null ? [[innerWidth * 0.2, innerHeight * 0.75], [innerWidth * 0.5, innerHeight * 0.6], [innerWidth * 0.8, innerHeight * 0.75]] : [[x, y]];
    for (const [px, py] of points) {
      for (let i = 0; i < n / points.length; i++) {
        const a = -Math.PI / 2 + (Math.random() - 0.5) * 1.6, s = 7 + Math.random() * 11;
        parts.push({ x: px, y: py, vx: Math.cos(a) * s, vy: Math.sin(a) * s, g: 0.28, r: 5 + Math.random() * 5, c: COLORS[i % COLORS.length], rot: Math.random() * 6, vr: (Math.random() - 0.5) * 0.35, life: 0 });
      }
    }
    runFx();
  }
  function shower(emojis, n = 70) {
    ensureFx();
    for (let i = 0; i < n; i++) {
      parts.push({ emoji: emojis[i % emojis.length], x: Math.random() * innerWidth, y: -40 - Math.random() * innerHeight * 0.8, vx: 0, vy: 1 + Math.random() * 2, g: 0.04, r: 24 + Math.random() * 26, rot: 0, vr: (Math.random() - 0.5) * 0.04, sway: 1.2, life: 0 });
    }
    runFx();
  }

  /* ---------- timer ---------- */
  function openTimer() {
    const cv = h('canvas', { class: 'ring', width: 720, height: 720 });
    const ctx = cv.getContext('2d');
    let total = 300, left = 300, running = false, last = 0;
    const startBtn = h('button', { class: 'btn', text: '▶ Start' });
    const fmt = (s) => { s = Math.ceil(s); const m = Math.floor(s / 60), r = s % 60; return m + ':' + String(r).padStart(2, '0'); };
    const color = (f) => (f > 0.5 ? '#06d6a0' : f > 0.2 ? '#ffb703' : '#ef476f');
    function draw() {
      const f = total ? left / total : 0, c = 360;
      ctx.clearRect(0, 0, 720, 720);
      ctx.lineCap = 'round';
      ctx.beginPath(); ctx.arc(c, c, 300, 0, Math.PI * 2); ctx.strokeStyle = '#f0ecff'; ctx.lineWidth = 60; ctx.stroke();
      if (f > 0) { ctx.beginPath(); ctx.arc(c, c, 300, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * f); ctx.strokeStyle = color(f); ctx.stroke(); }
      ctx.fillStyle = '#2b2350'; ctx.font = '900 150px ui-rounded, system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(fmt(left), c, c + 6);
    }
    function loop(t) {
      if (!running) return;
      if (last) left -= (t - last) / 1000;
      last = t;
      if (left <= 0) { left = 0; running = false; draw(); finish(); return; }
      draw();
      requestAnimationFrame(loop);
    }
    function toggle() {
      if (left <= 0) left = total;
      running = !running; last = 0;
      startBtn.textContent = running ? '❚❚ Pause' : '▶ Start';
      if (running) requestAnimationFrame(loop);
      play('pop');
    }
    function set(min) { total = left = Math.round(min * 60); running = false; startBtn.textContent = '▶ Start'; draw(); }
    function finish() {
      startBtn.textContent = '▶ Start';
      play('chime'); burst();
      p.classList.remove('shake'); void p.offsetWidth; p.classList.add('shake');
    }
    startBtn.onclick = toggle;
    const presets = h('div', { class: 'row' }, [0.5, 1, 2, 3, 5, 10].map((m) => h('button', { class: 'btn soft', text: m < 1 ? '30s' : m + 'm', onclick: () => set(m) })));
    const body = h('div', { class: 'pb' }, cv,
      h('div', { class: 'row' }, startBtn,
        h('button', { class: 'btn soft', text: '+1m', onclick: () => { total += 60; left += 60; draw(); } }),
        h('button', { class: 'btn soft', text: '↺', title: 'Reset', onclick: () => set(total / 60) }),
        h('button', { class: 'btn soft', text: '⤢', title: 'Bigger / smaller', onclick: () => p.classList.toggle('big') })),
      presets);
    const p = makePanel('timer', '⏱️ Timer', body, { x: innerWidth - 340, y: 40 });
    p._cleanup = () => { running = false; };
    draw();
  }

  /* ---------- name spinner ---------- */
  function rosterNames() { return (S.roster || '').split('\n').map((s) => s.trim()).filter(Boolean); }
  function openSpinner() {
    let names = rosterNames();
    if (!names.length) names = ['Friend 1', 'Friend 2', 'Friend 3', 'Friend 4', 'Friend 5', 'Friend 6'];
    const cv = h('canvas', { class: 'wheel', width: 600, height: 600 });
    const ctx = cv.getContext('2d');
    let rot = 0, spinning = false;
    const PAL = ['#ff5d8f', '#ffd23f', '#3bceac', '#4d96ff', '#9b5de5', '#ff8c42', '#06d6a0', '#f15bb5'];
    function draw() {
      const c = 300, r = 285, n = names.length, seg = (Math.PI * 2) / n;
      ctx.clearRect(0, 0, 600, 600);
      for (let i = 0; i < n; i++) {
        const a0 = rot + i * seg;
        ctx.beginPath(); ctx.moveTo(c, c); ctx.arc(c, c, r, a0, a0 + seg); ctx.closePath();
        ctx.fillStyle = PAL[i % PAL.length]; ctx.fill();
        ctx.strokeStyle = '#fff'; ctx.lineWidth = 4; ctx.stroke();
        ctx.save(); ctx.translate(c, c); ctx.rotate(a0 + seg / 2);
        ctx.fillStyle = '#fff'; ctx.font = '800 ' + Math.max(18, Math.min(38, 360 / n)) + 'px ui-rounded, system-ui, sans-serif';
        ctx.textAlign = 'right'; ctx.textBaseline = 'middle'; ctx.shadowColor = 'rgba(0,0,0,.35)'; ctx.shadowBlur = 4;
        ctx.fillText(names[i].slice(0, 14), r - 20, 0);
        ctx.restore();
      }
      ctx.beginPath(); ctx.arc(c, c, 34, 0, Math.PI * 2); ctx.fillStyle = '#fff'; ctx.fill();
      ctx.font = '36px serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('⭐', c, c + 2);
      // pointer at the top
      ctx.beginPath(); ctx.moveTo(c - 22, 0); ctx.lineTo(c + 22, 0); ctx.lineTo(c, 46); ctx.closePath();
      ctx.fillStyle = '#2b2350'; ctx.fill();
    }
    function pickIndex() {
      const seg = (Math.PI * 2) / names.length;
      let a = (-Math.PI / 2 - rot) % (Math.PI * 2);
      if (a < 0) a += Math.PI * 2;
      return Math.floor(a / seg) % names.length;
    }
    function spin() {
      if (spinning || !names.length) return;
      spinning = true;
      const from = rot, delta = Math.PI * 2 * (5 + Math.random() * 3), dur = 4200, t0 = performance.now();
      let lastIdx = pickIndex();
      const step = (t) => {
        const k = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - k, 4);
        rot = from + delta * e; draw();
        const idx = pickIndex();
        if (idx !== lastIdx) { play('tick'); lastIdx = idx; }
        if (k < 1) requestAnimationFrame(step);
        else { spinning = false; showWinner(pickIndex()); }
      };
      requestAnimationFrame(step);
    }
    function showWinner(i) {
      const name = names[i];
      play('tada'); burst();
      const ov = h('div', { class: 'winner' },
        h('div', { class: 'wname', text: name }),
        h('div', { class: 'row', style: 'margin-top:30px' },
          h('button', { class: 'btn', text: '🎡 Spin again', onclick: () => { ov.remove(); spin(); } }),
          h('button', { class: 'btn soft', text: '👋 Take ' + name + ' off for now', onclick: () => { names.splice(i, 1); ov.remove(); draw(); } }),
          h('button', { class: 'btn soft', text: 'Close', onclick: () => ov.remove() })));
      over.append(ov);
    }
    const ta = h('textarea', { placeholder: 'One name per line' });
    ta.value = rosterNames().join('\n');
    const editor = h('div', { style: 'display:none;flex-direction:column;align-items:center' }, ta,
      h('button', { class: 'btn', style: 'margin-top:8px', text: 'Save names', onclick: () => {
        S.roster = ta.value; chrome.storage.sync.set({ roster: ta.value });
        names = rosterNames(); if (!names.length) names = ['Friend 1', 'Friend 2']; editor.style.display = 'none'; draw();
      } }));
    cv.onclick = spin;
    const body = h('div', { class: 'pb' }, cv,
      h('div', { class: 'row' },
        h('button', { class: 'btn', text: '🎡 Spin!', onclick: spin }),
        h('button', { class: 'btn soft', text: '✏️ Names', onclick: () => { editor.style.display = editor.style.display === 'none' ? 'flex' : 'none'; } }),
        h('button', { class: 'btn soft', text: '↺ All back', onclick: () => { names = rosterNames(); if (!names.length) names = ['Friend 1', 'Friend 2']; draw(); } })),
      editor);
    makePanel('spinner', '🎡 Who\u2019s turn?', body);
    draw();
  }

  /* ---------- sound board ---------- */
  function openSounds() {
    const list = [['ding', '🔔', 'Ding'], ['tada', '🎺', 'Ta-da'], ['chime', '🎶', 'Chime'], ['drumroll', '🥁', 'Drumroll'],
      ['applause', '👏', 'Clapping'], ['whoosh', '💨', 'Whoosh'], ['boing', '🦘', 'Boing'], ['uhoh', '🙊', 'Uh-oh'], ['quiet', '🤫', 'Quiet time']];
    const grid = h('div', { class: 'grid', style: 'grid-template-columns:repeat(3,1fr)' },
      list.map(([id, e, label]) => h('button', { class: 'snd', onclick: () => play(id) }, h('span', { text: e }), label)));
    const hint = h('div', { class: 'hint', text: S.sound ? '' : 'Sounds are turned off in the extension menu.' });
    makePanel('sounds', '🔔 Sounds', h('div', { class: 'pb' }, grid, hint), { x: 30, y: 60 });
  }

  /* ---------- modes: draw / stickers / spotlight ---------- */
  function setMode(next) {
    // leave the old mode
    if (mode === 'draw') { ink && ink.classList.remove('live'); closePanel('draw'); }
    if (mode === 'sticker') { catcher && catcher.remove(); catcher = null; closePanel('sticker'); restickerize(false); }
    if (mode === 'spot') { spot && spot.remove(); spot = null; }
    ['draw', 'sticker', 'spot'].forEach((k) => toolBtns[k] && toolBtns[k].classList.remove('on'));
    mode = next;
    if (next === 'draw') startDraw();
    if (next === 'sticker') startStickers();
    if (next === 'spot') startSpot();
    if (next && toolBtns[next]) toolBtns[next].classList.add('on');
  }

  // Drawing
  let ink, ictx, pen = { color: '#ef476f', size: 6, kind: 'pen' };
  function sizeInk(keep) {
    if (!ink) return;
    const d = devicePixelRatio || 1, w = innerWidth * d, hgt = innerHeight * d;
    if (ink.width === w && ink.height === hgt) return;
    let copy = null;
    if (keep && ink.width) { copy = document.createElement('canvas'); copy.width = ink.width; copy.height = ink.height; copy.getContext('2d').drawImage(ink, 0, 0); }
    ink.width = w; ink.height = hgt;
    ictx.setTransform(1, 0, 0, 1, 0, 0);
    if (copy) ictx.drawImage(copy, 0, 0);
    ictx.setTransform(d, 0, 0, d, 0, 0);
  }
  function startDraw() {
    if (!ink) {
      ink = h('canvas', { class: 'ink' });
      stage.insertBefore(ink, stage.firstChild);
      ictx = ink.getContext('2d');
      sizeInk(false);
      let drawing = false;
      ink.addEventListener('pointerdown', (e) => {
        drawing = true; ink.setPointerCapture(e.pointerId);
        ictx.lineCap = 'round'; ictx.lineJoin = 'round';
        ictx.globalCompositeOperation = pen.kind === 'eraser' ? 'destination-out' : 'source-over';
        ictx.globalAlpha = pen.kind === 'marker' ? 0.35 : 1;
        ictx.strokeStyle = pen.color;
        ictx.lineWidth = pen.kind === 'marker' ? pen.size * 4 : pen.kind === 'eraser' ? pen.size * 6 : pen.size;
        ictx.beginPath(); ictx.moveTo(e.clientX, e.clientY); ictx.lineTo(e.clientX + 0.1, e.clientY + 0.1); ictx.stroke();
      });
      ink.addEventListener('pointermove', (e) => { if (!drawing) return; ictx.lineTo(e.clientX, e.clientY); ictx.stroke(); });
      ink.addEventListener('pointerup', () => { drawing = false; });
    }
    sizeInk(true);
    ink.classList.add('live');
    const cols = ['#ef476f', '#ffb703', '#06d6a0', '#4d96ff', '#9b5de5', '#2b2350', '#ffffff'];
    const sw = h('div', { class: 'row', style: 'margin-top:0' });
    cols.forEach((c) => {
      const s = h('div', { class: 'swatch' + (c === pen.color ? ' sel' : ''), style: 'background:' + c, onclick: () => {
        pen.color = c; if (pen.kind === 'eraser') pen.kind = 'pen';
        sw.querySelectorAll('.swatch').forEach((x) => x.classList.remove('sel')); s.classList.add('sel');
      } });
      sw.append(s);
    });
    const kinds = h('div', { class: 'row' }, [['pen', '✏️ Pen'], ['marker', '🖍️ Highlight'], ['eraser', '🧽 Eraser']].map(([k, l]) =>
      h('button', { class: 'btn soft', text: l, onclick: () => { pen.kind = k; } })));
    const sizes = h('div', { class: 'row' }, [3, 6, 12].map((n) => h('button', { class: 'btn soft', text: n === 3 ? 'Thin' : n === 6 ? 'Medium' : 'Thick', onclick: () => { pen.size = n; } })));
    const body = h('div', { class: 'pb' }, sw, kinds, sizes,
      h('div', { class: 'row' },
        h('button', { class: 'btn soft', text: '🗑️ Clear', onclick: () => { ictx.save(); ictx.setTransform(1, 0, 0, 1, 0, 0); ictx.clearRect(0, 0, ink.width, ink.height); ictx.restore(); } }),
        h('button', { class: 'btn', text: '✓ Done', onclick: () => setMode(null) })),
      h('div', { class: 'hint', text: 'Your drawing stays on screen after Done. Press Clear to wipe it. Esc also exits.' }));
    const p = makePanel('draw', '✏️ Draw', body, { x: 20, y: 80 });
    p._cleanup = () => {
      ink && ink.classList.remove('live');
      if (mode === 'draw') { mode = null; toolBtns.draw.classList.remove('on'); }
    };
  }

  // Stickers
  let catcher = null, stickerPick = '⭐';
  const stickerLayer = () => stage.querySelector('.stickers') || stage.appendChild(h('div', { class: 'stickers', style: 'position:absolute;inset:0;pointer-events:none' }));
  function restickerize(editable) {
    stickerLayer().querySelectorAll('.sticker').forEach((s) => { s.style.pointerEvents = editable ? 'auto' : 'none'; s.style.cursor = editable ? 'pointer' : ''; });
  }
  function startStickers() {
    const EMO = ['⭐', '🌈', '🦄', '🐶', '🐱', '🦖', '🍎', '🌻', '❤️', '👍', '🏆', '🎈', '☀️', '🌧️', '❄️', '🚀'];
    const grid = h('div', { class: 'grid' });
    EMO.forEach((e) => {
      const b = h('button', { class: 'emo' + (e === stickerPick ? ' sel' : ''), text: e, onclick: () => {
        stickerPick = e; grid.querySelectorAll('.emo').forEach((x) => x.classList.remove('sel')); b.classList.add('sel');
      } });
      grid.append(b);
    });
    const body = h('div', { class: 'pb' }, grid,
      h('div', { class: 'row' },
        h('button', { class: 'btn soft', text: '🗑️ Clear all', onclick: () => { stickerLayer().textContent = ''; } }),
        h('button', { class: 'btn', text: '✓ Done', onclick: () => setMode(null) })),
      h('div', { class: 'hint', text: 'Click anywhere to stamp a sticker. Click a sticker to remove it.' }));
    const p = makePanel('sticker', '🦄 Stickers', body, { x: 20, y: 80 });
    p._cleanup = () => { if (mode === 'sticker') { catcher && catcher.remove(); catcher = null; restickerize(false); toolBtns.sticker.classList.remove('on'); mode = null; } };
    const layer = stickerLayer();
    catcher = h('div', { class: 'catch' });
    stage.insertBefore(catcher, layer);
    restickerize(true);
    catcher.addEventListener('click', (e) => {
      const s = h('div', { class: 'sticker', style: 'left:' + e.clientX + 'px;top:' + e.clientY + 'px;pointer-events:auto;cursor:pointer' }, h('span', { text: stickerPick }));
      s.addEventListener('click', (ev) => {
        if (mode !== 'sticker') return;
        ev.stopPropagation(); play('pop'); s.remove();
      });
      layer.append(s); play('boing');
    });
  }

  // Spotlight
  let spot = null, spotR = 140, spotXY = [innerWidth / 2, innerHeight / 2];
  function paintSpot() {
    if (!spot) return;
    const [x, y] = spotXY;
    spot.style.background = 'radial-gradient(circle ' + spotR + 'px at ' + x + 'px ' + y + 'px, rgba(0,0,0,0) 0, rgba(0,0,0,0) ' + (spotR - 2) + 'px, rgba(10,8,30,.88) ' + spotR + 'px)';
  }
  function startSpot() {
    spot = h('div', { class: 'spot' });
    stage.append(spot);
    paintSpot();
  }
  window.addEventListener('pointermove', (e) => { if (spot) { spotXY = [e.clientX, e.clientY]; paintSpot(); } }, { capture: true, passive: true });

  /* ---------- curtain reveal ---------- */
  function curtain() {
    if (over.querySelector('.cur')) return;
    const l = h('div', { class: 'cur l' }), r = h('div', { class: 'cur r' }), v = h('div', { class: 'val' });
    const tip = h('div', { class: 'curtip', text: 'Click to reveal! 🎭' });
    const open = () => {
      play('drumroll');
      tip.remove();
      setTimeout(() => {
        l.classList.add('open'); r.classList.add('open'); v.classList.add('open');
        setTimeout(() => { burst(); }, 900);
        setTimeout(() => { l.remove(); r.remove(); v.remove(); }, 1800);
      }, 1500);
    };
    l.onclick = open; r.onclick = open;
    over.append(l, r, v, tip);
  }

  /* ---------- breathing ---------- */
  function breathe() {
    const old = over.querySelector('.breathe');
    if (old) { old._stop(); return; }
    const txt = h('div', { class: 'btext', text: 'Breathe in…' });
    const ov = h('div', { class: 'breathe', title: 'Click to close' }, h('div', { class: 'bubble' }), txt,
      h('div', { class: 'hint', style: 'font-size:16px', text: 'Click anywhere to finish' }));
    let i = 0;
    const iv = setInterval(() => { i++; txt.textContent = i % 2 ? 'Breathe out…' : 'Breathe in…'; }, 4000);
    ov._stop = () => { clearInterval(iv); ov.remove(); toolBtns.breathe.classList.remove('on'); };
    ov.onclick = ov._stop;
    over.append(ov);
    toolBtns.breathe.classList.add('on');
    play('quiet');
  }

  /* ---------- keyboard ---------- */
  function onKey(e) {
    if (!visible()) return;
    if (e.key === 'Escape') {
      if (mode) { setMode(null); return; }
      const w = over.querySelector('.winner'); if (w) { w.remove(); return; }
      const b = over.querySelector('.breathe'); if (b) { b._stop(); return; }
      return;
    }
    if (mode === 'spot' && (e.key === '[' || e.key === ']')) {
      spotR = clamp(spotR + (e.key === ']' ? 30 : -30), 60, 600); paintSpot(); e.preventDefault(); e.stopPropagation(); return;
    }
    if (!(e.altKey && e.shiftKey)) return;
    const map = {
      KeyC: () => { burst(); play('tada'); },
      KeyT: () => togglePanel('timer', openTimer),
      KeyW: () => togglePanel('spinner', openSpinner),
      KeyD: () => setMode(mode === 'draw' ? null : 'draw'),
      KeyB: () => breathe(),
    };
    if (map[e.code]) { e.preventDefault(); e.stopPropagation(); map[e.code](); }
  }

  /* ---------- start ---------- */
  chrome.storage.sync.get(DEFAULTS, (v) => { S = { ...DEFAULTS, ...v }; boot(); });
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== 'sync') return;
    for (const k in changes) S[k] = changes[k].newValue;
    mount();
  });
})();
