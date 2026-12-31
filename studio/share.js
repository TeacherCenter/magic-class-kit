// Only the static runtime and the chosen project's portable file go into a
// player. Never serialize the editor DOM, active library or recovery history.
const sharedActivity = document.getElementById("sharedActivity");
function exportOptions() {
  const online = project.pages.some((p) => p.items.some((o) => o.site));
  dialog.innerHTML =
    '<div class="stack" id="exports"><div class="spread"><h2>Export activity</h2>' +
    btn("dismiss", "X", "", "", "Close") +
    "</div><strong>" +
    esc(project.name) +
    "</strong>" +
    btn("playFile", "MonitorPlay", "Playable activity · HTML", "primary") +
    "<p>Open in a browser to play without the editor. Includes this activity’s hidden objects, pictures, fonts and sounds. Share only with people who may see them.</p>" +
    (online
      ? "<p>Videos and websites need internet access. Some only work using Open in a new tab.</p>"
      : "") +
    btn(
      "protectedPlayer",
      "Lock",
      "Playable HTML with access code",
      "outline",
    ) +
    btn("export", "Download", "Editable project · .magic.json", "outline") +
    "<p>Import in Magic Class Kit to keep editing.</p>" +
    btn("boardFile", "MonitorPlay", "Whiteboard lesson · HTML", "outline") +
    "<p>Play on its own or inside a compatible display. Includes all lesson pages and attached media. The display can change or reset pages. No access code.</p>" +
    btn("sendLesson", "Upload", "Send lesson to another device", "outline") +
    "<p>Sends an editable copy of this lesson only. On the other device, use File → Import backup. The original stays put.</p>" +
    btn("savePicture", "Images", "Current page · PNG", "outline") +
    btn("printKit", "FilePlus2", "Print or save as PDF", "outline") +
    "<p>One page per sheet. Hidden objects stay hidden. Interactive effects and video won’t play on paper.</p>" +
    '<details><summary>Embed a hosted activity</summary><div class="stack"><p>Enter the web address of a playable HTML file already on your site. This creates embed code locally. Nothing is uploaded.</p>' +
    '<label>Activity URL<input id="hostedKit" type="url" placeholder="https://"></label>' +
    '<textarea readonly rows="4" id="embedKit" aria-label="Embed code" placeholder="Enter an HTTPS address first"></textarea>' +
    btn("copyEmbed", "Copy", "Copy embed code", "outline", "", true) +
    "</div></details></div>";
  $("#hostedKit").oninput = (e) => {
    const output = $("#embedKit");
    output.value = "";
    try {
      const url = new URL(e.target.value);
      if (url.protocol === "https:" && !url.username && !url.password)
        output.value =
          '<iframe title="' +
          esc(project.name) +
          '" src="' +
          esc(url.href) +
          '" style="width:100%;aspect-ratio:16/10;border:0" allowfullscreen></iframe>';
    } catch {}
    $('[data-act="copyEmbed"]').disabled = !output.value;
  };
  dialog.showModal();
}
// Only a deliberate tap starts sharing. Reuse the regular editable export:
// no version history, unrelated lessons, uploads, or changes to either library.
let sharingLesson = false;
async function sendLesson() {
  if (sharingLesson || !project || playing || sharedActivity) return;
  const title = project.name;
  const name = (title.replace(/[\\/:\u0000-\u001f\u007f]/g, "-").trim() || "Magic Class Kit lesson") + ".magic.json";
  try {
    const blob = projectFile();
    const file = new File([blob], name, { type: blob.type });
    const data = { files: [file] };
    dialog.close();
    if (typeof navigator.share !== "function" || !navigator.canShare?.(data)) {
      saveBlob(file, name);
      toast("Lesson copy downloaded. Share it from Downloads, then use File → Import backup on the other device.");
      return;
    }
    sharingLesson = true;
    try {
      await navigator.share(data);
    } catch (error) {
      if (error?.name === "AbortError") return;
      dialog.innerHTML = '<div class="stack" id="lessonShareFallback"><h2>Share a lesson copy</h2>' +
        '<p>The share menu couldn’t send this file. Download the copy, share it from Downloads or Files, then choose File → Import backup on the other device.</p>' +
        '<button class="primary" id="downloadLessonCopy">Download lesson copy</button>' +
        btn("dismiss", "X", "Cancel", "outline") + '</div>';
      $("#downloadLessonCopy").onclick = () => {
        saveBlob(file, name);
        dialog.close();
      };
      dialog.showModal();
    } finally {
      sharingLesson = false;
    }
  } catch {
    toast("Couldn’t prepare the lesson copy. Your lesson wasn’t changed.");
  }
}
async function copyEmbed() {
  const code = $("#embedKit");
  code.select();
  try {
    await navigator.clipboard.writeText(code.value);
    toast("Embed code copied");
  } catch {
    toast("Press Command + C to copy the selected code.");
  }
}
function savePlayer(board=false) {
  if (!$("#kitRuntime") || !$("#kitStyles"))
    return toast("Open the built Magic Class Kit app to create a player.");
  const pack=portable(project);
  if(board)pack.boardVersion=1;
  const data = JSON.stringify(pack).replaceAll("<", "\\u003c");
  const file = playerBlob(data);
  saveBlob(file, project.name.replace(/[\\/:]/g, "-") + (board?".board.html":".play.html"));
  dialog.close();
}
function playerBlob(data, protectedFile = false) {
  const code = $("#kitRuntime"),
    css = $("#kitStyles");
  const gate = protectedFile
    ? '<form id="unlockKit" autocomplete="off"><div class="stack"><h1>Magic Class Kit</h1><label>Activity access code<input type="password" autofocus autocomplete="off" autocapitalize="off" spellcheck="false" maxlength="80" required placeholder="Paste your code"></label><button class="primary">Open activity</button><p role="status">Use the code shared by your teacher.</p></div></form>'
    : "";
  const end = "<" + "/script>";
  return new Blob(
    [
      '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>',
      protectedFile ? "Magic Class Kit" : esc(project.name),
      "</title><style>",
      css.textContent,
      "</style>",
      '<body><header></header><main></main><dialog></dialog><div id="toast" role="status"></div>',
      '<input hidden type=file id="upload"><input hidden type=file id="importer"><input hidden type=file id="mediaFile">',
      '<script id="sharedActivity" type="application/json">',
      data,
      end,
      gate,
      protectedFile ? '<script type="text/plain" id="kitSource">' : "<script>",
      code.textContent,
      end,
      protectedFile ? "<script>(" + unlockKit.toString() + ")()" + end : "",
      "</body></html>",
    ],
    { type: "text/html;charset=utf-8" },
  );
}
// Included as a standalone bootstrap. No editor, project or player listeners
// run until Web Crypto authenticates the activity with the supplied code.
function unlockKit() {
  const form = document.getElementById("unlockKit"),
    field = form.querySelector("input"),
    notice = form.querySelector("p"),
    button = form.querySelector("button");
  const payload = document.getElementById("sharedActivity");
  if (!window.crypto?.subtle) {
    notice.textContent =
      "Open this file in a current browser or use a trusted HTTPS site.";
    button.disabled = true;
    return;
  }
  form.onsubmit = async (e) => {
    e.preventDefault();
    if (button.disabled) return;
    const value = field.value.replace(/[\s-]/g, "");
    if (!/^[a-f0-9]{32}$/i.test(value)) {
      notice.textContent = "Paste the full code that came with this activity.";
      field.focus();
      return;
    }
    button.disabled = true;
    notice.textContent = "Opening…";
    try {
      const { iv, cipher } = JSON.parse(payload.textContent);
      const raw = Uint8Array.from(value.match(/../g), (part) =>
        parseInt(part, 16),
      );
      const key = await crypto.subtle.importKey("raw", raw, "AES-GCM", false, [
        "decrypt",
      ]);
      const bytes = Uint8Array.from(atob(cipher), (c) => c.charCodeAt(0));
      const plain = await crypto.subtle.decrypt(
        { name: "AES-GCM", iv: new Uint8Array(iv) },
        key,
        bytes,
      );
      payload.textContent = new TextDecoder().decode(plain);
    } catch {
      notice.textContent =
        "This code didn’t open the activity. Check that the code and file go together.";
      button.disabled = false;
      field.select();
      return;
    }
    field.value = "";
    form.remove();
    const runtime = document.getElementById("kitSource"),
      script = document.createElement("script");
    script.textContent = runtime.textContent;
    runtime.replaceWith(script);
  };
}

