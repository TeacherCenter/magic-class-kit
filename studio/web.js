let videoQuery = "",
  videoKey = "",
  videoHits = [],
  videoNotice = "",
  videoRequest,
  linkDraft = "";
let macVideo = null, rememberedVideo = false, videoSettingsOpen = false,
  videoReplacing = false, videoBusy = false;
const inMacVideo = () => !document.querySelector('meta[name="magic-kit-preview"]') && location.protocol === "http:" && location.hostname === "127.0.0.1";
const hasVideoKey = () => rememberedVideo || Boolean(videoKey);
function redrawVideo() {
  if (left === "YouTube" && !playing) render();
}
function macVideoCall(path, method = "GET", data, signal) {
  return fetch("/youtube/" + path, {
    method, signal, cache: "no-store",
    headers: { "X-Kit": "youtube", ...(data ? { "Content-Type": "application/json" } : {}) },
    ...(data ? { body: JSON.stringify(data) } : {}),
  });
}
async function loadVideoKey() {
  if (!inMacVideo() || macVideo !== null || videoBusy) return;
  videoBusy = true;
  try {
    const response = await macVideoCall("key");
    macVideo = response.ok || response.status === 503;
    if (response.ok) rememberedVideo = (await response.json()).remembered === true;
    if (response.status === 503) videoNotice = "Keychain is unavailable. You can still paste a video link.";
  } catch {
    macVideo = false;
  } finally {
    videoBusy = false;
    redrawVideo();
  }
}
function videoSettings() {
  const form = !hasVideoKey() || videoReplacing;
  return `<details id="ytSettings"${videoSettingsOpen ? " open" : ""}>
 <summary>Search inside the editor${hasVideoKey() ? " · Connected" : ""}</summary>
 <div class="stack">
 <p>${rememberedVideo ? "Connected · Saved in macOS Keychain." : videoKey ? "Connected for this tab only." :
    macVideo ? "Enter your YouTube Data API v3 key. Save it on this Mac to reconnect automatically." :
      "Enter a YouTube Data API v3 key for thumbnail results. It stays in this tab until closed or refreshed."}</p>
 ${form ? `<input type="password" id="videoKey" autocomplete="off" autocapitalize="off" spellcheck="false" maxlength="200" aria-label="YouTube API key" placeholder="YouTube API key">
 ${macVideo ? '<label><input type="checkbox" id="rememberVideo" checked> Remember on this Mac</label>' : ""}
 ${btn("videoConnect", "Check", hasVideoKey() ? "Save replacement" : "Connect", "outline")}
 ${videoReplacing ? btn("videoCancel", "X", "Cancel", "outline") : ""}` :
    btn("videoTest", "Check", "Test connection", "outline") +
    btn("videoReplace", "Pencil", "Replace key", "outline") +
    btn("videoDisconnect", "X", "Disconnect", "outline")}
 </div></details>`;
}
async function updateVideoKey(action) {
  if (videoBusy) return;
  const input = $("#videoKey");
  const entered = input?.value.trim();
  const saveOnMac = macVideo && $("#rememberVideo")?.checked;
  if (action === "videoConnect" && !entered) {
    input?.focus();
    return;
  }
  videoBusy = true;
  videoSettingsOpen = true;
  const notice = $("#ytNotice");
  if (notice) notice.textContent = action === "videoDisconnect" ? "Disconnecting…" : "Checking YouTube…";
  try {
    let response;
    if (action === "videoConnect" && saveOnMac) {
      response = await macVideoCall("key", "PUT", { key: entered });
      if (response.ok) {
        rememberedVideo = true;
        videoKey = "";
        videoNotice = "Connected. This Mac will remember your key.";
      }
    } else if (action === "videoConnect" || action === "videoDisconnect") {
      if (rememberedVideo || (action === "videoDisconnect" && macVideo && !videoKey))
        response = await macVideoCall("key", "DELETE");
      if (!response || response.ok) {
        rememberedVideo = false;
        videoKey = action === "videoConnect" ? entered : "";
        videoNotice = videoKey ? "Ready to search in this tab." : "Disconnected.";
      }
    } else {
      response = rememberedVideo ? await macVideoCall("test", "POST") :
        await fetch("https://www.googleapis.com/youtube/v3/i18nRegions?part=snippet&hl=en_US", {
          headers: { "X-Goog-Api-Key": videoKey }, signal: AbortSignal.timeout(15000),
        });
      if (response.ok) videoNotice = "YouTube connection works.";
    }
    if (response && !response.ok) {
      videoNotice = response.status === 503 ? "Couldn’t access Keychain. Check that your Mac is unlocked." :
        response.status === 502 ? "Couldn’t reach YouTube. Try again, or paste a video link." :
        "Couldn’t verify the key. Check the key, API restrictions, and quota.";
    } else if (action !== "videoTest") {
      videoRequest?.abort();
      videoHits = [];
      videoReplacing = false;
    }
  } catch {
    videoNotice = "Couldn’t complete the request. Try again, or paste a video link.";
  } finally {
    videoBusy = false;
    redrawVideo();
  }
}
function parseSite(input) {
  let s = input.trim();
  if (s.startsWith("<")) {
    let tag = s.match(/<iframe\b[^>]*?\ssrc\s*=\s*(["'])(.*?)\1/i);
    if (!tag)
      throw Error("Paste an HTTPS address or iframe with a source link.");
    s = tag[2].replaceAll("&amp;", "&");
  }
  if (/^(www\.)?(youtube\.com|youtu\.be)\//i.test(s)) s = "https://" + s;
  let u = new URL(s);
  if (u.protocol !== "https:" || u.username || u.password)
    throw Error("Use a secure https:// link.");
  let host = u.hostname.replace(/^(www|m|music)\./, "");
  if (["youtube.com", "youtu.be", "youtube-nocookie.com"].includes(host)) {
    let id =
      host === "youtu.be"
        ? u.pathname.slice(1)
        : u.searchParams.get("v") ||
          u.pathname.match(/^\/(?:embed|shorts|live)\/([^/]+)/)?.[1];
    if (!/^[\w-]{11}$/.test(id || ""))
      throw Error("Copy a specific YouTube video link.");
    let start = u.searchParams.get("start") || u.searchParams.get("t") || "";
    let t = start.match(/^(?:(\d+)h)?(?:(\d+)m)?(\d*)s?$/);
    let sec = t
      ? Number(t[1] || 0) * 3600 + Number(t[2] || 0) * 60 + Number(t[3] || 0)
      : 0;
    return {
      id,
      host: "YouTube",
      url: "https://www.youtube.com/watch?v=" + id + (sec ? "&t=" + sec : ""),
      frame:
        "https://www.youtube-nocookie.com/embed/" +
        id +
        (sec ? "?start=" + sec : ""),
    };
  }
  let frame = u.href;
  if (host === "vimeo.com" && /^\/\d+$/.test(u.pathname))
    frame = "https://player.vimeo.com/video" + u.pathname;
  if (host === "drive.google.com" && u.pathname.startsWith("/file/d/"))
    frame = u.origin + u.pathname.replace(/\/view$/, "/preview");
  if (host === "docs.google.com")
    frame =
      u.origin + u.pathname.replace(/\/edit$/, "/preview") + u.search + u.hash;
  return { host, url: u.href, frame };
}
function linkPanel() {
  let youtube = left === "YouTube";
  if (youtube) queueMicrotask(loadVideoKey);
  return panel(
    left,
    `<p>${youtube ? "Find a video or paste its share link." : "Paste a website link or iframe code from the site’s Share menu."}</p>
 ${
   youtube
     ? `<input id="ytQuery" value="${esc(videoQuery)}" placeholder="Search YouTube" aria-label="Search YouTube">
 ${btn("findVideo", "Search", hasVideoKey() ? "Search videos" : "Search on YouTube", "primary")}${hasVideoKey() ? btn("youtubeTab", "SquareArrowOutUpRight", "Open YouTube search", "outline") : ""}
 ${videoSettings()}
 <p id="ytNotice" role="status">${esc(videoNotice || (!hasVideoKey() ? "Search opens YouTube in another tab. Copy the video link back here." : ""))}</p>`
     : ""
 }
 <textarea id="embedUrl" placeholder="https://…" aria-label="Link or iframe">${esc(linkDraft)}</textarea>
 ${btn("insertSite", "Plus", youtube ? "Add video" : "Add embed", "primary")}
 <p id="linkNotice" role="alert"></p>
 ${youtube ? '<div id="videoResults" class="stack">' + hitCards() + "</div>" : ""}
 <p>Try it in Preview. Some sites only allow opening in a new tab.${location.protocol === "file:" ? " Use the Mac app for embedded YouTube playback." : ""}</p>`,
  );
}
function hitCards() {
  return videoHits
    .map(
      (r, i) =>
        `<button class="hitCard" data-act="videoHit:${i}"><img loading="lazy" src="https://i.ytimg.com/vi/${r.id}/mqdefault.jpg" alt=""><strong>${esc(r.title)}</strong><small>${esc(r.channel)} · Add video</small></button>`,
    )
    .join("");
}
async function findVideos() {
  let q = videoQuery.trim();
  if (!q) {
    $("#ytQuery").focus();
    return;
  }
  if (!hasVideoKey()) {
    window.open(
      "https://www.youtube.com/results?search_query=" + encodeURIComponent(q),
      "_blank",
      "noopener,noreferrer",
    );
    return;
  }
  videoRequest?.abort();
  let req = (videoRequest = new AbortController());
  videoNotice = "Searching YouTube…";
  $("#ytNotice").textContent = videoNotice;
  videoHits = [];
  $("#videoResults").innerHTML = "";
  try {
    let params = new URLSearchParams({
      part: "snippet",
      type: "video",
      safeSearch: "strict",
      videoEmbeddable: "true",
      videoSyndicated: "true",
      maxResults: 12,
      q,
    });
    const signal = AbortSignal.any([req.signal, AbortSignal.timeout(16000)]);
    let res = rememberedVideo ? await macVideoCall("search", "POST", { q }, signal) : await fetch(
      "https://www.googleapis.com/youtube/v3/search?" + params,
      {
        headers: { "X-Goog-Api-Key": videoKey },
        signal,
      },
    );
    if (rememberedVideo && res.status === 409 && !req.signal.aborted) {
      rememberedVideo = false;
      videoNotice = "No saved key on this Mac. Reconnect or paste a video link.";
      redrawVideo();
      return;
    }
    if (!res.ok) throw Error();
    let data = await res.json();
    if (req.signal.aborted) return;
    videoHits = data.items
      .filter((r) => /^[\w-]{11}$/.test(r.id.videoId))
      .map((r) => ({
        id: r.id.videoId,
        title: r.snippet.title
          .replaceAll("&amp;", "&")
          .replaceAll("&#39;", "'")
          .replaceAll("&quot;", '"'),
        channel: r.snippet.channelTitle,
      }));
    videoNotice = videoHits.length
      ? "Choose a video to add it. Review before class."
      : "No embeddable results. Try different words.";
  } catch {
    if (req.signal.aborted) return;
    videoNotice =
      "Search unavailable. Check the key, quota and connection, or paste a link.";
  }
  if ($("#ytNotice")) {
    $("#ytNotice").textContent = videoNotice;
    $("#videoResults").innerHTML = hitCards();
  }
}
function siteArt(o, mini) {
  let s = parseSite(o.site),
    active = playing && !mini;
  return `<div class="art siteBox ${s.id ? "youtubeBox" : ""} ${active ? "siteLive" : ""}"><div class="siteScreen">${active ? btn("loadSite:" + o.id, s.id ? "CirclePlay" : "Globe", s.id ? "Load video" : "Load website") : icon(s.id ? "CirclePlay" : "Globe")}<strong>${esc(o.name)}</strong></div><div class="siteFoot">${esc(s.host)}${active ? '<a target="_blank" rel="noopener noreferrer" href="' + esc(s.url) + '">Open ↗</a>' : ""}</div></div>`;
}
function webAction(k, v) {
  if (k === "loadSite" && playing) {
    let o = find(v),
      s = parseSite(o.site),
      screen = node(o).querySelector(".siteScreen");
    screen.innerHTML = `<iframe title="${esc(o.name)}" referrerpolicy="strict-origin-when-cross-origin" sandbox="allow-scripts allow-same-origin allow-forms allow-presentation" allow="fullscreen; picture-in-picture" src="${esc(s.frame)}"></iframe>`;
    return true;
  }
  if (playing) return false;
  switch (k) {
    case "videoConnect":
    case "videoDisconnect":
    case "videoTest":
      updateVideoKey(k);
      break;
    case "videoReplace":
    case "videoCancel":
      videoReplacing = k === "videoReplace";
      videoSettingsOpen = true;
      redrawVideo();
      if (videoReplacing) $("#videoKey")?.focus();
      break;
    case "youtubeTab":
      window.open(
        "https://www.youtube.com/results?search_query=" +
          encodeURIComponent(videoQuery),
        "_blank",
        "noopener,noreferrer",
      );
      break;
    case "findVideo":
      findVideos();
      break;
    case "videoHit":
    case "insertSite":
    case "updateSite": {
      try {
        let r = k === "videoHit" ? videoHits[+v] : null;
        let s = parseSite(
          r
            ? "https://youtu.be/" + r.id
            : k === "updateSite"
              ? $("#changeSite").value
              : $("#embedUrl").value,
        );
        if (k === "insertSite" && left === "YouTube" && !s.id)
          throw Error("Use a YouTube video link or choose Embed.");
        let name = r?.title || s.host;
        if (k === "updateSite")
          commit(() => Object.assign(selected(), { site: s.url, name }));
        else {
          linkDraft = "";
          let w = Math.min(W() * 0.78, ((H() * 0.85 - 32) * 16) / 9),
            h = (w * 9) / 16 + 32;
          add(
            piece(name, (W() - w) / 2, (H() - h) / 2, w, h, {
              site: s.url,
              asset: "",
            }),
          );
        }
      } catch (e) {
        let error =
          e instanceof TypeError
            ? "Paste a complete https:// link."
            : e.message;
        if (k === "updateSite") toast(error);
        else $("#linkNotice").textContent = error;
      }
      break;
    }
    default:
      return false;
  }
  return true;
}
document.addEventListener("toggle", (e) => {
  if (e.target.id === "ytSettings" && e.target.isConnected) videoSettingsOpen = e.target.open;
}, true);
document.addEventListener("input", (e) => {
  if (e.target.id === "embedUrl") linkDraft = e.target.value;
  if (e.target.id === "ytQuery") videoQuery = e.target.value;
});
document.addEventListener("keydown", (e) => {
  if (e.key === "Enter" && e.target.id === "ytQuery") {
    e.preventDefault();
    findVideos();
  }
});
