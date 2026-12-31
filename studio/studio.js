const $ = (s) => document.querySelector(s),
  main = $("main"),
  head = $("header"),
  dialog = $("dialog"),
  uid = () => crypto.randomUUID(),
  copy = structuredClone,
  esc = (x) =>
    String(x ?? "")
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll('"', "&quot;"),
  clamp = (x, a, b) => Math.max(a, Math.min(x, b));
const icon = (k) =>
  k
    ? '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round">' +
      icons[k] +
      "</svg>"
    : "";
// Set while someone moves around with the keyboard, so focus can follow them.
let keyboardUser = false;
document.addEventListener("keydown", (e) => {
  if (["Tab", "Enter", " "].includes(e.key)) keyboardUser = true;
}, true);
document.addEventListener("pointerdown", () => (keyboardUser = false), true);
const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const btn = (key, i, label = "", cls = "", title = "", disabled = false) =>
  `<button data-act="${esc(key)}" class="${cls}" title="${esc(title || label || key)}" ${!label && title ? 'aria-label="' + esc(title) + '"' : ""} ${disabled ? "disabled" : ""}>${icon(i)}${esc(label)}</button>`;
const img = (url, cls = "mini") =>
  `<img class="${cls}" alt="" draggable="false" src="${esc(url)}">`;
let drawing = false,
  path = [],
  db,
  library,
  project,
  idx = 0,
  sel,
  left = simpleStudio?"":"Images",
  right = simpleStudio?"":"Interact",
  previewOrigin = null,
  playing = false,
  live,
  historyStack = [],
  future = [],
  clip,
  hold,
  timer,
  scale = 1,
  search = "",
  version = 0,
  saveLabel = "Saved",
  picking = false;
// An open window covers the page, so messages move inside it.
const toastBox = document.getElementById("toast");
function toast(msg, editorOnly = false) {
  toastBox.dataset.editorOnly = String(editorOnly);
  const home = document.querySelector("dialog[open]") || document.body;
  if (toastBox.parentNode !== home) home.append(toastBox);
  toastBox.textContent = msg;
  clearTimeout(timer);
  timer = setTimeout(
    () => (toastBox.textContent = ""),
    Math.max(2800, msg.length * 60),
  );
}
const page = () => (playing ? live : project).pages[idx],
  find = (id) => page().items.find((o) => o.id === id),
  selected = () => find(sel);
const piece = (name, x, y, w, h = w, extra = {}) => ({
  id: uid(),
  name,
  x,
  y,
  w,
  h,
  asset: name,
  ...extra,
});
const blank = () => ({ bg: "", color: "#ffffff", items: [] });
function duplicatePage(p) {
  const duplicate = copy(p);
  delete duplicate.linkId; // Incoming links continue to point to the original.
  return duplicate;
}
const navigationAction = (type) =>
  ["Go to page", "Next page", "Open website"].includes(type);