async function protectedPlayer() {
  if (!window.crypto?.subtle || !$("#kitRuntime"))
    return toast(
      "Open the installed app or standalone HTML to create a protected file.",
    );
  dialog.innerHTML =
    '<div id="accessKit" class="stack"><div class="spread"><h2>Activity with access code</h2>' +
    btn("dismiss", "X", "", "", "Close") +
    "</div><p>Save the code separately before you close this window. A new export creates a different code. The app can’t recover a lost code.</p>" +
    '<label>Access code<input id="kitCode" readonly autocomplete="off" spellcheck="false"></label>' +
    '<button class="outline" id="copyKitCode" disabled>Copy code</button>' +
    '<button id="downloadKit" class="primary" disabled>Preparing activity…</button>' +
    '<p role="status">Nothing is uploaded. Share the file directly or host it on a trusted HTTPS site. Send the code separately.</p>' +
    "<small>Anyone with the file and code can open and copy the whole activity, including hidden content. Copies cannot be revoked.</small></div>";
  const panel = $("#accessKit"),
    field = $("#kitCode"),
    copyCode = $("#copyKitCode"),
    download = $("#downloadKit");
  dialog.addEventListener(
    "close",
    () => {
      field.value = "";
      panel.remove();
    },
    { once: true },
  );
  try {
    const input = new TextEncoder().encode(JSON.stringify(portable(project)));
    const raw = crypto.getRandomValues(new Uint8Array(16)),
      iv = crypto.getRandomValues(new Uint8Array(12));
    const key = await crypto.subtle.importKey("raw", raw, "AES-GCM", false, [
      "encrypt",
    ]);
    const bytes = new Uint8Array(
      await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, input),
    );
    let binary = "";
    for (let i = 0; i < bytes.length; i += 16384)
      binary += String.fromCharCode(...bytes.subarray(i, i + 16384));
    const file = playerBlob(
      JSON.stringify({ iv: Array.from(iv), cipher: btoa(binary) }),
      true,
    );
    if (!panel.isConnected || !dialog.open) return;
    field.value = Array.from(raw, (n) => n.toString(16).padStart(2, "0"))
      .join("")
      .toUpperCase()
      .match(/.{4}/g)
      .join("-");
    copyCode.disabled = false;
    copyCode.onclick = async () => {
      field.select();
      try {
        await navigator.clipboard.writeText(field.value);
        copyCode.textContent = "Code copied";
      } catch {
        copyCode.textContent = "Press ⌘C or Ctrl+C to copy";
      }
    };
    download.disabled = false;
    download.textContent = "Download protected HTML";
    download.onclick = () =>
      saveBlob(
        file,
        "Activity-" +
          Array.from(iv.slice(0, 4), (n) =>
            n.toString(16).padStart(2, "0"),
          ).join("") +
          ".play.html",
      );
  } catch {
    panel.querySelector('[role="status"]').textContent =
      "Couldn’t prepare this file. Try a smaller activity in the installed app.";
    download.textContent = "Download unavailable";
  }
}
function startPlayer() {
  const data = JSON.parse(sharedActivity.textContent);
  if(data.boardVersion===1 && parent!==window)connectLessonDisplay();
  project = data.project;
  library = {
    projects: [project],
    current: project.id,
    assets: data.assets,
    media: data.media,
  };
  setupLibrary();
  setupHome();
  startLesson();
  lesson.fold = true;
  live = copy(project);
  playing = true;
  playPage();
}
async function printKit() {
  dialog.close();
  const pages = document.createElement("div");
  pages.id = "printKit";
  pages.innerHTML = project.pages
    .map((p) => {
      const z = Math.min(950 / W(p), 660 / H(p));
      return (
        '<div><div class="frame" style="width:' +
        W(p) * z +
        "px;height:" +
        H(p) * z +
        'px">' +
        stillPage(p, z) +
        "</div></div>"
      );
    })
    .join("");
  document.body.append(pages);
  try {
    await Promise.all(
      [...pages.querySelectorAll("img")].map((i) => i.decode()),
    );
    await document.fonts.ready;
    window.print();
  } catch {
    toast(
      "A picture could not be loaded for printing. Check the images and try again.",
    );
  } finally {
    pages.remove();
  }
}

