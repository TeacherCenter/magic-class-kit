// Builder rules supplement the original inspector actions. Only live copies change during play.
const looks = [
  "Normal",
  "Selected",
  "Correct",
  "Try again",
  "Dimmed",
  "Disabled",
];
const eventsForRule = [
  "Click",
  "Hover in",
  "Hover out",
  "Correct drop",
  "Missed drop",
  "Animation ends",
];
const reactions = [
  "Change state",
  "Toggle selection",
  "Reveal",
  "Hide",
  "Toggle",
  "Animate",
  "Flip",
  "Add one",
  "Subtract one",
  "Reset count",
  "Celebrate",
];
const rulesOf = (o) => (Array.isArray(o?.rules) ? o.rules : []);
const hasEvent = (o, event) => rulesOf(o).some((r) => r.event === event);
const lookOf = (o) => (looks.includes(o.look) ? o.look : "Normal");
function ruleText(r, o) {
  const t = find(r.to) || o;
  return (
    r.event +
    (r.when ? " while " + r.when : "") +
    " → " +
    (r.action === "Celebrate"
      ? "Celebrate"
      : (t === o ? "This object" : readable(t)) +
        " · " +
        (r.action === "Change state" ? r.state : r.action))
  );
}
function rulePanel(o) {
  return (
    '<div class="builderPanel"><h3>Interaction builder</h3>' +
    rulesOf(o)
      .map(
        (r, i) =>
          '<div class="ruleLine">' +
          btn("ruleEdit:" + i, null, ruleText(r, o), "outline") +
          btn("ruleRemove:" + i, "X", "", "", "Remove interaction") +
          "</div>",
      )
      .join("") +
    btn("ruleEdit:new", "Plus", "Add interaction", "primary") +
    '<div class="quickLinks">' +
    (!o.zone && !o.drag ? btn("choose", "Move", "Drag to…", "outline") : "") +
    btn("quickReveal", "Eye", "Reveal…", "outline", "Click this object to reveal another") +
    "</div><label>Starting state" +
    options(
      "look",
      looks.map((x) => [x, x]),
      lookOf(o),
    ) +
    "</label></div>"
  );
}
let ruleDraft;
function ruleChoice(k, value, label = value) {
  return (
    '<button data-act="rulePick:' +
    k +
    "|" +
    value +
    '" aria-pressed="' +
    (ruleDraft[k] === value) +
    '">' +
    esc(label) +
    "</button>"
  );
}
function ruleThumb(t) {
  let z = Math.min(72 / Math.max(1, t.w), 46 / Math.max(1, t.h));
  return (
    '<span class="rulePic"><span style="width:' +
    t.w +
    "px;height:" +
    t.h +
    "px;transform:scale(" +
    z +
    ')">' +
    art(t, true) +
    "</span></span>"
  );
}
function ruleDialog(o) {
  const r = ruleDraft,
    t = find(r.to) || o,
    drop = r.event.endsWith("drop");
  const issue =
    r.event === "Animation ends" && !tracks(o).length
      ? "Add an effect to this object in Animate first."
      : r.event === "Animation ends" && o.loop
      ? "Turn off Loop continuously so the animation can finish."
      : r.event === "Animation ends" && t === o && ["Animate", "Reveal"].includes(r.action)
      ? "Choose a different object for this action."
      : drop && (!o.drag || !eligible(o).length)
      ? "Turn on Draggable and choose a drop target in Interact first."
      : r.action === "Flip" && !t.reverse
        ? "Choose an object with a back picture."
        : ["Add one", "Subtract one", "Reset count"].includes(r.action) &&
            t.widget !== "counter"
          ? "Choose a counter."
          : r.action === "Reveal" && t === o && r.event === "Click"
            ? "Choose a different object to reveal on click."
            : "";
  let scroll = dialog.querySelector(".ruleTargets")?.scrollTop || 0;
  dialog.innerHTML =
    '<div id="ruleStudio"><div class="spread"><h2>' +
    (r.index === -1 ? "Add interaction" : "Edit interaction") +
    "</h2>" +
    btn("dismiss", "X", "", "", "Close") +
    "</div>" +
    '<div class="ruleSource">' +
    ruleThumb(o) +
    "<strong>" +
    esc(readable(o)) +
    '</strong><label>Source state<select id="ruleWhen">' +
    ["", ...looks.slice(0, -1)]
      .map(
        (x) =>
          "<option " +
          (r.when === x ? "selected " : "") +
          'value="' +
          x +
          '">' +
          (x || "Any state") +
          "</option>",
      )
      .join("") +
    "</select></label></div>" +
    '<h3>1 &nbsp; When this happens</h3><div class="rulePills">' +
    eventsForRule.map((x) => ruleChoice("event", x)).join("") +
    "</div>" +
    '<h3>2 &nbsp; Choose an action</h3><div class="rulePills">' +
    reactions.map((x) => ruleChoice("action", x)).join("") +
    "</div>" +
    (r.action === "Celebrate"
      ? ""
      : '<div class="spread"><h3>3 &nbsp; Which object?</h3>' +
        btn("pickRuleTarget", "MousePointerClick", "Choose on canvas", "outline") +
        '</div><div class="ruleTargets">' +
        [o, ...page().items.filter((a) => a !== o && !a.site)]
          .map(
            (a) =>
              '<button aria-pressed="' +
              (a === t) +
              '" data-act="rulePick:to|' +
              (a === o ? "" : a.id) +
              '">' +
              ruleThumb(a) +
              "<span>" +
              esc(a === o ? "This object" : readable(a)) +
              "</span></button>",
          )
          .join("") +
        "</div>") +
    (r.action === "Change state"
      ? '<h3>4 &nbsp; New state</h3><div class="rulePills">' +
        looks.map((x) => ruleChoice("state", x)).join("") +
        "</div>"
      : "") +
    (r.action === "Reveal" && t !== o
      ? '<label><input type="checkbox" id="ruleHide" ' +
        (r.hide ? "checked" : "") +
        "> Start this target hidden</label>"
      : "") +
    '<div class="ruleSummary">' +
    esc(issue || ruleText(r, o)) +
    '</div><div class="ruleFooter">' +
    btn("dismiss", null, "Cancel", "outline") +
    btn("ruleSave", null, "Save interaction", "primary", "", !!issue) +
    "</div></div>";
  if (!dialog.open) dialog.showModal();
  const grid = dialog.querySelector(".ruleTargets");
  if (grid) grid.scrollTop = scroll;
  $("#ruleWhen").onchange = (e) => {
    r.when = e.target.value;
    ruleDialog(o);
  };
  if ($("#ruleHide"))
    $("#ruleHide").onchange = (e) => (r.hide = e.target.checked);
}
function ruleCommand(k, v, o) {
  switch (k) {
    case "pickRuleTarget":
      startConnection("rule");
      break;
    case "quickReveal":
      ruleDraft = { event: "Click", action: "Reveal", to: "", state: "Selected", when: "", index: -1, hide: true };
      startConnection("rule");
      break;
    case "afterMotion":
      ruleDraft = { event: "Animation ends", action: "Reveal", to: "", state: "Selected", when: "", index: -1, hide: true };
      ruleDialog(o);
      break;
    case "ruleEdit": {
      let index = v === "new" ? -1 : Number(v),
        saved = rulesOf(o)[index];
      ruleDraft = {
        event: "Click",
        action: "Change state",
        to: "",
        state: "Selected",
        when: "",
        ...saved,
        index,
        hide: saved ? !!find(saved.to)?.hidden : true,
      };
      ruleDialog(o);
      break;
    }
    case "rulePick": {
      let [key, value] = v.split("|");
      ruleDraft[key] = value;
      if (key === "action" && value === "Celebrate") ruleDraft.to = "";
      if (key === "to") ruleDraft.hide = true;
      ruleDialog(o);
      break;
    }
    case "ruleSave": {
      let { index, hide, ...rule } = ruleDraft;
      dialog.close();
      commit(() => {
        o.rules ??= [];
        if (index < 0) o.rules.push(rule);
        else o.rules[index] = rule;
        if (rule.action === "Reveal" && find(rule.to))
          find(rule.to).hidden = hide;
      });
      break;
    }
    case "ruleRemove":
      commit(() => o.rules.splice(Number(v), 1));
      break;
    default:
      return false;
  }
  return true;
}
function fireRules(o, event, chain = []) {
  // Evaluate every condition against the state before this event.
  const before = lookOf(o);
  for (let r of rulesOf(o)) {
    if (r.event !== event || (r.when && r.when !== before)) continue;
    let t = r.to ? find(r.to) : o;
    if (!t) continue;
    if (r.action === "Change state" || r.action === "Toggle selection") {
      t.look =
        r.action === "Change state"
          ? r.state
          : lookOf(t) === "Selected"
            ? "Normal"
            : "Selected";
      const el = node(t);
      if (el) el.dataset.look = lookOf(t);
    } else if (reactions.includes(r.action))
      runAction({ id: o.id, click: r.action, to: t.id }, chain);
  }
}

