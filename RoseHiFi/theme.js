(() => {
  const player = window.Spicetify?.Player;
  if (!player || !document.body) return;

  const sidebarSelector = ":is(.Root__right-sidebar, .dMf_PkfPVTEuSmc11MZp)";
  const frameSelector = ":is(.gGu8rkkcw6DC3cXH4now, .main-nowPlayingView-coverArtContainer)";
  const coverSelector = "[data-testid='cover-art-slot'], [data-canvas-surface], .main-nowPlayingView-coverArt";
  const cinemaSelector = ".BKBhMtk7_HSsKiFLJtC_.XPcjknPx9Iz154ZPbxvD";
  const cinemaFrameSelector = ".oosZnpyRjcsGV18htjtS";
  const cinemaCoverSelector = ":is(.VJee4Vw7kEz6DyRlQh8Z, .iFWFqmdxDf6x2_xgiClB)";
  const cinemaVideoOrArtistSelector = ":is(.yJ61eaqeo91qfDVTna4i, .ibw5iBr_9rfIbUq535zM)";
  const barSelector = ":is([data-testid='now-playing-bar'], .main-nowPlayingBar-container)";
  const footerSelector = `${barSelector} :is([data-testid='player-controls'], .main-nowPlayingBar-center)`;
  const widgetSelector = `${barSelector} :is([data-testid='now-playing-widget-v2'], .main-nowPlayingBar-left)`;
  const thumbnailSelector = ":is([data-testid='cover-art-container'], [data-testid='cover-art-button'], .main-coverSlotCollapsed-container) img";
  const displayToggleSelector = "[data-testid='cover-art-button'], .main-coverSlotCollapsed-expandButton";
  const surfaceSelector = `${frameSelector}, ${footerSelector}, ${widgetSelector}, ${cinemaSelector}`;
  const transportSelectors = {
    previous: "[data-testid='control-button-skip-back']",
    toggle: "[data-testid='control-button-playpause']",
    next: "[data-testid='control-button-skip-forward']",
    shuffle: "[data-testid='control-button-shuffle'], [data-testid='general-controls'] .DrJIZZWbvA4pKvYVywLD button[aria-disabled]:not([data-testid])",
    repeat: "[data-testid='control-button-repeat']",
  };
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const root = document.documentElement;
  const resolution = 48;
  const display = document.createElement("div");
  const screen = document.createElement("div");
  const pixels = document.createElement("canvas");
  const previousPixels = document.createElement("canvas");
  const scanner = document.createElement("div");
  const wheel = document.createElement("div");
  const trackDetails = document.createElement("div");
  const trackTitle = document.createElement("strong");
  const trackArtist = document.createElement("span");

  display.className = "rose-lcd";
  screen.className = "rose-lcd-screen";
  screen.setAttribute("aria-hidden", "true");
  previousPixels.className = "rose-lcd-previous";
  scanner.className = "rose-lcd-scan";
  wheel.className = "rose-wheel";
  wheel.setAttribute("role", "group");
  wheel.setAttribute("aria-label", "Wiedergabesteuerung");
  wheel.dataset.preventsAmbientMode = "true";
  trackDetails.className = "rose-lcd-details";
  trackDetails.hidden = true;
  pixels.width = resolution;
  pixels.height = resolution;
  previousPixels.width = resolution;
  previousPixels.height = resolution;
  screen.append(pixels, previousPixels, scanner);
  trackDetails.append(trackTitle, trackArtist);
  display.append(screen, trackDetails);

  const previous = addWheelButton("previous", "Vorheriger Titel", () => player.back());
  const toggle = addWheelButton("toggle", "Wiedergabe", () => player.togglePlay());
  const next = addWheelButton("next", "Nächster Titel", () => player.next());
  const shuffle = addWheelButton("shuffle", "Shuffle", null, "SHUF");
  const repeat = addWheelButton("repeat", "Repeat", null, "RPT");
  const openDisplay = document.createElement("button");
  openDisplay.type = "button";
  openDisplay.className = "rose-open-display";
  openDisplay.setAttribute("aria-label", "Pixel-Display öffnen");
  openDisplay.title = "Pixel-Display öffnen";
  openDisplay.addEventListener("click", () => widget?.querySelector(displayToggleSelector)?.click());
  wheel.append(openDisplay);
  const context = pixels.getContext("2d");
  if (!context) return;
  const previousContext = previousPixels.getContext("2d");

  let frame;
  let footer;
  let widget;
  let cinema;
  let requestedSource;
  let paintedSource;
  let pendingImage;
  let screenVisible = false;
  let wakeAnimation;
  let wipeAnimation;
  let scanAnimation;
  let wheelAnimation;
  let renderQueued = false;
  let observedShuffle;
  const resizeObserver = new ResizeObserver(queueDisplay);
  const shuffleObserver = new MutationObserver(queueDisplay);

  function addWheelButton(control, label, action, caption) {
    const button = document.createElement("button");
    const icon = document.createElement("span");
    button.type = "button";
    button.dataset.roseControl = control;
    button.setAttribute("aria-label", label);
    button.title = label;
    icon.className = caption ? "rose-wheel-mode" : "rose-wheel-icon";
    if (caption) icon.textContent = caption;
    icon.setAttribute("aria-hidden", "true");
    button.append(icon);
    button.addEventListener("click", () => {
      const native = getTransportButton(control);
      if (isTransportDisabled(native)) return;

      if (native) {
        native.click();
      } else if (action) {
        action();
      } else {
        return;
      }
      flashWheelButton(button);
    });
    wheel.append(button);
    return button;
  }

  function getTransportButton(control) {
    return footer?.querySelector(transportSelectors[control]);
  }

  function isTransportDisabled(button) {
    return button?.matches(":disabled, [aria-disabled='true']");
  }

  function flashWheelButton(button) {
    wheelAnimation?.cancel();
    if (reducedMotion.matches) return;

    wheelAnimation = button.animate([
      { transform: "translateY(1px) scale(.94)", backgroundColor: "#e9a8c23d" },
      { transform: "translateY(0) scale(1.03)", backgroundColor: "#e9a8c223", offset: .45 },
      { transform: "none", backgroundColor: "#e9a8c200" },
    ], { duration: 190, easing: "ease-out" });
  }

  function cancelScreenRefresh() {
    wipeAnimation?.cancel();
    scanAnimation?.cancel();
  }

  function paintPlaceholder() {
    cancelScreenRefresh();
    paintedSource = undefined;
    context.fillStyle = "#56645a";
    context.fillRect(0, 0, resolution, resolution);
    context.fillStyle = "#26352e";
    context.fillRect(25, 13, 3, 20);
    context.fillRect(25, 13, 10, 3);
    context.fillRect(32, 16, 3, 3);
    context.fillRect(18, 29, 10, 6);
    context.fillRect(20, 35, 6, 2);
  }

  function wakeScreen() {
    wakeAnimation?.cancel();
    cancelScreenRefresh();
    if (reducedMotion.matches) return;

    wakeAnimation = pixels.animate([
      { clipPath: "inset(48% 0)", opacity: .55 },
      { clipPath: "inset(16% 0)", opacity: .88, offset: .58 },
      { clipPath: "inset(0)", opacity: 1 },
    ], { duration: 230, easing: "steps(6, end)" });
  }

  function refreshScreen(canWipe) {
    cancelScreenRefresh();
    const timing = { duration: 320, easing: "steps(8, end)" };
    if (canWipe) {
      wipeAnimation = previousPixels.animate([
        { clipPath: "inset(0 0 0 0)", opacity: 1 },
        { clipPath: "inset(100% 0 0 0)", opacity: 1 },
      ], timing);
    }
    scanAnimation = scanner.animate([
      { transform: "translateY(-50%)", opacity: 0 },
      { opacity: .7, offset: .15 },
      { opacity: .55, offset: .85 },
      { transform: "translateY(50%)", opacity: 0 },
    ], timing);
  }

  function paintArtwork(image, source) {
    const size = Math.min(image.naturalWidth, image.naturalHeight);
    if (!size || source === paintedSource) return;

    const animate = screenVisible && !reducedMotion.matches && wakeAnimation?.playState !== "running";
    const canWipe = Boolean(animate && paintedSource && previousContext);
    if (canWipe) {
      previousContext.clearRect(0, 0, resolution, resolution);
      previousContext.drawImage(pixels, 0, 0);
    }
    context.clearRect(0, 0, resolution, resolution);
    context.drawImage(image, (image.naturalWidth - size) / 2, (image.naturalHeight - size) / 2,
      size, size, 0, 0, resolution, resolution);
    paintedSource = source;
    if (animate) refreshScreen(canWipe);
  }

  function updateArtwork(cover) {
    const thumbnail = widget?.querySelector(thumbnailSelector);
    const panelArtwork = cover.matches("img") ? cover : cover.querySelector("img");
    const candidates = cover.matches(cinemaCoverSelector) ? [panelArtwork, thumbnail] : [thumbnail, panelArtwork];
    const nativeArtwork = candidates.find((image) => image?.complete && image.naturalWidth);

    // Spotify Canvas can replace the sidebar image even when the track still has cover art.
    if (nativeArtwork) {
      pendingImage = null;
      requestedSource = undefined;
      paintArtwork(nativeArtwork, nativeArtwork.currentSrc || nativeArtwork.src);
      return;
    }

    const item = player.data?.item;
    const source = item?.metadata?.image_small_url
      || item?.metadata?.image_url
      || item?.metadata?.image_large_url
      || item?.album?.images?.[0]?.url
      || item?.images?.[0]?.url
      || thumbnail?.src
      || panelArtwork?.src;

    if (!source) {
      requestedSource = undefined;
      pendingImage = null;
      if (paintedSource) paintPlaceholder();
      return;
    }

    if (source === requestedSource) return;
    requestedSource = source;
    const image = new Image();
    pendingImage = image;
    image.onload = () => {
      if (image === pendingImage) paintArtwork(image, source);
    };
    image.onerror = () => {
      if (image === pendingImage) paintPlaceholder();
    };
    image.src = source.startsWith("spotify:image:")
      ? `https://i.scdn.co/image/${source.slice("spotify:image:".length)}`
      : source;
  }

  function updateTrackDetails(show) {
    if (!show) {
      trackDetails.hidden = true;
      return;
    }

    const item = player.data?.item;
    const title = widget?.querySelector("[data-testid='context-item-link'], [data-testid='context-item-info-title']")
      ?.textContent.trim() || item?.name || "";
    const artist = widget?.querySelector("[data-testid='now-playing-widget-v2-byline']")
      ?.textContent.trim() || item?.metadata?.artist_name || "";
    if (trackTitle.textContent !== title) trackTitle.textContent = title;
    if (trackArtist.textContent !== artist) trackArtist.textContent = artist;
    trackDetails.toggleAttribute("hidden", !title && !artist);
  }

  function renderDisplay() {
    renderQueued = false;
    const nextCinema = document.querySelector(cinemaSelector);
    if (cinema !== nextCinema) {
      cinema?.removeAttribute("data-rose-cinema");
      cinema = nextCinema;
    }
    const cinemaFrame = cinema?.querySelector(cinemaFrameSelector);
    const cinemaCover = cinemaFrame?.querySelector(cinemaCoverSelector);
    const inCinema = Boolean(cinemaCover && !cinemaFrame.querySelector(cinemaVideoOrArtistSelector)
      && isAvailable(cinemaFrame));
    const nextFrame = inCinema ? cinemaFrame : document.querySelector(`${sidebarSelector} ${frameSelector}`);
    const nextFooter = document.querySelector(footerSelector);
    widget = document.querySelector(widgetSelector);

    if (frame !== nextFrame || footer !== nextFooter) {
      if (frame !== nextFrame) {
        frame?.removeAttribute("data-rose-lcd-replaced");
        frame?.removeAttribute("data-rose-cinema-frame");
      }
      frame = nextFrame;
      footer = nextFooter;
      resizeObserver.disconnect();
      if (frame) resizeObserver.observe(frame);
      if (footer) resizeObserver.observe(footer);
    }

    const cover = inCinema ? cinemaCover : frame?.querySelector(coverSelector);
    const video = frame?.querySelector(".bzeKqxERxmskLLx7zGcg:not([hidden])");
    const showDisplay = Boolean(cover && !video);
    const showFrameWheel = (showDisplay || video) && isAvailable(frame);
    const wheelHost = showFrameWheel ? (showDisplay ? display : frame) : (isAvailable(footer) ? footer : null);
    const visible = showDisplay && showFrameWheel;
    const waking = visible && (!screenVisible || display.parentElement !== frame);
    if (screenVisible && !visible) {
      wakeAnimation?.cancel();
      cancelScreenRefresh();
    }
    screenVisible = visible;

    cinema?.toggleAttribute("data-rose-cinema", inCinema);
    frame?.toggleAttribute("data-rose-cinema-frame", inCinema);
    display.toggleAttribute("data-rose-lcd-cinema", inCinema);
    frame?.toggleAttribute("data-rose-lcd-replaced", showDisplay);
    if (!showDisplay) {
      display.remove();
    } else {
      if (display.parentElement !== frame) frame.append(display);
      if (waking) wakeScreen();
      updateArtwork(cover);
      updateTrackDetails(inCinema);
    }

    const compact = Boolean(footer && wheelHost === footer);
    wheel.toggleAttribute("data-rose-wheel-compact", compact);
    openDisplay.hidden = !compact || Boolean(cinema) || !widget?.querySelector(displayToggleSelector);
    if (!wheelHost) {
      wheel.remove();
    } else if (wheel.parentElement !== wheelHost) {
      const focused = wheel.contains(document.activeElement) ? document.activeElement : null;
      wheelHost.append(wheel);
      focused?.focus({ preventScroll: true });
    }
    updatePlayback();
    root.toggleAttribute("data-rose-wheel-ready", Boolean(wheelHost && (getTransportButton("toggle") || player.data?.item)));
  }

  function isAvailable(element) {
    return element?.getClientRects().length && !element.closest("[hidden], [inert], [aria-hidden='true']");
  }

  function queueDisplay() {
    if (renderQueued) return;
    renderQueued = true;
    queueMicrotask(renderDisplay);
  }

  function updatePlayback() {
    const state = player.data;
    const nativeToggle = getTransportButton("toggle");
    const nativeLabel = nativeToggle?.getAttribute("aria-label");
    const pauseLabel = window.Spicetify.Locale?.get?.("playback-control.pause") || "Pause";
    const playing = nativeLabel ? nativeLabel === pauseLabel : Boolean(state?.item && !state.isPaused);
    const label = nativeLabel || (playing ? "Pause" : "Wiedergabe");
    const restrictions = state?.restrictions;

    root.toggleAttribute("data-rose-playing", playing);
    toggle.setAttribute("aria-label", label);
    toggle.title = label;
    previous.disabled = isTransportDisabled(getTransportButton("previous")) ?? (!state?.item || restrictions?.canSkipPrevious === false);
    next.disabled = isTransportDisabled(getTransportButton("next")) ?? (!state?.item || restrictions?.canSkipNext === false);
    toggle.disabled = isTransportDisabled(nativeToggle) ?? (!state?.item || (playing ? restrictions?.canPause === false : restrictions?.canResume === false));
    updatePlaybackModes();
  }

  function updatePlaybackModes() {
    const nativeShuffle = getTransportButton("shuffle");
    // The Smart Shuffle variant signals its active mode through a class.
    if (nativeShuffle !== observedShuffle) {
      shuffleObserver.disconnect();
      if (nativeShuffle) shuffleObserver.observe(nativeShuffle, { attributes: true, attributeFilter: ["class"] });
      observedShuffle = nativeShuffle;
    }
    const shuffleMode = nativeShuffle?.getAttribute("aria-checked");
    const shuffleOn = shuffleMode === "true" || shuffleMode === "mixed"
      || nativeShuffle?.classList.contains("r6ln03MyJ_KQL0GuU6Kf");
    shuffle.disabled = !nativeShuffle || isTransportDisabled(nativeShuffle);
    shuffle.setAttribute("aria-pressed", String(Boolean(shuffleOn)));
    shuffle.title = nativeShuffle?.getAttribute("aria-label") || "Shuffle";

    const nativeRepeat = getTransportButton("repeat");
    const repeatMode = nativeRepeat?.getAttribute("aria-checked");
    const repeatOne = repeatMode === "mixed";
    const repeatAll = repeatMode === "true";
    const label = repeatOne ? "Repeat: Ein Titel" : repeatAll ? "Repeat: Alle Titel" : "Repeat: Aus";
    repeat.disabled = !nativeRepeat || isTransportDisabled(nativeRepeat);
    repeat.setAttribute("aria-pressed", String(repeatOne || repeatAll));
    repeat.setAttribute("aria-label", label);
    repeat.title = label;
    repeat.toggleAttribute("data-rose-repeat-one", repeatOne);
  }

  paintPlaceholder();
  renderDisplay();

  player.addEventListener("onplaypause", queueDisplay);
  player.addEventListener("songchange", queueDisplay);
  document.addEventListener("fullscreenchange", queueDisplay);
  reducedMotion.addEventListener("change", () => {
    if (!reducedMotion.matches) return;
    wakeAnimation?.cancel();
    cancelScreenRefresh();
    wheelAnimation?.cancel();
  });

  document.body.addEventListener("load", ({ target }) => {
    if (target instanceof HTMLImageElement && (widget?.contains(target) || frame?.contains(target))) {
      queueDisplay();
    }
  }, true);

  new MutationObserver((records) => {
    if ((frame && !frame.isConnected) || (footer && !footer.isConnected) || (widget && !widget.isConnected)
      || (cinema && !cinema.isConnected)
      || records.some(({ target, addedNodes, type }) =>
      !wheel.contains(target) && !display.contains(target) && (
        frame?.contains(target) || footer?.contains(target) || widget?.contains(target) || cinema?.contains(target)
        || (type === "attributes" && target instanceof Element && (target.contains(frame) || target.contains(footer)))
        || Array.from(addedNodes).some((node) =>
          node instanceof Element && (node.matches(surfaceSelector) || node.querySelector(surfaceSelector))
        )
      )
    )) {
      queueDisplay();
    }
  }).observe(document.body, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ["src", "srcset", "hidden", "inert", "aria-hidden", "disabled", "aria-disabled", "aria-label", "aria-checked"],
  });
})();
