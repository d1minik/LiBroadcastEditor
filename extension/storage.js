(function attachBroadcastStorage(shared) {
  const appearanceKeys = Object.keys(shared.DEFAULT_SETTINGS);
  let pendingImport;

  // Unpacked upgrades can be reported as fresh installs. Use a local snapshot
  // as the migration marker. Local edits always take precedence over this copy.
  async function importPreviousSettings() {
    let values;
    try {
      values = await chrome.storage.sync.get(shared.STORAGE_KEYS);
    } catch (error) {
      // Managed or unavailable Sync must not prevent use of the local profile.
      console.warn('[LiBroadcastEditor] Previous Sync settings could not be read', error);
      return {};
    }
    const legacy = {};
    for (const [key, value] of Object.entries(values)) {
      const normalized = shared.normalizeSetting(key, value);
      if (normalized !== undefined) legacy[key] = normalized;
    }
    const order = shared.resolvePlayerOrder(values).join(',');
    if (order !== shared.DEFAULT_PLAYER_ORDER) legacy.playerOrderList = order;
    await chrome.storage.local.set({ legacyAppearance: legacy });
    return legacy;
  }

  async function readAppearance() {
    const { legacyAppearance, ...local } = await chrome.storage.local.get(['legacyAppearance', ...appearanceKeys]);
    let legacy = legacyAppearance;
    if (legacy == null) {
      pendingImport ??= importPreviousSettings().finally(() => { pendingImport = undefined; });
      legacy = await pendingImport;
    }
    return shared.normalizeSettings({ ...legacy, ...local });
  }

  globalThis.LiBroadcastStorage = Object.freeze({ readAppearance });
})(globalThis.LiBroadcastShared);