function websiteAddress(value) {
  if (typeof value !== "string" || value.length > 2048) return null;
  const text = value.trim();
  if (!/^https:\/\//i.test(text) || /[\u0000-\u0020\u007f\\]/.test(text)) return null;
  try {
    const url = new URL(text);
    return url.protocol === "https:" && url.hostname && !url.username && !url.password &&
      url.href.length <= 2048 ? url : null;
  } catch {
    return null;
  }
}
function websiteDestination(o) {
  return '<label>Website address<input data-field="websiteUrl" type="url" ' +
    'maxlength="2048" autocomplete="off" spellcheck="false" placeholder="https://example.org" value="' +
    esc(o.websiteUrl || "") + '"></label>' +
    '<p>Opens separately in Preview or Present. Requires internet.</p>';
}
const linkedPageIndex = (pages, id) =>
  id ? pages.findIndex((p) => p.linkId === id) : -1;
function pageDestination(o) {
  const pages = project.pages, i = linkedPageIndex(pages, o.pageTarget);
  const missing = o.pageTarget && i < 0;
  return '<label>Destination page' +
    options("pageTarget", [
      ["", missing ? "Missing page — choose another…" : "Choose a page…"],
      ...pages.flatMap((p, n) => n === idx ? [] : [[String(n), pageName(p, n)]]),
    ], i < 0 ? "" : String(i), "Destination page") + "</label>" +
    (missing ? '<p role="status">The linked page was removed. Choose another destination.</p>' :
      pages.length < 2 ? "<p>Add another page to link to it.</p>" : "");
}
const fresh = () => ({
  id: uid(),
  name: "Untitled activity",
  pages: [blank()],
});
function demo() {
  let basket = piece("Basket", 622, 211, 308, 308, { locked: true }),
    star = piece("Gold star", 727, 100, 132, 132, {
      hidden: true,
      anim: "Bounce",
    }),
    apple = piece("Red apple", 302, 222, 139, 139, {
      drag: true,
      target: basket.id,
      snap: true,
      back: true,
      chime: true,
      reveal: star.id,
    });
  let title = piece("Heading", 331, 36, 602, 100, {
    text: "Pick an apple!",
    size: 65,
    color: "#174522",
    locked: true,
  });
  return {
    id: uid(),
    name: "Apple picking",
    pages: [
      {
        bg: "Meadow",
        items: [
          title,
          basket,
          star,
          piece("Green apple", 94, 181, 115, 115, { drag: true }),
          piece("Red apple", 193, 77, 103, 103, {
            click: "Toggle",
            to: star.id,
          }),
          apple,
        ],
      },
    ],
  };
}
window.addEventListener("beforeunload", (e) => {
  // Begin the outstanding transaction before pagehide, while the revision
  // check can still run. Never bypass another window's changes on close.
  finishSaving();
  if (saveLabel === "Saving…" || saveLabel.startsWith("Save failed") || (diskState === "ok" && diskQueued)) {
    e.preventDefault();
    e.returnValue = true;
  }
});
function snapshot() {
  return { p: copy(project), idx, sel, extra: [...extra] };
}
function remember() {
  historyStack.push(snapshot());
  if (historyStack.length > 55) historyStack.shift();
  future = [];
}
function commit(fn) {
  askForStorage();
  remember();
  fn();
  persist();
  render();
}
function undo(a, b) {
  if (!a.length) return;
  b.push(snapshot());
  let s = a.pop();
  Object.assign(project, s.p);
  extra = s.extra;
  idx = s.idx;
  sel = s.sel;
  persist();
  render();
}
function openProject(p) {
  if (!draws(p)) {
    const fixed = repaired(p);
    if (!fixed) return toast("“" + p?.name + "” is damaged and could not be opened.");
    toast("“" + p.name + "” was damaged. This is a repaired copy.");
    p = fixed;
  }
  showSide(p.pages[0].items.length ? "right" : "left");
  picking = false;
  panelMemory.clear();
  main.dataset.panel = "";
  shelf = "all";
  category = "";
  limit = 16;
  extra = [];
  magnification = 1;
  left = simpleStudio?"":"Images";
  search = "";
  right = simpleStudio?"":"Interact";
  if (!library.projects.includes(p)) library.projects.push(p);
  project = p;
  library.desks[p.id] ??= {
    versions: [],
    folder: library.projectFolders.find((f) => f.id === homeView)?.id,
  };
  library.desks[p.id].used = Date.now();
  library.current = p.id;
  idx = 0;
  sel = page().items.findLast((item) => !item.editHidden)?.id;
  historyStack = [];
  future = [];
  dialog.close();
  render();
  persist();
}
function src(k) {
  if (Object.hasOwn(sceneImages, k)) return sceneImages[k];
  if (Object.hasOwn(collectionArt, k)) return collectionArt[k];
  if (Object.hasOwn(clipart, k)) return clipUrl(k);
  if (Object.hasOwn(artwork, k)) return artwork[k];
  const url = savedLessons.pack?.assets[k]?.url || library.assets[k]?.url || "";
  return url.length < 20000 ? url : shortUrl(k, url);
}
// Large pictures are shown through a short address, so redrawing the editor
// does not copy the whole picture each time. The saved data is not changed.
const shortUrls = new Map();
function shortUrl(k, url) {
  const known = shortUrls.get(k);
  if (known?.url === url) return known.short;
  if (known) URL.revokeObjectURL(known.short);
  try {
    const [, type, data] = url.match(/^data:([^;,]+);base64,(.*)$/s),
      bytes = Uint8Array.from(atob(data), (c) => c.charCodeAt(0)),
      short = URL.createObjectURL(new Blob([bytes], { type }));
    shortUrls.set(k, { url, short });
    return short;
  } catch {
    return url;
  }
}
function art(o, mini = false) {
  if (o.site) return siteArt(o, mini);
  if(o.school || o.slice!=null || o.cardPicture) { const special=lessonTools.art(o); if(special)return special; }
  let special = widgetArt(o);
  if (special) return special;
  if (playing && o.step && o.sequence?.[o.step-1]) return photoArt({...o,asset:o.sequence[o.step-1]});
  if (playing && changedPictures.has(o) && src(o.afterAsset))
    return photoArt({ ...o, asset: o.afterAsset });
  if (o.text != null) return textArt(o);
  if (o.shape) return shapeArt(o);
  return photoArt(o);
}
function pos(o) {
  return `left:${o.x}px;top:${o.y}px;width:${o.w}px;height:${o.h}px`;
}
function resizeHandles(o) {
  const corner = '<div class="handle" title="Resize proportionally"></div>';
  if (
    linked(o) ||
    (!o.shape && o.text == null && !picture(o) && !o.mask && !o.site)
  )
    return corner;
  return (
    corner +
    ["left", "right", "top", "bottom"]
      .map(
        (edge) =>
          `<div class="edgeGrip" data-edge="${edge}" title="Adjust ${edge === "left" || edge === "right" ? "width" : "height"}"></div>`,
      )
      .join("")
  );
}
// What a piece is called and whether the keyboard can reach it.
const describe = (o) =>
  String(o.alt || o.layerName || o.text || o.name || "Piece") +
  (o.widget === "unlock" && playing ? (openedLocks.has(o) ? ", open" : ", closed") : "");
const boardHot = o => (o.school&&!["time","month","countdown","group"].includes(o.school)) || o.boardAction || o.sequence?.length || hasEvent(o,"Double tap") || hasEvent(o,"Long press");
const usable = (o) =>
  lookOf(o) !== "Disabled" &&
  !!(
    o.drag || boardHot(o) ||
    pictureChangeCanTap(o) ||
    hasEvent(o, "Click") ||
    o.click ||
    o.tapPlay ||
    o.tapEffect ||
    o.clickSound ||
    o.widget ||
    o.scratch
  );
function spoken(o) {
  const name = ' aria-label="' + esc(describe(o)) + '"';
  if (!playing) return 'tabindex="0" role="button"' + name;
  if (o.site) return "";
  if (usable(o)) return 'tabindex="0" role="button"' + name;
  if (o.text != null) return "";
  return o.alt || o.zone === "drop" ? 'role="img"' + name : 'aria-hidden="true"';
}
function scene(p, zoom = 1, mini = false) {
  let s = mini ? null : selected();
  return `<article ${mini ? 'aria-hidden="true"' : 'role="group" aria-label="' + esc(p.pageName || "Page") + '"'} style="width:${W(p)}px;height:${H(p)}px;transform:scale(${zoom});background-color:${p.color || "white"};${bgCSS(p)}">${p.items
    .map((o) => {
      let chosen = !mini && !playing && (o === s || extra.includes(o.id));
      const quizStyle = o.quizAnswer === "dim" ? 'data-quiz-answer="dim"'
        : o.quizAnswer === "plain" ? 'data-quiz-answer="plain"' : "";
      return `<div ${mini ? "" : 'data-id="' + o.id + '" ' + spoken(o)} ${quizStyle} data-look="${lookOf(o)}" class="obj ${o.hover && o.hand ? "hand" : ""} ${o.zone === "drop" ? "dropOnly" : ""} ${chosen ? "chosen" : ""} ${o.locked ? "locked" : ""} ${o.drag ? "grab" : ""} ${boardHot(o) || pictureChangeCanTap(o) || hasEvent(o, "Click") || o.tapPlay || o.click || o.clickSound || o.scratch || o.widget ? "hot" : ""}" style="${pos(o)};${o.editHidden && !playing && !mini ? "display:none;" : ""}${o.hidden ? (playing ? "display:none" : "opacity:.36") : ""}">${playing ? '<div class="overLayer"><div class="tapLayer">' : ""}<div class="baseMotion" style="width:100%;height:100%;filter:${effects(o)};transform:rotate(${o.angle || 0}deg) scaleX(${o.flip ? -1 : 1});opacity:${o.opacity ?? 1}">${art(o, mini)}</div>${playing ? "</div></div>" : ""}${chosen && !extra.length && !o.locked ? resizeHandles(o) : ""}</div>`;
    })
    .join(
      "",
    )}${connectionLines(s)}</article>`;
}
const thumb = (p, w) =>
  `<div class="frame" style="height:${Math.min(w * 0.7, (w * H(p)) / W(p))}px;width:${Math.min(w, (w * 0.7 * W(p)) / H(p))}px">${scene(p, Math.min(w / W(p), (w * 0.7) / H(p)), true)}</div>`;
const tabs = {
  Projects: "FolderOpen",
  ...(savedLessons.enabled() ? { Lessons:"FolderOpen", Create:"WandSparkles" } : {}),
  Images: "Images",
  Elements: "Shapes",
  Graphics: "Palette",
  Frames: "Scaling",
  Text: "Type",
  Uploads: "Upload",
  Activities: "Sparkles",
  Embed: "CodeXml",
  YouTube: "MonitorPlay",
  Media: "Music",
  Layers: "Layers",
};
function panel(title, content, side = "left") {
  return `<aside class="stack ${side}"><div class="spread"><h2>${title}</h2>${btn("close" + side, "X", "", "", "Close panel")}</div>${simpleStudio&&side==="left"?studioBack():""}${content}</aside>`;
}
function sidebar() {
  if(simpleStudio && ["designShelf","mediaShelf","classShelf"].includes(left))return studioShelf();
  if (left === "Graphics") return graphicsPanel();
  if (left === "Frames") return framesPanel();
  if (left === "Embed" || left === "YouTube") return linkPanel();
  if (left === "Activities") return playShelf();
  if (left === "Media") return mediaPanel();
  if (!left) return "";
  if (left === "Layers") return layerPanel();
  if (left === "Text")
    return panel(
      left,
      btn("text", "Plus", "Add heading", "primary") +
        btn("body", "Type", "Add text", "outline") +
        "<p>Double-click text to type on the canvas. Highlight letters or words to format them.</p>",
    );
  if (left === "Elements")
    return panel(
      left,
      topicBar(imageSearch()) +
        (category
          ? ""
          : '<div class="elementShapes stack"><h3>Shapes</h3><div class="grid">' +
            Object.keys(shapes)
              .map((k) => btn("shape:" + k, shapes[k], k, "tile shapeTile"))
              .join("") +
            "</div></div>") +
        '<h3>Illustrations</h3><div id="results" class="stack"><div class="grid" id="tiles">' +
        tiles() +
        "</div></div>",
    );
  return imagePanel();
}
const check = (key, label, o) =>
  `<label><input type="checkbox" data-field="${key}" ${o[key] ? "checked" : ""}>${label}</label>`;
const options = (key, items, val, label = key) =>
  `<select aria-label="${label}" data-field="${key}">${items.map(([k, v]) => `<option value="${esc(k)}" ${k === val ? "selected" : ""}>${esc(v)}</option>`).join("")}</select>`;
const targets = (key, o, empty) =>
  options(
    key,
    [
      ["", empty],
      ...page()
        .items.filter((x) => x !== o)
        .map((x) => [x.id, readable(x)]),
    ],
    o[key],
  );
function inspector(o) {
  if (!right) return "";
  if (extra.length && o) return groupPanel();
  if (!o)
    return panel(
      "Page",
      btn("linkMap", "MousePointerClick", "Page connections", "outline") +
      btn("scenes", "Images", "Choose background", "outline") +
      (page().bg
        ? btn("bgEdit", "Images", "Adjust background", "primary")
        : "") +
        transitionMenu() +
        pageTools() +
        `<label>Background <input type="color" data-page value="${page().color || "#ffffff"}"></label>` +
        colorTools(null) +
        btn("clearbg", "X", "Clear background", "outline") +
        btn("dupPage", "Copy", "Duplicate page", "outline") +
        btn(
          "delPage",
          "Trash2",
          "Delete page",
          "outline",
          "",
          project.pages.length < 2,
        ),
      "right",
    );
  let body = `<div class="row">${src(o.asset) ? img(src(o.asset)) : icon(o.mask ? "Scaling" : shapes[o.shape] || "Type")}<strong>${esc(o.layerName || o.name)}</strong></div><hr>`;
  if (right === "Interact") {
    if(simpleStudio) body+=btn("previewMode","Play","Try it","primary");
    if(simpleStudio && !o.widget && !o.school && !o.scratch && !o.zone && !o.site)
      body+=btn("tapSetup","MousePointerClick","Tap to reveal or animate…","outline");
    const advancedStart=body.length;
    body += btn("linkMap", "MousePointerClick", "Page connections", "outline");
    if (o.widget === "unlock")
      return panel(
        right, body + unlockControls(o) + btn("saveKit", "Heart", "Save activity", "outline"), "right",
      );
    if (canChangePicture(o)) body += changePictureControls(o);
    if (o.zone !== "drop" && !o.scratch && !o.site) body += rulePanel(o);
    if (o.widget || o.zone || o.scratch) body += widgetControls(o);
    const advanced = simpleStudio && !o.widget && !o.zone && !o.scratch && !o.site ? body.slice(advancedStart) : "";
    if(advanced)body=body.slice(0,advancedStart);
    if (!o.zone && !o.scratch) body += check("drag", simpleStudio?"Drag this piece":"Draggable", o);
    if (o.drag) {
      body +=
        (simpleStudio?"<h3>Drop it on</h3>":"<h3>Drop target</h3>") +
        targets("target", o, "Anywhere • free movement") +
        btn(
          "choose",
          "MousePointerClick",
          picking === "drop" ? "Click a target on canvas" : "Choose on canvas",
          "outline",
        );
      body += check("infinite", "Drag unlimited copies", o);
      let t = find(o.target);
      if (t)
        body +=
          moreDrops(o) +
          '<div class="targetResult">' + ruleThumb(o) + icon("ArrowRight") + ruleThumb(t) + '</div>' +
          '<details class="dropChoices"><summary>Drop feedback</summary><div class="stack"><h3>Correct drop</h3>' +
          check("snap", "Snap into place", o) +
          sounds("dropSound", o.dropSound || (o.chime ? "ding" : ""), "Correct-drop sound") +
          targets("reveal", o, "Reveal an object…") +
          correctSettings(o) +
          "<h3>Missed drop</h3>" +
          check("back", "Return to start", o) +
          check("missShake", "Shake on miss", o) +
          targets("missReveal", o, "Reveal a hint…") + "</div></details>";
    }
    if(advanced)body+='<details class="dropChoices"><summary>Rules, picture changes & connections</summary><div class="stack">'+advanced+'</div></details>';
    if (!o.scratch && o.zone !== "drop") {
      body +=
        "<hr><h3>When clicked</h3>" +
        options(
          "click",
          ["", ...actionTypes].map((x) => [x, x || "Choose an action…"]),
          o.click,
        );
      if (o.click === "Go to page") body += pageDestination(o);
      else if (o.click === "Open website") body += websiteDestination(o);
      else if (o.click && !navigationAction(o.click) && !["Celebrate", "Chime"].includes(o.click))
        body += targets("to", o, "This object");
      body += clickControls(o);
      body += sounds("clickSound", o.clickSound, "Tap sound");
      for (let [i, a] of (o.actions || []).entries()) {
        body +=
          '<div class="spread"><h3>Also</h3>' +
          btn("removeAction:" + i, "X", "", "", "Remove action") +
          "</div>" +
          options(
            "action-" + i,
            actionTypes.filter((x) => !navigationAction(x)).map((x) => [x, x]),
            a.type,
          );
        if (!["Chime", "Celebrate"].includes(a.type))
          body += options(
            "dest-" + i,
            [
              ["", "This object"],
              ...page()
                .items.filter((x) => x !== o)
                .map((x) => [x.id, readable(x)]),
            ],
            a.to,
          );
      }
      if (o.click && !navigationAction(o.click))
        body += btn("addAction", "Plus", "Add action", "outline");
    }
    body += boardControls(o);
    if (o.zone !== "drop") body += hoverControls(o);
    if (!o.widget && !o.zone && !o.scratch) body += widgetControls(o);
    body +=
      check("hidden", "Hidden at start", o) +
      "<p>Hidden objects appear faded while editing.</p>" +
      behaviorTools(o);
  } else if (right === "Animate") {
    body += motionPanel(o);
  } else {
    body +=
      o.text != null
        ? `<textarea data-field="text">${esc(o.text)}</textarea><label>Size<input type="number" min="8" max="220" data-field="size" value="${o.size}"></label>`
        : "";
    if (o.text == null)
      body +=
        '<label>Description for screen readers<input data-field="alt" maxlength="300" placeholder="' +
        esc(o.layerName || o.name) +
        '" value="' +
        esc(o.alt || "") +
        '"></label>';
    if (!o.locked)
      body += btn("measure", "Scaling", "Size & position", "outline");
    if (o.site)
      body +=
        '<textarea aria-label="Embed address" id="changeSite">' +
        esc(o.site) +
        "</textarea>" +
        btn("updateSite", "Link", "Update link", "outline") +
        "<p>Use Preview or Present to load this content.</p>";
    if (o.text != null) {
      if (!o.locked)
        body +=
          btn("typeHere", "Pencil", "Edit on canvas", "primary") +
          "<p>Select words on the canvas to style them.</p>";
      body += btn("fontBook", "Type", "Browse fonts", "outline");
    }
    if (o.text != null && !o.locked)
      body += btn(
        "fitText",
        "Maximize",
        "Fit box to text",
        "outline",
        "Trim empty space without changing font size",
      );
    if (!o.locked && o.mask) body += frameInspector(o);
    if (!o.locked && picture(o) && !o.scratch) {
      body += changeSeries(o) + adjustmentPanel(o);
      if (!o.mask)
        body += btn("applyMask", "Shapes", "Frame picture", "outline");
    }
    body += designTools(o);
    if (!o.locked && picture(o) && !o.mask)
      body += btn("swapImage", "Replace", "Replace from library", "outline");
    body += '<div class="pair">' + styleButtons(o) + "</div>";
    if (o.color)
      body +=
        `<label>Color<input data-field="color" type="color" value="${o.color}"></label>` +
        colorTools(o);
    body +=
      `<label>Rotation<input type="range" min="-180" max="180" data-field="angle" value="${o.angle || 0}"></label><label>Opacity<input type="range" min=".05" max="1" step=".05" data-field="opacity" value="${o.opacity ?? 1}"></label>` +
      btn("flip", "FlipHorizontal", "Flip", "outline") +
      btn("front", "ArrowUp", "Bring to front", "outline") +
      btn("behind", "ArrowDown", "Send to back", "outline") +
      (src(o.asset) && !o.mask
        ? btn("keepGraphic", "Heart", "Save styled image", "outline") +
          btn("bg", "Images", "Set as background", "outline")
        : "");
  }
  if(right==="Design" && o.text!=null && !o.locked) body +=
    btn("face:cardPicture","Images",o.cardPicture?"Change card picture":"Add card picture","outline")+
    (o.cardPicture?btn("removeCardPicture","X","Remove card picture","outline"):"");
  if (right === "Design" && !o.locked) body += "<hr>" + alignPanel();
  return panel(right, body, "right");
}
function switchMode(active) {
  hoverEnd(false);
  stopKitSounds();
  if (active === Boolean(previewOrigin)) return;
  clearHolds();
  if (active) {
    if (!kitMuted) armKitAudio();
    previewOrigin = {
      idx,
      sel,
      extra: [...extra],
      x: $(".area").scrollLeft,
      y: $(".area").scrollTop,
    };
    live = copy(project);
    playing = true;
    playPage();
  } else {
    const { x, y } = previewOrigin;
    ({ idx, sel, extra } = previewOrigin);
    playing = false;
    previewOrigin = live = null;
    render();
    $(".area").scrollTo(x, y);
  }
}
// Redrawing replaces the button in use. Put the focus back on its new copy.
function focusKey() {
  const el = document.activeElement;
  if (!keyboardUser || !el || el === document.body || dialog.contains(el))
    return "";
  if (el.id) return "#" + CSS.escape(el.id);
  for (let k of ["act", "field", "id"])
    if (el.dataset[k])
      return "[data-" + k + '="' + CSS.escape(el.dataset[k]) + '"]';
  return "";
}
function render() {
  const key = focusKey();
  draw();
  if (!key || document.activeElement !== document.body) return;
  const el =
    document.querySelector(key + ":not([disabled])") ||
    (selected() && node(selected()));
  el?.focus({ preventScroll: true });
}
// The iPad preview keeps its canvas attached during ordinary editor taps.
const touchPreview = !!document.querySelector('meta[name="magic-kit-preview"]') &&
  matchMedia("(pointer: coarse)").matches;
let drawnEditorPage;
function revealPageThumbnail() {
  const card = $(".page.active");
  if (!card) return;
  if (!touchPreview) {
    card.scrollIntoView({ block: "nearest", inline: "nearest" });
    return;
  }
  // Only scroll the thumbnail strip, not the whole browser viewport.
  const strip = card.parentElement;
  const view = strip.getBoundingClientRect(), tab = card.getBoundingClientRect();
  if (tab.left < view.left) strip.scrollLeft += tab.left - view.left;
  else if (tab.right > view.right) strip.scrollLeft += tab.right - view.right;
}
function patchTouchScene(current, next) {
  const before = [...current.children].filter((n) => n.matches(".obj"));
  const after = [...next.children].filter((n) => n.matches(".obj"));
  next.style.transform = current.style.transform;
  // When artwork, order or background changes, render the new scene normally.
  // Cosmetic selection and tool changes don't need to detach the images at all.
  if (current.style.cssText !== next.style.cssText ||
      before.length !== after.length ||
      !before.every((n, i) => n.dataset.id === after[i].dataset.id &&
        n.firstElementChild?.isEqualNode(after[i].firstElementChild))) {
    current.replaceWith(next);
    return;
  }
  current.setAttribute("aria-label", next.getAttribute("aria-label"));
  for (const [i, node] of before.entries()) {
    const updated = after[i];
    for (const { name } of [...node.attributes])
      if (!updated.hasAttribute(name)) node.removeAttribute(name);
    for (const { name, value } of [...updated.attributes])
      if (node.getAttribute(name) !== value) node.setAttribute(name, value);
    const oldHandles = [...node.children].slice(1);
    const newHandles = [...updated.children].slice(1);
    if (oldHandles.length !== newHandles.length ||
        !oldHandles.every((handle, j) => handle.isEqualNode(newHandles[j]))) {
      oldHandles.forEach((handle) => handle.remove());
      node.append(...newHandles);
    }
  }
  for (const child of [...current.children])
    if (!child.matches(".obj")) child.remove();
  current.append(...[...next.children].filter((n) => !n.matches(".obj")));
}
function touchEditorMarkup(html, pageKey) {
  const section = main.querySelector(":scope > section");
  const area = section?.querySelector(":scope > .area");
  if (!touchPreview || !area || !pageKey || drawnEditorPage !== pageKey) {
    main.innerHTML = html;
    drawnEditorPage = touchPreview ? pageKey : undefined;
    return null;
  }
  const scroll = [area.scrollLeft, area.scrollTop];
  const template = document.createElement("template");
  template.innerHTML = html;
  const updated = template.content.querySelector("section");
  const nextArea = updated.querySelector(".area");
  patchTouchScene(area.querySelector("article"), nextArea.querySelector("article"));
  // Replace tool controls and panels in place, leaving the canvas attached.
  for (const n of [...section.children]) if (n !== area) n.remove();
  for (const n of [...updated.children]) {
    if (n === nextArea) continue;
    if (n.compareDocumentPosition(nextArea) & Node.DOCUMENT_POSITION_FOLLOWING)
      section.insertBefore(n, area);
    else section.append(n);
  }
  for (const n of [...main.children]) if (n !== section) n.remove();
  for (const n of [...template.content.children]) {
    if (n === updated) continue;
    if (n.compareDocumentPosition(updated) & Node.DOCUMENT_POSITION_FOLLOWING)
      main.insertBefore(n, section);
    else main.append(n);
  }
  return scroll;
}
function draw() {
  document.body.classList.toggle("studio",simpleStudio);
  clearSequencePreview();
  if (writing) finishWriting();
  if (!playing && !selected()) extra = [];
  const preview = Boolean(previewOrigin);
  const toggle = $("#mode") || document.createElement("div");
  if (!toggle.id) {
    toggle.id = "mode";
    toggle.setAttribute("role", "group");
    toggle.setAttribute("aria-label", "Canvas mode");
    toggle.innerHTML =
      btn("editMode", "Pencil", "Edit") + btn("previewMode", "Eye", "Preview");
  }
  toggle.classList.toggle("live", preview);
  toggle.firstChild.setAttribute("aria-pressed", String(!preview));
  toggle.lastChild.setAttribute("aria-pressed", String(preview));
  if (preview) {
    drawnEditorPage=undefined;
    main.className = "previewing";
    $(".workspaceTools").inert = true;
    document
      .querySelectorAll(
        "nav,aside,header > :not(#mode),section footer [data-act=Layers],section footer [data-act=addPage],section footer [data-act=pageOverview]",
      )
      .forEach((n) => (n.inert = true));
    $(".area .frame").innerHTML = scene(page());
    $(".bar").innerHTML =
      btn("reset", "RotateCcw", "Replay page") +
      soundMuteButton() + "<span>Try clicks and dragging</span>";
    document
      .querySelectorAll(".page")
      .forEach((n, i) => n.classList.toggle("active", i === idx));
    revealPageThumbnail();
    fit();
    return;
  }
  const disclosures = [...document.querySelectorAll(".right details")].map(
    (d) => [d.querySelector("summary")?.textContent, d.open],
  );
  let o = selected(),
    scroll = +$(".right")?.dataset.top || $(".right")?.scrollTop || 0,
    ls = +$(".left")?.dataset.top || $(".left")?.scrollTop || 0;
  head.style.display = playing ? "none" : "flex";
  if (main.classList.contains("previewing")) {
    head.querySelectorAll("[inert]").forEach((n) => (n.inert = false));
  } else {
    head.innerHTML = `<strong class="center">${icon("Sparkles")}<span>Magic Class Kit</span></strong>${btn("Projects", "FolderOpen", "File")}${btn("findTools", "Search", "", "", "Find a tool (/)")}${btn("undo", "Undo2", "", "", "Undo", !historyStack.length)}${btn("redo", "Redo2", "", "", "Redo", !future.length)}<input id="title" value="${esc(project.name)}" aria-label="Project name"><small id="status" role="status">${saveLabel}</small>${btn("exportOptions", "Download", "Export")}${btn("sendLesson", "Upload", "Send lesson", "", "Send an editable lesson copy")}${btn("play", "Play", "Present", "white")}`;
    if(simpleStudio){
      head.querySelector('[data-act="Projects"]').remove();
      head.querySelector('[data-act="sendLesson"]').outerHTML=btn("moreStudio","Ellipsis","","","More tools");
      head.insertBefore(toggle,head.querySelector('[data-act="play"]'));
    }else head.insertBefore(toggle, head.querySelector("[data-act=exportOptions]"));
  }
  let area =
    '<div class="area"><div class="frame">' + scene(page()) + "</div></div>";
  main.className = playing ? "player" : "";
  let retainedScroll;
  if (playing) {
    drawnEditorPage=undefined;
    main.innerHTML =
      area +
      "<footer>" +
      btn("prev", "ChevronLeft", "", "", "Previous page", !idx) +
      lessonNavigation() +
      btn(
        "next",
        "ChevronRight",
        "",
        "",
        "Next page",
        idx === live.pages.length - 1,
      ) +
      (simpleStudio && lesson && !sharedActivity ? btn("tool:pen","PenLine","Pen")+btn("tool:cover","SquareDashed","Cover")+btn("tool:fold","Ellipsis","Tools") : "")+
      turnControls() +
      btn("reset", "RotateCcw", simpleStudio?"Reset":"Reset page") +
      btn("full", "Maximize", "Full screen") + soundMuteButton() + (lessonTools.trial?"":savedLessons.controls()) +
      (sharedActivity ? "" : btn("exit", "X", lessonTools.trial?"Back to builder":savedLessons.active ? "Save & exit" : fromProjects ? "Projects" : "Edit")) +
      "</footer>";
  } else {
    let bar = o
      ? ["Design", "Animate", "Interact"]
          .map((k, i) =>
            btn(
              "tab:" + k,
              ["Settings2", "WandSparkles", "MousePointerClick"][i],
              simpleStudio && k==="Design" ? (o.text!=null?"Edit text":o.shape?"Edit shape":src(o.asset)?"Edit picture":"Edit object") : k,
              right === k ? "active" : "",
            ),
          )
          .join("") +
        btn(
          "lock",
          o.locked ? "Lock" : "LockOpen",
          "",
          "",
          o.locked ? "Unlock" : "Lock",
        ) +
        btn("duplicate", "Copy", "", "", "Duplicate") +
        btn("delete", "Trash2", "", "", "Delete", o.locked)
      : btn("settings", "Settings2", "Page settings") +
        btn("text", "Type", "Add text") +
        btn("dupPage", "Copy", "Duplicate page");
    if (extra.length && o) bar = (simpleStudio?btn("tab:Design","Settings2","Selection"):"")+groupTools();
    if (cropping)
      bar =
        btn("cancelCrop", null, "Cancel", "outline") +
        btn("applyCrop", "Check", "Apply crop", "primary");
    main.classList.toggle("cropping", !!cropping);
    const strip = [...document.querySelectorAll(".pageStrip .page")];
    retainedScroll = touchEditorMarkup(
      "<nav>" +
      (simpleStudio ? studioNav() : Object.entries(tabs)
        .map(([k, i]) => btn(k, i, k, left === k ? "active" : ""))
        .join("")) +
      "</nav>" +
      sidebar() +
      '<section><div class="bar">' +
      bar +
      "</div>" +
      area +
      tools() +
      "<footer>" +
      (simpleStudio?btn("Layers","Layers","Layers","outline"):"")+
      btn(
        "pageOverview",
        "Grid2X2",
        "Pages",
        "outline",
        "View and reorder pages",
      ) +
      '<div class="pageStrip"></div>' +
      btn("addPage", "Plus", "", "outline", "Add page") +
      "</footer></section>" +
      inspector(o),
      (bgDraft || cropping || drawing || picking || editingPath) ? null : project.id + "/" + idx);
    fillStrip(strip);
    if (cropping)
      document
        .querySelectorAll("nav,aside,footer,.workspaceTools,header")
        .forEach((el) => (el.inert = true));
    else head.inert = false;
    if ($(".right")) {
      let id = [project.id, idx, sel, extra.length, right].join("/");
      if (main.dataset.panel === id)
        for (let d of document.querySelectorAll(".right details")) {
          const prior = disclosures.find(
            ([t]) => t === d.querySelector("summary")?.textContent,
          );
          if (prior) d.open = prior[1];
        }
      $(".right").scrollTop = main.dataset.panel === id ? scroll : 0;
      main.dataset.panel = id;
      panelJump();
    }
    if ($(".left")) $(".left").scrollTop = ls;
    workspaceLayout();
    revealPageThumbnail();
  }
  if (bgDraft) showBgEditor();
  if (picking && !playing) connectionUI();
  fit();
  if(retainedScroll) $(".area").scrollTo(...retainedScroll);
  initTiles();
  initHoverTiles();
}
// Page pictures that did not change are moved over instead of drawn again.
const drawnAs = new WeakMap();
function fillStrip(old) {
  const spare = new Map();
  for (let el of old) {
    const key = drawnAs.get(el);
    if (key) spare.set(key, [...(spare.get(key) || []), el]);
  }
  $(".pageStrip").append(
    ...project.pages.map((p, i) => {
      const html = thumb(p, 96);
      let el = spare.get(html)?.shift();
      if (!el) {
        el = document.createElement("button");
        el.innerHTML = html + "<b></b>";
        drawnAs.set(el, html);
      }
      el.className = "page" + (idx === i ? " active" : "");
      el.title = pageName(p, i);
      el.setAttribute("aria-label", "Page " + (i + 1) + " · " + el.title);
      el.setAttribute("aria-current", idx === i ? "page" : "false");
      el.dataset.act = "page:" + i;
      el.lastChild.textContent = i + 1;
      return el;
    }),
  );
}
function fit() {
  let a = $(".area");
  if (!a) return;
  let pad = playing && !previewOrigin ? 0 : 32;
  scale = Math.max(
    0.05,
    Math.min((a.clientWidth - pad) / W(), (a.clientHeight - pad) / H()) *
      (playing ? 1 : magnification),
  );
  let f = a.firstChild;
  f.style.width = W() * scale + "px";
  f.style.height = H() * scale + "px";
  f.firstChild.style.transform = "scale(" + scale + ")";
  drawEditorTools();
  drawRouteOverlay();
}
window.onresize = fit;
function add(o) {
  commit(() => {
    extra = [];
    let r = Math.min(1, W() / o.w, H() / o.h);
    o.w *= r;
    o.h *= r;
    if (r < 1) scaleType(o, r);
    o.x = clamp(o.x, 0, W() - o.w);
    o.y = clamp(o.y, 0, H() - o.h);
    page().items.push(o);
    sel = o.id;
    right = "Design";
  });
}
function asset(k, x = W() / 2, y = H() / 2) {
  used(k);
  let a = library.assets[k],
    ratio = a?.ratio || (k === "Meadow" ? 16 / 9 : 1),
    w = Math.min(265, 195 * ratio),
    h = w / ratio;
  add(
    piece(
      labelFor(k),
      clamp(x - w / 2, 0, W() - w),
      clamp(y - h / 2, 0, H() - h),
      w,
      h,
      { asset: k, ...savedStyle(a) },
    ),
  );
}
function duplicate(o) {
  if (o) commit(() => copySet(Array.isArray(o) ? o : [o]));
}
function remove() {
  if (!selected() || selected().locked) return;
  page().items = page().items.filter((o) => o.id !== sel);
  for (let o of page().items) {
    if (o.to === sel) o.click = o.to = "";
    o.otherTargets = (o.otherTargets || []).filter((id) => id !== sel);
    if (o.target === sel) o.target = o.otherTargets.shift() || "";
    for (let key of ["counter", "missReveal", "reward", "unlockReveal", "changeReveal", ...hoverLinks])
      if (o[key] === sel) o[key] = "";
    if (o.reveal === sel) o.reveal = "";
    if (o.rules) o.rules = rulesOf(o).filter((r) => r.to !== sel);
    if (o.actions) o.actions = o.actions.filter((a) => a.to !== sel);
  }
  sel = null;
}
function playPage(prior, resuming=false) {
  hoverEnd(false);
  clearHolds();
  render();
  for (let o of page().items) if (o.scratch) coverScratch(o);
  mountLesson();
  reportDisplayPage();
  if (prior) pageTransition(prior);
  savedLessons.mark();
  if(resuming) return;
  for (let o of page().items) if (o.auto && !o.hidden) animate(o, false, true);
}
function displayPage(i) {
  if (i < 0 || i >= (playing ? live : project).pages.length) return;
  const prior = page();
  idx = i;
  sel = null;
  playing ? playPage(prior) : render();
}
function act(key) {
  let [k, v] = key.split(":"),
    o = selected(),
    p = page();
  if (picking) {
    if (k === "cancelConnect") finishConnection();
    return;
  }
  if(teachingAction(k,v))return;
  if(!playing && k==="tryDraft")return lessonTools.tryDraft();
  if(!playing && studioActions(k,v))return;
  if(!playing && (k==="Create"||k==="make"))return workshop.route(k==="Create"?"design":v);
  if (k === "Lessons" && !playing) return savedLessons.dispatch("open");
  if (k === "saved") return savedLessons.dispatch(v);
  if (k === "exit" && savedLessons.active) return savedLessons.dispatch("exit");
  if (!playing && ["tab", "settings", "bgEdit", "text", "body", "bg"].includes(k))
    showSide("right");
  if (
    (!playing && polishAction(k, v)) ||
    (!playing && ruleCommand(k, v, o)) ||
    (!playing && photoAction(k, v, o)) ||
    (!playing && typeAction(k, v, o)) ||
    (!playing && precisionAction(k, v, o)) ||
    teacherAction(k, v) ||
    webAction(k, v) ||
    (!playing && deskAction(k, v))
  )
    return;
  if (
    previewOrigin &&
    ![
      "muteSounds",
      "editMode",
      "previewMode",
      "exit",
      "reset",
      "page",
      "prev",
      "next",
    ].includes(k)
  )
    return;
  picking = false;
  if (k !== "draw") drawing = false;
  if (!playing && (backgroundCommand(k, v) || fileTools(k, v))) return;
  if (!playing && k === "overEffect") {
    commit(() => {
      o.overEffect = v;
      o.overPreset = null;
    });
    return;
  }
  if (!playing && motionAction(k, v, o)) return;
  if (!playing && activityCommand(k, v, o)) return;
  if (!playing && libraryAction(k, v)) return;
  if (!playing && designAction(k, v, o)) return;
  if (k in tabs && k !== "Projects") {
    openShelf(k);
    return;
  }
  switch (k) {
    case "driveSave":
      dialog.close();
      saveThroughFinder();
      break;
    case "driveOpen":
      dialog.close();
      $("#importer").click();
      break;
    case "driveArt":
      dialog.close();
      $("#upload").click();
      break;
    case "Projects":
      homeQuery = "";
      homeView = "recent";
      projects();
      break;
    case "dismiss":
      dialog.close();
      break;
    case "new":
      openProject(fresh());
      break;
    case "sample":
      openProject(demo());
      break;
    case "clone":
      openProject({
        ...copy(project),
        id: uid(),
        name: project.name + " copy",
      });
      break;
    case "open":
      if (homeView === "template") deskAction("copyDesk", v);
      else openProject(library.projects.find((p) => p.id === v));
      break;
    case "import":
      $("#importer").click();
      break;
    case "exportOptions":
      exportOptions();
      break;
    case "copyEmbed":
      copyEmbed();
      break;
    case "protectedPlayer":
      protectedPlayer();
      break;
    case "boardFile":
      savePlayer(true);
      break;
    case "playFile":
      savePlayer();
      break;
    case "savePicture":
      savePicture();
      break;
    case "printKit":
      printKit();
      break;
    case "sendLesson":
      sendLesson();
      break;
    case "export":
      dialog.close();
      backup();
      break;
    case "upload":
      $("#upload").click();
      break;
    case "web":
      window.open(
        "https://www.google.com/search?tbm=isch&q=" +
          encodeURIComponent(search),
        "_blank",
        "noopener",
      );
      break;
    case "closeleft":
      if(simpleStudio)right="";
      openShelf("");
      break;
    case "closeright":
      showSide("left");
      if(simpleStudio) left="";
      right = "";
      render();
      break;
    case "undo":
      undo(historyStack, future);
      break;
    case "redo":
      undo(future, historyStack);
      break;
    case "asset":
      if (
        selected()?.mask &&
        !selected().locked &&
        !selected().asset &&
        !extra.length
      )
        fillFrame(selected(), v);
      else asset(v);
      break;
    case "text":
    case "body":
      add(
        piece("Text", W() / 2 - 245, H() / 2 - 57, 490, 115, {
          text: k === "text" ? "Your heading" : "Type here",
          size: k === "text" ? 54 : 32,
          color: "#242338",
        }),
      );
      $('textarea[data-field="text"]').select();
      break;
    case "shape":
      add(
        piece(v, W() / 2 - 110, H() / 2 - 110, 220, 220, {
          shape: v,
          color: "#9675ee",
        }),
      );
      break;
    case "tab":
      if(simpleStudio && right===v && $(".right:not([hidden])")) {right="";left="";}
      else right = v;
      render();
      break;
    case "pick":
      extra = [];
      sel = v;
      right = right || "Design";
      render();
      break;
    case "flip":
      commit(() => (o.flip = !o.flip));
      break;
    case "front":
    case "behind":
      commit(() => {
        p.items.splice(p.items.indexOf(o), 1);
        p.items[k === "front" ? "push" : "unshift"](o);
      });
      break;
    case "bg":
      commit(() => {
        p.bg = o.asset;
        delete p.placement;
        right = "Design";
        o.locked = false;
        remove();
      });
      $(".right").scrollTop = 0;
      break;
    case "clearbg":
      commit(() => { p.bg = ""; delete p.placement; });
      break;
    case "page":
      displayPage(+v);
      break;
    case "addPage":
    case "dupPage":
      commit(() => {
        project.pages.splice(++idx, 0, k === "addPage" ? blank() : duplicatePage(p));
        sel = null;
      });
      break;
    case "delPage":
      if (project.pages.length > 1)
        commit(() => {
          project.pages.splice(idx, 1);
          idx = Math.max(0, idx - 1);
          sel = null;
        });
      break;
    case "addAction":
      commit(() => {
        o.actions ??= [];
        o.actions.push({ type: "Chime", to: "" });
      });
      break;
    case "removeAction":
      commit(() => o.actions.splice(+v, 1));
      break;
    case "draw":
      editingPath = false;
      drawing = !drawing;
      render();
      if (drawing) toast("Drag from the selected object to draw its route");
      break;
    case "choose":
      startConnection("drop");
      break;
    case "previewMode":
      switchMode(true);
      break;
    case "editMode":
      switchMode(false);
      break;
    case "play":
      startLesson();
      live = copy(project);
      playing = true;
      playPage();
      break;
    case "muteSounds":
      toggleKitMute();
      break;
    case "full":
      if (document.fullscreenElement) document.exitFullscreen();
      else document.documentElement.requestFullscreen?.();
      break;
    case "exit":
      if (sharedActivity) return;
      endLesson();
      hoverEnd(false);
      clearHolds();
      stopKitSounds();
      if (lessonTools.trial)return lessonTools.endTrial();
      if (previewOrigin) {
        switchMode(false);
        break;
      }
      if (document.fullscreenElement) document.exitFullscreen();
      playing = false;
      live = null;
      if (fromProjects) {
        ({ idx, sel, extra } = fromProjects);
        fromProjects = null;
        render();
        projects();
      } else render();
      break;
    case "reset":
      if (lesson) {
        lesson.pages.delete(idx);
        lesson.mode = "select";
      }
      stopKitSounds();
      live.pages[idx] = copy((lessonTools.trial || savedLessons.pack?.project || project).pages[idx]);
      playPage();
      break;
    case "prev":
      displayPage(idx - 1);
      break;
    case "next":
      displayPage(idx + 1);
      break;
  }
}
document.onclick = (e) => {
  let b = e.target.closest("[data-act]");
  if (b) act(b.dataset.act);
};
document.oninput = (e) => {
  if (lesson && e.target.id === "timerLength") {
    let t = lesson.clock;
    t.remaining = t.length = Math.round(
      60000 * clamp(+e.target.value, 0.05, 120),
    );
    clockTick();
    return;
  }
  const field = e.target.dataset.field;
  if (
    selected() &&
    !playing &&
    (e.target.type === "range" ||
      e.target.type === "color" ||
      field === "text") &&
    field
  ) {
    const o = {
      ...selected(),
      [field]: e.target.type === "range" ? +e.target.value : e.target.value,
    };
    if (field === "text") {
      o.text = selected().text;
      replaceWords(o, e.target.value);
    }
    const el = node(o)?.firstElementChild;
    if (el) {
      el.innerHTML = art(o);
      el.style.filter = effects(o);
      el.style.opacity = o.opacity ?? 1;
      el.style.transform =
        "rotate(" + (o.angle || 0) + "deg) scaleX(" + (o.flip ? -1 : 1) + ")";
    }
  }
  if (e.target.id === "search") {
    if (left === "Graphics") {
      search = e.target.value;
      $("#seriesCards").innerHTML = artShelf();
      return;
    }
    search = e.target.value;
    limit = 16;
    if (shelf !== "web") {
      refreshResults();
      $(".left").scrollTop = 0;
    }
  }
};
document.onchange = (e) => {
  if (motionChange(e.target)) return;
  if (e.target.id === "collection") {
    category = "";
    shelf = e.target.value || "all";
    limit = 16;
    search = "";
    render();
    return;
  }
  let el = e.target,
    key = el.dataset.field,
    o = selected();
  if (el.id === "title") {
    remember();
    project.name = el.value.trim() || "Untitled";
    persist();
    return;
  }
  if (el.hasAttribute("data-page"))
    commit(() => {
      page().color = el.value;
      trackColor(el.value);
    });
  if (!key || !o) return;
  if (key === "changeReveal") {
    if (playing || !canChangePicture(o) || !o.afterAsset) return;
    const reward = find(el.value);
    if (el.value && (!reward || reward === o)) return;
    commit(() => {
      if (reward) {
        o.changeReveal = reward.id;
        reward.hidden = true;
      } else delete o.changeReveal;
    });
    return;
  }
  if (key === "unlockReveal") {
    if (playing || o.widget !== "unlock") return;
    const reward = find(el.value);
    if (el.value && (!reward || reward === o)) return;
    commit(() => {
      if (reward) {
        o.unlockReveal = reward.id;
        reward.hidden = true;
      } else delete o.unlockReveal;
    });
    return;
  }
  if (key === "websiteUrl") {
    if (playing || o.click !== "Open website") return;
    const value = el.value.trim(), url = websiteAddress(value);
    if (value && !url) {
      el.value = o.websiteUrl || "";
      toast("Enter a valid address starting with https://.");
      return;
    }
    const next = url?.href || "";
    el.value = next;
    if (next !== (o.websiteUrl || "")) {
      remember();
      if (next) o.websiteUrl = next;
      else delete o.websiteUrl;
      $("[data-act=undo]").disabled = false;
      persist();
    }
    return;
  }
  if (key === "pageTarget") {
    if (playing || o.click !== "Go to page") return;
    const n = el.value === "" ? -1 : Number(el.value);
    const dest = n !== idx && project.pages[n];
    if (dest || n === -1) commit(() => {
      if (dest) o.pageTarget = dest.linkId ||= uid();
      else delete o.pageTarget;
    });
    return;
  }
  if (key === "zoneW" || key === "zoneH") {
    commit(() => {
      if (key === "zoneW") o.w = clamp(+el.value, 20, W() - o.x);
      else o.h = clamp(+el.value, 20, H() - o.y);
    });
    return;
  }
  if (key === "addTarget") {
    if (el.value)
      commit(() => (o.otherTargets = [...extraTargets(o), el.value]));
    return;
  }
  if (key === "alt") {
    remember();
    o.alt = el.value.trim();
    node(o)?.setAttribute("aria-label", describe(o));
    $("[data-act=undo]").disabled = false;
    persist();
    return;
  }
  if (["text", "size", "color", "angle", "opacity"].includes(key)) {
    remember();
    if (key === "text") replaceWords(o, el.value);
    else
      o[key] =
        key === "size"
          ? clamp(+el.value, 8, 220)
          : el.type === "range"
            ? +el.value
            : el.value;
    if (key === "color") trackColor(o.color);
    if (o.text != null && ["size", "text", "color"].includes(key)) {
      if (key !== "text") removeOverrides(o, key);
      reflowType(o);
    }
    $(".area .frame").innerHTML = scene(page(), scale);
    drawEditorTools();
    if (key === "color" && $(".paintRow"))
      $(".paintRow").outerHTML = colorTools(o);
    drawnAs.delete($(".page.active"));
    $(".page.active .frame").innerHTML = scene(
      page(),
      Math.min(96 / W(), 67.2 / H()),
      true,
    );
    $("[data-act=undo]").disabled = false;
    persist();
    return;
  }
  if (key.includes("-")) {
    let [kind, i] = key.split("-");
    commit(() => {
      let a = o.actions[i];
      if (kind === "action") a.type = el.value;
      else {
        a.to = el.value;
        if (a.type === "Reveal" && find(a.to)) find(a.to).hidden = true;
      }
    });
    return;
  }
  commit(() => {
    o[key] =
      el.type === "checkbox"
        ? el.checked
        : el.type === "range"
          ? +el.value
          : key === "size"
            ? clamp(+el.value, 8, 220)
            : el.value;
    if (
      o.text != null &&
      [
        "tight",
        "pad",
        "leading",
        "font",
        "spacing",
        "curve",
        "valign",
        "align",
        "labelFill",
      ].includes(key)
    ) {
      if (key === "font") removeOverrides(o, key);
      if (key === "tight" && o.tight) o.wrapWidth = o.w;
      reflowType(o);
    }
    configureHover(o, key, el.value);
    if (key === "dropSound") o.chime = false;
    if (key === "chime" && el.checked) o.dropSound = "";
    if (key === "target") {
      o.otherTargets = el.value ? extraTargets(o) : [];
      if (el.value) o.back = o.snap = true;
    }
    if (["reward", "missReveal"].includes(key) && find(el.value))
      find(el.value).hidden = true;
    if (key === "reveal" && find(el.value)) find(el.value).hidden = true;
    if (key === "to" && o.click === "Reveal" && find(el.value))
      find(el.value).hidden = true;
    if (key === "click" && el.value === "Flip" && !o.reverse)
      toast("Use Add back to choose the second picture");
    if (key === "click") {
      o.to = "";
      delete o.pageTarget;
      delete o.websiteUrl;
      if (!el.value || navigationAction(el.value)) o.actions = [];
    }
  });
};
const node = (o) => $('.area [data-id="' + o.id + '"]');
function show(o, hide = false, chain = []) {
  if (!o) return;
  o.hidden = hide;
  savedLessons.mark();
  if (hide) stopMotion(o);
  node(o).style.display = hide ? "none" : "";
  if (!hide && o.anim && (!o.tapPlay || o.auto)) animate(o, false, false, chain);
}
function interact(o) {
  if(o.school && lessonTools.tap(o))return;
  boardTap(o);
  if (o.widget === "unlock") return unlockPiece(o);
  tryPictureChange(o, "tap");
  if (o.tapPlay && tracks(o).length) animate(o);
  fireRules(o, "Click");
  if (o.tapEffect) feedback(o, "tap", o.tapEffect, o.tapPreset);
  chooseRandom(o);
  if (o.clickSound) playSound(o.clickSound);
  if (o.click === "Open website") {
    if (!playing) return;
    const url = websiteAddress(o.websiteUrl);
    if (!url) toast("No valid website is linked to this object.");
    else window.open(url.href, "_blank", "noopener,noreferrer");
    return;
  }
  if (o.click === "Go to page") {
    if (!playing) return;
    const i = linkedPageIndex(live.pages, o.pageTarget);
    if (i < 0) toast(o.pageTarget ? "The linked page is missing." : "No destination page is selected.");
    else if (i !== idx) displayPage(i);
    return;
  }
  for (let action of [{ type: o.click, to: o.to }, ...(o.actions || [])]) {
    if (action.type === "Next page") {
      act("next");
      break;
    }
    runAction({ ...o, click: action.type, to: action.to });
  }
}
function runAction(o, chain = []) {
  let t = find(o.to) || find(o.id);
  if (!t) return;
  switch (o.click) {
    case "Next picture":
      stepPicture(t);
      break;
    case "Flip":
      turn(t);
      break;
    case "Add one":
    case "Subtract one":
    case "Reset count":
      adjust(t, o.click, chain);
      break;
    case "Celebrate":
      celebrate();
      break;
    case "Reveal":
      show(t, false, chain);
      break;
    case "Hide":
      show(t, true);
      break;
    case "Toggle":
      show(t, !t.hidden, chain);
      break;
    case "Pause animation":
    case "Resume animation": {
      const pause = o.click === "Pause animation";
      const root = node(t)?.querySelector(".baseMotion");
      for (const motion of root?.getAnimations({ subtree: true }) || []) {
        if (motion.id !== "kit") continue;
        if (pause && motion.playState === "running") motion.pause();
        if (!pause && motion.playState === "paused") motion.play();
      }
      break;
    }
    case "Restart animation":
    case "Animate":
      animate(t, false, false, chain);
      break;
    case "Chime":
      ding();
      break;
    case "Next page":
      act("next");
  }
}
function point(e) {
  let r = $(".area article").getBoundingClientRect();
  return [(e.clientX - r.left) / scale, (e.clientY - r.top) / scale];
}
let lastTextTap = null;
function press(e) {
  if (
    (writing && writingTarget(e)) ||
    startTool(e) ||
    e.target.closest(".siteLive")
  )
    return;
  if (dialog.open) return;
  let a = e.target.closest(".area article");
  if (!a || e.button !== 0) return;
  if (bgDraft) {
    let [x, y] = point(e);
    bgDrag = { x, y, u: bgDraft.x, v: bgDraft.y };
    e.preventDefault();
    return;
  }
  if (document.activeElement?.matches("input,textarea,select"))
    document.activeElement.blur();
  const handle = e.target.closest(".routeOverlay [data-point]");
  if (handle && !playing && selected()) {
    e.preventDefault();
    stopMotion(selected());
    clearSequencePreview();
    a.setPointerCapture(e.pointerId);
    routeIndex = +handle.dataset.point;
    let [x, y] = point(e);
    hold = {
      adjust: true,
      anchor: routeIndex,
      stops: routeStops(selected()),
      x,
      y,
      o: selected(),
      before: copy(selected().path),
    };
    return;
  }
  let o = find(e.target.closest(".obj")?.dataset.id);
  if (!o && playing && e.pointerType === "touch") o = nearbyButton(e);
  if (drawing && selected() && !playing) {
    stopMotion(selected());
    path = [[0, 0]];
    let [x, y] = point(e);
    hold = { route: true, x, y, o: selected() };
    return;
  }
  if (!playing && picking) {
    e.preventDefault();
    if (o) finishConnection(o);
    return;
  }
  if (cropping) {
    let [x, y] = cropPoint(e);
    hold = { cut: true, x, y };
    return;
  }
  if (!e.target.closest(".edgeGrip,.handle") && beginSelect(e, o)) return;
  if (!o) {
    if (!playing) {
      sel = null;
      render();
    }
    return;
  }
  if (playing && lookOf(o) === "Disabled") return;
  if (playing && o.scratch) {
    e.preventDefault();
    hold = { o, scratch: true };
    scratchAt(e);
    return;
  }
  if (
    playing &&
    !o.drag &&
    !boardHot(o) &&
    !pictureChangeCanTap(o) &&
    !hasEvent(o, "Click") &&
    !o.click &&
    !o.tapPlay &&
    !o.tapEffect &&
    !o.clickSound &&
    !o.widget
  )
    return;
  e.preventDefault();
  if (!playing && o.text != null && !e.target.closest(".edgeGrip,.handle")) {
    if (
      e.detail === 2 ||
      (lastTextTap?.id === o.id &&
        performance.now() - lastTextTap.time < 400 &&
        Math.hypot(e.clientX - lastTextTap.x, e.clientY - lastTextTap.y) < 6)
    ) {
      lastTextTap = null;
      startWriting(o);
      return;
    }
    lastTextTap = {
      id: o.id,
      time: performance.now(),
      x: e.clientX,
      y: e.clientY,
    };
  }
  let resize = e.target.dataset.edge || e.target.classList.contains("handle");
  if (!playing && !selection().includes(o)) {
    sel = o.id;
    render();
  }
  if (!playing && o.locked) return;
  let [x, y] = point(e);
  hold = {
    o,
    x,
    y,
    started: performance.now(),
    orig: copy(o),
    resize,
    ...(!playing ? { set: copy(selection()), box: bounds(selection()) } : {}),
  };
}
function dragMove(e) {
  if (hold.o && playing && !node(hold.o)) {
    hold = null;
    return;
  }
  if (hold.scratch) {
    scratchAt(e);
    return;
  }
  let { o, x, y, orig, resize } = hold,
    [px, py] = point(e),
    dx = px - x,
    dy = py - y;
  if (hold.marquee || hold.cut) {
    boxMove(x, y, ...(hold.cut ? cropPoint(e) : [px, py]));
    return;
  }
  if (hold.adjust) {
    shiftRoute(e);
    return;
  }
  if (hold.route) {
    [dx, dy] = routeDelta(o, dx, dy);
    path.push([Math.round(dx), Math.round(dy)]);
    node(o).querySelector(".art").style.transform =
      "translate(" + dx + "px," + dy + "px)";
    return;
  }
  if (playing && !o.drag) return;
  if (!hold.moved) {
    const threshold = playing && hold.touch ? 9 / scale : 4;
    if (Math.hypot(dx, dy) < threshold) return;
    if (playing) hoverEnd(false);
    if (!playing) remember();
    if (playing && o.infinite) {
      const { x, y } = liveBox(o);
      o = duplicateLive();
      stopMotion(o);
      orig.x = x;
      orig.y = y;
    } else if (playing) takeMotion(o, orig);
    hold.moved = true;
    $(".quickTools")?.remove();
    node(o).style.zIndex = 50;
  }
  if (!playing && !resize) {
    moveSelection(dx, dy, e.altKey);
    return;
  }
  if (typeof resize === "string") {
    const right = orig.x + orig.w,
      bottom = orig.y + orig.h;
    if (resize === "left") {
      o.x = clamp(orig.x + dx, 0, right - 24);
      o.w = right - o.x;
    } else if (resize === "right") {
      o.w = clamp(orig.w + dx, 24, W() - orig.x);
    } else if (resize === "top") {
      o.y = clamp(orig.y + dy, 0, bottom - 24);
      o.h = bottom - o.y;
    } else {
      o.h = clamp(orig.h + dy, 24, H() - orig.y);
    }
    if (o.text != null) resizeTextBox(o, orig, resize);
    if (picture(o) && !o.mask) {
      o.stretch = true;
      node(o).querySelector("img")?.classList.add("stretched");
    }
  } else if (resize) {
    let r = clamp(
      1 + dx / orig.w,
      24 / orig.w,
      Math.min((W() - o.x) / orig.w, (H() - o.y) / orig.h),
    );
    o.w = orig.w * r;
    o.h = orig.h * r;
    if (o.text != null) {
      o.size = orig.size * r;
      o.tight = false;
      if (o.runs)
        o.runs.forEach((m, i) => {
          if (m.size) m.size = clamp(orig.runs[i].size * r, 8, 220);
        });
      if (o.pad) o.pad = Math.min(100, orig.pad * r);
    }
  } else {
    o.x = clamp(orig.x + dx, 0, W() - o.w);
    o.y = clamp(orig.y + dy, 0, H() - o.h);
  }
  if(playing) limitMove(o,orig);
  let n = node(o);
  n.style.cssText = pos(o) + ";z-index:50";
  if (playing && hold.touch && o.target) markLanding(hold, landing(o, e));
  if (o.mask && resize) n.querySelector(".baseMotion").innerHTML = photoArt(o);
  if (o.text != null && resize)
    n.querySelector(".baseMotion").innerHTML = textArt(o);
}
function release(e) {
  if (endTool(e)) return;
  if (bgDraft) {
    bgDrag = null;
    return;
  }
  if (hold?.scratch) {
    hold = null;
    return;
  }
  if (!hold) return;
  if (hold.marquee) return endBox();
  if (hold.cut) {
    cropping.rect = hold.rect;
    hold = null;
    return;
  }
  if (hold.adjust) {
    finishRouteDrag(hold, true);
    hold = null;
    render();
    return;
  }
  let { o, moved, orig, route, started } = hold;
  markLanding(hold, null);
  hold = null;
  if (route) {
    drawing = false;
    if (path.length > 1) {
      commit(() => {
        addTrack(o, "Path");
        o.path = path;
        delete pathTrack(o).stops;
        delete pathTrack(o).style;
        editingPath = false;
      });
      animate(o, true);
    } else render();
    return;
  }
  if (!playing) {
    if (moved) {
      persist();
      render();
    }
    return;
  }
  if (!moved) {
    if(hasEvent(o,"Long press") && performance.now()-started>=550) return fireRules(o,"Long press");
    interact(o);
    if (hovered && !node(o)?.matches(":hover")) hoverEnd();
    return;
  }
  finishDrop(o, orig, e);
}
document.ondblclick = (e) => {
  if (writing || playing || e.target.closest(".handle,.edgeGrip")) return;
  let o = find(e.target.closest(".area .obj")?.dataset.id);
  if (o?.mask && !o.locked) {
    if (src(o.asset)) frameEditor(o);
    else swapLibrary(o);
    return;
  }
  if (o?.text != null) startWriting(o);
};
// Each finger or mouse has its own drag, so several children can play at once.
// "hold" is the drag that the current event belongs to.
const holds = new Map();
function clearHolds() {
  holds.clear();
  hold = null;
}
function withHold(e, run) {
  const mine = holds.get(e.pointerId);
  hold = mine || null;
  try {
    run(e);
  } finally {
    // The page may have changed during the event, which drops every drag.
    if (hold) holds.set(e.pointerId, hold);
    else holds.delete(e.pointerId);
    hold = [...holds.values()].at(-1) || null;
  }
}
function putBack(h) {
  markLanding(h, null);
  const { o, orig, moved, scratch } = h;
  if (!moved || scratch) return;
  if (o.spawn && !orig.spawn) return discardClone(o);
  o.x = orig.x;
  o.y = orig.y;
  if (node(o)) node(o).style.cssText = pos(o) + (o.hidden ? ";display:none" : "");
}
document.onpointerdown = (e) => {
  // A first touch means no other finger is down, so drop any lost drag.
  if (playing && e.isPrimary && e.pointerType === "touch")
    for (let [id, h] of holds)
      if (h.touch) {
        putBack(h);
        holds.delete(id);
      }
  if (!playing && holds.size && !holds.has(e.pointerId)) return;
  withHold(e, (e) => {
    hold = null;
    press(e);
    if (hold) hold.touch = e.pointerType === "touch";
    if (
      playing &&
      hold &&
      !hold.scratch &&
      !hold.o.infinite &&
      [...holds].some(([id, h]) => id !== e.pointerId && h.o === hold.o)
    )
      hold = null;
  });
};
document.onpointermove = (e) => {
  if (bgDraft || moveTool(e)) {
    if (bgDraft) dragBackground(e);
    return;
  }
  if (holds.has(e.pointerId)) withHold(e, dragMove);
};
document.onpointerup = (e) => {
  if (bgDraft || holds.has(e.pointerId)) withHold(e, release);
  else endTool(e);
};
// The system took the touch away. That is not a tap or a drop.
document.onpointercancel = (e) => {
  const h = holds.get(e.pointerId);
  if (playing && h) {
    holds.delete(e.pointerId);
    hold = [...holds.values()].at(-1) || null;
    putBack(h);
  } else if (h?.adjust || h?.route) {
    holds.delete(e.pointerId);
    hold = null;
    if (h.adjust) finishRouteDrag(h, false);
    drawing = false;
    render();
  } else document.onpointerup(e);
};
// Camera photos are far larger than any page. Keep up to 2560 pixels a side.
function shrunk(im, type) {
  const r = 2560 / Math.max(im.naturalWidth, im.naturalHeight);
  if (r >= 1 || !["image/jpeg", "image/png"].includes(type)) return "";
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(im.naturalWidth * r);
  canvas.height = Math.round(im.naturalHeight * r);
  const c = canvas.getContext("2d");
  c.imageSmoothingQuality = "high";
  c.drawImage(im, 0, 0, canvas.width, canvas.height);
  const small = canvas.toDataURL(type, 0.9);
  return small.length < im.src.length ? small : "";
}
async function readPictureFile(f) {
  if (!f.type.startsWith("image/")) throw Error("Choose a picture");
  let url = await new Promise((resolve, reject) => {
    let r = new FileReader();
    r.onload = () => resolve(r.result);
    r.onerror = reject;
    r.readAsDataURL(f);
  });
  let im = new Image();
  im.src = url;
  await im.decode();
  url = shrunk(im, f.type) || url;
  return {url, name: f.name || "Pasted image", ratio: im.width / im.height};
}
async function upload(files, x, y, replace) {
  for (let f of files) {
    if (!f.type.startsWith("image/")) continue;
    try {
      const data = await readPictureFile(f);
      if (playing) return;
      let k = uid();
      library.assets[k] = data;
      if (replace?.mask && find(replace.id) === replace) {
        fillFrame(replace, k);
        finishSaving();
        return;
      }
      if (replace && find(replace.id) === replace) {
        commit(() => {
          replace.asset = k;
          replace.name = library.assets[k].name;
        });
        finishSaving();
        return;
      }
      fileIn(k);
      if (!library.folders.some((f) => f.id === shelf)) {
        left = "Uploads";
        shelf = "all";
        category = "";
      }
      search = "";
      asset(k, x, y);
      // The quick recovery note contains placement only, never image data.
      if (f === files.at(-1)) finishSaving();
    } catch {
      toast("Could not read this image. Try a PNG or JPEG.");
    }
  }
}
$("#upload").onchange = (e) => {
  upload([...e.target.files], undefined, undefined, replacing);
  replacing = null;
  e.target.value = "";
};
$("#upload").oncancel = () => (replacing = null);
document.ondragstart = (e) => {
  const row = e.target.closest("[data-layer]");
  if (row) {
    e.dataTransfer.setData("application/x-magic-layer", row.dataset.layer);
    e.dataTransfer.effectAllowed = "move";
    return;
  }
  let b = e.target.closest(".tile");
  if (
    b?.dataset.act?.startsWith("asset:") ||
    b?.dataset.act?.startsWith("online:")
  )
    e.dataTransfer.setData("text/plain", b.dataset.act);
};
document.ondragover = (e) => {
  e.preventDefault();
  highlightDrop(e);
};
document.ondrop = (e) => {
  e.preventDefault();
  if (playing || bgDraft || cropping || picking || dialog.open) return;
  highlightDrop(e);
  if (layerDrop(e)) return;
  const target = dropFrame(e);
  let xy = e.target.closest(".area") ? point(e) : [],
    data = e.dataTransfer.getData("text/plain");
  if (e.dataTransfer.files.length)
    upload([...e.dataTransfer.files], xy[0], xy[1], target);
  else if (/^online:\d+$/.test(data))
    importWeb(+data.slice(7), xy, false, "", target);
  else if (data.startsWith("asset:") && src(data.slice(6)))
    target ? fillFrame(target, data.slice(6)) : asset(data.slice(6), ...xy);
  else toast("Copy the image itself or drop a file from Finder");
};
const editing = (e) =>
  e.target.isContentEditable ||
  e.target.matches("input,textarea,select") ||
  dialog.open;
document.onpaste = (e) => {
  if (playing || bgDraft || cropping || picking || editing(e)) return;
  let f = [...e.clipboardData.files];
  if (f.length)
    upload(
      f,
      undefined,
      undefined,
      selected()?.mask && !selected().locked && !selected().asset
        ? selected()
        : null,
    );
  else if (
    clip &&
    e.clipboardData.getData("text/plain") === "Magic Class Kit object"
  )
    duplicate(clip);
  else toast("Choose Copy Image, then paste here");
};
document.oncopy = (e) => {
  if (!playing && !editing(e) && selected()) {
    clip = copy(selection());
    e.clipboardData.setData("text/plain", "Magic Class Kit object");
    e.preventDefault();
  }
};
// ---- Using pieces with the keyboard ----
let carried = null;
function say(text) {
  toast(text);
}
function putBackCarried() {
  if (!carried) return;
  const { o, orig, made } = carried;
  carried = null;
  document
    .querySelectorAll(".area .carryStop")
    .forEach((n) => (n.classList.remove("carryStop"), n.removeAttribute("tabindex")));
  return { o, orig, made };
}
function pieceKeys(e) {
  const el = e.target.closest?.(".area .obj"),
    o = el && find(el.dataset.id);
  if (lesson && !previewOrigin && lesson.mode !== "select") return false;
  if (carried && (!node(carried.o) || carried.page !== page())) putBackCarried();
  if (carried) {
    const { o: piece, orig } = carried,
      n = node(piece);
    if (e.key === "Escape") {
      const { made } = putBackCarried();
      if (made) discardClone(piece);
      else {
        piece.x = orig.x;
        piece.y = orig.y;
        n.style.cssText = pos(piece);
      }
      n.classList.remove("carried");
      node(find(orig.id))?.focus();
      say("Put back");
      e.preventDefault();
      return true;
    }
    const step = {
      ArrowLeft: [-1, 0],
      ArrowRight: [1, 0],
      ArrowUp: [0, -1],
      ArrowDown: [0, 1],
    }[e.key];
    if (step) {
      e.preventDefault();
      takeMotion(piece, orig);
      const by = e.shiftKey ? 5 : 25;
      piece.x = clamp(piece.x + step[0] * by, 0, W() - piece.w);
      piece.y = clamp(piece.y + step[1] * by, 0, H() - piece.h);
      limitMove(piece,orig);
      n.style.cssText = pos(piece) + ";z-index:50";
      carried.moved = true;
      n.focus();
      return true;
    }
    if ((e.key === "Enter" || e.key === " ") && o) {
      e.preventDefault();
      const { moved } = carried,
        self = o === piece || o.id === orig.id,
        { made } = putBackCarried();
      n.classList.remove("carried");
      if (self && !moved) {
        if (made) discardClone(piece);
        else n.style.cssText = pos(piece);
        interact(find(orig.id));
        return true;
      }
      if (!self) {
        const box = liveBox(o);
        takeMotion(piece, orig);
        piece.x = clamp(box.x + (box.w - piece.w) / 2, 0, W() - piece.w);
        piece.y = clamp(box.y + (box.h - piece.h) / 2, 0, H() - piece.h);
        n.style.cssText = pos(piece);
      }
      const goals = eligible(piece), r = n.getBoundingClientRect();
      const center = {clientX: r.left + r.width / 2, clientY: r.top + r.height / 2};
      const right = landing(piece, center);
      finishDrop(piece, orig, center);
      say(
        piece.waitCheck ? "Placed. Use Check answers." : right
          ? describe(piece) + ": correct"
          : goals.length
            ? describe(piece) + ": not there, try again"
            : describe(piece) + " dropped",
      );
      (node(piece) || node(find(orig.id)))?.focus();
      return true;
    }
    return false;
  }
  if (!o || !["Enter", " "].includes(e.key)) return false;
  e.preventDefault();
  if (!usable(o) || o.hidden || node(o)?.classList.contains("fxExited")) return true;
  if (o.scratch) {
    const canvas = node(o).querySelector("canvas");
    if (canvas) {
      const line = [0, 0, 480, 0];
      for (let y = 0; y <= 480; y += 20) {
        const row = [0, y, 480, y];
        (o.strokes ??= []).push(row);
        erase(canvas, row);
      }
    }
    say(describe(o) + " uncovered");
    return true;
  }
  if (!o.drag) {
    interact(o);
    return true;
  }
  const orig = copy(o);
  let piece = o;
  hoverEnd(false);
  if (o.infinite) {
    hold = { o };
    piece = duplicateLive();
    hold = null;
  }
  carried = { o: piece, orig, made: piece !== o, page: page() };
  const n = node(piece);
  n.style.zIndex = 50;
  n.classList.add("carried");
  for (let t of document.querySelectorAll(".area .obj:not([tabindex])")) {
    t.tabIndex = 0;
    t.classList.add("carryStop");
    t.removeAttribute("aria-hidden");
    t.setAttribute("role", "button");
    t.setAttribute("aria-label", describe(find(t.dataset.id)));
  }
  n.focus();
  say(
    "Picked up " +
      describe(o) +
      ". Press Tab to choose a place, or use the arrow keys. Enter drops it, Escape puts it back.",
  );
  return true;
}
document.onkeydown = (e) => {
  if (bgDraft) {
    if (e.key === "Escape") act("bgCancel");
    if (e.key === "Enter") act("bgApply");
    return;
  }
  if (dialog.open) return;
  if (playing) {
    if (pieceKeys(e)) return;
    if (lesson) {
      if (e.target.matches("input")) {
        if (e.key === "Enter") e.target.blur();
        return;
      }
      if (e.key === "Escape" && lesson.mode !== "select") {
        toolMode("select");
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") {
        e.preventDefault();
        act(e.shiftKey ? "note:redo" : "note:undo");
        return;
      }
    }
    if (e.key === "Escape") act("exit");
    if (e.key === "ArrowRight") act("next");
    if (e.key === "ArrowLeft") act("prev");
    return;
  }
  if (picking) {
    if (e.key === "Escape") finishConnection();
    const target = e.target.closest(".canConnect");
    if (target && ["Enter", " "].includes(e.key)) {
      e.preventDefault();
      finishConnection(find(target.dataset.id));
    }
    return;
  }
  if (editing(e) || routeKeys(e)) return;
  if (cropping) {
    if (e.key === "Escape") act("cancelCrop");
    return;
  }
  const piece = e.target.closest?.(".area .obj");
  if (piece && ["Enter", " "].includes(e.key)) {
    e.preventDefault();
    const o = find(piece.dataset.id);
    if (o === selected() && !extra.length && o.text != null && !o.locked)
      startWriting(o);
    else {
      sel = o.id;
      extra = [];
      render();
      say(readable(o) + " selected. Arrow keys move it.");
    }
    return;
  }
  if (e.key === "/" && !e.metaKey && !e.ctrlKey && !e.altKey && !hold) {
    e.preventDefault();
    act("findTools");
    return;
  }
  if (!hold && !e.metaKey && !e.ctrlKey && !e.altKey &&
      (e.key === "f" || (e.key === "Escape" && focusCanvas && !picking && !drawing && !$(".popMenu")))) {
    e.preventDefault();
    if (!e.repeat) toggleCanvas();
    return;
  }
  if (precisionKeys(e)) return;
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "g") {
    e.preventDefault();
    if (extra.length && !selection().some((o) => o.locked))
      act(e.shiftKey ? "ungroup" : "group");
    return;
  }
  if (e.key === "Escape") {
    $(".popMenu")?.remove();
    drawing = false;
    picking = false;
    sel = null;
    render();
  }
  if (e.key === "Delete" || e.key === "Backspace") {
    e.preventDefault();
    if (selected()) act("delete");
  }
  if (e.metaKey || e.ctrlKey) {
    let k = { d: "duplicate", z: e.shiftKey ? "redo" : "undo", s: "export" }[
      e.key.toLowerCase()
    ];
    if (k) {
      e.preventDefault();
      act(k);
    }
  }
};
// A daily project's history is part of the restored project, including media
// that was removed from current pages. Single-project export stays unchanged.
// One dependency walker for portable export and merge protection.
function projectMediaKeys(project, versions = [], keys = { assets: new Set(), media: new Set() }) {
  for (const p of [project, ...(Array.isArray(versions) ? versions.map((v) => v?.p) : [])])
    for (const page of Array.isArray(p?.pages) ? p.pages : []) {
      if (!page || !Array.isArray(page.items)) continue;
      for (const key of [page.bg, ...page.items.flatMap((o) => o ? [o.asset, o.reverse, o.afterAsset,...(Array.isArray(o.sequence)?o.sequence:[])] : [])])
        if (typeof key === "string" && key) keys.assets.add(key);
      for (const o of page.items) {
        if (!o) continue;
        for (const key of [
          o.font,
          ...(Array.isArray(o.runs) ? o.runs.map((m) => m?.font) : []),
          ...cueFields.map((field) => o[field]),
        ])
          if (typeof key === "string" && key) keys.media.add(key);
      }
    }
  return keys;
}
function portable(project, versions = []) {
  const keys = projectMediaKeys(project, versions), assets = {}, media = {};
  for (const key of keys.assets)
    if (Object.hasOwn(library.assets, key)) assets[key] = library.assets[key];
  for (const key of keys.media)
    if (Object.hasOwn(library.media, key)) media[key] = library.media[key];
  return { project, assets, media };
}
function projectFile() {
  return new Blob([JSON.stringify(portable(project))], {
    type: "application/json",
  });
}
// ---- Saving, tab sync, recovery and full backups ----
// The whole library is still one record, so older copies of the kit can open it.
// "rev" names the last save. A tab that finds a rev it did not write merges first.
let seenRev,
  baseSigs = null,
  mustMerge = false,
  pullTimer,
  protectedStore = false,
  askedStore = false;
