// Runs the editor's Chrome suites, a few at a time.
//   node tools/editor-tests.cjs            every suite this computer supports
//   node tools/editor-tests.cjs routes     only suites with "routes" in the name
'use strict';
const fs = require('node:fs');
const { join } = require('node:path');
const { spawn } = require('node:child_process');
const studio = join(__dirname,'..','studio');
const AT_ONCE = 3, LIMIT = 150000;
// These cannot pass away from a Mac, so they are skipped there, never ignored on one.
const macOnly = {
  'lettering-tests.cjs': 'uses Mac shortcuts and the Mac copy of Arial',
  'library-tests.cjs': 'uses the Mac copy of Arial and live Wikimedia search',
};
const only = process.argv[2];
const suites = fs.readdirSync(studio)
  .filter(f => (f.endsWith('-tests.cjs') || f === 'smoke.cjs') && (!only || f.includes(only)));
const skipped = process.platform === 'darwin' ? [] : suites.filter(f => macOnly[f]);
const queue = suites.filter(f => !skipped.includes(f));
const failed = [], total = queue.length;

function run(file) {
  return new Promise(resolve => {
    const started = Date.now();
    let output = '', late = false;
    const child = spawn(process.execPath,[file],{cwd:studio});
    const timer = setTimeout(() => { late = true; child.kill('SIGKILL'); },LIMIT);
    child.stdout.on('data',d => output += d);
    child.stderr.on('data',d => output += d);
    child.on('error',e => output += e.message);
    child.on('close',status => {
      clearTimeout(timer);
      const ok = status === 0 && !late;
      console.log((ok ? 'pass  ' : 'FAIL  ') + file + '  ' + ((Date.now()-started)/1000).toFixed(1) + 's');
      if (!ok) {
        failed.push(file);
        console.log((late ? 'Stopped after ' + LIMIT/1000 + ' seconds.\n' : '') + output.slice(-4000));
      }
      resolve();
    });
  });
}
async function worker() {
  while (queue.length) await run(queue.shift());
}
(async () => {
  for (const f of skipped) console.log('skip  ' + f + '  ' + macOnly[f]);
  await Promise.all(Array.from({length:AT_ONCE},worker));
  console.log('\n' + (total-failed.length) + ' of ' + total + ' passed' +
    (skipped.length ? ', ' + skipped.length + ' skipped (run these on a Mac)' : ''));
  if (failed.length) console.log('Failed: ' + failed.join(', '));
  // A mistyped name or moved folder must not look like success.
  if (failed.length || !suites.length) process.exitCode = 1;
})();
