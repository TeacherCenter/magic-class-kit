// Design state belongs to the editor, not exported artwork.
let extra = [],
  magnification = 1,
  cropping = null,
  replacing = null;
const W = (p = page()) => p.width || 960,
  H = (p = page()) => p.height || 540;
const members = (o) =>
  o?.group ? page().items.filter((a) => a.group === o.group) : o ? [o] : [];
function selection() {
  const set = new Set([sel, ...extra]);
  return selected() ? page().items.filter((o) => set.has(o.id)) : [];
}
function selectMany(list) {
  let items = [...new Set(list)];
  sel = items[0]?.id;
  extra = items.slice(1).map((x) => x.id);
  if (extra.length) right = "Design";
}
function bounds(list) {
  let x = Math.min(...list.map((a) => a.x)),
    y = Math.min(...list.map((a) => a.y));
  return {
    x,
    y,
    w: Math.max(...list.map((a) => a.x + a.w)) - x,
    h: Math.max(...list.map((a) => a.y + a.h)) - y,
  };
}
function units(list) {
  const map = new Map();
  for (let o of list) {
    let id = o.group || o.id;
    if (!map.has(id)) map.set(id, []);
    map.get(id).push(o);
  }
  return [...map.values()].map((items) => ({ ...bounds(items), items }));
}
function alignObjects(mode) {
  let list = units(selection()),
    horizontal = ["left", "center", "right", "across"].includes(mode),
    axis = horizontal ? "x" : "y",
    size = horizontal ? "w" : "h";
  let spread = ["across", "down"].includes(mode);
  let box = list.length === 1 ? { x: 0, y: 0, w: W(), h: H() } : bounds(list);
  let at = box[axis],
    gap =
      (box[size] - list.reduce((v, a) => v + a[size], 0)) / (list.length - 1);
  let ratio = ["left", "top"].includes(mode)
    ? 0
    : ["center", "middle"].includes(mode)
      ? 0.5
      : 1;
  for (let a of list.sort((a, b) => a[axis] - b[axis])) {
    let diff =
      (spread ? at : box[axis] + (box[size] - a[size]) * ratio) - a[axis];
    for (let o of a.items) o[axis] += diff;
    at += gap + a[size];
  }
}
function copySet(list) {
  let ids = new Map(list.map((a) => [a.id, uid()])),
    groups = new Map(),
    box = bounds(list);
  let clones = copy(list);
  for (let a of clones) {
    a.id = ids.get(a.id);
    delete a.master;
    a.locked = false;
    if (a.group) {
      if (!groups.has(a.group)) groups.set(a.group, uid());
      a.group = groups.get(a.group);
    }
    if (a.otherTargets)
      a.otherTargets = a.otherTargets.map((id) => ids.get(id) || id);
    for (let key of refs) if (ids.has(a[key])) a[key] = ids.get(a[key]);
    for (let action of [...(a.actions || []), ...rulesOf(a)])
      if (ids.has(action.to)) action.to = ids.get(action.to);
    a.x += Math.min(24, W() - box.x - box.w);
    a.y += Math.min(24, H() - box.y - box.h);
  }
  page().items.push(...clones);
  selectMany(clones);
}
function alignPanel() {
  let n = units(selection()).length;
  return (
    "<h3>Align to " +
    (n === 1 ? "page" : "selection") +
    '</h3><div class="aligngrid">' +
    ["Left", "Center", "Right", "Top", "Middle", "Bottom"]
      .map((k) => btn("align:" + k.toLowerCase(), null, k, "outline"))
      .join("") +
    "</div>" +
    (n >= 3
      ? '<h3>Equal spacing</h3><div class="pair">' +
        btn("align:across", null, "Across", "outline") +
        btn("align:down", null, "Down", "outline") +
        "</div>"
      : "")
  );
}
function groupTools() {
  let list = selection(),
    fixed = list.some((a) => a.locked);
  return (
    (units(list).length > 1
      ? btn("group", null, "Group", "primary", "Group selection", fixed)
      : "") +
    (list.some((o) => o.group)
      ? btn("ungroup", null, "Ungroup", "outline")
      : "") +
    btn(
      "lock",
      fixed ? "Lock" : "LockOpen",
      "",
      "",
      fixed ? "Unlock" : "Lock",
    ) +
    btn("duplicate", "Copy", "", "", "Duplicate") +
    btn("delete", "Trash2", "", "", "Delete", fixed)
  );
}
function groupPanel() {
  let list = selection();
  return panel(
    "Selection",
    btn("motionSetup","WandSparkles","Animate in order…","outline") +
    btn("saveKit", "Heart", "Save activity", "outline") +
      "<h3>" +
      list.length +
      " objects</h3><p>Shift-click to add or remove. Use Layers to edit one item.</p>" +
      (!list.some((a) => a.locked) ? alignPanel() : "<p>Unlock to align.</p>") +
      "<hr>" +
      list
        .map((o) =>
          btn("pick:" + o.id, null, o.text || o.name, "layer outline"),
        )
        .join(""),
    "right",
  );
}
const shapes = {
  Circle: "Circle",
  Square: "Square",
  Triangle: "Triangle",
  Star: "Star",
  Heart: "Heart",
  Arrow: "ArrowRight",
  Bubble: "MessageCircle",
  Diamond: "Diamond",
  Rounded: "RectangleHorizontal",
};
const polygons = {
  Triangle: "50% 0,100% 100%,0 100%",
  Star: "50% 0,62% 34%,99% 37%,71% 61%,79% 98%,50% 78%,21% 98%,29% 61%,1% 37%,38% 34%",
  Arrow: "0 30%,57% 30%,57% 0,100% 50%,57% 100%,57% 70%,0 70%",
  Diamond: "50% 0,100% 50%,50% 100%,0 50%",
};
function shapeArt(o) {
  let style = polygons[o.shape]
    ? "clip-path:polygon(" + polygons[o.shape] + ")"
    : "border-radius:" +
      (o.shape === "Circle" ? "50%" : o.shape === "Rounded" ? "18%" : "12px");
  if (["Heart", "Bubble"].includes(o.shape)) {
    let path =
      o.shape === "Heart"
        ? "M50 94 Q-18 42 8 14 Q29 -6 50 20 Q71 -6 92 14 Q118 42 50 94"
        : "M16 4H84Q99 4 99 19V61Q99 76 84 76H51L19 98L25 76H16Q1 76 1 61V19Q1 4 16 4";
    if(o.gradient) return '<div class="art" style="background:'+workshop.gradient(o)+';mask:url('+svgURI('<path d="'+path+'"/>')+') center / 100% 100%"></div>';
    return (
      '<svg class="art" viewBox="0 0 100 100" preserveAspectRatio="none"><path fill="' +
      o.color +
      '" d="' +
      path +
      '"/></svg>'
    );
  }
  return (
    '<div class="art shape" style="background:' +
    (o.gradient ? workshop.gradient(o) : o.color) +
    ";" +
    style +
    '"></div>'
  );
}
const fonts = [
  "Rounded",
  "Arial",
  "Georgia",
  "Avenir Next",
  "Chalkboard SE",
  "Comic Sans MS",
  "Courier New",
  "Impact",
  "Trebuchet MS",
  "Verdana",
];
// Measure the real font and its current line breaks outside the scaled canvas.
function measureTextBox(o, fit = false) {
  if (o.curve && !o.text.includes("\n") && o.text.trim())
    return { w: o.w, h: arcMetrics(o).h + 2 * (o.pad || 0) };
  const box = document.createElement("div");
  box.style.cssText =
    "position:fixed;visibility:hidden;pointer-events:none;top:0;left:0;height:auto";
  box.innerHTML = textArt(o);
  document.body.append(box);
  try {
    const content = box.querySelector(".txt > div");
    function height(w) {
      box.style.width = w + "px";
      return Math.max(
        24,
        Math.ceil(content.getBoundingClientRect().height) + 2 * (o.pad || 0),
      );
    }
    let w = o.w,
      h = height(w);
    if (fit) {
      const range = document.createRange();
      range.selectNodeContents(content);
      const widest = range.getBoundingClientRect().width;
      const snug = Math.min(
        w,
        Math.max(24, Math.ceil(widest) + 2 + 2 * (o.pad || 0)),
      );
      if (height(snug) <= h) w = snug;
    }
    return { w, h: height(w) };
  } finally {
    box.remove();
  }
}
function fitTextBox(o) {
  const { w, h } = measureTextBox(o, true);
  const anchor = o.align === "left" ? 0 : o.align === "right" ? 1 : 0.5;
  o.x = clamp(o.x + (o.w - w) * anchor, 0, W() - w);
  o.y = clamp(o.y + (o.h - h) / 2, 0, Math.max(0, H() - h));
  o.w = w;
  o.h = Math.min(h, H());
}
function resizeTextBox(o, orig, edge) {
  o.tight = false;
  let needed = measureTextBox(o).h;
  if (edge === "left" || edge === "right") {
    // Avoid letting a narrow column run off the page.
    if (needed > H() && o.w < orig.w) {
      let lo = o.w,
        hi = orig.w;
      while (hi - lo > 1) {
        const mid = (lo + hi) / 2;
        if (measureTextBox({ ...o, w: mid }).h > H()) lo = mid;
        else hi = mid;
      }
      o.w = hi;
      if (edge === "left") o.x = orig.x + orig.w - hi;
      needed = measureTextBox(o).h;
    }
    o.h = Math.min(H(), Math.max(orig.h, needed));
    o.y = clamp(orig.y, 0, H() - o.h);
  } else {
    o.h = Math.min(H(), Math.max(o.h, needed));
    o.y = clamp(edge === "top" ? orig.y + orig.h - o.h : orig.y, 0, H() - o.h);
  }
}
function effects(o) {
  let str = [];
  if (o.outline) {
    let c = hex(o.edge, "#ffffff"),
      r = Number(o.stroke || 4);
    for (let i = 0; i < 4; i++)
      str.push(
        "drop-shadow(" +
          Math.round(Math.cos((i * Math.PI) / 2) * r) +
          "px " +
          Math.round(Math.sin((i * Math.PI) / 2) * r) +
          "px 0 " +
          c +
          ")",
      );
  }
  if (o.shadow)
    str.push(
      "drop-shadow(0 " +
        Number(o.offset ?? 8) +
        "px " +
        Number(o.blur ?? 7) +
        "px " +
        hex(o.shade, "#31264b") +
        "88)",
    );
  return str.join(" ") || "none";
}
const hex = (v, d) =>
  typeof v === "string" && /^#[0-9a-f]{6}$/i.test(v) ? v : d;