const ownRevs = new Map();
const tabChannel =
  !sharedActivity && "BroadcastChannel" in window ? new BroadcastChannel("MagicClassStudio1") : null;
const mapParts = ["assets", "media", "names", "filing", "trash"],
  listParts = ["projects", "folders", "kits", "motionPresets", "projectFolders"],
  setParts = ["favorites", "recent", "favoriteFaces"],
  deskParts = ["folder", "star", "template", "trashed"];
const immutableVersionText = new WeakMap();
// Keep recovery-history media protected until that recovery is durably saved.
// One 409 can perform two merges; an aborted save can retry the same recovery.
const recoveryMediaPending = new Set();
function freezeVersion(value) {
  if (value && typeof value === "object") {
    if (!Array.isArray(value) && Object.prototype.toString.call(value) !== "[object Object]")
      throw Error("Unusual version data");
    for (const child of Object.values(value)) freezeVersion(child);
    Object.freeze(value);
  }
  return value;
}
function historySignature(desk, cacheHistory = true) {
  const versions = desk?.versions || [];
  if (!Array.isArray(versions)) return JSON.stringify(versions);
  return "[" + Array.from(versions, (v, i) => {
    if (!v || typeof v !== "object") return JSON.stringify(v) ?? "null";
    const cached = immutableVersionText.get(v);
    if (cached !== undefined) return cached;
    const text = JSON.stringify(v);
    if (!cacheHistory) return text ?? "null";
    // History is never edited in place: new versions are copied, restored
    // activities get a fresh copy, and merging replaces/reorders wrappers.
    // Clone before freezing so even malformed aliased history cannot freeze
    // the live project. Unusual non-JSON data falls back to uncached text.
    try {
      const snapshot = freezeVersion(structuredClone(v));
      versions[i] = snapshot;
      immutableVersionText.set(snapshot, text);
    } catch {}
    return text ?? "null";
  }).join(",") + "]";
}
function signatures(lib, cacheHistory = true) {
  const out = { desks: {}, sets: {}, purges: mergedPurges(lib.purgedProjects) };
  // Picture data never changes under a key, so leave it out of the comparison.
  for (let part of mapParts)
    out[part] = new Map(
      Object.entries(lib[part] || {}).map(([k, v]) => [
        k,
        JSON.stringify(v && typeof v === "object" ? { ...v, url: 0 } : v),
      ]),
    );
  for (let part of listParts)
    out[part] = new Map(
      (lib[part] || []).map((x) => [x.id, JSON.stringify(x)]),
    );
  // Keep exact history signatures as well as project contents. Reuse the
  // already serialized project instead of serializing its pages twice.
  out.projectStates = new Map([...out.projects].map(([id, serialized]) => [
    id, "[" + serialized + "," + historySignature(lib.desks?.[id], cacheHistory) + "]",
  ]));
  for (let [id, d] of Object.entries(lib.desks || {}))
    out.desks[id] = Object.fromEntries(deskParts.map((f) => [f, d[f]]));
  for (let part of setParts) out.sets[part] = [...(lib[part] || [])];
  return out;
}
// True when nothing on screen is holding on to objects of the open project.
function idleEditor() {
  return !(
    playing ||
    hold ||
    writing ||
    dialog.open ||
    cropping ||
    bgDraft ||
    drawing ||
    picking ||
    document.activeElement?.matches("input,textarea,select")
  );
}
function mergeVersions(mine, theirs) {
  const seen = new Set();
  let auto = 0;
  return [...mine, ...theirs]
    .filter((v) => {
      const id = v.date + "|" + v.label;
      return !seen.has(id) && seen.add(id);
    })
    .sort((a, b) => b.date - a.date)
    .filter((v) => v.label || ++auto <= 10);
}
// Permanent deletion is by ID, not by absence from an older snapshot.
// Tombstones survive browser and Mac-file synchronization. Explicit import and
// daily restore already assign fresh project IDs, so they remain intentional.
function mergedPurges(mine = {}, theirs = {}) {
  const result = new Map();
  for (const source of [mine, theirs])
    for (const [key, at] of Object.entries(source || {}))
      if (typeof at === "number" && Number.isFinite(at) && at > 0)
        result.set(key, Math.max(result.get(key) || 0, at));
  return Object.fromEntries(result);
}
// Store the exact project and its saved history, not a library-wide revision.
function diskBaselineFor(checkpoint, rev) {
  return checkpoint?.rev === rev && checkpoint?.projects instanceof Map ? checkpoint.projects : null;
}
function diskProjectSignatures(lib) {
  return new Map((lib?.projects || []).map((p) => [
    p.id, projectState(p, lib.desks?.[p.id], false),
  ]));
}
function projectState(p, desk = {}, cacheHistory = true) {
  return "[" + JSON.stringify(p) + "," + historySignature(desk, cacheHistory) + "]";
}
function existingPurgeRecovery(old, state) {
  return library.projects.find((p) => {
    const r = library.desks[p.id]?.purgeRecovery;
    return p.id !== old && r?.id === old && r.state === state;
  });
}
function recoverPurgedProject(p, reason = "unsaved edits", d = library.desks[p.id] || {}, state = projectState(p, d)) {
  const old = p.id;
  d ||= {};
  p.id = uid();
  p.name = (p.name || "Untitled") + " · recovered " + reason;
  // All recovery paths (merge, detached editor, last-second note) protect
  // history-only media until the new identity is committed.
  recoveryMediaPending.add(p.id);
  library.desks[p.id] = {
    ...d, trashed: undefined,
    // Exact provenance prevents a retry from making another identical copy.
    purgeRecovery: { id: old, state },
    versions: (d.versions || []).map((v) => ({ ...v, p: { ...v.p, id: p.id } })),
  };
  if (p === project) {
    library.current = p.id;
    priorDraft = JSON.stringify(p);
    // Undo snapshots of the old identity must not later revive that ID.
    historyStack = [];
    future = [];
  }
  return p;
}
// Three-way merge: what this tab changed since the last sync wins, everything
// else follows the stored copy. If both changed one project, keep both.
function mergeLibrary(theirs, { recoverUnknown = false, purgeBaseline = null, incomingRecoveryReason = "unseen edits" } = {}) {
  const mine = signatures(library),
    // Incoming IDB copies are transient. Cache only survivors in the live
    // result; do not clone/freeze every incoming history on each merge.
    other = signatures(theirs, false),
    base = baseSigs || signatures({}),
    live = idleEditor();
  let heldProject = null,
    changed = false,
    currentChanged = false,
    removedCurrent = false,
    recovered = 0, repairedCurrent = false, freshAfterDamage = false;
  const conflicts = [];
  const previousPurges = library.purgedProjects || {};
  const purges = (library.purgedProjects = mergedPurges(previousPurges, theirs.purgedProjects));
  // Drop old copies even when a recovered daily snapshot still contains them.
  // A genuinely locally edited survivor receives a new identity instead.
  library.projects = library.projects.filter((p) => {
    if (!Object.hasOwn(purges, p.id)) return true;
    const old = p.id;
    const oldState = mine.projectStates.get(old);
    const localChange = purgeBaseline
      ? oldState !== purgeBaseline.get(old)
      : baseSigs ? oldState !== base.projectStates.get(old) : false;
    const busy = p === project && !live;
    const unknown = !purgeBaseline && !baseSigs && recoverUnknown;
    if (!Object.hasOwn(previousPurges, old) && (localChange || busy || unknown)) {
      // A rollback/retry can encounter the exact same original again. Never
      // discard a live gesture; otherwise keep just one recovered identity.
      if (busy || !existingPurgeRecovery(old, oldState)) {
        recoverPurgedProject(p, localChange ? "unsaved edits" : unknown ? "unverified copy" : "open copy");
        if (p === project && live) currentChanged = true;
        recovered++;
        changed = true;
        return true;
      }
    }
    if (p === project) removedCurrent = true;
    changed = true;
    return false;
  });
  const choose = (part, id) => {
    const m = mine[part].get(id),
      t = other[part].get(id),
      b = base[part].get(id);
    if (m === t) return "same";
    if (m === b || (m === undefined && t !== b)) return "theirs";
    return t === b || t === undefined ? "mine" : "both";
  };
  for (let part of listParts) {
    const own = new Map((library[part] || []).map((x) => [x.id, x])),
      list = [];
    for (let x of theirs[part] || []) {
      if (part === "projects" && Object.hasOwn(purges, x.id)) {
        // A local deletion might not yet have reached another tab/profile.
        // Keep its independently edited copy under a fresh ID, never under
        // the permanently deleted one. Only a known pre-delete baseline can
        // establish unseen content; an already acknowledged purge has no
        // baseline entry and cannot revive from an older daily snapshot.
        const old = x.id, incomingState = other.projectStates.get(old);
        const prior = purgeBaseline || (baseSigs && !Object.hasOwn(base.purges, old) ? base.projectStates : null);
        const knownEdit = prior?.has(old) && incomingState !== prior.get(old);
        // A pre-upgrade already-diverged browser has no disk baseline at
        // all. Preserve an ambiguous incoming copy, never its original ID.
        // A *known* baseline lacking the ID is different: skip that stale
        // copy, because the deletion was already acknowledged.
        const unknown = !purgeBaseline && !baseSigs && recoverUnknown;
        if (Object.hasOwn(previousPurges, old) &&
            !Object.hasOwn(theirs.purgedProjects || {}, old) && (knownEdit || unknown) &&
            !existingPurgeRecovery(old, incomingState)) {
          list.push(recoverPurgedProject(copy(x), unknown ? "unverified copy" : incomingRecoveryReason, copy(theirs.desks?.[old] || {}), incomingState));
          recovered++;
          changed = true;
        }
        continue;
      }
      const local = own.get(x.id),
        pick = choose(part, x.id);
      own.delete(x.id);
      if (pick === "theirs") {
        if (part === "projects" && local && local === project) {
          if (!live) {
            heldProject = x;
            list.push(local);
            continue;
          }
          currentChanged = true;
        }
        changed = true;
        if (local) {
          for (let k of Object.keys(local)) delete local[k];
          list.push(Object.assign(local, x));
        } else list.push(x);
      } else if (local) {
        if (pick === "both" && part === "projects") conflicts.push(x);
        list.push(local);
      }
    }
    for (let x of own.values()) {
      if (choose(part, x.id) !== "theirs") list.push(x);
      else if (part === "projects" && x === project && !live) {
        // Compatibility with older windows which could purge without a marker.
        list.push(recoverPurgedProject(x, "open copy"));
        recovered++;
        changed = true;
      } else {
        if (part === "projects" && x === project) removedCurrent = true;
        changed = true;
      }
    }
    if (list.length || library[part]) library[part] = list;
  }
  for (let [id, t] of Object.entries(theirs.desks || {})) {
    const d = library.desks[id];
    if (!d) {
      library.desks[id] = t;
      continue;
    }
    for (let f of deskParts)
      if (d[f] === base.desks[id]?.[f] && d[f] !== t[f]) {
        d[f] = t[f];
        changed = true;
      }
    d.used = Math.max(d.used || 0, t.used || 0);
    d.versions = mergeVersions(d.versions || [], t.versions || []);
  }
  for (let x of conflicts) {
    const d = (library.desks[x.id] ??= { versions: [] });
    d.versions = mergeVersions(
      [{ date: Date.now(), label: "Edited in another tab", p: x }],
      d.versions,
    );
  }
  for (let part of setParts) {
    const now = library[part] || [],
      was = base.sets[part],
      added = now.filter((k) => !was.includes(k)),
      gone = was.filter((k) => !now.includes(k));
    const next = [
      ...new Set([
        ...added,
        ...(theirs[part] || []).filter((k) => !gone.includes(k)),
      ]),
    ];
    if (next.length || library[part]) library[part] = next;
  }
  library.recent = library.recent.slice(0, 80);
  if (removedCurrent) {
    project = library.projects.find((p) => !library.desks[p.id]?.trashed && Array.isArray(p.pages) && p.pages.length && p.pages.every((page) => Array.isArray(page?.items)));
    if (!project) {
      project = fresh();
      library.projects.push(project);
      library.desks[project.id] = { versions: [] };
    }
    library.current = project.id;
    idx = 0;
    sel = null;
    currentChanged = true;
  }
  dropLooseDesks();
  // Update 2 explicitly keeps pictures referenced by history, kits, undo
  // and working clipboard state (workspace.js inUse / trashView). Keep that
  // contract. For custom sounds/fonts, retain live content and newly
  // recovered projects' history, but don't resurrect ordinary history-only
  // media deliberately removed from one side.
  const required = { assets: new Set(), media: new Set() };
  const requireProject = (p, versions = []) => {
    projectMediaKeys(p, [], required);
    const older = projectMediaKeys(null, versions);
    for (const k of older.assets) required.assets.add(k);
    if (recoveryMediaPending.has(p.id))
      for (const k of older.media) required.media.add(k);
  };
  for (const p of library.projects)
    requireProject(p, library.desks[p.id]?.versions);
  if (heldProject) requireProject(heldProject, library.desks[heldProject.id]?.versions);
  for (const kit of library.kits || [])
    projectMediaKeys({ pages: [{ items: kit?.items }] }, [], required);
  for (const snapshot of [...historyStack, ...future])
    for (const k of projectMediaKeys(snapshot?.p).assets) required.assets.add(k);
  const stillUsed = (part, k) => {
    if (required[part]?.has(k)) return true;
    if (part !== "assets") return false;
    try { return inUse(k); }
    catch (e) {
      // A damaged unrelated record must not cause an unsafe asset removal.
      console.error("Picture use could not be checked", e);
      return true;
    }
  };
  const keepMedia = (part, k, value) => {
    library[part][k] = value;
    if (part === "media" && value?.kind === "font")
      try { loadFace(k, value).catch(() => {}); } catch (e) { console.error(e); }
  };
  for (let part of mapParts)
    for (let k of new Set([...mine[part].keys(), ...other[part].keys()])) {
      if (choose(part, k) !== "theirs") continue;
      changed = true;
      if (other[part].has(k)) keepMedia(part, k, theirs[part][k]);
      else if (!stillUsed(part, k)) delete library[part][k];
    }
  // A dependency deleted on our side may still be in the incoming snapshot.
  // Copy its exact record back; do not synthesize missing bytes.
  for (const part of ["assets", "media"])
    for (const k of other[part].keys())
      if ((!Object.hasOwn(library[part], k) || typeof library[part][k]?.url !== "string") &&
          typeof theirs[part]?.[k]?.url === "string" && stillUsed(part, k)) {
        keepMedia(part, k, theirs[part][k]);
        changed = true;
      }
  library.lastBackup =
    Math.max(library.lastBackup || 0, theirs.lastBackup || 0) || undefined;
  library.since = Math.min(
    library.since || Date.now(),
    theirs.since || Date.now(),
  );
  if (currentChanged) {
    // Validate only a replaced/selected active project, not every library
    // project on every save. Probe an independent copy: drawing must never
    // alter the damaged original before we preserve it.
    if (!draws(copy(project))) {
      const fixed = repaired(project);
      project = fixed || fresh();
      library.projects.push(project);
      library.desks[project.id] = { versions: [] };
      library.current = project.id;
      idx = 0;
      sel = null;
      repairedCurrent = !!fixed;
      freshAfterDamage = !fixed;
      changed = true;
    }
    historyStack = [];
    future = [];
    extra = [];
    const count = Array.isArray(project?.pages) ? project.pages.length : 0;
    idx = clamp(idx, 0, Math.max(0, count - 1));
    if (!count || !Array.isArray(project.pages[idx]?.items) || !selected()) sel = null;
    priorDraft = JSON.stringify(project);
  }
  const out = heldProject
    ? {
        ...library,
        projects: library.projects.map((p) =>
          p === project ? heldProject : p,
        ),
      }
    : library;
  const base2 = signatures(out);
  if (heldProject) {
    base2.projects.set(project.id, mine.projects.get(project.id));
    base2.projectStates.set(project.id, projectState(project, library.desks[project.id]));
  }
  return {
    out,
    base: base2,
    remoteBase: other,
    held: !!heldProject,
    changed,
    currentChanged,
    conflicts: conflicts.length,
    recovered,
    repairedCurrent,
    freshAfterDamage,
  };
}
function settleRev(rev) {
  const done = ownRevs.get(rev);
  if (!done) return;
  ownRevs.delete(rev);
  for (const id of done.recoveryMedia || []) recoveryMediaPending.delete(id);
  seenRev = rev;
  baseSigs = done.base;
  mustMerge = done.held;
}
// A failed draw can leave the old controls visible after the active object
// changed. Block editor events before returning control to the browser.
// The independent modal allows only export or save-and-reload.
let redrawShield = null, redrawBlocked = false;
const staleEditorEvents = [
  "click", "dblclick", "contextmenu", "keydown", "keypress", "keyup",
  "beforeinput", "input", "change", "compositionstart", "compositionupdate",
  "compositionend", "pointerdown", "pointerup", "pointermove", "pointercancel",
  "pointerover", "pointerout", "mousedown", "mouseup", "touchstart", "touchend",
  "dragstart", "dragover", "dragend", "dragleave", "drop", "paste", "cut", "copy",
  "blur", "focusout",
];
function blockStaleEditorEvent(e) {
  if (!redrawBlocked || e.target === window || redrawShield?.contains(e.target)) return;
  e.preventDefault();
  e.stopImmediatePropagation();
}
function showRedrawShield(shield) {
  if (!redrawBlocked || shield !== redrawShield || shield.open) return;
  try { shield.showModal(); }
  catch (e) {
    // Even if modal display is unsupported, the capture barrier still
    // protects the editor; leave the independent recovery buttons visible.
    console.error("Could not reopen redraw recovery modal", e);
    shield.setAttribute("open", "");
  }
}
function lockStaleEditor() {
  if (!redrawBlocked) {
    redrawBlocked = true;
    for (const type of staleEditorEvents)
      window.addEventListener(type, blockStaleEditorEvent, { capture: true, passive: false });
  }
  // Escape/close or a repeated failed draw must not strand the editor.
  if (redrawShield) return showRedrawShield(redrawShield);
  try {
    const shield = redrawShield = document.createElement("dialog");
    shield.setAttribute("aria-label", "Editor could not redraw safely");
    shield.setAttribute("closedby", "none");
    shield.innerHTML = '<div class="stack"><h2>Editor needs to reload</h2><p role="status">Editing is paused so changes cannot land in the wrong project. Save and reload, or export a backup. If data may be damaged, also keep the original rescue data.</p><button type="button" class="primary">Save and reload</button><button type="button" class="outline">Export backup (.magic.json)</button><button type="button" class="outline">Export original rescue data</button></div>';
    for (const type of staleEditorEvents)
      shield.addEventListener(type, (e) => e.stopPropagation());
    shield.addEventListener("cancel", (e) => e.preventDefault());
    shield.addEventListener("keydown", (e) => { if (e.key === "Escape") e.preventDefault(); });
    // Older browsers may stop honoring canceled Escape events. Reopen even
    // there, but never after a successful redraw has released the guard.
    shield.addEventListener("close", () => showRedrawShield(shield));
    const [reload, exportBackup, exportRaw] = shield.querySelectorAll("button");
    const report = (text) => { shield.querySelector("[role=status]").textContent = text; };
    reload.onclick = async () => {
      reload.disabled = true;
      try {
        if (await saveNow()) {
          location.reload();
          return;
        }
      } catch (e) { console.error("Save and reload failed", e); }
      reload.disabled = false;
      report("The browser could not save. Export a backup and original rescue data before reloading.");
    };
    const rawRescue = () => {
      // Keep the complete original library independently of the conversion
      // to an importable backup. Damaged originals, IDs and markers matter.
      saveBlob(new Blob([JSON.stringify(library)], { type: "application/json" }), "Magic Class Kit original rescue data.json");
    };
    exportRaw.onclick = () => {
      try { rawRescue(); }
      catch (e) { console.error(e); report("Original rescue export failed. Keep this window open and try Save and reload."); }
    };
    exportBackup.onclick = () => {
      try {
        saveBlob(fullBackup(), "Magic Class Kit rescue backup.magic.json");
        report("Backup requested. If a damaged record prevents import, preserve the original rescue data too.");
      } catch (e) {
        console.error("Backup conversion failed; requesting original data", e);
        try { rawRescue(); report("Backup conversion failed. Original rescue data requested; keep it for recovery."); }
        catch (error) { console.error(error); report("Both exports failed. Keep this window open and try Save and reload."); }
      }
    };
    document.body.append(shield);
    showRedrawShield(shield);
  } catch (e) {
    console.error("Could not display redraw recovery controls", e);
    redrawShield?.remove();
    redrawShield = null;
  }
}
function unlockStaleEditor() {
  if (!redrawBlocked) return;
  redrawBlocked = false;
  for (const type of staleEditorEvents)
    window.removeEventListener(type, blockStaleEditorEvent, true);
  redrawShield?.remove();
  redrawShield = null;
}
function safeMergeRender() {
  try { render(); unlockStaleEditor(); return true; }
  catch (e) {
    console.error("Editor redraw after merge failed", e);
    lockStaleEditor();
    return false;
  }
}
function afterMerge(result) {
  if (result.repairedCurrent || result.freshAfterDamage)
    toast(result.repairedCurrent
      ? "The incoming project was damaged. Its original is retained; a repaired copy is open."
      : "The incoming project was damaged. Its original is retained; a new project is open.");
  else if (result.recovered)
    toast("Kept a separate copy of a deleted project to protect local work.");
  else if (result.conflicts)
    toast("Also edited in another tab. That copy is in Version history.");
  else if (result.currentChanged) toast("Updated from another tab");
  if (result.changed && !result.rendered && idleEditor()) safeMergeRender();
}
// Saving copies the whole library, so wait for a short pause in the work.
let saveTimer,
  saveSince = 0,
  lastBrowserSaveOK = null;
