// Effects use independent layers but one clock. Each track gets the full
// cycle length so loops stay synchronized, including delays and holds.
const catalogs = {
  Enter: [
    "Fade",
    "Pop in",
    "Slide in",
    "Drop in",
    "Rise",
    "Unfold",
    "Spin in",
    "Zoom in",
  ],
  Emphasis: [
    "Bounce",
    "Wiggle",
    "Pulse",
    "Spin",
    "Shake",
    "Jelly",
    "Flip",
    "Flash",
  ],
  Loop: ["Float", "Sway", "Breathe", "Orbit", "Rock", "Twirl", "Hop", "Drift"],
  Exit: [
    "Fade out",
    "Shrink",
    "Slide out",
    "Fall",
    "Lift",
    "Fold",
    "Spin out",
    "Zoom out",
  ],
};
const fxNames = [...Object.values(catalogs).flat(), "Path"];
const directions = {
  "Slide in": "Left",
  "Drop in": "Top",
  Rise: "Bottom",
  "Slide out": "Right",
  Fall: "Bottom",
  Lift: "Top",
};
const tempos = {
  Smooth: "ease-in-out",
  Steady: "linear",
  Accelerate: "ease-in",
  Decelerate: "ease-out",
};
let fxTab = "Emphasis",
  trackIndex = 0,
  lastObject = null,
  playTiles = !matchMedia("(prefers-reduced-motion: reduce)").matches,
  editingPath = false;
const seconds = (ms) => +(ms / 1000).toFixed(2);
const msValue = (v, f, min, max) =>
  Number.isFinite(+v) ? clamp(Math.round(+v), min, max) : f;
