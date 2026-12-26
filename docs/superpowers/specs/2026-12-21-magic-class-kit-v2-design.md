# Magic Class Kit v2 — Design

Date: 2026-12-21 · Status: superseded, kept for history

> **This is the original plan, not how the app works now.** It describes building activities in Google Slides with a Chrome side panel and a play link. Magic Class Kit became a standalone editor instead. For the current app, see the [studio guide](../../../studio/README.md) and the [project README](../../../README.md).

## 1. Intent and the why

The user is a classroom teacher (early elementary; circle time on a classroom TV). They want to **build their own interactive content in Google Slides** — hover and click animations, hotspots, drag-and-drop, quizzes — and have it **work for anyone, with no install**: on the classroom TV, on teammates' computers, and inside their Google Site.

They do not want pre-made content. They want **tools**. Their own example of what they'd build with the tools (not to be built by us):

- A "classroom hub" slide with category icons that wiggle on hover and go to a slide on click.
- A Circle Time slide: drag day cards into "Yesterday was / Today is / Tomorrow is".
- A Weather slide: drag sunny/cloudy/…, then warm/hot/cold; a dress-for-the-weather drag game.
- A team resource hub (updates, shared ideas, resource links) for themselves and their classroom team.

Why now: Google Slides has no hover, no real drag-and-drop, no quiz behaviour; Google Sites is plain and allows no custom styling. Existing tools (Pear Deck, Nearpod) are student-device response tools, not presenter-led; Genially does hover/click/drag but means building outside Slides.

The user is **very visual** and wants **simple, easy-to-understand tools**. This is a primary requirement, not polish.

### Success looks like
- The teacher builds the circle-time deck above themselves in Slides, in an afternoon, without reading instructions.
- They paste one link into Google Sites and the interactive deck works there for anyone.
- Editing the deck in Slides updates the link (within about a minute) with no republishing step.

## 2. Goals, non-goals, anti-goals

**Goals**
1. Author interactions on any object in a Google Slides deck from a visual side panel.
2. A **play link** that renders the deck with all interactions working, for anyone, no extension.
3. Play link embeds cleanly in Google Sites (whole-page embed).
4. Keep the existing presenter effects (confetti, timer, spinner, sounds, draw, stickers, spotlight, curtain, breathe).

**Non-goals**
- Collecting student responses on student devices, scores, gradebooks, analytics.
- Making interactions work in Canva, PowerPoint, PDF or Google's own Slides player. (Visuals export fine; interactions don't.)
- Remembering drag positions between sessions (every load starts fresh; Reset returns to start).
- Live multi-device sync (two people dragging on two screens at once seeing each other).
- Pre-made templates/content.
- Restyling Google Sites' own native blocks.

**Anti-goals (failure even if it "works")**
- A builder with text-heavy menus, jargon, or many nested settings.
- A deck that looks broken or cluttered for someone opening it in plain Google Slides.
- Anything that requires students or teammates to install something to *use* the content.

## 3. Constraints

- Chrome extension (MV3) for authoring; user has confirmed they can load extensions on their account.
- Google Slides files cannot carry custom behaviour; Google Sites only accepts custom content via **Insert → Embed** (URL or code).
- Slides API thumbnail rendering is quota-limited: **60/min per user, 300/min per project** ("expensive reads"). Rendering must be cached.
- Recommended account: the **school Google account** (team sharing in-domain, student-privacy policy). User confirmed on the school account: Chrome extensions can be loaded, and script.google.com opens a new project. Not yet verified: whether the district allows a web app deployed with access "Anyone" (vs. in-domain only); default to in-domain. Fallback in §6.2.
- Audience on a TV: big touch/click targets, readable from the carpet, works with mouse and touchscreen (pointer events).
- Respect `prefers-reduced-motion` with a calmer variant of every effect.

## 4. Approaches considered

| | Approach | Trade-offs | Verdict |
|---|---|---|---|
| **A** | **Build in Slides with the extension; a companion Google Apps Script web app in the teacher's own account serves a live "play link"** | Stays in Slides; free; lives in Google; auto-updates; embeds in Sites. Needs a one-time guided setup; district may restrict Apps Script; thumbnails need caching (updates ~1 min, not instant). | **Chosen** |
| B | Build in Slides; extension publishes a frozen copy to a free static host (e.g. Netlify) | No Apps Script needed. Another account; must re-publish after every edit (easy to forget). | Fallback only (§6) |
| C | Our own editor, publish anywhere (Genially-style) | Most freedom. New tool to learn; duplicates Genially; leaves Slides. | Rejected |
| D | Google Slides add-on (sidebar inside Slides) instead of a Chrome extension | Any browser, no extension. Awkward to install across all decks on a non-admin account without Marketplace review; cannot preview effects on the canvas or select by clicking. | Rejected for now; revisit if the school's tech team would install an add-on domain-wide |
| — | Two separate extensions (Slides / Sites) | Double the build and maintenance for the same effects engine. | Rejected; **one extension** |
| — | Sites embeds built piece-by-piece (old widget builder) | Re-paste on every update; Sites becomes a second builder. | Replaced: Sites just embeds the play link |