function persist() {
  if (project && !library.projects.includes(project)) {
    recoverPurgedProject(project);
    library.projects.push(project);
    toast("Kept the open project's work as a separate recovered copy.");
  }
  trackProject();
  if (!db) return saveNow();
  version++;
  saveLabel = "Saving…";
  if ($("#status")) $("#status").textContent = saveLabel;
  clearTimeout(saveTimer);
  saveSince ||= Date.now();
  saveTimer = setTimeout(saveNow, Date.now() - saveSince > 2000 ? 0 : 200);
}
function finishSaving() {
  if (saveSince) saveNow();
}
// A big save may not finish while the window closes. Leave the open project,
// without its pictures, where the next start can pick it up.
function leaveNote() {
  if (!db || !project || !saveLabel.startsWith("Saving")) return;
  try {
    localStorage.setItem(
      "MagicClassStudio1-last",
      JSON.stringify({ revs: [seenRev, ...ownRevs.keys()], project }),
    );
  } catch {}
}
function readNote() {
  try {
    const note = JSON.parse(localStorage.getItem("MagicClassStudio1-last"));
    localStorage.removeItem("MagicClassStudio1-last");
    if (!note || !note.revs.includes(seenRev) || !draws(note.project)) return;
    if (Object.hasOwn(library.purgedProjects || {}, note.project.id))
      recoverPurgedProject(note.project);
    const at = library.projects.findIndex((p) => p.id === note.project.id);
    if (at < 0) library.projects.push(note.project);
    else library.projects[at] = note.project;
    library.desks[note.project.id] ??= { versions: [] };
    if (!library.desks[note.project.id].trashed) library.current = note.project.id;
  } catch {}
}
window.addEventListener("pagehide", leaveNote);
window.addEventListener("pagehide", finishSaving);
document.addEventListener("visibilitychange", () => {
  if (document.hidden) finishSaving();
});
function saveNow({ diskConflict = null, beforeRender = false } = {}) {
  // A file-conflict merge must not swap objects out from under a gesture,
  // dialog or preview. Normal browser saves can still proceed while we wait.
  if (diskConflict && !idleEditor()) {
    diskConflict.deferred = true;
    return false;
  }
  if (!diskConflict) {
    clearTimeout(saveTimer);
    saveSince = 0;
  }
  const previousLabel = saveLabel;
  let v = ++version;
  function status(s) {
    if (v === version) {
      saveLabel = s;
      if ($("#status")) $("#status").textContent = s;
    }
  }
  if (!db) { status("Export to save"); return false; }
  if (project && !library.projects.includes(project)) {
    status("Save failed · export"); return false;
  }
  try {
    status("Saving…");
    const tx = db.transaction("state", "readwrite"),
      store = tx.objectStore("state"),
      rev = uid();
    let merged = null, deferred = false, finish;
    // Resolve after the corresponding handler has settled the revision and
    // status, not merely when the transaction event first fires.
    const done = new Promise((resolve) => { finish = resolve; });
    const write = (theirs, browserCheckpoint = null) => {
      try {
        // Recheck after waiting for the read/write transaction. If the disk
        // base changed meanwhile, retry with the actual current file.
        if (diskConflict && (!idleEditor() ||
            browserCheckpoint.base !== diskConflict.expectedBase)) {
          diskConflict.deferred = deferred = true;
          return tx.abort();
        }
        repairBrowserHeaders(library, store);
        if (theirs) {
          repairBrowserHeaders(theirs, store);
          merged = mergeLibrary(theirs);
        }
        if (diskConflict) {
          // The browser library was reread and merged *inside this same
          // transaction*: include tab saves even if they landed during PUT.
          const result = diskMerge(diskConflict.data.library, false, {
            baseline: browserCheckpoint.baseline,
            unknown: !browserCheckpoint.baseline && browserCheckpoint.rev !== browserCheckpoint.base,
            // A pre-acknowledgment older or clock-skewed file is ambiguous;
            // if its content differs from the known baseline, label a
            // separate safe copy as unverified rather than claim newer work.
            incomingRecoveryReason: Number.isFinite(diskConflict.data.at) &&
              Number.isFinite(browserCheckpoint.at) && diskConflict.data.at < browserCheckpoint.at
              ? "unverified copy" : "unseen edits",
          });
          merged = {
            ...result,
            changed: result.changed || !!merged?.changed,
            currentChanged: result.currentChanged || !!merged?.currentChanged,
            recovered: result.recovered + (merged?.recovered || 0),
            conflicts: result.conflicts + (merged?.conflicts || 0),
            repairedCurrent: result.repairedCurrent || !!merged?.repairedCurrent,
            freshAfterDamage: result.freshAfterDamage || !!merged?.freshAfterDamage,
          };
          if (!beforeRender) trackProject();
          // Checkpoint the exact remote snapshot captured before any merge
          // or aliasing. Its revision and the merged browser data commit
          // together, or neither does.
          putDiskCheckpoint(store, diskConflict.checkpoint);
        }
        // The in-memory active project may already have switched. Do not
        // leave stale controls live while IndexedDB is committing.
        if (merged?.currentChanged && !beforeRender && idleEditor()) {
          // A redraw failure must not abort otherwise valid data writes.
          merged.rendered = safeMergeRender();
        }
        ownRevs.set(rev, {
          base: merged?.base || signatures(library),
          held: !!merged?.held,
          recoveryMedia: [...recoveryMediaPending],
        });
        store.put(merged?.out || library, "library");
        store.put(rev, "rev");
        tx.commit?.();
      } catch (e) {
        console.error(e);
        tx.abort();
      }
    };
    const check = store.get("rev");
    check.onsuccess = () => {
      settleRev(check.result);
      if (diskConflict) {
        // IndexedDB processes requests in transaction order. Reading all
        // three in the write transaction closes the stale-tab window.
        const all = store.get("library"),
          base = store.get("diskRev"),
          at = store.get("diskAt"),
          sig = store.get("diskProjectSigs");
        sig.onsuccess = () => {
          const baseline = diskBaselineFor(sig.result, base.result) ||
            (all.result && base.result && check.result === base.result ? diskProjectSignatures(all.result) : null);
          write(all.result, { rev: check.result, base: base.result, at: at.result, baseline });
        };
        return;
      }
      if (!mustMerge && check.result === seenRev) return write();
      const all = store.get("library");
      all.onsuccess = () => write(all.result);
    };
    tx.oncomplete = () => {
      try {
        lastBrowserSaveOK = true;
        settleRev(rev);
        if (diskState) diskQueued = rev;
        status(savedLabel());
        tabChannel?.postMessage(rev);
        saveToDisk();
        if (merged && !beforeRender) afterMerge(merged);
        else if (merged && diskConflict?.onMerged) diskConflict.onMerged(merged);
      } finally {
        finish(true);
      }
    };
    tx.onabort = () => {
      try {
        ownRevs.delete(rev);
        // Do not roll back in-memory projects or discard verified tombstones.
        // The incoming-edit branch compares later tab saves with the still
        // uncommitted baseline and recovers them under fresh IDs.
        if (deferred) {
          status(saveSince ? "Saving…" : lastBrowserSaveOK === false ? "Save failed · export" :
            lastBrowserSaveOK === true ? savedLabel() :
            previousLabel === "Saving…" ? "Saved in browser only" : previousLabel);
        } else {
          lastBrowserSaveOK = false;
          status("Save failed · export");
          if (merged?.changed && !beforeRender && !merged.rendered && idleEditor()) safeMergeRender();
        }
      } finally {
        finish(false);
      }
    };
    return done;
  } catch {
    status("Save failed · export");
    return false;
  }
}
// Bring in saves made by other tabs, but never while something is in use.
function pullChanges() {
  if (!db || !baseSigs || document.hidden) return;
  if (!idleEditor()) return schedulePull(1500);
  const store = db.transaction("state").objectStore("state"),
    check = store.get("rev");
  check.onsuccess = () => {
    settleRev(check.result);
    if (!mustMerge && check.result === seenRev) return;
    const all = store.get("library");
    all.onsuccess = () => {
      if (!all.result) return;
      if (!idleEditor()) return schedulePull(1500);
      if (Array.isArray(all.result.projects) && all.result.projects.some((p) =>
        p && typeof p === "object" && (typeof p.id !== "string" || !p.id || typeof p.name !== "string")))
        return persist(); // the read/write merge preserves and repairs old headers
      const result = mergeLibrary(all.result);
      baseSigs = result.remoteBase;
      seenRev = check.result;
      mustMerge = false;
      afterMerge(result);
      if (result.recovered || result.repairedCurrent || result.freshAfterDamage) persist();
    };
  };
}
function schedulePull(ms = 300) {
  clearTimeout(pullTimer);
  pullTimer = setTimeout(pullChanges, ms);
}
if (tabChannel) tabChannel.onmessage = () => schedulePull();
window.addEventListener("focus", () => schedulePull(50));
document.addEventListener("visibilitychange", () => schedulePull(50));