const isExit = (f) => catalogs.Exit.includes(f);
const isEnter = (f) => catalogs.Enter.includes(f);
function tracks(o) {
  if (Array.isArray(o.tracks)) return o.tracks;
  if (!o.anim && !o.path?.length) return [];
  return [
    {
      name: o.path?.length ? "Path" : o.anim,
      duration: msValue(o.duration, 900, 100, 30000),
      delay: 0,
      times: 1,
      join: "With",
    },
  ];
}
function writeTracks(o, items) {
  o.tracks = items;
  o.anim = items[0]?.name || "";
  if (!items.some((t) => t.name === "Path")) delete o.path;
  if (!items.length) {
    o.loop = false;
    o.auto = false;
    delete o.tapPlay;
    o.cycles = 1;
    o.startDelay = 0;
  }
}
function arrange(items) {
  let end = 0,
    base = 0;
  const rows = items.map((t, i) => {
    if (i && t.join === "After") base = end;
    let start = base + msValue(t.delay, 0, 0, 30000),
      times = msValue(t.times, 1, 1, 20),
      duration = msValue(t.duration, 900, 100, 30000);
    end = Math.max(end, start + duration * times);
    return { ...t, start, duration, times };
  });
  return { rows, total: end };
}
function frames(t, o, mini = false) {
  let name = t.name,
    angle = t.reverse ? -1 : 1,
    amt = clamp(+t.amount || 100, 10, 250) / 100;
  let spin = (n) => "rotate(" + n * angle + "deg)",
    scale = (n) => "scale(" + n + ")";
  const x = (n) => "translateX(" + n * amt + "%)",
    y = (n) => "translateY(" + n * amt + "%)",
    turn = (n) => spin(n * amt);
  const seq = (...transforms) => transforms.map((transform) => ({ transform }));
  const appear = (...transforms) =>
    transforms.map((transform, i) => ({ transform, opacity: i === 0 ? 0 : 1 }));
  const zero = "none";
  if (name === "Path")
    return (
      o.path?.length
        ? o.path
        : [
            [0, 0],
            [60, -35],
            [105, 0],
          ]
    ).map(([dx, dy]) => ({
      transform: "translate(" + dx + "px," + dy + "px)",
    }));
  if (Object.hasOwn(directions, name)) {
    let d = t.direction || directions[name],
      horizontal = ["Left", "Right"].includes(d),
      pos = horizontal ? o.x : o.y,
      size = horizontal ? o.w : o.h,
      edge = ["Left", "Top"].includes(d)
        ? -(pos + size + 4)
        : (horizontal ? W() : H()) - pos + 4;
    let start =
      "translate" +
      (horizontal ? "X" : "Y") +
      "(" +
      (mini ? Math.sign(edge) * 135 + "%" : edge + "px") +
      ")";
    return isExit(name) ? appear(start, zero).reverse() : appear(start, zero);
  }
  switch (name) {
    case "Fade":
      return [{ opacity: 0 }, { opacity: 1 }];
    case "Fade out":
      return [{ opacity: 1 }, { opacity: 0 }];
    case "Pop in":
      return appear(scale(0.05), scale(1.17), scale(0.94), scale(1));
    case "Unfold":
      return appear("scaleY(0)", "scaleY(1.05)", "scaleY(1)");
    case "Spin in":
      return appear(spin(-280) + " scale(.1)", spin(0) + " scale(1)");
    case "Zoom in":
      return appear(scale(2), scale(1));
    case "Shrink":
      return appear(scale(0.01), scale(1)).reverse();
    case "Fold":
      return appear("scaleX(0)", "scaleX(1)").reverse();
    case "Spin out":
      return [
        { opacity: 1, transform: spin(0) + " scale(1)" },
        { opacity: 0, transform: spin(320) + " scale(.01)" },
      ];
    case "Zoom out":
      return appear(scale(2), scale(1)).reverse();
    case "Wiggle":
      return seq(zero, turn(-16), turn(17), turn(-12), turn(9), zero);
    case "Pulse":
      return seq(zero, scale(1 + 0.26 * amt), zero);
    case "Spin":
      return seq(spin(0), spin(360));
    case "Twirl":
      return seq(
        spin(0) + " scale(1)",
        spin(180) + " scale(.58)",
        spin(360) + " scale(1)",
      );
    case "Shake":
      return seq(zero, x(-12), x(12), x(-11), x(11), x(-5), zero);
    case "Flip":
      return seq("rotateY(0deg)", "rotateY(360deg)");
    case "Jelly":
      return seq(
        zero,
        "scale(1.23,.72)",
        "scale(.8,1.19)",
        "scale(1.1,.9)",
        zero,
      );
    case "Flash":
      return [1, 0.16, 1, 0.16, 1].map((opacity) => ({ opacity }));
    case "Float":
      return seq(zero, y(-20), zero);
    case "Sway":
      return seq(
        zero,
        x(14) + " " + turn(11),
        zero,
        x(-14) + " " + turn(-11),
        zero,
      );
    case "Breathe":
      return seq(zero, scale(1 + 0.115 * amt), zero);
    case "Orbit":
      return Array.from({ length: 25 }, (_, i) => ({
        transform:
          x(19 * Math.sin((i * Math.PI) / 12)) +
          " " +
          y(19 * (Math.cos((i * Math.PI) / 12) - 1)),
      }));
    case "Rock":
      return seq(zero, turn(12), zero, turn(-12), zero);
    case "Hop":
      return seq(
        zero,
        "scale(1.13,.82)",
        y(-32),
        y(-36),
        y(-32),
        "scale(1.13,.82)",
        zero,
      );
    case "Drift":
      return seq(zero, x(23), zero, x(-23), zero);
    default:
      return seq(zero, y(-36), zero, y(-12), zero);
  }
}
function timeFrames(t, o, total) {
  let f = frames(t, o),
    keys = [];
  for (let r = 0; r < t.times; r++)
    for (let i = 0; i < f.length; i++) {
      keys.push({
        ...f[i],
        offset: Math.min(
          1,
          (t.start + t.duration * (r + i / (f.length - 1))) / total,
        ),
        easing: "linear",
      });
    }
  // Add samples to give each repetition its own ease curve.
  let speed =
    t.ease ||
    (t.name === "Spin" ||
    t.name === "Twirl" ||
    t.name === "Orbit" ||
    t.name === "Path"
      ? "Steady"
      : "Smooth");
  if (speed !== "Steady") {
    for (let k of keys) {
      let u = (k.offset * total - t.start) / t.duration,
        r = Math.floor(u),
        v = u - r;
      let eased =
        speed === "Accelerate"
          ? Math.sqrt(v)
          : speed === "Decelerate"
            ? 1 - Math.sqrt(1 - v)
            : Math.acos(1 - 2 * v) / Math.PI;
      k.offset = clamp((t.start + t.duration * (r + eased)) / total, 0, 1);
    }
    if (f.length === 2)
      for (let k of keys) k.easing = tempos[speed] || "linear";
  }
  if (keys[0].offset > 0)
    keys.unshift({ ...keys[0], offset: 0, easing: "linear" });
  if (keys.at(-1).offset < 1) keys.push({ ...keys.at(-1), offset: 1 });
  return keys;
}
function stopMotion(o) {
  let n = node(o);
  if (!n) return;
  let root = n.querySelector(".baseMotion") || n.firstElementChild,
    a = root.querySelector(".art");
  if (!a) return;
  for (let m of root.getAnimations({ subtree: true }))
    if (m.id === "kit") m.cancel();
  if (root.querySelector(".motionLayer")) root.replaceChildren(a);
  n.style.pointerEvents = "";
  if (n.classList.contains("fxExited")) n.inert = false;
  n.classList.remove("playingFx", "fxExited");
}
function animate(o, preview = false, pageStart = false, chain = []) {
  // A → B → A must not create an endless chain of completion events.
  // Returning here still lets a later tap or replay start a new chain.
  if (chain.includes(o.id)) return;
  let n = node(o);
  if (!n) return;
  stopMotion(o);
  let a = n.querySelector(".art"),
    items = tracks(o);
  if (!items.length) items = [{ name: "Bounce" }];
  let { rows, total } = arrange(items),
    still = calm() && !preview,
    iterations =
      preview || still ? 1 : o.loop ? Infinity : msValue(o.cycles, 1, 1, 20);
  let layers = rows.map((t, i) => {
    if (!i) return a;
    let el = document.createElement("div");
    el.className = "motionLayer";
    a.parentNode.insertBefore(el, a);
    el.append(a);
    return el;
  });
  let ordered = rows
    .map((r, i) => i)
    .sort(
      (i, j) =>
        Number(rows[j].name === "Path") - Number(rows[i].name === "Path"),
    );
  layers.reverse();
  if (!preview && items.some((t) => t.name === "Path") && !o.zone)
    n.classList.add("playingFx");
  let motions = ordered.map((i, j) =>
    layers[j].animate(timeFrames(rows[i], o, total), {
      id: "kit",
      // With Reduce Motion on, go straight to how the animation ends.
      duration: still ? 1 : total,
      delay: pageStart ? msValue(o.startDelay, 0, 0, 120000) : 0,
      iterations,
      fill: preview ? "none" : "both",
    }),
  );
  if (preview) monitorSequence(o, motions, total);
  else if (iterations !== Infinity) {
    motions[0].onfinish = () => {
      if (!playing || o.hidden || motions[0].playState !== "finished" ||
          find(o.id) !== o || node(o) !== n || !n.isConnected) return;
      if (rows.some(t => isExit(t.name))) {
        n.classList.add("fxExited");
        n.inert = true;
      }
      if (!o.loop && tracks(o).length && hasEvent(o, "Animation ends"))
        fireRules(o, "Animation ends", [...chain, o.id]);
    };
  }
  return motions;
}
function fxThumbnail(o) {
  let z = Math.min(46 / o.w, 39 / o.h);
  return `<span class="fxWindow"><span class="fxSample" style="width:${o.w}px;height:${o.h}px;transform:scale(${z})"><span style="display:block;width:100%;height:100%;transform:rotate(${o.angle || 0}deg) scaleX(${o.flip ? -1 : 1});filter:${effects(o)}">${art(o)}</span></span></span>`;
}
function tileMotion(el, repeat) {
  let obj = selected(),
    sample = el.querySelector(".art"),
    name = el.dataset.effect;
  if (!sample || !obj) return;
  sample.getAnimations().forEach((a) => a.cancel());
  let f = frames({ name }, obj, true),
    duration = name === "Twirl" ? 2200 : 1650;
  let start = isExit(name) ? 0.33 : 0.04,
    span = isExit(name) ? 0.54 : 0.68;
  let sequence = f.map((k, i) => ({
    ...k,
    offset: start + (span * i) / (f.length - 1),
  }));
  sequence.unshift({ ...f[0], offset: 0 });
  sequence.push({ ...f.at(-1), offset: 1 });
  sample.animate(sequence, { duration, iterations: repeat ? Infinity : 1 });
}
function initTiles() {
  if (playing || right !== "Animate") return;
  const seek = $("#fxSeek");
  if (seek) seek.oninput = () => seekSequence(selected(), Number(seek.value));
  for (let el of document.querySelectorAll("[data-effect]")) {
    if (playTiles) tileMotion(el, true);
    el.onmouseenter = () => tileMotion(el, playTiles);
    el.onfocus = () => tileMotion(el, playTiles);
  }
}
const fxLabel = (k) =>
  k === "Fade" ? "Fade in" : k === "Path" ? "Motion path" : k;
