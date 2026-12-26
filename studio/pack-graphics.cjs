// Extract each atlas cell independently. The die-cut atlas has wider outlines.
const fs = require("node:fs"),
  sharp = require("sharp");
const names =
  "fox,bear,frog,bunny,butterfly,bee,sunflower,tree,apple,school bus,rainbow,sun".split(
    ",",
  );
(async () => {
  const art = {};
  const styles = ["paper", "sticker", "coloring"];
  for (let style of styles) {
    const rows =
      style === "sticker" ? [0, 392, 735, 1086] : [0, 364, 724, 1086];
    const cols = [
      [0, 362, 724, 1086, 1448],
      [0, 362, 724, 1086, 1448],
      [0, 350, 714, 1086, 1448],
    ];
    for (let i = 0; i < 12; i++) {
      let r = Math.floor(i / 4),
        c = i % 4,
        x = cols[r][c],
        y = rows[r],
        w = cols[r][c + 1] - x,
        h = rows[r + 1] - y;
      art[style + "-" + names[i].replace(" ", "-")] = await extractCell(
        style,
        x,
        y,
        w,
        h,
      );
    }
  }
  const animals = ["ladybug", "snail", "goldfish", "duckling", "turtle"];
  const bounds = [0, 336, 638, 974, 1246, 1619],
    cuts = [0, 314, 647, 971];
  for (const [row, style] of styles.entries()) {
    for (const [col, name] of animals.entries()) {
      art[style + "-" + name] = await extractCell(
        "garden-friends",
        bounds[col],
        cuts[row],
        bounds[col + 1] - bounds[col],
        cuts[row + 1] - cuts[row],
      );
    }
  }
  fs.writeFileSync(
    "collections.js",
    "const collectionArt=" + JSON.stringify(art) + ";\n",
  );
})();

async function extractCell(atlas, x, y, w, h) {
  let { data, info } = await sharp("graphics/" + atlas + ".png")
    .extract({ left: x, top: y, width: w, height: h })
    .raw()
    .toBuffer({ resolveWithObject: true });
  // Use the dominant connected sprite to isolate it from the neighboring outlines.
  let seen = new Uint8Array(w * h),
    main = [],
    q = [];
  for (let j = 0; j < w * h; j++) {
    if (seen[j] || data[j * 4 + 3] < 44) continue;
    q = [j];
    seen[j] = 1;
    for (let a = 0; a < q.length; a++) {
      let k = q[a];
      for (let t of [k - 1, k + 1, k - w, k + w])
        if (
          t >= 0 &&
          t < w * h &&
          !seen[t] &&
          data[t * 4 + 3] >= 44 &&
          Math.abs((t % w) - (k % w)) <= 1
        ) {
          seen[t] = 1;
          q.push(t);
        }
    }
    if (q.length > main.length) main = q;
  }
  let l = w,
    rgt = 0,
    t = h,
    b = 0;
  seen.fill(0);
  for (const k of main) {
    l = Math.min(l, k % w);
    rgt = Math.max(rgt, k % w);
    t = Math.min(t, Math.floor(k / w));
    b = Math.max(b, Math.floor(k / w));
    seen[k] = 1;
  }
  for (let j = 0; j < w * h; j++) if (!seen[j]) data[j * 4 + 3] = 0;
  let pad = 3,
    side = Math.max(rgt - l + 1, b - t + 1) + pad * 2;
  let piece = await sharp(data, { raw: info })
    .extract({ left: l, top: t, width: rgt - l + 1, height: b - t + 1 })
    .resize(side, side, {
      fit: "contain",
      background: "#0000",
      withoutEnlargement: true,
    })
    .webp({ quality: 95, alphaQuality: 100 })
    .toBuffer();
  return "data:image/webp;base64," + piece.toString("base64");
}
