// Keep plain text as the source for layers, interactions and older projects.
// Runs use UTF-16 offsets, matching the browser's selection API.
const faceGroups = {
  Playful: [
    "Rounded",
    "Chalkboard SE",
    "Comic Sans MS",
    "Chalkduster",
    "Noteworthy",
    "Marker Felt",
  ],
  Handwriting: [
    "Bradley Hand",
    "Brush Script MT",
    "Snell Roundhand",
    "Apple Chancery",
    "SignPainter",
  ],
  Print: [
    "Arial",
    "Avenir Next",
    "Trebuchet MS",
    "Verdana",
    "Futura",
    "Gill Sans",
    "Helvetica Neue",
    "Geneva",
  ],
  Bold: ["Impact", "Arial Black", "Copperplate", "Phosphate"],
  Storybook: [
    "Georgia",
    "Baskerville",
    "Cochin",
    "Didot",
    "Palatino",
    "Papyrus",
    "Luminari",
  ],
  Typewriter: ["Courier New", "American Typewriter", "Andale Mono"],
};
for (const f of Object.values(faceGroups).flat())
  if (!fonts.includes(f)) fonts.push(f);
const typeEffects = {
  plain: "Plain",
  rainbow: "Rainbow",
  hollow: "Hollow",
  trace: "Tracing",
  border: "Outline",
  sticker: "Sticker",
  lift: "Lift",
  glow: "Glow",
  splice: "Splice",
  shadow: "Shadow",
};
const spectrum = [
  "#e22e59",
  "#de650a",
  "#c79704",
  "#008d5f",
  "#0879d2",
  "#7448dc",
  "#bd369e",
];
const letters = new Intl.Segmenter(undefined, { granularity: "grapheme" });
function faceName(f) {
  if ((savedLessons.pack?.media[f]||library.media[f])?.kind === "font" && /^[a-f0-9-]+$/i.test(f))
    return "custom" + f;
  return fonts.includes(f) && f !== "Rounded" ? f : "Arial Rounded MT Bold";
}
function familyCSS(f) {
  return "font-family:'" + faceName(f) + "',system-ui;";
}
function runStyle(m) {
  let css = "";
  if (m.font) css += familyCSS(m.font);
  if (m.size) css += "font-size:" + clamp(Number(m.size), 1, 2000) + "px;";
  if (m.color) css += "color:" + hex(m.color, "#242338") + ";";
  if (m.bold != null) css += "font-weight:" + (m.bold ? 800 : 400) + ";";
  if (m.italic != null)
    css += "font-style:" + (m.italic ? "italic" : "normal") + ";";
  if (m.underline != null)
    css += "text-decoration:" + (m.underline ? "underline" : "none") + ";";
  return css;
}
function runMap(o) {
  const map = new Array(o.text.length);
  for (let { from, to, ...style } of o.runs || []) map.fill(style, from, to);
  return map;
}
function packRuns(o, map) {
  let runs = [];
  for (let i = 0; i < map.length;) {
    let a = map[i],
      j = i + 1;
    while (j < map.length && map[j] === a) j++;
    if (a && Object.keys(a).length) runs.push({ ...a, from: i, to: j });
    i = j;
  }
  if (runs.length) o.runs = runs;
  else delete o.runs;
}
function replaceWords(o, next, at) {
  const old = o.text;
  if (old === next) return;
  if (o.runs?.length) {
    let map = runMap(o),
      start = 0,
      tail = 0;
    while (
      start < Math.min(old.length, next.length, at ?? Infinity) &&
      old[start] === next[start]
    )
      start++;
    while (
      tail < Math.min(old.length, next.length) - start &&
      old[old.length - tail - 1] === next[next.length - tail - 1]
    )
      tail++;
    let carry =
      map[start > 0 && old.length - tail === start ? start - 1 : start];
    packRuns(
      o,
      map
        .slice(0, start)
        .concat(
          new Array(next.length - tail - start).fill(carry),
          map.slice(old.length - tail),
        ),
    );
  }
  o.text = next;
}
function removeOverrides(o, key) {
  if (!o.runs) return;
  if (!key) {
    delete o.runs;
    return;
  }
  for (let m of o.runs) delete m[key];
  packRuns(o, runMap(o));
}
function textChunks(o, edit = false) {
  let chunks = [],
    index = 0;
  if (!edit && o.letterEffect === "rainbow") {
    let map = runMap(o),
      i = 0;
    for (let { segment: s, index: j } of letters.segment(o.text)) {
      let m = { color: spectrum[i % spectrum.length], ...map[j] };
      if (s.trim()) i++;
      chunks.push([s, m]);
    }
    return chunks;
  }
  for (let m of o.runs || []) {
    if (m.from > index) chunks.push([o.text.slice(index, m.from), {}]);
    chunks.push([o.text.slice(m.from, m.to), m]);
    index = m.to;
  }
  if (index < o.text.length) chunks.push([o.text.slice(index), {}]);
  return chunks;
}
function styledWords(o, edit = false) {
  return textChunks(o, edit)
    .map(([s, m]) => {
      let css = runStyle(m);
      return css ? '<span style="' + css + '">' + esc(s) + "</span>" : esc(s);
    })
    .join("");
}
function arcMetrics(o) {
  let pad = +o.pad || 0,
    w = Math.max(1, o.w - 2 * pad),
    size = Math.max(o.size, ...(o.runs || []).map((m) => m.size || 0));
  let rise = (Math.abs(o.curve || 0) * w) / 300;
  return { w, size, rise, h: Math.ceil(size * 1.55 + rise) };
}
function arcWords(o) {
  const id = "curve" + uid(),
    { w, h, size, rise } = arcMetrics(o);
  const inset = Math.min(w * 0.15, size * 0.52),
    base = size * 1.1 + (o.curve > 0 ? rise : 0),
    swing = rise * (o.curve > 0 ? -2 : 2);
  const chunks = textChunks(o);
  const spans = chunks
    .map(
      ([s, m]) =>
        '<tspan style="' +
        runStyle(m) +
        '">' +
        esc(s.replace(/\n/g, " ")) +
        "</tspan>",
    )
    .join("");
  const path =
    "M" +
    inset +
    " " +
    base +
    " Q" +
    w / 2 +
    " " +
    (base + swing) +
    " " +
    (w - inset) +
    " " +
    base;
  // Fit long titles along a single path without stretching short labels.
  const ctx = (arcWords.ctx ??= document
    .createElement("canvas")
    .getContext("2d"));
  let length = 0;
  for (const [s, m] of chunks) {
    ctx.font =
      ((m.italic ?? o.italic) ? "italic " : "") +
      ((m.bold ?? o.bold ?? true) ? "800 " : "400 ") +
      (m.size || o.size) +
      'px "' +
      faceName(m.font || o.font) +
      '",system-ui';
    length += ctx.measureText(s).width + Number(o.spacing || 0) * s.length;
  }
  const max = Math.max(1, w - inset * 2 - 2);
  const fit =
    length > max
      ? ' textLength="' + max + '" lengthAdjust="spacingAndGlyphs"'
      : "";
  return `<svg class="typeArc" style="height:${h}px" viewBox="0 0 ${w} ${h}"><defs><path id="${id}" d="${path}"/></defs><text text-anchor="middle" fill="currentColor"><textPath href="#${id}" startOffset="50%"${fit}>${spans}</textPath></text></svg>`;
}
function textArt(o, edit = false) {
  const effect =
    !edit && Object.hasOwn(typeEffects, o.letterEffect)
      ? o.letterEffect
      : "plain";
  const bg = o.labelFill
    ? "background:" +
      hex(o.labelColor, "#fff0b5") +
      ";border-radius:" +
      Number(o.radius ?? 18) +
      "px;"
    : "";
  const align = ["left", "right"].includes(o.align) ? o.align : "center";
  const val = ["start", "end"].includes(o.valign) ? o.valign : "center";
  const curved = !edit && o.curve && !o.text.includes("\n") && o.text.trim();
  const body = curved ? arcWords(o) : styledWords(o, edit);
  return `<div class="art txt type-${effect}" style="${familyCSS(o.font)}color:${hex(o.color, "#242338")};font-size:${+o.size}px;font-weight:${o.bold === false ? 400 : 800};font-style:${o.italic ? "italic" : "normal"};text-align:${align};letter-spacing:${Number(o.spacing || 0)}px;line-height:${Number(o.leading || 1.13)};text-decoration:${o.underline ? "underline" : "none"};padding:${Number(o.pad || 0)}px;align-items:${val};--accent:${hex(o.accent, "#7434de")};${bg}"><div style="width:100%;min-width:0">${body}</div></div>`;
}
function reflowType(o) {
  if (o?.text == null) return;
  if (o.tight && !o.curve) {
    let obj = { ...o, w: Math.min(W(), o.wrapWidth || W()) };
    const { w, h } = measureTextBox(obj, true);
    const ax = o.align === "left" ? 0 : o.align === "right" ? 1 : 0.5;
    o.x = clamp(o.x + (o.w - w) * ax, 0, Math.max(0, W() - w));
    o.y = clamp(o.y + (o.h - h) * 0.5, 0, Math.max(0, H() - h));
    o.w = w;
    o.h = Math.min(H(), h);
  } else {
    o.h = Math.min(H(), Math.max(o.h, measureTextBox(o).h));
    o.y = clamp(o.y, 0, H() - o.h);
  }
}
function validateType(o, mediaKeys) {
  if (o.text == null) return;
  if (typeof o.text !== "string") throw Error();
  for (let [key, min, max] of [
    ["pad", 0, 100],
    ["radius", 0, 200],
    ["curve", -100, 100],
    ["wrapWidth", 1, 4096],
  ])
    if (
      o[key] != null &&
      (!Number.isFinite(o[key]) || o[key] < min || o[key] > max)
    )
      throw Error();
  if (!o.runs) return;
  if (!Array.isArray(o.runs)) throw Error();
  let end = 0;
  for (let r of o.runs) {
    if (
      !Number.isInteger(r.from) ||
      !Number.isInteger(r.to) ||
      r.from < end ||
      r.to <= r.from ||
      r.to > o.text.length ||
      (r.size != null &&
        (!Number.isFinite(r.size) || r.size < 1 || r.size > 2000))
    )
      throw Error();
    end = r.to;
    if (mediaKeys.has(r.font)) r.font = mediaKeys.get(r.font);
  }
}
let writing = null;
function readSelection() {
  let s = window.getSelection(),
    ed = writing?.el;
  if (
    !ed ||
    !s.rangeCount ||
    !ed.contains(s.anchorNode) ||
    !ed.contains(s.focusNode)
  )
    return;
  const r = s.getRangeAt(0),
    before = r.cloneRange();
  before.selectNodeContents(ed);
  before.setEnd(r.startContainer, r.startOffset);
  writing.from = before.toString().length;
  writing.to = writing.from + r.toString().length;
}
document.addEventListener("selectionchange", readSelection);
function writeSelection() {
  const { el, from, to } = writing;
  el.focus({ preventScroll: true });
  let cursor = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  let range = document.createRange(),
    at = 0,
    start = false;
  range.selectNodeContents(el);
  for (let n = cursor.nextNode(); n; n = cursor.nextNode()) {
    let next = at + n.length;
    if (!start && from <= next) {
      range.setStart(n, from - at);
      start = true;
    }
    if (to <= next) {
      range.setEnd(n, to - at);
      break;
    }
    at = next;
  }
  const s = getSelection();
  s.removeAllRanges();
  s.addRange(range);
}
function updateInline(repaint) {
  const { o, el } = writing;
  if (repaint) {
    el.innerHTML = styledWords(o, true);
    writeSelection();
  }
  const field = $("textarea[data-field=text]");
  if (field) field.value = o.text;
  if (o.tight && !o.curve) reflowType(o);
  else {
    let height = Math.max(
      24,
      el.scrollHeight + 2 * Number(o.pad || 0),
      writing.startHeight,
    );
    o.h = Math.min(H(), height);
    o.y = clamp(writing.startY, 0, H() - o.h);
  }
  node(o).style.cssText = pos(o);
  writing.dirty = true;
  persist();
}
function formatSelection(key, value) {
  const { o, from, to } = writing;
  const a = from === to ? 0 : from,
    b = from === to ? o.text.length : to;
  if (!b) return;
  remember();
  let map = runMap(o);
  if (value === undefined) value = !(map[a]?.[key] ?? o[key] ?? key === "bold");
  const cache = new Map();
  for (let i = a; i < b; i++) {
    let was = map[i];
    if (!cache.has(was))
      cache.set(was, key === "clear" ? undefined : { ...was, [key]: value });
    map[i] = cache.get(was);
  }
  packRuns(o, map);
  if (key === "color") trackColor(value);
  writing.typed = false;
  updateInline(true);
}
function startWriting(o) {
  if (
    !o ||
    o.text == null ||
    o.locked ||
    o.editHidden ||
    playing ||
    writing ||
    cropping ||
    bgDraft
  )
    return;
  sel = o.id;
  extra = [];
  right = "Design";
  clearHolds();
  render();
  const n = node(o);
  $(".quickTools")?.remove();
  n.classList.add("writing");
  n.querySelector(".baseMotion").innerHTML = textArt(o, true);
  const el = n.querySelector(".txt>div");
  el.contentEditable = "plaintext-only";
  el.setAttribute("role", "textbox");
  el.setAttribute("aria-label", "Edit on canvas");
  el.spellcheck = false;
  let bar = $(".bar");
  writing = {
    o,
    el,
    from: 0,
    to: o.text.length,
    startHeight: o.h,
    startY: o.y,
    bar: bar.innerHTML,
  };
  bar.classList.add("letterBar");
  bar.innerHTML = `<button data-inline="bold" title="Bold"><b>B</b></button><button data-inline="italic" title="Italic"><i>I</i></button><button data-inline="underline" title="Underline"><u>U</u></button><input type="color" id="wordColor" title="Selection color" aria-label="Selection color" value="${hex(o.color, "#242338")}"><select id="wordFont" aria-label="Selection font"><option value="">Font</option>${allFaces()
    .map(
      ([k, label]) =>
        '<option value="' + esc(k) + '">' + esc(label) + "</option>",
    )
    .join(
      "",
    )}</select><input type="number" min="8" max="220" id="wordSize" aria-label="Selection size" value="${Math.round(o.size)}"><button data-inline="clear" title="Clear selection formatting">Clear</button><button data-inline="done" class="primary">Done</button>`;
  bar.querySelectorAll("button").forEach((b) => {
    b.onmousedown = (e) => e.preventDefault();
    b.onclick = () =>
      b.dataset.inline === "done"
        ? finishWriting(true)
        : formatSelection(b.dataset.inline);
  });
  $("#wordColor").onchange = (e) => formatSelection("color", e.target.value);
  $("#wordSize").onchange = (e) => {
    if (e.target.value) formatSelection("size", clamp(+e.target.value, 8, 220));
  };
  $("#wordSize").onkeydown = (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      e.stopPropagation();
      e.target.blur();
    }
  };
  $("#wordFont").onchange = (e) => {
    if (e.target.value) formatSelection("font", e.target.value);
    e.target.value = "";
  };
  el.onbeforeinput = () => {
    readSelection();
    writing.at = writing.from;
  };
  el.oninput = () => {
    if (!writing.typed) {
      remember();
      writing.typed = true;
    }
    let next = el.textContent.replace(/\r\n?/g, "\n");
    replaceWords(o, next, writing.at);
    readSelection();
    updateInline(false);
  };
  el.onkeydown = (e) => {
    if (e.isComposing) return;
    if (e.key === "Escape" || ((e.ctrlKey || e.metaKey) && e.key === "Enter")) {
      e.preventDefault();
      e.stopPropagation();
      finishWriting(true);
      return;
    }
    if (e.ctrlKey || e.metaKey) {
      let k = { b: "bold", i: "italic", u: "underline" }[e.key.toLowerCase()];
      if (k) {
        e.preventDefault();
        formatSelection(k);
      }
      if (e.key.toLowerCase() === "z") {
        e.preventDefault();
        e.stopPropagation();
        finishWriting(true);
        act(e.shiftKey ? "redo" : "undo");
      }
    }
  };
  fit();
  $(".quickTools")?.remove();
  writeSelection();
}
function finishWriting(redraw = false) {
  if (!writing) return;
  if (document.activeElement?.id === "wordSize") document.activeElement.blur();
  const { o, dirty, bar } = writing;
  writing = null;
  if (dirty) {
    reflowType(o);
    persist();
  }
  if (redraw) {
    render();
    return;
  }
  const n = node(o);
  if (!n) return;
  n.classList.remove("writing");
  n.querySelector(".baseMotion").innerHTML = textArt(o);
  n.style.cssText = pos(o);
  $(".bar").classList.remove("letterBar");
  $(".bar").innerHTML = bar;
  const mini = $(".page.active .frame");
  if (mini)
    mini.innerHTML = scene(page(), Math.min(96 / W(), 67.2 / H()), true);
  $("[data-act=undo]").disabled = !historyStack.length;
  $("[data-act=redo]").disabled = !future.length;
  drawEditorTools();
}
function writingTarget(e) {
  return e.target.closest?.(".writing,.letterBar");
}
document.addEventListener(
  "pointerdown",
  (e) => {
    if (!writing) return;
    if (writingTarget(e)) {
      readSelection();
      return;
    }
    finishWriting();
  },
  true,
);
document.addEventListener(
  "contextmenu",
  (e) => {
    if (writing && writingTarget(e)) e.stopPropagation();
  },
  true,
);
function allFaces() {
  return [
    ...fonts.map((f) => [f, f]),
    ...mediaOf("font").map(([k, m]) => [k, m.name]),
  ];
}
function fontBook(o) {
  library.favoriteFaces ??= [];
  let group = "All",
    query = "";
  dialog.innerHTML = `<div id="fontBook" class="stack"><div class="spread"><h2>Choose a font</h2>${btn("dismiss", "X", "", "", "Close")}</div><div class="pair"><input type="search" id="fontQuery" placeholder="Find a font" aria-label="Search fonts"><input id="sampleWords" aria-label="Preview words" placeholder="Preview words" value="${esc(o.text.split("\n")[0].slice(0, 32) || "Aa Bb 123")}"></div><div class="row faceTabs">${["All", "Favorites", "Uploaded", ...Object.keys(faceGroups)].map((g) => '<button data-group="' + g + '">' + g + "</button>").join("")}</div><div id="faceList"></div></div>`;
  dialog.showModal();
  function paint() {
    let list = allFaces().filter(
      ([k, label]) =>
        label.toLowerCase().includes(query) &&
        (group === "All" ||
          (group === "Uploaded"
            ? library.media[k]?.kind === "font"
            : group === "Favorites"
              ? library.favoriteFaces.includes(k)
              : faceGroups[group]?.includes(k))),
    );
    $("#faceList").innerHTML =
      list
        .map(
          ([k, label]) =>
            `<div class="faceChoice ${(o.font || "Rounded") === k ? "picked" : ""}"><button data-choose="${esc(k)}"><small>${esc(label)}</small><span style="${familyCSS(k)}">${esc($("#sampleWords").value || "Aa Bb 123")}</span></button><button data-favorite="${esc(k)}" aria-pressed="${library.favoriteFaces.includes(k)}" title="Favorite ${esc(label)}">${icon("Star")}</button></div>`,
        )
        .join("") +
      '<p class="wide">' +
      (group === "Uploaded"
        ? "Add your own fonts under Media → Upload font."
        : !list.length
          ? "No matches. Try another group or star a favorite."
          : "") +
      "</p>";
    for (let b of dialog.querySelectorAll("[data-group]"))
      b.setAttribute("aria-pressed", b.dataset.group === group);
  }
  $("#fontQuery").oninput = (e) => {
    query = e.target.value.trim().toLowerCase();
    paint();
  };
  $("#sampleWords").oninput = paint;
  $("#fontBook").onclick = (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    const { group: g, choose, favorite } = b.dataset;
    if (g) {
      group = g;
      paint();
      $("#faceList").scrollTop = 0;
    }
    if (favorite) {
      let f = library.favoriteFaces;
      library.favoriteFaces = f.includes(favorite)
        ? f.filter((k) => k !== favorite)
        : [...f, favorite];
      persist();
      paint();
    }
    if (choose) {
      dialog.close();
      commit(() => {
        o.font = choose;
        removeOverrides(o, "font");
        reflowType(o);
      });
    }
  };
  paint();
}
function typeTools(o) {
  let effect = o.letterEffect || "plain";
  return (
    '<div class="typeActions">' +
    btn("changeWords:upper", null, "ABC", "outline", "Uppercase") +
    btn("changeWords:lower", null, "abc", "outline", "Lowercase") +
    btn("changeWords:bullets", null, "• ≡", "outline", "Toggle bullets") +
    btn("changeWords:numbers", null, "1. ≡", "outline", "Toggle numbering") +
    '</div><h3>Text effects</h3><div class="typeTiles">' +
    Object.entries(typeEffects)
      .map(
        ([key, name]) =>
          `<button data-act="letterFx:${key}" aria-pressed="${key === effect}" class="typeTile"><span class="type-${key}">${key === "rainbow" ? styledWords({ text: "Aa", letterEffect: "rainbow" }) : "Aa"}</span>${name}</button>`,
      )
      .join("") +
    "</div>" +
    (["border", "sticker", "glow", "splice", "shadow", "trace"].includes(effect)
      ? swatch(o, "accent", "Effect color", "#7434de")
      : "") +
    (o.text.includes("\n")
      ? "<p>Use one line of text to curve it.</p>"
      : range(o, "curve", "Curve", -100, 100, 0) +
        (o.curve ? btn("straighten", null, "Straighten", "outline") : "")) +
    "<h3>Text box</h3>" +
    check("tight", "Auto-fit as I type", o) +
    options(
      "valign",
      [
        ["start", "Align top"],
        ["center", "Center vertically"],
        ["end", "Align bottom"],
      ],
      o.valign || "center",
    ) +
    range(o, "pad", "Padding", 0, 60, 0) +
    check("labelFill", "Background", o) +
    (o.labelFill
      ? swatch(o, "labelColor", "Fill", "#fff0b5") +
        range(o, "radius", "Corners", 0, 100, 18)
      : "") +
    (o.runs?.length
      ? btn("clearType", null, "Clear word styles", "outline")
      : "")
  );
}
function typeAction(k, v, o) {
  if (o?.text == null) return false;
  switch (k) {
    case "changeWords":
      commit(() => transformWords(o, v));
      break;
    case "typeHere":
      startWriting(o);
      break;
    case "fontBook":
      fontBook(o);
      break;
    case "letterFx":
      commit(() => {
        o.letterEffect = v;
      });
      break;
    case "straighten":
      commit(() => {
        o.curve = 0;
        reflowType(o);
      });
      break;
    case "clearType":
      commit(() => {
        delete o.runs;
        reflowType(o);
      });
      break;
    default:
      return false;
  }
  return true;
}
function transformWords(o, kind) {
  const source = runMap(o),
    map = [];
  let next = "",
    at = 0,
    index = 1;
  const lines = o.text.split("\n");
  const marker = kind === "bullets" ? /^• / : /^\d+\. /;
  const clear = lines.filter(Boolean).every((s) => marker.test(s));
  for (let line of lines) {
    if (at) {
      next += "\n";
      map.push(source[at - 1]);
    }
    if (kind === "bullets" || kind === "numbers") {
      const old = line.match(/^(?:• |\d+\. )/)?.[0] || "";
      const prefix =
        clear || !line ? "" : kind === "bullets" ? "• " : index++ + ". ";
      next += prefix + line.slice(old.length);
      for (let i = 0; i < prefix.length; i++) map.push(undefined);
      for (let i = old.length; i < line.length; i++) map.push(source[at + i]);
    } else
      for (let { segment, index: i } of letters.segment(line)) {
        const word =
          kind === "upper" ? segment.toUpperCase() : segment.toLowerCase();
        next += word;
        for (let j = 0; j < word.length; j++) map.push(source[at + i]);
      }
    at += line.length + 1;
  }
  o.text = next;
  packRuns(o, map);
  reflowType(o);
}
