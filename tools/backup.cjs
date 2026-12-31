// Runs independently of the editor. No dependencies outside Node and macOS.
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { randomUUID, createHash } = require('node:crypto');
const { execFileSync } = require('node:child_process');
const { join } = path;
const MAX_BACKUP_BLOB_BYTES = 50 * 1024 * 1024;
const hash = b => createHash('sha256').update(b).digest('hex');
const now = () => new Date().toISOString();
function check(condition, message) {
  if (!condition) throw Error(message);
}
function stat(p) {
  return fs.lstatSync(p, {throwIfNoEntry:false});
}
function directory(p) {
  check(stat(p)?.isDirectory() && fs.realpathSync(p) === p, 'Missing or redirected folder: ' + p);
}
function ensure(p) {
  if (!stat(p)) fs.mkdirSync(p, {mode:0o700});
  directory(p);
}
function stamp(p) {
  const s = stat(p);
  check(s?.isFile(), 'Expected a regular file: ' + p);
  return [s.dev,s.ino,s.size,s.mtimeMs,s.ctimeMs].join('/');
}
function atomic(p, data) {
  const part = join(path.dirname(p), '.kit-' + randomUUID());
  try {
    fs.writeFileSync(part, data, {flag:'wx',mode:0o600,flush:true});
    check(fs.readFileSync(part).equals(Buffer.from(data)), 'Write did not verify');
    fs.renameSync(part, p);
  } finally {
    fs.rmSync(part, {force:true});
  }
}
// Keep these rules in step with read() in studio/desktop.cjs. The editor keeps a
// damaged original beside its repaired copy, so one bad project is still a valid
// library as long as another can be opened. Returns the number of damaged ones.
function validate(bytes) {
  const data = JSON.parse(bytes);
  const lib = data?.library;
  const id = s => typeof s === 'string' && s.length > 0;
  const record = o => o && typeof o === 'object' && !Array.isArray(o);
  const usable = p => record(p) && Array.isArray(p.pages) && p.pages.length &&
    p.pages.every(page => record(page) && Array.isArray(page.items) &&
      page.items.every(item => record(item) && id(item.id)));
  check(id(data?.rev) && record(lib) && Array.isArray(lib.projects) && lib.projects.some(usable) &&
    ['assets','media','names','filing','trash','desks','purgedProjects'].every(k => lib[k] == null || record(lib[k])) &&
    ['folders','kits','motionPresets','projectFolders','favorites','recent','favoriteFaces'].every(k => lib[k] == null || Array.isArray(lib[k])),
    'Incomplete saved library. The last backup was preserved.');
  return lib.projects.filter(p => !usable(p)).length;
}
function driveID(p) {
  return execFileSync('/usr/bin/xattr',['-p','com.google.drivefs.item-id#S',p],
    {encoding:'utf8',timeout:10000,stdio:['ignore','pipe','pipe']}).trim();
}
function projects(cfg, previous = {}, getID = driveID) {
  directory(cfg.library);
  directory(cfg.drive);
  check(getID(cfg.drive) === cfg.folderId, 'School Drive folder identity changed');
  const target = join(cfg.drive, 'Automatic');
  ensure(target);
  const daily = 'Daily copies';
  const sourceDays = join(cfg.library,daily);
  const files = ['Saved work.json'];
  if (stat(sourceDays)) {
    directory(sourceDays);
    ensure(join(target,daily));
    for (const name of fs.readdirSync(sourceDays).sort().reverse()) {
      if (/^\d{4}-\d{2}-\d{2}\.json$/.test(name)) files.push(join(daily,name));
    }
  }
  const cache = {}, pending = [], errors = [];
  let changed = 0;
  for (const name of files) {
    try {
      const src = join(cfg.library,name), dst = join(target,name);
      const before = stamp(src);
      const existing = stat(dst) && stamp(dst);
      const last = previous.cache?.[name];
      if (existing && last?.source === before && last.target === existing && last.synced) {
        cache[name] = last;
        continue;
      }
      const data = fs.readFileSync(src);
      const damaged = validate(data);
      check(stamp(src) === before, 'Save in progress');
      const digest = hash(data);
      if (!existing || hash(fs.readFileSync(dst)) !== digest) {
        check(!existing || name === 'Saved work.json', 'Existing recovery day differs. Kept both originals.');
        check(!existing || stamp(dst) === existing, 'Drive changed during backup');
        atomic(dst,data);
        check(hash(fs.readFileSync(dst)) === digest, 'Drive copy did not verify');
        changed++;
      }
      // Drive tags each new file with an ID once it knows about it. It uploads a
      // replaced file without tagging it again, so a missing ID on Saved work.json
      // says nothing. Dated copies are never replaced, so theirs should appear.
      let synced = name === 'Saved work.json';
      if (!synced) try { synced = !!getID(dst); } catch { /* Drive may still be uploading */ }
      if (!synced) pending.push(name);
      cache[name] = {source:before,target:stamp(dst),synced,digest,damaged};
    } catch (e) { errors.push(name + ': ' + e.message.slice(0,170)); }
  }
  check(!errors.length, errors.join('\n'));
  const damaged = cache['Saved work.json'].damaged;
  return {cache, pending, changed, lastCopy:changed ? now() : previous.lastCopy,
    summary:files.length + ' files checked. The copies in the Drive folder match this Mac.' +
      (pending.length ? ' Waiting for Google Drive to upload ' + pending.join(', ') + '.' : '') +
      ' This Mac cannot confirm the upload of Saved work.json. To check, see its modified time on drive.google.com.' +
      (damaged ? ' Includes ' + damaged + ' damaged project' + (damaged === 1 ? '' : 's') + ', kept as saved.' : '')};
}

