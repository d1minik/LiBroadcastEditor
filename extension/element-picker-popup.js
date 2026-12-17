const routes = {
  name: ['nameFontPreset', 'nameColor', 'playerInfoLayout'],
  title: ['titleColor', 'scaleTitle', 'playerInfoLayout'],
  flag: ['hideFlagOption', 'scaleFlag', 'playerInfoLayout'],
  rating: ['hideRatingOption', 'ratingColor', 'scaleRating'],
  photo: ['hidePhoto', 'photoRadius'],
  material: ['hideMaterial'],
  player: ['playerProfileHeight', 'playerInfoLayout', 'nameFontPreset'],
  whiteClock: ['clockWhiteColor', 'clockBorderWidth'],
  blackClock: ['clockBlackColor', 'clockBorderWidth'],
  board: ['useCustomBoardColors', 'hideBoardCoords', 'lastMoveColor', 'arrowOpacity'],
  eval: ['evalBarWidth'],
  header: ['hideHeader'],
  games: ['boardListTextScale'],
  sidebar: ['hideSide'],
  liveboard: ['hideChat'],
  moves: ['moveTableTextScale'],
  underboard: ['underboardTextScale'],
  background: ['pageBgColor'],
  liveGame: ['liveboardProfileHeight'],
  livePlayer: ['liveboardNameFontPreset'],
  liveFlag: ['hideLiveboardFlag'],
  livePhoto: ['hideLiveboardPhoto', 'liveboardPhotoRadius'],
  liveClock: ['liveboardClockScale', 'liveboardClockRadius'],
  liveBoard: ['useCustomLiveboardBoardColors', 'liveboardBoardRadius'],
  liveEval: ['liveboardEvalBarWidth', 'liveboardEvalBarRadius']
};

export async function initElementPicker(revealSettings) {
  const button = document.getElementById('pickElement');
  const status = document.getElementById('pickerStatus');
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true }).catch(() => []);

  if (tab?.id !== undefined) {
    const selection = await chrome.tabs.sendMessage(tab.id, { action: 'bc-picker:take' }, { frameId: 0 }).catch(() => null);
    if (selection && Object.hasOwn(routes, selection.key)) revealSettings(routes[selection.key]);
  }

  button.disabled = false;
  button.addEventListener('click', async () => {
    button.disabled = true;
    status.textContent = '';
    if (tab?.id !== undefined) {
      try {
        const response = await chrome.tabs.sendMessage(tab.id, { action: 'bc-picker:start' }, { frameId: 0 });
        if (response?.ok) {
          window.close();
          return;
        }
        status.textContent = 'Open a broadcast round to pick an element.';
      } catch {
        status.textContent = 'Open a Lichess broadcast round, or reload the round and try again.';
      }
    } else {
      status.textContent = 'Open a Lichess broadcast to pick an element.';
    }
    button.disabled = false;
    button.focus();
  });
}
