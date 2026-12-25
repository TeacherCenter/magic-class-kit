// Serves the editor on loopback and keeps a copy of the library in a file:
//   ~/Magic Class Kit/Saved work.json
const http = require("node:http"),
  fs = require("node:fs"),
  os = require("node:os"),
  path = require("node:path");
const { pipeline } = require("node:stream/promises");
const host = "127.0.0.1",
  port = Number(process.env.KIT_PORT) || 49371,
  origin = "http://" + host + ":" + port;
const editorPath = path.join(__dirname, "Magic Class Kit.html"),
  folder = process.env.KIT_FOLDER || path.join(os.homedir(), "Magic Class Kit"),
  saved = path.join(folder, "Saved work.json"),
  backups = path.join(folder, "Daily copies"),
  keepDays = 14;
const day = () => new Date().toLocaleDateString("en-CA");

// Throws unless the file holds a complete library.
function read(file) {
  const data = JSON.parse(fs.readFileSync(file, "utf8"));
  if (typeof data.rev !== "string" || !data.library?.projects?.length)
    throw Error("Not a saved library");
  return data;
}
function dailyCopies() {
  try {
    return fs
      .readdirSync(backups)
      .filter((f) => /^\d{4}-\d\d-\d\d\.json$/.test(f))
      .sort();
  } catch {
    return [];
  }
}
// The saved name of the last write. A damaged file is set aside, never deleted,
// and the newest good daily copy takes its place.
let rev = "";
function load() {
  rev = "";
  if (!fs.existsSync(saved)) return;
  try {
    rev = read(saved).rev;
  } catch (e) {
    if (e.code) throw e;
    fs.mkdirSync(backups, { recursive: true });
    fs.renameSync(saved, path.join(backups, "Damaged " + Date.now() + ".json"));
    for (const f of dailyCopies().reverse())
      try {
        rev = read(path.join(backups, f)).rev;
        fs.copyFileSync(path.join(backups, f), saved);
        return;
      } catch {
        rev = "";
      }
  }
}
// Look again if the file was moved, restored or replaced by hand.
let stamp = "";
function current() {
  let now = "";
  try {
    const s = fs.statSync(saved);
    now = s.ino + ":" + s.size + ":" + s.mtimeMs;
  } catch {}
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
  } catch {
    stamp = "";
  }
}
// Write beside the old file and swap, so a crash leaves one whole file.
async function save(req) {
  fs.mkdirSync(backups, { recursive: true });
  const part = path.join(folder, ".saving-" + process.pid);
  try {
    await pipeline(req, fs.createWriteStream(part, { mode: 0o600, flush: true }));
    const next = read(part).rev;
    if (current() !== (req.headers["x-kit-base"] || "")) return 409;
    const copy = path.join(backups, day() + ".json");
    if (rev && !fs.existsSync(copy)) fs.copyFileSync(saved, copy);
    fs.renameSync(part, saved);
    rev = next;
    mark();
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
    if (route === "GET /library/rev")
      return reply(200, JSON.stringify({ rev: current(), folder }), "application/json");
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
