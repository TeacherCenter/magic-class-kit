// Reusable interactive pieces and live-only state. Runtime mutations stay in live.pages.
let copiedBehavior,
  artMode,
  kitSelection = [];
const refs = [
  "follow", "boundary",
  "to",
  "target",
  "reveal",
  "counter",
  "reward",
  "unlockReveal",
  "changeReveal",
  "missReveal",
  "overTarget",
  "overReveal",
  "overHide",
  "leaveTarget",
];
const settings = [
  "hover",
  "overEffect",
  "overColor",
  "overDelay",
  "overLoop",
  "overSound",
  "overPreset",
  "leaveAction",
  "leaveMode",
  "hand",
  "tapEffect",
  "tapPreset",
  "drag",
  "snap",
  "infinite",
  "consume",
  "freeze",
  "missShake",
  "missChime",
  "chime",
  "back",
  "dropSound",
  "clickSound",
  "endSound",
  "unlockSound",
  "changeSound",
  "click",
  "websiteUrl",
  "actions",
  "rules",
  "look",
  "otherTargets",
  "hidden",
  "auto",
  "tapPlay",
  "anim",
  "tracks",
  "cycles",
  "startDelay",
  "duration",
  "loop",
  "path",
  "goal",
  "celebrate",
  "reverse",
  "afterAsset","sequence","stepOn","boardAction","dragAxis","arrange","capacity","waitCheck",
  "changeTrigger",
  "changeRevealWhen",
  "scratch",
  "zone",
  ...refs,
];
const presets = [
  ["pictureMatch", "Picture Match", "Red apple"],
  ["pictureQuiz", "Picture Quiz", "Gold star"],
  ["flip", "Flip card", "clip-butterfly"],
  ["clone", "Infinite cloner", "Red apple"],
  ["zone", "Drop zone", ""],
  ["hot", "Hotspot", ""],
  ["counter", "Counter", ""],
  ["gift", "Mystery box", "clip-wrapped-gift"],
  ["unlock", "Unlock & Reveal", ""],
  ["scratch", "Scratch off", "Gold star"],
  ["picker", "Random picker", "clip-magic-wand"],
  ["dice", "Dice", "clip-game-die"],
  ["wheel", "Spinner", ""],
  ["kit", "Count to five", "Basket"],
];
const playbackActions = ["Pause animation", "Resume animation", "Restart animation"];
const actionTypes = [
  "Reveal",
  "Hide",
  "Toggle",
  "Animate",
  ...playbackActions,
  "Flip",
  "Add one",
  "Subtract one",
  "Reset count",
  "Celebrate",
  "Chime",
  "Go to page",
  "Open website",
  "Next page",
];
const goalNumber = (o) => clamp(Math.floor(Number(o.goal) || 0), 0, 999);
const entries = (o) =>
  String(o.choices || "")
    .split("\n")
    .map((s) => s.trim())
    .filter(Boolean);
const extraTargets = (o) =>
  (o.otherTargets || []).filter((id) => id !== o.target && find(id));
const eligible = (o) =>
  [o.target, ...extraTargets(o)].map(find).filter(Boolean);
