importScripts('shared.js', 'site-access.js');

const sites = globalThis.LiBroadcastSites;
const scriptId = 'additional-broadcast-sites';
const filter = { ids: [scriptId] };
let siteUpdate = Promise.resolve();

async function applyBroadcastSites() {
  const origins = await sites.getAdditionalOrigins();
  const matches = origins.flatMap(sites.broadcastMatches);
  const [existing] = await chrome.scripting.getRegisteredContentScripts(filter);
  if (!matches.length) {
    if (existing) await chrome.scripting.unregisterContentScripts(filter);
    return origins;
  }

  const { js, css } = sites.contentScript;
  const script = { id: scriptId, matches, js, css, persistAcrossSessions: true };
  // Chrome can reorder match patterns. File order matters for script and style dependencies.
  if (!existing) {
    await chrome.scripting.registerContentScripts([script]);
  } else if (!sameList(existing.matches.toSorted(), matches.toSorted()) ||
             !sameList(existing.js, js) || !sameList(existing.css, css)) {
    await chrome.scripting.updateContentScripts([script]);
  }
  return origins;
}

function sameList(a, b) {
  return a?.length === b.length && a.every((value, i) => value === b[i]);
}

function syncBroadcastSites() {
  // A permission event and the options page can request the same change together.
  // Serialize writes and let the next request retry after a failed registration.
  siteUpdate = siteUpdate.then(applyBroadcastSites, applyBroadcastSites);
  return siteUpdate;
}

function refreshBroadcastSites() {
  syncBroadcastSites().catch(error => console.error('[LiBroadcastEditor] Could not update broadcast sites', error));
}

chrome.runtime.onInstalled.addListener(refreshBroadcastSites);
chrome.runtime.onStartup.addListener(refreshBroadcastSites);
chrome.permissions.onAdded.addListener(refreshBroadcastSites);
chrome.permissions.onRemoved.addListener(refreshBroadcastSites);

async function openPickerPopup(origin, windowId) {
  if (!chrome.action.openPopup) return false;
  if (!sites.builtInOrigins.includes(origin) && !(await sites.getAdditionalOrigins()).includes(origin)) return false;
  await chrome.action.openPopup({ windowId });
  return true;
}

chrome.runtime.onMessage.addListener((request, sender, respond) => {
  if (sender.id !== chrome.runtime.id) return;

  if (request?.action === 'bc-sites:sync' && sender.url === chrome.runtime.getURL('sites.html')) {
    syncBroadcastSites().then(
      origins => respond({ ok: true, origins }),
      () => respond({ ok: false })
    );
    return true;
  }

  if (request?.action !== 'bc-picker:open-popup' || !sender.tab?.active || sender.frameId !== 0 ||
      !URL.canParse(sender.url)) return;
  const url = new URL(sender.url);
  if (!globalThis.LiBroadcastShared.isBroadcastUrl(url)) return;
  openPickerPopup(url.origin, sender.tab.windowId).then(
    ok => respond({ ok }),
    () => respond({ ok: false })
  );
  return true;
});
