const DEFAULTS = { slidesOn: true, sitesOn: true, sound: true, roster: '' };
const $ = (id) => document.getElementById(id);

function flash(msg) {
  $('saved').textContent = msg;
  clearTimeout(flash.t);
  flash.t = setTimeout(() => { $('saved').textContent = ''; }, 1500);
}

chrome.storage.sync.get(DEFAULTS, (s) => {
  for (const k of ['slidesOn', 'sitesOn', 'sound']) {
    $(k).checked = !!s[k];
    $(k).addEventListener('change', () => { chrome.storage.sync.set({ [k]: $(k).checked }); flash('Saved ✓'); });
  }
  $('roster').value = s.roster || '';
  let t;
  $('roster').addEventListener('input', () => {
    clearTimeout(t);
    t = setTimeout(() => { chrome.storage.sync.set({ roster: $('roster').value }); flash('Class list saved ✓'); }, 400);
  });
});

$('builder').addEventListener('click', () => {
  chrome.tabs.create({ url: chrome.runtime.getURL('builder/builder.html') });
  window.close();
});

$('resetPos').addEventListener('click', () => {
  chrome.storage.sync.set({ barPos: null });
  flash('Toolbar moved back. Reload the Slides or Sites tab.');
});