function controls(t, i, count) {
  const field = (key, label, value, min, max, step) =>
    `<label>${label}<input type="number" data-timing="${key}" aria-label="${label}" value="${value}" min="${min}" max="${max}" step="${step}"></label>`;
  const menu = (key, label, choices, value) =>
    "<label>" +
    label +
    '<select data-timing="' +
    key +
    '">' +
    choices
      .map(
        ([k, n]) =>
          '<option value="' +
          k +
          '" ' +
          (k === value ? "selected" : "") +
          ">" +
          n +
          "</option>",
      )
      .join("") +
    "</select></label>";
  let html =
    '<div class="fxSettings"><div class="spread"><strong>' +
    esc(fxLabel(t.name)) +
    '</strong><div class="row">' +
    btn("fxUp", "ArrowUp", "", "", "Move earlier", i === 0) +
    btn("fxDown", "ArrowDown", "", "", "Move later", i === count - 1) +
    btn("fxRemove", "Trash2", "", "", "Remove effect") +
    "</div></div>";
  if (i)
    html += menu(
      "join",
      "Start",
      [
        ["With", "With previous"],
        ["After", "After previous"],
      ],
      t.join,
    );
  html +=
    '<div class="fxFields">' +
    field("duration", "Length (s)", seconds(t.duration), 0.1, 30, 0.1) +
    field("delay", "Delay (s)", seconds(t.delay), 0, 30, 0.1) +
    field("times", "Plays", t.times, 1, 20, 1) +
    "</div>";
  html += menu(
    "ease",
    "Speed",
    Object.keys(tempos).map((k) => [k, k]),
    t.ease ||
      (["Orbit", "Twirl", "Spin", "Path"].includes(t.name)
        ? "Steady"
        : "Smooth"),
  );
  if (Object.hasOwn(directions, t.name))
    html += menu(
      "direction",
      "Edge",
      ["Left", "Right", "Top", "Bottom"].map((k) => [k, k]),
      t.direction || directions[t.name],
    );
  if (["Spin", "Twirl", "Spin in", "Spin out"].includes(t.name))
    html += menu(
      "reverse",
      "Direction",
      [
        ["no", "Clockwise"],
        ["yes", "Counterclockwise"],
      ],
      t.reverse ? "yes" : "no",
    );
  if (
    [
      "Bounce",
      "Wiggle",
      "Pulse",
      "Shake",
      "Float",
      "Sway",
      "Rock",
      "Breathe",
      "Drift",
      "Orbit",
      "Hop",
    ].includes(t.name)
  )
    html += menu(
      "amount",
      "Strength",
      [
        ["50", "Gentle"],
        ["100", "Normal"],
        ["150", "Strong"],
      ],
      String(t.amount || 100),
    );
  if (t.name === "Path")
    html += btn(
      "editRoute",
      "Pencil",
      editingPath ? "Done editing" : "Adjust path",
      "outline",
    );
  return html + "</div>";
}
function motionPanel(o) {
  if (lastObject !== o) {
    lastObject = o;
    trackIndex = 0;
    editingPath = false;
  }
  let { rows, total } = arrange(tracks(o));
  trackIndex = clamp(trackIndex, 0, Math.max(0, rows.length - 1));
  let s =
    '<div class="fxHeader spread"><h3>Add an effect</h3>' +
    btn(
      "tileToggle",
      null,
      playTiles ? "Pause tiles" : "Play tiles",
      "",
      "Toggle moving previews",
    ) +
    "</div>";
  s +=
    '<div class="fxTabs">' +
    Object.keys(catalogs)
      .map((k) => btn("fxTab:" + k, null, k, fxTab === k ? "active" : ""))
      .join("") +
    "</div>";
  let preview = fxThumbnail(o);
  if (rows.length) s = sequenceTransport(o, total) + s;
  s +=
    '<div class="fxGrid">' +
    catalogs[fxTab]
      .map(
        (k) =>
          `<button data-effect="${k}" data-act="anim:${k}" title="Add ${fxLabel(k)}" class="${rows.some((r) => r.name === k) ? "used" : ""}">${preview}<span>${fxLabel(k)}</span></button>`,
      )
      .join("") +
    "</div>";
  s += btn(
    "draw",
    "Pencil",
    drawing ? "Cancel drawing" : o.path ? "Redraw path" : "Draw motion path",
    drawing ? "active" : "outline",
  );
  if (fxTab === "Loop")
    s +=
      "<small>Loop effects repeat when added first. Use Loop continuously to repeat a full sequence.</small>";
  if (!rows.length)
    s += "<p>Pick an effect to start. Pick another to combine them.</p>";
  if (rows.length) {
    s +=
      '<div class="spread fxHeader"><h3>Sequence · ' +
      seconds(total) +
      "s</h3>" +
      btn("test", "RotateCcw", "Replay", "outline", "Replay this sequence") +
      "</div>";
    s +=
      '<div class="tracks">' +
      rows
        .map(
          (r, i) =>
            `<button data-act="track:${i}" class="${trackIndex === i ? "active" : ""}" title="${seconds(r.start)} to ${seconds(r.start + r.duration * r.times)} seconds"><span>${i + 1}. ${fxLabel(r.name)}</span><span class="track"><i style="left:${(100 * r.start) / total}%;width:${(100 * r.duration * r.times) / total}%"></i></span></button>`,
        )
        .join("") +
      "</div>";
    s += controls(rows[trackIndex], trackIndex, rows.length);
    s +=
      '<div class="stack fxPlayback"><h3>Whole sequence</h3>' +
      check("loop", "Loop continuously", o);
    if (!o.loop)
      s +=
        '<label>Plays <input type="number" data-timing="cycles" min="1" max="20" value="' +
        msValue(o.cycles, 1, 1, 20) +
        '"></label>';
    s +=
      '<div class="pair">' +
      btn("fxSave", "Heart", "Save preset", "outline") +
      btn("fxCopy", "Copy", "Copy", "outline") +
      "</div></div>";
  }
  if (fxClipboard) s += btn("fxPaste", null, "Paste sequence", "outline");
  if (library.motionPresets?.length)
    s +=
      "<h3>Saved presets</h3>" +
      library.motionPresets
        .map((m) => btn("applyFx:" + m.id, "Sparkles", m.name, "outline layer"))
        .join("");
  return s;
}
let fxClipboard;
function addTrack(o, name) {
  let items = tracks(o).slice();
  if (name === "Path" && items.some((t) => t.name === "Path"))
    trackIndex = items.findIndex((t) => t.name === name);
  else {
    let at = items.length;
    if (isEnter(name)) at = 0;
    else if (!isExit(name)) {
      let out = items.findIndex((t) => isExit(t.name));
      if (out >= 0) at = out;
    }
    let together = !isExit(name) && !isEnter(items[at - 1]?.name);
    items.splice(at, 0, {
      name,
      duration: catalogs.Loop.includes(name)
        ? 2200
        : name === "Path"
          ? 1500
          : 900,
      delay: 0,
      times: 1,
      join: together ? "With" : "After",
    });
    if (isEnter(name) && items[1]) items[1].join = "After";
    trackIndex = at;
  }
  if (!o.anim) o.auto = true;
  if (catalogs.Loop.includes(name) && items.length === 1) o.loop = true;
  if (isExit(name)) o.loop = false;
  writeTracks(o, items);
}
function fxBundle(o) {
  return copy({
    tracks: tracks(o),
    auto: o.auto,
    tapPlay: !!o.tapPlay,
    loop: o.loop,
    cycles: o.cycles,
    path: o.path,
  });
}
function motionAction(key, v, o) {
  if (key === "timeline") {
    pageTimeline();
    return true;
  }
  if (["timePreview", "timeApply", "focusObject"].includes(key)) {
    applyTimes(key, v);
    return true;
  }
  if (!o) return false;
  let items = tracks(o),
    i = trackIndex;
  switch (key) {
    case "fxTransport":
      toggleSequence(o);
      return true;
    case "fxReset":
      stopMotion(o);
      clearSequencePreview();
      return true;
    case "tileToggle":
      playTiles = !playTiles;
      render();
      return true;
    case "fxTab":
      fxTab = v;
      render();
      return true;
    case "track":
      trackIndex = +v;
      editingPath = false;
      render();
      return true;
    case "editRoute":
      editingPath = !editingPath;
      render();
      return true;
    case "fxSave":
      dialog.innerHTML =
        '<div class="stack"><h2>Save animation preset</h2><input id="motionName" maxlength="60" value="' +
        esc(items.map((t) => fxLabel(t.name)).join(" + ")) +
        '">' +
        btn("saveFxName", "Heart", "Save preset", "primary") +
        btn("dismiss", null, "Cancel") +
        "</div>";
      dialog.showModal();
      $("#motionName").select();
      return true;
    case "saveFxName": {
      let name = $("#motionName").value.trim();
      if (!name) return true;
      library.motionPresets ??= [];
      library.motionPresets.push({ id: uid(), name, ...fxBundle(o) });
      persist();
      dialog.close();
      render();
      toast("Saved under Animate");
      return true;
    }
    case "fxCopy":
      fxClipboard = fxBundle(o);
      render();
      toast("Select an object and use Paste sequence in Animate");
      return true;
    case "fxPaste":
    case "applyFx": {
      let source =
        key === "fxPaste"
          ? fxClipboard
          : library.motionPresets.find((t) => t.id === v);
      commit(() => {
        Object.assign(o, fxBundle(source));
        writeTracks(o, o.tracks);
        trackIndex = 0;
        editingPath = false;
      });
      break;
    }
    case "anim":
      editingPath = false;
      commit(() => addTrack(o, v));
      break;
    case "fxUp":
    case "fxDown":
    case "fxRemove":
      editingPath = false;
      commit(() => {
        let j = i + (key === "fxUp" ? -1 : 1),
          a = items.splice(i, 1)[0];
        if (key !== "fxRemove") {
          items.splice(j, 0, a);
          trackIndex = j;
        }
        writeTracks(o, items);
      });
      break;
    case "test":
      animate(o, true);
      return true;
    default:
      return false;
  }
  if (o.anim) animate(o, true);
  return true;
}
function motionChange(el) {
  let k = el.dataset.timing,
    o = selected();
  if (el.id === "fxStart" && o) {
    commit(() => {
      o.tapPlay = ["tap", "both"].includes(el.value);
      o.auto = ["auto", "both"].includes(el.value);
    });
    return true;
  }
  if (el.id === "transition") {
    commit(() => (page().transition = el.value));
    if (el.value !== "Match") pageTransition(null);
    return true;
  }
  if (!k || !o) return false;
  let items = tracks(o),
    t = items[trackIndex];
  if (!t) return true;
  commit(() => {
    if (k === "cycles") o.cycles = msValue(el.value, 1, 1, 20);
    else if (k === "duration" || k === "delay")
      t[k] = msValue(el.value * 1000, 900, k === "delay" ? 0 : 100, 30000);
    else if (k === "times") t.times = msValue(el.value, 1, 1, 20);
    else if (k === "reverse") t.reverse = el.value === "yes";
    else t[k] = el.value;
    writeTracks(o, items);
  });
  animate(o, true);
  return true;
}
function transitionMenu() {
  return (
    '<h3>Page transition</h3><select id="transition" aria-label="Page transition">' +
    ["None", "Dissolve", "Slide", "Rise", "Zoom", "Match"]
      .map(
        (k) =>
          '<option value="' +
          k +
          '" ' +
          (page().transition === k ? "selected" : "") +
          ">" +
          (k === "Match" ? "Match movement" : k) +
          "</option>",
      )
      .join("") +
    "</select><p>For Match, duplicate a page and move its objects. Preview from the previous page.</p><hr>"
  );
}
function pageTransition(prior) {
  let type = page().transition;
  if (!type || type === "None" || calm()) return;
  let duration = 620,
    opts = { duration, easing: "cubic-bezier(.22,.76,.28,1)" };
  if (type === "Match" && prior && W(prior) === W() && H(prior) === H()) {
    for (let o of page().items) {
      let old = prior.items.find((a) => a.id === o.id && !a.hidden);
      if (!old || !o.w || !o.h) {
        node(o).animate({ opacity: [0, 1] }, opts);
        continue;
      }
      node(o).animate(
        [
          {
            transformOrigin: "0 0",
            transform:
              "translate(" +
              (old.x - o.x) +
              "px," +
              (old.y - o.y) +
              "px) scale(" +
              old.w / o.w +
              "," +
              old.h / o.h +
              ")",
          },
          { transformOrigin: "0 0", transform: "none" },
        ],
        opts,
      );
    }
    return;
  }
  let start =
    { Slide: "translateX(60%)", Rise: "translateY(55%)", Zoom: "scale(.78)" }[
      type
    ] || "none";
  $(".area .frame").animate(
    [
      { transform: start, opacity: 0 },
      { transform: "none", opacity: 1 },
    ],
    opts,
  );
}
function drawRouteOverlay() {
  let o = selected(),
    a = $(".area article");
  if (!a || playing || !editingPath || right !== "Animate" || !o?.path?.length)
    return;
  let steps = Math.min(6, o.path.length - 1);
  let points = o.path.map(([x, y]) => [x + o.x + o.w / 2, y + o.y + o.h / 2]);
  let handles = Array.from({ length: steps }, (_, j) =>
    Math.round(((j + 1) * (points.length - 1)) / steps),
  );
  a.querySelector(".routeOverlay")?.remove();
  a.insertAdjacentHTML(
    "beforeend",
    '<svg class="routeOverlay"><polyline fill="none" stroke="#7730e7" stroke-dasharray="8 5" stroke-width="3" points="' +
      points.map((p) => p.join(",")).join(" ") +
      '"/>' +
      handles
        .map(
          (i) =>
            '<circle data-point="' +
            i +
            '" data-gap="' +
            Math.ceil((points.length - 1) / steps) +
            '" cx="' +
            points[i][0] +
            '" cy="' +
            points[i][1] +
            '" r="' +
            7 / scale +
            '"/>',
        )
        .join("") +
      "</svg>",
  );
}
function shiftRoute(e) {
  let [x, y] = point(e),
    h = hold;
  if (!h.moved) {
    remember();
    h.moved = true;
  }
  h.o.path = h.before.map(([a, b], i) => {
    let w = i === 0 ? 0 : Math.max(0, 1 - Math.abs(i - h.anchor) / h.gap);
    return [a + w * (x - h.x), b + w * (y - h.y)];
  });
  drawRouteOverlay();
}

