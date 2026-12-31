// Local assets and remote discovery share a panel. Only an explicit Web search leaves the editor.
let shelf = "all",
  category = "",
  limit = 16,
  online = { items: [] },
  generation = 0;
function savedStyle(asset) {
  let out = {},
    s = asset?.style || {};
  for (let key of ["flip", "outline", "shadow", "verticalFlip"])
    if (key in Object(s)) out[key] = !!s[key];
  for (let key of ["edge", "shade"])
    if (s[key]) out[key] = hex(s[key], "#ffffff");
  for (let key of [
    "opacity",
    "angle",
    "offset",
    "stroke",
    "blur",
    "light",
    "contrast",
    "saturation",
    "softness",
  ])
    if (Number.isFinite(s[key])) out[key] = s[key];
  return out;
}
const initialArt = [
  "butterfly",
  "sun",
  "frog",
  "school-bus",
  "rainbow",
  "dog-face",
  "red-apple",
  "honeybee",
  "pencil",
  "books",
  "sunflower",
  "teddy-bear",
].map((n) => "clip-" + n);
const clipKeys = [...new Set([...initialArt, ...Object.keys(clipart)])].filter(
  (k) => clipart[k],
);
const clipCache = new Map();
function clipUrl(k) {
  if (!clipCache.has(k))
    clipCache.set(
      k,
      "data:image/svg+xml;base64," +
        btoa(unescape(encodeURIComponent(clipart[k][2]))),
    );
  return clipCache.get(k);
}
function setupLibrary() {
  library.trash ??= {};
  library.folders ??= [];
  library.favorites ??= [];
  library.recent ??= [];
  library.filing ??= {};
  library.names ??= {};
  library.media ??= {};
  for (let [k, m] of Object.entries(library.media))
    if (m.kind === "font")
      loadFace(k, m).catch(() => toast("Could not load " + m.name));
}
function labelFor(k) {
  return (
    library.names[k] ||
    (Object.hasOwn(collectionArt, k) ? collectionName(k) : "") ||
    library.assets[k]?.name ||
    (clipart[k]
      ? k
          .slice(5)
          .replaceAll("-", " ")
          .replace(/^./, (s) => s.toUpperCase())
      : k)
  );
}
function used(k) {
  library.recent = [k, ...library.recent.filter((x) => x !== k)].slice(0, 80);
}
function fileIn(k) {
  if (library.folders.some((x) => x.id === shelf)) library.filing[k] = shelf;
}
function folderNames() {
  return library.folders.map((f) => {
    let a = f,
      n = f.name;
    while (a?.parent) {
      a = library.folders.find((t) => t.id === a.parent);
      if (a) n = a.name + " / " + n;
    }
    return [f.id, n];
  });
}
function folderSelect(id, value, first, more = []) {
  return (
    '<select aria-label="' +
    id +
    '" id="' +
    id +
    '">' +
    [["", first], ...more, ...folderNames()]
      .map(
        ([k, n]) =>
          '<option value="' +
          k +
          '" ' +
          (k === value ? "selected" : "") +
          ">" +
          esc(n) +
          "</option>",
      )
      .join("") +
    "</select>"
  );
}
function savedTile(k) {
  let fav = library.favorites.includes(k),
    name = labelFor(k);
  return `<div class="card">${left === "Uploads" ? btn("trashUpload:" + k, "Trash2", "", "binButton", "Move to Trash") : ""}<button class="tile" draggable="true" data-act="asset:${k}" title="Add ${esc(name)}"><img src="${esc(src(k))}" draggable="false" loading="${left==="Graphics"?"eager":"lazy"}" alt=""><span>${esc(name)}</span></button>${btn("fav:" + k, "Heart", "", fav ? "liked pin" : "pin", fav ? "Remove favorite" : "Favorite")}${btn("manage:" + k, "Ellipsis", "", "meta", "Rename, organize or see source")}</div>`;
}
// Topics may overlap. Keep the original collections accessible too.
const topics = [
  [
    "School",
    "backpack",
    "abacus backpack bell blue-book bookmark books calendar chair clipboard closed-book crayon desktop-computer eraser file-folder graduation-cap green-book laptop memo notebook open-book orange-book paintbrush paperclip pen pencil pushpin scissors school spiral-notepad straight-ruler student teacher triangular-ruler",
  ],
  ["Feelings", "grinning-face", "Smileys & Emotion"],
  ["People & body", "child", "People & Body"],
  ["Family", "family", /^family|^(baby|boy|girl|child)$/],
  [
    "Helpers",
    "firefighter",
    /^(artist|astronaut|cook|farmer|firefighter|pilot|scientist|singer|student|teacher|health-worker|police-officer|construction-worker|mechanic|office-worker|judge|technologist)$/,
  ],
  [
    "Routines",
    "toothbrush",
    "alarm-clock bed bathtub shower soap toothbrush toilet sponge broom bucket basket chair bowl-with-spoon sandwich glass-of-milk backpack school books bus playground-slide teddy-bear bubbles sleeping-face",
  ],
  ["Animals", "lion", "Animals & Nature"],
  [
    "Farm",
    "cow",
    "cow cow-face pig pig-face pig-nose goat horse horse-face donkey rooster duck goose ewe ram llama rabbit turkey chicken baby-chick hatching-chick front-facing-baby-chick tractor farmer sheaf-of-rice ear-of-corn egg ox",
  ],
  [
    "Pets",
    "dog-face",
    "dog dog-face cat cat-face black-cat poodle hamster mouse mouse-face guide-dog service-dog rabbit rabbit-face fish tropical-fish parrot turtle paw-prints",
  ],
  [
    "Jungle & zoo",
    "giraffe",
    "lion tiger tiger-face giraffe zebra gorilla monkey monkey-face orangutan elephant rhinoceros hippopotamus snake crocodile leopard panda koala kangaroo sloth flamingo parrot camel bear polar-bear penguin",
  ],
  [
    "Woodland",
    "fox",
    "fox deer chipmunk owl bear hedgehog raccoon skunk rabbit squirrel beaver badger wolf moose bat mouse evergreen-tree mushroom deciduous-tree fallen-leaf",
  ],
  [
    "Ocean",
    "octopus",
    "fish tropical-fish blowfish dolphin seal whale spouting-whale orca shark octopus squid jellyfish lobster crab shrimp oyster spiral-shell coral turtle penguin water-wave beach-with-umbrella",
  ],
  [
    "Bugs",
    "butterfly",
    "ant beetle bug butterfly cockroach cricket fly honeybee lady-beetle monarch-butterfly mosquito scorpion snail spider spider-web worm",
  ],
  [
    "Birds",
    "owl",
    "baby-chick bird black-bird chicken dodo dove duck eagle flamingo front-facing-baby-chick goose hatching-chick owl parrot peacock penguin rooster swan turkey feather wing nest-with-eggs empty-nest",
  ],
  [
    "Plants",
    "sunflower",
    "blossom bouquet cactus cherry-blossom deciduous-tree evergreen-tree fallen-leaf four-leaf-clover herb hibiscus hyacinth leaf-fluttering-in-wind leafless-tree lotus maple-leaf mushroom palm-tree potted-plant rose rosette seedling shamrock sheaf-of-rice sunflower tulip white-flower wilted-flower",
  ],
  [
    "Weather",
    "rainbow",
    /^(cloud.*|rainbow|snowflake|snowman.*|sun|sun-behind.*|sun-with-face|wind-face|fog|foggy|tornado|cyclone|umbrella.*|closed-umbrella|thermometer|droplet|high-voltage)$/,
  ],
  [
    "Space",
    "rocket",
    /moon|^(star|sun|glowing-star|comet|milky-way|night-with-stars|ringed-planet|satellite|shooting-star|rocket|astronaut|flying-saucer|alien|globe-showing-.*)$/,
  ],
  [
    "Time",
    "alarm-clock",
    /oclock|thirty|clock|hourglass|calendar|^watch$|stopwatch/,
  ],
  [
    "Vehicles",
    "bus",
    "airplane ambulance automobile bicycle bullet-train bus delivery-truck ferry fire-engine helicopter high-speed-train kick-scooter locomotive metro minibus motorcycle motor-scooter motor-boat pickup-truck police-car racing-car rocket sailboat ship taxi tractor train tram trolleybus canoe speedboat sport-utility-vehicle",
  ],
  ["Places", "school", "Travel & Places"],
  ["Food & drink", "pizza", "Food & Drink"],
  [
    "Fruit",
    "red-apple",
    "avocado banana blueberries cherries coconut grapes green-apple kiwi-fruit lemon lime mango melon peach pear pineapple red-apple strawberry tangerine watermelon",
  ],
  [
    "Vegetables",
    "carrot",
    "beans bell-pepper broccoli brown-mushroom carrot cucumber ear-of-corn eggplant garlic ginger-root green-salad hot-pepper leafy-green onion pea-pod potato roasted-sweet-potato root-vegetable tomato",
  ],
  [
    "Toys & games",
    "teddy-bear",
    "teddy-bear puzzle-piece joystick game-die yo-yo video-game kite nesting-dolls magic-wand chess-pawn balloon carousel-horse playground-slide roller-skate flying-disc bubbles skateboard",
  ],
  [
    "Art & music",
    "artist-palette",
    "artist artist-palette paintbrush crayon pencil framed-picture scissors thread yarn performing-arts singer accordion banjo drum flute guitar harp long-drum maracas microphone musical-keyboard musical-note musical-notes musical-score saxophone trumpet trombone violin headphone",
  ],
  [
    "Clothes",
    "t-shirt",
    /shoe|boot|hat$|gloves|socks|shirt|shorts|jeans|coat|dress|scarf|billed-cap|sandal|swimsuit|glasses|clothes|kimono|necktie/,
  ],
  [
    "Celebrations",
    "party-popper",
    "balloon birthday-cake cupcake wrapped-gift ribbon confetti-ball party-popper fireworks pinata sparkler sparkles christmas-tree jack-o-lantern snowman red-heart four-leaf-clover shamrock rabbit hatching-chick turkey candle",
  ],
  [
    "Spring",
    "tulip",
    "seedling cherry-blossom tulip blossom rabbit hatching-chick baby-chick rainbow cloud-with-rain umbrella butterfly honeybee lady-beetle nest-with-eggs",
  ],
  [
    "Summer",
    "beach-with-umbrella",
    "sun sun-with-face beach-with-umbrella water-wave sunglasses one-piece-swimsuit watermelon ice-cream sunflower palm-tree sandcastle bucket tropical-fish sailboat",
  ],
  [
    "Fall",
    "maple-leaf",
    "fallen-leaf maple-leaf leaf-fluttering-in-wind jack-o-lantern red-apple green-apple turkey chestnut ear-of-corn mushroom sheaf-of-rice deciduous-tree scarf",
  ],
  [
    "Winter",
    "snowman",
    "snowman snowflake cloud-with-snow snow-capped-mountain ice ice-skate skis sled gloves coat scarf evergreen-tree christmas-tree wrapped-gift polar-bear penguin",
  ],
  ["Activities", "soccer-ball", "Activities"],
  ["Objects", "light-bulb", "Objects"],
].map(([label, art, rule]) => {
  const list = typeof rule === "string" ? new Set(rule.split(" ")) : null;
  const keys = new Set(
    clipKeys.filter((k) =>
      list
        ? clipart[k][0] === rule || list.has(k.slice(5))
        : rule.test(k.slice(5)),
    ),
  );
  return { label, art: "clip-" + art, keys };
});
for (const [name, items] of Object.entries({
  Fruit: ["Red apple", "Green apple"],
  "Food & drink": ["Red apple", "Green apple"],
  Fall: ["Red apple", "Green apple", "Basket"],
  Objects: ["Basket"],
  Space: ["Gold star"],
  Summer: ["Meadow"],
})) {
  const topic = topics.find((t) => t.label === name);
  items.forEach((k) => topic.keys.add(k));
}
function topicMatch(k, t) {
  if (Object.hasOwn(collectionArt, k)) {
    const name = k.slice(k.indexOf("-") + 1);
    if (["sunny","cloudy","rainy","snowy","windy"].includes(name)) return t.label==="Weather";
    if (["happy","sad","excited","worried","calm"].includes(name)) return t.label==="Feelings";
    if (["breakfast","lunch"].includes(name)) return ["Routines","Food & drink"].includes(t.label);
    if (["arrival","circle-time","blocks","outside","art","books","science","clean-up","music",
         "line-leader","door-holder","helper","library"].includes(name)) return ["School","Routines"].includes(t.label);
    if (name === "school-bus")
      return ["School", "Vehicles", "Routines"].includes(t.label);
    return t.keys.has(
      "clip-" +
        ({
          apple: "red-apple",
          bunny: "rabbit",
          bee: "honeybee",
          tree: "deciduous-tree",
        }[name] || name),
    );
  }
  return t.keys.has(k) || library.assets[k]?.topic === t.label;
}
function topicBar(box) {
  const chosen = topics.find((t) => t.label === category);
  return (
    '<div class="topicBar"><div class="topicRow">' +
    btn(
      "browseTopics",
      "LayoutTemplate",
      chosen?.label || "Browse categories",
      "topicButton",
    ) +
    (chosen ? btn("topic:all", "X", "", "outline", "All categories") : "") +
    "</div>" +
    box +
    "</div>"
  );
}
function browseTopics() {
  const keys = collectionKeys();
  const cards = topics
    .map((t, i) => {
      let count = keys.filter((k) => topicMatch(k, t)).length;
      if (!count) return "";
      return `<button data-act="topic:${i}" aria-pressed="${category === t.label}">${img(src(t.art))}<span>${esc(t.label)}</span><small>${count}</small></button>`;
    })
    .join("");
  dialog.innerHTML = `<div id="topicPicker"><div class="spread"><h2>Browse categories</h2>${btn("dismiss", "X", "", "", "Close")}</div><div class="spread">${btn("topic:all", "Images", "All categories · " + keys.length, "outline")}<input id="topicSearch" placeholder="Find a category" aria-label="Find a category"></div><div class="topicGrid">${cards}</div><p id="noTopics" ${cards ? "hidden" : ""}>No categories here yet. Use ••• on a saved image to choose a category.</p></div>`;
  dialog.showModal();
  $("#topicSearch").oninput = (e) => {
    const query = e.target.value.trim().toLowerCase();
    let visible = 0;
    for (const b of dialog.querySelectorAll(".topicGrid button")) {
      b.hidden = !b
        .querySelector("span")
        .textContent.toLowerCase()
        .includes(query);
      if (!b.hidden) visible++;
    }
    $("#noTopics").hidden = !!visible;
    if (cards)
      $("#noTopics").textContent = "No matching category. Try a shorter name.";
  };
}