## 5. What the user decided (as decided)

- **One extension**, not two.
- **Build everything in Google Slides.** Sites is only a frame: embed the play link as the whole page.
- **Teacher presents**; students come up to tap/drag. Displayed on a TV.
- **Drop spots support both modes:** accepts anything, *or* has a right answer (cheer on right, bounce back on wrong).
- **Hotspots:** make any image or words clickable, including a drawn region over *part* of a picture.
- **Quizzes:** multiple choice with word and/or picture answers; drag-and-drop quizzes; pop-up quiz after a video.
- **Tools, not templates.**
- **Visual, simple builder.**
- Approach A (play link) with Sites embedding.

## 6. The design

### 6.1 Parts

1. **Extension — Builder** (runs in the Google Slides editor). Side panel for adding magic to the selected object. Also keeps today's presenter effects toolbar.
2. **Companion script** (Google Apps Script project, deployed as a web app from the teacher's account). Two jobs: (a) save/read the deck's magic settings, (b) serve the **player** at the play link.
3. **Player** (web page served by the companion script). Renders the deck and runs every interaction. Includes a small ✨ teacher toolbar with the presenter effects (confetti, timer, spinner, sounds, draw, spotlight, curtain, breathe) so they work on the play link too.

The existing Sites **widget builder** is retired from the menu. Its widgets (timer, name spinner, flip cards, picture-graph vote, feelings check-in + breathing, celebration button, animated title, weather & what-to-wear) become **Widgets** you place on a slide (§6.3.6). Reuse their code.

### 6.2 One-time setup (must feel easy)
A visual, numbered walkthrough in the extension (pictures of each screen): open the companion script template → **Make a copy** → **Deploy** → approve Google's permission screen → paste the resulting address back into the extension. ≤ 5 steps, ≤ 5 minutes. After this, the user never sees Apps Script again. The extension verifies the connection and shows a green "Connected ✓".

Fallback if the district blocks Apps Script: Approach B (static publish with a "Publish update" button), or the user asks their tech team to allow it. The builder must keep the player self-contained enough that B is a small swap, not a rewrite.

### 6.3 Builder — what the teacher sees and does

**Flow:** click something on the slide → ✨ panel shows that object → pick a big picture button → effect previews live → done. A **▶ Try it** button opens the current slide in the player in a popup window. A **🔗 Get play link** button copies the link (and shows a 3-picture "Put it in Google Sites" guide).

```
┌───────────────────────────────┐
│ ✨ Sun picture                │
│ [👆 Hover][🖱 Click][✋ Drag][❓ Quiz][🧩 Widget] │
│                               │
│ When I hover, it…             │
│ ┌──────┐ ┌──────┐ ┌──────┐    │
│ │ 〰️   │ │ ⤴️   │ │ ✨   │    │  ← each tile animates itself
│ │wiggle│ │bounce│ │ glow │    │
│ └──────┘ └──────┘ └──────┘    │
│ Speed  🐢 ───●─── 🐇          │
│                    [▶ Try it] │
└───────────────────────────────┘
```

Rules for the panel:
- Icons + one or two words; no paragraphs. Every choice shows a live mini-preview.
- At most one slider/toggle row per choice (speed, size, sound on/off).
- Objects that have magic show a small ✨ badge on the slide in the editor, so the teacher can see what's "live". Clicking the badge opens its settings.
- Everything undoable (a "remove magic" bin on each object).

**6.3.1 Hover effects:** wiggle, bounce, grow, glow, spin, pulse, float, shake, tilt. Speed and strength.

**6.3.2 Click actions** (can stack, e.g. bounce + sound + go to slide): go to slide (picked from thumbnails), open website link (new tab), show/hide another object (pick it on the slide), pop-up card (text + optional picture), play sound (built-in library — reuse current synthesized sounds), celebrate (confetti / star shower), read aloud (the object's text or custom text), one-shot animation (bounce, spin…).

**6.3.3 Hotspots:** "Draw a hotspot" — drag a box or circle over part of a picture or words. The hotspot is invisible in play (optional faint pulse "hint" toggle). It gets any click action. Hotspots live in our settings, not as Slides objects.

**6.3.4 Drag & drop:**
- **Draggable**: any object. Snaps into drop spots; returns home if dropped elsewhere.
- **Drop spot**: any shape/object. Mode **Any** (holds whatever lands; glows on hover) or **Right answer** (pick which draggable(s) are correct; right → cheer + glow + optional sound; wrong → gentle wiggle + "uh-oh", bounces back). Capacity: 1 by default; "holds many" toggle (e.g. a clothes basket).
- **Reset button**: any object can be made "Reset this slide".
- **Check button** (optional): any object; checks all right-answer drop spots on the slide and celebrates if all correct.

**6.3.5 Quizzes**
- **Multiple choice**: added as a ready quiz layout on the slide (question + 2–6 answer tiles created as real Slides objects so the teacher can restyle them). Each tile: word, picture, or both. Tap the ⭐ on the right answer(s). Play: right → glow + cheer + confetti; wrong → wiggle + "uh-oh", try again. Optional read-aloud of question and answers.
- **Drag-and-drop quiz**: drag pieces + right-answer drop spots + Check button (composed from 6.3.4).
- **Pop-up quiz after a video**: pick a video on the slide and a quiz (a slide or a quiz layout) → in play, when the video ends the quiz pops up over it; fallback "Quiz time" button if end can't be detected.

**6.3.6 Widgets:** draw a box on the slide → pick a widget (timer, name spinner, flip cards, picture-graph vote, feelings check-in, celebration button, animated title, weather & what-to-wear) → customise in the panel (reuse current widget fields). In plain Slides the box shows a tidy placeholder picture of the widget; in play it's live.

### 6.4 Where settings live
All magic settings are saved **inside the deck**, so they travel with sharing and with **File → Make a copy**: a final **skipped** slide titled "✨ Magic Class Kit settings — don't edit" holding the data (e.g. JSON in a text box), keyed by Slides object IDs (IDs survive copying). Skipped slides don't show when presenting or in the player. Reason over alternatives: Drive file properties don't survive Make a copy; alt-text pollutes accessibility; extension-only storage doesn't travel.
Builder's call: exact format, versioning, and handling objects that were deleted or duplicated (duplicated objects get new IDs → no magic; acceptable).

### 6.5 Player
- URL: `<companion web app>?deck=<presentationId>`. Optional `&slide=<n>`, `&embed=1` (hides chrome for Sites).
- Access: anyone with the link in the teacher's domain by default; "anyone" if the district allows. Deck content is read **as the teacher** (companion runs as owner), so viewers don't need access to the deck itself.
- Rendering (builder's call on technique, within these rules): the static parts of each slide render from the Slides API thumbnail; interactive objects (draggables, hover/click objects, quiz tiles, widgets) render as separate live layers so they can move and animate. It must look like the slide. **This is the riskiest part — prove it first with a spike (§8).**
- Caching: render once per changed slide; serve cached images; detect changes cheaply. Target: an edit appears on the play link within ~1 minute of saving.
- Navigation: arrows/keyboard/swipe, plus slide links. Full-screen button. Scales to fit any screen, including phones (letterboxed 16:9).
- ✨ teacher toolbar: small, collapsible, hidden in `embed=1` unless a toggle shows it.
- Sites: works in Insert → Embed → By URL, stretched to page width. Must allow framing by Google Sites.
- Videos: YouTube/Drive videos on the slide play in the player; YouTube end detection drives pop-up quizzes.

### 6.6 Extension in Slides present mode
Keep today's presenter toolbar overlay as is. Interactions do **not** need to run inside Google's own presenter; the teacher presents from the play link (full-screen) for interactive decks. The builder should nudge: "Presenting? Open your play link ▶".

### 6.7 Calls made after builder review (marked as designer's calls; user may override)
- **Play links are opt-in per deck.** The companion serves only decks the teacher switched on by clicking "Get play link" (stored in the companion), so a guessed deck ID can't expose private decks.
- **Everything stays inside Google.** The player code is not loaded from an outside host. Updates: the extension carries the current player version and pushes it to the companion (stored and served from there) via an "Update player" step the extension runs automatically when versions differ. No manual Apps Script redeploys after setup.
- **Testing:** the builder cannot deploy on the school domain. Every deploy/verify step (spike, access check, Sites embed) is written as a short picture-guided checklist the teacher runs; the builder supplies the code and reads back results.
- **Plan scope:** the full build, with the spike (§8 step 1) as a hard checkpoint. **Spike pass bar:** at TV distance a slide in the player is indistinguishable from the same slide in Slides; text in live layers may be rendered as an image; minor font anti-aliasing differences are OK; a draggable must move smoothly (no visible lag) with mouse and touch. If not met, stop and revisit rendering before continuing.

## 7. Left to the builder
- How the extension identifies the selected object in the Slides editor (DOM vs. other), and robustness against Slides UI changes.
- How the extension talks to the companion script (auth, save path).
- Player rendering technique for live layers (images, shapes, text) and fidelity trade-offs.
- Animation implementation, sound library reuse, file/module structure, build tooling.
- Caching strategy and change detection within the API quota.
- Exact copy and icon set (keep it picture-first).

## 8. Order of work (suggested)
1. **Spike (throwaway):** one slide with a picture draggable into a right-answer drop spot, served from an Apps Script play link and embedded in a Google Site. Proves rendering, live layers, and framing. Report back before the full build.
2. Companion script + setup walkthrough + settings storage.
3. Player core (render, navigate, hover/click, hotspots).
4. Builder panel (hover, click, hotspots), ▶ Try it, Get play link.
5. Drag & drop + Reset/Check.
6. Quizzes (MC, drag quiz, video pop-up).
7. Widgets (port existing).
8. Teacher toolbar in player; retire Sites widget builder from menus.