function readable(o) {
  let name = o.layerName || o.text || o.name;
  let matches = page().items.filter(
    (a) => (a.layerName || a.text || a.name) === name,
  );
  return (
    name + (matches.length > 1 ? " (" + (matches.indexOf(o) + 1) + ")" : "")
  );
}
function playShelf() {
  return panel(
    "Activities",
    btn("make:games","WandSparkles","More activities","primary")+btn("make:class","Home","Classroom tools","outline")+
    '<p>Start with a picture game, or add a piece and customize it in Interact.</p><div class="grid activityGrid">' +
      presets
        .map(
          ([id, name, key]) =>
            `<button class="tile" data-act="preset:${id}">${key ? img(src(key), "") : id === "unlock" ? unlockArt(false) : id === "wheel" ? '<span class="tinyWheel"></span>' : id === "counter" ? "<b>123</b>" : '<b class="dotted">' + (id === "zone" ? "↓" : "☝") + "</b>"}<span>${name}</span></button>`,
        )
        .join("") +
      '</div><hr><div class="spread"><h3>Saved activities</h3>' +
      btn("saveKit", "Plus", "", "outline", "Save selection") +
      "</div>" +
      ((library.kits || [])
        .map((k) => btn("useKit:" + k.id, "Copy", k.name, "outline layer"))
        .join("") ||
        "<p>Select one or more objects and save them together to reuse on another page.</p>"),
  );
}
function addPreset(k) {
  let [, name, key] = presets.find((a) => a[0] === k);
  if (k === "kit") {
    let target = piece("Basket", 515, 146, 310, 310),
      prize = piece("Gold star", 631, 50, 120, 120, {
        hidden: true,
        anim: "Bounce",
      });
    let count = piece("Counter", 365, 128, 148, 115, {
      widget: "counter",
      goal: 5,
      celebrate: true,
      reward: prize.id,
    });
    let apple = piece("Red apple", 108, 215, 160, 160, {
      drag: true,
      infinite: true,
      target: target.id,
      counter: count.id,
      back: true,
      consume: true,
      missShake: true,
      chime: true,
    });
    let list = [target, prize, count, apple];
    let r = Math.min(W() / 960, H() / 540);
    for (let a of list) {
      a.x = a.x * r + (W() - 960 * r) / 2;
      a.y = a.y * r + (H() - 540 * r) / 2;
      a.w *= r;
      a.h *= r;
    }
    commit(() => {
      page().items.push(...list);
      selectMany([apple]);
      right = "Interact";
    });
    return;
  }
  let opts = {
    flip: { reverse: "clip-honeybee", click: "Flip" },
    clone: { drag: true, infinite: true },
    zone: { zone: "drop" },
    hot: { zone: "click", click: "Chime" },
    counter: { widget: "counter", click: "Add one", goal: 5, celebrate: true },
    gift: { reverse: "Gold star", click: "Flip" },
    unlock: { widget: "unlock", alt: "Surprise lock" },
    scratch: { scratch: true },
    picker: { widget: "picker", choices: "Rabbit\nFrog\nButterfly\nBear" },
    dice: { widget: "dice" },
    wheel: { widget: "wheel", choices: "Red\nBlue\nGreen\nYellow" },
  }[k];
  let w = k === "picker" ? 330 : 190,
    h = k === "picker" || k === "counter" ? 116 : w;
  let o = piece(name, (W() - w) / 2, (H() - h) / 2, w, h, {
    asset: key,
    ...opts,
  });
  commit(() => {
    page().items.push(o);
    selectMany([o]);
    right = "Interact";
  });
}
// Each live copy gets its own state; switching back to Edit or resetting
// replaces the live object and cannot persist an open lock to the lesson.
const openedLocks = new WeakSet(), openingLocks = new WeakMap();
function unlockArt(open) {
  return `<svg class="art unlockArt" data-lock-state="${open ? "open" : "closed"}" viewBox="0 0 128 128" aria-hidden="true">
    <path d="M45 63V41a19 19 0 0 1 38 0v22" fill="none" stroke="#54417a" stroke-width="15" stroke-linecap="round" class="unlockShackle"/>
    <rect x="22" y="57" width="84" height="64" rx="17" fill="#bd7723"/>
    <rect x="22" y="53" width="84" height="62" rx="17" fill="#ffd56c"/>
    <path d="M32 73c0-6 4-10 10-10h7" fill="none" stroke="#fff0b9" stroke-width="5" stroke-linecap="round"/>
    <path d="M72 79a8 8 0 1 0-12 7l-3 11h14l-3-11a8 8 0 0 0 4-7z" fill="#54417a"/>
  </svg>`;
}
function unlockPiece(o) {
  if (!playing || o.hidden || openedLocks.has(o)) return;
  const root = node(o), shackle = root?.querySelector(".unlockShackle");
  if (!shackle || openingLocks.get(o) === root) return;
  openingLocks.set(o, root);
  if (o.tapPlay && tracks(o).length) animate(o);
  let shackleMotion;
  const finish = () => {
    if (openingLocks.get(o) !== root) return;
    openingLocks.delete(o);
    if (!playing || !root.isConnected || node(o) !== root || find(o.id) !== o || o.hidden)
      return;
    openedLocks.add(o);
    teacherRoom.mark();
    // Preserve the SVG and any longer tap motion targeting it.
    root.querySelector(".unlockArt")?.setAttribute("data-lock-state", "open");
    shackleMotion?.cancel();
    root.setAttribute("aria-label", describe(o));
    if (o.unlockSound) playSound(o.unlockSound);
    const reward = find(o.unlockReveal);
    if (reward && reward !== o && reward.hidden) show(reward);
  };
  if (calm()) return finish();
  shackleMotion = shackle.animate(
    [{ transform: "rotate(0deg)" }, { transform: "rotate(-38deg)", offset: 0.78 },
     { transform: "rotate(-34deg)" }],
    { duration: 420, easing: "ease-out", fill: "forwards" },
  );
  shackleMotion.finished.then(finish, () => {
    if (openingLocks.get(o) === root) openingLocks.delete(o);
  });
}
function unlockControls(o) {
  return "<h3>Unlock &amp; Reveal</h3><p>Tap the lock in Preview or Present to open it.</p>" +
    "<label>Reveal after unlocking" +
    options("unlockReveal", [
      ["", "Just open the lock"],
      ...page().items.filter((x) => x !== o).map((x) => [x.id, readable(x)]),
    ], o.unlockReveal || "", "Reveal after unlocking") +
    "</label>" + sounds("unlockSound", o.unlockSound, "Unlock sound") +
    "<p>Choosing an object hides it at the start. Reset page closes the lock and hides the surprise again.</p>";
}
// Picture changes belong to the live copy, just like an opened lock.
const changedPictures = new WeakSet(), revealedAfterChange = new WeakSet();
const canChangePicture = (o) =>
  !o.widget && !o.zone && !o.site && !o.scratch && !o.shape &&
  o.text == null && !!src(o.asset);