const range = (o, k, label, min, max, d, step = 1) =>
  `<label>${label}<input type="range" min="${min}" max="${max}" step="${step}" data-field="${k}" value="${Number(o[k] ?? d)}"></label>`;
const swatch = (o, k, label, d) =>
  `<label>${label}<input type="color" data-field="${k}" value="${hex(o[k], d)}"></label>`;
function designTools(o) {
  let s = "";
  if (o.text != null)
    s +=
      options(
        "font",
        [
          ...fonts.map((f) => [f, f]),
          ...mediaOf("font").map(([k, m]) => [k, m.name + " · uploaded"]),
        ],
        o.font,
      ) +
      '<div class="pair">' +
      [
        ["bold", "B"],
        ["italic", "I"],
        ["underline", "U"],
      ]
        .map(([k, label]) =>
          btn(
            "format:" + k,
            null,
            label,
            (o[k] ?? k === "bold") ? "active" : "outline",
            k,
          ),
        )
        .join("") +
      "</div>" +
      options(
        "align",
        ["left", "center", "right"].map((a) => [a, "Align " + a]),
        o.align || "center",
      ) +
      range(o, "spacing", "Letters", -3, 18, 0) +
      range(o, "leading", "Lines", 0.8, 2, 1.13, 0.01);
  if (o.text != null) s += typeTools(o);
  if (src(o.asset) && !o.mask)
    s +=
      '<div class="pair">' +
      btn("crop", null, "Crop", "outline") +
      btn("replace", null, "Replace", "outline") +
      "</div>" +
      btn("removeWhite", null, "Remove white edges", "outline");
  return (
    s +
    "<details " +
    (o.shadow || o.outline ? "open" : "") +
    '><summary>Outline & shadow</summary><div class="stack">' +
    check("outline", "Sticker outline", o) +
    (o.outline
      ? swatch(o, "edge", "Color", "#ffffff") +
        range(o, "stroke", "Width", 1, 15, 4)
      : "") +
    check("shadow", "Shadow", o) +
    (o.shadow
      ? swatch(o, "shade", "Color", "#31264b") +
        range(o, "blur", "Blur", 0, 30, 7) +
        range(o, "offset", "Distance", -30, 30, 8)
      : "") +
    "</div></details>"
  );
}
function pageTools() {
  return (
    '<h3>Canvas size</h3><div class="grid">' +
    [
      ["Wide", 960, 540],
      ["Portrait", 540, 960],
      ["Square", 720, 720],
      ["Classic", 960, 720],
    ]
      .map(([label, w, h]) =>
        btn("size:" + w + "x" + h, null, label, "outline"),
      )
      .join("") +
    '</div><div class="pair"><input id="pw" type="number" aria-label="Width" value="' +
    W() +
    '">×<input id="ph" type="number" aria-label="Height" value="' +
    H() +
    '"></div>' +
    btn("size:custom", null, "Resize page", "outline") +
    "<p>Current page only · 320–4096 px</p><hr>"
  );
}
// Scale a text box's own size and every word that has a size of its own.
function scaleType(o, r) {
  if (o.size) o.size *= r;
  for (let m of o.runs || []) if (m.size) m.size *= r;
  if (o.pad) o.pad = Math.min(100, o.pad * r);
  if (o.spacing) o.spacing = clamp(o.spacing * r, -3, 18);
}
function resizePage(w, h) {
  if (![w, h].every((v) => Number.isInteger(v) && v >= 320 && v <= 4096))
    return toast("Use whole numbers from 320 to 4096.");
  let r = Math.min(w / W(), h / H());
  commit(() => {
    for (let o of page().items) {
      o.x = o.x * r + (w - W() * r) / 2;
      o.y = o.y * r + (h - H() * r) / 2;
      o.w *= r;
      o.h *= r;
      scaleType(o, r);
      if (o.path) o.path = o.path.map((pair) => pair.map((n) => n * r));
    }
    for (let g of page().guides || [])
      g.at = g.at * r + (g.axis === "x" ? w - W() * r : h - H() * r) / 2;
    page().width = w;
    page().height = h;
    magnification = 1;
  });
}
function tools() {
  return (
    '<div class="workspaceTools">' +
    btn("settings", "Settings2", W() + " × " + H(), "", "Canvas size") +
    btn("scenes", "Images", "Background", "", "Choose or adjust background") +
    btn("guideOptions", "Ruler", "", "", "Rulers & guides") +
    btn("timeline", "Play", "Timeline", "", "Page animation timeline") +
    btn("focusCanvas", "Maximize", "Focus", "focusSwitch") +
    '<div class="pair">' +
    btn("zoom:out", null, "−", "", "Zoom out") +
    btn(
      "zoom:fit",
      null,
      magnification === 1 ? "Fit" : Math.round(magnification * 100) + "%",
      "",
      "Fit to window",
    ) +
    btn("zoom:in", null, "+", "", "Zoom in") +
    "</div></div>"
  );
}
function markBox(box, cls) {
  let el = document.createElement("div");
  el.className = cls;
  el.style.cssText = pos(box);
  $(".area article").append(el);
}
function moveSelection(dx, dy, ignore) {
  let set = hold.set,
    box = hold.box;
  document.querySelectorAll(".snapline").forEach((el) => el.remove());
  let delta = [dx, dy];
  for (let [i, axis, size, total] of [
    [0, "x", "w", W()],
    [1, "y", "h", H()],
  ]) {
    let lines = [0, total / 2, total];
    if (!page().hideGuides)
      for (let g of page().guides || []) if (g.axis === axis) lines.push(g.at);
    const others = page().items.filter(
      (a) => !a.editHidden && !set.some((t) => t.id === a.id),
    );
    for (let a of others)
      lines.push(a[axis], a[axis] + a[size] / 2, a[axis] + a[size]);
    let best = 5 / scale,
      line;
    if (!ignore)
      for (let v of lines)
        for (let r of [0, 0.5, 1]) {
          let d = v - (box[axis] + box[size] * r + delta[i]);
          if (Math.abs(d) < Math.abs(best)) {
            best = d;
            line = v;
          }
        }
    const space = !ignore && equalSpace(box, delta, i, others);
    if (space && Math.abs(space.d) <= Math.abs(best)) {
      delta[i] += space.d;
      for (let [a, b] of space.marks)
        markBox(
          i
            ? { x: space.top, y: a, w: 3 / scale, h: b - a }
            : { x: a, y: space.top, w: b - a, h: 3 / scale },
          "snapline gapLine",
        );
    } else if (line != null) {
      delta[i] += best;
      markBox(
        i
          ? { x: 0, y: line, w: W(), h: 1.5 / scale }
          : { x: line, y: 0, w: 1.5 / scale, h: H() },
        "snapline",
      );
    }
    delta[i] = clamp(delta[i], -box[axis], total - box[axis] - box[size]);
  }
  for (let a of set) {
    let o = find(a.id);
    o.x = a.x + delta[0];
    o.y = a.y + delta[1];
    node(o).style.cssText = pos(o) + ";z-index:50";
  }
}
function beginSelect(e, o) {
  if (playing) return false;
  if (!o) {
    let [x, y] = point(e);
    hold = { marquee: true, x, y, prior: e.shiftKey ? selection() : [] };
    return true;
  }
  if (e.shiftKey) {
    let s = selection(),
      g = members(o);
    selectMany(s.includes(o) ? s.filter((a) => !g.includes(a)) : [...s, ...g]);
    render();
    return true;
  }
  if (!selection().includes(o) || (!extra.length && o.group)) {
    selectMany(members(o));
    render();
  }
  return selection().some((a) => a.locked);
}
function boxMove(x, y, px, py) {
  $(".marquee")?.remove();
  hold.rect = {
    x: Math.min(x, px),
    y: Math.min(y, py),
    w: Math.abs(px - x),
    h: Math.abs(py - y),
  };
  markBox(hold.rect, "marquee");
}
function endBox() {
  let { rect: r, prior } = hold;
  hold = null;
  let hits = !r
    ? []
    : page().items.filter(
        (o) =>
          !o.editHidden &&
          !o.locked &&
          o.x < r.x + r.w &&
          o.x + o.w > r.x &&
          o.y < r.y + r.h &&
          o.y + o.h > r.y,
      );
  selectMany([...prior, ...hits.flatMap(members)]);
  render();
}
function beginCrop(o) {
  if (o.flip || o.angle)
    return toast("Reset rotation and flip before cropping.");
  cropping = { o, rect: null };
  render();
  toast("Drag a rectangle over the image, then apply the crop.");
}
function imageBounds(o) {
  if (o.stretch) return { x: o.x, y: o.y, w: o.w, h: o.h };
  let ratio =
    library.assets[o.asset]?.ratio || (o.asset === "Meadow" ? 16 / 9 : 1);
  let w = Math.min(o.w, o.h * ratio),
    h = w / ratio;
  return { x: o.x + (o.w - w) / 2, y: o.y + (o.h - h) / 2, w, h };
}
function cropPoint(e) {
  let b = imageBounds(cropping.o),
    [x, y] = point(e);
  return [clamp(x, b.x, b.x + b.w), clamp(y, b.y, b.y + b.h)];
}
async function editImage(o, rect) {
  if (
    /^data:image\/(gif|apng|webp)/i.test(library.assets[o.asset]?.url) &&
    !Object.hasOwn(artwork, o.asset) &&
    !confirm(
      "This edit creates a still PNG. If your image is animated, only one frame will remain on this page. The original stays in your library. Continue?",
    )
  )
    return;
  let image = new Image();
  image.src = src(o.asset);
  try {
    await image.decode();
    if (selected() !== o || playing) return;
    let canvas = document.createElement("canvas"),
      ctx = canvas.getContext("2d"),
      b = imageBounds(o);
    let r = rect || b,
      rx = image.naturalWidth / b.w,
      ry = image.naturalHeight / b.h;
    let factor = Math.min(1, 3072 / Math.max(r.w * rx, r.h * ry));
    canvas.width = Math.max(1, Math.round(r.w * rx * factor));
    canvas.height = Math.max(1, Math.round(r.h * ry * factor));
    ctx.drawImage(
      image,
      (r.x - b.x) * rx,
      (r.y - b.y) * ry,
      r.w * rx,
      r.h * ry,
      0,
      0,
      canvas.width,
      canvas.height,
    );
    if (!rect) {
      let w = canvas.width,
        h = canvas.height,
        p = ctx.getImageData(0, 0, w, h),
        d = p.data,
        queue = new Uint32Array(w * h),
        visited = new Uint8Array(w * h),
        count = 0,
        changed = 0;
      function push(i) {
        if (visited[i]) return;
        visited[i] = 1;
        let k = i * 4;
        if (d[k + 3] && Math.min(d[k], d[k + 1], d[k + 2]) < 235) return;
        if (d[k + 3]) changed++;
        d[k + 3] = 0;
        queue[count++] = i;
      }
      for (let x = 0; x < w; x++) {
        push(x);
        push((h - 1) * w + x);
      }
      for (let y = 0; y < h; y++) {
        push(y * w);
        push(y * w + w - 1);
      }
      for (let n = 0; n < count; n++) {
        let i = queue[n];
        if (i % w) push(i - 1);
        if (i % w < w - 1) push(i + 1);
        if (i >= w) push(i - w);
        if (i < w * (h - 1)) push(i + w);
      }
      if (!changed || changed === w * h)
        return toast("No separate white background found.");
      ctx.putImageData(p, 0, 0);
    }
    let id = uid();
    library.assets[id] = {
      link: library.assets[o.asset]?.link,
      creator: library.assets[o.asset]?.creator,
      license: library.assets[o.asset]?.license,
      name: o.name + (rect ? " crop" : " cutout"),
      url: canvas.toDataURL(),
      ratio: canvas.width / canvas.height,
    };
    cropping = null;
    commit(() => {
      o.asset = id;
      if (rect) Object.assign(o, rect);
    });
  } catch {
    toast("Could not process this image. Try PNG or JPEG.");
  }
}
function designAction(k, v, o) {
  let list = selection();
  switch (k) {
    case "fitText":
      if (o?.text != null && !o.locked) commit(() => fitTextBox(o));
      break;
    case "group":
      commit(() => {
        let id = uid();
        list.forEach((a) => (a.group = id));
      });
      break;
    case "ungroup":
      commit(() => list.forEach((a) => delete a.group));
      break;
    case "align":
      commit(() => alignObjects(v));
      break;
    case "format":
      commit(() => {
        o[v] = !(o[v] ?? v === "bold");
        removeOverrides(o, v);
        reflowType(o);
      });
      break;
    case "replace":
      replacing = o;
      $("#upload").click();
      break;
    case "crop":
      beginCrop(o);
      break;
    case "applyCrop":
      if (cropping?.rect?.w > 3 && cropping.rect.h > 3)
        editImage(o, cropping.rect);
      else toast("Draw a crop box first.");
      break;
    case "cancelCrop":
      cropping = null;
      render();
      break;
    case "removeWhite":
      editImage(o);
      break;
    case "size":
      resizePage(
        ...(v === "custom"
          ? [+$("#pw").value, +$("#ph").value]
          : v.split("x").map(Number)),
      );
      break;
    case "zoom":
      magnification =
        v === "fit"
          ? 1
          : clamp(magnification + (v === "in" ? 0.25 : -0.25), 0.25, 4);
      $(".workspaceTools").outerHTML = tools();
      workspaceLayout();
      fit();
      break;
    case "settings":
      sel = null;
      extra = [];
      right = "Design";
      render();
      break;
    case "lock":
      commit(() => {
        let lock = !list.some((a) => a.locked);
        list.forEach((a) => (a.locked = lock));
      });
      break;
    case "duplicate":
      if (list.length) commit(() => copySet(list));
      break;
    case "delete":
      if (list.length && !list.some((a) => a.locked))
        commit(() => {
          for (let a of list) {
            sel = a.id;
            remove();
          }
          extra = [];
        });
      break;
    default:
      return false;
  }
  return true;
}
document.addEventListener("contextmenu", (e) => {
  if (playing || bgDraft || cropping || picking || !e.target.closest(".area article"))
    return;
  e.preventDefault();
  $(".popMenu")?.remove();
  let o = find(e.target.closest(".obj")?.dataset.id);
  if (!o || !selection().includes(o)) selectMany(members(o));
  render();
  let el = document.createElement("div");
  el.className = "popMenu";
  el.innerHTML = !o
    ? (page().bg ? btn("bgEdit", "Images", "Adjust background") : "") +
      btn("settings", "Settings2", "Page settings") +
      btn("dupPage", "Copy", "Duplicate page")
    : extra.length
      ? groupTools()
      : btn("tab:Design", "Settings2", "Design") +
        (!o.locked ? btn("measure", "Scaling", "Size & position") : "") +
        styleButtons(o) +
        (picture(o) && !o.locked
          ? btn("swapImage", "Replace", "Replace picture")
          : "") +
        btn("raiseOne", "ArrowUp", "Move forward") +
        btn("lowerOne", "ArrowDown", "Move backward") +
        btn("front", "ArrowUp", "Bring to front") +
        btn("behind", "ArrowDown", "Send to back") +
        btn("lock", "Lock", o.locked ? "Unlock" : "Lock") +
        btn("duplicate", "Copy", "Duplicate") +
        btn("delete", "Trash2", "Delete", "", "", o.locked);
  document.body.append(el);
  el.style.left = Math.min(e.clientX, innerWidth - el.offsetWidth - 8) + "px";
  el.style.top = Math.min(e.clientY, innerHeight - el.offsetHeight - 8) + "px";
});
document.addEventListener("pointerdown", (e) => {
  if (!e.target.closest(".popMenu")) $(".popMenu")?.remove();
});
document.addEventListener("click", () => $(".popMenu")?.remove());
