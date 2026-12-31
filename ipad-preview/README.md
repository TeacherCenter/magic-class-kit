# Magic Class Kit: isolated iPad editor preview

This packages the full Studio, not the read-only activity player. The directory is opt-in: no change to the existing desktop build, launcher, helper, or backups. Do not deploy it to an existing editor origin. It saves locally on the device in browser storage and does not sync to the Mac.

From the repo root:

```sh
npm run build
node ipad-preview/build.cjs /tmp/mck-ipad-dist
```

Use a **new** output directory. Serve only that directory under a dedicated, access-controlled HTTPS origin (use localhost for desktop testing). No lessons, exports, or source repository files belong on the server. Open the HTTPS address in Safari, then **Share → Add to Home Screen → Open as Web App**. Open the installed icon online once to cache this edition. The first opening in a normal Safari tab is not a substitute for opening the Home Screen app. Confirm offline reopening before relying on it; websites, embeds, and online image search still need internet. Do not count browser autosaves as the only copy.

On the Mac, export one non-sensitive copy using **Export → Editable project**. Transfer the .magic.json through Files, then use the iPad editor’s **File → Import backup**. Edits affect the imported copy only; exporting again is how to take an edited copy back. Keep the original Mac lesson and make a separate export from iPad.

Before rollout on a real iPad, check: Home Screen launch, landscape/portrait, tap to select, drag and resize, text entry with the on-screen keyboard, page links, correct-drop feedback and sound, import/export in Files, autosave after quitting, and airplane-mode reopening. Keep device trials on a sample lesson.

For the browser smoke test, install Playwright WebKit with the project's
`playwright-core` CLI, then run `node ipad-preview/smoke.cjs` after building
Studio. It uses a fresh iPad-sized browser context, a disposable sample, and
an isolated local server. It does not replace testing on a physical iPad.