// Browsers may clear ordinary site storage when space runs low.
function savedLabel() {
  if (diskState === "ok") return diskQueued ? "Updating Mac…" : "Saved";
  if (diskState === "failed") return "Saved in browser only";
  if (diskState === "pending") return "Saved in browser · Mac copy pending";
  const from = library.lastBackup || library.since || Date.now();
  return !protectedStore && Date.now() - from > 7 * 86400000
    ? "Saved · backup due"
    : "Saved";
}
function askForStorage() {
  if (askedStore || protectedStore) return;
  askedStore = true;
  navigator.storage
    ?.persist?.()
    .then((ok) => (protectedStore = ok))
    .catch(() => {});
}
function storageNote() {
  if (diskState === "ok" && diskQueued) return "Saved in this browser. Wait for Saved before closing while the Mac file updates.";
  if (diskState === "pending")
    return "Work is saved in the browser. Waiting to update the Mac copy; the kit will retry when you finish editing.";
  if (diskState === "ok")
    return (
      "Your work is also saved on this Mac in " + diskFolder + ", with a copy for each day you use it." +
      (diskRecoveryNotice ? " " + diskRecoveryNotice : "")
    );
  return (
    (diskState === "failed"
      ? "The copy on this Mac could not be saved. The kit will keep trying. "
      : "") +
    (protectedStore
      ? "This browser has agreed to keep your saved work. "
      : "This browser may clear saved work if the device runs low on space, so back up regularly. ") +
    (library.lastBackup
      ? "Last full backup: " +
        new Date(library.lastBackup).toLocaleDateString() +
        "."
      : "No full backup yet.")
  );
}

