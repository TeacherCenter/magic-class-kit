const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { join } = require('node:path');
const { execFileSync } = require('node:child_process');
const { projects, code, allowed, validate, alertUser, attention } = require('./backup.cjs');

function fixture(t) {
  const base = fs.realpathSync(fs.mkdtempSync(join(require('node:os').tmpdir(),'kit-test-')));
  t.after(() => fs.rmSync(base,{recursive:true,force:true}));
  const cfg = { library:join(base,'library'), drive:join(base,'drive'), folderId:'school',
    repo:join(base,'app'),origin:join(base,'remote.git') };
  for(const key of ['library','drive','repo']) fs.mkdirSync(cfg[key]);
  return cfg;
}
const save = rev => JSON.stringify({rev,library:{projects:[{id:'test',name:'test',pages:[{items:[]}]}]}});
test('Drive retries offline, verifies the folder, skips unchanged copies and protects valid saves',t=>{
  const cfg = fixture(t);
  const file=join(cfg.library,'Saved work.json'), dest=join(cfg.drive,'Automatic','Saved work.json');
  fs.mkdirSync(join(cfg.library,'Daily copies'));
  const day='Daily copies/2026-12-25.json';
  fs.writeFileSync(join(cfg.library,day),save('day'));
  fs.writeFileSync(file,save('first'));
  fs.writeFileSync(join(cfg.library,'unrelated.json'),'private');
  const sync = last => projects(cfg,last,()=>'school');
  assert.throws(()=>projects(cfg,{},()=>'personal'),/identity/);
  assert.throws(()=>projects(cfg,{},()=>{throw Error('offline')}),/offline/);
  assert(!fs.existsSync(dest));
  const first=sync();
  assert.equal(first.changed,2);
  assert.equal(sync(first).changed,0);
  assert(!fs.existsSync(join(cfg.drive,'Automatic','unrelated.json')));
  fs.writeFileSync(file,'{"library":');
  assert.throws(()=>sync(first));
  fs.writeFileSync(file,'{}');
  assert.throws(()=>sync(first));
  assert.equal(fs.readFileSync(dest,'utf8'),save('first'));
  fs.writeFileSync(file,save('newer'));
  const next=sync(first);
  assert.equal(next.changed,1);
  assert.equal(fs.readFileSync(dest,'utf8'),save('newer'));
  fs.writeFileSync(join(cfg.library,day),save('other'));
  assert.throws(()=>sync(next),/recovery day differs/);
  assert.equal(fs.readFileSync(join(cfg.drive,'Automatic',day),'utf8'),save('day'));
  assert.equal(fs.readFileSync(file,'utf8'),save('newer'));
});
test('Git checkpoints survive offline runs, keep the index intact and exclude private files',t=>{
  const cfg=fixture(t);
  const git=(...args)=>execFileSync('git',args,{cwd:cfg.repo,encoding:'utf8'}).trim();
  git('init','-q','-b','main');
  git('config','user.name','Local test');
  git('config','user.email','test@example.invalid');
  git('remote','add','origin',cfg.origin);
  fs.mkdirSync(join(cfg.repo,'studio'));
  const edit = (file,s)=>fs.writeFileSync(join(cfg.repo,file),s);
  const js='studio/studio.js';
  for (const f of [js,'studio/desktop.cjs','Magic Class Kit.html']) edit(f,'first');
  git('add','.'); git('commit','-qm','first');
  cfg.base=git('rev-parse','HEAD');
  edit('Saved work.json',save('private'));
  edit('studio/private.js','new-file');
  edit(js,'staged'); git('add',js); edit(js,'working');
  assert.throws(()=>code(cfg));
  const queued=git('rev-parse','mac-backups');
  git('init','-q','--bare',cfg.origin);
  edit(js,'newer');
  const html='Magic Class Kit.html';
  const large='x'.repeat(9 * 1024 * 1024);
  edit(html,large);
  const next=code(cfg);
  assert.equal(git('rev-parse','mac-backups^'),queued);
  assert.equal(git('show','mac-backups:'+js),'newer');
  assert.equal(Number(git('cat-file','-s','mac-backups:'+html)),large.length);
  assert.equal(git('show',':'+js),'staged');
  assert.equal(git('rev-parse','HEAD'),cfg.base);
  assert.equal(git('ls-tree','--name-only','-r','mac-backups'),git('ls-tree','--name-only','-r','HEAD'));
  assert.equal(code(cfg,next).pushed,next.pushed);
  // New source files are reported, even when nothing else changed since the last run.
  assert.deepEqual(next.skipped,['Saved work.json','studio/private.js']);
  assert.equal(code(cfg,next),next);
  edit('studio/another file.js','new-file');
  git('add','studio/another file.js');
  const warned=code(cfg,next);
  assert.equal(warned.pushed,next.pushed);
  assert.deepEqual(warned.skipped,['Saved work.json','studio/another file.js','studio/private.js']);
  edit('.gitignore','*.json\n');
  assert(!code(cfg,warned).skipped.includes('Saved work.json'));
  fs.rmSync(join(cfg.repo,'.gitignore'));
  edit(html,large+' gh'+'p_'+'a'.repeat(37));
  assert.throws(()=>code(cfg,next),/credential/);
  assert.equal(git('rev-parse','mac-backups'),next.pushed);
  for(const f of ['backups/one.js','.env','Saved work.json','studio/.env.js','studio/node_modules/tool.js']) assert(!allowed(f));
});
test('A damaged original kept beside a usable project does not stop Drive backups',t=>{
  const cfg=fixture(t), good=JSON.parse(save('x')).library.projects[0];
  const file=join(cfg.library,'Saved work.json'), dest=join(cfg.drive,'Automatic','Saved work.json');
  const put=(rev,list)=>fs.writeFileSync(file,JSON.stringify({rev,library:{projects:list}}));
  const sync=last=>projects(cfg,last,()=>'school');
  put('mixed',[good,{id:'b',name:'Damaged original',pages:[]},{id:'c',name:'No pages'},{id:'d',name:'Bad item',pages:[{items:[null]}]}]);
  const first=sync();
  assert.deepEqual(fs.readFileSync(dest),fs.readFileSync(file));
  assert.match(first.summary,/3 damaged/);
  assert.match(sync(first).summary,/3 damaged/);
  const kept=fs.readFileSync(dest,'utf8');
  for (const list of [[],[{id:'b',name:'Damaged',pages:[]}],[null]]) {
    put('unusable',list);
    assert.throws(()=>sync(first),/Incomplete saved library/);
    assert.equal(fs.readFileSync(dest,'utf8'),kept);
  }
  put('clean',[good]);
  assert.doesNotMatch(sync(first).summary,/damaged/);
});
test('The Drive check accepts the same libraries as the desktop app',()=>{
  const source=fs.readFileSync(join(__dirname,'../studio/desktop.cjs'),'utf8');
  const start=source.indexOf('class InvalidLibrary'), end=source.indexOf('function dailyCopies');
  assert(start>0&&end>start);
  const read=Function('fs',source.slice(start,end)+';return read')({readFileSync:x=>x});
  const good=JSON.parse(save('x')).library.projects[0];
  const lib=(projects,extra)=>({rev:'r',library:{projects,...extra}});
  const cases=[lib([good]),lib([good,null]),lib([good,{id:'b',name:'b'}]),lib([{pages:[{items:[]}]}]),
    lib([]),lib([null]),lib([{...good,pages:[]}]),lib([{...good,pages:[{items:[{}]}]}]),
    lib([good],{assets:[]}),lib([good],{folders:{}}),lib([good],{assets:{},folders:[]}),{...lib([good]),rev:''},{},null,[]];
  const ok=f=>{try{f();return true}catch{return false}};
  const results=cases.map(c=>{
    const text=JSON.stringify(c), app=ok(()=>read(text));
    assert.equal(ok(()=>validate(text)),app,text);
    return app;
  });
  assert(results.includes(true)&&results.includes(false));
});
test('Mac alerts wait out brief problems, then repeat at most daily',()=>{
  const minute=60000, sent=[];
  const at=(state,kind,min,works=true)=>alertUser(state,kind,'message',min*minute,m=>{sent.push(m);if(!works)throw Error('no desktop')});
  let s=at({}, 'failed',0);
  s=at(s,'failed',29); assert.equal(sent.length,0);
  s=at(s,'',29.5); s=at(s,'failed',30); s=at(s,'failed',59); assert.equal(sent.length,0);
  s=at(s,'failed',60,false); assert.equal(sent.length,1);
  s=at(s,'failed',62); assert.equal(sent.length,2);
  s=at(s,'failed',64); s=at(s,'failed',1501); assert.equal(sent.length,2);
  s=at(s,'failed',1502); assert.equal(sent.length,3);
  s=at(s,'skipped',1503); assert.equal(sent.length,3);
  at(s,'skipped',1533); assert.equal(sent.length,4);
});
const root = join(__dirname,'..');
const isCheckout = fs.existsSync(join(root,'.git'));
test('Project setup and GitHub checks are allowed without opening up similar paths',()=>{
  for (const f of ['package.json','package-lock.json','.github/workflows/checks.yml','studio/youtube-keychain.swift']) assert(allowed(f),f);
  for (const f of ['studio/package.json','studio/other.swift','settings.json','data.json','node_modules/a/package.json','.github/secrets.yml',
    '.github/workflows/.env','.github/workflows/key.pem','.github/workflows/x/y.yml','.npmrc']) assert(!allowed(f),f);
});
test('Setup files are visible to Git while saved work stays ignored',{skip:!isCheckout},()=>{
  const ignored=f=>{
    try { execFileSync('git',['check-ignore','-q','--no-index',f],{cwd:root}); return true; }
    catch (e) { if (e.status === 1) return false; throw e; }
  };
  for (const f of ['package.json','package-lock.json','.github/workflows/checks.yml','studio/youtube-keychain.swift']) assert(!ignored(f),f);
  for (const f of ['Saved work.json','demo.magic.json','studio/package.json','node_modules/a.js']) assert(ignored(f),f);
});
test('Every committed file is one the Mac backup accepts',{skip:!isCheckout},()=>{
  // One unrecognized path on main stops all code backups. Teach allowed() about
  // it and install the updated script on the Mac before merging the new file.
  const files=execFileSync('git',['ls-files','-z'],{cwd:root,encoding:'utf8'}).split('\0').filter(Boolean);
  assert(files.length > 50);
  assert.deepEqual(files.filter(f=>!allowed(f)),[]);
});
test('A backup includes the setup files once they are committed',t=>{
  const cfg=fixture(t);
  const git=(...args)=>execFileSync('git',args,{cwd:cfg.repo,encoding:'utf8'}).trim();
  git('init','-q','-b','main');
  git('config','user.name','Local test');
  git('config','user.email','test@example.invalid');
  git('init','-q','--bare',cfg.origin);
  git('remote','add','origin',cfg.origin);
  const setup=['.github/workflows/checks.yml','package-lock.json','package.json'];
  for (const f of ['studio/studio.js','studio/desktop.cjs','Magic Class Kit.html',...setup]) {
    fs.mkdirSync(join(cfg.repo,f,'..'),{recursive:true});
    fs.writeFileSync(join(cfg.repo,f),'first');
  }
  git('add','.'); git('commit','-qm','first');
  cfg.base=git('rev-parse','HEAD');
  fs.writeFileSync(join(cfg.repo,'package.json'),'edited');
  const result=code(cfg);
  assert.deepEqual(result.skipped,[]);
  assert.equal(git('show','mac-backups:package.json'),'edited');
  const saved=git('ls-tree','-r','--name-only','mac-backups').split('\n');
  for (const f of setup) assert(saved.includes(f),f);
});
test('A replaced save is not reported as stuck, but an untagged daily copy is',t=>{
  // Drive uploads a replaced file without tagging it, so only new files get an ID.
  const cfg=fixture(t);
  const file=join(cfg.library,'Saved work.json'), day='Daily copies/2026-12-26.json';
  fs.mkdirSync(join(cfg.library,'Daily copies'));
  fs.writeFileSync(join(cfg.library,day),save('day'));
  fs.writeFileSync(file,save('first'));
  let tagged=[cfg.drive];
  const sync=last=>projects(cfg,last,p=>{
    if (!tagged.includes(p)) throw Error('No such xattr');
    return 'school';
  });
  const waiting=sync();
  assert.deepEqual(waiting.pending,[day]);
  assert.match(waiting.summary,/Waiting for Google Drive to upload Daily copies\/2026-12-26\.json/);
  assert.equal(attention(waiting).problem,'pending');
  assert.match(attention(waiting).message,/2026-12-26\.json/);
  tagged.push(join(cfg.drive,'Automatic',day));
  // Make the size change even when both writes get the same timestamp.
  const replacement=save('newer-version');
  fs.writeFileSync(file,replacement);
  const done=sync(waiting);
  assert.equal(done.changed,1);
  assert.deepEqual(done.pending,[]);
  assert.doesNotMatch(done.summary,/Awaiting|Waiting|verified/);
  assert.match(done.summary,/match this Mac.*cannot confirm.*Saved work\.json/);
  assert.equal(attention(done).problem,'');
  assert.equal(fs.readFileSync(join(cfg.drive,'Automatic','Saved work.json'),'utf8'),replacement);
  // State left by the earlier script must not keep the false alarm going.
  const old=structuredClone(done); old.cache['Saved work.json'].synced=false;
  assert.deepEqual(sync(old).pending,[]);
});
test('Skipped code files still ask for attention',()=>{
  assert.equal(attention({skipped:['studio/new.js']}).problem,'skipped');
  assert.match(attention({skipped:['studio/new.js']}).message,/studio\/new\.js/);
  assert.equal(attention({skipped:[]}).problem,'');
});
