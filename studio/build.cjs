const fs = require("node:fs");
const read = (f) => fs.readFileSync(f, "utf8");
fs.writeFileSync(
  "../Magic Class Kit.html",
  read("index.html")
    .replace(
      '<link rel="stylesheet" href="studio.css">',
      () => '<style id="kitStyles">' + read("studio.css") + "</style>",
    )
    .replace(
      /<script src="assets.js".*<\/script>/,
      () =>
        "<script id=kitRuntime>/* Lucide icons\n" +
        read("LICENSE") +
        "*/\n" +
        read("assets.js") +
        ";\n/*" +
        read("ART-LICENSE.txt") +
        "*/\n" +
        read("clipart.js") +
        ";\n" +
        read("scenes.js") +
        ";\n" +
        read("collections.js") +
        ";\n" +
        read("library.js") +
        ";\n" +
        read("design.js") +
        ";\n" +
        read("interactions.js") +
        ";\n" +
        read("motion.js") +
        ";\n" +
        read("routes.js") +
        ";\n" +
        read("workspace.js") +
        ";\n" +
        read("hover.js") +
        ";\n" +
        read("present.js") +
        ";\n" +
        read("home.js") +
        ";\n" +
        read("web.js") +
        ";\n" +
        read("precision.js") +
        ";\n" +
        read("lettering.js") +
        ";\n" +
        read("frames.js") +
        ";\n" +
        read("cutout.js") +
        ";\n" +
        read("rules.js") +
        ";\n" +
        read("polish.js") +
        ";\n" +
        read("share.js") +
        ";\n" +
        read("saved-lessons.js") + ";\n" +
        read("board.js") + ";\n" +
        read("workshop.js") + ";\n" +
        read("classroom-cards.js") + ";\n" +
        read("lesson-tools.js") + ";\n" +
        read("deck.js") + ";\n" +
        read("games.js") +
        ";\n" +
        read("teaching.js") + ";\n" +
        read("studio-layout.js") + ";\n" + read("studio.js") +
        "</script>",
    ),
);
