# Magic Class Kit on Mac

The Mac app opens in **My projects**. Select a thumbnail to edit, use **Present** to start with a clean copy, or choose **Continue teaching → Resume** to review a saved board and pick up where you left off. **Quick starts** includes a blank page, a picture activity, a flip card and a scene. Use the three dots by a project for duplicate, rename, move, template, history and trash.

## Where the creative tools live

| Choose | Find |
| --- | --- |
| Projects | Folders, favorites, saved lessons, templates, import and backups |
| Design | Backgrounds, page settings, themes, gradients, drawing, shape combining, grids and reusable layouts. Choose **All design tools** for bulk pages, replacements, lesson checks and PowerPoint import. |
| Elements | Graphics, frames, shapes, recently used pictures and illustrated collections |
| Text | Headings and text boxes. Double-click text on the canvas to edit. |
| Media | Images, uploads, sounds, fonts, YouTube and embeds |
| Activities | Picture games, movable pieces, saved activities and **More activities** for the 18 builders |
| Class tools | Calendar, weather, schedules, attendance, centers and other classroom pages |

Select an object for **Edit picture** (or the matching text, shape or object control), **Animate** and **Interact**. In Interact, expand **Rules, picture changes & connections** for advanced actions. The canvas strip includes guides, zoom, focus and timeline. **Layers** and **Pages** are below it. Press **/** on the canvas to find a tool.

In **Activities → More activities → Sorting**, choose pictures or words. Click a picture to replace it, search your library or remove it. The plus button adds a piece. Try the board with **Try it** before adding it. **Back to builder** keeps the draft and discards practice moves.

In a presentation, use **Tools** for the timer, highlighter, spotlight, eraser and other teaching controls. **Save & exit** keeps the board. **Edit** leaves an ordinary presentation without saving the board.

To switch layouts, use **… → Use expanded workspace** in the editor or the layout button at the bottom of Projects. The standalone HTML starts in the expanded layout. The Mac launcher starts in the simplified layout. Each browser profile remembers its own choice.

## Teaching a small group

- **Activities → More activities → Share equally** makes a page with two to four animal mats. Choose one to four spaces per mat and a picture to distribute. Children can drag any loose piece to any empty space. Try it, then add it to your lesson and edit the pieces as needed.
- In **Present → Turns**, choose two to eight players. Each seat gets an animal picture. Use **Next turn** to pass the turn. For a shared goal, choose a point total and press **+** to award one group point. Tap the animal to undo a point, go back a turn or end turns. There are no student records. In the Mac app, **Save & exit** keeps the current turn and points with the board.
- Tap the page counter between the arrows to jump straight to another page. **Reset** resets the current page while keeping the group turn. Start a fresh presentation to reset the session.
- To try a pair of effects, select a picture, shape or text and open **Animate → Motion sequences**. Choose a start trigger and preview it. Applying a sequence replaces the selected motion tracks and path. **Undo** restores them. For multiple objects, Shift-click the pieces and choose **Selection → Animate in order**. Choose left to right, top to bottom or layer order and set the time between starts.
- To make a picture reveal another object, select the first picture, open **Interact → Tap to reveal or animate**, choose **Reveal**, select the second object and save the interaction. Try it in Preview.

## Picture cards

Choose **Class tools** and open Weather, Visual schedule, Feelings, First / Then, Class jobs, Center rotations, Attendance or Question of the day. For Choice board, open **Activities → More activities**. The last two classroom tools start with words. Pick **Pictures + words** to add photos or drawings.

- Click a picture to search, browse stickers, choose from My uploads or upload a new image. Uploads stay in the library. Pictures and visible labels travel with a shared lesson.
- Use **Show** to switch between pictures with labels, pictures alone or words. Choose **Layout** to change how many cards fit across. Use the color swatch on a row to change its card.
- Drag the handle beside a card or focus it and press the up or down arrow. **Edit labels as a list** accepts one label per line and keeps pictures in their current positions.
- **Try it** lets you practice before adding a page. **Back to builder** discards practice taps. **Add to lesson** creates editable pieces. Previously saved pages retain their original content.
- Weather starts with a single selection. Turn on **Allow more than one weather choice** to mark conditions such as sunny and windy together.

For illustrated cards, select **Stickers**, **Paper cut** or **Coloring** above the card list to switch all matching illustrations together. Uploaded pictures stay as they are. Find individual pictures under **Elements → Graphics**. The three collections each have 67 subjects, including 25 classroom pictures and 25 sorting pictures.

## Saved lessons on Mac

Open **Lessons → Start & save** to teach on a separate board. Changes to the board save automatically. Use **Save & exit**, then **Lessons → Resume** to pick up where you left off. Wait for **Saved** before closing. The board uses the design and media from when you started.

**Present** starts fresh. Use **Save & exit** during a presentation to keep the current board. Preview remains for practice.

- In **Details**, rename a board, review it or start a fresh copy.
- **Start a new day** lets you select the pages to carry forward. The previous board stays in history.
- **Finish** moves a board into finished lessons. Review it or start another copy.
- Timers resume paused. Embedded websites, media playback, drawing undo history and in-flight animations may restart.

## Storage and compatibility

Saved boards live in the current Chrome profile on this Mac, separately from project files. Ordinary project backups and exports omit them. Clearing site data can erase them.

The first time Lessons opens with a previous Classroom database present, it copies only saved boards with no assigned participants. It leaves the old database unchanged. Names typed on a lesson page are still visible on that page. Activities and classroom tools such as calendar, attendance and schedules remain available.

Student folders, assigned boards, observations, individual reports and protected classroom backup tools remain accessible in the previous build at ffca780 using the original profile and app address. Keep the profile and any .mckroom backups. This version does not open protected classroom files or synchronize boards with the previous build.


### Remember YouTube search on your Mac

Open **Media → YouTube → Search inside the editor**. Enter your existing YouTube Data API v3 key, leave **Remember on this Mac** checked, and choose **Connect**. The app checks the connection before saving the key in macOS Keychain, then reconnects when you reopen Magic Class Kit. Use **Test connection**, **Replace key**, or **Disconnect** from the same panel.

The remembered key stays on this Mac and is not included in lessons, exports, or backups. The browser and iPad versions still use a tab-only key; pasting a video link never requires a key. A website-referrer-only key may not work with Mac Keychain mode because requests are made by the local Mac app rather than the browser. If Google rejects that key, leave **Remember on this Mac** unchecked to keep the existing browser-only connection.


## Playing on another display

For ordinary browser playback, export **Playable activity · HTML**. For a compatible host that supplies its own navigation, use **Whiteboard lesson · HTML**. Both are self-contained players with the current lesson, including hidden content and media. Neither includes the teacher’s library or turn session. Videos and external sites may require a connection. Use the separate access-code export for protected playback.

The whiteboard format opens alone as a player. Inside an iframe it can accept navigation through a MessageChannel. No hosting, remote control or account is enabled automatically. See [display integration](display-integration.md).

See the [iPad preview guide](../ipad-preview/README.md) for the separate, locally stored tablet edition.