const pictureChangesOnDrop = (o) => o.changeTrigger === "drop";
const pictureChangeCanTap = (o) =>
  !!o.afterAsset && canChangePicture(o) &&
  (!pictureChangesOnDrop(o) || (o.changeRevealWhen === "next" && !!o.changeReveal));
function changePictureControls(o) {
  const after = src(o.afterAsset);
  const pictureRow = '<div class="targetResult">' + img(src(o.asset)) +
    icon("ArrowRight") + (after ? img(after) : "<span>Choose an after picture</span>") + "</div>";
  return '<details class="dropChoices"' + (o.afterAsset ? " open" : "") +
    '><summary>Change picture</summary><div class="stack">' + pictureRow +
    '<div class="pair">' +
      btn("face:asset", "Images", "Before picture", "outline") +
      btn("face:afterAsset", "Images", "After picture", "outline") +
    "</div>" +
    (o.afterAsset ? '<label>Change picture when' +
      options("changeTrigger", [["tap", "Tapped"], ["drop", "A correct drop lands on it"]],
        pictureChangesOnDrop(o) ? "drop" : "tap", "Change picture when") +
      "</label>" +
      (pictureChangesOnDrop(o) ? "<p>Set this picture as the draggable piece’s drop target.</p>" : "") +
      "<label>Reveal after changing" +
      options("changeReveal", [
        ["", "No surprise"],
        ...page().items.filter((t) => t !== o).map((t) => [t.id, readable(t)]),
      ], o.changeReveal || "", "Reveal after changing") + "</label>" +
      (o.changeReveal ? "<label>Reveal when" +
        options("changeRevealWhen", [["immediate", "The picture changes"], ["next", "The changed picture is tapped"]],
          o.changeRevealWhen === "next" ? "next" : "immediate", "Reveal when") +
        "</label><p>The surprise starts hidden. If you switch targets, you can show the previous one by unchecking Hidden at start.</p>" : "") +
      sounds("changeSound", o.changeSound, "Picture-change sound") +
      btn("clearAfterPicture", "X", "Remove picture change", "outline") : "") +
    "<p>Use before and after pictures with similar framing. Reset page brings back the before picture.</p></div></details>";
}
function revealPictureSurprise(o) {
  const target = find(o.changeReveal);
  if (!target || target === o || revealedAfterChange.has(o)) return;
  revealedAfterChange.add(o);
  if (target.hidden) show(target);
}
function tryPictureChange(o, trigger) {
  if (!playing || !o.afterAsset || !canChangePicture(o) || o.hidden || lookOf(o) === "Disabled") return;
  if (changedPictures.has(o)) {
    if (trigger === "tap" && o.changeRevealWhen === "next") revealPictureSurprise(o);
    return;
  }
  if ((pictureChangesOnDrop(o) ? "drop" : "tap") !== trigger || !src(o.afterAsset)) return;
  changedPictures.add(o);
  redraw(o, { keepMotion: true });
  if (o.changeSound) playSound(o.changeSound);
  if (o.changeRevealWhen !== "next") revealPictureSurprise(o);
}
function widgetArt(o) {
  if (o.widget === "unlock") return unlockArt(openedLocks.has(o));
  if (o.zone)
    return (
      '<div class="art zoneBox">' +
      (playing ? "" : o.zone === "drop" ? "Drop zone" : "Hotspot") +
      "</div>"
    );
  if (o.widget === "wheel") {
    let a = entries(o).slice(0, 10);
    if (!a.length) a = ["?"];
    return `<div class="art wheel" style="font-size:${o.w * 0.074}px"><div class="disc" style="transform:rotate(${Number(o.turn || 0)}deg);background:conic-gradient(${a.map((_, i) => "hsl(" + Math.round((i * 360) / a.length + 255) + " 72% 82%) " + (i / a.length) * 100 + "% " + ((i + 1) / a.length) * 100 + "%").join(",")})">${a.map((s, i) => '<b style="transform:rotate(' + ((i + 0.5) * 360) / a.length + 'deg) translateY(-3.8em)">' + esc(s.slice(0, 9)) + "</b>").join("")}</div><strong>▼</strong><span>${esc(o.answer || "Spin")}</span></div>`;
  }
  if (o.widget) {
    let value =
      o.widget === "counter"
        ? Number(o.count || 0)
        : o.widget === "dice"
          ? ["⚀", "⚁", "⚂", "⚃", "⚄", "⚅"][o.roll || 0]
          : o.answer || "Pick one";
    return `<div class="art widget" style="font-size:${Math.min(o.h * (o.widget === "dice" ? 0.85 : 0.55), (o.w * 1.5) / Math.max(2, String(value).length))}px">${esc(value)}</div>`;
  }
  if (o.scratch)
    return (
      '<div class="art scratchBox">' +
      img(src(o.asset), "art") +
      '<canvas width="480" height="480"></canvas></div>'
    );
  if (o.flipped && src(o.reverse)) return img(src(o.reverse), "art");
}
function widgetControls(o) {
  let html = "";
  if (o.zone)
    html +=
      '<label>Width<input type="number" min="20" max="' +
      Math.round(W() - o.x) +
      '" data-field="zoneW" value="' +
      Math.round(o.w) +
      '"></label><label>Height<input type="number" min="20" max="' +
      Math.round(H() - o.y) +
      '" data-field="zoneH" value="' +
      Math.round(o.h) +
      '"></label>';
  if (o.widget === "counter")
    html +=
      '<h3>Counting goal</h3><input aria-label="Counting goal" data-field="goal" type="number" min="0" max="999" value="' +
      goalNumber(o) +
      '">' +
      check("celebrate", "Celebrate at goal", o) +
      targets("reward", o, "Reveal at goal…") +
      "<p>Use 0 for no goal. Connect a draggable piece under Correct drop.</p>";
  if (o.widget === "picker" || o.widget === "wheel")
    html +=
      '<h3>One choice per line</h3><textarea data-field="choices" rows="5">' +
      esc(o.choices) +
      "</textarea><p>" +
      (o.widget === "wheel"
        ? "Up to ten short labels."
        : "Click to choose at random.") +
      "</p>";
  if (o.zone)
    html +=
      "<p>Invisible in Preview. " +
      (o.zone === "drop"
        ? "Choose this zone as a drop target."
        : "Set a click action below.") +
      "</p>";
  if (o.scratch)
    html +=
      "<p>Rub the cover in Preview to reveal the picture. Use Design → Replace to change it.</p>";
  if (src(o.asset) && !o.scratch) {
    html +=
      '<div class="pair">' +
      btn("face:asset", "Images", "Front", "outline") +
      btn("face:reverse", "Copy", o.reverse ? "Back" : "Add back", "outline") +
      "</div>";
    if (o.reverse)
      html +=
        '<div class="row">' +
        img(src(o.asset)) +
        icon("ArrowRight") +
        img(src(o.reverse)) +
        "</div><p>Flip switches between these images.</p>";
  }
  return html;
}
function chooseFace(key) {
  artMode = key;
  dialog.innerHTML =
    '<div class="stack"><div class="spread"><h2>Choose ' +
    (key === "sequence" ? "next" : key === "asset" ? "front" : key === "afterAsset" ? "after" : "back") +
    " image</h2>" +
    btn("dismiss", "X") +
    '</div><input type="search" id="faceQuery" placeholder="Search pictures and uploads"><div class="faces"></div></div>';
  dialog.showModal();
  $("#faceQuery").oninput = faceGrid;
  faceGrid();
}
function faceGrid() {
  let q = $("#faceQuery").value.toLowerCase();
  $(".faces").innerHTML =
    [...uploadKeys().reverse(), ...Object.keys(artwork), ...clipKeys,
      ...(artMode === "cardPicture" || artMode === "sequence" || artMode === "afterAsset" || artMode === "asset" ? Object.keys(collectionArt) : [])]
      .filter((k) => labelFor(k).toLowerCase().includes(q))
      .slice(0, 48)
      .map(
        (k) =>
          '<button class="tile" data-act="setFace:' +
          k +
          '">' +
          img(src(k), "") +
          esc(labelFor(k)) +
          "</button>",
      )
      .join("") || "No matches";
}
function moreDrops(o) {
  let list = extraTargets(o)
    .map(
      (id) =>
        '<div class="spread">' +
        esc(readable(find(id))) +
        btn("unTarget:" + id, "X", "", "", "Remove target") +
        "</div>",
    )
    .join("");
  return (
    list +
    options(
      "addTarget",
      [
        ["", "+ Another valid target"],
        ...page()
          .items.filter((t) => t !== o && !eligible(o).includes(t))
          .map((t) => [t.id, readable(t)]),
      ],
      "",
    )
  );
}
function correctSettings(o) {
  let counters = page().items.filter((a) => a.widget === "counter" && a !== o);
  return (
    check("consume", "Disappear on drop", o) +
    (o.consume ? "" : check("freeze", "Lock after drop", o)) +
    (counters.length
      ? options(
          "counter",
          [
            ["", "Add to a counter…"],
            ...counters.map((t) => [t.id, readable(t)]),
          ],
          o.counter,
        )
      : btn("makeCounter", "Plus", "Add a counter", "outline"))
  );
}
function behaviorTools(o) {
  return (
    "<hr><h3>Reuse</h3>" +
    btn("copyRules", "Copy", "Copy interactions", "outline") +
    (copiedBehavior
      ? btn("pasteRules", null, "Paste interactions", "outline")
      : "") +
    btn("saveKit", "Heart", "Save activity", "outline")
  );
}
function saveKit() {
  let list = selection();
  if (!list.length) return toast("Select pieces on the canvas first.");
  let included = new Set(list);
  for (let o of included)
    for (let id of [
      ...refs.map((key) => o[key]),
      ...extraTargets(o),
      ...rulesOf(o).map((r) => r.to),
      ...(o.actions || []).map((a) => a.to),
    ])
      if (find(id)) included.add(find(id));
  kitSelection = copy(page().items.filter((o) => included.has(o)));
  dialog.innerHTML =
    '<div class="stack"><h2>Save activity</h2><p>Includes ' +
    kitSelection.length +
    ' pieces, including connected targets and rewards. Available in Activities across projects in this browser.</p><input id="kitName" maxlength="60" value="' +
    esc(selected().name) +
    '">' +
    btn("storeKit", "Heart", "Save activity", "primary") +
    btn("dismiss", null, "Cancel") +
    "</div>";
  dialog.showModal();
}
function activityCommand(k, v, o) {
  if (pictureGameCommand(k, v)) return true;
  switch (k) {
    case "preset":
      addPreset(v);
      break;
    case "copyRules":
      copiedBehavior = copy(o);
      render();
      toast("Select another object and choose Paste interactions");
      break;
    case "pasteRules":
      commit(() => {
        let keepZone = o.zone,
          keepScratch = o.scratch;
        for (let key of settings) {
          delete o[key];
          if (Object.hasOwn(copiedBehavior, key))
            o[key] = copy(copiedBehavior[key]);
        }
        o.zone = keepZone;
        o.scratch = keepScratch;
        if (keepScratch || keepZone) o.drag = false;
        for (let key of refs)
          if (o[key] === o.id || !find(o[key])) delete o[key];
        o.otherTargets = extraTargets(o).filter((id) => id !== o.id);
        if (o.rules) o.rules = rulesOf(o).filter((r) => !r.to || find(r.to));
        o.actions = o.actions?.filter((a) => !a.to || find(a.to));
      });
      break;
    case "saveKit":
      saveKit();
      break;
    case "storeKit": {
      let name = $("#kitName").value.trim();
      if (!name) return;
      library.kits ??= [];
      library.kits.push({ name, id: uid(), items: kitSelection });
      dialog.close();
      persist();
      left = "Activities";
      render();
      toast("Saved in Activities");
      break;
    }
    case "useKit": {
      let list = copy(library.kits.find((t) => t.id === v).items),
        b = bounds(list),
        r = Math.min(1, W() / b.w, H() / b.h);
      for (let a of list) {
        a.x = (a.x - b.x) * r + (W() - b.w * r) / 2;
        a.y = (a.y - b.y) * r + (H() - b.h * r) / 2;
        a.w *= r;
        a.h *= r;
        if (a.size) a.size *= r;
      }
      commit(() => copySet(list));
      break;
    }
    case "removeCardPicture":
      commit(()=>{delete o.cardPicture;o.asset="";});break;
    case "removeStep":
      commit(()=>o.sequence.splice(+v,1));
      break;
    case "face":
      chooseFace(v);
      break;
    case "setFace":
      if (!o || !src(v)) return false;
      dialog.close();
      commit(() => {
        if(artMode==="cardPicture"){o.cardPicture=true;o.asset=v;}
        else if(artMode==="sequence") (o.sequence??=[]).push(v);
        else o[artMode] = v;
        if (artMode === "reverse" && !o.click) o.click = "Flip";
      });
      break;
    case "clearAfterPicture":
      if (!o || !canChangePicture(o)) return false;
      commit(() => {
        delete o.afterAsset;
        delete o.changeTrigger;
        delete o.changeReveal;
        delete o.changeRevealWhen;
        delete o.changeSound;
      });
      break;
    case "unTarget":
      commit(() => (o.otherTargets = extraTargets(o).filter((id) => id !== v)));
      break;
    case "makeCounter":
      commit(() => {
        let c = piece("Counter", 24, 24, 132, 96, {
          widget: "counter",
          goal: 5,
          celebrate: true,
        });
        page().items.push(c);
        o.counter = c.id;
      });
      break;
    default:
      return false;
  }
  return true;
}
function redraw(o, { keepMotion = false } = {}) {
  const n = node(o), artEl = n?.querySelector(".art");
  if (!artEl) return;
  // Retarget the existing effects so playback time, pause state, and finish
  // handlers survive the picture swap. Motion on wrapper layers is untouched.
  const motions = keepMotion ? artEl.getAnimations().filter((a) => a.id === "kit") : [];
  artEl.outerHTML = art(o);
  if (motions.length) {
    const next = n.querySelector(".art");
    for (const motion of motions) motion.effect.target = next;
  }
}
function celebrate() {
  if (calm()) return toast("Well done!");
  let container = $(".area article");
  for (let i = 0; i < 56; i++) {
    let dot = document.createElement("i");
    dot.className = "confetti";
    dot.style.left = Math.random() * 97 + "%";
    dot.style.background = [
      "#fe6395",
      "#18bfc0",
      "#ffcb31",
      "#7744eb",
      "#78db65",
    ][i % 5];
    container.append(dot);
    dot
      .animate(
        [
          { transform: "translateY(-30px)" },
          {
            transform:
              "translate(" +
              (Math.random() * 100 - 50) +
              "px," +
              (H() + 60) +
              "px) rotate(600deg)",
          },
        ],
        { duration: 950 + Math.random() * 800, delay: Math.random() * 330 },
      )
      .finished.then(() => dot.remove());
  }
}
function adjust(t, action, chain = []) {
  if (!t || t.widget !== "counter") return;
  let before = t.count || 0;
  t.count =
    action === "Reset count"
      ? 0
      : Math.max(0, before + (action === "Subtract one" ? -1 : 1));
  redraw(t);
  let goal = goalNumber(t);
  if (goal && before < goal && t.count >= goal) {
    if (t.celebrate) celebrate();
    show(find(t.reward), false, chain);
  }
  if (goal && t.count < goal && before >= goal) show(find(t.reward), true);
}
function turn(o) {
  if (!o.reverse) return;
  o.flipped = !o.flipped;
  redraw(o);
  node(o)
    .querySelector(".art")
    .animate([{ transform: "rotateY(90deg)" }, { transform: "rotateY(0)" }], {
      duration: 260,
      easing: "ease-out",
    });
}
function chooseRandom(o) {
  if (o.widget === "dice") {
    o.roll = Math.floor(Math.random() * 6);
    redraw(o);
    animate(o);
    return;
  }
  if (!["picker", "wheel"].includes(o.widget)) return;
  let values = entries(o).slice(0, o.widget === "wheel" ? 10 : Infinity);
  if (!values.length) return;
  let index = Math.floor(Math.random() * values.length),
    prior = o.turn || 0;
  o.answer = values[index];
  o.turn =
    360 * (Math.ceil(prior / 360) + 4) - ((index + 0.5) * 360) / values.length;
  redraw(o);
  if (o.widget === "wheel")
    node(o)
      .querySelector(".disc")
      .animate(
        [
          { transform: "rotate(" + prior + "deg)" },
          { transform: "rotate(" + o.turn + "deg)" },
        ],
        { duration: 1600, easing: "cubic-bezier(.2,.6,.2,1)" },
      );
  else animate(o);
}
function coverScratch(o) {
  let canvas = node(o).querySelector("canvas"),
    c = canvas.getContext("2d");
  let g = c.createLinearGradient(0, 0, 480, 480);
  g.addColorStop(0, "#9c75ff");
  g.addColorStop(1, "#4b2cd3");
  c.fillStyle = g;
  c.fillRect(0, 0, 480, 480);
  c.fillStyle = "white";
  c.font = "bold 140px system-ui";
  c.textAlign = "center";
  c.fillText("?", 240, 250);
  c.font = "bold 40px system-ui";
  c.fillText("Rub to reveal", 240, 350);
  for (let line of o.strokes || []) erase(canvas, line);
}
function erase(canvas, line) {
  let c = canvas.getContext("2d");
  c.globalCompositeOperation = "destination-out";
  c.lineCap = "round";
  c.lineWidth = 82;
  c.beginPath();
  c.moveTo(line[0], line[1]);
  c.lineTo(line[2] + 0.01, line[3]);
  c.stroke();
}
function scratchAt(e) {
  let { o, last } = hold,
    canvas = node(o).querySelector("canvas"),
    r = canvas.getBoundingClientRect(),
    pt = [
      (480 * (e.clientX - r.left)) / r.width,
      (480 * (e.clientY - r.top)) / r.height,
    ];
  let line = [...(last || pt), ...pt];
  hold.last = pt;
  o.strokes ??= [];
  o.strokes.push(line);
  erase(canvas, line);
}
function duplicateLive() {
  let source = hold.o,
    clone = { ...copy(source), id: uid(), infinite: false, spawn: true };
  page().items.push(clone);
  let n = node(source).cloneNode(true);
  n.dataset.id = clone.id;
  $(".area article").append(n);
  hold.o = clone;
  return clone;
}
function finishDrop(o, orig, e) {
  const targets = eligible(o), t = landing(o, e);
  if(o.waitCheck&&targets.length) return pendingDrop(o,orig,e);
  if (t) {
    if(!placeBoardPiece(o,t,orig)) return;
    teacherRoom.record(o,true);
    acceptPiece(o,t);
    if(!node(o)) return;
  } else if (targets.length) {
    teacherRoom.record(o,false);
    if(!o.back) delete o.placed;
    fireRules(o, "Missed drop");
    if (o.missChime) ding();
    show(find(o.missReveal));
    if (o.back) {
      if (o.spawn && !orig.spawn) {
        if (o.missShake)
          node(find(orig.id))?.animate(
            [{ translate: "-7px" }, { translate: "7px" }, { translate: "0px" }],
            { duration: 110, iterations: 2 },
          );
        return discardClone(o);
      }
      o.x = orig.x;
      o.y = orig.y;
    }
    if (o.missShake)
      node(o).animate(
        [{ translate: "-8px" }, { translate: "8px" }, { translate: "0px" }],
        { duration: 110, iterations: 2 },
      );
  }
  moveFollowers(o,o.x-orig.x,o.y-orig.y);
  let n = node(o);
  n.style.cssText = pos(o) + (o.hidden ? ";display:none" : "");
  n.classList.toggle("grab", !!o.drag);
}
function discardClone(o) {
  node(o)?.remove();
  page().items = page().items.filter((a) => a !== o);
}
async function saveThroughFinder() {
  if (!window.showSaveFilePicker) {
    backup();
    toast("Move the downloaded backup to Google Drive in Finder.");
    return;
  }
  try {
    let blob = projectFile(),
      handle = await window.showSaveFilePicker({
        id: "magic-class-backups",
        suggestedName: project.name.replace(/[\\/:]/g, "-") + ".magic.json",
        types: [
          {
            description: "Magic Class Kit project",
            accept: { "application/json": [".json"] },
          },
        ],
      });
    let stream = await handle.createWritable();
    await stream.write(blob);
    await stream.close();
    toast("Saved " + handle.name);
  } catch (e) {
    if (e.name !== "AbortError") {
      backup();
      toast("Downloaded a backup instead. Move it to Drive in Finder.");
    }
  }
}

