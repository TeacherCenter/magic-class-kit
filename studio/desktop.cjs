// Serves the editor on loopback and keeps a copy of the library in a file:
//   ~/Magic Class Kit/Saved work.json
const http = require("node:http"),
  fs = require("node:fs"),
  os = require("node:os"),
  path = require("node:path");
const { youtubeRoute } = require("./desktop-youtube.cjs");
const { pipeline } = require("node:stream/promises");
const { randomUUID } = require("node:crypto");
const host = "127.0.0.1",
  port = Number(process.env.KIT_PORT) || 49371,
  origin = "http://" + host + ":" + port;
const editorPath = path.join(__dirname, "Magic Class Kit.html"),
  folder = process.env.KIT_FOLDER || path.join(os.homedir(), "Magic Class Kit"),
  saved = path.join(folder, "Saved work.json"),
  backups = path.join(folder, "Daily copies"),
  keepDays = 14;
const day = () => new Date().toLocaleDateString("en-CA");

// Check the required persisted structure, without imposing editor-specific
// validation on older optional fields or trying to render activities here.
class InvalidLibrary extends Error {}
const record = (value) =>
  value !== null && typeof value === "object" && !Array.isArray(value);
const id = (value) => typeof value === "string" && value.length > 0;
const validProjectHeader = (p) =>
  record(p) && id(p.id) && typeof p.name === "string";