// Only include tracked application paths. Never pass the user's index or local
// project folders to git add, and never push the current branch automatically.
function allowed(name) {
  if (/^ipad-preview\/(?:README\.md|build\.cjs|icon\.png|install\.js|manifest\.webmanifest|smoke\.cjs|sw\.template\.js|touch\.css)$/.test(name)) return true;
  if (['.gitignore','README.md','Magic Class Kit.html','manifest.json','background.js','package.json','package-lock.json'].includes(name)) return true;
  return /^(studio|icons|builder|popup|content|docs|tools)\/[\w .\/-]+\.(?:js|cjs|css|html|sh|md|applescript|txt)$/.test(name) &&
    !/(^|\/)(?:\.|backups\/|node_modules\/|Saved work|Daily copies)/i.test(name) ||
    /^studio\/(?:LICENSE|youtube-keychain\.swift|test-image\.png|(?:graphics|backgrounds)\/[\w-]+\.png)$/.test(name) ||
    /^icons\/icon\d+\.png$/.test(name) ||
    /^\.github\/workflows\/[\w-]+\.yml$/.test(name);
}
function code(cfg, previous = {}) {
  directory(cfg.repo);
  directory(join(cfg.repo,'.git'));
  const tmp = fs.mkdtempSync(join(os.tmpdir(),'mck-index-'));
  const git = (...args) => execFileSync('/usr/bin/git',['-c','core.hooksPath=/dev/null',...args], {
    cwd:cfg.repo,encoding:'utf8',timeout:90000,
    // Blob sizes are checked below; scan each accepted file in full.
    maxBuffer:args[0] === 'cat-file' ? MAX_BACKUP_BLOB_BYTES : 8 * 1024 * 1024,
    env:{...process.env,GIT_INDEX_FILE:join(tmp,'index'),GIT_TERMINAL_PROMPT:'0'},
    stdio:['ignore','pipe','pipe']
  }).trimEnd();
  const ref = 'refs/heads/mac-backups';
  try {
    check(git('remote','get-url','--push','origin') === cfg.origin, 'Unexpected Git destination');
    check(git('symbolic-ref','--short','HEAD') === 'main', 'Waiting for main');
    for (const op of ['MERGE_HEAD','CHERRY_PICK_HEAD','rebase-merge','rebase-apply','index.lock']) {
      check(!stat(join(cfg.repo,'.git',op)), 'Git operation in progress');
    }
    const head = git('rev-parse','HEAD');
    const files = git('ls-tree','-rz','--name-only',head).split('\0').filter(Boolean);
    check(files.every(allowed), 'Review unrecognized tracked paths before adding to backups');
    for (const item of ['studio/desktop.cjs','studio/studio.js','Magic Class Kit.html']) {
      check(files.includes(item) && stat(join(cfg.repo,item))?.isFile(), 'Incomplete source tree');
    }
    const signature = () => hash(JSON.stringify([head,...files.map(name => {
      const p = join(cfg.repo,name);
      if (!stat(p)) return null;
      check(fs.realpathSync(p) === p, 'Links cannot be backed up');
      return stamp(p);
    })]));
    const input = signature();
    // The temporary index holds only committed paths, so a new file is listed
    // here until it is committed, even if it is already staged. Never add these
    // automatically: they could be private.
    git('read-tree',head);
    const skipped = git('ls-files','-z','--others','--exclude-standard').split('\0').filter(Boolean).sort();
    const old = git('for-each-ref','--format=%(objectname)',ref);
    if (old && previous.input === input && previous.pushed === old &&
        Date.now()-Date.parse(previous.checked) < 86400000) {
      return JSON.stringify(previous.skipped) === JSON.stringify(skipped) ? previous : {...previous,skipped};
    }
    git('add','-u','--','.');
    const tree = git('write-tree');
    check(input === signature() && git('rev-parse','HEAD') === head, 'Files changing during backup');
    check(!git('ls-tree','-r',tree).split('\n').some(l=>!/^100(644|755) blob /.test(l)), 'Unsupported file type');
    let tip = old;
    if (!old || git('rev-parse',old+'^{tree}') !== tree) {
      for (const record of git('ls-tree','-r','-l',tree).split('\n')) {
        const [info,name] = record.split('\t');
        check(allowed(name) && Number(info.trim().split(/\s+/).pop()) < MAX_BACKUP_BLOB_BYTES, 'Review file type or size: '+name);
        if (name.endsWith('.png')) continue;
        const content = git('cat-file','blob',info.split(' ')[2]);
        check(!/(?:-----BEGIN (?:OPENSSH |RSA |EC )?PRIVATE KEY-----|\bgh[pousr]_[a-zA-Z0-9]{30,}|\bgithub_pat_[\w]{40,}|\bAIza[A-Za-z0-9_-]{35}\b|\bsk-(?:proj-)?[\w-]{36,}\b)/.test(content),
          'Possible credential in ' + name);
      }
      tip = git('commit-tree',tree,'-p',old || cfg.base,'-m','Mac checkpoint '+now());
      git('update-ref',ref,tip,old || '0'.repeat(40));
    }
    const remote = () => git('ls-remote','--refs','origin',ref).split(/\s/)[0];
    if (remote() !== tip) git('push','origin',tip+':'+ref);
    check(remote() === tip, 'Remote checkpoint has not been confirmed');
    return {input,skipped,pushed:tip,checked:now(),summary:'Verified GitHub mac-backups at '+tip.slice(0,10)};
  } finally { fs.rmSync(tmp,{recursive:true,force:true}); }
}
// Problems often clear by themselves (offline, mid-save, a file not committed
// yet), so wait before interrupting. Then remind once a day until it is fixed.
function alertUser(last, problem, message, time, send) {
  if (!problem) return {};
  const state = last.problem === problem ? {...last} : {problem,since:time};
  if (time - state.since < 30*60000 || time - (state.told ?? -Infinity) < 86400000) return state;
  try { send(message); state.told = time; } catch { /* Try again on the next run. */ }
  return state;
}
// Things that did not fail but still need the user.
function attention(next) {
  if (next.skipped?.length) return {problem:'skipped',
    message:next.skipped.length + ' new file(s) not in the GitHub backup: ' +
      next.skipped.slice(0,3).join(', ') + '. Commit them to include them.'};
  if (next.pending?.length) return {problem:'pending',
    message:'Google Drive has not uploaded ' + next.pending.slice(0,3).join(', ') +
      '. Check that Google Drive is open and signed in to the school account.'};
  return {problem:'',message:''};
}
function notify(message) {
  // Pass text as an argument so file names can never run as AppleScript.
  execFileSync('/usr/bin/osascript',['-e','on run argv','-e',
    'display notification (item 1 of argv) with title "Magic Class Kit backup"','-e','end run',message],
    {timeout:10000,stdio:'ignore'});
}
function run(kind) {
  process.umask(0o077);
  const state = join(__dirname,kind+'.state.json');
  const report = join(__dirname,kind+' status.txt');
  const notice = join(__dirname,kind+'.notice.json');
  let status, problem = '', message = '';
  try {
    const cfg = JSON.parse(fs.readFileSync(join(__dirname,'settings.json')));
    const prev = stat(state) ? JSON.parse(fs.readFileSync(state)) : {};
    const next = (kind === 'Projects' ? projects : code)(cfg,prev);
    if (next !== prev) atomic(state,JSON.stringify(next));
    status = next.summary + (next.lastCopy ? '\nLast changed copy: '+new Date(next.lastCopy).toLocaleString() : '');
    ({problem,message} = attention(next));
    if (next.skipped?.length) {
      status += '\nNOT backed up. Commit these new files to include them:\n' +
        next.skipped.slice(0,30).map(f => '  ' + f).join('\n') +
        (next.skipped.length > 30 ? '\n  and ' + (next.skipped.length-30) + ' more' : '');
    }
  } catch (e) {
    status = 'Backup needs attention. Will retry automatically.\n'+e.message.slice(0,350);
    problem = 'failed';
    message = kind + ' backup is not working. See "' + kind + ' status.txt" in the Backups folder.';
    process.exitCode = 1;
  }
  atomic(report,kind+' checked '+new Date().toLocaleString()+'\n'+status+'\n');
  let last = {};
  try { last = JSON.parse(fs.readFileSync(notice)) || {}; } catch { /* No earlier alert. */ }
  const alerted = alertUser(last,problem,message,Date.now(),notify);
  if (JSON.stringify(alerted) !== JSON.stringify(last)) atomic(notice,JSON.stringify(alerted));
}
if (require.main === module) {
  check(['Projects','Code'].includes(process.argv[2]), 'Choose Projects or Code');
  run(process.argv[2]);
}
module.exports = {projects,code,validate,allowed,alertUser,attention};