// Draw every view of a project without showing it. Damaged data throws here
// instead of leaving a blank screen.
function draws(p) {
  const keep = [
    project, idx, sel, extra, right, playing, live, trackIndex, lastObject,
    editingPath,
  ];
  try {
    if (typeof p.id !== "string" || typeof p.name !== "string") return false;
    if (!Array.isArray(p.pages) || !p.pages.length) return false;
    project = live = p;
    extra = [];
    for (idx = 0; idx < p.pages.length; idx++) {
      playing = false;
      sel = null;
      right = "Design";
      scene(page(), 1, true);
      pageName(page(), idx);
      layerPanel();
      inspector();
      for (let o of page().items) {
        if (typeof o.id !== "string") return false;
        sel = o.id;
        const { rows, total } = arrange(tracks(o));
        for (const t of rows) timeFrames(t, o, total);
        for (right of ["Design", "Animate", "Interact"]) inspector(o);
      }
      scene(page());
      playing = true;
      scene(page());
    }
    return true;
  } catch {
    return false;
  } finally {
    [
      project, idx, sel, extra, right, playing, live, trackIndex, lastObject,
      editingPath,
    ] = keep;
  }
}
// Keep every piece that can still be drawn. The damaged original is untouched.
function repaired(p) {
  try {
    const real = (x) => x && typeof x === "object",
      name = String(p.name || "Untitled").slice(0, 200) + " · repaired",
      next = { ...copy(p), id: uid(), name };
    next.pages = (Array.isArray(next.pages) ? next.pages : [])
      .filter(real)
      .map((g) => {
        const items = (Array.isArray(g.items) ? g.items : [])
          .filter(real)
          .map((o) => {
            for (let k of ["actions", "rules"])
              if (o[k]) o[k] = Array.isArray(o[k]) ? o[k].filter(real) : [];
            return o;
          })
          .filter((o) => draws({ ...next, pages: [{ ...g, items: [o] }] }));
        return { ...g, items };
      });
    if (!next.pages.length) next.pages = [blank()];
    return draws(next) ? next : null;
  } catch {
    return null;
  }
}
function saveBlob(blob, name) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}
function recoveryScreen(raw) {
  head.style.display = "none";
  main.className = "";
  main.innerHTML =
    '<div class="stack" style="max-width:560px;margin:12vh auto;padding:24px"><h1>Magic Class Kit could not open your saved work</h1><p>Nothing has been deleted. Save a copy of the stored data first, then reload the page.</p><button id="rescue" class="primary">Save a copy of my data</button><button id="retry" class="outline">Reload</button></div>';
  $("#rescue").onclick = () =>
    saveBlob(
      new Blob([JSON.stringify(raw)], { type: "application/json" }),
      "Magic Class Kit rescued data.json",
    );
  $("#retry").onclick = () => location.reload();
}
// Keep an exact structured clone in IndexedDB before repairing old headers.
// Never silently discard malformed non-object projects.
function repairBrowserHeaders(lib, store) {
  if (!Array.isArray(lib?.projects) || !lib.projects.length ||
      lib.projects.some((p) => !p || typeof p !== "object" || Array.isArray(p)))
    throw Error("Invalid project list; export the original data for recovery");
  const invalid = (p) => typeof p.id !== "string" || !p.id ||
    typeof p.name !== "string";
  if (!lib.projects.some(invalid)) return false;
  if (!store) throw Error("Cannot preserve original project headers");
  store.put(lib, "headerRescue-" + uid());
  const counts = new Map();
  for (const p of lib.projects) counts.set(p.id, (counts.get(p.id) || 0) + 1);
  for (const p of lib.projects.filter(invalid)) {
    const old = p.id;
    if (typeof old !== "string" || !old) {
      p.id = uid();
      // If the damaged ID uniquely identified an existing desk, keep its history.
      if (old != null && counts.get(old) === 1) {
        if (lib.current === old) lib.current = p.id;
        if (lib.desks && Object.hasOwn(lib.desks, old)) {
          lib.desks[p.id] = lib.desks[old];
          delete lib.desks[old];
        }
      }
    }
    if (typeof p.name !== "string") p.name = "Untitled · recovered";
  }
  return true;
}
function transactionDone(tx) {
  return new Promise((resolve, reject) => {
    tx.addEventListener("complete", resolve, { once: true });
    tx.addEventListener("abort", () => reject(tx.error || Error("Save aborted")), { once: true });
  });
}
async function init() {
  let raw,
    diskRev,
    diskAt,
    diskBaseline,
    fromDisk = null,
    fromDiskCheckpoint = null,
    restored = false;
  try {
    raw = await new Promise((resolve, reject) => {
      let req = indexedDB.open("MagicClassStudio1", 1);
      req.onupgradeneeded = () => req.result.createObjectStore("state");
      req.onerror = reject;
      req.onsuccess = () => {
        db = req.result;
        let tx = db.transaction("state"),
          store = tx.objectStore("state"),
          a = store.get("library"),
          b = store.get("rev"),
          c = store.get("diskRev"),
          d = store.get("diskAt"),
          e = store.get("diskProjectSigs");
        tx.oncomplete = () => {
          seenRev = b.result;
          diskRev = c.result;
          diskAt = d.result || 0;
          diskBaseline = diskBaselineFor(e.result, diskRev);
          resolve(a.result);
        };
        tx.onerror = tx.onabort = reject;
      };
    });
  } catch {
    db = null;
  }
  // Seed the migration baseline when the existing browser copy is known to
  // match the file revision. An already-diverged pre-update copy is ambiguous.
  if (raw && diskRev && seenRev === diskRev && !diskBaseline) {
    try {
      diskBaseline = diskProjectSignatures(raw);
      // Do not overwrite a newer disk checkpoint another window may have
      // acknowledged since our initial read.
      const tx = db.transaction("state", "readwrite"), store = tx.objectStore("state");
      const done = transactionDone(tx);
      const revCheck = store.get("diskRev");
      revCheck.onsuccess = () => {
        if (revCheck.result !== diskRev) return;
        const sigCheck = store.get("diskProjectSigs");
        sigCheck.onsuccess = () => {
          if (!diskBaselineFor(sigCheck.result, diskRev))
            store.put({ rev: diskRev, projects: diskBaseline }, "diskProjectSigs");
        };
      };
      await done;
    } catch (e) {
      console.error(e);
    }
  }
  const info = db && (await diskInfo());
  if (info?.rev && (!raw || info.rev !== diskRev))
    try {
      fromDisk = await diskRead();
      fromDiskCheckpoint = diskCheckpoint(fromDisk);
      // Only adopt a file wholesale if the browser revision has not changed
      // since the initial read, even if fetching the file took a long time.
      if (!raw || (!info.recovery && seenRev === diskRev && fromDisk.at > diskAt)) {
        if (await adoptDiskIfUnchanged(fromDisk, fromDiskCheckpoint, seenRev, diskRev)) {
          restored = !raw;
          raw = fromDisk.library;
          seenRev = fromDisk.rev;
          fromDisk = null;
        }
      }
    } catch (e) {
      console.error(e);
      diskState = "failed";
    }
  try {
    let repairedHeaders = false;
    if (raw) {
      const tx = db.transaction("state", "readwrite");
      const done = transactionDone(tx);
      repairedHeaders = repairBrowserHeaders(raw, tx.objectStore("state"));
      await done;
    }
    baseSigs = signatures(raw || {});
    library = raw;
    if (!library) {
      let p = demo();
      library = { projects: [p], assets: {}, current: p.id };
    }
    setupLibrary();
    setupHome();
    library.since ??= Date.now();
    if (raw && !fromDisk && !restored) readNote();
    const usable = library.projects.filter((p) => !library.desks[p.id].trashed);
    project = usable.find((p) => p.id === library.current) || usable[0];
    if (!project) {
      project = fresh();
      library.projects.push(project);
      library.desks[project.id] = { versions: [] };
    }
    let notice = [
      restored ? "Your work was brought back from the copy on this Mac." : "",
      repairedHeaders ? "Repaired missing project names or IDs; original data was retained." : "",
      diskRecoveryNotice,
    ].filter(Boolean).join(" ");
    if (fromDisk) {
      // Do not apply a file deletion to stale startup memory: reconcile the
      // latest IndexedDB library and file in the same save transaction.
      const conflict = {
        data: fromDisk, checkpoint: fromDiskCheckpoint, expectedBase: diskRev,
        onMerged: (result) => {
          if (result.repairedCurrent || result.freshAfterDamage)
            notice += result.repairedCurrent
              ? " The damaged original was retained and a repaired copy was opened."
              : " The damaged original was retained and a new project was opened.";
          if (result.recovered)
            notice += " A separate recovered project protects local work.";
        },
      };
      const saved = await saveNow({ beforeRender: true, diskConflict: conflict });
      if (!saved) diskState = conflict.deferred ? "pending" : "failed";
    }
    if (!project || !draws(project)) {
      const name = project?.name;
      project = (project && repaired(project)) || fresh();
      library.projects.push(project);
      library.current = project.id;
      library.desks[project.id] = { versions: [] };
      notice += " “" + name + "” was damaged. This is a repaired copy.";
    }
    sel = page().items.findLast((item) => !item.editHidden)?.id;
    render();
    trackProject();
    await saveNow();
    if (notice) toast(notice.trim());
  } catch (e) {
    console.error(e);
    db = null;
    recoveryScreen(raw);
    return;
  }
  navigator.storage
    ?.persisted?.()
    .then((ok) => (protectedStore = ok))
    .catch(() => {});
  if (location.origin === "http://127.0.0.1:49371") {
    projects();
    setInterval(() => fetch("/awake").catch(() => {}), 120000);
  }
}

