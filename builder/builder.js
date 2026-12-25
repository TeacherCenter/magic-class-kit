(() => {
  'use strict';
  const { list, defaults } = window.MagicWidgets;
  const $ = (id) => document.getElementById(id);
  const hasChrome = typeof chrome !== 'undefined' && chrome.storage;
  let current = list[0];
  let configs = {}; // per-widget saved settings
  let roster = '';

  if (new URLSearchParams(location.search).get('welcome')) $('welcome').hidden = false;

  /* ----- widget list ----- */
  function renderList() {
    $('list').textContent = '';
    for (const w of list) {
      const b = document.createElement('button');
      b.className = 'item' + (w === current ? ' on' : '');
      const e = document.createElement('span'); e.className = 'e'; e.textContent = w.emoji;
      const t = document.createElement('span');
      const n = document.createElement('b'); n.textContent = w.name;
      const s = document.createElement('small'); s.textContent = w.blurb;
      t.append(n, s); b.append(e, t);
      b.onclick = () => { current = w; renderList(); renderForm(); refresh(); };
      $('list').append(b);
    }
  }

  function cfgFor(w) {
    const base = defaults(w);
    if (w.id === 'spinner' && roster.trim()) base.names = roster;
    return Object.assign(base, configs[w.id] || {});
  }

  /* ----- form ----- */
  function renderForm() {
    const form = $('form');
    form.textContent = '';
    const cfg = cfgFor(current);
    const colorRow = document.createElement('div'); colorRow.className = 'colors';
    for (const f of current.fields) {
      const label = document.createElement('label');
      let input;
      if (f.type === 'textarea') { input = document.createElement('textarea'); input.value = cfg[f.key]; }
      else if (f.type === 'select') {
        input = document.createElement('select');
        for (const [v, l] of f.options) { const o = document.createElement('option'); o.value = v; o.textContent = l; input.append(o); }
        input.value = cfg[f.key];
      } else {
        input = document.createElement('input');
        input.type = f.type;
        if (f.type === 'checkbox') { input.checked = !!cfg[f.key]; label.className = 'check'; }
        else input.value = cfg[f.key];
        if (f.min != null) input.min = f.min;
        if (f.max != null) input.max = f.max;
        if (f.step != null) input.step = f.step;
      }
      input.name = f.key;
      const span = document.createElement('span'); span.textContent = f.label;
      if (f.type === 'checkbox') label.append(input, span); else label.append(span, input);
      if (f.type === 'color') colorRow.append(label); else form.append(label);
      input.addEventListener('input', onChange);
      input.addEventListener('change', onChange);
    }
    if (colorRow.children.length) form.insertBefore(colorRow, form.querySelector('label.check'));
    $('hint-h').textContent = current.height;
  }

  function readForm() {
    const cfg = {};
    for (const f of current.fields) {
      const el = $('form').elements[f.key];
      if (!el) continue;
      if (f.type === 'checkbox') cfg[f.key] = el.checked;
      else if (f.type === 'number') { const v = parseFloat(el.value); cfg[f.key] = isFinite(v) ? Math.min(f.max ?? v, Math.max(f.min ?? v, v)) : f.def; }
      else cfg[f.key] = el.value;
    }
    return cfg;
  }

  let timer = null;
  function onChange() {
    configs[current.id] = readForm();
    save();
    clearTimeout(timer);
    timer = setTimeout(refresh, 250);
  }

  function html() { return current.render(cfgFor(current)); }

  /* ----- live preview (sandboxed page so the widget's own scripts can run) ----- */
  const frame = $('preview');
  let frameReady = false;
  frame.addEventListener('load', () => { frameReady = true; send(); });
  function send() { if (frameReady) frame.contentWindow.postMessage({ type: 'render', html: html() }, '*'); }
  function refresh() {
    frame.style.height = Math.max(360, current.height + 40) + 'px';
    frameReady = false;
    frame.src = 'preview.html?' + Date.now();
  }

  /* ----- actions ----- */
  function status(msg) { $('status').textContent = msg; setTimeout(() => { if ($('status').textContent === msg) $('status').textContent = ''; }, 6000); }
  $('copy').onclick = async () => {
    try {
      await navigator.clipboard.writeText(html());
      status('Copied! Now in Google Sites: Insert → Embed → Embed code → paste.');
    } catch (e) {
      status('Could not copy automatically. Use Download instead.');
    }
  };
  $('download').onclick = () => {
    const blob = new Blob([html()], { type: 'text/html' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = current.id + '-widget.html';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    status('Downloaded. You can also open the file in a browser and show it full-screen.');
  };
  $('reset').onclick = () => { delete configs[current.id]; save(); renderForm(); refresh(); };

  function save() { if (hasChrome) chrome.storage.local.set({ widgetConfigs: configs }); }

  /* ----- start ----- */
  function start() { renderList(); renderForm(); refresh(); }
  if (hasChrome) {
    chrome.storage.local.get({ widgetConfigs: {} }, (l) => {
      configs = l.widgetConfigs || {};
      chrome.storage.sync.get({ roster: '' }, (s) => { roster = s.roster || ''; start(); });
    });
  } else start();
})();
