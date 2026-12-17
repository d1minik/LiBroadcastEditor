(function attachBroadcastStorage(shared) {
  // An empty 2.4 snapshot means the user kept the old defaults. New profiles
  // record the two defaults that changed in 2.5 when creating their snapshot.
  const previousDefaults = { hideBoardCoords: true, boardCoordinateScale: '100' };
  const newProfileDefaults = {
    hideBoardCoords: shared.DEFAULT_SETTINGS.hideBoardCoords,
    boardCoordinateScale: shared.DEFAULT_SETTINGS.boardCoordinateScale
  };
  let pendingImport;

  // Unpacked upgrades can be reported as fresh installs. Use a local snapshot
  // as the migration marker. Local edits always take precedence over this copy.
  async function importPreviousSettings(local, snapshot) {
    const existingProfile = !snapshot && Object.keys(local).length > 0;
    let values;
    try {
      values = await chrome.storage.sync.get(shared.STORAGE_KEYS);
    } catch (error) {
      // Managed or unavailable Sync must not prevent use of the local profile.
      console.warn('[LiBroadcastEditor] Previous Sync settings could not be read', error);
      if (existingProfile) return {};
      if (snapshot) return snapshot;
      // Remember that the profile started empty. Edits before the next Sync
      // attempt must not make it look like an upgrade from 2.4.
      const provisional = { ...newProfileDefaults, syncPending: true };
      await chrome.storage.local.set({ legacyAppearance: provisional });
      return provisional;
    }
    const legacy = {};
    for (const [key, value] of Object.entries(values)) {
      const normalized = shared.normalizeSetting(key, value);
      if (normalized !== undefined) legacy[key] = normalized;
    }
    const order = shared.resolvePlayerOrder(values).join(',');
    if (order !== shared.DEFAULT_PLAYER_ORDER) legacy.playerOrderList = order;
    const imported = existingProfile || Object.keys(legacy).length ? legacy : newProfileDefaults;
    await chrome.storage.local.set({ legacyAppearance: imported });
    return imported;
  }

  async function readAppearance() {
    const { legacyAppearance, ...local } = await chrome.storage.local.get(['legacyAppearance', ...shared.APPEARANCE_KEYS]);
    let legacy = legacyAppearance;
    if (legacy == null || legacy.syncPending) {
      pendingImport ??= importPreviousSettings(local, legacy).finally(() => { pendingImport = undefined; });
      legacy = await pendingImport;
    }
    return shared.normalizeSettings({
      ...previousDefaults,
      ...shared.splitCoordinateColor(legacy),
      ...shared.splitCoordinateColor(local)
    });
  }

  globalThis.LiBroadcastStorage = Object.freeze({ readAppearance });
})(globalThis.LiBroadcastShared);
