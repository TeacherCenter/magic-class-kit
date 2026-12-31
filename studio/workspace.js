// Library deletion is separate from page editing. Keep references intact in
// existing projects, restored activities and undo history.
function uploadKeys() {
  return Object.keys(library.assets).filter((k) => !library.trash[k]);
}
function inUse(k) {
  const replacement = (o) => o?.reverse === k || o?.afterAsset === k || o?.sequence?.includes(k);
  const pieces = (list) => list?.some((o) => o?.asset === k || replacement(o));
  const includes = (p) => p.pages?.some((a) => a?.bg === k || pieces(a?.items));
  return (
    library.projects.some(includes) ||
    Object.values(library.desks).some((d) =>
      d.versions.some((s) => includes(s.p)),
    ) ||
    (library.kits || []).some((a) => pieces(a.items)) ||
    [...historyStack, ...future].some((s) => includes(s.p)) ||
    pieces(clip || []) ||
    pieces(kitSelection) ||
    replacement(copiedBehavior)
  );
}
function trashView() {
  let items = Object.keys(library.trash);
  dialog.innerHTML =
    '<div class="stack"><div class="spread"><h2>Upload trash</h2>' +
    btn("dismiss", "X") +
    "</div><p>Projects keep their images. Permanent deletion is available only when an image is no longer used by a project, saved activity or editing history.</p>" +
    (items
      .map(
        (k) =>
          '<div class="trashRow">' +
          img(src(k)) +
          "<span>" +
          esc(labelFor(k)) +
          "</span>" +
          btn("restoreUpload:" + k, "RotateCcw", "Restore", "outline") +
          btn(
            "purge:" + k,
            "Trash2",
            inUse(k) ? "In use" : "Delete forever",
            "danger",
            "Delete permanently",
            inUse(k),
          ) +
          "</div>",
      )
      .join("") || "<p>Trash is empty.</p>") +
    "</div>";
  if (!dialog.open) dialog.showModal();
}
function inlineFolder(selectId) {
  return (
    '<div class="folderEditor">' +
    btn("inlineFolder:" + selectId, "Plus", "New folder", "outline") +
    '<div class="stack" hidden><label>Folder name<input id="folderName" maxlength="100" placeholder="New folder"></label>' +
    folderSelect("folderParent", "", "Top level") +
    '<div class="pair">' +
    btn("cancelFolder", null, "Cancel", "outline") +
    btn("createInline:" + selectId, "Check", "Create folder", "primary") +
    '</div><span id="folderWarning" role="status"></span></div></div>'
  );
}
function fileTools(k, v) {
  switch (k) {
    case "inlineFolder": {
      let box = $(".folderEditor");
      box.firstElementChild.hidden = true;
      box.lastElementChild.hidden = false;
      $("#folderParent").value = $("#" + v).value;
      $("#folderName").focus();
      break;
    }
    case "cancelFolder":
      $(".folderEditor").firstElementChild.hidden = false;
      $(".folderEditor").lastElementChild.hidden = true;
      break;
    case "createInline": {
      let name = $("#folderName").value.trim(),
        parent = $("#folderParent").value;
      if (!name) {
        $("#folderName").focus();
        break;
      }
      let f = library.folders.find(
        (f) =>
          f.parent === parent && f.name.toLowerCase() === name.toLowerCase(),
      );
      if (!f) {
        f = { name, id: uid(), parent };
        library.folders.push(f);
        persist();
      }
      for (let id of [v, "folderParent"]) {
        let box = $("#" + id);
        if (!Array.from(box.options).some((x) => x.value === f.id))
          box.add(
            new Option(folderNames().find((x) => x[0] === f.id)[1], f.id),
          );
        box.value = f.id;
      }
      $("#folderName").value = "";
      fileTools("cancelFolder");
      $("#" + v).focus();
      break;
    }
    case "trashUpload":
      if (!library.assets[v]) return true;
      library.trash[v] = Date.now();
      persist();
      dialog.close();
      render();
      toast("Moved to Trash. Restore it in Uploads.");
      break;
    case "trashView":
      trashView();
      break;
    case "restoreUpload":
      delete library.trash[v];
      persist();
      render();
      trashView();
      break;
    case "purge":
      if (
        library.trash[v] &&
        !inUse(v) &&
        confirm("Permanently delete “" + labelFor(v) + "” from this browser?")
      ) {
        for (let d of [
          library.assets,
          library.trash,
          library.filing,
          library.names,
        ])
          delete d[v];
        for (let a of ["favorites", "recent"])
          library[a] = library[a].filter((id) => id !== v);
        persist();
        trashView();
        render();
      }
      break;
    default:
      return false;
  }
  return true;
}
document.addEventListener("keydown", (e) => {
  if (e.target.id === "folderName" && e.key === "Enter") {
    e.preventDefault();
    $(".folderEditor .primary").click();
  }
});
// Background placement is normalized so zoom, thumbnails and playback match.
let bgDraft = null,
  bgDrag = null;