function collectionKeys() {
  let keys = [
    ...Object.keys(artwork),
    ...uploadKeys().reverse(),
    ...clipKeys,
    ...Object.keys(collectionArt),
  ];
  if (left === "Uploads") keys = uploadKeys().reverse();
  else if (shelf === "recent") keys = library.recent;
  else if (shelf === "favorites") keys = library.favorites;
  else if (shelf === "clip") keys = clipKeys;
  else if (shelf !== "all")
    keys = keys.filter((k) => library.filing[k] === shelf);
  return keys.filter((k) => !library.trash[k]);
}
function localResults() {
  let keys = collectionKeys();
  let topic = topics.find((t) => t.label === category);
  if (topic) keys = keys.filter((k) => topicMatch(k, topic));
  let terms = search
    .toLowerCase()
    .trim()
    .split(/\s+/)
    .map((t) => (t.length > 3 ? t.replace(/s$/, "") : t));
  if (search.trim())
    keys = keys.filter((k) => {
      let text = (
        labelFor(k) +
        " " +
        (clipart[k]?.slice(0, 2).join(" ") || "") +
        " " +
        k.replaceAll("-", " ")
      ).toLowerCase();
      return terms.every((t) => text.includes(t));
    });
  return keys;
}
function tiles() {
  let keys = localResults();
  return (
    keys.slice(0, limit).map(savedTile).join("") +
      (keys.length > limit
        ? btn(
            "more",
            null,
            "Show more (" + (keys.length - limit) + ")",
            "outline wide",
          )
        : "") ||
    '<p class="wide">No images here yet. Try a different search or collection.</p>'
  );
}
const safeURL = (s) =>
  typeof s === "string" && s.startsWith("https://") ? esc(s) : "";
