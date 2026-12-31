const artSeries = {
  paper: "Paper cut",
  sticker: "Stickers",
  coloring: "Coloring",
};
let activeSeries = "paper",
  frameMode = "add";
const collectionName = (k) =>
  k
    .slice(k.indexOf("-") + 1)
    .replaceAll("-", " ")
    .replace(/^./, (c) => c.toUpperCase());
function artShelf() {
  const cards = Object.keys(collectionArt).filter(
    (k) =>
      k.startsWith(activeSeries + "-") &&
      collectionName(k).toLowerCase().includes(search.trim().toLowerCase()),
  );
  return (
    cards.map(savedTile).join("") ||
    '<p class="wide">No matches in this set.</p>'
  );
}
function graphicsPanel() {
  return panel(
    "Graphics",
    '<div class="seriesRow">' +
      Object.entries(artSeries)
        .map(
          ([k, n]) =>
            `<button data-act="series:${k}" aria-pressed="${k === activeSeries}">${img(src(k + "-fox"))}${n}</button>`,
        )
        .join("") +
      "</div>" +
      imageSearch() +
      '<p>Click to add or drag into a frame.</p><div class="grid" id="seriesCards">' +
      artShelf() +
      "</div>",
  );
}
function changeSeries(o) {
  if (!Object.hasOwn(collectionArt, o.asset)) return "";
  const suffix=o.asset.slice(o.asset.indexOf("-"));
  const styles=Object.entries(artSeries).filter(([k])=>Object.hasOwn(collectionArt,k+suffix));
  if(styles.length<2)return "";
  return (
    '<h3>Picture style</h3><div class="seriesRow">' +
    styles.map(([k, n]) => {
        const id = k + suffix;
        return `<button data-act="switchArt:${id}" aria-pressed="${o.asset === id}">${img(src(id))}${n}</button>`;
      })
      .join("") +
    "</div>"
  );
}
const cutShapes = {
  Circle: '<circle cx="50" cy="50" r="50"/>',
  Rounded: '<rect width="100" height="100" rx="16"/>',
  Arch: '<path d="M0 100V50a50 50 0 0 1 100 0V100Z"/>',
  Heart:
    '<path d="M50 98C40 88 0 61 0 29C0 1 31 -11 50 15C69 -11 100 1 100 29C100 61 60 88 50 98Z"/>',
  Star: '<polygon points="50,0 64,32 100,37 73,62 81,99 50,81 19,99 27,62 0,37 36,32"/>',
  Snapshot: '<rect width="100" height="100"/>',
  Hexagon: '<polygon points="25,0 75,0 100,50 75,100 25,100 0,50"/>',
  Diamond: '<polygon points="50,0 100,50 50,100 0,50"/>',
  Flower:
    '<path d="M35 13Q50 -12 65 13Q94 6 87 35Q112 50 87 65Q94 94 65 87Q50 112 35 87Q6 94 13 65Q-12 50 13 35Q6 6 35 13Z"/>',
  Cloud:
    '<path d="M22 88C-5 88 -8 51 14 46C9 19 35 5 52 21C67 0 98 20 91 47C109 62 98 88 79 88Z"/>',
  Ticket:
    '<path d="M0 0H100V37A13 13 0 0 0 100 63V100H0V63A13 13 0 0 0 0 37Z"/>',
  Organic: '<path d="M37 3C69 -11 104 22 99 57S52 108 23 95S-13 22 37 3Z"/>',
};
const svgURI = (body) =>
  "data:image/svg+xml;base64," +
  btoa(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" preserveAspectRatio="none">' +
      body +
      "</svg>",
  );