// The same picker handles drop zones and the object acted on by a rule.
// A rule remains a draft until Save interaction, including its initial visibility.
function startConnection(kind) {
  const source = selected();
  if (!page().items.some(t => t !== source && !t.editHidden && (kind !== "rule" || !t.site))) {
    toast("Add another visible object to connect first.");
    return;
  }
  if (dialog.open) dialog.close();
  picking = kind;
  drawing = false;
  render();
  if (keyboardUser) $(".area .obj.canConnect")?.focus();
}
function connectionUI() {
  main.classList.add("connecting");
  for (const el of document.querySelectorAll("header, nav, aside, section footer, .workspaceTools"))
    el.inert = true;
  for (const t of page().items) {
    const el = node(t);
    const valid = t !== selected() && !t.editHidden && !(picking === "rule" && t.site);
    el.classList.toggle("canConnect", valid);
    el.tabIndex = valid ? 0 : -1;
  }
  $(".bar").innerHTML = '<strong role="status">' +
    (picking === "rule" ? "Choose the object to " + esc(ruleDraft.action.toLowerCase()) : "Choose a drop target") +
    '</strong>' + btn("cancelConnect", "X", "Cancel", "outline");
}
function finishConnection(t) {
  const kind = picking;
  if (t && (t === selected() || (kind === "rule" && t.site))) return;
  picking = false;
  head.inert = false;
  if (kind === "rule") {
    if (t) {
      ruleDraft.to = t.id;
      ruleDraft.hide = true;
    }
    render();
    ruleDialog(selected());
  } else if (t) {
    commit(() => Object.assign(selected(), {
      target: t.id, snap: true, back: true, drag: true,
    }));
  } else render();
}
function connectionLines(o) {
  if (!o || playing || picking || extra.length || right !== "Interact") return "";
  const links = new Map();
  for (const rule of rulesOf(o)) {
    const t = find(rule.to);
    if (t && t !== o) links.set(t, "#087b83");
  }
  if (o.drag) for (const t of eligible(o)) links.set(t, "#7434de");
  if (!links.size) return "";
  const x = o.x + o.w / 2, y = o.y + o.h / 2;
  return '<svg class="guide" aria-hidden="true">' +
    [...links].map(([t, color], i) => {
      if (t.editHidden) return "";
      const u = t.x + t.w / 2, v = t.y + t.h * 0.6;
      const arc = clamp(Math.min(y, v) - 90, 10, H() - 10);
      return `<defs><marker id="arrow${i}" markerWidth="5" markerHeight="5" refX="5" refY="2.5" orient="auto"><path d="M0 0L5 2.5L0 5Z" fill="${color}"/></marker></defs><path d="M${x} ${y} Q${(x+u)/2} ${arc} ${u} ${v}" stroke="${color}" stroke-width="4" stroke-dasharray="10 8" fill="none" marker-end="url(#arrow${i})"/> `;
    }).join("") + "</svg>";
}