function webResults() {
  if (online.wait) return "<p>Searching Wikimedia Commons…</p>";
  if (online.error) return "<p>" + esc(online.error) + "</p>";
  if (!online.query)
    return "<p>Search Wikimedia Commons for photos and illustrations. Review results before sharing with children.</p>";
  return (
    "<p>Results for “" +
    esc(online.query) +
    '”</p><div class="grid">' +
    online.items
      .map(
        (a, i) =>
          `<div class="card webCard"><button class="tile" draggable="true" data-act="online:${i}" title="Add ${esc(a.name)}"><img src="${safeURL(a.thumb)}" alt="" draggable="false" loading="lazy" referrerpolicy="no-referrer"><span>${esc(a.name)}</span></button>${btn("inspectWeb:" + i, "Eye", "", "pin", "Preview and save")}<a target="_blank" rel="noopener noreferrer" href="${safeURL(a.link)}">${esc(a.license || "Source")} ↗</a></div>`,
      )
      .join("") +
    "</div>" +
    (online.more ? btn("nextResults", null, "More results", "outline") : "") +
    "<p>Click or drag to save a copy. Check each source for reuse terms.</p>"
  );
}
function refreshResults() {
  if (left === "Graphics" && $("#seriesCards")) {
    $("#seriesCards").innerHTML = artShelf();
    return;
  }
  let n = $("#results");
  if (n)
    n.innerHTML =
      shelf === "web"
        ? webResults()
        : '<div class="grid" id="tiles">' + tiles() + "</div>";
}
function imageSearch(web = false) {
  return (
    '<div class="lookup"><input type="search" id="search" aria-label="Search images" value="' +
    esc(search) +
    '" placeholder="' +
    (web ? "Search the web" : "Search images") +
    '">' +
    (web
      ? btn("searchWeb", "Search", "", "primary", "Search Wikimedia Commons")
      : icon("Search")) +
    "</div>"
  );
}
function imagePanel() {
  let web = shelf === "web",
    uploads = left === "Uploads";
  let nav = uploads
    ? ""
    : '<div class="libTabs">' +
      [
        ["all", "Library"],
        ["clip", "Clip art"],
        ["web", "Web"],
      ]
        .map(([k, n]) =>
          btn("shelf:" + k, null, n, shelf === k ? "active" : ""),
        )
        .join("") +
      "</div>";
  let box = imageSearch(web);
  let controls = web
    ? '<div class="pair">' +
      btn("web", null, "Google Images ↗", "outline") +
      "</div>"
    : shelf === "clip"
      ? ""
      : uploads
        ? btn("upload", "Upload", "Upload images", "primary") +
          btn("organizeMany", "Folders", "Organize uploads", "outline") +
          btn(
            "trashView",
            "Trash2",
            "Trash (" + Object.keys(library.trash).length + ")",
            "outline",
          )
        : '<div class="spread">' +
          folderSelect("collection", shelf, "All images", [
            ["favorites", "♡ Favorites"],
            ["recent", "Recently used"],
          ]) +
          btn("folder", "Plus", "", "outline", "New folder") +
          "</div>";
  return panel(
    uploads ? "Uploads" : "Images",
    nav +
      (web ? box : topicBar(box)) +
      controls +
      (!web && !uploads && shelf !== "clip"
        ? btn("upload", "Upload", "Upload images", "primary")
        : "") +
      '<div id="results" class="stack">' +
      (web
        ? webResults()
        : '<div class="grid" id="tiles">' + tiles() + "</div>") +
      "</div><p>" +
      (web
        ? "Search terms go to Wikimedia only when you search."
        : "Drag to place · ♥ to favorite · ••• to organize") +
      "</p>",
    "left",
  );
}
function infoLink(a) {
  return safeURL(a?.link)
    ? "<p>" +
        esc([a.creator, a.license].filter(Boolean).join(" · ")) +
        ' <a target="_blank" rel="noopener noreferrer" href="' +
        safeURL(a.link) +
        '">Source ↗</a></p>'
    : "";
}
function organize(k) {
  let folder = !k;
  dialog.innerHTML =
    '<div class="stack"><div class="spread"><h2>' +
    (folder ? "New folder" : "Image details") +
    "</h2>" +
    btn("dismiss", "X") +
    "</div>" +
    (folder
      ? ""
      : img(src(k), "detailArt") +
        infoLink(library.assets[k]) +
        (clipart[k] ? "<p>Noto Emoji · Google · Apache 2.0</p>" : "")) +
    '<label>Name<input id="entryName" maxlength="100" placeholder="' +
    (folder ? "Fall activities" : "Image name") +
    '" value="' +
    esc(folder ? "" : labelFor(k)) +
    '"></label>' +
    folderSelect(
      "fileUnder",
      folder ? shelf : library.filing[k],
      folder ? "Top level" : "No folder",
    ) +
    (library.assets[k]
      ? '<label>Category<select id="imageTopic"><option value="">No category</option>' +
        topics
          .map(
            (t) =>
              "<option " +
              (library.assets[k].topic === t.label ? "selected" : "") +
              ">" +
              esc(t.label) +
              "</option>",
          )
          .join("") +
        "</select></label>"
      : "") +
    (!folder ? inlineFolder("fileUnder") : "") +
    btn(
      folder ? "saveFolder" : "saveEntry:" + k,
      "Check",
      folder ? "Create folder" : "Save",
      "primary",
    ) +
    "</div>";
  if (k && library.assets[k])
    dialog.firstElementChild.insertAdjacentHTML(
      "beforeend",
      btn("trashUpload:" + k, "Trash2", "Move to Trash", "danger"),
    );
  dialog.showModal();
  $("#entryName").select();
}
function plain(x) {
  return String(x || "")
    .replace(/<[^>]*>/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 300);
}
async function webSearch(more = false) {
  let q = more ? online.query : search.trim();
  if (!q) return toast("Enter a search first");
  let offset = more ? online.more : 0,
    old = more ? online.items : [],
    id = ++generation;
  online = { wait: true, items: [] };
  refreshResults();
  try {
    let params = new URLSearchParams({
      origin: "*",
      action: "query",
      format: "json",
      generator: "search",
      gsrsearch: q + " filetype:bitmap",
      gsrnamespace: "6",
      gsrlimit: "12",
      gsroffset: String(offset),
      prop: "imageinfo",
      iiprop: "url|extmetadata",
      iiextmetadatafilter: "Artist|LicenseShortName",
      iiurlwidth: "960",
    });
    let data = await (
      await fetch("https://commons.wikimedia.org/w/api.php?" + params, {
        signal: AbortSignal.timeout(16000),
      })
    ).json();
    if (id !== generation) return;
    if (data.error) throw Error();
    let items = Object.values(data.query?.pages || {})
      .sort((a, b) => a.index - b.index)
      .map((p) => {
        let f = p.imageinfo?.[0],
          m = f?.extmetadata;
        return {
          name: p.title.replace(/^File:/, "").replace(/\.[^.]+$/, ""),
          thumb: f?.thumburl,
          link: f?.descriptionurl,
          creator: plain(m?.Artist?.value),
          license: plain(m?.LicenseShortName?.value),
        };
      })
      .filter((a) => safeURL(a.thumb));
    online = {
      query: q,
      items: old.concat(items),
      more: data.continue?.gsroffset,
    };
    if (!online.items.length)
      online.error = "No matches. Try a shorter phrase or Clip art.";
  } catch {
    if (id === generation)
      online = {
        items: [],
        error: "Wikimedia is unavailable. Try again or use offline Clip art.",
      };
  }
  refreshResults();
}
function inspectWeb(i) {
  let a = online.items[i];
  dialog.innerHTML = `<div class="stack"><div class="spread"><h2>Image preview</h2>${btn("dismiss", "X")}</div><img class="bigWeb" src="${safeURL(a.thumb)}" referrerpolicy="no-referrer" alt=""><strong>${esc(a.name)}</strong>${infoLink(a)}${folderSelect("webFolder", "", "Save in Uploads")}${inlineFolder("webFolder")}<div class="pair">${btn("saveWeb:" + i, "FolderOpen", "Save to Library", "outline")}${btn("insertWeb:" + i, "Plus", "Add to page", "primary")}</div></div>`;
  dialog.showModal();
}
async function importWeb(
  i,
  xy = [],
  onlySave = false,
  folder = "",
  target = null,
) {
  let a = online.items[i],
    p = page();
  if (!a) return;
  try {
    let k = uploadKeys().find(
      (k) => library.assets[k].link === a.link && library.assets[k].webOriginal,
    );
    if (!k) {
      toast("Adding image…");
      let response = await fetch(a.thumb, {
        signal: AbortSignal.timeout(20000),
      });
      if (!response.ok) throw Error();
      let blob = await response.blob();
      if (!blob.type.startsWith("image/") || blob.size > 12000000)
        throw Error();
      let url = await dataURL(blob),
        im = new Image();
      im.src = url;
      await im.decode();
      k = uid();
      library.assets[k] = {
        ...a,
        webOriginal: true,
        url,
        ratio: im.width / im.height,
      };
    }
    if (folder) library.filing[k] = folder;
    if (onlySave || playing || cropping || p !== page()) {
      persist();
      refreshResults();
      return toast("Saved in Uploads");
    }
    if (target && find(target.id) === target && !target.locked)
      fillFrame(target, k);
    else asset(k, ...xy);
    toast("Added to the page and saved in Uploads");
  } catch {
    toast(
      "Could not save this image. Try another result or copy it from the source.",
    );
  }
}
function dataURL(file) {
  return new Promise((resolve, reject) => {
    let reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}
const mediaOf = (kind) =>
  Object.entries(library.media).filter(([, m]) => m.kind === kind);
function mediaPanel() {
  return panel(
    "Audio & fonts",
    ["audio", "font"]
      .map(
        (kind) =>
          "<h3>" +
          (kind === "audio" ? "Sounds" : "My fonts") +
          "</h3>" +
          btn(
            "addMedia:" + kind,
            "Upload",
            kind === "audio" ? "Upload sound" : "Upload font",
            "outline",
          ) +
          mediaOf(kind)
            .map(([k, m]) =>
              kind === "audio"
                ? btn("listen:" + k, "Play", m.name, "layer outline")
                : '<div style="font-family:custom' +
                  k +
                  ';font-size:22px;overflow-wrap:anywhere">' +
                  esc(m.name) +
                  "</div>",
            )
            .join("") +
          "<p>" +
          (kind === "audio"
            ? "Select an object and open Interact to play a sound on click or drop."
            : "Choose an uploaded font under Text → Design. Use fonts licensed for embedding.") +
          "</p>",
      )
      .join("<hr>"),
  );
}
function loadFace(k, m) {
  let face = new FontFace("custom" + k, "url(" + m.url + ")");
  return face.load().then((f) => document.fonts.add(f));
}
async function addMedia(files, kind) {
  for (let f of files)
    try {
      if (f.size > 10000000) throw Error();
      let url = (await dataURL(f)).replace(
        /^data:[^;]*;/,
        "data:" +
          (kind === "font"
            ? "font/" + f.name.split(".").pop().toLowerCase()
            : f.type || "audio/mpeg") +
          ";",
      );
      let k = uid(),
        m = { kind, url, name: f.name.replace(/\.[^.]+$/, "") };
      if (kind === "font") await loadFace(k, m);
      else
        await new Promise((res, rej) => {
          let a = new Audio(url);
          a.onloadedmetadata = res;
          a.onerror = rej;
        });
      library.media[k] = m;
      persist();
      if (!playing) render();
    } catch {
      toast("Try a supported file smaller than 10 MB.");
    }
}
// Short, quiet UI cues synthesized locally. No embedded tracks or network requests.
const builtInSounds = {
  "cue-pop": ["Soft pop", [
    { hz: 450, glide: 165, time: 0.11, peak: 0.073 },
  ]],
  "cue-latch": ["Latch click", [
    { noise: 1700, time: 0.045, peak: 0.105 },
    { hz: 220, glide: 128, delay: 0.015, time: 0.072, peak: 0.035 },
  ]],
  "cue-ping": ["Gentle ping", [
    { hz: 740, time: 0.24, peak: 0.046 },
  ]],
  "cue-sparkle": ["Sparkle", [
    { noise: 3200, time: 0.19, peak: 0.065 },
    { hz: 990, glide: 1310, time: 0.16, peak: 0.026 },
  ]],
  "cue-bubble": ["Bubble pop", [
    { hz: 270, glide: 940, time: 0.09, peak: 0.059 },
    { noise: 2600, delay: 0.012, time: 0.035, peak: 0.081 },
  ]],
  "cue-thud": ["Soft thud", [
    { hz: 162, glide: 74, time: 0.105, peak: 0.073 },
    { noise: 410, time: 0.056, peak: 0.052 },
  ]],
  "cue-wood": ["Wood knock", [
    { hz: 373, time: 0.077, peak: 0.054 },
    { hz: 597, time: 0.052, peak: 0.037 },
    { noise: 1300, time: 0.034, peak: 0.054, attack: 0.003 },
  ]],
  "cue-paper": ["Paper swish", [
    { noise: 3300, noiseTo: 1180, time: 0.18, peak: 0.09, attack: 0.028 },
    { noise: 5100, noiseTo: 2400, delay: 0.065, time: 0.14, peak: 0.043, attack: 0.022 },
  ]],
  "cue-clap": ["Soft clap", [
    { noise: 1450, noiseTo: 900, time: 0.085, peak: 0.105, attack: 0.005 },
    { noise: 2100, delay: 0.032, time: 0.041, peak: 0.061, attack: 0.004 },
  ]],
  "cue-boing": ["Tiny boing", [
    { hz: 218, glide: 450, waveform: "triangle", time: 0.105, peak: 0.054 },
    { hz: 393, glide: 186, waveform: "triangle", delay: 0.08, time: 0.19, peak: 0.047 },
  ]],
  "cue-squeak": ["Toy squeak", [
    { hz: 590, glide: 1180, waveform: "triangle", time: 0.094, peak: 0.037, attack: 0.021 },
    { hz: 1040, glide: 500, waveform: "triangle", delay: 0.074, time: 0.113, peak: 0.032, attack: 0.01 },
  ]],
  "cue-whoosh": ["Magic whoosh", [
    { noise: 370, noiseTo: 2850, time: 0.31, peak: 0.103, attack: 0.083 },
    { hz: 210, glide: 720, delay: 0.045, time: 0.24, peak: 0.028, attack: 0.065 },
  ]],
  ding: ["Classic chime", [660, 880, 1320].map((hz, i) => ({
    hz, delay: i * 0.1, time: 0.5, peak: 0.11,
  }))],
};
const cueFields = ["clickSound", "dropSound", "overSound", "endSound", "unlockSound", "changeSound"];
let cueContext, soundPass = 0, kitMuted = false;
const sounding = new Set(), playingClips = new Set();
function sounds(key, value, label) {
  const choices = [
    ["", "No sound"],
    ...Object.entries(builtInSounds).map(([id, [name]]) => [id, name]),
    ...mediaOf("audio").map(([id, m]) => [id, m.name]),
  ];
  return "<label>" + esc(label) + options(key, choices, value, label) + "</label>" +
    btn("previewSound:" + key, "Play", "Preview sound", "outline",
      "Preview " + label.toLowerCase(), !value || !choices.some(([id]) => id === value));
}
function stopKitSounds() {
  soundPass++;
  for (const audio of playingClips) audio.pause();
  playingClips.clear();
  for (const source of sounding) {
    try { source.stop(); } catch { /* Already stopped. */ }
  }
  sounding.clear();
}
function armKitAudio() {
  if (typeof AudioContext !== "function" || !navigator.userActivation?.isActive) return;
  try {
    cueContext ??= new AudioContext();
    return cueContext.state === "running" ? Promise.resolve() : cueContext.resume().catch(() => {});
  } catch { /* Playback is unavailable in this browser. */ }
}
for (const event of ["pointerup", "keydown"])
  document.addEventListener(event, (e) => {
    if (playing && !kitMuted && e.isTrusted && cueContext?.state !== "running") armKitAudio();
  }, true);

function startCue(ctx, voices) {
  for (const { hz, glide, noise, noiseTo, waveform = "sine", time, peak,
               delay = 0, attack = 0.006 } of voices) {
    const at = ctx.currentTime + delay + 0.004, end = at + time, gain = ctx.createGain();
    let source;
    if (noise) {
      source = ctx.createBufferSource();
      source.buffer = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * time), ctx.sampleRate);
      const samples = source.buffer.getChannelData(0);
      for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
      const filter = ctx.createBiquadFilter();
      filter.type = "bandpass";
      filter.frequency.setValueAtTime(noise, at);
      if (noiseTo) filter.frequency.exponentialRampToValueAtTime(noiseTo, end);
      filter.Q.value = 0.9;
      source.connect(filter).connect(gain);
    } else {
      source = ctx.createOscillator();
      source.type = waveform;
      source.frequency.setValueAtTime(hz, at);
      if (glide) source.frequency.exponentialRampToValueAtTime(glide, end);
      source.connect(gain);
    }
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.linearRampToValueAtTime(peak, at + Math.min(attack, time / 2));
    gain.gain.exponentialRampToValueAtTime(0.0001, end);
    gain.connect(ctx.destination);
    sounding.add(source);
    source.onended = () => { sounding.delete(source); source.disconnect(); gain.disconnect(); };
    source.start(at);
    source.stop(end);
  }
}
function playSound(k) {
  if (!k || (playing && kitMuted)) return;
  const voices = Object.hasOwn(builtInSounds, k) ? builtInSounds[k][1] : null;
  const media = savedLessons.pack?.media[k] || library.media[k];
  if (!voices && media?.kind !== "audio") return;
  const token = soundPass, active = () => token === soundPass && !(playing && kitMuted);
  if (voices) {
    if (cueContext?.state === "running") startCue(cueContext, voices);
    else {
      const ready = armKitAudio();
      // Never queue an autoplay cue to surprise the class on its next tap.
      if (ready) ready.then(() => {
        if (active() && cueContext?.state === "running") startCue(cueContext, voices);
      });
    }
    return;
  }
  const audio = new Audio(media.url);
  const forget = () => playingClips.delete(audio);
  playingClips.add(audio);
  audio.addEventListener("ended", forget, { once: true });
  audio.addEventListener("error", forget, { once: true });
  audio.play().catch(() => {
    forget();
    if (!playing && active()) toast("Cannot play this audio");
  });
}
function ding() { playSound("ding"); }
function soundMuteButton() {
  const title = kitMuted ? "Unmute lesson sounds" : "Mute lesson sounds";
  return '<button data-act="muteSounds" title="' + title +
    '" aria-label="Mute lesson sounds" aria-pressed="' + kitMuted + '">' +
    icon(kitMuted ? "VolumeX" : "Volume2") + "</button>";
}
function toggleKitMute() {
  if (!playing) return;
  const button = $('[data-act="muteSounds"]'), focused = document.activeElement === button;
  kitMuted = !kitMuted;
  if (kitMuted) stopKitSounds();
  else armKitAudio();
  if (button) button.outerHTML = soundMuteButton();
  if (focused) $('[data-act="muteSounds"]')?.focus({ preventScroll: true });
}

