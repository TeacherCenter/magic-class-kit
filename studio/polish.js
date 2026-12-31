// Keep navigation state separate from saved projects.
const panelMemory = new Map();
function openShelf(k, force = false) {
  if (left && $(".left"))
    panelMemory.set(left, {
      shelf,
      category,
      limit,
      search,
      top: +$(".left").dataset.top || $(".left").scrollTop,
    });
  const close = !force && !$(".left")?.hidden && left === k && !["Images", "Uploads"].includes(k);
  left = close ? "" : k;
  showSide(left ? "left" : "right");
  const m = panelMemory.get(left);
  shelf = m?.shelf || "all";
  if (
    !["all", "clip", "web", "favorites", "recent"].includes(shelf) &&
    !library.folders.some((f) => f.id === shelf)
  )
    shelf = "all";
  category = m?.category || "";
  limit = m?.limit || 16;
  search = m?.search || "";
  if (left === "Frames") frameMode = "add";
  render();
  if ($(".left")) $(".left").scrollTop = m?.top || 0;
}
function pageName(p, i) {
  return String(
    p.pageName ||
      p.items.find((o) => o.text?.trim?.() && !o.editHidden)?.text ||
      "Page " + (i + 1),
  )
    .trim()
    .slice(0, 72);
}
function pageOverview(focus = idx) {
  const position = dialog.querySelector(".sortGrid")?.scrollTop || 0;
  dialog.innerHTML =
    '<div id="sortStudio"><div class="spread"><h2>Pages · ' +
    project.pages.length +
    "</h2>" +
    btn("dismiss", "X", "", "", "Close pages") +
    '</div><p>Click a picture to open it or its name to rename it. Drag pages or use the arrows to reorder.</p><div class="sortGrid">' +
    project.pages
      .map((p, i) => {
        const name = pageName(p, i);
        return (
          '<div class="sortCard ' +
          (i === idx ? "currentPage" : "") +
          '" data-index="' +
          i +
          '" draggable="true"><button class="sortThumb" data-act="jumpPage:' +
          i +
          '" title="' +
          esc(name) +
          '">' +
          thumb(p, 148) +
          '</button><div class="row"><b>' +
          (i + 1) +
          '</b><input aria-label="Name page ' +
          (i + 1) +
          '" maxlength="72" placeholder="' +
          esc(name) +
          '" value="' +
          esc(p.pageName || "") +
          '"></div><div class="sortActions">' +
          btn("earlier:" + i, "ChevronLeft", "", "", "Move earlier", !i) +
          btn("copyPage:" + i, "Copy", "", "", "Duplicate page") +
          btn(
            "later:" + i,
            "ChevronRight",
            "",
            "",
            "Move later",
            i === project.pages.length - 1,
          ) +
          "</div></div>"
        );
      })
      .join("") +
    '</div><div class="spread">' +
    btn(
      "pageUndo",
      "Undo2",
      "Undo",
      "outline",
      "Undo page change",
      !pageUndos,
    ) +
    btn("dismiss", null, "Done", "primary") +
    "</div></div>";
  if (!dialog.open) dialog.showModal();
  const grid = $(".sortGrid");
  grid.scrollTop = position;
  grid.children[focus]?.scrollIntoView({ block: "nearest" });
  grid.onchange = (e) => {
    const p = project.pages[+e.target.closest(".sortCard").dataset.index],
      name = e.target.value.trim();
    if ((p.pageName || "") !== name) {
      commit(() => (p.pageName = name));
      pageUndos++;
      $('[data-act="pageUndo"]').disabled = false;
      const card = e.target.closest(".sortCard");
      card.querySelector("button").title = e.target.placeholder = pageName(
        p,
        +card.dataset.index,
      );
    }
  };
  let from = null;
  grid.ondragstart = (e) => {
    if (e.target.matches("input")) return;
    from = +e.target.closest(".sortCard").dataset.index;
    e.dataTransfer.setData("application/x-magic-page", String(from));
    e.dataTransfer.effectAllowed = "move";
  };
  grid.ondragover = (e) => {
    if (from === null) return;
    e.preventDefault();
    $(".sortOver")?.classList.remove("sortOver");
    e.target.closest(".sortCard")?.classList.add("sortOver");
  };
  grid.ondragend = () => {
    from = null;
    $(".sortOver")?.classList.remove("sortOver");
  };
  grid.ondrop = (e) => {
    e.preventDefault();
    const dest = e.target.closest(".sortCard");
    if (from !== null && dest) movePage(from, +dest.dataset.index);
  };
}
let pageUndos = 0;
function movePage(i, j, duplicate = false) {
  const pages = project.pages,
    current = page();
  if (!pages[i] || (!duplicate && (!pages[j] || i === j))) return;
  commit(() => {
    if (duplicate) {
      const p = duplicatePage(pages[i]);
      if (p.pageName) p.pageName = (p.pageName + " copy").slice(0, 72);
      pages.splice(j, 0, p);
    } else pages.splice(j, 0, pages.splice(i, 1)[0]);
    idx = pages.indexOf(current);
  });
  pageUndos++;
  pageOverview(j);
}
function toolFinder() {
  const o = selected(),
    single = o && !extra.length;
  let list = [
    [focusCanvas ? "Show panels" : "Focus on canvas", "focusCanvas", "distraction free hide workspace"],
    ["Pages", "pageOverview", "organize reorder rename duplicate slides"],
    ["Rulers & guides", "guideOptions", "snap grid align"],
    ["Page connections", "linkMap", "interactions links arrows overview triggers actions"],
    ["Page timeline", "timeline", "motion timing animations"],
    ["Choose a background", "scenes", "scenery classroom ocean space picture"],
    ["Page settings", "settings", "background size transition resize"],
    ...(page().bg
      ? [["Adjust background", "bgEdit", "photo reposition zoom fit"]]
      : []),
    ["Add text", "text", "heading font"],
    ["Preview", "previewMode", "try play test"],
    ...Object.keys(tabs).map((k) => [
      k,
      k,
      {
        Images: "photos clip art web search",
        Graphics: "paper cut stickers coloring",
        Frames: "masks letters numbers",
        Elements: "shapes illustrations",
        Uploads: "folders trash manage photos",
        Layers: "stack order lock visibility",
        Activities: "games dice spinner counter scratch",
        Media: "sound audio fonts",
        Embed: "website video",
        Projects: "file backups import",
      }[k] || "",
    ]),
    ["Upload images", "upload", "finder files photos"],
    ...workshop.designs.map(([id,name])=>[name,"make:"+id,"design"]),
    ...["games","class"].flatMap(group=>lessonTools.catalog(group).map(([id,name])=>
      [name,"make:"+id,group==="class"?"classroom tools":"activity builder"])),
  ];
  if (single)
    list.push(["Design", "tab:Design", "format color opacity position"]);
  if (single) {
    list.push(
      ["Animate", "tab:Animate", "motion effects path"],
      ["Interact", "tab:Interact", "hover drag drop flip click"],
    );
    if (!o.site && !o.scratch && o.zone !== "drop")
      list.push([
        "Add interaction",
        "ruleEdit:new",
        "state reveal toggle hide correct click hover drag drop",
      ]);
    if (!o.locked) {
      if (o.text != null)
        list.push(
          ["Browse fonts", "fontBook", "letters typeface text"],
          ["Fit box to text", "fitText", "shrink resize text"],
        );
      list.push(["Size & position", "measure", "resize rotate placement"]);
      if (picture(o) && src(o.asset) && !o.site && !o.scratch) {
        list.push([
          "Edit image",
          "cutStudio",
          "erase remove background cutout color replacement",
        ]);
        if (o.mask)
          list.push(["Reposition picture", "movePhoto", "crop fit zoom frame"]);
      }
    }
  }
  dialog.innerHTML =
    '<div id="findTools" class="stack"><div class="spread"><h2>Find a tool</h2>' +
    btn("dismiss", "X", "", "", "Close") +
    '</div><input type="search" id="toolQuery" aria-label="Find a tool" placeholder="Try guides, layers or frames"><div id="toolList"></div><small>Results depend on your selection. Press / on the canvas to search.</small></div>';
  const box = $("#toolQuery"),
    results = $("#toolList");
  function refresh() {
    const terms = box.value.toLowerCase().trim().split(/\s+/);
    const hits = list
      .filter(([name, , tags]) =>
        terms.every((t) => (name + " " + tags).toLowerCase().includes(t)),
      )
      .sort(
        (a, b) =>
          Number(b[0].toLowerCase().includes(terms[0])) -
          Number(a[0].toLowerCase().includes(terms[0])),
      );
    results.innerHTML =
      hits
        .map(([name, key]) =>
          btn(
            "tool:" + list.findIndex((x) => x[1] === key),
            tabs[key] || "ChevronRight",
            name,
          ),
        )
        .join("") ||
      "<p>No matching tools. Try another word or select an object first.</p>";
    results.scrollTop = 0;
  }
  box.oninput = refresh;
  box.onkeydown = (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      results.querySelector("button")?.click();
    }
  };
  results.onclick = (e) => {
    let b = e.target.closest("button");
    if (!b) return;
    e.stopPropagation();
    let key = list[+b.dataset.act.split(":")[1]][1];
    dialog.close();
    if (key in tabs && !["Projects","Create","Lessons"].includes(key)) openShelf(key, true);
    else act(key);
  };
  refresh();
  dialog.showModal();
  box.focus();
}
function polishAction(k, v) {
  const i = +v;
  switch (k) {
    case "focusCanvas":
      toggleCanvas();
      break;
    case "findTools":
      toolFinder();
      break;
    case "pageOverview":
      pageUndos = 0;
      pageOverview();
      break;
    case "pageUndo":
      if (pageUndos) {
        undo(historyStack, future);
        pageUndos--;
        pageOverview();
      }
      break;
    case "jumpPage":
      dialog.close();
      displayPage(i);
      break;
    case "earlier":
      movePage(i, i - 1);
      break;
    case "later":
      movePage(i, i + 1);
      break;
    case "copyPage":
      movePage(i, i + 1, true);
      break;
    default:
      return false;
  }
  return true;
}

