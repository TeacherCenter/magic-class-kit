// Runs in a sandboxed extension page, so the widget's inline scripts are allowed to run here.
window.addEventListener('message', (e) => {
  if (!e.data || e.data.type !== 'render' || typeof e.data.html !== 'string') return;
  document.open();
  document.write(e.data.html);
  document.close();
});
