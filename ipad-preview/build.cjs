const fs = require("node:fs");
const path = require("node:path");
const { createHash } = require("node:crypto");

module.exports = function build(output) {
  if (!output) throw new Error("Usage: npm run build, then node ipad-preview/build.cjs /path/to/new-output");
  const dir = path.resolve(output), root = path.join(__dirname, "..");
  const studio = fs.readFileSync(path.join(root, "Magic Class Kit.html"), "utf8");
  const head = '<title>Magic Class Kit • Studio</title>';
  if (!studio.includes(head) || !studio.includes('id=kitRuntime'))
    throw new Error("Build the standalone editor with npm run build first.");
  const extras = ["manifest.webmanifest", "icon.png", "touch.css", "install.js"];
  const assets = Object.fromEntries(extras.map((file) => [file, fs.readFileSync(path.join(__dirname, file))]));
  const template = fs.readFileSync(path.join(__dirname, "sw.template.js"), "utf8");
  const hash = createHash("sha256").update(studio).update(template).update(fs.readFileSync(__filename));
  for (const file of extras) hash.update(file).update(assets[file]);
  const version = hash.digest("hex").slice(0, 20);
  // Strip only the gates that enable the native Mac helper. Also isolates
  // previews served from loopback while developing or testing.
  const gates = [
    'location.origin === "http://127.0.0.1:49371"',
    'location.protocol !== "http:" || location.hostname !== "127.0.0.1"',
  ];
  if (gates.some((gate) => studio.split(gate).length !== 2))
    throw new Error("Studio’s Mac integration changed; review these isolation guards before building.");
  const index = studio.replace(gates[0], "false").replace(gates[1], "true").replace(head, `<title>Magic Class Kit · iPad Preview</title>
<meta name="magic-kit-preview" content="${version}">
<meta name="theme-color" content="#5235ad">
<meta name="apple-mobile-web-app-capable" content="yes">
<link rel="manifest" href="./manifest.webmanifest">
<link rel="apple-touch-icon" href="./icon.png">
<link rel="stylesheet" href="./touch.css">
<script src="./install.js" defer></script>`);
  // Deliberately refuse existing directories, including a desktop build or saved-work folder.
  fs.mkdirSync(dir);
  fs.writeFileSync(path.join(dir, "index.html"), index);
  for (const file of extras) fs.writeFileSync(path.join(dir, file), assets[file]);
  fs.writeFileSync(path.join(dir, "sw.js"), template.replace("BUILD_VERSION", version));
  return { dir, version };
};

if (require.main === module) console.log(module.exports(process.argv[2]));