// Older copies of the kit read kitProjects and ignore the additions.
function backupData(only) {
  const kitProjects = library.projects.flatMap((p) => {
    if (only && !only.includes(p.id)) return [];
    try {
      const d = library.desks[p.id] || {};
      return [
        {
          ...portable(p, Array.isArray(d.versions) ? d.versions : []),
          folder: library.projectFolders.find((f) => f.id === d.folder)?.name,
          star: d.star,
          template: d.template,
          trashed: d.trashed,
          versions: d.versions,
        },
      ];
    } catch {
      return [];
    }
  });
  if (only) return { kitProjects };
  const rest = (part) =>
    Object.fromEntries(
      Object.entries(library[part]).filter(
        ([k]) => !kitProjects.some((e) => Object.hasOwn(e[part], k)),
      ),
    );
  const extras = { assets: rest("assets"), media: rest("media") };
  for (let k of [
    "kits", "motionPresets", "folders", "projectFolders", "filing", "names",
    "trash", "favorites", "recent", "favoriteFaces",
  ])
    extras[k] = library[k];
  return { kitProjects, extras };
}
const fullBackup = () =>
  new Blob([JSON.stringify(backupData())], { type: "application/json" });
// The Mac app's own files hold a whole library. Turn one into a backup.
function libraryBackup(saved, only) {
  const now = library;
  try {
    library = {
      kits: [], motionPresets: [], folders: [], projectFolders: [], filing: {},
      names: {}, trash: {}, favorites: [], recent: [], favoriteFaces: [],
      media: {}, assets: {}, desks: {},
      ...saved,
    };
    return backupData(only);
  } finally {
    library = now;
  }
}
function backup(all = false) {
  saveBlob(
    all ? fullBackup() : projectFile(),
    all
      ? "Magic Class Kit full backup " +
          new Date().toLocaleDateString("en-CA") +
          ".magic.json"
      : project.name + ".magic.json",
  );
  if (all) {
    library.lastBackup = Date.now();
    persist();
    if ($("#storageNote")) $("#storageNote").textContent = storageNote();
  }
}
const isObject = (x) => !!x && typeof x === "object" && !Array.isArray(x),
  safeId = (x) => typeof x === "string" && /^[a-f0-9-]+$/i.test(x);
