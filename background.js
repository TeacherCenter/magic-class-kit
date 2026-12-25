// Opens the widget builder when the toolbar (on Google Sites) or the popup asks for it.
chrome.runtime.onMessage.addListener((msg) => {
  if (msg && msg.type === 'openBuilder') {
    chrome.tabs.create({ url: chrome.runtime.getURL('builder/builder.html') });
  }
});

chrome.runtime.onInstalled.addListener((details) => {
  if (details.reason === 'install') {
    chrome.tabs.create({ url: chrome.runtime.getURL('builder/builder.html?welcome=1') });
  }
});