// A page delay applies once before the first cycle, unlike a track delay.
function pageTimeline() {
  let items = page().items.filter((o) => tracks(o).length);
  dialog.innerHTML =
    '<div class="stack"><div class="spread"><h2>Page timeline</h2>' +
    btn("dismiss", "X", "", "", "Close") +
    "</div><p>Start times are in seconds from when the page opens. Auto controls playback on page open. Tap and interaction triggers are set separately.</p>" +
    (items.length
      ? '<div class="timeObject timeHeading"><span>Object</span><span>First cycle</span><span>Start (s)</span><span>Auto</span></div>' +
        items
          .map(
            (o) =>
              `<div class="timeObject" data-time-id="${o.id}"><button data-act="focusObject:${o.id}">${src(o.asset) ? img(src(o.asset)) : icon("Sparkles")}<span>${esc(readable(o))}</span></button><div class="timeTrack"></div><input type="number" min="0" max="120" step=".1" aria-label="Start time" value="${seconds(msValue(o.startDelay, 0, 0, 120000))}"><input aria-label="Automatic playback" type="checkbox" ${o.auto ? "checked" : ""}></div>`,
          )
          .join("") +
        '<p id="timeReadout"></p><p>Click a name to edit its effects. Hidden objects wait for a reveal. Repeating sequences show their first cycle.</p><div class="pair">' +
        btn("timeApply", null, "Apply", "outline") +
        btn("timePreview", "Play", "Apply & preview", "primary") +
        "</div>"
      : "<p>Select an object and choose Animate to add your first effect.</p>") +
    "</div>";
  dialog.showModal();
  if (items.length) {
    dialog.addEventListener("input", paintTimes);
    paintTimes();
  }
}
function timeRows() {
  return Array.from(dialog.querySelectorAll("[data-time-id]"), (el) => {
    let o = find(el.dataset.timeId);
    return {
      el,
      o,
      auto: el.querySelector("[type=checkbox]").checked,
      delay: msValue(
        +el.querySelector("[type=number]").value * 1000,
        0,
        0,
        120000,
      ),
      ...arrange(tracks(o)),
    };
  });
}
function paintTimes() {
  if (!$("#timeReadout")) return;
  let items = timeRows(),
    end = Math.max(...items.map((r) => r.delay + r.total));
  for (let { el, o, rows, delay, auto } of items) {
    el.querySelector(".timeTrack").innerHTML = rows
      .map(
        (t, i) =>
          `<i title="${esc(fxLabel(t.name))}" style="margin-left:${(100 * (delay + t.start)) / end}%;width:${(100 * t.duration * t.times) / end}%;background:${i % 2 ? "#049f9c" : "#8856ed"}"></i>`,
      )
      .join("");
    el.querySelector(".timeTrack").style.opacity = auto && !o.hidden ? 1 : 0.35;
  }
  $("#timeReadout").textContent = "0 – " + seconds(end) + " seconds";
}
function applyTimes(k, id) {
  let items = timeRows();
  dialog.close();
  if (
    items.some(
      (r) => r.delay !== (r.o.startDelay || 0) || r.auto !== !!r.o.auto,
    )
  )
    commit(() => {
      for (let { o, auto, delay } of items) {
        o.auto = auto;
        o.startDelay = delay;
      }
    });
  if (k === "timePreview") switchMode(true);
  if (k === "focusObject") {
    extra = [];
    sel = id;
    right = "Animate";
    showSide("right");
    render();
  }
}

