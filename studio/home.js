Object.assign(icons, {
  House:
    '<path d="M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8"/><path d="M3 10a2 2 0 0 1 .709-1.528l7-6a2 2 0 0 1 2.582 0l7 6A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
  Star: '<path d="M11.525 2.295a.53.53 0 0 1 .95 0l2.31 4.679a2.12 2.12 0 0 0 1.595 1.16l5.166.756a.53.53 0 0 1 .294.904l-3.736 3.638a2.12 2.12 0 0 0-.611 1.878l.882 5.14a.53.53 0 0 1-.771.56l-4.618-2.428a2.12 2.12 0 0 0-1.973 0L6.396 21.01a.53.53 0 0 1-.77-.56l.881-5.139a2.12 2.12 0 0 0-.611-1.879L2.16 9.795a.53.53 0 0 1 .294-.906l5.165-.755a2.12 2.12 0 0 0 1.597-1.16z"/>',
  Folders:
    '<path d="M20 5a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h2.5a1.5 1.5 0 0 1 1.2.6l.6.8a1.5 1.5 0 0 0 1.2.6z"/><path d="M3 8.268a2 2 0 0 0-1 1.738V19a2 2 0 0 0 2 2h11a2 2 0 0 0 1.732-1"/>',
  LayoutTemplate:
    '<rect width="18" height="7" x="3" y="3" rx="1"/><rect width="9" height="7" x="3" y="14" rx="1"/><rect width="5" height="7" x="16" y="14" rx="1"/>',
  History:
    '<path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/><path d="M12 7v5l4 2"/>',
  FolderPlus:
    '<path d="M12 10v6"/><path d="M9 13h6"/><path d="M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z"/>',
  Clock3: '<circle cx="12" cy="12" r="10"/><path d="M12 6v6h4"/>',
  Globe:
    '<circle cx="12" cy="12" r="10"/><path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20"/><path d="M2 12h20"/>',
  Video:
    '<path d="m16 13 5.223 3.482a.5.5 0 0 0 .777-.416V7.87a.5.5 0 0 0-.752-.432L16 10.5"/><rect x="2" y="6" width="14" height="12" rx="2"/>',
  SquareArrowOutUpRight:
    '<path d="M21 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h6"/><path d="m21 3-9 9"/><path d="M15 3h6v6"/>',
  Bookmark:
    '<path d="M17 3a2 2 0 0 1 2 2v15a1 1 0 0 1-1.496.868l-4.512-2.578a2 2 0 0 0-1.984 0l-4.512 2.578A1 1 0 0 1 5 20V5a2 2 0 0 1 2-2z"/>',
  Search: '<path d="m21 21-4.34-4.34"/><circle cx="11" cy="11" r="8"/>',
  Link: '<path d="m11 6 1.5-1.5a5 5 0 0 1 8.415 3.51A5 5 0 0 1 19.5 11.5L18 13"/><path d="m13 18-1.5 1.5a5 5 0 0 1-8.415-3.51A5 5 0 0 1 4.5 12.5L6 11"/><path d="m9 15 6-6"/>',
  Pencil:
    '<path d="M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z"/><path d="m15 5 4 4"/>',
  Ellipsis:
    '<circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/><circle cx="5" cy="12" r="1"/>',
  MonitorPlay:
    '<path d="M15.033 9.44a.647.647 0 0 1 0 1.12l-4.065 2.352a.645.645 0 0 1-.968-.56V7.648a.645.645 0 0 1 .967-.56z"/><path d="M12 17v4"/><path d="M8 21h8"/><rect x="2" y="3" width="20" height="14" rx="2"/>',
  PanelsTopLeft:
    '<rect width="18" height="18" x="3" y="3" rx="2"/><path d="M3 9h18"/><path d="M9 21V9"/>',
  CirclePlay:
    '<path d="M9 9.003a1 1 0 0 1 1.517-.859l4.997 2.997a1 1 0 0 1 0 1.718l-4.997 2.997A1 1 0 0 1 9 14.996z"/><circle cx="12" cy="12" r="10"/>',
  CodeXml:
    '<path d="m18 16 4-4-4-4"/><path d="m6 8-4 4 4 4"/><path d="m14.5 4-5 16"/>',
});
let fromProjects = null,
  homeView = "recent",
  homeQuery = "",
  homeItem,
  priorDraft;
