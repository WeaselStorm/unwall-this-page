"use strict";
globalThis.browser ??= globalThis.chrome; // Chrome
const box = document.getElementById("openInNewTab");
browser.storage.sync.get({ openInNewTab: false }).then(({ openInNewTab }) => {
  box.checked = openInNewTab;
});
box.addEventListener("change", () => {
  browser.storage.sync.set({ openInNewTab: box.checked });
});
