[Mac classroom guide](../docs/mac-classroom.md) covers assignments, saved boards, student folders and separate classroom backups.

Open ../Magic Class Kit.html in Chrome. It is self-contained and works offline. Use File > New project to start fresh. Export → Editable project downloads a portable JSON copy including the images used by this activity. File > Import backup opens a new copy. Use one editing tab at a time. Browser data clearing, changing profiles and private windows can cause loss of autosaves.

The standalone file is generated. Edit studio.js, studio.css and index.html, then run node build.cjs here. The bundled Lucide icons are covered by LICENSE.

## Running the tests

Install Google Chrome and Node.js 22 or later. From the repository root, run `npm ci` once to install playwright-core, then rebuild and run `npm run test:editor`. Add part of a name to run fewer suites, such as `node tools/editor-tests.cjs routes`. To run one file directly, as described in the sections below, run it from this folder. Every suite uses a fresh temporary Chrome profile, so your own projects are not touched.

| Suite | Needs |
|---|---|
| `lettering-tests.cjs` | A Mac, for Command-key shortcuts and the Mac copy of Arial |
| `library-tests.cjs` | A Mac, for Arial, and internet access to live Wikimedia search. It can fail when Wikimedia is slow or unavailable |
| All other `*-tests.cjs` files and `smoke.cjs` | Any computer with Chrome. GitHub runs these on every push |

The two Mac suites are skipped on other computers, so run `npm run test:editor` on a Mac before a release.

## A roomier editor

Use Focus under the page or press F to tuck the panels and thumbnails away while arranging pieces. Press Escape or Show panels to bring them back. In a window up to 1200 pixels wide, choose Images or another tool on the left to browse, then use Design, Animate or Interact above the page to switch to the selected object’s settings. The / shortcut finds tools.

Use Interact → Drag to… and select a target, or choose Reveal…, click a piece and save the interaction. You can also use Tab and Enter to choose a highlighted target. Purple lines show drops and teal lines show rule targets. Drop feedback contains the correct and missed drop settings.

Projects includes quick starts and a Present button for each project. Use Projects in the player to return. Choose Start with a scene for a new project or Background below the canvas to change only the current page. Choose an illustration or one of your uploaded pictures. Applying a new scene resets its placement. Undo restores the previous scene and framing.

## Export and share

