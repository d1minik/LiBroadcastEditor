chrome.runtime.onMessage.addListener((request, sender, respond) => {
  if (sender.id !== chrome.runtime.id) return;
  const fromBroadcast = sender.frameId === 0 && sender.url?.startsWith('https://lichess.org/broadcast/');
  if (request?.action === 'bc-picker:open-popup' && fromBroadcast && sender.tab?.active) {
    if (!chrome.action.openPopup) {
      respond({ ok: false });
      return;
    }
    chrome.action.openPopup({ windowId: sender.tab.windowId }).then(
      () => respond({ ok: true }),
      () => respond({ ok: false })
    );
    return true;
  }
});
