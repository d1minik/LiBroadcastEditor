export function popupIcon(name) {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  const use = document.createElementNS(ns, 'use');
  svg.setAttribute('class', 'icon');
  svg.setAttribute('aria-hidden', 'true');
  use.setAttribute('href', 'popup-icons.svg#' + name);
  svg.append(use);
  return svg;
}

function initNavigation(elements) {
  const tablist = document.getElementById('sectionTabs');
  const tabs = [...tablist.querySelectorAll('[role="tab"]')];
  const panels = [...document.querySelectorAll('[role="tabpanel"]')];
  const content = document.getElementById('settingsContent');
  const search = document.getElementById('settingSearch');
  const searchPanel = document.getElementById('searchPanel');
  const results = document.getElementById('searchResults');
  const count = document.getElementById('searchCount');
  const clear = document.getElementById('clearSearch');
  const narrow = matchMedia('(max-width: 460px)');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const syncOrientation = () => tablist.setAttribute('aria-orientation', narrow.matches ? 'horizontal' : 'vertical');
  narrow.addEventListener('change', syncOrientation);
  reducedMotion.addEventListener('change', () => {
    for (const panel of panels) delete panel.dataset.tabEnter;
  });
  syncOrientation();

  const stored = localStorage.getItem('bcPopupActiveTab');
  let active = tabs.some(tab => tab.dataset.tabTarget === stored) ? stored : tabs[0].dataset.tabTarget;
  let highlighted;
  let searchHint;
  let pickedGroup;
  const scrollPositions = new Map();

  function clearHighlight() {
    highlighted?.classList.remove('search-target');
    searchHint?.remove();
    highlighted = null;
    searchHint = null;
  }

  function clearPickedGroup() {
    pickedGroup?.classList.remove('picker-target');
    pickedGroup = null;
  }

  function updateTabIndicator(tab, slide = false) {
    tablist.toggleAttribute('data-slide-indicator', slide && tablist.hasAttribute('data-tab-indicator'));
    tablist.toggleAttribute('data-tab-indicator', Boolean(tab));
    if (!tab) return;

    const list = tablist.getBoundingClientRect();
    const target = tab.getBoundingClientRect();
    tablist.style.setProperty('--indicator-position', `${target.left - list.left}px ${target.top - list.top}px`);
    tablist.style.setProperty('--indicator-width', `${target.width}px`);
    tablist.style.setProperty('--indicator-height', `${target.height}px`);
  }

  new ResizeObserver(() => updateTabIndicator(tablist.querySelector('[aria-selected="true"]'))).observe(tablist);

  function showSection(id, direction = 0) {
    if (searchPanel.hidden) scrollPositions.set(active, content.scrollTop);
    clearHighlight();
    if (active !== id) clearPickedGroup();
    active = id;
    search.value = '';
    clear.hidden = true;
    searchPanel.hidden = true;
    const activeTab = tabs.find(tab => tab.dataset.tabTarget === id);
    for (const tab of tabs) {
      const selected = tab === activeTab;
      tab.setAttribute('aria-selected', String(selected));
      tab.tabIndex = selected ? 0 : -1;
    }
    updateTabIndicator(activeTab, direction !== 0);
    for (const panel of panels) {
      panel.hidden = panel.dataset.tabPanel !== id;
      if (panel.hidden || !direction) delete panel.dataset.tabEnter;
      else panel.dataset.tabEnter = direction > 0 ? 'forward' : 'backward';
    }
    content.scrollTop = scrollPositions.get(id) || 0;
    localStorage.setItem('bcPopupActiveTab', id);
  }

  function activateTab(tab) {
    const currentIndex = tabs.findIndex(item => item.dataset.tabTarget === active);
    const direction = reducedMotion.matches ? 0 : tabs.indexOf(tab) - currentIndex;
    showSection(tab.dataset.tabTarget, direction);
  }

  showSection(active);
  tabs.forEach(tab => tab.addEventListener('click', () => activateTab(tab)));
  tablist.addEventListener('keydown', event => {
    const index = tabs.indexOf(event.target);
    if (index < 0) return;
    const next = narrow.matches ? 'ArrowRight' : 'ArrowDown';
    const previous = narrow.matches ? 'ArrowLeft' : 'ArrowUp';
    const destinations = { [next]: (index + 1) % tabs.length, [previous]: (index + tabs.length - 1) % tabs.length, Home: 0, End: tabs.length - 1 };
    if (!(event.key in destinations)) return;
    event.preventDefault();
    const tab = tabs[destinations[event.key]];
    activateTab(tab);
    tab.focus();
  });

  const entries = panels.flatMap(panel => {
    const section = panel.querySelector('h2').textContent;
    return [...panel.querySelectorAll('.setting-row, [data-search-label]')].map(row => {
      const heading = row.closest('.settings-group')?.querySelector('h3, summary');
      const group = (heading?.querySelector('.group-name') || heading)?.textContent.trim();
      const keyWords = [...row.querySelectorAll('[data-setting]')]
        .map(field => field.id.replace(/([a-z])([A-Z])/g, '$1 $2')).join(' ');
      return {
        row, panel, path: [section, group].filter(Boolean).join(' / '),
        label: () => row.dataset.searchLabel || row.querySelector('.row-label label, .field-label').textContent,
        terms: [keyWords, row.dataset.keywords, row.querySelector('.row-label small')?.textContent].filter(Boolean).join(' ')
      };
    });
  });

  function goToResult(entry, words) {
    showSection(entry.panel.dataset.tabPanel);
    let row = entry.row;
    const missing = [];
    let dependency = row.closest('[data-requires][hidden]');
    while (dependency) {
      row = elements[dependency.dataset.requires].closest('.setting-row');
      missing.unshift(row.querySelector('label').textContent);
      dependency = row.closest('[data-requires][hidden]');
    }
    if (missing.length) {
      searchHint = document.createElement('small');
      searchHint.className = 'field-status';
      searchHint.textContent = 'Turn on ' + missing.join(' and ') + ' to edit “' + entry.label() + '”.';
      row.append(searchHint);
    }
    const group = row.closest('details');
    if (group) group.open = true;
    row.classList.add('search-target');
    highlighted = row;
    const wants = term => words.some(word => word.length >= 3 && term.startsWith(word));
    let control;
    if (wants('opacity')) control = row.querySelector('.color-opacity input[type="range"]');
    if (wants('bold') || wants('weight')) control = row.querySelector('#boardCoordinateBold');
    control ??= row.matches('button') ? row : row.querySelector('select, input, ol, button[data-setting]');
    if (control.disabled) row.tabIndex = -1;
    (control.disabled ? row : control).focus({ preventScroll: true });
    row.scrollIntoView({ block: 'nearest' });
  }

  function updateSearch() {
    const normalize = text => text.toLowerCase().replaceAll('colour', 'color').replaceAll('transparency', 'opacity');
    const query = normalize(search.value.trim());
    clear.hidden = !search.value;
    if (!query) {
      showSection(active);
      return;
    }
    if (searchPanel.hidden) scrollPositions.set(active, content.scrollTop);
    clearHighlight();
    clearPickedGroup();
    for (const panel of panels) panel.hidden = true;
    for (const tab of tabs) tab.setAttribute('aria-selected', 'false');
    updateTabIndicator(null);
    searchPanel.hidden = false;
    const words = query.split(/\s+/);
    const matches = [];
    for (const entry of entries) {
      const label = normalize(entry.label());
      const direct = normalize(label + ' ' + entry.terms);
      const text = direct + ' ' + normalize(entry.path);
      if (!words.every(word => text.includes(word))) continue;
      let rank = 3;
      if (label === query) rank = 0;
      else if (words.every(word => label.includes(word))) rank = 1;
      else if (words.every(word => direct.includes(word))) rank = 2;
      matches.push({ entry, rank });
    }
    matches.sort((a, b) => a.rank - b.rank);
    const fragment = document.createDocumentFragment();
    for (const { entry } of matches) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'search-result';
      const body = document.createElement('span');
      const label = document.createElement('strong');
      const path = document.createElement('small');
      label.textContent = entry.label();
      path.textContent = entry.path;
      body.append(label, path);
      button.append(body, popupIcon('arrow-right'));
      button.addEventListener('click', () => goToResult(entry, words));
      fragment.append(button);
    }
    results.replaceChildren(fragment);
    count.textContent = matches.length
      ? matches.length + (matches.length === 1 ? ' match' : ' matches')
      : 'No matching settings. Try a term like “clock” or “color”.';
    content.scrollTop = 0;
  }

  search.addEventListener('input', updateSearch);
  clear.addEventListener('click', () => { showSection(active); search.focus(); });
  search.addEventListener('keydown', event => {
    if (event.key === 'ArrowDown' || event.key === 'Enter') {
      const first = results.querySelector('button');
      if (!first || searchPanel.hidden) return;
      event.preventDefault();
      if (event.key === 'Enter') first.click();
      else first.focus();
    }
  });
  results.addEventListener('keydown', event => {
    const button = event.target.closest('.search-result');
    if (!button) return;
    const destinations = {
      ArrowUp: button.previousElementSibling || search,
      ArrowDown: button.nextElementSibling || button,
      Home: results.firstElementChild,
      End: results.lastElementChild
    };
    if (destinations[event.key]) {
      event.preventDefault();
      destinations[event.key].focus();
    }
  });
  document.addEventListener('keydown', event => {
    if (event.altKey || event.ctrlKey || event.metaKey || document.querySelector('dialog[open]')) return;
    if (event.key === 'Escape' && !searchPanel.hidden) {
      event.preventDefault();
      showSection(active);
      search.focus();
    } else if (event.key === '/' && !event.target.matches('input[type="text"], input[type="number"], input[type="search"], select')) {
      event.preventDefault();
      search.focus();
    }
  });
  content.addEventListener('input', clearHighlight);
  content.addEventListener('focusin', event => {
    if (highlighted && !highlighted.contains(event.target)) clearHighlight();
  });

  return function revealSettings(ids) {
    const groups = ids
      .map(id => document.getElementById(id)?.closest('.settings-group'))
      .filter(Boolean);
    const [group] = groups;
    if (!group) return;

    showSection(group.closest('[data-tab-panel]').dataset.tabPanel);
    clearPickedGroup();
    for (const related of groups) {
      if (related.matches('details')) related.open = true;
    }

    pickedGroup = group;
    group.classList.add('picker-target');
    const heading = group.querySelector('summary, h3');
    if (heading.matches('h3')) heading.tabIndex = -1;
    heading.focus({ preventScroll: true });
    group.scrollIntoView({ block: 'start' });
  };
}

