importScripts('shared.js');

async function openPickerPopup(windowId) {
  if (!chrome.action.openPopup) return false;
  await chrome.action.openPopup({ windowId });
  return true;
}

chrome.runtime.onMessage.addListener((request, sender, respond) => {
  if (sender.id !== chrome.runtime.id || request?.action !== 'bc-picker:open-popup' ||
      !sender.tab?.active || sender.frameId !== 0 ||
      !URL.canParse(sender.url)) return;
  const url = new URL(sender.url);
  if (!globalThis.LiBroadcastShared.isBroadcastUrl(url)) return;
  openPickerPopup(sender.tab.windowId).then(
    ok => respond({ ok }),
    () => respond({ ok: false })
  );
  return true;
});
