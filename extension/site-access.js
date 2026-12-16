(() => {
  const contentScript = chrome.runtime.getManifest().content_scripts[0];
  const matches = contentScript.matches.map(match => new URL(match));
  const builtInOrigins = [...new Set(matches.map(url => url.origin))];
  // Use exactly the same paths for optional sites as for the manifest's built-in sites.
  const broadcastPaths = [...new Set(matches.map(url => url.pathname + url.search))];

  function parseSiteOrigin(input) {
    const text = input.trim();
    const address = /^[a-z][\w+.-]*:\/\//i.test(text) ? text : 'https://' + text;
    if (!/^https:\/\/[^/]/i.test(address) || /[\\\s]/.test(text) || !URL.canParse(address)) return null;
    const url = new URL(address);
    if (url.username || url.password || url.port || !url.hostname.includes('.') ||
        !url.hostname.split('.').every(label => /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(label))) return null;
    if (url.pathname !== '/' && !globalThis.LiBroadcastShared.isBroadcastUrl(url)) return null;
    return url.origin;
  }

  const permissionFor = origin => ({ origins: [origin + '/*'] });
  const broadcastMatches = origin => broadcastPaths.map(path => origin + path);

  async function getAdditionalOrigins() {
    const { origins = [] } = await chrome.permissions.getAll();
    return origins.map(pattern => {
      if (!pattern.endsWith('/*')) return null;
      const origin = pattern.slice(0, -2);
      return origin === parseSiteOrigin(origin) ? origin : null;
    }).filter(origin => origin && !builtInOrigins.includes(origin)).sort();
  }

  function stylesheetScope(origins) {
    return '@-moz-document ' + origins.flatMap(origin => {
      const path = origin + '/broadcast';
      return [
        `url("${path}")`,
        `url-prefix("${path}/")`,
        `url-prefix("${path}?")`,
        `url-prefix("${path}#")`
      ];
    }).join(', ') + ' {';
  }

  globalThis.LiBroadcastSites = Object.freeze({
    contentScript,
    builtInOrigins,
    parseSiteOrigin,
    permissionFor,
    broadcastMatches,
    getAdditionalOrigins,
    stylesheetScope
  });
})();
