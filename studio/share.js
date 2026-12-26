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
    btn("export", "Download", "Editable project · .magic.json", "outline") +
    "<p>Import in Magic Class Kit to keep editing.</p>" +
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
function savePlayer() {
  const code = $("#kitRuntime"),
    css = $("#kitStyles");
  if (!code || !css)
    return toast("Open the built Magic Class Kit app to create a player.");
  const data = JSON.stringify(portable(project)).replaceAll("<", "\\u003c");
  const end = "<" + "/script>";
  const file = new Blob(
    [
      '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>',
      esc(project.name),
      "</title><style>",
      css.textContent,
      "</style>",
      '<body><header></header><main></main><dialog></dialog><div id="toast" role="status"></div>',
      '<input hidden type=file id="upload"><input hidden type=file id="importer"><input hidden type=file id="mediaFile">',
      '<script id="sharedActivity" type="application/json">',
      data,
      end,
      "<script>",
      code.textContent,
      end,
      "</body></html>",
    ],
    { type: "text/html;charset=utf-8" },
  );
  saveBlob(file, project.name.replace(/[\\/:]/g, "-") + ".play.html");
  dialog.close();
}
function startPlayer() {
  const data = JSON.parse(sharedActivity.textContent);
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
