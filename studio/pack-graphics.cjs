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
  // Classroom stickers use slightly different gutters on each row.
  const labels = [
    "sunny cloudy rainy snowy windy",
    "happy sad excited worried calm",
    "arrival breakfast circle-time blocks outside",
    "lunch art books science clean-up",
    "music line-leader door-holder helper library",
  ];
  const boundaries = [
    [0,263,510,753,994,1254],
    [0,266,498,747,998,1254],
    [0,256,479,763,987,1254],
    [0,259,492,746,983,1254],
    [0,246,498,733,993,1254],
  ];
  const yCuts = [0,259,515,762,1001,1254];
  for (const [row, labelsInRow] of labels.entries()) {
    const cuts = boundaries[row];
    for (const [col, label] of labelsInRow.split(" ").entries()) {
      art["sticker-"+label] = await extractCell("classroom", cuts[col], yCuts[row],
        cuts[col+1]-cuts[col], yCuts[row+1]-yCuts[row]);
    }
  }
  for(const style of ["paper","coloring"]){
    const ys=[0,261,516,758,1002,1254];
    for(const [r,names] of labels.entries()){
      const xs=r===1?[0,266,497,744,996,1254]:r===2?[0,256,481,760,986,1254]:
        r===4?[0,247,496,729,990,1254]:[0,260,505,750,994,1254];
      for(const [c,name] of names.split(" ").entries()){
        art[style+"-"+name]=await extractCell("classroom-"+style,xs[c],ys[r],xs[c+1]-xs[c],ys[r+1]-ys[r]);
      }
    }
  }
  const sorting = "cow pig sheep horse chick dog cat mouse owl elephant banana strawberry carrot broccoli watermelon car train airplane sailboat fire-truck pencil crayon open-book backpack scissors".split(" ");
  for (const style of styles) {
    const ys = style==="sticker" ? [0,285,523,750,970,1254] : [0,280,535,774,1002,1254];
    for (const [i,name] of sorting.entries()){
      const row=Math.floor(i/5),col=i%5;
      const xs=style==="paper"&&row===3?[0,259,491,752,975,1254]:
        style==="paper"&&row===1?[0,264,497,740,978,1254]:[0,264,494,747,985,1254];
      art[style+"-"+name]=await extractCell("sorting-"+style,xs[col],ys[row],xs[col+1]-xs[col],ys[row+1]-ys[row]);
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
    // These atlases have clear gutters. Include detached raindrops,
    // snowflakes, music notes and the individual children in line.
    if(atlas.startsWith("classroom-") && q.length>60)main=main.concat(q);
    else if (!atlas.startsWith("classroom-") && q.length > main.length) main = q;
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
