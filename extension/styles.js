(function attachBroadcastStyles(shared) {
  function colorWithOpacity(hex, percent) {
    const channels = [1, 3, 5].map(index => parseInt(hex.slice(index, index + 2), 16));
    return `rgba(${channels.join(', ')}, ${percent / 100})`;
  }

  // Both entry points consume settings validated by LiBroadcastShared.
  function buildStyleVariables(s) {
    const vars = shared.getPanelCssVariables(s);
    const em = Number(s.profileItemSize) / 14;
    const px = value => value === '' ? '' : value + 'px';
    const usesCustomValue = key => s[key].toLowerCase() !== shared.DEFAULT_SETTINGS[key];
    const customMoveDestination = usesCustomValue('moveDestinationColor') || usesCustomValue('moveDestinationOpacity');
    const customSelectedSquare = usesCustomValue('selectedSquareColor') || usesCustomValue('selectedSquareOpacity');
    const moveOpacity = Number(s.moveDestinationOpacity);
    // Lichess uses 30% for capture rings and hover fills at 50% dot opacity.
    // Keep that midpoint and let the slider reach 0% and 100% for all three.
    const moveRingOpacity = moveOpacity - 0.4 * Math.min(moveOpacity, 100 - moveOpacity);
    const leftPadding = (hidden, value) => px(hidden && Number(value) === 0 ? 12 : value);
    const shift = Number(s.evalBarWidth) - Number(shared.DEFAULT_SETTINGS.evalBarWidth)
      + Number(s.evalMarginLeft) + Number(s.evalMarginRight);
    Object.assign(vars, {
      '--bc-page-bg': s.pageBgColor,
      '--bc-hide-top-menu': s.hideHeader ? 'true' : '',
      '--bc-custom-board': s.useCustomBoardColors ? 'true' : '',
      '--bc-custom-mini-board': s.useCustomBoardColors || s.useCustomLiveboardBoardColors ? 'true' : '',
      '--bc-hide-profile-bg': s.hideProfileBg ? 'true' : '',
      '--bc-layout-inline': s.customPlayerOrder || s.playerInfoLayout === 'inline' ? 'true' : '',
      '--bc-custom-order': s.customPlayerOrder ? 'true' : '',
      '--bc-display-liveboard': s.hideChat ? 'none' : '',
      '--bc-display-move-table': s.hideMoveTable ? 'none' : '',
      '--bc-display-side': s.hideSide ? 'none' : '',
      '--bc-display-main-clocks': s.hideClocks ? 'none' : 'flex',
      '--bc-display-liveboard-clocks': s.hideLiveboardClocks ? 'none' : 'flex',
      '--bc-display-liveboard-photo': s.hideLiveboardPhoto ? 'none' : 'block',
      '--bc-display-liveboard-flag': s.hideLiveboardFlag ? 'none' : 'inline-block',
      '--bc-display-underboard': s.hideUnderboard ? 'none' : '',
      '--bc-display-eval': s.hideEval ? 'none' : '',
      '--bc-display-board-coords': s.hideBoardCoords ? 'none' : 'flex',
      '--bc-display-board-resize-handle': s.hideBoardResizeHandle ? 'none' : 'initial',
      '--bc-eval-width': px(s.evalBarWidth),
      '--bc-eval-radius': px(s.evalBarRadius),
      '--bc-eval-margin-left': px(s.evalMarginLeft),
      '--bc-eval-margin-right': px(s.evalMarginRight),
      '--bc-eval-ticks-display': s.showEvalTicks ? 'block' : 'none',
      '--bc-eval-zero-color': colorWithOpacity(s.evalZeroColor, s.evalZeroOpacity),
      '--bc-eval-zero-thickness': px(s.evalZeroThickness),
      '--bc-eval-tools-shift': px(s.hideEval ? 0 : Math.max(0, shift)),
      '--bc-underboard-margin': px(s.underboardMargin),
      '--bc-board-coordinate-scale': s.boardCoordinateScale + '%',
      '--bc-board-coordinate-case': s.boardCoordinateCase,
      '--bc-board-coordinate-stroke-width': s.boardCoordinateBold ? '0.035em' : '',
      '--bc-board-coordinate-light-color': s.boardCoordinateLightColor,
      '--bc-board-coordinate-dark-color': s.boardCoordinateDarkColor,
      '--bc-board-coordinate-opacity': usesCustomValue('boardCoordinateOpacity') ? s.boardCoordinateOpacity + '%' : '',
      '--bc-board-radius': px(s.boardRadius),
      '--bc-board-light': s.boardLightColor,
      '--bc-board-dark': s.boardDarkColor,
      '--bc-keep-board-colors-in-variations': s.keepBoardColorsInVariations ? 'true' : '',
      '--bc-arrow-primary-color': s.arrowPrimaryColor,
      '--bc-arrow-secondary-color': s.arrowSecondaryColor,
      '--bc-arrow-tertiary-color': s.arrowTertiaryColor,
      '--bc-arrow-quaternary-color': s.arrowQuaternaryColor,
      '--bc-arrow-opacity': usesCustomValue('arrowOpacity') ? s.arrowOpacity + '%' : '',
      '--bc-engine-arrow-color': s.engineArrowColor,
      '--bc-engine-arrow-opacity': s.engineArrowOpacity + '%',
      '--bc-last-move-color': colorWithOpacity(s.lastMoveColor, s.lastMoveOpacity),
      '--bc-king-check-color': usesCustomValue('kingCheckColor') ? s.kingCheckColor : '',
      // An absent value means the initial storage read is still pending.
      '--bc-hide-unknown-result-marker': s.hideUnknownResultMarker ? 'true' : 'false',
      '--bc-promotion-hover-color': s.promotionHoverColor,
      '--bc-move-destination-color': customMoveDestination ? colorWithOpacity(s.moveDestinationColor, moveOpacity) : '',
      '--bc-move-destination-ring-color': customMoveDestination ? colorWithOpacity(s.moveDestinationColor, moveRingOpacity) : '',
      '--bc-selected-square-color': customSelectedSquare ? colorWithOpacity(s.selectedSquareColor, s.selectedSquareOpacity) : '',
      '--bc-profile-bg': !s.hideProfileBg && s.useCustomProfileBgColor ? s.profileBgColor : '',
      '--bc-display-photo': s.hidePhoto ? 'none' : '',
      '--bc-display-flag': s.hideFlagOption ? 'none' : '',
      '--bc-display-rating': s.hideRatingOption ? 'none' : 'inline-flex',
      '--bc-display-material': s.hideMaterial ? 'none' : 'flex',
      '--bc-photo-radius': px(s.photoRadius),
      '--bc-player-margin': px(s.playerMargin),
      '--bc-player-profile-height': px(s.playerProfileHeight),
      '--bc-player-profile-extra-height': px(Number(s.playerProfileHeight) - 45),
      '--bc-player-left-pad': leftPadding(s.hidePhoto, s.playerProfileLeftMargin),
      '--bc-name-font': shared.resolveFontCssValue(s.nameFont),
      '--bc-name-font-weight': s.nameFontWeight,
      '--bc-title-size': s.scaleTitle ? em + 'em' : '',
      '--bc-name-size': s.scaleName ? px(s.profileItemSize) : '',
      '--bc-rating-size': s.scaleRating ? em * 0.9 + 'em' : '',
      '--bc-name-color': s.nameColor,
      '--bc-name-opacity': String(s.nameOpacity / 100),
      '--bc-title-color': colorWithOpacity(s.titleColor, s.titleOpacity),
      '--bc-rating-color': colorWithOpacity(s.ratingColor, s.ratingOpacity),
      '--bc-clock-font': shared.resolveFontCssValue(s.clockFont),
      '--bc-clock-font-weight': s.clockFontWeight,
      '--bc-clock-radius': px(s.clockRadius),
      '--bc-clock-border-width': px(s.clockBorderWidth),
      '--bc-clock-border-color': colorWithOpacity(s.clockBorderColor, s.clockBorderOpacity),
      '--bc-clock-stop-icon-display': s.hideClockPauseIcon ? 'none' : 'inline-block',
      '--bc-clock-white-color': colorWithOpacity(s.clockWhiteColor, s.clockWhiteTextOpacity),
      '--bc-clock-white-bg': colorWithOpacity(s.clockWhiteBgColor, s.clockWhiteBgOpacity),
      '--bc-clock-black-color': colorWithOpacity(s.clockBlackColor, s.clockBlackTextOpacity),
      '--bc-clock-black-bg': colorWithOpacity(s.clockBlackBgColor, s.clockBlackBgOpacity),
      '--bc-liveboard-scale': String(s.liveboardScale / 100),
      '--bc-liveboard-flag-scale': String(s.liveboardFlagScale / 100),
      '--bc-liveboard-clock-scale': String(s.liveboardClockScale / 100),
      '--bc-liveboard-text-scale': String(s.liveboardTextScale / 100),
      '--bc-liveboard-name-scale': String(s.liveboardNameScale / 100),
      '--bc-liveboard-title-scale': String(s.liveboardTitleScale / 100),
      '--bc-liveboard-eval-width': s.liveboardEvalBarWidth + '%',
      '--bc-liveboard-eval-gap': px(s.liveboardEvalBarGap),
      '--bc-liveboard-name-font': shared.resolveFontCssValue(s.liveboardNameFont),
      '--bc-liveboard-title-font': shared.resolveFontCssValue(s.liveboardTitleFont),
      '--bc-liveboard-board-light': s.useCustomLiveboardBoardColors ? s.liveboardBoardLightColor : '',
      '--bc-liveboard-board-dark': s.useCustomLiveboardBoardColors ? s.liveboardBoardDarkColor : '',
      '--bc-liveboard-name-font-weight': s.useCustomLiveboardStyle ? s.liveboardNameFontWeight : '',
      '--bc-liveboard-title-color': s.useCustomLiveboardStyle ? colorWithOpacity(s.liveboardTitleColor, s.liveboardTitleOpacity) : '',
      '--bc-liveboard-clock-font': s.useCustomLiveboardStyle ? shared.resolveFontCssValue(s.liveboardClockFont) : '',
      '--bc-liveboard-clock-font-weight': s.useCustomLiveboardStyle ? s.liveboardClockFontWeight : '',
      '--bc-liveboard-photo-radius': px(s.liveboardPhotoRadius),
      '--bc-liveboard-board-radius': px(s.liveboardBoardRadius),
      '--bc-liveboard-eval-radius': px(s.liveboardEvalBarRadius),
      '--bc-liveboard-clock-radius': px(s.liveboardClockRadius),
      '--bc-liveboard-player-profile-height': px(s.liveboardProfileHeight),
      '--bc-liveboard-player-left-pad': leftPadding(s.hideLiveboardPhoto, s.liveboardProfileLeftMargin),
      '--bc-flag-width': s.scaleFlag ? em + 'em' : '1em',
      '--bc-flag-height': s.scaleFlag ? em + 'em' : '1em'
    });

    const parts = shared.normalizePlayerOrderList(s.playerOrderList).flatMap(item => shared.PLAYER_ORDER_PARTS[item]);
    for (const [index, part] of parts.entries()) {
      vars['--bc-order-' + part] = String(index + 1);
      vars['--bc-gap-' + part] = index ? px(s['playerOrderGap' + index + (index + 1)]) : '0px';
      // When the flag is hidden, the next visible item needs no leading gap.
      if (parts[index - 1] === 'flag') vars['--bc-gap-' + part] = 'var(--bc-after-flag-gap, ' + vars['--bc-gap-' + part] + ')';
    }
    return vars;
  }

  globalThis.LiBroadcastStyles = Object.freeze({ buildStyleVariables });
})(globalThis.LiBroadcastShared);