// Jump to existing controls without duplicating their settings.
function panelJump() {
  const side = $(".right");
  if (!side || side.scrollHeight <= side.clientHeight + 90) return;
  const choices = [["Top", side.querySelector(".spread")]];
  for (const el of side.querySelectorAll(
    "h3,summary,[data-field=drag],[data-field=hover],[data-field=angle],[data-field=hidden],[data-act=bg],[data-act=fontBook],[data-act=cutStudio],[data-act='face:reverse']",
  )) {
    let label = el.closest("label")?.textContent || el.textContent;
    if (!label.trim()) continue;
    choices.push([label.trim().slice(0, 36), el.closest("label") || el]);
  }
  if (choices.length < 3) return;
  let select = document.createElement("select");
  select.className = "jumpPanel";
  select.setAttribute("aria-label", "Jump to controls");
  select.add(new Option("Jump to…", ""));
  for (let [i, [label]] of choices.entries()) select.add(new Option(label, i));
  select.onchange = () => {
    if (!select.value) return;
    let i = +select.value,
      el = choices[i][1];
    select.value = "";
    if (!i) {
      side.scrollTop = 0;
      return;
    }
    for (let d = el.closest("details"); d; d = d.parentNode.closest("details"))
      d.open = true;
    side.scrollTop +=
      el.getBoundingClientRect().top - side.getBoundingClientRect().top - 66;
    if (!matchMedia("(prefers-reduced-motion: reduce)").matches)
      el.animate(
        [{ backgroundColor: "#e5d7ff" }, { backgroundColor: "transparent" }],
        { duration: 1200 },
      );
  };
  side
    .querySelector(".spread")
    .insertBefore(select, side.querySelector(".spread button"));
}