// Print and PNG use the same static starting view. Never mutate the live
// project, include editor handles, or print covered scratch-off answers.
function stillPage(p, zoom = 1) {
  const items = p.items
    .filter((o) => !o.hidden && !o.zone)
    .map((o) =>
      o.scratch
        ? {
            x: o.x,
            y: o.y,
            w: o.w,
            h: o.h,
            angle: o.angle,
            shape: "Square",
            color: "#dadde9",
          }
        : o,
    );
  return scene({ ...p, items }, zoom, true);
}
async function savePicture() {
  const p = page(),
    w = W(p),
    h = H(p);
  const name = project.name + " - page " + (idx + 1) + ".png";
  dialog.close();
  try {
    const root = document.createElement("div");
    root.style.cssText =
      "position:relative;width:100%;height:100%;font:14px -apple-system,Arial,sans-serif;color:#202336";
    root.innerHTML = stillPage(p);
    const style = document.createElement("style");
    style.textContent = $("#kitStyles").textContent;
    const keys = projectMediaKeys({ pages: [p] });
    for (const key of keys.media) {
      const font = library.media[key];
      if (font?.kind === "font" && /^[a-f0-9-]+$/i.test(key))
        style.textContent +=
          "@font-face{font-family:custom" +
          key +
          ';src:url("' +
          font.url +
          '")}';
    }
    root.prepend(style);
    let markup = new XMLSerializer().serializeToString(root);
    // A rasterized SVG cannot look up the editor's temporary image URLs.
    for (const key of keys.assets) {
      const image = shortUrls.get(key);
      if (image) markup = markup.replaceAll(image.short, () => image.url);
    }
    const image = new Image();
    image.src =
      "data:image/svg+xml;charset=utf-8," +
      encodeURIComponent(
        `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><foreignObject width="100%" height="100%">${markup}</foreignObject></svg>`,
      );
    await image.decode();
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    canvas.getContext("2d").drawImage(image, 0, 0);
    const file = await new Promise((resolve) => canvas.toBlob(resolve));
    if (!file) throw Error("PNG conversion failed");
    saveBlob(file, name);
  } catch {
    toast("Could not export this page as a picture. Try Print or save as PDF.");
  }
}

// The optional whiteboard export accepts one parent-owned MessagePort.
// Never forward assets, identifiers, page titles, or lesson interactions.
let lessonDisplayPort;
function reportDisplayPage(){
  lessonDisplayPort?.postMessage({type:"page",page:idx+1,total:live.pages.length});
}
function connectLessonDisplay(){
  window.addEventListener("message",function connect(event){
    if(event.source!==parent || event.data?.type!=="magic-class-kit.connect" ||
       event.data.version!==1 || event.ports.length!==1)return;
    window.removeEventListener("message",connect);
    lessonDisplayPort=event.ports[0];
    lessonDisplayPort.onmessage=({data})=>{
      if(!playing||!data)return;
      if(data.type==="status")return reportDisplayPage();
      if(data.type==="controls" && typeof data.visible==="boolean"){
        document.querySelector(".player footer").hidden=!data.visible;
        document.body.classList.toggle("boardClean",!data.visible);
        fit();return;
      }
      if(dialog.open)return;
      if(data.type==="goto"&&Number.isInteger(data.page)&&data.page>=1&&data.page<=live.pages.length)
        displayPage(data.page-1);
      else if(["next","prev","reset"].includes(data.type))act(data.type);
    };
    reportDisplayPage();
  });
}