function usableProject(p) {
  return (
    record(p) &&
    Array.isArray(p.pages) &&
    p.pages.length > 0 &&
    p.pages.every(
      (page) =>
        record(page) &&
        Array.isArray(page.items) &&
        page.items.every((item) => record(item) && id(item.id)),
    )
  );
}
function read(file, strict = false) {
  const text = fs.readFileSync(file, "utf8");
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    throw new InvalidLibrary("Saved library is not JSON");
  }
  const lib = data?.library;
  if (
    !record(data) ||
    !id(data.rev) ||
    !record(lib) ||
    !Array.isArray(lib.projects) ||
    !lib.projects.length ||
    (strict && !lib.projects.every(validProjectHeader)) ||
    // Studio deliberately keeps a named damaged original beside its repaired
    // copy. Accept that library, provided at least one project is usable.
    !lib.projects.some(usableProject) ||
    ["assets", "media", "names", "filing", "trash", "desks", "purgedProjects"].some(
      (key) => lib[key] != null && !record(lib[key]),
    ) ||
    ["folders", "kits", "motionPresets", "projectFolders", "favorites", "recent", "favoriteFaces"].some(
      (key) => lib[key] != null && !Array.isArray(lib[key]),
    )
  )
    throw new InvalidLibrary("Not a complete saved library");
  return data;
}
function dailyCopies() {
  try {
    return fs
      .readdirSync(backups)
      .filter((f) => /^\d{4}-\d\d-\d\d\.json$/.test(f))
      .sort();
  } catch (e) {
    if (e.code !== "ENOENT") throw e;
    return [];
  }
}
// A partial copy must never acquire the name of a good backup or primary file.
function copyAtomically(from, to) {
  const part = path.join(path.dirname(to), ".copy-" + randomUUID());
  try {
    fs.copyFileSync(from, part, fs.constants.COPYFILE_EXCL);
    fs.chmodSync(part, 0o600);
    const fd = fs.openSync(part, "r+");
    try {
      fs.fsyncSync(fd);
    } finally {
      fs.closeSync(fd);
    }
    fs.renameSync(part, to);
  } finally {
    fs.rmSync(part, { force: true });
  }
}
// A partially damaged but readable library should not be replaced with an
// older day. Preserve its original bytes, then repair just missing headers.
// Non-object entries cannot be opened; their original remains in the rescue.
function normalized(data) {
  if (data.library.projects.every(validProjectHeader)) return data;
  const projects = data.library.projects.filter(record).map((p) => ({
    ...p,
    id: id(p.id) ? p.id : randomUUID(),
    name: typeof p.name === "string" ? p.name : "Untitled · recovered",
  }));
  return { ...data, rev: randomUUID(), library: { ...data.library, projects } };
}
function writeAtomically(data, to) {
  const part = path.join(path.dirname(to), ".repair-" + randomUUID());
  try {
    fs.writeFileSync(part, JSON.stringify(data), { mode: 0o600, flag: "wx", flush: true });
    fs.renameSync(part, to);
  } finally {
    fs.rmSync(part, { force: true });
  }
}
function rescueName() {
  return "Damaged " + Date.now() + "-" + randomUUID() + ".json";
}
// Recover a missing or structurally damaged primary from the newest usable
// daily copy. Never relabel a permission/I/O error as corrupt user data.
let rev = "", recovery = null;
function load() {
  rev = "";
  const previous = recovery;
  recovery = null;
  let reason = "missing", rescue;
  try {
    const data = read(saved);
    const fixed = normalized(data);
    if (fixed !== data) {
      fs.mkdirSync(backups, { recursive: true });
      rescue = rescueName();
      copyAtomically(saved, path.join(backups, rescue));
      recovery = { reason: "partial", rescue };
      writeAtomically(fixed, saved);
    }
    rev = fixed.rev;
    return;
  } catch (e) {
    if (e instanceof InvalidLibrary) {
      reason = "damaged";
      fs.mkdirSync(backups, { recursive: true });
      rescue = rescueName();
      fs.renameSync(saved, path.join(backups, rescue));
      // Keep the rescue notice even if a later daily scan or copy fails.
      recovery = { reason, rescue };
    } else if (e.code !== "ENOENT") {
      throw e;
    } else if (previous?.rescue && !previous.day) {
      reason = previous.reason;
      rescue = previous.rescue;
      recovery = { reason, rescue };
    }
  }
  let unavailable;
  for (const f of dailyCopies().reverse()) {
    const candidate = path.join(backups, f);
    let data;
    try {
      data = read(candidate);
    } catch (e) {
      // Keep bad daily files for possible rescue, and try an older copy.
      if (!(e instanceof InvalidLibrary) && e.code !== "ENOENT") unavailable ??= e;
      continue;
    }
    const fixed = normalized(data);
    if (fixed === data) copyAtomically(candidate, saved);
    else writeAtomically(fixed, saved);
    rev = fixed.rev;
    recovery = { reason, day: f.slice(0, 10), ...(rescue ? { rescue } : {}) };
    return;
  }
  // A folder we couldn't read may still contain the only good backup.
  if (unavailable) throw unavailable;
}
// Look again if the file was moved, restored or replaced by hand.
let stamp = "";
function current() {
  let now = "";
  try {
    const s = fs.statSync(saved);
    now = s.ino + ":" + s.size + ":" + s.mtimeMs;
  } catch (e) {
    if (e.code !== "ENOENT") throw e;
  }
  if (now !== stamp || !now) {
    load();
    mark();
  }
  return rev;
}
function mark() {
  try {
    const s = fs.statSync(saved);
    stamp = s.ino + ":" + s.size + ":" + s.mtimeMs;
  } catch (e) {
    if (e.code !== "ENOENT") throw e;
    stamp = "";
  }
}
// Write beside the old file and swap, so a crash leaves one whole file.
async function save(req) {
  fs.mkdirSync(backups, { recursive: true });
  const part = path.join(folder, ".saving-" + process.pid);
  try {
    await pipeline(req, fs.createWriteStream(part, { mode: 0o600, flush: true }));
    let next;
    try {
      next = read(part, true).rev;
    } catch (e) {
      if (e instanceof InvalidLibrary) return 400;
      throw e;
    }
    if (current() !== (req.headers["x-kit-base"] || "")) return 409;
    const copy = path.join(backups, day() + ".json");
    if (rev && !fs.existsSync(copy)) copyAtomically(saved, copy);
    fs.renameSync(part, saved);
    rev = next;
    mark();
    recovery = null;
    for (const f of dailyCopies().slice(0, -keepDays))
      fs.unlinkSync(path.join(backups, f));
    return 200;
  } finally {
    fs.rmSync(part, { force: true });
  }
}
let queue = Promise.resolve();
const server = http.createServer((req, res) => {
  const reply = (code, text = "", type = "text/plain") => {
    res.writeHead(code, {
      "Content-Type": type,
      "Cache-Control": "no-store",
      "X-Frame-Options": "DENY",
      "X-Content-Type-Options": "nosniff",
      "Cross-Origin-Resource-Policy": "same-origin",
      "Referrer-Policy": "strict-origin-when-cross-origin",
    });
    if (text !== null) res.end(text);
  };
  const sendFile = (file, type) => {
    const stream = fs.createReadStream(file);
    stream.on("open", () => {
      reply(200, null, type);
      stream.pipe(res);
    });
    stream.on("error", () => (res.headersSent ? res.destroy() : reply(500)));
  };
  const route = req.method + " " + req.url;
  if (req.headers.host !== host + ":" + port) return reply(404);
  if (route === "GET /") return sendFile(editorPath, "text/html; charset=utf-8");
  if (route === "GET /awake") return reply(200, "Magic Class Kit desktop");
  // Only the editor's own page may read or change saved work.
  if ((req.headers["sec-fetch-site"] || "same-origin") !== "same-origin" ||
      !req.headers["x-kit"])
    return reply(404);
  if (req.url.startsWith("/youtube/")) return void youtubeRoute(req, req.url, origin, reply);
  if (route === "PUT /library") {
    if (req.headers.origin !== origin) return reply(403);
    // One write at a time.
    queue = queue
      .then(() => save(req))
      .then((code) => reply(code, code === 409 ? rev : ""))
      .catch((e) => {
        console.error(e);
        if (!res.headersSent) reply(500);
      });
    return;
  }
  try {
    if (route === "GET /library/rev") {
      const revision = current();
      return reply(
        200,
        JSON.stringify({ rev: revision, folder, ...(recovery ? { recovery } : {}) }),
        "application/json",
      );
    }
    if (route === "GET /library")
      return current() ? sendFile(saved, "application/json") : reply(404);
    if (route === "GET /copies")
      return reply(200, JSON.stringify(dailyCopies().reverse().map((f) => f.slice(0, 10))), "application/json");
    const wanted = route.match(/^GET \/copies\/(\d{4}-\d\d-\d\d)$/);
    if (wanted && dailyCopies().includes(wanted[1] + ".json"))
      return sendFile(path.join(backups, wanted[1] + ".json"), "application/json");
  } catch (e) {
    console.error(e);
    return reply(500);
  }
  reply(404);
});
server.on("error", (err) => {
  if (err.code !== "EADDRINUSE") throw err;
});
server.listen(port, host);
