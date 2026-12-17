(() => {
  if (globalThis.LiBroadcastContentLoaded) return;
  globalThis.LiBroadcastContentLoaded = true;

  const shared = globalThis.LiBroadcastShared;
  const root = document.documentElement;
  const broadcast = 'main.analyse.is-relay';
  const mainBoardSelector = '.analyse__board.main-board';
  const mirrorWrappers = ':scope > :is(.bc-liveboard-profile-wrap, .bc-multiboard-profile-wrap)';
  const pieceTypes = ['king', 'queen', 'rook', 'bishop', 'knight', 'pawn'];
  const renderedGames = new Map();
  const removedMirrors = new WeakSet();
  const liveboardRequests = new WeakMap();
  let settings = shared.DEFAULT_SETTINGS;
  let frame = 0;
  let initialChanges = {};
  const onBroadcastPath = () => shared.isBroadcastUrl(location);

  function element(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text) node.textContent = text;
    return node;
  }

  function playerName(name) {
    if (!name) return '';
    // A mini-board title can be nested inside the player's name.
    const walker = document.createTreeWalker(name, NodeFilter.SHOW_TEXT);
    let text = '';
    while (walker.nextNode()) {
      if (!walker.currentNode.parentElement.closest('.utitle')) text += walker.currentNode.data;
    }
    return text.trim();
  }

  function mainProfiles(game, main) {
    const chapter = Array.from(game.classList).find(name => name.startsWith('liveboard-chapter-'));
    if (!chapter) return [];
    const id = chapter.slice('liveboard-chapter-'.length);
    if (!id) return [];
    const board = main.querySelector(mainBoardSelector + '.' + CSS.escape(id));
    return board ? Array.from(board.querySelectorAll('.relay-board-player')) : [];
  }

  // Draw only images the page has already loaded. A mirror never copies a URL,
  // link, event handler or other active content from Lichess into the document.
  function displayImage(image, className) {
    const canvas = element('canvas', className);
    const scale = Math.min(1, 240 / Math.max(image.naturalWidth, image.naturalHeight));
    canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
    canvas.getContext('2d')?.drawImage(image, 0, 0, canvas.width, canvas.height);
    if (image.title) canvas.title = image.title;
    const label = image.alt || image.title;
    if (label) {
      canvas.setAttribute('role', 'img');
      canvas.setAttribute('aria-label', label);
    } else {
      canvas.setAttribute('aria-hidden', 'true');
    }
    return canvas;
  }

  function loadedImage(image) {
    return image?.complete && image.naturalWidth && image.naturalHeight ? image : null;
  }

  function exportPortraits() {
    const main = onBroadcastPath() && document.querySelector(broadcast);
    const game = main && main.querySelector('.chat-liveboard .mini-game');
    if (!game) return [];
    const chapter = Array.from(game.classList).find(name => name.startsWith('liveboard-chapter-'))?.slice('liveboard-chapter-'.length);
    if (!/^[a-zA-Z0-9]{8}$/.test(chapter || '')) return [];
    const names = Array.from(game.querySelectorAll(':scope > .mini-game__player .mini-game__user .name'), playerName);
    if (names.length !== 2 || names[0] === names[1]) return [];
    const orientation = game.querySelector('.mini-game__board .cg-wrap')?.classList;
    if (!orientation?.contains('orientation-white') && !orientation?.contains('orientation-black')) return [];
    const bottomColor = orientation.contains('orientation-white') ? 'white' : 'black';
    const portraits = [];
    for (const profile of mainProfiles(game, main)) {
      const link = profile.querySelector('a.name:is(.relay-player-white, .relay-player-black)');
      const player = link?.hash.match(/^#players\/([1-9]\d{0,14})$/)?.[1];
      const photo = loadedImage(profile.querySelector('img.relay-board-player__photo'));
      if (!photo || !player || link.origin !== location.origin) continue;
      const color = link.classList.contains('relay-player-white') ? 'white' : 'black';
      if (names[color === bottomColor ? 1 : 0] !== playerName(link)) continue;
      let source;
      try {
        source = displayImage(photo, '').toDataURL('image/png');
      } catch (error) {
        // Cross-origin portraits may be displayed but cannot be read back as pixels.
        if (error.name !== 'SecurityError' || !shared.isLichessPortraitUrl(photo.currentSrc)) continue;
        source = photo.currentSrc;
      }
      portraits.push({ chapter, player, color, source });
    }
    return portraits;
  }

  chrome.runtime.onMessage.addListener((request, sender, respond) => {
    if (request?.action === 'bc-export:portraits' && sender.id === chrome.runtime.id &&
        sender.url === chrome.runtime.getURL('popup.html')) {
      respond({ origin: location.origin, portraits: exportPortraits() });
    }
  });

  function readPlayer(row, profiles) {
    const user = row.querySelector('.mini-game__user');
    const name = playerName(user?.querySelector('.name'));
    if (!name) return null;
    const profile = profiles.find(node => playerName(node.querySelector('.name')) === name);
    const photo = settings.hideLiveboardPhoto ? null : loadedImage(profile?.querySelector('img.relay-board-player__photo'));
    const flag = settings.hideLiveboardFlag ? null : loadedImage(
      user.querySelector('img.mini-game__flag') || profile?.querySelector('img.mini-game__flag')
    );
    const clock = row.querySelector('.mini-game__clock') || profile?.querySelector('.analyse__clock');
    const material = settings.hideMaterial ? null : profile?.querySelector('.material');
    const pieces = material ? Array.from(material.querySelectorAll('mpiece'), node =>
      pieceTypes.find(type => node.classList.contains(type))
    ).filter(Boolean) : [];
    const data = {
      name,
      title: user.querySelector('.utitle')?.textContent || '',
      bot: Boolean(user.querySelector('.utitle[data-bot]')),
      result: row.querySelector('.mini-game__result, good, bad')?.textContent || '',
      pieces,
      score: material?.querySelector('score')?.textContent || '',
      clock: Boolean(clock),
      photo: photo?.currentSrc,
      flag: flag?.currentSrc,
      flagTitle: flag?.title
    };
    return { data, photo, flag, clock };
  }

  function makeProfile(player, kind, top) {
    const { data, photo, flag } = player;
    const position = top ? 'top' : 'bot';
    const wrap = element('div', `bc-${kind}-profile-wrap bc-${kind}-profile-${position}`);
    const profile = element('div', `relay-board-player relay-board-player-${position} bc-${kind}-profile`);
    const left = element('div', 'left');
    const info = element('div', 'info-split');
    const primary = element('div');
    if (photo) left.append(displayImage(photo, 'relay-board-player__photo'));
    if (data.title) {
      const title = element('span', 'utitle', data.title);
      if (data.bot) title.setAttribute('data-bot', '');
      primary.append(title);
    }
    primary.append(element('span', 'name', data.name));
    info.append(primary);
    if (flag) {
      const secondary = element('div', 'info-secondary');
      secondary.append(displayImage(flag, 'mini-game__flag'));
      info.append(secondary);
    }
    left.append(info);
    if (data.result) left.append(element('span', 'result', data.result));
    profile.append(left);
    if (data.pieces.length || data.score) {
      const material = element('div', 'material material-' + (top ? 'top' : 'bottom'));
      for (const type of new Set(data.pieces)) {
        const group = element('div');
        for (const piece of data.pieces.filter(piece => piece === type)) group.append(element('mpiece', piece));
        material.append(group);
      }
      if (data.score) material.append(element('score', '', data.score));
      profile.append(material);
    }
    // The profile already identifies the side. Lichess also uses .top for a moderator toolbar.
    const clock = data.clock ? element('div', 'analyse__clock') : null;
    if (clock) profile.append(clock);
    wrap.append(profile);
    return { wrap, profile, info, clock };
  }

  function syncFlag(profile, info, hiddenClass, hide) {
    const flag = info?.querySelector('.mini-game__flag');
    if (!flag) {
      if (profile.classList.contains(hiddenClass)) profile.classList.remove(hiddenClass);
      return;
    }
    if (!hide && profile.classList.contains(hiddenClass)) profile.classList.remove(hiddenClass);
    const name = info.querySelector('.name');
    const truncated = name && name.scrollWidth > name.clientWidth + 1;
    profile.classList.toggle(hiddenClass, Boolean(hide || truncated || info.scrollWidth > info.clientWidth + 1));
  }

  function syncProfile(view, row, player, kind, top) {
    // Clock ticks update one text node. The static player view only changes
    // when the fields it actually displays change.
    const signature = JSON.stringify(player.data);
    if (!view || view.signature !== signature) {
      view?.wrap.remove();
      view = makeProfile(player, kind, top);
      view.signature = signature;
    }
    if (view.wrap.nextElementSibling !== row) row.before(view.wrap);
    if (view.clock) {
      const text = player.clock.textContent.trim().replace(/^(\d{1,2}):(\d{2})$/, (_, m, s) => `0:${m.padStart(2, '0')}:${s}`);
      if (view.clock.textContent !== text) view.clock.textContent = text;
      view.clock.classList.toggle('active', player.clock.matches('.active, .clock--run'));
    }
    view.profile.classList.toggle('ticking', row.classList.contains('ticking'));
    syncFlag(view.profile, view.info, `bc-${kind}-auto-hide-flag`, settings.hideLiveboardFlag);
    return view;
  }

  function setGameClasses(game, kind, rows, enabled) {
    const prefix = 'bc-' + kind;
    game.classList.toggle(prefix + '-mimic', enabled);
    rows.forEach((row, i) => {
      row.classList.toggle(prefix + '-stage', enabled && i === 0);
      row.classList.toggle(prefix + '-source-bottom', enabled && i === 1);
    });
  }

  function clearGame(game, { keepClasses = false } = {}) {
    const state = renderedGames.get(game);
    if (!state) return;
    for (const view of state.views) view.wrap.remove();
    if (!keepClasses) setGameClasses(game, state.kind, state.rows, false);
    renderedGames.delete(game);
  }

  // Installed copies run in separate JS worlds. Stale mirrors stay removed,
  // but a running copy puts its own nodes back immediately before the rows.
  function restoredByOtherCopy(wraps, rows, kind) {
    if (wraps.length !== 2 || rows.length !== 2) return false;
    if (!wraps.some(wrap => removedMirrors.has(wrap))) return false;
    return wraps.every((wrap, i) => wrap.nextElementSibling === rows[i] &&
      wrap.classList.contains(`bc-${kind}-profile-${i === 0 ? 'top' : 'bot'}`));
  }

  // Return false only if another copy is managing this game's layout.
  function syncGame(game, kind, main) {
    const rows = Array.from(game.querySelectorAll(':scope > .mini-game__player'));
    let state = renderedGames.get(game);
    const foreign = Array.from(game.querySelectorAll(mirrorWrappers))
      .filter(wrap => !state?.views.some(view => view.wrap === wrap));
    if (restoredByOtherCopy(foreign, rows, kind)) {
      clearGame(game, { keepClasses: true });
      return false;
    }
    for (const wrap of foreign) {
      removedMirrors.add(wrap);
      wrap.remove();
    }
    if (state && (state.kind !== kind || state.rows.some((row, i) => row !== rows[i]))) {
      clearGame(game);
      state = undefined;
    }
    const profiles = kind === 'liveboard' ? mainProfiles(game, main) : [];
    const players = rows.map(row => readPlayer(row, profiles));
    if (rows.length !== 2 || players.some(player => !player)) {
      clearGame(game);
      setGameClasses(game, kind, rows, false);
      return true;
    }
    const views = players.map((player, i) => syncProfile(state?.views[i], rows[i], player, kind, i === 0));
    setGameClasses(game, kind, rows, true);
    renderedGames.set(game, { kind, rows, views });
    return true;
  }

  function selectLiveboard(main) {
    const panels = main.querySelectorAll(':is(:scope, :scope > .relay-tour__side) > section:is(.mchat, .mchat-mod)');
    for (const panel of panels) {
      const tab = panel.querySelector(':scope > .mchat__tabs[role="tablist"] > button.mchat__tab.liveboard[role="tab"]');
      if (!tab || tab.form || tab.matches(':disabled, [aria-disabled="true"]')) continue;
      const content = panel.querySelector(':scope > .mchat__content');
      if (settings.hideChat || !content || content.classList.contains('liveboard') ||
          tab.matches('.mchat__tab-active, [aria-selected="true"]')) {
        liveboardRequests.delete(tab);
      } else if (liveboardRequests.get(tab) !== content) {
        // Lichess mounts the board when this tab opens. Request it once per view.
        liveboardRequests.set(tab, content);
        tab.click();
        scheduleLayout();
      }
    }
  }

  function syncLayout() {
    frame = 0;
    // The observer watches Lichess redraws. Our own class and mirror updates
    // would otherwise schedule another frame even when the broadcast is idle.
    observer.disconnect();
    try {
      const main = onBroadcastPath() && document.querySelector(broadcast);
      const standalone = main && !main.querySelector(mainBoardSelector) &&
        main.querySelector('.box.relay-tour > .study__multiboard');
      root.classList.toggle('bc-multiboard-page', Boolean(standalone));
      const games = new Set();
      if (main) {
        if (initialChanges === null) selectLiveboard(main);
        const kind = standalone ? 'multiboard' : 'liveboard';
        const selector = standalone ? '.box.relay-tour > .study__multiboard .now-playing .mini-game' : '.chat-liveboard .mini-game';
        let otherCopyActive = false;
        for (const game of main.querySelectorAll(selector)) {
          games.add(game);
          if (!syncGame(game, kind, main)) otherCopyActive = true;
        }
        // Only one copy should toggle the main board's overflow classes, too.
        if (!otherCopyActive) {
          for (const profile of main.querySelectorAll(mainBoardSelector + ' .relay-board-player')) {
            syncFlag(profile, profile.querySelector('.info-split'), 'bc-mainboard-auto-hide-flag', settings.hideFlagOption);
          }
        }
      }
      for (const game of renderedGames.keys()) if (!games.has(game)) clearGame(game);
    } finally {
      if (onBroadcastPath()) observer.observe(document.body, {
        subtree: true, childList: true, characterData: true, attributes: true,
        attributeFilter: ['class', 'src', 'title', 'data-bot', 'disabled', 'aria-disabled', 'aria-selected']
      });
    }
  }

  function scheduleLayout() {
    if (!frame) frame = requestAnimationFrame(syncLayout);
  }
  const observer = new MutationObserver(scheduleLayout);

  function applySettings(values) {
    settings = shared.normalizeSettings(values);
    const inside = onBroadcastPath();
    root.classList.toggle('bc-outside-broadcast', !inside);
    for (const [key, value] of Object.entries(globalThis.LiBroadcastStyles.buildStyleVariables(settings))) {
      if (inside && value !== '') root.style.setProperty(key, value);
      else root.style.removeProperty(key);
    }
    scheduleLayout();
  }

  function updateSettings(changes) {
    if (initialChanges) Object.assign(initialChanges, changes);
    applySettings({ ...settings, ...changes });
  }

  chrome.storage.local.onChanged.addListener(changes => {
    const updates = {};
    for (const [key, change] of Object.entries(changes)) {
      if (Object.hasOwn(shared.DEFAULT_SETTINGS, key)) updates[key] = change.newValue;
    }
    if (Object.keys(updates).length) updateSettings(updates);
  });

  document.addEventListener('load', event => {
    if (event.target.matches?.('img.relay-board-player__photo, img.mini-game__flag')) scheduleLayout();
  }, true);
  window.addEventListener('resize', scheduleLayout, { passive: true });
  window.navigation?.addEventListener('currententrychange', () => applySettings(settings));

  globalThis.LiBroadcastStorage.readAppearance().then(stored => {
    applySettings({ ...stored, ...initialChanges });
  }).catch(error => {
    console.error('[LiBroadcastEditor] Could not load settings', error);
    applySettings(settings);
  }).finally(() => { initialChanges = null; });
})();
