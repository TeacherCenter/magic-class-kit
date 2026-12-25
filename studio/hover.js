// Hover, click, and automatic motion use separate layers in playback.
const highlights = [
  "Grow",
  "Shrink",
  "Lift",
  "Glow",
  "Wiggle",
  "Bounce",
  "Tilt",
  "Pulse",
  "Highlight",
  "Outline",
];
const hoverLinks = ["overTarget", "overReveal", "overHide", "leaveTarget"];
let hovered = null;
function feedbackFrames(name, color = "#864bfa") {
  const glow = hex(color, "#864bfa");
  const pairs = {
    Grow: { transform: ["scale(1)", "scale(1.15)"] },
    Shrink: { transform: ["scale(1)", "scale(.83)"] },
    Lift: {
      transform: ["none", "translateY(-11%)"],
      filter: [
        "drop-shadow(0 0 0 transparent)",
        "drop-shadow(0 9px 6px #22254450)",
      ],
    },
    Glow: {
      filter: [
        "drop-shadow(0 0 0 transparent)",
        "drop-shadow(0 0 9px " + glow + ") drop-shadow(0 0 4px " + glow + ")",
      ],
    },
    Tilt: { transform: ["rotate(0)", "rotate(12deg)"] },
    Highlight: { filter: ["brightness(1)", "brightness(1.28) saturate(1.3)"] },
    Outline: {
      filter: [
        "none",
        "drop-shadow(3px 0 " +
          glow +
          ") drop-shadow(-3px 0 " +
          glow +
          ") drop-shadow(0 3px " +
          glow +
          ") drop-shadow(0 -3px " +
          glow +
          ")",
      ],
    },
  };
  return pairs[name] || frames({ name }, {}, true);
}
function savedOptions(value, bundle) {
  let pairs = (library.motionPresets || []).map((x) => [
    x.id,
    "Preset · " + x.name,
  ]);
  if (value && !pairs.some(([id]) => id === value) && bundle)
    pairs.push([value, "Saved sequence"]);
  return pairs;
}
function hoverControls(o) {
  let s = '<div class="hoverBox">' + check("hover", "When hovered", o);
  if (!o.hover) return s + "</div>";
  s +=
    '<div class="hoverTiles">' +
    highlights
      .map(
        (name) =>
          `<button data-act="overEffect:${name}" data-preview="${name}" class="${o.overEffect === name ? "active" : ""}">${fxThumbnail(o.zone ? piece("Red apple", 0, 0, 80) : o)}<span>${name}</span></button>`,
      )
      .join("") +
    "</div>";
  s += options(
    "overEffect",
    [
      ["", "No motion"],
      ...highlights.map((n) => [n, n]),
      ...savedOptions(o.overEffect, o.overPreset),
    ],
    o.overEffect || "",
  );
  if (o.overEffect) {
    s += "<h3>Animate</h3>" + targets("overTarget", o, "This object");
    if (["Glow", "Outline"].includes(o.overEffect))
      s += swatch(o, "overColor", "Color", "#864bfa");
    s += check("overLoop", "Loop while hovering", o);
  }
  s +=
    '<label>Delay (s)<input type="number" min="0" max="10" step="0.1" value="' +
    clamp(+o.overDelay || 0, 0, 10) +
    '" data-field="overDelay"></label>';
  s +=
    check("hand", "Pointing hand", o) +
    options(
      "overReveal",
      [
        ["", "Reveal a picture…"],
        ...page()
          .items.filter((t) => t !== o)
          .map((t) => [t.id, readable(t)]),
      ],
      o.overReveal,
    );
  s += targets("overHide", o, "Hide an object…");
  s += options(
    "overSound",
    [
      ["", "No hover sound"],
      ["ding", "Chime"],
      ...mediaOf("audio").map(([id, m]) => [id, m.name]),
    ],
    o.overSound,
  );
  s +=
    "<h3>When the pointer leaves</h3>" +
    options(
      "leaveMode",
      [
        ["restore", "Restore appearance"],
        ["reverse", "Reverse motion"],
        ["keep", "Keep changes"],
      ],
      o.leaveMode,
    );
  s += options(
    "leaveAction",
    [
      ["", "No extra action"],
      ...["Reveal", "Hide", "Toggle", "Animate", "Flip", "Chime"].map((n) => [
        n,
        n,
      ]),
    ],
    o.leaveAction,
  );
  if (o.leaveAction && o.leaveAction !== "Chime")
    s += targets("leaveTarget", o, "This object");
  s += "<p>Preview with a mouse or trackpad. Hover pauses during drags.</p>";
  return s + "</div>";
}
function clickControls(o) {
  let presets = savedOptions(o.tapEffect, o.tapPreset);
  return options(
    "tapEffect",
    [
      ["", "Optional click animation"],
      ...highlights.map((n) => [n, n]),
      ...presets,
    ],
    o.tapEffect,
  );
}
function initHoverTiles() {
  for (let b of document.querySelectorAll("[data-preview]")) {
    let a = b.querySelector(".art");
    const run = () => {
      a.getAnimations().forEach((m) => m.cancel());
      a.animate(feedbackFrames(b.dataset.preview, selected()?.overColor), {
        duration: 750,
        easing: "ease-in-out",
        direction: "alternate",
        iterations: 2,
      });
    };
    b.onmouseenter = run;
    b.onfocus = run;
  }
}
function configureHover(o, key, value) {
  if (key === "hover" && o.hover && o.overEffect == null) {
    o.overEffect = o.zone ? "" : "Grow";
    o.hand = true;
    o.leaveMode = "reverse";
  }
  if (key === "overReveal" && find(value)) find(value).hidden = true;
  if (key === "leaveTarget" && o.leaveAction === "Reveal" && find(value))
    find(value).hidden = true;
  if (key === "overEffect" || key === "tapEffect") {
    let preset = (library.motionPresets || []).find((a) => a.id === value);
    o[key === "overEffect" ? "overPreset" : "tapPreset"] = preset
      ? fxBundle(preset)
      : null;
  }
}
function feedback(t, kind, name, bundle, loop = false, color) {
  let layer = node(t)?.querySelector("." + kind + "Layer");
  if (!layer || !name) return [];
  layer.getAnimations().forEach((m) => m.cancel());
  const opts = {
    id: kind,
    iterations: loop ? Infinity : 1,
    fill: kind === "over" ? "both" : "none",
  };
  if (bundle?.tracks?.length) {
    let { total, rows } = arrange(bundle.tracks);
    return rows.map((r) =>
      layer.animate(timeFrames(r, { ...t, path: bundle.path }, total), {
        ...opts,
        duration: total,
        composite: "add",
      }),
    );
  }
  if (!highlights.includes(name)) return [];
  let sustain = !["Pulse", "Wiggle", "Bounce"].includes(name);
  let ping = sustain && (kind === "tap" || loop);
  return [
    layer.animate(feedbackFrames(name, color), {
      ...opts,
      duration: sustain ? (loop ? 650 : 220) : 800,
      iterations: ping && !loop ? 2 : opts.iterations,
      direction: ping ? "alternate" : "normal",
      easing: "ease-in-out",
    }),
  ];
}
function hoverStart(o) {
  hoverEnd(false);
  let state = (hovered = { o, animations: [], restore: [] });
  function begin() {
    if (hovered !== state || !playing || hold || find(o.id) !== o || o.hidden)
      return;
    state.active = true;
    fireRules(o, "Hover in");
    if (!o.hover) return;
    for (let [id, hide] of [
      [o.overReveal, false],
      [o.overHide, true],
    ]) {
      let t = find(id);
      if (!t || t === o || !!t.hidden === hide) continue;
      state.restore.push({ t, hidden: !!t.hidden, applied: hide });
      show(t, hide);
      if (!hide && o.leaveMode !== "keep") node(t).classList.add("hoverHint");
    }
    let target = find(o.overTarget) || o;
    state.animations = feedback(
      target,
      "over",
      o.overEffect,
      o.overPreset,
      o.overLoop,
      o.overColor,
    );
    if (o.overSound === "ding") ding();
    else if (o.overSound) playSound(o.overSound);
  }
  let ms = o.hover ? clamp(+o.overDelay || 0, 0, 10) * 1000 : 0;
  if (ms) state.timer = setTimeout(begin, ms);
  else begin();
}
function hoverEnd(leaving = true) {
  let h = hovered;
  if (!h) return;
  hovered = null;
  clearTimeout(h.timer);
  let o = h.o;
  if (!h.active || !playing || find(o.id) !== o) return;
  for (let a of h.animations) {
    if (!leaving || o.leaveMode === "restore" || !o.leaveMode) a.cancel();
    else if (o.leaveMode === "keep") {
      if (o.overLoop) a.pause();
    } else if (a.currentTime > 0) {
      let d = a.effect.getTiming().duration;
      if (o.overLoop) a.currentTime = a.currentTime % (2 * d);
      a.playbackRate = -Math.max(1, a.currentTime / 320);
      a.onfinish = () => a.cancel();
      a.play();
    } else a.cancel();
  }
  if (!leaving || o.leaveMode !== "keep")
    for (let { t, hidden, applied } of h.restore) {
      node(t)?.classList.remove("hoverHint");
      if (find(t.id) === t && !!t.hidden === applied) show(t, hidden);
    }
  if (leaving) fireRules(o, "Hover out");
  if (leaving && o.hover && o.leaveAction)
    runAction({ ...o, click: o.leaveAction, to: o.leaveTarget });
}
function hitObject(el) {
  return el?.closest?.(".area article .obj");
}
document.addEventListener("pointerover", (e) => {
  if (!playing || hold || e.buttons || e.pointerType === "touch") return;
  let el = hitObject(e.target);
  if (!el || el === hitObject(e.relatedTarget)) return;
  let o = find(el.dataset.id);
  if (
    o &&
    (o.hover || hasEvent(o, "Hover in") || hasEvent(o, "Hover out")) &&
    lookOf(o) !== "Disabled" &&
    !o.hidden &&
    o !== hovered?.o
  )
    hoverStart(o);
});
document.addEventListener("pointerout", (e) => {
  if (!hovered || !playing || hold) return;
  let from = hitObject(e.target);
  if (from?.dataset.id === hovered.o.id && from !== hitObject(e.relatedTarget))
    hoverEnd();
});
window.addEventListener("blur", () => hoverEnd(false));