function setupHome() {
  library.desks ??= {};
  library.projectFolders ??= [];
  library.purgedProjects ??= {};
  for (let p of library.projects) library.desks[p.id] ??= { versions: [] };
  dropLooseDesks();
}
// History of a project that is gone would keep its pictures "in use".
function dropLooseDesks() {
  const ids = new Set(library.projects.map((p) => p.id));
  for (let id of Object.keys(library.desks))
    if (!ids.has(id)) delete library.desks[id];
}
function versionOf(p, label) {
  let info = library.desks[p.id];
  info.versions.unshift({ date: Date.now(), label, p: copy(p) });
  let auto = 0;
  info.versions = info.versions.filter((a) => a.label || ++auto <= 10);
}
function trackProject() {
  if (!project) return;
  let info = (library.desks[project.id] ??= { versions: [] });
  let current = JSON.stringify(project);
  if (priorDraft !== current) {
    if (priorDraft && JSON.parse(priorDraft).id === project.id) {
      let last = info.versions[0];
      if (!last || Date.now() - last.date >= 120000)
        versionOf(JSON.parse(priorDraft), "");
      // Still being worked on, perhaps in another window: take it out of Trash.
      delete info.trashed;
    }
    info.used = Date.now();
    priorDraft = current;
  }
}
function safeThumb(p, w) {
  try {
    return thumb(p.pages[0], w);
  } catch {
    return "<p>Damaged. Click to open a repaired copy.</p>";
  }
}
function homeCard(p) {
  let m = library.desks[p.id],
    folder = library.projectFolders.find((f) => f.id === m.folder);
  if(simpleStudio)return '<div class="deskCard"><button class="project" data-act="open:'+esc(p.id)+'" aria-label="Open '+esc(p.name)+'">'+safeThumb(p,clamp(Math.floor((innerWidth-360)/3),172,310))+'</button>'+
    '<div class="spread"><strong>'+esc(p.name)+'</strong>'+btn("starProject:"+p.id,"Star","",m.star?"starred":"","Favorite")+btn("deskMore:"+p.id,"Ellipsis","","","Project options")+'</div>'+
    '<div class="spread"><small>'+esc(folder?.name||"My projects")+" · "+(p.pages?.length||0)+" page"+(p.pages?.length===1?"":"s")+'</small>'+btn("presentDesk:"+p.id,"Play","Present")+'</div></div>';
  return `<div class="deskCard">
 <button class="project" aria-label="Open ${esc(p.name)}" data-act="open:${esc(p.id)}">${safeThumb(p, 204)}</button>
 <div class="spread"><strong>${esc(p.name)}</strong>${btn("starProject:" + p.id, "Star", "", m.star ? "starred" : "", m.star ? "Unfavorite" : "Favorite")}</div>
 <small>${esc(folder?.name || "My projects")} · ${p.pages?.length || 0} page${p.pages?.length === 1 ? "" : "s"}${m.template ? " · Template" : ""}</small>
 <button class="presentCard" data-act="presentDesk:${esc(p.id)}" aria-label="Present ${esc(p.name)}">${icon("Play")}Present</button>
 <div class="row">${btn("copyDesk:" + p.id, "Copy", m.template ? "Use template" : "Duplicate")}${btn("manageDesk:" + p.id, "Pencil", "", "", "Rename, move or mark as template")}${btn("versions:" + p.id, "History", "", "", "Version history")}${btn("trashProject:" + p.id, "Trash2", "", "", "Delete project")}</div></div>`;
}
function trashCard(p) {
  return `<div class="deskCard"><div class="project">${safeThumb(p, 204)}</div><strong>${esc(p.name)}</strong><small>Deleted ${new Date(library.desks[p.id].trashed).toLocaleDateString()}</small>
 <div class="row">${btn("restoreProject:" + p.id, "RotateCcw", "Restore", "outline")}${btn("purgeProject:" + p.id, "Trash2", "Delete forever", "danger")}</div></div>`;
}
function homeResults() {
  const inTrash = homeView === "trash";
  let items = library.projects
    .filter((p) => {
      let m = library.desks[p.id];
      return (
        !!m.trashed === inTrash &&
        (inTrash ||
          homeView === "recent" ||
          m[homeView] === true ||
          m.folder === homeView) &&
        (p.name+" "+(library.projectFolders.find(f=>f.id===m.folder)?.name||"")).toLowerCase().includes(homeQuery.toLowerCase().trim())
      );
    })
    .sort(
      (a, b) =>
        (library.desks[b.id].used || 0) - (library.desks[a.id].used || 0),
    );
  if(simpleStudio) {
    const hide=!!homeQuery.trim() || homeView!=="recent";
    $("#continueSlot").hidden=hide;
    $("#startShelf").parentElement.hidden=hide;
  }
  $("#startShelf").hidden = !!homeQuery.trim() || homeView !== "recent";
  $("#projectSection").textContent = homeQuery.trim() ? "Search results" :
    ({ recent: "Recent projects", star: "Favorites", template: "Templates", trash: "Trash" })[homeView]
    || library.projectFolders.find(f => f.id === homeView)?.name || "Projects";
  $("#homeGrid").innerHTML =
    items.map(inTrash ? trashCard : homeCard).join("") ||
    (inTrash
      ? "<p>No deleted projects here.</p>"
      : "<p>No matching projects here yet.</p>");
}
function projects() {
  let navButton = (v, i, n) =>
    btn("deskView:" + v, i, n, homeView === v ? "active" : "");
  const html = `<div id="desk"><div class="spread"><h2 class="row">${icon("Sparkles")} Magic Class Kit</h2>${btn("dismiss", "X", "", "", "Back to editor")}</div>
 <div class="deskLayout"><div class="stack deskNav">
 ${btn("new", "Plus", "New project", "primary")}${navButton("recent", "Clock3", "Recent")}${navButton("star", "Star", "Favorites")}${navButton("template", "LayoutTemplate", "Templates")}${navButton("trash", "Trash2", "Trash")}
 <hr><h3>Folders</h3>${btn("deskFolder", "FolderPlus", "New folder", "outline")}${library.projectFolders.map((f) => navButton(f.id, "FolderOpen", f.name)).join("")}
 <hr>${btn("import", "Upload", "Import backup")}${btn("allBackup", "Download", "Back up everything")}${diskState ? btn("dailyCopies", "History", "Daily copies") : ""}${btn("clone", "Copy", "Copy current")}${btn("sample", "Sparkles", "Apple example")}
 <hr><h3>Drive via Finder</h3>${btn("driveSave", "Download", "Save a copy")}${btn("driveOpen", "FolderOpen", "Open project")}${btn("driveArt", "Images", "Add pictures")}
 </div><div class="deskBody"><div class="spread"><input id="homeSearch" placeholder="Search projects" aria-label="Search projects" value="${esc(homeQuery)}">${btn("versions:" + project.id, "History", "Version history", "outline")}</div>
 <div id="startShelf">
   <button data-act="new">${icon("FilePlus2")}Blank page</button>
   <button data-act="startDesk:kit">${img(src("Red apple"))}Drag &amp; count</button>
   <button data-act="startDesk:flip">${img(src("clip-honeybee"))}Flip card</button>
   <button data-act="startDesk:scene">${img(src("Meadow"))}Start with a scene</button>
 </div>
 <h3 id="projectSection"></h3><div id="homeGrid"></div>
 <details class="deskStorage" ${diskState === "failed" || diskRecoveryNotice ? "open" : ""}><summary>Where your work is saved</summary><p id="storageNote">${esc(storageNote())}</p><p>Use Import backup to bring in a Magic Class Kit file.</p></details></div></div></div>`;
  const again = dialog.open && document.activeElement?.dataset.act;
  dialog.innerHTML = html;
  const desk=$("#desk"), nav=desk.querySelector(".deskNav");
  nav.insertAdjacentHTML("beforeend",btn("layoutSwitch","PanelLeft",simpleStudio?"Expanded workspace":"Simplified workspace"));
  if(simpleStudio){
    const top=desk.firstElementChild, body=desk.querySelector(".deskBody");
    $("#homeSearch").placeholder="Search projects and folders";
    top.insertBefore($("#homeSearch"),top.lastElementChild);
    top.insertBefore(nav.querySelector('[data-act=new]'),top.lastElementChild);
    const recent=nav.querySelector('[data-act="deskView:recent"]');
    recent.innerHTML=icon("Grid2X2")+"My projects";
    recent.insertAdjacentHTML("afterend",btn("Lessons","History","Saved lessons"));
    const heading=body.firstElementChild;
    heading.prepend(nav.querySelector('[data-act=import]'));
    heading.insertAdjacentHTML("afterbegin","<h2>My projects</h2>");
    heading.insertAdjacentHTML("afterend",'<div id="continueSlot"></div>');
    const starters=$("#startShelf");
    const more=document.createElement("details");
    more.innerHTML="<summary>Quick starts</summary>";
    try{more.open=library.projects.length<=1 && !localStorage.getItem("mck.quickStartsClosed");}catch{}
    more.ontoggle=()=>{try{localStorage.setItem("mck.quickStartsClosed",more.open?"":"1");}catch{}};
    starters.before(more);more.append(starters);
    savedLessons.latest($("#continueSlot"));
  }
  dialog.showModal();
  if (again)
    dialog.querySelector('[data-act="' + CSS.escape(again) + '"]')?.focus();
  $("#homeSearch").oninput = (e) => {
    homeQuery = e.target.value;
    homeResults();
  };
  homeResults();
}
function deskForm(label, html) {
  dialog.innerHTML =
    '<div class="stack"><div class="spread"><h2>' +
    esc(label) +
    "</h2>" +
    btn("backDesk", "X", "", "", "Back to projects") +
    "</div>" +
    html +
    "</div>";
  (dialog.querySelector("input") || dialog.querySelector(".stack > :not(.spread) button, .stack > button") || dialog.querySelector("button"))?.focus();
}
function focusHome() {
  if (keyboardUser) $("#homeSearch")?.focus();
}
// ---- Daily copies kept by the Mac app ----
let openedCopy = null;
const dayName = (d) =>
  new Date(d + "T12:00").toLocaleDateString(undefined, {
    weekday: "long",
    month: "long",
    day: "numeric",
  });
