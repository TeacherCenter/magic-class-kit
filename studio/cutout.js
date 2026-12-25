// Work on a local, bounded copy. Nothing is stored until Save copy.
function removeEdgeColor(image, tolerance) {
  const { width: w, height: h, data } = image;
  const edge = [],
    colors = new Map();
  for (let x = 0; x < w; x++) edge.push(x, x + (h - 1) * w);
  for (let y = 1; y < h - 1; y++) edge.push(y * w, y * w + w - 1);
  for (let i of edge) {
    let j = i * 4;
    if (data[j + 3] < 100) continue;
    let code =
      (data[j] >> 4) * 256 + (data[j + 1] >> 4) * 16 + (data[j + 2] >> 4);
    let bin = colors.get(code) || [0, 0, 0, 0];
    bin[0]++;
    for (let c = 0; c < 3; c++) bin[c + 1] += data[j + c];
    colors.set(code, bin);
  }
  const best = [...colors.values()].sort((a, b) => b[0] - a[0])[0];
  if (!best || best[0] < edge.length * 0.08) return false;
  let rgb = best.slice(1).map((x) => Math.round(x / best[0]));
  const visited = new Uint8Array(w * h),
    q = new Uint32Array(w * h);
  let head = 0,
    tail = 0,
    changed = 0;
  function visit(i) {
    if (visited[i]) return;
    visited[i] = 1;
    let j = i * 4;
    if (data[j + 3] && colorDistance(data, j, rgb) > tolerance) return;
    if (data[j + 3]) changed++;
    data[j + 3] = 0;
    q[tail++] = i;
  }
  edge.forEach(visit);
  while (head < tail) {
    const i = q[head++];
    if (i % w) visit(i - 1);
    if (i % w !== w - 1) visit(i + 1);
    if (i >= w) visit(i - w);
    if (i < w * h - w) visit(i + w);
  }
  return changed > 0;
}
function colorDistance(d, i, rgb) {
  return Math.max(
    Math.abs(d[i] - rgb[0]),
    Math.abs(d[i + 1] - rgb[1]),
    Math.abs(d[i + 2] - rgb[2]),
  );
}
function editPixels(image, i, tolerance, replacement) {
  const d = image.data,
    rgb = d.slice(i, i + 3);
  if (!d[i + 3]) return false;
  for (let j = 0; j < d.length; j += 4) {
    if (!d[j + 3] || colorDistance(d, j, rgb) > tolerance) continue;
    if (!replacement) d[j + 3] = 0;
    else for (let a = 0; a < 3; a++) d[j + a] = replacement[a];
  }
  return true;
}
async function cutStudio(o) {
  const assetId = o.asset;
  const im = new Image();
  im.src = src(assetId);
  try {
    await im.decode();
  } catch {
    return toast("This picture could not be opened.");
  }
  if (playing || selected() !== o || dialog.open) return;
  const scale = Math.min(1, 2048 / Math.max(im.naturalWidth, im.naturalHeight));
  const w = Math.max(1, Math.round(im.naturalWidth * scale)),
    h = Math.max(1, Math.round(im.naturalHeight * scale));
  dialog.innerHTML = `<div id="cutStudio" class="stack"><div class="spread"><h2>Edit image</h2>${btn("dismiss", "X", "", "", "Close")}</div>
 <div class="cutLayout"><div class="stack cutTools">
 <button id="clearEdge" class="outline">${icon("Sparkles")} Remove background</button>
 <div class="pair"><button data-cut="erase">Erase</button><button data-cut="restore">Restore</button></div>
 <label>Brush <input type="range" min="2" max="100" id="cutSize" value="24"></label>
 <button data-cut="lasso">Freehand crop</button>
 <button data-cut="clear">Make color transparent</button>
 <button data-cut="replace">Replace color</button>
 <label>New color <input id="cutColor" type="color" value="#7041e6"></label>
 <label>Tolerance <input id="cutTolerance" type="range" min="0" max="130" value="30"></label>
 <p>Use a low tolerance for similar shades. Background removal works best on plain backdrops.</p></div>
 <div class="cutViewport"><canvas id="pixelCanvas" width="${w}" height="${h}"></canvas></div></div>
 <p id="cutHelp" role="status"></p><div class="spread"><div class="row"><button id="cutUndo">${icon("Undo2")} Undo</button><button id="cutRedo">${icon("Redo2")} Redo</button><button id="cutReset">Reset</button></div>
 <div class="row">${btn("dismiss", null, "Cancel", "outline")}<button id="cutSave" class="primary">Save copy</button></div></div>
 <p>The original stays available. Save copy places a still PNG in Uploads and uses it here. ${scale < 1 ? "This copy is limited to 2048 px on its longest side." : ""}</p></div>`;
  dialog.showModal();
  const canvas = $("#pixelCanvas"),
    ctx = canvas.getContext("2d", { willReadFrequently: true });
  canvas.style.width = "min(100%," + Math.max(1, (w / h) * 50) + "vh)";
  ctx.drawImage(im, 0, 0, w, h);
  const read = () => ctx.getImageData(0, 0, w, h),
    draw = (image) => ctx.putImageData(image, 0, 0);
  let original;
  try {
    original = read();
  } catch {
    dialog.close();
    return toast("Use a local PNG or JPEG for this edit.");
  }
  const help = $("#cutHelp"),
    undos = [],
    redos = [],
    capacity = Math.min(24, Math.max(3, Math.floor(60000000 / (w * h * 4))));
  let mode, gesture;
  const hints = {
    erase: "Brush over any area to erase it.",
    restore: "Brush over an area to restore the original pixels.",
    lasso:
      "Draw around the part to keep. The area outside becomes transparent.",
    clear: "Click a color to remove it everywhere in the picture.",
    replace:
      "Choose a new color, then click the color to replace in the picture.",
  };
  function tool(k) {
    mode = k;
    help.textContent = hints[k];
    for (let b of dialog.querySelectorAll("[data-cut]"))
      b.setAttribute("aria-pressed", b.dataset.cut === mode);
  }
  function controls() {
    $("#cutUndo").disabled = !undos.length;
    $("#cutRedo").disabled = !redos.length;
    $("#cutSave").disabled = !undos.length;
  }
  function record(before) {
    undos.push(before);
    if (undos.length > capacity) undos.shift();
    redos.length = 0;
    controls();
  }
  for (let b of dialog.querySelectorAll("[data-cut]"))
    b.onclick = () => tool(b.dataset.cut);
  $("#cutUndo").onclick = () => {
    if (undos.length) {
      redos.push(read());
      draw(undos.pop());
      controls();
    }
  };
  $("#cutRedo").onclick = () => {
    if (redos.length) {
      undos.push(read());
      draw(redos.pop());
      controls();
    }
  };
  $("#cutReset").onclick = () => {
    record(read());
    draw(original);
    tool(mode);
  };
  $("#clearEdge").onclick = () => {
    let image = read();
    if (removeEdgeColor(image, +$("#cutTolerance").value)) {
      record(read());
      draw(image);
      help.textContent =
        "Check the edges. Undo to retry with a different tolerance, or use Restore.";
    } else
      help.textContent =
        "No clear background found. Try Erase or Freehand crop.";
  };
  function at(e) {
    let rect = canvas.getBoundingClientRect();
    return [
      clamp(((e.clientX - rect.left) * w) / rect.width, 0, w - 1),
      clamp(((e.clientY - rect.top) * h) / rect.height, 0, h - 1),
    ];
  }
  function stroke(x, y) {
    let a = gesture.last || [x, y];
    ctx.save();
    if (mode === "lasso") {
      ctx.strokeStyle = "#8937ed";
      ctx.lineWidth = (2 * w) / canvas.getBoundingClientRect().width;
      ctx.lineTo(x, y);
      ctx.stroke();
    } else {
      let r = gesture.r;
      ctx.beginPath();
      ctx.moveTo(...a);
      ctx.lineTo(x + 0.001, y);
      ctx.lineCap = "round";
      ctx.lineWidth = 2 * r;
      ctx.globalCompositeOperation = "destination-out";
      ctx.stroke();
      if (mode === "restore") {
        ctx.globalCompositeOperation = "source-over";
        ctx.strokeStyle = ctx.createPattern(gesture.source, "no-repeat");
        ctx.stroke();
      }
    }
    ctx.restore();
    gesture.last = [x, y];
    gesture.length++;
  }
  canvas.onpointerdown = (e) => {
    if (e.button !== 0 || gesture) return;
    e.preventDefault();
    let [x, y] = at(e);
    if (mode === "clear" || mode === "replace") {
      const rgb = $("#cutColor")
          .value.slice(1)
          .match(/../g)
          .map((x) => parseInt(x, 16)),
        image = read();
      if (
        editPixels(
          image,
          4 * (Math.floor(y) * w + Math.floor(x)),
          +$("#cutTolerance").value,
          mode === "replace" ? rgb : null,
        )
      ) {
        record(read());
        draw(image);
      } else help.textContent = "Pick a solid part of the image.";
      return;
    }
    canvas.setPointerCapture(e.pointerId);
    gesture = {
      id: e.pointerId,
      before: read(),
      length: 0,
      r: (+$("#cutSize").value * w) / canvas.getBoundingClientRect().width / 2,
    };
    if (mode === "restore") {
      const source = document.createElement("canvas");
      source.width = w;
      source.height = h;
      source.getContext("2d").putImageData(original, 0, 0);
      gesture.source = source;
    }
    if (mode === "lasso") {
      ctx.beginPath();
      ctx.moveTo(x, y);
    }
    stroke(x, y);
  };
  canvas.onpointermove = (e) => {
    if (gesture?.id === e.pointerId) stroke(...at(e));
  };
  canvas.onpointercancel = () => {
    if (gesture) draw(gesture.before);
    gesture = null;
  };
  canvas.onpointerup = (e) => {
    if (gesture?.id !== e.pointerId) return;
    if (mode === "lasso") {
      draw(gesture.before);
      if (gesture.length < 3) {
        gesture = null;
        return;
      }
      ctx.save();
      ctx.closePath();
      ctx.globalCompositeOperation = "destination-in";
      ctx.fill();
      ctx.restore();
    }
    record(gesture.before);
    gesture = null;
  };
  $("#cutSave").onclick = () => {
    if (find(o.id) !== o || playing || o.asset !== assetId)
      return dialog.close();
    let pixels = read().data,
      opaque = false;
    for (let i = 3; i < pixels.length; i += 4)
      if (pixels[i]) {
        opaque = true;
        break;
      }
    if (!opaque) {
      help.textContent =
        "The picture is empty. Undo or restore part of it before saving.";
      return;
    }
    let k = uid(),
      a = library.assets[assetId];
    const name = labelFor(assetId) + " edit";
    library.assets[k] = {
      name,
      url: canvas.toDataURL("image/png"),
      ratio: w / h,
      topic: a?.topic,
      link: a?.link,
      creator: a?.creator,
      license: a?.license,
    };
    if (library.filing[assetId]) library.filing[k] = library.filing[assetId];
    dialog.close();
    commit(() => {
      o.asset = k;
      o.name = name;
    });
    toast("Saved a copy in Uploads");
  };
  tool("erase");
  controls();
}