// Layout is a window preference, never part of a page or its undo history.
const narrowKit = matchMedia("(max-width: 1200px)");
let focusCanvas = false, panelSide = "right";
function showSide(side) {
  panelSide = side;
  focusCanvas = false;
}
function workspaceLayout() {
  const shelf = $(".left"), settings = $(".right");
  const focus = focusCanvas && !bgDraft && !cropping;
  const single = (simpleStudio || narrowKit.matches) && shelf && settings;
  main.dataset.layout = focus ? "focus" : single ? panelSide : "both";
  for (const [el, side] of [[shelf, "left"], [settings, "right"]]) {
    if (!el) continue;
    const hide = focus || (single && panelSide !== side);
    if (hide && !el.hidden) el.dataset.top = el.scrollTop;
    el.hidden = !!hide;
    if (!hide && el.dataset.top) {
      el.scrollTop = +el.dataset.top;
      delete el.dataset.top;
    }
  }
  const toggle = $('[data-act="focusCanvas"]');
  if (toggle) {
    toggle.setAttribute("aria-pressed", String(focus));
    toggle.innerHTML = icon(focus ? "Minimize" : "Maximize") +
      (focus ? "Show panels" : "Focus");
    toggle.title = focus ? "Show panels (Esc)" : "Focus on the canvas (F)";
  }
}
function toggleCanvas() {
  focusCanvas = !focusCanvas;
  workspaceLayout();
  fit();
}
narrowKit.addEventListener("change", () => {
  if (!project || (playing && !previewOrigin)) return;
  workspaceLayout();
  fit();
});