// Index exact data URLs (including media type) once per import. Reuse only
// records with matching metadata: different names/credits remain distinct.
function importMeta(value) {
  if (Array.isArray(value)) return value.map(importMeta);
  if (value && typeof value === "object")
    return Object.fromEntries(Object.keys(value).sort().map((key) => [key, importMeta(value[key])]));
  return value;
}
function cleanImportedAsset(a) {
  return {
    ...a,
    name: String(a.name || "Picture"),
    ratio: a.ratio > 0 && Number.isFinite(a.ratio) ? a.ratio : 1,
  };
}
function sameImportMedia(a, b, part) {
  if (!a || a.url !== b.url) return false;
  if (part === "assets") { a = cleanImportedAsset(a); b = cleanImportedAsset(b); }
  const { url: aUrl, ...aMeta } = a;
  const { url: bUrl, ...bMeta } = b;
  return JSON.stringify(importMeta(aMeta)) === JSON.stringify(importMeta(bMeta));
}
function importIndex(added, part) {
  const indexes = (added.indexes ??= {});
  if (!indexes[part]) {
    const index = (indexes[part] = new Map());
    for (const [key, item] of Object.entries(library[part] || {})) {
      if (!item || typeof item.url !== "string") continue;
      const list = index.get(item.url) || [];
      list.push([key, item]);
      index.set(item.url, list);
    }
  }
  return indexes[part];
}
function importFolderPath(id, folders) {
  const parts = [], seen = new Set();
  while (id && !seen.has(id)) {
    seen.add(id);
    const folder = (Array.isArray(folders) ? folders : []).find((f) => f?.id === id);
    if (!folder) break;
    parts.unshift(String(folder.name || "").toLowerCase());
    id = folder.parent;
  }
  return parts;
}
function importAssetMeta(key, source) {
  return {
    name: source.names?.[key] ?? null,
    folder: importFolderPath(source.filing?.[key], source.folders),
    trashed: !!source.trash?.[key],
  };
}
function reuseImport(key, item, part, added) {
  const index = importIndex(added, part);
  const source = added.sourceExtras;
  const pending = (added.pendingMeta ??= new Map());
  const meta = part === "assets" && source ? JSON.stringify(importAssetMeta(key, source)) : null;
  const compatible = (k, existing) =>
    sameImportMedia(existing, item, part) &&
    (meta === null || meta === (pending.get(k) ?? JSON.stringify(importAssetMeta(k, library))));
  const local = library[part]?.[key];
  if (compatible(key, local)) return key;
  const list = index.get(item.url) || [];
  const match = list.find(([k, existing]) => compatible(k, existing));
  if (match) return match[0];
  const next = uid();
  added[part][next] = item;
  if (meta !== null) pending.set(next, meta);
  list.push([next, item]);
  index.set(item.url, list);
  return next;
}
function mapAssets(assets, remap, added) {
  for (let [k, a] of Object.entries(assets)) {
    if (
      typeof a.url !== "string" ||
      !/^data:image\/[\w+.\-]+;base64,[a-zA-Z0-9+/=]+$/.test(a.url)
    )
      throw Error();
    remap.set(k, reuseImport(k, cleanImportedAsset(a), "assets", added));
  }
}
function mapMedia(media, remap, added) {
  for (let [k, m] of Object.entries(media)) {
    if (
      !["font", "audio"].includes(m.kind) ||
      typeof m.name !== "string" ||
      typeof m.url !== "string" ||
      !/^data:(audio|font)\/[a-z0-9.+_-]+;base64,[a-zA-Z0-9+/=]+$/i.test(m.url)
    )
      throw Error();
    remap.set(k, reuseImport(k, m, "media", added));
  }
}
function validateItem(o, remap, mediaKeys) {
  if (!isObject(o)) throw Error();
  if (
    ![
      o.x,
      o.y,
      o.w,
      o.h,
      o.size ?? 1,
      o.angle ?? 0,
      o.opacity ?? 1,
    ].every(Number.isFinite) ||
    typeof o.id !== "string" ||
    !/^[a-f0-9-]+$/i.test(o.id) ||
    (o.color && !/^#[\da-f]{6}$/i.test(o.color))
  )
    throw Error();
  if (
    (o.rules &&
      (!Array.isArray(o.rules) ||
        o.rules.some(
          (r) =>
            !r ||
            !eventsForRule.includes(r.event) ||
            !reactions.includes(r.action) ||
            typeof r.to !== "string" ||
            !looks.includes(r.state) ||
            (r.when && !looks.includes(r.when)),
        ))) ||
    (o.actions &&
      (!Array.isArray(o.actions) ||
        o.actions.some(
          (a) => !isObject(a) || typeof (a.to ?? "") !== "string",
        ))) ||
    (o.path &&
      (!Array.isArray(o.path) ||
        o.path.some(
          (pair) =>
            !Array.isArray(pair) || !pair.every(Number.isFinite),
        )))
  )
    throw Error();
  for (let key of ["font", ...cueFields])
    if (mediaKeys.has(o[key])) o[key] = mediaKeys.get(o[key]);
  if (
    o.tracks &&
    (!Array.isArray(o.tracks) ||
      o.tracks.some((t) => !fxNames.includes(t?.name)))
  )
    throw Error();
  for (let b of [o.overPreset, o.tapPreset])
    if (
      b &&
      (!Array.isArray(b.tracks) ||
        b.tracks.some((t) => !fxNames.includes(t?.name)) ||
        (b.path &&
          (!Array.isArray(b.path) ||
            b.path.some(
              (p) => !Array.isArray(p) || !p.every(Number.isFinite),
            ))))
    )
      throw Error();

  if (o.pageTarget != null && !safeId(o.pageTarget)) throw Error();
  if (o.unlockReveal && !safeId(o.unlockReveal)) delete o.unlockReveal;
  if (o.changeReveal && !safeId(o.changeReveal)) delete o.changeReveal;
  if (o.changeTrigger !== "drop" && o.changeTrigger !== "tap") delete o.changeTrigger;
  if (o.changeRevealWhen !== "next" && o.changeRevealWhen !== "immediate") delete o.changeRevealWhen;
  if (o.websiteUrl != null && !websiteAddress(o.websiteUrl)) delete o.websiteUrl;
  if (o.otherTargets && !Array.isArray(o.otherTargets)) throw Error();
  if (o.alt != null) o.alt = String(o.alt).slice(0, 300);
  validateType(o, mediaKeys);
  validatePhoto(o);
  if (o.site) o.site = parseSite(o.site).url;
  delete o.strokes;
  delete o.spawn;
  delete o.flipped;
  delete o.scored;
  if(o.sequence) {
    if(!Array.isArray(o.sequence)||o.sequence.some(k=>typeof k!=="string")) throw Error();
    o.sequence=o.sequence.map(k=>remap.get(k)||k);
  }
  delete o.step; delete o.placed; delete o.checked;
  if (o.reverse) o.reverse = remap.get(o.reverse) || o.reverse;
  if (typeof o.afterAsset === "string") o.afterAsset = remap.get(o.afterAsset) || o.afterAsset;
  else delete o.afterAsset;
  o.asset = remap.get(o.asset) || o.asset;
}
function validateProject(p, remap, mediaKeys) {
  if (!Array.isArray(p.pages) || !p.pages.length || typeof p.name !== "string")
    throw Error();
  if (!Array.isArray(p.recentColors)) delete p.recentColors;
  const pageIds = new Set();
  for (let page of p.pages) {
    if (page.linkId != null) {
      if (!safeId(page.linkId) || pageIds.has(page.linkId)) throw Error();
      pageIds.add(page.linkId);
    }
    if (page.pageName != null && typeof page.pageName !== "string")
      throw Error();
    if (
      page.guides &&
      (!Array.isArray(page.guides) ||
        page.guides.some(
          (g) => !["x", "y"].includes(g.axis) || !Number.isFinite(g.at),
        ))
    )
      throw Error();
    if (
      [page.width, page.height].some(
        (n) => n != null && (!Number.isInteger(n) || n < 320 || n > 4096),
      )
    )
      throw Error();
    if (!Array.isArray(page.items)) throw Error();
    if (
      page.color &&
      (typeof page.color !== "string" || !/^#[\da-f]{6}$/i.test(page.color))
    )
      throw Error();
    page.bg = remap.get(page.bg) || page.bg;
    for (let o of page.items) validateItem(o, remap, mediaKeys);
  }
}
function planExtras(x, remap, mediaKeys) {
  const list = (v) => (Array.isArray(v) ? v.filter(isObject) : []),
    keys = (v) => (Array.isArray(v) ? v.filter((k) => typeof k === "string") : []),
    builtIn = (k) =>
      [artwork, clipart, collectionArt].some((set) => Object.hasOwn(set, k)),
    keyOf = (k) => remap.get(k) || (builtIn(k) ? k : null);
  const kits = list(x.kits).map((k) => {
    if (typeof k.name !== "string" || !safeId(k.id) || !Array.isArray(k.items))
      throw Error();
    for (let o of k.items) validateItem(o, remap, mediaKeys);
    if (!draws({ id: "a", name: "a", pages: [{ ...blank(), items: k.items }] }))
      throw Error();
    return { name: k.name, id: k.id, items: k.items };
  });
  const motionPresets = list(x.motionPresets).map((m) => {
    if (typeof m.name !== "string" || !safeId(m.id)) throw Error();
    validateBundle(m);
    return m;
  });
  const folders = list(x.folders).filter(
    (f) => safeId(f.id) && typeof f.name === "string",
  );
  const pairs = (v) =>
    Object.entries(isObject(v) ? v : {})
      .map(([k, value]) => [keyOf(k), value])
      .filter(([k]) => k);
  return {
    kits,
    motionPresets,
    folders,
    projectFolders: list(x.projectFolders).filter(
      (f) => typeof f.name === "string" && f.name.trim(),
    ),
    names: pairs(x.names).filter(([, n]) => typeof n === "string"),
    filing: pairs(x.filing).filter(([, f]) => typeof f === "string"),
    trash: pairs(x.trash).filter(([, d]) => Number.isFinite(d)),
    favorites: keys(x.favorites).map(keyOf).filter(Boolean),
    recent: keys(x.recent).map(keyOf).filter(Boolean),
    faces: keys(x.favoriteFaces)
      .map((f) => mediaKeys.get(f) || (fonts.includes(f) ? f : null))
      .filter(Boolean),
  };
}
function validateBundle(b) {
  if (
    !Array.isArray(b.tracks) ||
    b.tracks.some((t) => !fxNames.includes(t?.name)) ||
    (b.path &&
      (!Array.isArray(b.path) ||
        b.path.some((p) => !Array.isArray(p) || !p.every(Number.isFinite))))
  )
    throw Error();
}
function applyExtras(x, added) {
  for (let part of ["kits", "motionPresets"]) {
    const list = (library[part] ??= []);
    for (let item of x[part]) {
      const twin = list.find((a) => a.id === item.id);
      if (!twin) list.push(item);
      else if (
        twin.name !== item.name ||
        JSON.stringify(twin.items || twin.tracks) !==
          JSON.stringify(item.items || item.tracks)
      )
        list.push({ ...item, id: uid() });
    }
  }
  // Add parents before children, so a damaged file cannot make a loop.
  const folderMap = new Map([["", ""]]);
  let waiting = x.folders;
  while (waiting.length) {
    let ready = waiting.filter((f) => folderMap.has(f.parent || ""));
    const orphan = !ready.length;
    if (orphan) ready = waiting.slice(0, 1);
    for (let f of ready) {
      const parent = orphan ? "" : folderMap.get(f.parent || "");
      let match = library.folders.find(
        (a) =>
          (a.parent || "") === parent &&
          a.name.toLowerCase() === f.name.toLowerCase(),
      );
      if (!match) {
        match = { id: uid(), parent, name: f.name };
        library.folders.push(match);
      }
      folderMap.set(f.id, match.id);
    }
    waiting = waiting.filter((f) => !ready.includes(f));
  }
  for (let [k, f] of x.filing)
    if (folderMap.get(f)) library.filing[k] ||= folderMap.get(f);
  for (let [k, n] of x.names) library.names[k] ??= n;
  for (let [k, d] of x.trash)
    if (Object.hasOwn(added.assets, k)) library.trash[k] = d;
  for (let f of x.projectFolders)
    if (!library.projectFolders.some((a) => a.name === f.name))
      library.projectFolders.push({ id: uid(), name: f.name });
  const join = (a, b) => [...new Set([...(a || []), ...b])];
  library.favorites = join(library.favorites, x.favorites);
  library.recent = join(library.recent, x.recent).slice(0, 80);
  library.favoriteFaces = join(library.favoriteFaces, x.faces);
}
$("#importer").onchange = async (e) => {
  try {
    const data = JSON.parse(await e.target.files[0].text());
    importData(isObject(data.library) ? libraryBackup(data.library) : data);
  } catch {
    alert(
      "This file is damaged or is not a Magic Class Kit .magic.json backup. Nothing was imported.",
    );
  }
  e.target.value = "";
};
// Throws, with nothing changed, unless everything in the file checks out.
function importData(data) {
    const batch = data.kitProjects || [data],
      added = { assets: {}, media: {} };
    if (!Array.isArray(batch) || !batch.length) throw Error();
    const x = data.kitProjects && isObject(data.extras) ? data.extras : null,
      restMap = new Map(),
      restMedia = new Map();
    added.sourceExtras = x;
    if (x) {
      mapAssets(x.assets || {}, restMap, added);
      mapMedia(x.media || {}, restMedia, added);
    }
    const plans = batch.map((entry) => {
      const { project: p, assets, media = {} } = entry,
        remap = new Map(restMap),
        mediaKeys = new Map(restMedia);
      mapAssets(assets, remap, added);
      mapMedia(media, mediaKeys, added);
      return { p, remap, mediaKeys, entry };
    });
    // Version and activity pictures may live in any part of the file.
    const allKeys = new Map(plans.flatMap((a) => [...a.remap])),
      allMedia = new Map(plans.flatMap((a) => [...a.mediaKeys]));
    const before = library;
    let extras = null;
    try {
      library = {
        ...before,
        assets: { ...before.assets, ...added.assets },
        media: { ...before.media, ...added.media },
      };
      for (let plan of plans) {
        const { remap, mediaKeys, entry } = plan;
        validateProject(plan.p, remap, mediaKeys);
        plan.fresh = { ...plan.p, id: uid() };
        if (!draws(plan.fresh)) throw Error();
        plan.versions = (
          Array.isArray(entry.versions) ? entry.versions : []
        ).map((s) => {
          if (!Number.isFinite(s.date) || typeof (s.label ?? "") !== "string")
            throw Error();
          validateProject(
            s.p,
            new Map([...allKeys, ...remap]),
            new Map([...allMedia, ...mediaKeys]),
          );
          const p = { ...s.p, id: plan.fresh.id };
          if (!draws(p)) throw Error();
          return { date: s.date, label: s.label || "", p };
        });
      }
      if (x) extras = planExtras(x, allKeys, allMedia);
    } finally {
      library = before;
    }
    // Everything checked out. Nothing above this line changes saved work.
    Object.assign(library.assets, added.assets);
    Object.assign(library.media, added.media);
    for (let [k, m] of Object.entries(added.media))
      if (m.kind === "font")
        loadFace(k, m).catch(() => toast("Unable to load font"));
    if (extras) applyExtras(extras, added);
    const imported = plans.map(({ fresh: p, versions, entry }) => {
      if (data.kitProjects) {
        let folder;
        if (typeof entry.folder === "string" && entry.folder.trim()) {
          folder = library.projectFolders.find((f) => f.name === entry.folder);
          if (!folder) {
            folder = { id: uid(), name: entry.folder };
            library.projectFolders.push(folder);
          }
        }
        library.desks[p.id] = {
          versions,
          folder: folder?.id,
          star: !!entry.star,
          template: !!entry.template,
          trashed: +entry.trashed || undefined,
        };
      }
      return p;
    });
    library.projects.push(...imported);
    openProject(
      imported.find((p) => !library.desks[p.id]?.trashed) || project,
    );
    if (imported.length > 1) {
      homeView = "recent";
      homeQuery = "";
      projects();
    } else toast("Imported a new copy");
}
// ---- A second copy in a file on this Mac (Mac app only) ----
// The browser copy stays first and fast. The helper writes the same library to
// a file, so clearing the browser or changing profiles does not lose work.
let diskState = "", // "" when there is no helper, then "ok" or "failed"
  diskFolder = "",
  diskRecoveryNotice = "",
  diskQueued = null,
  diskTimer,
  diskBusy = false,
  diskAgain = false;
const diskCall = (url, options = {}) =>
  fetch(url, { ...options, headers: { "x-kit": "1", ...options.headers } });
const diskRequest = (req) =>
  new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
const diskStore = (mode) => db.transaction("state", mode).objectStore("state");
// Capture signatures before the file's project objects may become live.
function diskCheckpoint({ rev, at, library: snapshot }) {
  return { rev, at, projects: snapshot ? diskProjectSignatures(snapshot) : null };
}
function putDiskCheckpoint(store, { rev, at, projects }) {
  store.put(at, "diskAt");
  store.put(rev, "diskRev");
  store.put(projects ? { rev, projects } : null, "diskProjectSigs");
}
const syncedWith = (checkpoint, store = diskStore("readwrite")) => {
  const done = transactionDone(store.transaction);
  putDiskCheckpoint(store, checkpoint);
  return done;
};
async function adoptDiskIfUnchanged(data, checkpoint, browserRev, diskRev) {
  const store = diskStore("readwrite"), tx = store.transaction,
    done = transactionDone(tx);
  const browser = store.get("rev"), disk = store.get("diskRev");
  let adopted = false;
  disk.onsuccess = () => {
    if (browser.result !== browserRev || disk.result !== diskRev) return;
    store.put(data.library, "library");
    store.put(data.rev, "rev");
    putDiskCheckpoint(store, checkpoint);
    adopted = true;
  };
  await done;
  return adopted;
}
async function diskInfo() {
  if (location.protocol !== "http:" || location.hostname !== "127.0.0.1") return null;
  try {
    const res = await diskCall("/library/rev", { signal: AbortSignal.timeout(5000) });
    if (res.status === 404) return null;
    if (!res.ok) throw Error();
    // Another small web server may answer every address. That is not the helper.
    const info = await res.json().catch(() => null);
    if (typeof info?.rev !== "string") return null;
    diskState = "ok";
    diskFolder = info.folder;
    if (info.recovery) {
      const { day, rescue } = info.recovery;
      diskRecoveryNotice = (day ? "Recovered the Mac copy from " + day + ". " :
        "The Mac copy needed recovery. ") +
        (rescue ? "The damaged original is retained in Daily copies as " + rescue + "." : "");
    }
    return info;
  } catch {
    diskState = "failed";
    return null;
  }
}
async function diskRead() {
  const res = await diskCall("/library");
  if (!res.ok) throw Error("Saved file could not be read");
  const data = await res.json();
  if (!data.library?.projects?.length) throw Error("Saved file is empty");
  return data;
}
// The file was changed by another browser or put back by hand. Keep everything
// from both. If a project differs, the file's copy goes to Version history.
function diskMerge(theirs, show = true, { baseline = null, unknown = false, incomingRecoveryReason = "unseen edits" } = {}) {
  const base = baseSigs;
  baseSigs = null;
  try {
    // Use the last acknowledged disk project signatures just for tombstones;
    // the rest of the merge remains a conservative union of both copies.
    const result = mergeLibrary(theirs, { purgeBaseline: baseline, recoverUnknown: unknown, incomingRecoveryReason });
    if (show) afterMerge(result);
    return result;
  } finally {
    baseSigs = base;
  }
}
// Writing a very large library takes a moment, so do it less often.
let diskPause = 1200;
function saveToDisk(ms = diskPause) {
  if (!diskState || !db) return;
  clearTimeout(diskTimer);
  diskTimer = setTimeout(writeDisk, ms);
}
async function writeDisk() {
  if (diskBusy) return (diskAgain = true);
  if (diskState === "pending" && !idleEditor()) return saveToDisk(3000);
  const queued = diskQueued;
  diskBusy = true;
  diskAgain = false;
  const began = performance.now();
  let ok = false, deferred = false;
  try {
    ok = await navigator.locks.request("MagicClassStudio1-disk", async () => {
      for (let tries = 0; tries < 4; tries++) {
        const store = diskStore("readonly"),
          [lib, rev, base] = await Promise.all(
            ["library", "rev", "diskRev"].map((k) => diskRequest(store.get(k))),
          );
        if (!lib || rev === base) return true;
        const at = Date.now();
        const checkpoint = diskCheckpoint({ rev, at, library: lib });
        const res = await diskCall("/library", {
          method: "PUT",
          headers: { "x-kit-base": base || "" },
          body: new Blob([
            '{"rev":' + JSON.stringify(rev) + ',"at":' + at + ',"library":' + JSON.stringify(lib) + "}",
          ]),
        });
        if (res.ok) {
          await syncedWith(checkpoint);
          return true;
        }
        if (res.status !== 409) return false;
        const there = await res.text();
        if (there) {
          const data = await diskRead();
          const checkpoint = diskCheckpoint(data);
          const conflict = { data, checkpoint, expectedBase: base };
          if (!await saveNow({ diskConflict: conflict })) {
            deferred = !!conflict.deferred;
            return false;
          }
        } else await syncedWith({ rev: "", at: 0, projects: null });
      }
      return false;
    });
  } catch (e) {
    console.error(e);
  }
  diskPause = clamp((performance.now() - began) * 8, 1200, 10000);
  diskBusy = false;
  if (ok && diskQueued === queued) diskQueued = null;
  diskState = ok ? "ok" : deferred ? "pending" : "failed";
  if (saveLabel.startsWith("Saved") || saveLabel === "Updating Mac…") {
    saveLabel = savedLabel();
    if ($("#status")) $("#status").textContent = saveLabel;
  }
  if ($("#storageNote")) $("#storageNote").textContent = storageNote();
  if (diskAgain) saveToDisk();
  else if (!ok) saveToDisk(deferred ? 3000 : 30000);
}
if (sharedActivity) startPlayer();
else init();