// The outer object stays at its authoring position during a motion path.
// Use the visible center both for landing and for taking over a moving piece.
function liveBox(o) {
  const el = node(o);
  if (!el?.classList.contains("playingFx")) return o;
  const art = el.querySelector(".art").getBoundingClientRect();
  const [cx, cy] = point({
    clientX: art.x + art.width / 2,
    clientY: art.y + art.height / 2,
  });
  return { x: cx - o.w / 2, y: cy - o.h / 2, w: o.w, h: o.h };
}
function takeMotion(o, orig) {
  if (!node(o)?.classList.contains("playingFx")) return;
  const { x, y } = liveBox(o);
  stopMotion(o);
  o.x = orig.x = x;
  o.y = orig.y = y;
}
function gapToBox(b, x, y) {
  return Math.hypot(
    Math.max(0, b.x - x, x - b.x - b.w),
    Math.max(0, b.y - y, y - b.y - b.h),
  );
}
function nearbyButton(e) {
  const [x, y] = point(e);
  let best,
    distance = 13;
  for (const t of page().items) {
    if (t.hidden || t.scratch || t.site || !usable(t) || node(t)?.inert)
      continue;
    const d = gapToBox(liveBox(t), x, y) * scale;
    if (d < distance) {
      best = t;
      distance = d;
    }
  }
  return best;
}
function landing(o, e) {
  const [x, y] = point(e),
    cx = o.x + o.w / 2,
    cy = o.y + o.h / 2;
  let closest,
    gap = 15,
    centered;
  for (const t of eligible(o)) {
    if (t.hidden || node(t)?.inert || lookOf(t) === "Disabled") continue;
    const box = liveBox(t);
    const d = gapToBox(box, x, y),
      center = gapToBox(box, cx, cy);
    if (d === 0) return t;
    if (center === 0) centered ??= t;
    if (e.pointerType !== "touch") continue;
    const dist = Math.min(d, center) * scale;
    if (dist < gap) {
      closest = t;
      gap = dist;
    }
  }
  if (centered || !closest) return centered;
  // Never pull a near miss across the edge of a different drop zone.
  const zones = new Set();
  for (const item of page().items) {
    if (item.zone === "drop") zones.add(item.id);
    if (item.drag) {
      zones.add(item.target);
      for (const id of item.otherTargets || []) zones.add(id);
    }
  }
  if (page().items.some(t => t !== closest && !t.hidden && zones.has(t.id) &&
      gapToBox(liveBox(t), x, y) === 0)) return;
  return closest;
}
function markLanding(h, t) {
  if (h.landing === t) return;
  const old = h.landing;
  h.landing = t;
  if (old && ![...holds.values()].some((other) => other.landing === old))
    node(old)?.classList.remove("touchLanding");
  if (t) node(t)?.classList.add("touchLanding");
}
