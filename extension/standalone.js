const shared = globalThis.LiBroadcastShared;
const origins = shared.BROADCAST_ORIGINS;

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

async function readPackagedStylesheet(filename) {
  const response = await fetch(chrome.runtime.getURL(filename));
  if (!response.ok) throw new Error(`${filename} could not be loaded.`);
  const css = (await response.text()).trim();
  if (!css) throw new Error(`${filename} is empty.`);
  return css;
}

async function getExportPortraits() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true }).catch(() => []);
  if (tab?.id === undefined) return null;
  const result = await chrome.tabs.sendMessage(tab.id, { action: 'bc-export:portraits' }, { frameId: 0 }).catch(() => null);
  if (!Array.isArray(result?.portraits)) return null;
  const portraits = result.portraits.slice(0, 2).filter(p => p &&
    /^[a-zA-Z0-9]{8}$/.test(p.chapter) && /^[1-9]\d{0,14}$/.test(p.player) && ['white', 'black'].includes(p.color) &&
    typeof p.source === 'string' && (shared.isLichessPortraitUrl(p.source) || (
      p.source.length <= 384000 && /^data:image\/png;base64,[A-Za-z0-9+/]+={0,2}$/.test(p.source)
    )));
  return { origin: result.origin, portraits };
}

function portraitRules({ chapter, player, color, source }) {
  const opposite = color === 'white' ? 'black' : 'white';
  const board = `.analyse__board.main-board[class~="${chapter}"]`;
  const link = `a.name.relay-player-${color}[href$="#players/${player}"]`;
  // A linked portrait is reused only while that same source is present on the main board.
  const identity = shared.isLichessPortraitUrl(source)
    ? `img.relay-board-player__photo:is([src="${source}"], [src="${source.slice(6)}"], [srcset*="${source}"]) ~ .info-split ${link}`
    : link;
  return [
    `main.analyse.is-relay:has(${board} .relay-board-player ${identity}) :is(.mchat, .mchat-mod) .chat-liveboard .mini-game.liveboard-chapter-${chapter} {`,
    `  &:has(.mini-game__board .cg-wrap.orientation-${color}) > :nth-child(2 of .mini-game__player),`,
    `  &:has(.mini-game__board .cg-wrap.orientation-${opposite}) > :nth-child(1 of .mini-game__player) {`,
    '    --bc-portrait-content: "";',
    `    --bc-portrait-image: url("${source}");`,
    '  }',
    '}',
  ].join('\n');
}

export async function buildStandaloneCssExport(settings, generatedAt) {
  const appearance = shared.normalizeSettings(settings);
  const [content, standalone, game] = await Promise.all([
    readPackagedStylesheet('content.css'),
    readPackagedStylesheet('standalone.css'),
    appearance.hideLiveboardPhoto ? null : getExportPortraits()
  ]);
  const portraits = origins.includes(game?.origin) ? game.portraits : [];
  const vars = globalThis.LiBroadcastStyles.buildStyleVariables(appearance);
  // Lichess nests the title inside the name in native mini-board rows.
  // Give it an independent size so the name scale only affects the name.
  if (appearance.scaleTitle) vars['--bc-native-title-size'] = vars['--bc-title-size'].replace(/em$/, 'rem');
  const rootVarLines = Object.keys(vars)
    .filter(key => vars[key] !== '')
    .sort()
    .map((key) => `  ${key}: ${vars[key]};`);

  const lines = [
    '/* ==UserStyle==',
    '@name         LiBroadcastEditor Broadcast Layout',
    '@namespace    https://github.com/d1minik/LiBroadcastEditor',
    `@version      1.0.${generatedAt.getTime()}`,
    '@author       Dominik Töpfer',
    '@license      All rights reserved',
    '@description  Local presentation of Lichess broadcast boards and player rows.',
    '==/UserStyle== */',
    stylesheetScope(origins),
    `/* Exported by LiBroadcastEditor ${chrome.runtime.getManifest().version} on ${generatedAt.toISOString()}. */`,
    '/* Install as UserCSS, or paste the entire file into the Stylus Mozilla-format importer. */',
    '/* Open Liveboard once if prompted. Mini-boards use the players and clocks supplied by Lichess. */',
    ...(portraits.length ? [`/* Current game portraits: ${portraits.length}. Linked Lichess images: ${portraits.filter(p => shared.isLichessPortraitUrl(p.source)).length}. */`] : []),
    ':root:has(main.analyse.is-relay) {',
    '  --bc-standalone-liveboard-tab: flex;',
    ...rootVarLines,
    '}',
    '',
    content,
    standalone,
    '}',
  ];
  // Chapter and player identifiers may also exist on a different broadcast host.
  if (portraits.length) {
    lines.push('', stylesheetScope([game.origin]), ...portraits.map(portraitRules), '}');
  }
  return { cssText: lines.join('\n') + '\n', portraits };
}