const meadowSample = svgURI(
  '<rect width="100" height="100" fill="#abe1ff"/><circle fill="#fff3ad" cx="64" cy="32" r="12"/><path fill="white" d="M12 39Q11 31 20 31C22 16 39 18 40 31Q50 30 51 39Z"/><path fill="#5bb4aa" d="M0 65Q60 30 100 74V100H0Z"/><path fill="#2c9088" d="M0 81Q65 92 100 53V100H0Z"/><path fill="#9bdb78" d="M0 62Q32 63 100 100H0Z"/>',
);
function validMask(k) {
  return Object.hasOwn(cutShapes, k) || /^[A-Z0-9]$/.test(k) || k === "Drawn";
}
function maskCSS(k, points) {
  let body = cutShapes[k];
  if (/^[A-Z0-9]$/.test(k))
    body =
      '<text x="50" y="86" text-anchor="middle" font-family="Arial Black,Arial,sans-serif" font-weight="900" font-size="102" textLength="91" lengthAdjust="spacingAndGlyphs">' +
      k +
      "</text>";
  if (k === "Drawn")
    body =
      '<polygon points="' +
      points.map(([x, y]) => Number(x) + "," + Number(y)).join(" ") +
      '"/>';
  return "mask:url(" + svgURI(body) + ") center / 100% 100% no-repeat;";
}
function adjustCSS(o) {
  return (
    "filter:brightness(" +
    (o.light ?? 100) +
    "%) contrast(" +
    (o.contrast ?? 100) +
    "%) saturate(" +
    (o.saturation ?? 100) +
    "%) blur(" +
    (o.softness || 0) +
    "px);transform:scaleY(" +
    (o.verticalFlip ? -1 : 1) +
    ");"
  );
}
function cropGeometry(o) {
  const ratio =
    savedLessons.pack?.assets[o.asset]?.ratio || library.assets[o.asset]?.ratio || (o.asset === "Meadow" ? 16 / 9 : 1);
  const boxRatio = (o.w / o.h) * (o.mask === "Snapshot" ? 0.9 / 0.76 : 1);
  const z = o.photoZoom || 1;
  let w = Math.max(1, ratio / boxRatio) * z,
    h = Math.max(1, boxRatio / ratio) * z;
  if (o.photoFit) {
    w = Math.min(1, ratio / boxRatio) * z;
    h = Math.min(1, boxRatio / ratio) * z;
  }
  return {
    w,
    h,
    x: (1 - w) * (o.photoX ?? 0.5),
    y: (1 - h) * (o.photoY ?? 0.5),
  };
}
function photoArt(o) {
  if(!o.mask&&Array.isArray(o.inset)&&o.inset.some(Number)) {
    const [l,t,r,b]=o.inset.map(n=>clamp(Math.abs(+n||0),0,.92));
    const w=100/Math.max(.1,1-l-r),h=100/Math.max(.1,1-t-b);
    return '<div class="art" style="position:relative;overflow:hidden"><img draggable="false" alt="" src="'+esc(src(o.asset))+'" style="position:absolute;object-fit:fill;left:'+(-l*w)+'%;top:'+(-t*h)+'%;width:'+w+'%;height:'+h+'%;'+adjustCSS(o)+'"></div>';
  }
  if (!o.mask) {
    if (
      o.light == null &&
      o.contrast == null &&
      o.saturation == null &&
      !o.softness &&
      !o.verticalFlip
    )
      return img(src(o.asset), o.stretch ? "art stretched" : "art");
    return `<img class="art ${o.stretch ? "stretched" : ""}" draggable="false" alt="" style="${adjustCSS(o)}" src="${esc(src(o.asset))}">`;
  }
  const photo = src(o.asset),
    g = cropGeometry(o);
  const style = photo
    ? `left:${g.x * 100}%;top:${g.y * 100}%;width:${g.w * 100}%;height:${g.h * 100}%;${adjustCSS(o)}`
    : "inset:0;width:100%;height:100%;";
  return `<div class="art maskArt ${o.mask === "Snapshot" ? "instantPrint" : ""}"><div class="maskWindow" style="${maskCSS(o.mask, o.maskPoints)}${o.frameFill ? "background-color:" + hex(o.frameColor, "#d5eefc") + ";" : ""}"><img draggable="false" alt="" style="${style}" src="${esc(photo || meadowSample)}"></div></div>`;
}
function frameTile(k) {
  return `<button data-act="frameShape:${k}" class="frameTile" title="${k}"><span class="${k === "Snapshot" ? "printTile" : ""}"><img draggable="false" src="${meadowSample}" alt="" style="${maskCSS(k)}"></span>${k}</button>`;
}
function canFrame(o) {
  return (
    o && !o.locked && !extra.length && !o.scratch && (picture(o) || o.mask)
  );
}
function framesPanel() {
  const choose = canFrame(selected());
  return panel(
    "Frames",
    (choose
      ? '<div class="pair">' +
        btn(
          "maskMode:add",
          null,
          "Add new",
          frameMode === "add" ? "primary" : "outline",
        ) +
        btn(
          "maskMode:apply",
          null,
          "Apply",
          frameMode === "apply" ? "primary" : "outline",
        ) +
        "</div>"
      : "") +
      "<p>" +
      (choose && frameMode === "apply"
        ? "Choose a shape for the selected picture."
        : "Choose a frame, then drag in a picture or use Choose picture.") +
      "</p>" +
      '<div class="grid maskGrid">' +
      Object.keys(cutShapes).map(frameTile).join("") +
      "</div>" +
      btn("drawMask", "Pencil", "Draw a frame", "outline") +
      '<h3>Letters & numbers</h3><div class="maskLetters">' +
      [..."ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789"].map(frameTile).join("") +
      "</div>",
  );
}
function putFrame(k, points) {
  const o = selected();
  if (canFrame(o) && frameMode === "apply") {
    commit(() => {
      o.mask = k;
      o.maskPoints = points;
      o.keepRatio = false;
      right = "Design";
      resetPhoto(o);
    });
  } else {
    let size = Math.min(W(), H(), 270);
    add(
      piece(k + " frame", (W() - size) / 2, (H() - size) / 2, size, size, {
        asset: "",
        mask: k,
        maskPoints: points,
        keepRatio: false,
      }),
    );
  }
}
function resetPhoto(o) {
  for (let k of ["photoX", "photoY", "photoZoom", "photoFit"]) delete o[k];
}
function fillFrame(o, k) {
  if (!o?.mask || o.locked || playing || find(o.id) !== o || !src(k)) return;
  used(k);
  commit(() => {
    o.asset = k;
    o.name = labelFor(k);
    resetPhoto(o);
    sel = o.id;
    extra = [];
    right = "Design";
  });
}
function frameInspector(o) {
  const filled = !!src(o.asset);
  return (
    (filled ? btn("movePhoto", "Move", "Reposition picture", "primary") : "") +
    btn(
      "swapImage",
      "Images",
      filled ? "Replace picture" : "Choose picture",
      filled ? "outline" : "primary",
    ) +
    btn("applyMask", "Shapes", "Change frame", "outline") +
    check("frameFill", "Frame background", o) +
    (o.frameFill ? swatch(o, "frameColor", "Frame color", "#d5eefc") : "") +
    (filled
      ? '<div class="pair">' +
        btn("emptyMask", null, "Empty frame", "outline") +
        btn("unmask", null, "Unframe", "outline") +
        "</div>"
      : "<p>Drag a picture from Graphics, Images, Uploads or Finder onto the frame.</p>")
  );
}
function frameEditor(o) {
  const draft = copy(o);
  editDialog(
    "Reposition picture",
    '<p>Drag inside the frame to position your picture.</p><div class="photoStage"><div id="cropPreview"></div></div><div class="pair">' +
      btn("fitPhoto", null, "Fit whole picture", "outline") +
      btn("centerPhoto", null, "Reset", "outline") +
      '</div><label>Zoom<input id="photoZoom" type="range" min="1" max="5" step=".01"></label><div class="pair">' +
      btn("dismiss", null, "Cancel", "outline") +
      btn("savePhoto", "Check", "Done", "primary") +
      "</div>",
  );
  const box = $("#cropPreview"),
    z = $("#photoZoom");
  box.style.aspectRatio = o.w + "/" + o.h;
  box.style.width = "min(96%," + (42 * o.w) / o.h + "vh)";
  function paint() {
    box.innerHTML = photoArt(draft);
    z.value = draft.photoZoom || 1;
    $("[data-act=fitPhoto]").textContent = draft.photoFit
      ? "Fill frame"
      : "Fit whole picture";
  }
  paint();
  z.oninput = () => {
    draft.photoZoom = +z.value;
    paint();
  };
  $("[data-act=centerPhoto]").onclick = () => {
    resetPhoto(draft);
    paint();
  };
  $("[data-act=fitPhoto]").onclick = () => {
    draft.photoFit = !draft.photoFit;
    draft.photoZoom = 1;
    draft.photoX = draft.photoY = 0.5;
    paint();
  };
  let drag;
  box.onpointerdown = (e) => {
    box.setPointerCapture(e.pointerId);
    drag = {
      x: e.clientX,
      y: e.clientY,
      u: draft.photoX ?? 0.5,
      v: draft.photoY ?? 0.5,
    };
    e.preventDefault();
  };
  box.onpointermove = (e) => {
    if (!drag) return;
    let r = box.querySelector(".maskWindow").getBoundingClientRect(),
      g = cropGeometry(draft);
    if (Math.abs(1 - g.w) > 0.001)
      draft.photoX = clamp(
        drag.u + (e.clientX - drag.x) / (r.width * (1 - g.w)),
        0,
        1,
      );
    if (Math.abs(1 - g.h) > 0.001)
      draft.photoY = clamp(
        drag.v + (e.clientY - drag.y) / (r.height * (1 - g.h)),
        0,
        1,
      );
    paint();
  };
  box.onpointerup = box.onpointercancel = () => (drag = null);
  $("[data-act=savePhoto]").onclick = () => {
    dialog.close();
    commit(() => {
      resetPhoto(o);
      Object.assign(o, draft);
    });
  };
}
function sketchFrame() {
  editDialog(
    "Draw a frame",
    '<p>Draw a closed outline. Release to see its shape or draw again.</p><canvas id="maskSketch" width="500" height="500"></canvas><div class="pair">' +
      btn("dismiss", null, "Cancel", "outline") +
      btn("useSketch", "Check", "Use frame", "primary", "", true) +
      "</div>",
  );
  const c = $("#maskSketch"),
    ctx = c.getContext("2d"),
    apply = $("[data-act=useSketch]");
  let pts = [],
    drawing = false;
  c.onpointerdown = (e) => {
    drawing = true;
    pts = [];
    c.setPointerCapture(e.pointerId);
    ctx.clearRect(0, 0, 500, 500);
    ctx.beginPath();
    ctx.strokeStyle = "#7542df";
    ctx.lineWidth = 4;
    c.onpointermove(e);
  };
  c.onpointermove = (e) => {
    if (!drawing || pts.length > 3000) return;
    let r = c.getBoundingClientRect(),
      x = clamp(((e.clientX - r.left) / r.width) * 100, 0, 100),
      y = clamp(((e.clientY - r.top) / r.height) * 100, 0, 100);
    pts.push([+x.toFixed(2), +y.toFixed(2)]);
    ctx.lineTo(x * 5, y * 5);
    ctx.stroke();
  };
  c.onpointerup = c.onpointercancel = () => {
    drawing = false;
    ctx.closePath();
    ctx.fillStyle = "#c5b4fa";
    ctx.fill();
    apply.disabled =
      pts.length < 3 ||
      Math.abs(
        pts.reduce((a, [x, y], i) => {
          let next = pts[(i + 1) % pts.length];
          return a + x * next[1] - y * next[0];
        }, 0),
      ) < 60;
  };
  apply.onclick = () => {
    for (let i = 0; i < 2; i++) {
      let v = pts.map((p) => p[i]),
        min = Math.min(...v),
        max = Math.max(...v);
      for (let p of pts) p[i] = ((p[i] - min) * 100) / (max - min);
    }
    dialog.close();
    putFrame("Drawn", pts);
  };
}
const adjustLimits = {
  light: [0, 200, 100],
  contrast: [0, 200, 100],
  saturation: [0, 250, 100],
  softness: [0, 12, 0],
};
function adjustmentPanel(o) {
  return (
    btn("cutStudio", "Pencil", "Edit image", "primary") +
    '<details class="adjustments" ' +
    (Object.keys(adjustLimits).some((k) => o[k] != null) ? "open" : "") +
    '><summary>Adjust image</summary><div class="stack">' +
    Object.entries(adjustLimits)
      .map(([k, limits], i) =>
        range(
          o,
          k,
          ["Brightness", "Contrast", "Saturation", "Blur"][i],
          ...limits,
        ),
      )
      .join("") +
    check("verticalFlip", "Flip vertically", o) +
    btn("resetAdjust", null, "Reset adjustments", "outline") +
    "</div></details>"
  );
}
function validatePhoto(o) {
  if (o.mask) {
    if (typeof o.mask !== "string" || !validMask(o.mask)) throw Error();
    if (
      o.mask === "Drawn" &&
      (!Array.isArray(o.maskPoints) ||
        o.maskPoints.length < 3 ||
        o.maskPoints.length > 3001 ||
        o.maskPoints.some(
          (pair) =>
            !Array.isArray(pair) ||
            pair.length !== 2 ||
            pair.some((v) => !Number.isFinite(v) || v < 0 || v > 100.001),
        ))
    )
      throw Error();
  }
  for (let [k, [min, max]] of Object.entries({
    ...adjustLimits,
    photoZoom: [1, 5],
    photoX: [0, 1],
    photoY: [0, 1],
  }))
    if (o[k] != null && (!Number.isFinite(o[k]) || o[k] < min || o[k] > max))
      throw Error();
}
function photoAction(k, v, o) {
  switch (k) {
    case "series":
      activeSeries = v;
      search = "";
      render();
      $(".left").scrollTop = 0;
      break;
    case "switchArt":
      if (Object.hasOwn(collectionArt, v))
        commit(() => {
          o.asset = v;
          o.name = labelFor(v);
          used(v);
        });
      break;
    case "maskMode":
      frameMode = v;
      render();
      break;
    case "frameShape":
      putFrame(v);
      break;
    case "drawMask":
      sketchFrame();
      break;
    case "movePhoto":
      frameEditor(o);
      break;
    case "applyMask":
      left = "Frames";
      frameMode = "apply";
      render();
      $(".left").scrollTop = 0;
      break;
    case "unmask":
      commit(() => {
        delete o.frameFill;
        delete o.frameColor;
        delete o.mask;
        delete o.maskPoints;
        delete o.keepRatio;
        delete o.stretch;
        resetPhoto(o);
      });
      break;
    case "emptyMask":
      commit(() => {
        o.asset = "";
        o.name = o.mask + " frame";
        resetPhoto(o);
      });
      break;
    case "resetAdjust":
      commit(() => {
        for (let k of [...Object.keys(adjustLimits), "verticalFlip"])
          delete o[k];
      });
      break;
    case "cutStudio":
      cutStudio(o);
      break;
    case "organizeMany":
      organizeMany();
      break;
    default:
      return false;
  }
  return true;
}
function dropFrame(e) {
  const a = find(e.target.closest(".area .obj")?.dataset.id);
  return !playing && a?.mask && !a.locked ? a : null;
}
function highlightDrop(e) {
  document
    .querySelectorAll(".dropReady")
    .forEach((n) => n.classList.remove("dropReady"));
  if (e.type !== "dragover" || dialog.open) return;
  const a = dropFrame(e);
  if (a) node(a).classList.add("dropReady");
}
document.addEventListener("dragend", highlightDrop);
document.addEventListener("dragleave", highlightDrop);
function organizeMany() {
  let list = uploadKeys().reverse(),
    chosen = new Set(),
    visible = [];
  dialog.innerHTML = `<div class="stack" id="bulkImages"><div class="spread"><h2>Organize uploads</h2>${btn("dismiss", "X", "", "", "Close")}</div><div class="pair"><input type="search" id="bulkQuery" placeholder="Find uploads">${btn("bulkAll", null, "Select results", "outline")}${btn("bulkNone", null, "Clear")}</div><div id="bulkGrid"></div><strong id="bulkCount"></strong><div class="pair">${folderSelect("bulkFolder", "", "No folder")}${btn("bulkMove", "FolderOpen", "Move", "primary")}</div>${inlineFolder("bulkFolder")}<div class="pair"><select id="bulkTopic"><option value="">No category</option>${topics.map((t) => "<option>" + esc(t.label) + "</option>").join("")}</select>${btn("bulkAssign", null, "Set category", "outline")}</div><div class="pair">${btn("bulkFav", "Heart", "Favorite", "outline")}${btn("bulkTrash", "Trash2", "Move to Trash", "danger")}</div></div>`;
  dialog.showModal();
  function update() {
    $("#bulkCount").textContent = chosen.size + " selected";
    for (let button of dialog.querySelectorAll("[data-bulk]"))
      button.setAttribute("aria-pressed", chosen.has(button.dataset.bulk));
    for (let k of ["bulkMove", "bulkTrash", "bulkFav", "bulkAssign"])
      $("[data-act=" + k + "]").disabled = !chosen.size;
  }
  function paint() {
    visible = list.filter((k) =>
      labelFor(k)
        .toLowerCase()
        .includes($("#bulkQuery").value.trim().toLowerCase()),
    );
    $("#bulkGrid").innerHTML =
      visible
        .map(
          (k) =>
            `<button data-bulk="${k}">${img(src(k))}<span>${esc(labelFor(k))}</span></button>`,
        )
        .join("") || "<p>No matching uploads.</p>";
    update();
  }
  $("#bulkQuery").oninput = paint;
  $("#bulkImages").onclick = (e) => {
    let b = e.target.closest("button");
    if (!b) return;
    let id = b.dataset.bulk,
      k = b.dataset.act;
    if (id) chosen.has(id) ? chosen.delete(id) : chosen.add(id);
    else if (k === "bulkAll") visible.forEach((k) => chosen.add(k));
    else if (k === "bulkNone") chosen.clear();
    else if (["bulkTrash", "bulkMove", "bulkFav", "bulkAssign"].includes(k)) {
      for (let key of chosen) {
        if (k === "bulkTrash") library.trash[key] = Date.now();
        if (k === "bulkMove") library.filing[key] = $("#bulkFolder").value;
        if (k === "bulkAssign")
          library.assets[key].topic = $("#bulkTopic").value;
        if (k === "bulkFav" && !library.favorites.includes(key))
          library.favorites.unshift(key);
      }
      persist();
      dialog.close();
      render();
      toast(
        chosen.size +
          (k === "bulkTrash" ? " moved to Trash" : " uploads updated"),
      );
      return;
    } else return;
    update();
  };
  paint();
}
