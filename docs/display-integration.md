# Magic Class Kit display interface v1

Use a trusted, isolated player origin. Load an exported .board.html in an iframe, then transfer a new MessagePort after the frame loads. Use the actual player origin as targetOrigin. Ordinary .play.html exports and access-code players do not activate this interface.

```js
const channel = new MessageChannel();
const controls = channel.port1;
controls.onmessage = ({data}) => {
  if (data.type === "page") updatePageCounter(data.page, data.total);
};
frame.contentWindow.postMessage(
  {type:"magic-class-kit.connect", version:1},
  new URL(frame.src).origin,
  [channel.port2]
);
```

The player accepts one connection from its direct parent. Connect again after a reload. The display receives only the one-based current page and total page count when connected and on page changes. Host commands use controls.postMessage with these payloads.

| Payload | Result |
| --- | --- |
| `{type:"next"}` or `{type:"prev"}` | Move within bounds |
| `{type:"goto",page:2}` | Open a one-based page |
| `{type:"reset"}` | Reset the current page |
| `{type:"controls",visible:false}` | Hide the footer to give the host control. Use true to restore it. |
| `{type:"status"}` | Request the current page and total |

Modal dialogs suspend page-changing commands. The interface does not transfer files, student information or the editor state. Treat the export itself as a copy of the entire lesson. Test the embedding workflow with `node tools/editor-tests.cjs teaching`.