function bgBox(p, config = p.placement || {}) {
  let ratio = library.assets[p.bg]?.ratio || (Object.hasOwn(sceneImages, p.bg) ? 1672 / 941 : p.bg === "Meadow" ? 16 / 9 : 1);
  let w =
      (config.fit === "fit" ? Math.min : Math.max)(W(p), H(p) * ratio) *
      clamp(+config.zoom || 1, 0.25, 5),
    h = w / ratio;
  let dx = W(p) - w,
    dy = H(p) - h;
  return {
    w,
    h,
    dx,
    dy,
    x: dx * clamp(config.x ?? 0.5, 0, 1),
    y: dy * clamp(config.y ?? 0.5, 0, 1),
  };
}
function bgCSS(p, config) {
  if (!p.bg) return "";
  let b = bgBox(p, config);
  return (
    "background-image:url(" +
    src(p.bg) +
    ");background-repeat:no-repeat;background-size:" +
    b.w +
    "px " +
    b.h +
    "px;background-position:" +
    b.x +
    "px " +
    b.y +
    "px;"
  );
}
function bgControls() {
  return (
    '<h3>Adjust background</h3><div class="pair">' +
    btn(
      "bgFit:fill",
      null,
      "Fill",
      bgDraft.fit === "fit" ? "outline" : "active",
    ) +
    btn(
      "bgFit:fit",
      null,
      "Fit",
      bgDraft.fit === "fit" ? "active" : "outline",
    ) +
    '</div><p>Fill crops the edges. Fit shows the entire image. Drag the background on the page to position it.</p><div class="spread">Zoom <output id="bgPercent"></output></div><input id="bgScale" type="range" aria-label="Background zoom" min="25" max="500" step="1" value="' +
    Math.round(100 * bgDraft.zoom) +
    '">' +
    btn("bgCenter", null, "Center image", "outline") +
    '<div class="pair">' +
    btn("bgCancel", null, "Cancel", "outline") +
    btn("bgApply", "Check", "Done", "primary") +
    "</div>"
  );
}
function paintBg() {
  let b = bgBox(page(), bgDraft),
    el = $(".area article");
  el.style.backgroundSize = b.w + "px " + b.h + "px";
  el.style.backgroundPosition = b.x + "px " + b.y + "px";
  $("#bgPercent").value = Math.round(100 * bgDraft.zoom) + "%";
}
function showBgEditor() {
  main.classList.add("arranging");
  for (let el of document.querySelectorAll(
    "header,nav,aside.left,.bar,footer,.workspaceTools",
  ))
    el.inert = true;
  let panel = $(".right");
  panel.innerHTML = bgControls();
  panel.scrollTop = 0;
  $("#bgScale").oninput = (e) => {
    bgDraft.zoom = +e.target.value / 100;
    paintBg();
  };
  paintBg();
}
function chooseScene(newPage = false) {
  const builtIn = ["Meadow", ...Object.keys(sceneImages)];
  const tiles = keys => '<div class="sceneTiles">' + keys.map(k =>
    `<button data-act="${newPage ? "newScene" : "setScene"}:${esc(k)}"
      aria-pressed="${!newPage && page().bg === k}">${img(src(k))}<span>${esc(builtIn.includes(k) ? k : labelFor(k))}</span></button>`
  ).join("") + "</div>";
  dialog.innerHTML = '<div class="stack" id="scenePicker"><div class="spread"><h2>' +
    (newPage ? "Start with a scene" : "Page background") + "</h2>" +
    btn(newPage ? "backDesk" : "dismiss", "X", "", "", "Cancel") +
    "</div>" + tiles(builtIn) +
    (!newPage && page().bg ? '<div class="pair">' +
      btn("bgEdit", "Settings2", "Adjust current", "outline") +
      btn("removeScene", "X", "Remove", "outline") + "</div>" : "") +
    '<h3>My uploads</h3><input type="search" id="sceneSearch" placeholder="Search uploaded pictures" aria-label="Search uploaded pictures"><div id="sceneUploads"></div></div>';
  const searchBox = $("#sceneSearch"), all = uploadKeys().reverse();
  function results() {
    const matches = all.filter(k => labelFor(k).toLowerCase().includes(searchBox.value.trim().toLowerCase()));
    $("#sceneUploads").innerHTML = matches.length ? tiles(matches) :
      "<p>" + (all.length ? "No matching pictures." : "Add pictures in Images to use your own backgrounds.") + "</p>";
  }
  searchBox.oninput = results;
  results();
  if (!dialog.open) dialog.showModal();
  dialog.scrollTop = 0;
}
function backgroundCommand(k, v) {
  if (k === "scenes") {
    chooseScene();
    return true;
  }
  if (k === "newScene" || k === "setScene" || k === "removeScene") {
    dialog.close();
    const bg = k === "removeScene" ? "" : v;
    if (k === "newScene") {
      const p = fresh();
      p.pages[0].bg = bg;
      openProject(p);
    } else if (page().bg !== bg) {
      commit(() => { page().bg = bg; delete page().placement; });
    }
    return true;
  }
  if (k === "bgEdit" && page().bg) {
    dialog.close();
    extra = [];
    sel = null;
    right = "Design";
    bgDraft = { fit: "fill", zoom: 1, x: 0.5, y: 0.5, ...page().placement };
    render();
    return true;
  }
  if (!bgDraft) return false;
  if (k === "bgApply" || k === "bgCancel") {
    let config = bgDraft;
    bgDrag = bgDraft = null;
    head.inert = false;
    if (k === "bgApply") commit(() => (page().placement = config));
    else render();
  } else if (k === "bgFit") {
    bgDraft = { fit: v, zoom: 1, x: 0.5, y: 0.5 };
    showBgEditor();
  } else if (k === "bgCenter") {
    bgDraft.x = bgDraft.y = 0.5;
    paintBg();
  }
  return true;
}
function dragBackground(e) {
  if (!bgDrag) return;
  let [x, y] = point(e),
    b = bgBox(page(), bgDraft);
  if (Math.abs(b.dx) > 0.01)
    bgDraft.x = clamp(bgDrag.u + (x - bgDrag.x) / b.dx, 0, 1);
  if (Math.abs(b.dy) > 0.01)
    bgDraft.y = clamp(bgDrag.v + (y - bgDrag.y) / b.dy, 0, 1);
  paintBg();
}
document.addEventListener("dblclick", (e) => {
  if (
    !playing &&
    !bgDraft &&
    !cropping &&
    page().bg &&
    e.target.matches(".area article")
  )
    act("bgEdit");
});
