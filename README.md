# Magic Class Kit

The Mac app lives in [studio](studio/README.md). The standalone [Magic Class Kit.html](Magic%20Class%20Kit.html) opens in Chrome after download. The older Chrome extension is included below.

## Restoring the editor

Download the repository ZIP from GitHub and unzip it, or clone it with Git. Choose `main` for reviewed code. The [mac-backups branch](https://github.com/TeacherCenter/magic-class-kit/tree/mac-backups) contains automatic work-in-progress checkpoints and may include unfinished edits. The tags `before-update-2`, `update-2` and `update-3` preserve the editor at three earlier checkpoints. Each includes the standalone HTML, source, built-in artwork and Mac packaging files.

To check a copy without touching the installed app, open its standalone HTML in Chrome. The standalone file and desktop app have separate project libraries. An empty library in the standalone file is expected.

To rebuild from the repository root with Node.js, run `(cd studio && node build.cjs)`. Run `git diff --exit-code -- "Magic Class Kit.html"` to check that the result matches the committed copy. The Mac launcher needs Chrome and Node. It looks for Node at `/opt/homebrew/bin/node`, then `/usr/local/bin/node`. The packaging command in the studio guide replaces the installed app, so keep a separate backup of your work before installing.

## Automatic checks

GitHub runs [these checks](.github/workflows/checks.yml) on every push except the Mac's automatic `mac-backups` checkpoints. They confirm that the committed HTML matches the source, that every committed file is one the Mac backup accepts, and that the editor works in Chrome. Look for a green check beside the commit on GitHub.

To run them yourself with Node.js 22 or later and Google Chrome installed, run `npm ci` once, then `npm run check:build` and `npm test`. Two editor suites, `lettering-tests` and `library-tests`, need a Mac and are skipped elsewhere. `library-tests` also needs internet access to Wikimedia. Run `npm run test:editor` on the Mac before a release to include them.

## What a GitHub backup covers

This repository holds the application code, built-in art, tests and documentation. Projects, user uploads, local recovery folders, credentials and pre-update app bundles stay out of Git. The desktop app stores projects under `~/Magic Class Kit/`. Keep a separate copy of that folder or use **Back up everything** in the app.

When saving a code change, rebuild the HTML, check the changes with `git status` and `git diff`, and stage the intended source and build files. Review `git diff --cached --stat` for personal data before committing. Push the reviewed commit with `git push origin main` and verify that the commit appears on GitHub. Saving an activity inside the app does not trigger a Git push.

## Automatic Mac backups

Two independent background jobs run at login and periodically while the Mac is awake and the user is signed in. They retry on later runs after a failure. The installed copy of [the backup script](tools/backup.cjs), local settings and the two status reports are in `~/Library/Application Support/Magic Class Kit/Backups/`. The scripts run outside the app, so reinstalling the app does not replace the settings.

| Job | Interval | What to look for |
| --- | --- | --- |
| Projects | 2 minutes | School Drive → My Drive → Magic Class Kit Backups → Automatic → Saved work.json and Daily copies |
| Code | 5 minutes | GitHub → mac-backups → commit history |

The project job checks the school folder's identity, validates the library and verifies each write locally. A damaged project that the editor keeps beside its repaired copy is backed up as saved and counted in the status report. Drive for desktop handles cloud uploads and may need time to catch up. It gives new daily copies an ID, so the job can tell when one is stuck and alerts you after 30 minutes. It does not do this when `Saved work.json` is replaced, so to confirm that upload, check the file's modified time on drive.google.com. The latest copy updates in place. Dated daily copies stay on Drive when the app rotates its local copies. The initial dated snapshot is separate. No job deletes cloud history.

To recover work, quit the editor and keep a copy of the entire current `~/Magic Class Kit` folder first. Download the chosen file, then copy it to `~/Magic Class Kit/Saved work.json` and reopen the app. If restoring a daily copy, use the same destination name. The editor can merge changes with existing browser data. Check the projects and version history before discarding anything.

The code job reads the working versions of approved application paths already committed on `main`. It leaves staging, local edits and `main` intact. New files are never added automatically. Until they are committed, `Code status.txt` lists them as not backed up. The job only accepts the file types and folders listed in `allowed()` in the script. One unrecognized file on `main` stops every code backup, so update the script and install it on the Mac before merging a new kind of file. Checkpoints can contain work in progress. Rebuild from source if the generated HTML is older. Each changed tree is saved locally before upload. If the push fails, later runs retry without force-pushing. The private key, machine configuration and classroom saves stay out of the repository.

A Mac notification appears when a backup has been failing, or new files have been left out, for 30 minutes. It repeats once a day until fixed. Allow notifications for Script Editor in System Settings if none appear.

The jobs run the installed copy of the script. After changing `tools/backup.cjs`, copy it over the installed one.

For troubleshooting, read `Code status.txt` and `Projects status.txt` in the local settings folder. The jobs are `local.magicclasskit.backup.code` and `local.magicclasskit.backup.projects` in `~/Library/LaunchAgents`. If the project or Drive account moves, check the paths in the local settings before resuming. Run `node --test tools/backup.test.cjs` for isolated tests.

## Chrome extension

A Chrome extension that adds animations, sounds and interactive tools to **Google Slides** and **Google Sites**.

## Install (about 1 minute)
1. Unzip `magic-class-kit.zip` somewhere you'll keep it, such as your Documents folder.
2. In Chrome, go to `chrome://extensions`.
3. Turn on **Developer mode** (top-right switch).
4. Click **Load unpacked** and choose the unzipped `magic-class-kit` folder.
5. Pin it: click the puzzle-piece icon in Chrome's toolbar, then the pin next to **Magic Class Kit**.

## In Google Slides
Open any presentation and click the **✨ wand** in the bottom-left corner. Drag the wand to move the bar. The tools also work while you present.

| Tool | What it does |
|---|---|
| 🎉 Confetti | Confetti bursts with a ta-da sound |
| ⭐ Star shower | Stars float down the screen |
| ⏱️ Timer | A ring that goes green → yellow → red, then celebrates (⤢ makes it big) |
| 🎡 Name spinner | Spins your class list, then shows the winner big. You can take a name off for the rest of the round |
| 🔔 Sounds | Ding, ta-da, chime, drumroll, clapping, whoosh, boing, uh-oh, quiet time |
| ✏️ Draw | Pen, highlighter and eraser on top of anything |
| 🦄 Stickers | Stamp bouncing emoji stickers on the slide |
| 🔦 Spotlight | Darkens everything except a circle that follows your mouse. `[` and `]` change its size |
| 🎭 Curtain | Covers the screen. Click it for a drumroll and the reveal |
| 🫧 Breathe | A full-screen calm-down breathing bubble |

**Shortcuts (Alt + Shift + …):** C confetti · T timer · W spinner · D draw · B breathe · **Esc** exits a tool.

## In Google Sites
The same ✨ toolbar shows on your sites. In the Sites **editor**, it adds a 🧩 button that opens the **Widget Builder**. You can also open it from the extension's menu.

Widgets you can build (each one is tappable and works on any device):
- ⏱️ Visual timer
- 🎡 Name spinner
- 🌦️ Weather & what to wear
- 😊 Feelings check-in with a breathing bubble
- 🃏 Flip cards
- 📊 Picture-graph vote
- 🌈 Animated title
- 🎉 Celebration button

Many of the widgets can read their words aloud for pre-readers.

**To add one:** customize it and click **Copy embed code**. In Google Sites, choose **Insert → Embed → Embed code**, paste, then click **Next → Insert**. Drag the box bigger and click **Publish**.

The widgets live on your published site, so anyone who visits can use them. They don't need the extension.

## Settings
Click the extension icon to:
- turn the toolbar on or off for Slides or Sites
- turn sounds on or off
- type your class list for the spinner

Everything is saved in your own Chrome profile, and nothing is sent anywhere.

## Good to know
- Slides tools are a live layer *on top of* your slides while you teach. They aren't saved into the presentation file, so stickers and drawings disappear when you reload. Google Slides itself has no way for an extension to add animations to the saved file without a Google Cloud sign-in setup.
- If Google changes how Slides presents and the ✨ bar doesn't show in presentation mode, use **Present → Presenter view** or **Present in a new window**. The bar works there.