function libraryAction(k, v) {
  switch (k) {
    case "browseTopics":
      browseTopics();
      break;
    case "topic":
      category = topics[Number(v)]?.label || "";
      search = "";
      limit = 16;
      dialog.close();
      render();
      $(".left").scrollTop = 0;
      break;
    case "addMedia": {
      let el = $("#mediaFile");
      el.accept = v === "audio" ? "audio/*" : ".woff,.woff2,.ttf,.otf";
      el.onchange = () => {
        addMedia([...el.files], v);
        el.value = "";
      };
      el.click();
      break;
    }
    case "previewSound": {
      const o = selected();
      if (o && cueFields.includes(v)) playSound(o[v] || (v === "dropSound" && o.chime ? "ding" : ""));
      break;
    }
    case "listen":
      playSound(v);
      break;
    case "inspectWeb":
      inspectWeb(+v);
      break;
    case "saveWeb":
    case "insertWeb": {
      let folder = $("#webFolder").value;
      dialog.close();
      importWeb(+v, [], k === "saveWeb", folder);
      break;
    }
    case "keepGraphic": {
      let o = selected(),
        id = uid(),
        a = library.assets[o.asset],
        style = {};
      for (let key of [
        "flip",
        "verticalFlip",
        "light",
        "contrast",
        "saturation",
        "softness",
        "angle",
        "opacity",
        "outline",
        "edge",
        "stroke",
        "shadow",
        "shade",
        "blur",
        "offset",
      ])
        if (o[key] != null) style[key] = o[key];
      library.assets[id] = {
        ...a,
        name: labelFor(o.asset) + " styled",
        url: library.assets[o.asset]?.url || src(o.asset),
        ratio: a?.ratio || (o.asset === "Meadow" ? 16 / 9 : 1),
        webOriginal: false,
        style,
      };
      library.favorites.unshift(id);
      fileIn(id);
      persist();
      refreshResults();
      toast("Saved a reusable image in Favorites");
      break;
    }
    case "online":
      importWeb(+v);
      break;
    case "searchWeb":
      webSearch();
      break;
    case "nextResults":
      webSearch(true);
      break;
    case "shelf":
      shelf = v;
      category = "";
      limit = 16;
      render();
      if ($(".left")) $(".left").scrollTop = 0;
      $("#search")?.focus();
      break;
    case "more":
      limit += 24;
      refreshResults();
      break;
    case "fav":
      library.favorites = library.favorites.includes(v)
        ? library.favorites.filter((x) => x !== v)
        : [v, ...library.favorites];
      persist();
      refreshResults();
      break;
    case "folder":
      organize();
      break;
    case "manage":
      organize(v);
      break;
    case "saveFolder":
    case "saveEntry": {
      let name = $("#entryName").value.trim(),
        parent = $("#fileUnder").value;
      if (!name) {
        $("#entryName").focus();
        break;
      }
      if (k === "saveFolder") {
        category = "";
        shelf = uid();
        search = "";
        library.folders.push({ id: shelf, parent, name });
      } else {
        if (library.assets[v] && $("#imageTopic"))
          library.assets[v].topic = $("#imageTopic").value;
        library.names[v] = name;
        library.filing[v] = parent;
      }
      persist();
      finishSaving();
      dialog.close();
      render();
      break;
    }
    default:
      return false;
  }
  return true;
}
document.addEventListener("keydown", (e) => {
  if (e.key === "Enter" && e.target.id === "search" && shelf === "web") {
    e.preventDefault();
    webSearch();
  }
  if (e.key === "Enter" && e.target.id === "entryName")
    dialog.querySelector("[data-act^=saveEntry],[data-act=saveFolder]").click();
});