- **Playable activity · HTML** opens directly in a browser. Send the downloaded file only to people allowed to view all the activity’s content, including hidden objects. The file includes the player, assets and media used in this project. It omits unrelated projects, versions and library uploads. Playback changes reset on reload. No installation or account is needed. Videos and linked sites still require internet access and some sites block embedded playback.
- **Playable HTML with access code** makes a separate file. Copy the code before closing the export window. Send it separately to viewers. Each export uses a new random key with [Web Crypto AES-GCM](https://www.w3.org/TR/webcrypto/#aes-gcm) to encrypt the portable activity, including its media. You can open the file in Chrome offline or serve it as HTML on a trusted HTTPS site. Anyone with the code and file can read and copy all its content. Only use a trusted host because it serves the page that receives the code. Codes do not expire and downloaded copies cannot be revoked. The app cannot recover the code. Keep the editable project so you can make another export.
- **Editable project** or Command-S downloads a .magic.json file for importing into the editor.
- **Send lesson** (also under Export) shares only the current editable lesson copy using the device’s share menu when it supports files. Choose AirDrop or another destination yourself. If there is no compatible share menu, send the downloaded .magic.json from Downloads or Files. On the receiving device use **File → Import backup**; this opens a new copy and never replaces an existing lesson. No background sync or app upload occurs.
- **Current page · PNG** saves a picture at the canvas dimensions in Chrome. **Print or save as PDF** uses the browser print dialog for the whole project. These static formats show the initial page without hidden objects, interactive zones or animation.
- **Embed a hosted activity** builds iframe code from an existing HTTPS player address. It does not upload anything or create a public link. Use only a host that serves the player as HTML and allows embedding.

Run `node refinement-tests.cjs` after rebuilding to test the narrow editor, target selection, launch controls, background placement, picture and PDF output, and playback in a clean offline browser profile.

## Design tools
Shift-click or drag a selection rectangle to select several objects. Group with Command-G, ungroup with Shift-Command-G. Use Layers to select a single group member. Groups are for arranging objects in Edit. Preview uses each member's own behavior. Hold Option during a move to suppress snapping guides.

The page dimensions below the canvas open page size settings. Zoom percentages are relative to Fit. Cropping requires an unrotated, unflipped image. Crop and white cleanup produce still PNG copies. Only near-white areas connected to the edges are cleared.

Source modules include design.js. Run both node smoke.cjs and node design-tests.cjs after rebuilding.

## Images and media
Images > Clip art searches 1,128 bundled Noto Emoji illustrations offline. Web > Enter submits only the search term and standard search parameters to Wikimedia Commons. Results load thumbnails from Wikimedia. Web results are uncurated, so browse before presenting. Click the eye for details and save to a folder, or click the image to add it. A copy of the thumbnail (requested at 960px) and available credit metadata are kept locally. Check source pages for licensing. Google Images opens separately.

Use the heart or ellipsis on saved items for favorites, naming and filing. Create subfolders by selecting a parent. Media accepts local fonts and audio up to 10 MB each. Only use media licensed for embedding. Export backs up assets used in one project, not library folders or unused media. Keep a separate backup of your originals.

Build with node build.cjs. The bundled clipart.js and ART-LICENSE.txt are included; no install is needed to run or build. See make-art.cjs for the Noto generation script (requires @iconify-json/noto and emojilib). Run node library-tests.cjs with playwright-core and Chrome on Mac; this test uses a live Commons search and a local Mac test font.

## Activities
For an example choose File > New project > Activities > Count to five > Preview. Drag five apple copies to the basket. Replay page restores the original designs. Counters support one goal each. Clones score once each. A saved activity stores the selected pieces and linked targets in the browser library. Add it to a page to include it in that project's export. The back of a two-state image is set in Interact. Dice, random lists, spinners and scratch covers respond during playback.

File > Google Drive via Finder uses the installed desktop Drive folder. Save a copy opens a native save dialog in supported Chrome versions, otherwise a downloaded backup can be moved manually. Open project imports a copy. There is no automatic cloud sync of browser autosaves. Run node interaction-tests.cjs with playwright-core available to test interactions and simulated file-picker writing.

## Animation studio
Select an object → Animate. Tiles use that object's artwork. Click to add, including repeated choices. Use Pause tiles for hover-only previews. Select a sequence row to change speed, duration, delay, order and repeat count or to remove that effect. With previous joins the same timing group. After previous waits for that group's longest effect. Start delays within a group are relative to its start. Use the play button to preview one cycle. Pause, drag the time slider to check a pose, resume or reset to the starting position. Editing previews do not trigger interactions.

In Animate → Start, choose When shown, On tap or click, When shown and on tap, or From another action. Tap also works with Enter or Space on a focused object. Existing click rules still run independently. Choose When animation ends… to reveal a picture, play another object's animation or run another action after the final repeat. Choose a target on the canvas or from the picture list. Test the chain in Preview or Present. A sequence cannot retrigger itself in the same chain, but a later tap can play it again. Continuous loops have no end action. Reset returns the page to its original state.

Draw one motion route per object. In Animate → Adjust path, drag a point or use arrow keys to nudge it. Hold Shift to move ten pixels at a time. Add point inserts a handle before the current one. Select the endpoint to extend or shorten the route. Smooth curve and Straight lines reshape the whole route through its handles. Press Done or Escape to leave path editing. Undo restores the previous edit. Copy/paste transfers a sequence. Applying a preset replaces the destination's sequence, and Undo restores it. Saved preset names live in this browser. Applied effects travel with exported project files.

Timeline below the canvas shows the first cycle for each animated object, with a separate initial delay for automatic playback. The size control opens Page settings. Select a transition on the incoming page. Match movement uses shared object IDs on duplicated pages of equal size, interpolating position and scale. Change pages in Preview to test. Run node motion-tests.cjs with playwright-core available.

## Workspace and hover
Uploads → trash icon removes an image from library views. Restore in Uploads → Trash. Only unused assets can be deleted forever. Background below the canvas opens the scene picker. Use Adjust current for Fit/Fill, zoom and positioning. Drag the image, then Done to commit or Cancel to discard. New folder is available from image details and web result previews.

Select a picture or hotspot → Interact → When hovered. Pick a tile or a saved animation preset. Use the optional click animation to layer a click over idle and hover motion. Preview or Present with a mouse or trackpad. Hover does not trigger on touch. The current files include workspace.js and hover.js. Browser tests: workspace-tests.cjs and hover-tests.cjs.

## Classroom tools in Present

Drag the dotted handle to move the toolbar. The chevron collapses it and returns to Interact. With a tool active, Escape returns to Interact. Use Interact to click and drag lesson pieces.

Pen, Highlight and Eraser share undo and redo with Cover. Drag a rectangle to hide an answer, then use Interact and click the eye to reveal it. Use Cover again to move or resize it. Spotlight and Magnify follow your mouse and click to pin. Magnify uses a 2× copy of the page and may differ from moving animations. The visual timer keeps running across pages, even when hidden.

Reset item restores a single visible piece. Reset page restores the entire current activity including its annotations. Marks, covers and activity changes stay on their page until reset or leaving Present. They are never written to the design.

The classroom tools live in present.js. Run node presentation-tests.cjs for the classroom regression suite.

## Mac app, dashboard and online content

Open Magic Class Kit.app in your home Applications folder. The Mac launcher uses the installed Google Chrome and Node. It looks for Node at /opt/homebrew/bin/node, then /usr/local/bin/node, and shows a message if neither exists. It serves the bundled editor only on http://127.0.0.1:49371/ and starts at My projects. Keep the same Chrome profile. The launcher starts a local helper supervised by macOS for the current login session. It restarts if interrupted. After logging out or restarting your Mac, open Magic Class Kit.app before using restored Chrome tabs.

Your original local file and the desktop app have separate browser storage. To move existing work, save and refresh the original file in its original browser, then choose Projects → Back up everything. In the app choose Import backup and select that JSON file once. It adds copies of your projects, used media, folders associated with those projects, favorites and template flags. A full backup includes unused uploads, saved versions and editor presets. The two libraries do not sync.

Use the pencil on a project to rename, move or mark it as a template. In Templates, clicking a thumbnail creates a copy. Click the clock arrow for version history. Edits capture up to ten prior states per project, spaced at least two minutes apart. Save named versions before major edits. Restore copy keeps your current project. Autosave and versions use local browser data. Export a backup to protect against browser data loss.

Use Embed with an HTTPS link or iframe code. Only the source address is used. In Preview or Present click Load website or Load video. Use Open if the site blocks embedding or requires a separate sign-in. Test each link before class. Online embeds require internet and the host controls its player, ads, permissions and content.

YouTube search opens a results tab by default. Paste a share link into YouTube and choose Add video. For results inside the panel, expand Search inside the editor and connect a YouTube Data API v3 key. Restrict the key to that API and the desktop address http://127.0.0.1:49371/* in Google Cloud. It is held in tab memory until disconnected or reloaded and excluded from projects. Search requests strict filtering and embeddable videos. Review results before sharing with children.

Development uses node build.cjs followed by bash package-mac.sh for the desktop copy. The helper reads the latest bundled HTML per request. After changing desktop.cjs, restart the helper with launchctl stop local.magicclasskit.editor. Run node final-tests.cjs with the helper running in addition to the existing suites. The test uses a simulated search response and local browser profiles.

## Finding images

Choose Browse categories from Images, Clip art or Elements. Select a picture to filter the collection, then type a search term to narrow it further. Use the X next to the category to see everything again. In Uploads, open an image’s ••• menu, choose a category and save. The category is stored on that image independently of its folder. Run node topic-tests.cjs to check the image picker and saved assignments.

## Phase 8 editing tools

Select one object and choose Design → Size & position. Width, height, X and Y use unscaled page pixels. Rotation is measured in degrees. To stretch pictures, uncheck Lock proportions and drag the new edge handles. Corner resizing keeps the current proportions. Text edge handles leave font size unchanged. Swap pictures using Replace from library or choose Replace for Finder. Both keep the same object and its behaviors.

Open Layers to drag rows, rename, lock or hide items in Edit. The top row is the front of the scene. Use Interact → Hidden at start to change how something appears when playing. The small floating toolbar appears only if there is unobstructed space above or below the selection. The Design inspector and right-click menu also have editing commands.

Use the ruler icon below the page to add vertical and horizontal guides. Pink bars show matching space between neighbors. Hold Option during a drag to ignore snapping. Arrow keys nudge by one pixel, Shift and arrows by ten. Command and [ or ] move one layer, adding Shift sends it to the back or front. Copy style and Paste style transfer compatible formatting without changing text, pictures or actions. Use the eyedropper in supported browsers or select a project color.

Wait for Saved before closing the editor. Rebuild with node build.cjs and bash package-mac.sh. Run node precision-tests.cjs for size, format, layers, snapping, guide, replacement and save checks. Pass the loopback URL as the first argument to test the desktop package.

## Phase 8.5 • Text and lettering

Double-click a text box or select Design → Edit on canvas. The text starts selected. Type to replace it, or select a word or a few letters and use the toolbar above the page. You can change the selection's font, size, color, bold, italic and underline. If no letters are selected, those controls apply to the whole box. Clear removes local formatting from the selection. Done, Escape or Command + Enter returns to the design. Enter inserts a new line. The text is straight while typing so you can place the cursor. Effects and curves return when you finish.

Design → Browse fonts shows your own sample text. Choose a category, search by name or star favorites. Media → Upload font adds your own licensed font. The built-in choices use system fonts, so appearance can vary on other computers. Uploaded fonts used in a selection are included in a project backup. Favorites stay in the browser library.

The Design panel has text effects, a curve slider for single-line titles, case and list controls, padding, vertical alignment and a rounded background. Tracing is a visual lettering effect. Select Auto-fit as I type to shrink or grow to the text up to the chosen wrap width. Manual edge resizing turns auto-fit off. For a fixed box, use Fit box to text once or resize the edges. Text needs enough room to fit on the page.

The implementation lives in lettering.js. Run node lettering-tests.cjs for canvas entry, word-level styles, font browsing, effects, auto-fit, project import and playback. The optional first argument is the desktop URL. The original tests for resizing are in text-tests.cjs.

## Phase 9 • Pictures and frames

Open Graphics to choose Paper cut, Stickers or Coloring. Select one of the 17 subjects and use Design → Picture style to switch to a matching illustration. Coloring provides black-and-white line art. Ladybug, snail, goldfish, duckling and turtle are available in all three styles.

Use Frames → Add new and drag a picture onto the frame, or select a picture and use Frames → Apply. Choose Reposition picture to pan, zoom or fit the entire picture. Frame background adds color behind transparent areas. Empty frame keeps the frame and Unframe keeps the picture.

Edit image saves a separate PNG in Uploads, up to 2048 pixels on the longest side. Background removal works best with a plain, contrasting backdrop. Use the erase and restore brushes to refine edges. Use Organize uploads to move or categorize several pictures together.

The standard build uses collections.js directly. Only run node pack-graphics.cjs with sharp available when rebuilding graphics from the four source sheets in graphics/. Run node build.cjs afterward.

## Phase 10 • Visual interaction builder

Select a picture, shape, text box or hotspot. Open Interact → Add interaction. Choose Click, Hover in, Hover out, Correct drop, Missed drop or Animation ends. For drop events, first enable Draggable and choose a drop target. Select an action, choose its target by picture and save. Click a saved interaction to edit it. The X removes the rule. Starting visibility belongs to the target, so you can still change Hidden at start after removing a reveal rule.

To make a lesson menu, select an icon and choose **Interact → When clicked → Go to page**. Choose a destination in the page picker, then repeat for each icon. You can link back to the menu the same way. Renaming or rearranging pages keeps the link; if you delete a destination, select a replacement in the picker. **Next page** still follows the current page order.

To make a picture or button open a website, select it and choose **Interact → When clicked → Open website**. Paste the full HTTPS address and tab out of the field. The site opens separately in Preview, Present, or playable HTML, without leaving your activity page. No website loads until clicked. Internet and any required site sign-in are still needed. Use **Embed** instead if you want to display a supported site inside the lesson.

Add **Activities → Unlock & Reveal** for a ready-made clickable lock. Add the picture or text you want to reveal, then select the lock and choose it under **Reveal after unlocking**. That object starts hidden. In Preview or Present, tap the lock to open the shackle and reveal the object once. The lock stays open until you use **Reset page**. Opening the lock also works without a reveal target. With reduced motion enabled, the lock goes straight to its open state.

For your own art, select a picture and expand **Interact → Change picture**. Choose an **After picture** from built-in art or Uploads. Set it to change on a tap, or after a correct drop lands on the picture. For the latter, enable Draggable on the other piece and set this picture as its drop target. An optional surprise can reveal when the picture changes or only on the next tap of the changed picture. Reset page restores the before picture and the surprise's starting visibility. If you replace a linked surprise, the previous one keeps its Hidden at start setting.

**Sound effects.** Choose from thirteen offline sounds, including Bubble pop, Wood knock, Paper swish, Tiny boing and Magic whoosh, for taps, correct drops, hover, unlocks, picture changes or the end of a non-looping animation. Tap and drop sound settings are in Interact; animation-end sound is in Animate below the sequence controls. Preview sound lets you listen before teaching. The speaker button in Preview and Present mutes app sounds, including uploaded clips, without changing the lesson or muting an embedded website. Built-in sounds work offline. Browsers may require a tap before sounds can play in an exported activity.

Use Interact → Page connections or search for Page connections with / to inspect the whole page. Select a row to see where the action starts and which object it affects. Edit opens the rule or the source settings. A hidden picture can still be inspected here.

For playback controls, add a picture or text button and use Interact → Add interaction → Click. Choose Pause animation, Resume animation or Restart animation. Pick the animated object as the target. Pause and resume apply to its whole current sequence. Restart begins at the first effect. Small finger movements count as taps and touch drags highlight valid nearby targets. A moving target accepts a drop at its visible location.

Run `node routes-tests.cjs` and `node protected-tests.cjs` to test path edits, playback controls, simulated touch, the connections map, the new artwork and protected playback in Chrome.

Leave Source state on Any state for a simple action. To make a two-click reveal, add Click → Toggle selection to the first picture. Add a second Click → Reveal rule for the answer picture with Source state set to Selected. The first click selects the picture and the next click reveals the answer. Conditions use the source's state at the beginning of the event. Rules run in list order before the original click and drop actions.

Normal, Selected, Correct, Try again, Dimmed and Disabled are preset states. Disabled prevents direct clicks, hover and dragging. Another object can switch it back to Normal. Preview and Present each use a temporary copy. Reset restores the saved starting states.

## Phase 11 • Finding tools and organizing pages

Click the magnifying glass beside File, or press / when the canvas is active. Type a tool name and press Enter to open the first match. Select a picture or text box before searching for tools that apply to it. Use Jump to in long panels to reach controls farther down.

Pages opens an overview of the current project. Click a picture to go there, edit the name underneath it, or drag a card onto another position. The arrow buttons move one page at a time. Duplicate makes a separate copy beside the original. Undo inside the overview applies to changes made since opening it. A blank name falls back to the first visible text or page number. Custom names are included in backups.

Image library filters and scrolling are remembered while switching panels in the same open project. Preview returns to the original page, selection and zoomed canvas position. Changes made during playback are temporary.

Run node polish-tests.cjs after rebuilding. To check the installed desktop version, pass the local app URL as the first argument.