// Keep the range and color picker as the source of truth for saved settings and presets.
function initValueControl(input) {
  const isRange = input.type === 'range';
  const unit = input.dataset.unit;
  const row = input.closest('.setting-row');
  const label = input.labels[0];
  const wrapper = document.createElement('span');
  const field = document.createElement('label');
  const editor = document.createElement('input');
  const error = document.createElement('small');
  wrapper.className = isRange ? 'range-control' : 'color-control';
  field.className = 'exact-field';
  editor.id = input.id + 'Exact';
  field.htmlFor = editor.id;
  editor.className = 'exact-input';
  editor.autocomplete = 'off';
  editor.setAttribute('aria-describedby', 'exactEntryHint');
  const valueKind = isRange ? (unit === '%' ? 'percent' : 'pixels') : 'hex color';
  error.id = editor.id + 'Error';
  error.className = 'field-status value-error';
  error.setAttribute('aria-live', 'polite');

  input.before(wrapper);
  if (isRange) {
    editor.type = 'number';
    editor.inputMode = 'numeric';
    editor.min = input.min;
    editor.max = input.max;
    editor.step = input.step || '1';
    const suffix = document.createElement('span');
    suffix.textContent = unit;
    suffix.setAttribute('aria-hidden', 'true');
    field.append(editor, suffix);
    wrapper.append(input, field);
  } else {
    editor.type = 'text';
    editor.spellcheck = false;
    const swatch = document.createElement('span');
    swatch.className = 'color-swatch';
    swatch.append(input);
    field.append(editor);
    wrapper.append(swatch, field);
  }
  row.append(error);

  const displayed = () => {
    if (isRange) return input.value;
    return input.dataset.customized === '0' ? '' : input.value.toUpperCase();
  };
  function clearError() {
    editor.removeAttribute('aria-invalid');
    editor.setAttribute('aria-describedby', 'exactEntryHint');
    if (error.textContent) error.textContent = '';
  }
  function refresh(resetDrafts) {
    if (resetDrafts) {
      editor.removeAttribute('data-draft');
      clearError();
    }
    if (!editor.hasAttribute('data-draft') && editor.value !== displayed()) editor.value = displayed();
    // The spacing labels also follow changes to the player item order.
    const name = (input.getAttribute('aria-label') || label.textContent) + ', ' + valueKind;
    if (editor.getAttribute('aria-label') !== name) editor.setAttribute('aria-label', name);
    if (isRange) {
      input.setAttribute('aria-valuetext', input.value + (unit === '%' ? '%' : ' ' + unit));
      const fill = (input.valueAsNumber - Number(input.min)) / (Number(input.max) - Number(input.min));
      input.style.setProperty('--fill', (fill * 100) + '%');
    } else {
      wrapper.style.setProperty('--swatch', input.value);
      editor.placeholder = input.dataset.customized === '0' ? 'Default' : '#RRGGBB';
    }
  }
  function commit(leaving = false) {
    if (!editor.hasAttribute('data-draft')) return;
    let value = editor.value.trim();
    if (isRange) {
      if (!editor.validity.valid) value = '';
    } else {
      value = value.replace(/^#/, '');
      if (/^[a-f\d]{3}$/i.test(value)) value = [...value].map(c => c + c).join('');
      value = /^[a-f\d]{6}$/i.test(value) ? '#' + value : '';
    }
    if (!value) {
      editor.setAttribute('aria-describedby', error.id + ' exactEntryHint');
      const hint = isRange
        ? `Enter a whole number from ${input.min} to ${input.max} ${unit}.`
        : 'Enter a 3- or 6-digit hex color.';
      if (leaving) {
        editor.removeAttribute('data-draft');
        editor.value = displayed();
        editor.removeAttribute('aria-invalid');
        error.textContent = hint + ' Previous value kept.';
      } else {
        editor.setAttribute('aria-invalid', 'true');
        error.textContent = hint;
      }
      return;
    }
    editor.removeAttribute('data-draft');
    clearError();
    input.value = value;
    input.dispatchEvent(new Event('change', { bubbles: true }));
  }
  editor.addEventListener('input', () => { editor.setAttribute('data-draft', ''); clearError(); });
  editor.addEventListener('blur', () => commit(true));
  editor.addEventListener('keydown', event => {
    if (event.key === 'Enter') {
      event.preventDefault();
      commit();
      if (!editor.hasAttribute('data-draft')) editor.select();
    } else if (event.key === 'Escape' && (editor.hasAttribute('data-draft') || error.textContent)) {
      event.preventDefault();
      event.stopPropagation();
      refresh(true);
      editor.select();
    }
  });
  input.addEventListener('input', () => refresh(true));
  input.addEventListener('change', () => refresh(true));
  input.addEventListener('focus', clearError);
  return { refresh, commit };
}

export function initPopupView(elements, shared) {
  for (const select of document.querySelectorAll('[data-font-for]')) {
    const inherit = select.dataset.fontFor.startsWith('liveboard') ? 'Use main board font' : 'Lichess default';
    select.add(new Option(inherit, ''));
    for (const font of shared.FONT_PRESETS) select.add(new Option(font.label, font.label));
    select.add(new Option('Custom font…', '__custom__'));
  }
  for (const select of document.querySelectorAll('[data-font-weight]')) {
    select.add(new Option('Default', ''));
    ['Thin', 'Extra light', 'Light', 'Regular', 'Medium', 'Semibold', 'Bold', 'Extra bold', 'Black'].forEach((name, i) => {
      const weight = String((i + 1) * 100);
      select.add(new Option(weight + ' · ' + name, weight));
    });
  }

  const values = Array.from(document.querySelectorAll('.setting-row input:is([type="color"], [type="range"])'), initValueControl);
  const commitDrafts = () => values.forEach(control => control.commit(true));
  window.addEventListener('pagehide', commitDrafts);
  document.addEventListener('visibilitychange', () => { if (document.hidden) commitDrafts(); });
  const dependentGroups = [...document.querySelectorAll('[data-requires]')];
  const palettes = [...document.querySelectorAll('.palette-sample')];
  const clocks = [...document.querySelectorAll('[data-clock-sample]')];
  const panelsSection = document.getElementById('panel-lists');
  const clockColor = (key, opacityKey) =>
    `color-mix(in srgb, ${elements[key].value} ${elements[opacityKey].value}%, transparent)`;
  const preview = document.querySelector('.mini-page');
  const parts = [...preview.querySelectorAll('[data-preview]')];
  for (const part of parts) {
    const row = elements[part.dataset.preview].closest('.setting-row');
    const highlight = () => part.classList.toggle('is-highlighted', row.matches(':hover, :focus-within'));
    for (const event of ['pointerenter', 'pointerleave', 'focusin', 'focusout']) {
      row.addEventListener(event, highlight);
    }
  }
  const revealSettings = initNavigation(elements);

  function refreshView(resetDrafts, settings) {
    for (const control of values) control.refresh(resetDrafts);
    for (const [property, value] of Object.entries(shared.getPanelCssVariables(settings))) {
      panelsSection.style.setProperty(property, value);
    }
    panelsSection.style.setProperty('--sample-radius', settings.boardRadius + 'px');
    panelsSection.style.setProperty('--sample-player-font', shared.resolveFontCssValue(settings.nameFont));
    for (const sample of palettes) {
      const prefix = sample.dataset.palette;
      sample.style.setProperty('--light-square', elements[prefix + 'LightColor'].value);
      sample.style.setProperty('--dark-square', elements[prefix + 'DarkColor'].value);
    }
    for (const clock of clocks) {
      const prefix = 'clock' + clock.dataset.clockSample;
      clock.style.color = clockColor(prefix + 'Color', prefix + 'TextOpacity');
      clock.style.backgroundColor = clockColor(prefix + 'BgColor', prefix + 'BgOpacity');
      clock.style.borderRadius = elements.clockRadius.value + 'px';
      clock.style.setProperty('--clock-outline', clockColor('clockBorderColor', 'clockBorderOpacity'));
      clock.style.setProperty('--clock-line', elements.clockBorderWidth.value + 'px');
      clock.style.fontFamily = shared.resolveFontCssValue(elements.clockFont.value);
      clock.style.fontWeight = elements.clockFontWeight.value;
    }
    for (const group of dependentGroups) group.hidden = !elements[group.dataset.requires].checked;
    for (const part of parts) part.hidden = !elements[part.dataset.preview].checked;
    preview.style.setProperty('--preview-bg', elements.pageBgColor.value);
    const custom = elements.useCustomBoardColors.checked;
    preview.style.setProperty('--preview-light', custom ? elements.boardLightColor.value : '#bab5ac');
    preview.style.setProperty('--preview-dark', custom ? elements.boardDarkColor.value : '#7a756e');
  }

  return { refreshView, revealSettings };
}
