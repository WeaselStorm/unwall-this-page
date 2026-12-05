"use strict";

// Chrome exposes the same promise-based APIs as `chrome`; Firefox has `browser`.
globalThis.browser ??= globalThis.chrome;

const UNWALL_BASE = "https://unwall.app/share?url=";
const DEFAULTS = { openInNewTab: false };

function toUnwallUrl(url) {
  if (!url || !/^https?:\/\//i.test(url)) return null;
  if (/^https?:\/\/(www\.)?unwall\.app(\/|$)/i.test(url)) return null;
  return UNWALL_BASE + encodeURIComponent(url);
}

async function openThroughUnwall(url, tab, forceNewTab = false) {
  const target = toUnwallUrl(url);
  if (!target) return;
  const { openInNewTab } = await browser.storage.sync.get(DEFAULTS);
  if (forceNewTab || openInNewTab || !tab) {
    await browser.tabs.create({
      url: target,
      openerTabId: tab?.id,
      index: tab ? tab.index + 1 : undefined,
    });
  } else {
    await browser.tabs.update(tab.id, { url: target });
  }
}

// Toolbar button and keyboard shortcut (_execute_action).
browser.action.onClicked.addListener((tab) => openThroughUnwall(tab.url, tab));

// Context menus are created once on install/update; they persist across restarts.
browser.runtime.onInstalled.addListener(() => {
  browser.contextMenus.removeAll().then(() => {
    browser.contextMenus.create({
      id: "unwall-page",
      title: "Open page in UnWall",
      contexts: ["page"],
      documentUrlPatterns: ["http://*/*", "https://*/*"],
    });
    browser.contextMenus.create({
      id: "unwall-link",
      title: "Open link in UnWall",
      contexts: ["link"],
      targetUrlPatterns: ["http://*/*", "https://*/*"],
    });
  });
});

browser.contextMenus.onClicked.addListener((info, tab) => {
  if (info.menuItemId === "unwall-page") openThroughUnwall(info.pageUrl, tab);
  if (info.menuItemId === "unwall-link") openThroughUnwall(info.linkUrl, tab, true);
});

// Grey out the toolbar button on pages that can't be sent (about:, file:, unwall itself).
function refreshButton(tabId, url) {
  if (url === undefined) return; // no URL access for this tab; leave enabled
  if (toUnwallUrl(url)) browser.action.enable(tabId);
  else browser.action.disable(tabId);
}
browser.tabs.onUpdated.addListener((tabId, change, tab) => {
  if (change.url !== undefined || change.status === "complete") refreshButton(tabId, tab.url);
});
