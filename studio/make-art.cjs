const fs = require("fs"),
  base = "@iconify-json/noto/",
  data = require(base + "icons.json"),
  root = require("path").dirname(require.resolve(base + "icons.json")),
  cat = require(root + "/metadata.json").categories,
  chars = require(root + "/chars.json"),
  tags = require("emojilib"),
  result = {};
let map = {};
for (let [code, k] of Object.entries(chars)) {
  try {
    map[k] =
      tags[
        String.fromCodePoint(...code.split("-").map((n) => parseInt(n, 16)))
      ];
  } catch {}
}
for (let [group, names] of Object.entries(cat))
  for (let n of names) {
    if (
      !data.icons[n] ||
      ["Flags", "Symbols"].includes(group) ||
      /skin-tone|middle-finger|blood|cigarette|wine|beer|cocktail|knife|gun|pistol|coffin|bomb|syringe|axe|sword|dagger|skull|underwear|bikini|breast|kiss|bunny-ears|swear|poo$|headstone|alcohol|champagne|tumbler-glass|clinking|sake|strawberry-shortcake/.test(
        n,
      )
    )
      continue;
    if (
      group === "People & Body" &&
      !/teacher|child|^boy$|^girl$|^baby$|family|farmer|scientist|astronaut|firefighter|cook|student|pilot|singer|artist|ear$|nose$|eyes$|hand|foot$|thumbs|princess|prince|elf|fairy|mermaid/.test(
        n,
      )
    )
      continue;
    let item = data.icons[n];
    let words = (map[n] || [])
      .filter(
        (w) =>
          /^[a-z_]+$/i.test(w) &&
          !/sex|drug|shit|fuck|bitch|ass$|piss|poop|dick|porn|crap|hell$|weed/i.test(
            w,
          ),
      )
      .join(" ")
      .replaceAll("_", " ");
    result["clip-" + n] = [
      group,
      words,
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' +
        (item.width || 128) +
        " " +
        (item.height || 128) +
        '" width="512" height="512">' +
        item.body +
        "</svg>",
    ];
  }
fs.writeFileSync("clipart.js", "const clipart=" + JSON.stringify(result) + ";");
console.log(Object.keys(result).length, result["clip-red-apple"].slice(0, 2));