async function showCopies() {
  deskForm("Daily copies", "<p>Looking for daily copies…</p>");
  let html;
  try {
    const res = await diskCall("/copies");
    if (!res.ok) throw Error();
    const days = await res.json();
    html =
      "<p>The app keeps a copy of your work from the start of each day you use it, for the last 14 days.</p>" +
      (days
        .map((d) => btn("dailyCopy:" + d, "History", dayName(d), "outline"))
        .join("") || "<p>There are no daily copies yet.</p>");
  } catch {
    html =
      "<p>Daily copies could not be opened. Close this window, then open Magic Class Kit from your Applications folder.</p>";
  }
  if (dialog.open) deskForm("Daily copies", html);
}
async function showCopy(day) {
  let html;
  try {
    const res = await diskCall("/copies/" + day);
    if (!res.ok) throw Error();
    openedCopy = { day, library: (await res.json()).library };
    const list = openedCopy.library.projects;
    html =
      "<p>Bringing a project back adds a separate copy. Your current projects are not changed.</p>" +
      list
        .map(
          (p) =>
            `<div class="spread historyLine"><div><strong>${esc(p.name)}</strong><p>${p.pages?.length || 0} page${p.pages?.length === 1 ? "" : "s"}</p></div>${btn("bringBack:" + p.id, "RotateCcw", "Bring back", "outline", "Bring back " + p.name)}</div>`,
        )
        .join("") +
      (list.length > 1
        ? btn("bringBack:all", "RotateCcw", "Bring back everything", "outline")
        : "") +
      btn("dailyCopies", "ChevronLeft", "Other days");
  } catch {
    openedCopy = null;
    html =
      "<p>This daily copy could not be read.</p>" +
      btn("dailyCopies", "ChevronLeft", "Other days");
  }
  if (dialog.open) deskForm(dayName(day), html);
}
function bringBack(id) {
  const { day, library: saved } = openedCopy;
  try {
    // Work on a copy, so the same day can be used again.
    const data = structuredClone(
      libraryBackup(saved, id === "all" ? null : [id]),
    );
    if (!data.kitProjects.length) throw Error();
    for (let entry of data.kitProjects) {
      entry.project.name += " · from " + day;
      delete entry.trashed;
    }
    importData(data);
    toast("Brought back from " + dayName(day));
  } catch {
    toast("This project is damaged and could not be brought back.");
  }
}
function deskAction(k, v) {
  let p = library.projects.find((a) => a.id === v);
  if (["starProject", "trashProject", "restoreProject", "purgeProject",
       "presentDesk", "copyDesk", "manageDesk", "saveDesk", "versions"].includes(k) && !p) {
    toast("That project no longer exists here.");
    if (dialog.open) projects();
    return true;
  }
  switch (k) {
    case "presentDesk":
      if (!draws(p)) {
        toast("Open this project to repair it before presenting.");
        return true;
      }
      if (p !== project) openProject(p);
      else dialog.close();
      fromProjects = { idx, sel, extra: [...extra] };
      idx = 0;
      act("play");
      break;
    case "startDesk":
      if (v === "scene") {
        chooseScene(true);
        break;
      }
      openProject(fresh());
      showSide("right");
      addPreset(v);
      break;
    case "allBackup":
      backup(true);
      break;
    case "deskView":
      homeView = v;
      homeQuery = "";
      projects();
      break;
    case "backDesk":
      projects();
      break;
    case "deskFolder":
      deskForm(
        "New project folder",
        '<input id="deskName" maxlength="60" placeholder="Folder name">' +
          btn("makeFolder", "Plus", "Create folder", "primary"),
      );
      break;
    case "makeFolder": {
      let name = $("#deskName").value.trim();
      if (!name) return true;
      let f = library.projectFolders.find(
        (f) => f.name.toLowerCase() === name.toLowerCase(),
      );
      if (!f) {
        f = { id: uid(), name };
        library.projectFolders.push(f);
      }
      homeView = f.id;
      homeQuery = "";
      persist();
      projects();
      break;
    }
    case "starProject":
      library.desks[v].star = !library.desks[v].star;
      persist();
      homeResults();
      break;
    case "trashProject": {
      if (p === project) {
        const next =
          library.projects
            .filter((a) => a !== p && !library.desks[a.id].trashed)
            .sort(
              (a, b) =>
                (library.desks[b.id].used || 0) -
                (library.desks[a.id].used || 0),
            )[0] || fresh();
        openProject(next);
      }
      library.desks[v].trashed = Date.now();
      persist();
      projects();
      focusHome();
      toast("Moved to Trash. You can restore it in Projects, Trash.");
      break;
    }
    case "restoreProject":
      delete library.desks[v].trashed;
      persist();
      projects();
      focusHome();
      toast("Restored");
      break;
    case "purgeProject":
      if (
        !library.desks[v].trashed ||
        !confirm(
          "Permanently delete “" + p.name + "” and its version history? This cannot be undone.",
        )
      )
        break;
      if (p === project) {
        const next = library.projects.find((a) => a !== p && !library.desks[a.id]?.trashed) || fresh();
        openProject(next);
        if (project === p) openProject(fresh());
        if (project === p) {
          toast("Could not switch projects safely. Nothing was deleted.");
          break;
        }
      }
      // One durable deletion marker for browser tabs and desktop file merges.
      (library.purgedProjects ??= {})[v] = Date.now();
      library.projects = library.projects.filter((a) => a !== p);
      delete library.desks[v];
      persist();
      projects();
      focusHome();
      break;
    case "dailyCopies":
      showCopies();
      break;
    case "dailyCopy":
      showCopy(v);
      break;
    case "bringBack":
      bringBack(v);
      break;
    case "copyDesk": {
      let c = { ...copy(p), id: uid(), name: p.name + " copy" };
      library.desks[c.id] = { versions: [], folder: library.desks[v].folder };
      openProject(c);
      break;
    }
    case "manageDesk": {
      let m = library.desks[v];
      deskForm(
        "Project details",
        `<label>Name <input id="deskName" value="${esc(p.name)}"></label><label>Folder <select id="deskSelect"><option value="">No folder</option>${library.projectFolders.map((f) => '<option value="' + f.id + '" ' + (m.folder === f.id ? "selected" : "") + ">" + esc(f.name) + "</option>").join("")}</select></label><label><input type="checkbox" id="deskTemplate" ${m.template ? "checked" : ""}> Show in Templates</label><p>Use template makes an independent copy.</p>${btn("saveDesk:" + v, "Check", "Save changes", "primary")}`,
      );
      break;
    }
    case "saveDesk":
      p.name = $("#deskName").value.trim() || p.name;
      Object.assign(library.desks[v], {
        folder: $("#deskSelect").value,
        template: $("#deskTemplate").checked,
        used: Date.now(),
      });
      if (p === project) $("#title").value = p.name;
      persist();
      projects();
      break;
    case "versions":
      homeItem = p;
      deskForm(
        "Version history",
        `<strong>${esc(p.name)}</strong><div class="row"><input id="deskName" placeholder="Name this version">${btn("saveVersion", "Bookmark", "Save version", "primary")}</div><p>Up to 10 automatic snapshots plus your named versions. Restore opens a separate copy.</p>` +
          library.desks[v].versions
            .map(
              (s, i) =>
                `<div class="spread historyLine">${safeThumb(s.p, 110)}<div><strong>${esc(s.label || "Automatic")}</strong><p>${new Date(s.date).toLocaleString()}</p></div>${btn("recover:" + i, "History", "Restore copy", "outline")}</div>`,
            )
            .join(""),
      );
      break;
    case "saveVersion":
      versionOf(homeItem, $("#deskName").value.trim() || "Saved version");
      persist();
      deskAction("versions", homeItem.id);
      break;
    case "recover": {
      let s = library.desks[homeItem.id].versions[+v];
      openProject({ ...copy(s.p), id: uid(), name: s.p.name + " · restored" });
      break;
    }
    default:
      return false;
  }
  return true;
}
