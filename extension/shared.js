(function attachLiBroadcastShared(globalScope) {
  const LEGACY_PLAYER_ORDER_ITEMS = Object.freeze(['title', 'name', 'flag', 'rating']);
  const PLAYER_ORDER_ITEMS = Object.freeze(['titleName', 'flag', 'rating']);
  const PLAYER_ORDER_PARTS = Object.freeze({
    titleName: Object.freeze(['title', 'name']),
    flag: Object.freeze(['flag']),
    rating: Object.freeze(['rating'])
  });
  const DEFAULT_PLAYER_ORDER = PLAYER_ORDER_ITEMS.join(',');
  // The popup's panel previews need a fallback for Lichess's --c-brag.
  const LICHESS_GOLD = '#bf811d';

  const DEFAULT_SETTINGS = Object.freeze({
    hideHeader: false,
    hideChat: false,
    hideMoveTable: false,
    hideSide: false,
    moveTableCustomColors: false,
    moveTableBackground: '#212121',
    moveTableText: '#eeeeee',
    moveTableAccent: LICHESS_GOLD,
    moveTableTextScale: '100',
    boardListCustomColors: false,
    boardListBackground: '#212121',
    boardListText: '#eeeeee',
    boardListAccent: LICHESS_GOLD,
    boardListTextScale: '100',
    hideClocks: false,
    hideLiveboardClocks: false,
    hideLiveboardPhoto: true,
    hideLiveboardFlag: true,
    hideUnderboard: false,
    underboardCustomColors: false,
    underboardBackground: '#212121',
    underboardText: '#eeeeee',
    underboardAccent: LICHESS_GOLD,
    underboardTextScale: '100',
    hideEval: false,
    hideBoardCoords: false,
    boardCoordinateScale: '116',
    boardCoordinateCase: 'uppercase',
    boardCoordinateBold: true,
    boardCoordinateLightColor: '',
    boardCoordinateDarkColor: '',
    boardCoordinateOpacity: '100',
    hideBoardResizeHandle: true,
    useCustomBoardColors: true,
    boardLightColor: '#f0d9b5',
    boardDarkColor: '#b58863',
    keepBoardColorsInVariations: false,
    arrowPrimaryColor: '#15781b',
    arrowSecondaryColor: '#882020',
    arrowTertiaryColor: '#003088',
    arrowQuaternaryColor: '#e68f00',
    arrowOpacity: '100',
    engineArrowColor: '#003088',
    engineArrowOpacity: '40',
    boardRadius: '0',
    lastMoveColor: '#949494',
    lastMoveOpacity: '74',
    kingCheckColor: '#ff0000',
    hideUnknownResultMarker: false,
    promotionHoverColor: '',
    moveDestinationColor: '#14551e',
    moveDestinationOpacity: '50',
    selectedSquareColor: '#14551e',
    selectedSquareOpacity: '50',
    evalBarWidth: '30',
    evalBarRadius: '0',
    evalMarginLeft: '0',
    evalMarginRight: '30',
    showEvalTicks: true,
    evalZeroColor: '#171717',
    evalZeroOpacity: '100',
    evalZeroThickness: '5',
    hideProfileBg: false,
    useCustomProfileBgColor: true,
    profileBgColor: '#212121',
    hidePhoto: false,
    hideFlagOption: false,
    hideRatingOption: false,
    hideMaterial: true,
    customPlayerOrder: false,
    playerOrderList: DEFAULT_PLAYER_ORDER,
    playerOrderGap12: '0',
    playerOrderGap23: '6',
    playerOrderGap34: '6',
    playerInfoLayout: 'inline',
    photoRadius: '0',
    playerMargin: '0',
    playerProfileHeight: '45',
    playerProfileLeftMargin: '0',
    underboardMargin: '30',
    pageBgColor: '#161512',
    nameFont: '',
    nameFontWeight: '',
    profileItemSize: '18',
    scaleTitle: true,
    scaleName: true,
    scaleRating: true,
    scaleFlag: true,
    nameColor: '',
    nameOpacity: '100',
    titleColor: '#ffaa00',
    titleOpacity: '100',
    ratingColor: '#aaaaaa',
    ratingOpacity: '100',
    clockFont: '',
    clockFontWeight: '',
    clockRadius: '0',
    clockBorderColor: '#000000',
    clockBorderOpacity: '100',
    clockBorderWidth: '0',
    hideClockPauseIcon: false,
    clockWhiteColor: '#262421',
    clockWhiteTextOpacity: '100',
    clockWhiteBgColor: '#ffffff',
    clockWhiteBgOpacity: '100',
    clockBlackColor: '#ffffff',
    clockBlackTextOpacity: '100',
    clockBlackBgColor: '#262421',
    clockBlackBgOpacity: '100',
    useCustomLiveboardStyle: false,
    useCustomLiveboardBoardColors: false,
    liveboardBoardLightColor: '#f0d9b5',
    liveboardBoardDarkColor: '#b58863',
    liveboardPhotoRadius: '',
    liveboardBoardRadius: '',
    liveboardEvalBarRadius: '',
    liveboardClockRadius: '',
    liveboardProfileHeight: '45',
    liveboardProfileLeftMargin: '0',
    liveboardTextScale: '93',
    liveboardNameScale: '100',
    liveboardTitleScale: '100',
    liveboardScale: '82',
    liveboardFlagScale: '100',
    liveboardClockScale: '100',
    liveboardEvalBarWidth: '6',
    liveboardEvalBarGap: '4',
    liveboardNameFont: '',
    liveboardNameFontWeight: '',
    liveboardTitleFont: '',
    liveboardTitleColor: '#ffaa00',
    liveboardTitleOpacity: '100',
    liveboardClockFont: '',
    liveboardClockFontWeight: ''
  });

  // The range limits also apply to values from files and older installations.
  const ranges = {
    boardRadius: [0, 30], boardCoordinateScale: [100, 200],
    evalBarWidth: [2, 50], evalBarRadius: [0, 20], evalZeroThickness: [1, 14],
    evalMarginLeft: [0, 50], evalMarginRight: [0, 50], underboardMargin: [0, 200],
    playerProfileHeight: [45, 120], playerMargin: [0, 100], playerProfileLeftMargin: [0, 48],
    photoRadius: [0, 50], profileItemSize: [10, 60],
    playerOrderGap12: [0, 40], playerOrderGap23: [0, 40], playerOrderGap34: [0, 40],
    clockRadius: [0, 30], clockBorderWidth: [0, 10],
    liveboardProfileHeight: [45, 120], liveboardProfileLeftMargin: [0, 48],
    liveboardEvalBarWidth: [1, 12], liveboardEvalBarGap: [0, 100],
    liveboardBoardRadius: [0, 50], liveboardPhotoRadius: [0, 50],
    liveboardEvalBarRadius: [0, 50], liveboardClockRadius: [0, 50],
    liveboardScale: [55, 140], liveboardFlagScale: [60, 160],
    liveboardTextScale: [60, 180], liveboardNameScale: [60, 180],
    liveboardTitleScale: [60, 180], liveboardClockScale: [60, 180],
    moveTableTextScale: [75, 150], boardListTextScale: [75, 150], underboardTextScale: [75, 150]
  };

  const FONT_PRESETS = Object.freeze([
    Object.freeze({ label: 'Noto Sans', css: "'Noto Sans', sans-serif" }),
    Object.freeze({ label: 'Roboto', css: 'Roboto, sans-serif' }),
    Object.freeze({ label: 'System UI', css: "system-ui, -apple-system, 'Segoe UI', sans-serif" }),
    Object.freeze({ label: 'Arial', css: 'Arial, sans-serif' }),
    Object.freeze({ label: 'Verdana', css: 'Verdana, sans-serif' }),
    Object.freeze({ label: 'Trebuchet MS', css: "'Trebuchet MS', sans-serif" }),
    Object.freeze({ label: 'Tahoma', css: 'Tahoma, sans-serif' }),
    Object.freeze({ label: 'Times New Roman', css: "'Times New Roman', serif" }),
    Object.freeze({ label: 'Georgia', css: 'Georgia, serif' }),
    Object.freeze({ label: 'Courier New', css: "'Courier New', monospace" }),
    Object.freeze({ label: 'Lucida Console', css: "'Lucida Console', monospace" })
  ]);

  function stripMatchingQuotes(value) {
    const trimmed = String(value || '').trim();
    if (!trimmed) return '';

    const firstChar = trimmed[0];
    const lastChar = trimmed[trimmed.length - 1];
    if ((firstChar === '"' || firstChar === "'") && firstChar === lastChar) {
      return trimmed.slice(1, -1).trim();
    }

    return trimmed;
  }

  function parseFontFamilies(value) {
    const input = String(value || '');
    const families = [];
    let current = '';
    let quote = '';

    for (const char of input) {
      if (char === '"' || char === "'") {
        if (quote === char) {
          quote = '';
        } else if (!quote) {
          quote = char;
        }
        current += char;
        continue;
      }

      if (char === ',' && !quote) {
        const family = stripMatchingQuotes(current);
        if (family) families.push(family);
        current = '';
        continue;
      }

      current += char;
    }

    const trailingFamily = stripMatchingQuotes(current);
    if (trailingFamily) families.push(trailingFamily);
    return families;
  }

  function normalizeFontLabel(value) {
    return stripMatchingQuotes(value).replace(/\s+/g, ' ').toLowerCase();
  }

  function normalizeFontStack(value) {
    return parseFontFamilies(value)
      .map((family) => family.replace(/\s+/g, ' ').toLowerCase())
      .join(',');
  }

  const FONT_PRESET_BY_LABEL = new Map(FONT_PRESETS.map((preset) => [normalizeFontLabel(preset.label), preset]));
  const FONT_PRESET_BY_STACK = new Map(FONT_PRESETS.map((preset) => [normalizeFontStack(preset.css), preset]));

  function isFontStack(value) {
    if (typeof value !== 'string' || value.length > 256) return false;
    if (!value.trim()) return true;
    // Accept local family names and fallback lists. CSS functions, escapes and
    // declaration delimiters have no place in a font name used in an export.
    return value.split(',').every(part =>
      /^(?:[\p{L}\p{M}\p{N} ._-]+|"[\p{L}\p{M}\p{N} .'_-]+"|'[\p{L}\p{M}\p{N} ."_-]+')$/u.test(part.trim())
    );
  }

  function resolveFontSetting(value) {
    const rawValue = isFontStack(value) ? value.trim() : '';
    if (!rawValue) {
      return { label: '', css: '', families: [], preset: null };
    }

    const preset =
      FONT_PRESET_BY_LABEL.get(normalizeFontLabel(rawValue)) ||
      FONT_PRESET_BY_STACK.get(normalizeFontStack(rawValue)) ||
      null;

    if (preset) {
      return {
        label: preset.label,
        css: preset.css,
        families: parseFontFamilies(preset.css),
        preset
      };
    }

    const families = parseFontFamilies(rawValue);
    return {
      label: rawValue,
      css: rawValue,
      families,
      preset: null
    };
  }

  function resolveFontCssValue(value) {
    return resolveFontSetting(value).css;
  }

  function getPanelCssVariables(settings) {
    const color = (key) => /^#(?:[\da-f]{3,4}|[\da-f]{6}|[\da-f]{8})$/i.test(settings[key]) ? settings[key] : DEFAULT_SETTINGS[key];
    let boardBackground = 'var(--c-bg-box, #403a34)';
    if (settings.hideProfileBg) boardBackground = color('pageBgColor');
    else if (settings.useCustomProfileBgColor) boardBackground = color('profileBgColor');

    const vars = {};
    const panels = { moveTable: '--bc-move-table', boardList: '--bc-board-list', underboard: '--bc-underboard' };
    for (const [key, prefix] of Object.entries(panels)) {
      const custom = settings[key + 'CustomColors'];
      const scale = Number(settings[key + 'TextScale']) || 100;
      vars[prefix + '-bg'] = custom ? color(key + 'Background') : boardBackground;
      // An unset ink lets CSS choose a readable foreground on the panel surface.
      vars[prefix + '-ink'] = custom ? color(key + 'Text') : color('nameColor') || 'initial';
      vars[prefix + '-accent'] = custom ? color(key + 'Accent') : `var(--c-brag, ${LICHESS_GOLD})`;
      vars[prefix + '-scale'] = String(Math.min(150, Math.max(75, scale)) / 100);
    }
    return vars;
  }

  function normalizePlayerOrderList(value) {
    const normalizeOrderToken = (item) => {
      const trimmed = String(item || '').trim().toLowerCase();
      const compact = trimmed.replace(/[\s+_-]/g, '');

      if (trimmed === 'title' || trimmed === 'name') return 'titleName';
      if (trimmed === 'flag' || compact === 'flag') return 'flag';
      if (trimmed === 'rating' || compact === 'rating') return 'rating';
      if (trimmed === 'titlename' || compact === 'titlename') return 'titleName';
      return '';
    };

    const normalizedItems = String(value || '')
      .split(',')
      .map((item) => normalizeOrderToken(item))
      .filter(Boolean);

    const uniqueItems = [];
    for (const item of normalizedItems) {
      if (!uniqueItems.includes(item)) uniqueItems.push(item);
    }
    for (const item of PLAYER_ORDER_ITEMS) {
      if (!uniqueItems.includes(item)) uniqueItems.push(item);
    }
    return uniqueItems;
  }

  const legacyOrderKeys = LEGACY_PLAYER_ORDER_ITEMS.map(item =>
    'playerOrder' + item[0].toUpperCase() + item.slice(1)
  );
  const APPEARANCE_KEYS = Object.freeze([...Object.keys(DEFAULT_SETTINGS), 'boardCoordinateColor']);
  const STORAGE_KEYS = Object.freeze([...APPEARANCE_KEYS, ...legacyOrderKeys]);

  function resolvePlayerOrder(settings) {
    if (typeof settings.playerOrderList === 'string' && settings.playerOrderList.trim()) {
      return normalizePlayerOrderList(settings.playerOrderList);
    }
    const items = LEGACY_PLAYER_ORDER_ITEMS.map((item, index) => {
      const value = settings[legacyOrderKeys[index]];
      const rank = Number(value);
      return { item, rank: value != null && Number.isFinite(rank) ? rank : Infinity };
    });
    return normalizePlayerOrderList(items.sort((a, b) => a.rank - b.rank).map(entry => entry.item).join(','));
  }

  function normalizeSetting(key, value) {
    if (key === 'boardCoordinateColor') key = 'boardCoordinateLightColor';
    if (!Object.hasOwn(DEFAULT_SETTINGS, key)) return undefined;
    const fallback = DEFAULT_SETTINGS[key];
    if (typeof fallback === 'boolean') return typeof value === 'boolean' ? value : undefined;
    if (typeof value !== 'string' && typeof value !== 'number') return undefined;
    const text = String(value).trim();
    if (key === 'boardCoordinateCase') return ['', 'uppercase', 'lowercase'].includes(text) ? text : undefined;
    if (!text) return fallback === '' ? '' : undefined;

    if (key === 'playerOrderList') return normalizePlayerOrderList(text).join(',');
    if (key === 'playerInfoLayout') return ['inline', 'default'].includes(text) ? text : undefined;
    if (key.endsWith('Font')) return isFontStack(text) ? resolveFontSetting(text).label : undefined;
    if (key.endsWith('FontWeight')) return /^[1-9]00$/.test(text) ? text : undefined;
    const range = key.endsWith('Opacity') ? [0, 100] : ranges[key];
    if (range) {
      if (!/^[+-]?\d+(?:\.\d+)?$/.test(text)) return undefined;
      const number = Number(text);
      if (!Number.isFinite(number)) return undefined;
      return String(Math.min(range[1], Math.max(range[0], Math.round(number))));
    }
    if (!/^#(?:[\da-f]{3}|[\da-f]{4}|[\da-f]{6}|[\da-f]{8})$/i.test(text)) return undefined;
    if (text.length <= 5) return '#' + [...text.slice(1)].map(digit => digit + digit).join('');
    return text;
  }

  function splitCoordinateColor(input) {
    if (!Object.hasOwn(input, 'boardCoordinateColor')) return input;
    const { boardCoordinateColor, ...settings } = input;
    return {
      boardCoordinateLightColor: boardCoordinateColor,
      boardCoordinateDarkColor: boardCoordinateColor,
      ...settings
    };
  }

  function normalizeSettings(input = {}) {
    const source = splitCoordinateColor(input);
    const settings = { ...DEFAULT_SETTINGS };
    for (const key of Object.keys(settings)) {
      if (Object.hasOwn(source, key)) settings[key] = normalizeSetting(key, source[key]) ?? DEFAULT_SETTINGS[key];
    }
    settings.playerOrderList = resolvePlayerOrder(source).join(',');
    return settings;
  }

  const BROADCAST_ORIGINS = Object.freeze(['https://lichess.org', 'https://lichess.dev']);

  // Accept both window.location and a parsed URL.
  function isBroadcastUrl(url) {
    return BROADCAST_ORIGINS.includes(url.origin) &&
      (url.pathname === '/broadcast' || url.pathname.startsWith('/broadcast/'));
  }

  function isLichessPortraitUrl(value) {
    return typeof value === 'string' && value.length < 2048 &&
      /^https:\/\/image\.lichess\.(?:org|dev)\/display\?[\w%=&+./~-]+$/.test(value);
  }

  globalScope.LiBroadcastShared = Object.freeze({
    APPEARANCE_KEYS,
    BROADCAST_ORIGINS,
    DEFAULT_PLAYER_ORDER,
    DEFAULT_SETTINGS,
    FONT_PRESETS,
    LEGACY_PLAYER_ORDER_ITEMS,
    PLAYER_ORDER_ITEMS,
    PLAYER_ORDER_PARTS,
    STORAGE_KEYS,
    getPanelCssVariables,
    isBroadcastUrl,
    isFontStack,
    isLichessPortraitUrl,
    normalizeSetting,
    normalizeSettings,
    normalizeFontLabel,
    normalizeFontStack,
    normalizePlayerOrderList,
    parseFontFamilies,
    resolveFontCssValue,
    resolveFontSetting,
    resolvePlayerOrder,
    splitCoordinateColor,
    stripMatchingQuotes
  });
})(globalThis);