// Only the editor's one-cycle preview is seekable. The live page and its
// rules keep their own clocks, without any preview state in the project.
let sequencePreview = null;
function sequenceTransport(o, total) {
  const start = o.tapPlay
    ? o.auto
      ? "both"
      : "tap"
    : o.auto
      ? "auto"
      : "manual";
  const linked = rulesOf(o).flatMap((r, i) =>
    r.event === "Animation ends"
      ? [
          btn(
            "ruleEdit:" + i,
            "ArrowRight",
            ruleText(r, o).replace("Animation ends → ", ""),
            "fxLinked",
          ),
        ]
      : [],
  );
  const canLink = !o.site && !o.scratch && o.zone !== "drop";
  const mode = [
    ["auto", "When shown"],
    ["tap", "On tap or click"],
    ["both", "When shown and on tap"],
    ["manual", "From another action"],
  ];
  return (
    '<div class="motionPreview"><label>Start<select id="fxStart" aria-label="Start animation">' +
    mode
      .filter(
        ([k]) =>
          (!o.scratch && !o.site && o.zone !== "drop") ||
          k === "auto" ||
          k === "manual",
      )
      .map(
        ([k, label]) =>
          '<option value="' +
          k +
          '" ' +
          (k === start ? "selected" : "") +
          ">" +
          label +
          "</option>",
      )
      .join("") +
    '</select></label><div class="seekRow">' +
    btn("fxTransport", "Play", "", "primary", "Play sequence") +
    '<input type="range" id="fxSeek" aria-label="Sequence position" min="0" max="' +
    total +
    '" step="1" value="0">' +
    '<span id="fxElapsed">0.00 / ' +
    (total / 1000).toFixed(2) +
    "s</span>" +
    btn("fxReset", "RotateCcw", "", "", "Return to starting position") +
    "</div>" +
    (canLink
      ? (o.loop
          ? "<small>Turn off looping to use an end action.</small>"
          : btn("afterMotion", "Plus", "When animation ends…", "fxEnd")) +
        linked.join("")
      : "") +
    "</div>"
  );
}
function clearSequencePreview() {
  if (!sequencePreview) return;
  cancelAnimationFrame(sequencePreview.frame);
  sequencePreview = null;
  paintSequence();
}
function paintSequence() {
  const seek = $("#fxSeek");
  if (!seek) return;
  const state = sequencePreview;
  const current = state?.motions[0];
  const running = current?.playState === "running";
  const at = Math.round(current?.currentTime || 0);
  const length = Number(seek.max);
  seek.value = at;
  const label =
    (Math.min(at, length) / 1000).toFixed(2) +
    " / " +
    (length / 1000).toFixed(2) +
    "s";
  $("#fxElapsed").textContent = label;
  seek.setAttribute("aria-valuetext", label);
  const button = $('[data-act="fxTransport"]');
  const title = running
    ? "Pause sequence"
    : current?.playState === "paused"
      ? "Resume sequence"
      : "Play sequence";
  if (button.title !== title) {
    button.title = title;
    button.setAttribute("aria-label", title);
    button.innerHTML = icon(running ? "Pause" : "Play");
  }
  if (state) {
    cancelAnimationFrame(state.frame);
    if (running) state.frame = requestAnimationFrame(paintSequence);
  }
}
function monitorSequence(o, motions, total) {
  if (!$("#fxSeek") || o !== selected() || playing) return;
  clearSequencePreview();
  sequencePreview = { o, motions, total };
  paintSequence();
}
function toggleSequence(o) {
  const state = sequencePreview;
  if (
    !state ||
    state.o !== o ||
    ["finished", "idle"].includes(state.motions[0].playState)
  )
    return animate(o, true);
  const pause = state.motions[0].playState === "running";
  for (const m of state.motions) {
    if (pause) m.pause();
    else {
      // Seeking holds the pose at either endpoint only while paused.
      m.effect.updateTiming({ fill: "none" });
      m.play();
    }
  }
  paintSequence();
}
function seekSequence(o, ms) {
  if (!sequencePreview || sequencePreview.o !== o) animate(o, true);
  const state = sequencePreview;
  if (!state) return;
  for (const m of state.motions) {
    m.pause();
    m.effect.updateTiming({ fill: "both" });
    m.currentTime = clamp(ms, 0, state.total);
  }
  paintSequence();
}
