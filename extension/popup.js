import { initPopupView, popupIcon } from './popup-ui.js';
import { initElementPicker } from './element-picker-popup.js';

document.addEventListener('DOMContentLoaded', () => {
  const shared = globalThis.LiBroadcastShared;
  if (!shared) {
    throw new Error('LiBroadcastShared was not loaded before popup.js.');
  }

  const {
    DEFAULT_SETTINGS,
    PLAYER_ORDER_ITEMS: ORDER_ITEMS,
    PLAYER_ORDER_PARTS: ORDER_SEQUENCE_PARTS,
    normalizeFontLabel,
    normalizePlayerOrderList,
    resolveFontSetting: resolveSharedFontSetting
  } = shared;

  const saveStatus = document.getElementById('saveStatus');
  const saveMessage = document.getElementById('saveMessage');
  const retryStorage = document.getElementById('retryStorage');
  const settingsContent = document.getElementById('settingsContent');
  const presetFeedback = document.getElementById('presetFeedback');
  const setSaveStatus = (state, message) => {
    saveStatus.dataset.state = state;
    if (saveMessage.textContent !== message) saveMessage.textContent = message;
    retryStorage.hidden = state !== 'error';
  };
  const showPresetFeedback = (message, isError = false) => {
    presetFeedback.toggleAttribute('data-error', isError);
    presetFeedback.textContent = message;
  };
  const reportBoundaryError = (boundary, error, message) => {
    console.error(`[LiBroadcastEditor] ${boundary}`, error);
    if (message) setSaveStatus('error', message);
  };

  const getRuntimeError = (fallbackMessage) => {
    if (!chrome.runtime || !chrome.runtime.lastError) return null;
    return new Error(chrome.runtime.lastError.message || fallbackMessage);
  };

  const collectSettingElements = () => {
    const expectedKeys = Object.keys(DEFAULT_SETTINGS).filter((key) => key !== 'playerOrderList');
    const mappedElements = {};
    const duplicateKeys = new Set();

    Array.from(document.querySelectorAll('[data-setting]')).forEach((element) => {
      const key = element.dataset.setting;
      if (!key || key === 'playerOrderList') return;

      if (mappedElements[key]) {
        duplicateKeys.add(key);
      }
      mappedElements[key] = element;
    });

    const missingKeys = expectedKeys.filter((key) => !mappedElements[key]);
    if (missingKeys.length || duplicateKeys.size) {
      const details = [];
      if (missingKeys.length) details.push(`missing: ${missingKeys.join(', ')}`);
      if (duplicateKeys.size) details.push(`duplicates: ${Array.from(duplicateKeys).join(', ')}`);
      throw new Error(`Popup settings markup is out of sync (${details.join('; ')})`);
    }

    return mappedElements;
  };

  const elements = collectSettingElements();
  const { refreshView, revealSettings } = initPopupView(elements, shared);

  const resetButton = document.getElementById('resetProfileSizes');
  const playerOrderList = document.getElementById('playerOrderList');
  const exportCssButton = document.getElementById('exportCssSettings');
  const importCssButton = document.getElementById('importCssSettings');
  const exportStandaloneCssButton = document.getElementById('exportStandaloneCss');
  const resetAllButton = document.getElementById('resetAllSettings');
  const importCssFileInput = document.getElementById('importCssFileInput');
  const playerInfoLayoutLockNotice = document.getElementById('playerInfoLayoutLockNotice');
  const playerOrderGapLabelElements = {
    playerOrderGap12: document.getElementById('playerOrderGap12Label'),
    playerOrderGap23: document.getElementById('playerOrderGap23Label'),
    playerOrderGap34: document.getElementById('playerOrderGap34Label')
  };
  const fontPresetElements = Object.fromEntries(
    Array.from(document.querySelectorAll('[data-font-for]'), select => [select.dataset.fontFor, select])
  );
  const STORAGE_WRITE_INTERVAL_MS = 50;

  const ORDER_LABELS = {
    titleName: 'Title + Name',
    flag: 'Flag',
    rating: 'Rating'
  };
  const LIVEBOARD_RADIUS_INHERIT_MAP = {
    liveboardPhotoRadius: 'photoRadius',
    liveboardBoardRadius: 'boardRadius',
    liveboardEvalBarRadius: 'evalBarRadius',
    liveboardClockRadius: 'clockRadius'
  };
  const ORDER_PART_LABELS = {
    title: 'Title',
    name: 'Name',
    flag: 'Flag',
    rating: 'Rating'
  };
  const FONT_WEIGHT_BY_FONT_KEY = { nameFont: 'nameFontWeight', clockFont: 'clockFontWeight' };
  const FONT_WEIGHT_SAMPLE = 'Hamburgefonsiv 0123456789';

  let draggedItem = null;
  let fontWeightMeasureRoot = null;
  const FONT_INPUT_KEYS = new Set(['nameFont', 'clockFont', 'liveboardNameFont', 'liveboardTitleFont', 'liveboardClockFont']);
  const hasInvalidFont = () => [...FONT_INPUT_KEYS].some(key => !shared.isFontStack(elements[key].value));
  const OPTIONAL_COLOR_INPUT_FALLBACKS = {
    nameColor: '#ffffff'
  };
  const GENERIC_FONT_FAMILIES = new Set([
    'serif',
    'sans-serif',
    'monospace',
    'cursive',
    'fantasy',
    'system-ui',
    'emoji',
    'math',
    'fangsong',
    'ui-serif',
    'ui-sans-serif',
    'ui-monospace',
    'ui-rounded'
  ]);
  const sanitizeOrderValue = (value) => normalizePlayerOrderList(value);

  const expandOrderValue = (value) => {
    return sanitizeOrderValue(value).flatMap((item) => ORDER_SEQUENCE_PARTS[item] || []);
  };

  const formatOrderGapLabel = (left, right) => {
    const leftLabel = ORDER_PART_LABELS[left];
    const rightLabel = ORDER_PART_LABELS[right];
    return leftLabel && rightLabel ? `${leftLabel} to ${rightLabel.toLowerCase()}` : 'Gap';
  };

  const updatePlayerOrderGapLabels = (value) => {
    const expandedOrder = expandOrderValue(value === undefined ? getOrderValue() : value);
    const gapPairs = [
      [expandedOrder[0], expandedOrder[1]],
      [expandedOrder[1], expandedOrder[2]],
      [expandedOrder[2], expandedOrder[3]]
    ];

    gapPairs.forEach(([left, right], index) => {
      const key = `playerOrderGap${index + 1}${index + 2}`;
      const label = playerOrderGapLabelElements[key];
      if (label) label.textContent = formatOrderGapLabel(left, right);
    });
  };

  const fontPresetByLabel = new Map(shared.FONT_PRESETS.map((preset) => [normalizeFontLabel(preset.label), preset]));
  const fontWeightSupportCache = new Map();

  const resolveFontSetting = (value) => {
    const resolved = resolveSharedFontSetting(value);
    if (!resolved.css) {
      return { label: '', css: '', preferredFamily: '' };
    }

    const families = resolved.families;
    const preferredFamily = families.find((family) => !GENERIC_FONT_FAMILIES.has(family.toLowerCase())) || families[0] || '';
    return {
      label: resolved.label,
      css: resolved.css,
      preferredFamily
    };
  };

  const isFontInstalled = (family) => {
    if (!family || GENERIC_FONT_FAMILIES.has(family.toLowerCase())) return true;
    if (!document.fonts || typeof document.fonts.check !== 'function') return true;

    try {
      const escapedFamily = family.replace(/["\\]/g, '\\$&');
      return document.fonts.check(`16px "${escapedFamily}"`);
    } catch (error) {
      return true;
    }
  };

  const ensureFontWeightMeasureRoot = () => {
    if (fontWeightMeasureRoot) return fontWeightMeasureRoot;
    const root = document.createElement('div');
    root.style.position = 'absolute';
    root.style.visibility = 'hidden';
    root.style.pointerEvents = 'none';
    root.style.inset = '0 auto auto -9999px';
    root.style.whiteSpace = 'pre';
    document.body.appendChild(root);
    fontWeightMeasureRoot = root;
    return fontWeightMeasureRoot;
  };

  const measureFontWeightWidth = (family, weight) => {
    const root = ensureFontWeightMeasureRoot();
    const probe = document.createElement('span');
    probe.textContent = FONT_WEIGHT_SAMPLE;
    probe.style.fontFamily = `"${family.replace(/["\\]/g, '\\$&')}", monospace`;
    probe.style.fontWeight = String(weight);
    probe.style.fontSize = '32px';
    probe.style.letterSpacing = '0';
    probe.style.lineHeight = '1';
    probe.style.fontSynthesis = 'none';
    root.appendChild(probe);
    const width = probe.getBoundingClientRect().width;
    probe.remove();
    return width;
  };

  const fontSupportsMultipleWeights = (family) => {
    if (!family) return true;
    const normalizedFamily = normalizeFontLabel(family);
    if (!normalizedFamily || GENERIC_FONT_FAMILIES.has(normalizedFamily)) return true;
    if (fontWeightSupportCache.has(normalizedFamily)) {
      return fontWeightSupportCache.get(normalizedFamily);
    }
    if (!isFontInstalled(family)) {
      fontWeightSupportCache.set(normalizedFamily, false);
      return false;
    }

    const measuredWidths = ['300', '400', '500', '700'].map((weight) => measureFontWeightWidth(family, weight));
    const supportsMultipleWeights = measuredWidths.some((width, index) =>
      measuredWidths.slice(index + 1).some((otherWidth) => Math.abs(width - otherWidth) > 0.25)
    );
    fontWeightSupportCache.set(normalizedFamily, supportsMultipleWeights);
    return supportsMultipleWeights;
  };

  const updateFontAvailabilityState = (key) => {
    const input = elements[key];
    const status = document.getElementById(key + 'Status');
    if (!input || !status) return;

    if (!shared.isFontStack(input.value)) {
      status.textContent = 'Enter a font family name or a comma-separated list of names (up to 256 characters).';
      input.classList.add('font-missing');
      return;
    }
    const resolvedFont = resolveFontSetting(input.value);
    const { css, preferredFamily } = resolvedFont;

    if (!css || !preferredFamily || isFontInstalled(preferredFamily)) {
      input.classList.remove('font-missing');
      status.textContent = '';
      return;
    }

    input.classList.add('font-missing');
    status.textContent = `${preferredFamily} is not installed on this system, so a fallback font will be used.`;
  };

  const syncFontPresetSelection = (key) => {
    const input = elements[key];
    const select = fontPresetElements[key];
    if (!input || !select) return;

    if (!shared.isFontStack(input.value)) {
      select.value = '__custom__';
      input.hidden = false;
      return;
    }
    const label = resolveFontSetting(input.value).label;
    const preset = fontPresetByLabel.get(normalizeFontLabel(label));
    select.value = preset ? preset.label : label ? '__custom__' : '';
    input.hidden = select.value !== '__custom__';
  };

  const updateFontWeightControlState = (fontKey) => {
    const weightKey = FONT_WEIGHT_BY_FONT_KEY[fontKey];
    if (!weightKey) return;
    const control = elements[weightKey];
    const status = document.getElementById(weightKey + 'Status');
    const { css, preferredFamily } = resolveFontSetting(elements[fontKey].value);
    let reason = '';
    if (css && !isFontInstalled(preferredFamily)) {
      reason = 'Install the selected font to choose a weight.';
    } else if (css && !fontSupportsMultipleWeights(preferredFamily)) {
      reason = `${preferredFamily} has a single weight on this system.`;
    }
    control.disabled = Boolean(reason);
    status.textContent = reason;
  };

  const updateFontUi = (key) => {
    updateFontAvailabilityState(key);
    updateFontWeightControlState(key);
  };

  const updateOrderButtons = () => {
    const items = Array.from(playerOrderList.children);
    items.forEach((item, index) => {
      item.querySelector('[data-move="up"]').disabled = index === 0;
      item.querySelector('[data-move="down"]').disabled = index === items.length - 1;
    });
  };

  const renderOrderList = (value) => {
    const order = sanitizeOrderValue(value);
    const fragment = document.createDocumentFragment();

    for (const item of order) {
      const li = document.createElement('li');
      li.className = 'order-item';
      li.draggable = true;
      li.dataset.orderItem = item;
      const label = document.createElement('span');
      label.textContent = ORDER_LABELS[item];
      li.append(popupIcon('grip-vertical'), label);
      for (const direction of ['up', 'down']) {
        const button = document.createElement('button');
        button.type = 'button';
        button.dataset.move = direction;
        button.setAttribute('aria-label', `Move ${ORDER_LABELS[item]} ${direction}`);
        button.append(popupIcon('arrow-' + direction));
        li.append(button);
      }
      fragment.appendChild(li);
    }

    playerOrderList.replaceChildren(fragment);
    updateOrderButtons();
    updatePlayerOrderGapLabels(order.join(','));
  };

  const getOrderValue = () => {
    const items = Array.from(playerOrderList.querySelectorAll('.order-item'));
    const values = items.map((item) => item.dataset.orderItem).filter((item) => ORDER_ITEMS.includes(item));
    return sanitizeOrderValue(values.join(',')).join(',');
  };

  const getDragAfterElement = (container, y) => {
    const draggableElements = Array.from(container.querySelectorAll('.order-item:not(.dragging)'));
    let closest = null;

    for (const element of draggableElements) {
      const box = element.getBoundingClientRect();
      const offset = y - box.top - box.height / 2;
      if (offset < 0 && (!closest || offset > closest.offset)) {
        closest = { offset, element };
      }
    }

    return closest ? closest.element : null;
  };

  const wireOrderControls = () => {
    playerOrderList.addEventListener('click', (event) => {
      const button = event.target.closest('button[data-move]');
      if (!button) return;
      const item = button.closest('.order-item');
      if (button.dataset.move === 'up') item.previousElementSibling.before(item);
      else item.nextElementSibling.after(item);
      updateOrderButtons();
      (button.disabled ? item.querySelector('button:enabled') : button).focus();
      saveSettings();
    });

    playerOrderList.addEventListener('dragstart', (event) => {
      const item = event.target.closest('.order-item');
      if (!item) return;
      draggedItem = item;
      item.classList.add('dragging');
      event.dataTransfer.effectAllowed = 'move';
      event.dataTransfer.setData('text/plain', item.dataset.orderItem || '');
    });

    playerOrderList.addEventListener('dragover', (event) => {
      event.preventDefault();
      if (!draggedItem) return;
      const afterElement = getDragAfterElement(playerOrderList, event.clientY);
      if (afterElement) {
        playerOrderList.insertBefore(draggedItem, afterElement);
      } else {
        playerOrderList.appendChild(draggedItem);
      }
    });

    playerOrderList.addEventListener('drop', (event) => {
      event.preventDefault();
    });

    playerOrderList.addEventListener('dragend', () => {
      if (draggedItem) draggedItem.classList.remove('dragging');
      draggedItem = null;
      updateOrderButtons();
      saveSettings();
    });
  };

  const syncCustomOrderLayoutLock = () => {
    const layout = elements.playerInfoLayout;
    const locked = elements.customPlayerOrder.checked;
    if (locked && !layout.disabled) {
      layout.dataset.manualValue = layout.value;
      layout.value = 'inline';
    } else if (!locked && layout.disabled) {
      layout.value = layout.dataset.manualValue;
      delete layout.dataset.manualValue;
    }
    layout.disabled = locked;
    playerInfoLayoutLockNotice.hidden = !locked;
  };

  const syncInheritedLiveboardRadiusControls = () => {
    for (const [liveboardKey, sourceKey] of Object.entries(LIVEBOARD_RADIUS_INHERIT_MAP)) {
      const liveboardControl = elements[liveboardKey];
      if (!liveboardControl) continue;

      if (liveboardControl.dataset.inherit === '0') continue;

      const sourceControl = elements[sourceKey];
      const sourceValue = sourceControl ? String(sourceControl.value || DEFAULT_SETTINGS[sourceKey] || '0') : '0';
      liveboardControl.value = sourceValue;
      liveboardControl.dataset.inherit = '1';
    }
  };

  // Positive visibility switches still read and write the original hide* keys.
  const checkboxValue = (input, value) => input.hasAttribute('data-inverted') ? !value : value;

  const collectSettingsFromUi = () => {
    const settings = {};
    for (const key in elements) {
      if (elements[key].type === 'checkbox') {
        settings[key] = checkboxValue(elements[key], elements[key].checked);
      } else if (Object.prototype.hasOwnProperty.call(OPTIONAL_COLOR_INPUT_FALLBACKS, key)) {
        settings[key] = elements[key].dataset.customized === '1' ? elements[key].value : '';
      } else if (Object.prototype.hasOwnProperty.call(LIVEBOARD_RADIUS_INHERIT_MAP, key)) {
        settings[key] = elements[key].dataset.inherit === '0' ? elements[key].value : '';
      } else if (FONT_INPUT_KEYS.has(key)) {
        settings[key] = resolveFontSetting(elements[key].value).label;
      } else {
        settings[key] = elements[key].value;
      }
    }
    if (elements.playerInfoLayout) {
      settings.playerInfoLayout = elements.playerInfoLayout.dataset.manualValue || elements.playerInfoLayout.value;
    }
    settings.playerOrderList = getOrderValue();
    return settings;
  };

  const refreshControls = (resetDrafts = false) => {
    syncCustomOrderLayoutLock();
    syncInheritedLiveboardRadiusControls();
    updatePlayerOrderGapLabels();
    for (const [key, button] of inheritButtons) {
      button.hidden = key === 'nameColor' ? elements[key].dataset.customized !== '1' : elements[key].dataset.inherit !== '0';
    }
    const settings = collectSettingsFromUi();
    refreshView(resetDrafts, settings);
    return settings;
  };

  const applySettingsToUi = (settings) => {
    delete elements.playerInfoLayout.dataset.manualValue;
    elements.playerInfoLayout.disabled = false;
    for (const key in elements) {
      if (settings[key] === undefined) continue;
      if (elements[key].type === 'checkbox') {
        elements[key].checked = checkboxValue(elements[key], Boolean(settings[key]));
      } else if (Object.prototype.hasOwnProperty.call(OPTIONAL_COLOR_INPUT_FALLBACKS, key)) {
        const value = String(settings[key] ?? '').trim();
        elements[key].value = value || OPTIONAL_COLOR_INPUT_FALLBACKS[key];
        elements[key].dataset.customized = value ? '1' : '0';
      } else if (Object.prototype.hasOwnProperty.call(LIVEBOARD_RADIUS_INHERIT_MAP, key)) {
        if (String(settings[key] ?? '').trim() === '') {
          elements[key].dataset.inherit = '1';
        } else {
          elements[key].value = String(settings[key]);
          elements[key].dataset.inherit = '0';
        }
      } else if (FONT_INPUT_KEYS.has(key)) {
        elements[key].value = resolveFontSetting(settings[key]).label;
      } else {
        elements[key].value = String(settings[key]);
      }
    }

    if (settings.playerOrderList !== undefined) {
      renderOrderList(settings.playerOrderList);
    }

    for (const key of Object.keys(fontPresetElements)) {
      syncFontPresetSelection(key);
      updateFontUi(key);
    }
    refreshControls(true);
  };

  const toCssSettingName = (key) => key.replace(/[A-Z]/g, (char) => `-${char.toLowerCase()}`);
  const fromCssSettingName = (key) => key.replace(/-([a-z])/g, (_, char) => char.toUpperCase());

  const serializeCssSettingValue = (key, value) => {
    if (typeof value === 'boolean') return value ? '1' : '0';
    if (key === 'playerOrderList') return JSON.stringify(sanitizeOrderValue(value).join(','));
    return JSON.stringify(String(value));
  };

  const parseQuotedValue = (rawValue) => {
    const value = rawValue.trim();
    if (!value) return '';

    if (value.startsWith('"')) {
      try {
        return JSON.parse(value);
      } catch (error) {
        throw new Error('Invalid quoted value in preset.');
      }
    }

    if (value.startsWith("'") && value.endsWith("'")) {
      return value.slice(1, -1).replace(/\\'/g, "'");
    }

    return value;
  };

  const parseBooleanSetting = (rawValue) => {
    const normalized = rawValue.trim().toLowerCase();
    if (['1', 'true', 'yes', 'on'].includes(normalized)) return true;
    if (['0', 'false', 'no', 'off'].includes(normalized)) return false;
    return null;
  };

  const buildCssExportText = (settings) => {
    const now = new Date();
    const lines = [
      '/* LiBroadcastEditor Settings Export */',
      `/* Generated: ${now.toISOString()} */`,
      ':root {'
    ];

    const sortedKeys = Object.keys(settings).sort();
    for (const key of sortedKeys) {
      lines.push(`  --bc-setting-${toCssSettingName(key)}: ${serializeCssSettingValue(key, settings[key])};`);
    }

    lines.push('}');
    lines.push('');
    return lines.join('\n');
  };

  const readPackagedStylesheet = async (filename) => {
    const response = await fetch(chrome.runtime.getURL(filename));
    if (!response.ok) throw new Error(`${filename} could not be loaded.`);
    const css = (await response.text()).trim();
    if (!css) throw new Error(`${filename} is empty.`);
    return css;
  };

  const getExportPortraits = async () => {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true }).catch(() => []);
    if (tab?.id === undefined) return [];
    const result = await chrome.tabs.sendMessage(tab.id, { action: 'bc-export:portraits' }, { frameId: 0 }).catch(() => []);
    if (!Array.isArray(result)) return [];
    return result.slice(0, 2).filter(p => p &&
      /^[a-zA-Z0-9]{8}$/.test(p.chapter) && /^[1-9]\d{0,14}$/.test(p.player) && ['white', 'black'].includes(p.color) &&
      typeof p.source === 'string' && (shared.isLichessPortraitUrl(p.source) || (
        p.source.length <= 384000 && /^data:image\/png;base64,[A-Za-z0-9+/]+={0,2}$/.test(p.source)
      )));
  };

  const buildStandaloneCssExportText = async (settings, generatedAt, portraits) => {
    const sheets = await Promise.all(['content.css', 'standalone.css'].map(readPackagedStylesheet));
    const appearance = shared.normalizeSettings(settings);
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
      '@-moz-document url-prefix("https://lichess.org/broadcast/") {',
      `/* Exported by LiBroadcastEditor ${chrome.runtime.getManifest().version} on ${generatedAt.toISOString()}. */`,
      '/* Install as UserCSS, or paste the entire file into the Stylus Mozilla-format importer. */',
      '/* Open Liveboard once if prompted. Mini-boards use the players and clocks supplied by Lichess. */',
      ...(portraits.length ? [`/* Current game portraits: ${portraits.length}. Linked Lichess images: ${portraits.filter(p => shared.isLichessPortraitUrl(p.source)).length}. */`] : []),
      ':root:has(main.analyse.is-relay) {',
      '  --bc-standalone-liveboard-tab: flex;',
      ...rootVarLines,
      '}',
      '',
      ...sheets,
      ...portraits.map(({ chapter, player, color, source }) => {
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
      }),
      '}',
      ''
    ];
    return lines.join('\n');
  };

  const triggerCssDownload = (filename, content) => {
    const blob = new Blob([content], { type: 'text/css;charset=utf-8' });
    const objectUrl = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = objectUrl;
    anchor.download = filename;
    anchor.style.display = 'none';
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    setTimeout(() => URL.revokeObjectURL(objectUrl), 0);
  };

  const parseCssSettings = (cssText) => {
    const parsed = {};
    const knownKeys = new Set([...Object.keys(elements), 'playerOrderList']);
    const declarationRegex = /--bc-setting-([a-z0-9-]+)\s*:\s*([^;]+);/gi;
    let match = declarationRegex.exec(cssText);

    while (match) {
      const key = fromCssSettingName(match[1]);
      const rawValue = match[2].trim();
      if (!knownKeys.has(key)) {
        match = declarationRegex.exec(cssText);
        continue;
      }

      const value = parseQuotedValue(rawValue);
      const typed = typeof DEFAULT_SETTINGS[key] === 'boolean' ? parseBooleanSetting(value) : value;
      const normalized = shared.normalizeSetting(key, typed);
      if (normalized === undefined) throw new Error(`Invalid value for ${key}. Previous settings kept.`);
      parsed[key] = normalized;

      match = declarationRegex.exec(cssText);
    }
    return parsed;
  };

  const importCssSettingsText = (cssText) => {
    const importedSettings = parseCssSettings(cssText);
    if (!Object.keys(importedSettings).length) {
      throw new Error('No LiBroadcastEditor settings found in the CSS.');
    }

    const mergedSettings = { ...collectSettingsFromUi(), ...importedSettings };
    applySettingsToUi(mergedSettings);
    saveSettings();
  };

  const handleCssImportFile = (file) => {
    if (!file) return;
    if (file.size > 128 * 1024) {
      showPresetFeedback('Preset files must be 128 KiB or smaller.', true);
      importCssFileInput.value = '';
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      try {
        importCssSettingsText(String(reader.result || ''));
        showPresetFeedback(`Imported ${file.name}.`);
      } catch (error) {
        showPresetFeedback(error.message, true);
      } finally {
        if (importCssFileInput) importCssFileInput.value = '';
      }
    };
    reader.onerror = () => {
      showPresetFeedback('The CSS file could not be read.', true);
      if (importCssFileInput) importCssFileInput.value = '';
    };
    reader.readAsText(file);
  };

  let editRevision = 0;
  let lastSubmitted = {};
  const writeRevisions = new Map();
  const failedKeys = new Set();
  let writesInFlight = 0;
  let pendingWrite = null;
  let writeTimer;

  const updateWriteStatus = () => {
    if (failedKeys.size) setSaveStatus('error', 'Could not save settings');
    else if (!pendingWrite && !writesInFlight) setSaveStatus('ready', 'Changes saved locally');
  };

  const flushStorageWrite = () => {
    if (!pendingWrite) return;
    clearTimeout(writeTimer);
    writeTimer = undefined;
    const { settings, revision } = pendingWrite;
    pendingWrite = null;
    const changes = {};
    for (const [key, value] of Object.entries(settings)) {
      if (lastSubmitted[key] === value) continue;
      changes[key] = value;
      writeRevisions.set(key, revision);
    }
    if (!Object.keys(changes).length) {
      updateWriteStatus();
      return;
    }
    Object.assign(lastSubmitted, changes);
    writesInFlight++;
    chrome.storage.local.set(changes, () => {
      writesInFlight--;
      const error = getRuntimeError('Settings could not be saved.');
      for (const key of Object.keys(changes)) {
        if (writeRevisions.get(key) !== revision) continue;
        if (error) {
          delete lastSubmitted[key];
          failedKeys.add(key);
        } else {
          failedKeys.delete(key);
        }
      }
      if (error) reportBoundaryError('storage.local.set', error);
      updateWriteStatus();
    });
  };

  const saveSettings = ({ throttle = false } = {}) => {
    if (hasInvalidFont()) {
      setSaveStatus('invalid', 'Check the custom font name');
      return;
    }
    const settings = refreshControls();
    pendingWrite = { settings, revision: ++editRevision };
    setSaveStatus('saving', 'Saving…');
    if (throttle) {
      writeTimer ??= setTimeout(flushStorageWrite, STORAGE_WRITE_INTERVAL_MS);
    } else {
      flushStorageWrite();
    }
  };
  window.addEventListener('pagehide', flushStorageWrite);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) flushStorageWrite();
  });

  const inheritButtons = new Map();
  for (const key of [...Object.keys(LIVEBOARD_RADIUS_INHERIT_MAP), 'nameColor']) {
    const input = elements[key];
    const label = input.closest('.setting-row').querySelector('.row-label');
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'text-button';
    button.textContent = key === 'nameColor' ? 'Use Lichess default' : 'Use main board radius';
    button.setAttribute('aria-label', button.textContent + ' for ' + label.textContent.trim().toLowerCase());
    button.addEventListener('click', () => {
      if (key === 'nameColor') {
        input.dataset.customized = '0';
        input.value = OPTIONAL_COLOR_INPUT_FALLBACKS.nameColor;
      } else {
        input.dataset.inherit = '1';
      }
      input.focus();
      saveSettings();
    });
    label.append(button);
    inheritButtons.set(key, button);
  }

  const loadStoredSettings = async () => {
    setSaveStatus('loading', 'Loading settings…');
    try {
      applySettingsToUi(await globalThis.LiBroadcastStorage.readAppearance());
      lastSubmitted = collectSettingsFromUi();
      setSaveStatus('ready', 'Saves in this browser profile');
      settingsContent.inert = false;
      initElementPicker(revealSettings);
    } catch (error) {
      reportBoundaryError('load-settings', error, 'Could not load saved settings');
    }
  };
  retryStorage.addEventListener('click', () => {
    if (settingsContent.inert) loadStoredSettings();
    else saveSettings();
  });
  loadStoredSettings();

  resetButton.addEventListener('click', () => {
    elements.profileItemSize.value = DEFAULT_SETTINGS.profileItemSize;
    saveSettings();
  });

  for (const [key, select] of Object.entries(fontPresetElements)) {
    const input = elements[key];
    input.maxLength = 256;
    input.addEventListener('input', () => updateFontUi(key));
    input.addEventListener('change', () => {
      syncFontPresetSelection(key);
      updateFontUi(key);
    });
    select.addEventListener('change', () => {
      if (select.value === '__custom__') {
        input.hidden = false;
        input.focus();
        input.select();
        return;
      }
      input.value = select.value;
      input.hidden = true;
      updateFontUi(key);
      saveSettings();
    });
  }

  for (const key in OPTIONAL_COLOR_INPUT_FALLBACKS) {
    const input = elements[key];
    if (!input) continue;
    const markCustomized = () => {
      input.dataset.customized = '1';
    };
    input.addEventListener('input', markCustomized);
    input.addEventListener('change', markCustomized);
  }

  for (const key in elements) {
    const input = elements[key];
    input.addEventListener('change', () => saveSettings());
    if (['text', 'number', 'range', 'color'].includes(input.type)) {
      input.addEventListener('input', () => {
        saveSettings({ throttle: true });
      });
    }
  }

  for (const liveboardKey of Object.keys(LIVEBOARD_RADIUS_INHERIT_MAP)) {
    const control = elements[liveboardKey];
    if (!control) continue;
    const markCustomized = () => {
      control.dataset.inherit = '0';
    };
    control.addEventListener('input', markCustomized, true);
    control.addEventListener('change', markCustomized, true);
  }

  if (exportCssButton) {
    exportCssButton.addEventListener('click', () => {
      const settings = collectSettingsFromUi();
      const cssText = buildCssExportText(settings);
      const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
      triggerCssDownload(`libroadcasteditor-settings-${timestamp}.css`, cssText);
      showPresetFeedback('Preset exported.');
    });
  }

  if (exportStandaloneCssButton) {
    exportStandaloneCssButton.addEventListener('click', async () => {
      if (hasInvalidFont()) {
        showPresetFeedback('Correct the custom font name before exporting.', true);
        return;
      }
      exportStandaloneCssButton.disabled = true;
      try {
        const settings = collectSettingsFromUi();
        const generatedAt = new Date();
        const portraits = settings.hideLiveboardPhoto ? [] : await getExportPortraits();
        const cssText = await buildStandaloneCssExportText(settings, generatedAt, portraits);
        const timestamp = generatedAt.toISOString().replace(/[:.]/g, '-');
        const version = chrome.runtime.getManifest().version;
        triggerCssDownload(`libroadcasteditor-${version}-standalone-${timestamp}.user.css`, cssText);
        let feedback = `Stylesheet exported with LiBroadcastEditor ${version}.`;
        if (!settings.hideLiveboardPhoto) {
          feedback += portraits.length ? ` Game portraits included: ${portraits.length}.` : ' No identified Liveboard portraits available on the active tab.';
          if (portraits.some(p => shared.isLichessPortraitUrl(p.source))) feedback += ' Includes Lichess image links.';
        }
        showPresetFeedback(feedback);
      } catch (error) {
        showPresetFeedback(`Stylesheet export failed. ${error.message}`, true);
      } finally {
        exportStandaloneCssButton.disabled = false;
      }
    });
  }

  if (importCssButton && importCssFileInput) {
    importCssButton.addEventListener('click', () => importCssFileInput.click());
    importCssFileInput.addEventListener('change', (event) => {
      const file = event.target.files && event.target.files[0];
      handleCssImportFile(file);
    });
  }

  const resetDialog = document.getElementById('resetDialog');
  resetAllButton.addEventListener('click', () => {
    resetDialog.returnValue = 'cancel';
    resetDialog.showModal();
  });
  resetDialog.addEventListener('close', () => {
    if (resetDialog.returnValue !== 'reset') return;
    applySettingsToUi(DEFAULT_SETTINGS);
    saveSettings();
    showPresetFeedback('Default settings restored.');
  });

  if (document.fonts?.ready) {
    document.fonts.ready.then(() => Object.keys(fontPresetElements).forEach(updateFontUi));
  }

  wireOrderControls();
});
