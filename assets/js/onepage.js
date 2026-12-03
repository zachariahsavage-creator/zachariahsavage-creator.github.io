// Single-page experience: home flow, gallery grid, and contact form.

function isFlowMobileLayout() {
  return window.matchMedia("(max-width: 768px), (pointer: coarse)").matches;
}

/** Rendered width of the heading's text, including letter-spacing. */
function measureHeadingTextWidth(heading) {
  if (typeof document.createRange !== "function") return heading.scrollWidth;
  try {
    const range = document.createRange();
    range.selectNodeContents(heading);
    const width = range.getBoundingClientRect().width;
    return width > 0 ? width : heading.scrollWidth;
  } catch (_e) {
    return heading.scrollWidth;
  }
}

/** Keep at least this much clear space between the title and each screen edge. */
const HOME_FLOW_HEADING_EDGE_GAP_PX = 10;

/** Shrink the mobile home title until the full line fits without clipping. */
function fitHomeFlowHeading() {
  const heading = document.querySelector(".home-flow-heading");
  const section = document.querySelector(".onepage-section--home");
  if (!heading) return;

  if (!isFlowMobileLayout()) {
    heading.style.removeProperty("font-size");
    if (section) section.style.removeProperty("padding-top");
    return;
  }

  heading.style.removeProperty("font-size");
  let size = parseFloat(getComputedStyle(heading).fontSize);
  if (!Number.isFinite(size) || size <= 0) return;

  // The title pill deliberately bleeds past both screen edges, so `clientWidth`
  // is wider than what the reader can actually see — fitting against it lets the
  // first and last letters fall off screen. Measure against the viewport instead,
  // and against the text itself: `scrollWidth` never reports the left-hand
  // overflow a centred flex line produces.
  const viewportWidth = Math.max(
    1,
    document.documentElement.clientWidth || window.innerWidth || 0
  );

  const availableWidth = () => {
    const styles = getComputedStyle(heading);
    const padX =
      (parseFloat(styles.paddingLeft) || 0) + (parseFloat(styles.paddingRight) || 0);
    return Math.min(
      heading.clientWidth - padX,
      viewportWidth - HOME_FLOW_HEADING_EDGE_GAP_PX * 2
    );
  };

  const minPx = 9;
  heading.style.fontSize = `${size}px`;
  while (size > minPx && measureHeadingTextWidth(heading) > availableWidth() + 0.5) {
    size -= 0.5;
    heading.style.fontSize = `${size}px`;
  }

  if (section) section.style.removeProperty("padding-top");
}

function scheduleHomeFlowHeadingFit() {
  if (!document.body.classList.contains("page-home")) return;
  requestAnimationFrame(() => {
    requestAnimationFrame(fitHomeFlowHeading);
  });
}

/** Layout viewport width (stable when iOS / in-app browser chrome shows or hides on scroll). */
let flowLayoutViewportWidth = null;
let flowLayoutViewportLocked = false;

function getFlowLayoutViewportWidth() {
  const clientW = Math.max(
    1,
    Math.round(document.documentElement.clientWidth || window.innerWidth)
  );
  if (!isFlowMobileLayout()) return clientW;

  if (flowLayoutViewportLocked && flowLayoutViewportWidth !== null) {
    return flowLayoutViewportWidth;
  }

  if (flowLayoutViewportWidth === null) {
    flowLayoutViewportWidth = clientW;
    return clientW;
  }

  if (Math.abs(clientW - flowLayoutViewportWidth) >= 56) {
    flowLayoutViewportWidth = clientW;
  }
  return flowLayoutViewportWidth;
}

function lockFlowLayoutViewportWidth() {
  if (!isFlowMobileLayout()) return;
  flowLayoutViewportWidth = Math.max(
    1,
    Math.round(document.documentElement.clientWidth || window.innerWidth)
  );
  flowLayoutViewportLocked = true;
}

function unlockFlowLayoutViewportWidth() {
  flowLayoutViewportWidth = null;
  flowLayoutViewportLocked = false;
}

let trackedLayoutViewportWidth = Math.max(
  1,
  Math.round(document.documentElement.clientWidth || window.innerWidth)
);

/** Lay out smaller laptop windows as a 1920×1080 desktop, then scale to fit. */
const PAGE_SCALE_WIDTH = 1920;
const PAGE_SCALE_HEIGHT = 1080;
const PAGE_SCALE_MIN_WIDTH = 1101;
let appliedPageScale = 1;
let pageScaleDirty = false;

function updatePageScale() {
  const root = document.documentElement;
  const w = window.innerWidth;
  const h = window.innerHeight;
  let scale = 1;
  if (w >= PAGE_SCALE_MIN_WIDTH && h > 0) {
    scale = Math.min(1, w / PAGE_SCALE_WIDTH, h / PAGE_SCALE_HEIGHT);
    if (scale > 0.995) scale = 1;
  }
  if (Math.abs(scale - appliedPageScale) > 0.001) pageScaleDirty = true;
  appliedPageScale = scale;
  if (scale === 1) {
    root.style.zoom = "";
    root.style.removeProperty("--page-scale");
    root.classList.remove("is-page-scaled");
    return;
  }
  root.style.zoom = String(scale);
  root.style.setProperty("--page-scale", String(scale));
  root.classList.add("is-page-scaled");
}

updatePageScale();
pageScaleDirty = false;
window.addEventListener("resize", updatePageScale, { passive: true });

/** Ignore mobile browser chrome show/hide (height-only resize); react to real width changes. */
function hasMeaningfulLayoutWidthChange() {
  const nextWidth = Math.max(
    1,
    Math.round(document.documentElement.clientWidth || window.innerWidth)
  );
  const scaleChanged = pageScaleDirty;
  pageScaleDirty = false;
  const threshold = isFlowMobileLayout() ? 56 : 2;
  if (!scaleChanged && Math.abs(nextWidth - trackedLayoutViewportWidth) < threshold) return false;
  trackedLayoutViewportWidth = nextWidth;
  return true;
}

function getStableMobileViewportHeightPx() {
  return Math.round(
    window.visualViewport?.height ||
      document.documentElement.clientHeight ||
      window.innerHeight
  );
}

/** Lock fixed page backgrounds to initial mobile viewport height (toolbar hide won't shift them). */
function setupStableViewportBackgrounds() {
  if (!isFlowMobileLayout()) return;

  let lockedHeight = getStableMobileViewportHeightPx();

  const applyHeight = () => {
    document.documentElement.style.setProperty(
      "--stable-viewport-height",
      `${lockedHeight}px`
    );
  };
  applyHeight();

  window.addEventListener("orientationchange", () => {
    window.setTimeout(() => {
      lockedHeight = getStableMobileViewportHeightPx();
      applyHeight();
    }, 250);
  });

  window.addEventListener(
    "resize",
    () => {
      if (!hasMeaningfulLayoutWidthChange()) return;
      lockedHeight = getStableMobileViewportHeightPx();
      applyHeight();
    },
    { passive: true }
  );
}

function getFlowItemWidth() {
  const w = getFlowLayoutViewportWidth();
  if (w <= 420) return Math.min(200, Math.round(w * 0.72));
  if (w <= 768) return Math.min(248, Math.round(w * 0.58));
  return 288;
}

function positiveModulo(value, modulus) {
  if (!(modulus > 0)) return 0;
  return ((value % modulus) + modulus) % modulus;
}

/** Explicit source lists for the numbered gallery folders (labels "1", "2", "4"). */
const FULL_GALLERY_NUMBERED_SHOW_SOURCES = {
  "1": [
    "boston-church-scandal-the-drake-01.webp",
    "boston-church-scandal-the-drake-02.webp",
    "boston-church-scandal-the-drake-03.webp",
    "boston-church-scandal-the-drake-04.webp",
    "boston-church-scandal-the-drake-05.webp",
    "boston-church-scandal-the-drake-06.webp",
  ],
  "2": [
    "daphne-the-drake-01.webp",
    "daphne-the-drake-02.webp",
    "daphne-the-drake-03.webp",
    "daphne-the-drake-04.webp",
    "daphne-the-drake-05.webp",
  ],
  "4": [
    "angelique-the-ivy-01.webp",
    "angelique-the-ivy-02.webp",
    "angelique-the-ivy-03.webp",
    "angelique-the-ivy-04.webp",
    "angelique-the-ivy-05.webp",
  ],
};

const numberedShowGroupByPath = new Map();
Object.entries(FULL_GALLERY_NUMBERED_SHOW_SOURCES).forEach(([label, sources]) => {
  sources.forEach((path) => numberedShowGroupByPath.set(path, label));
});

/** Numbered-folder label ("1", "2", "4") for a path, or null when it belongs to no numbered show. */
function getNumberedShowGroup(src) {
  const filename = src.split("/").pop() || "";
  return numberedShowGroupByPath.get(filename) || null;
}

const FULL_GALLERY_ARLO_PARKS_HISTORY = {
  id: "arlo-parks-history",
  order: -5,
  title: "Arlo Parks @ History",
  preserveSourceOrder: true,
  /* Same closed preview as mobile: first four shots on every viewport. */
  previewCount: 4,
  /* Shots 3 + 4 each get their own full-width preview row. */
  previewSpreadSources: [
    "arlo-parks-history-03.webp",
    "arlo-parks-history-04.webp",
  ],
  /* Rates / bio slideshow: use shot 21 instead of the folder cover. */
  ratesBioCycleSource: "arlo-parks-history-21.webp",
  /* Home flow: specific picks rather than the first N covers. */
  homeFlowSources: [
    "arlo-parks-history-05.webp",
    "arlo-parks-history-07.webp",
    "arlo-parks-history-21.webp",
  ],
  sources: [
    "arlo-parks-history-01.webp",
    "arlo-parks-history-02.webp",
    "arlo-parks-history-03.webp",
    "arlo-parks-history-04.webp",
    "arlo-parks-history-05.webp",
    "arlo-parks-history-06.webp",
    "arlo-parks-history-07.webp",
    "arlo-parks-history-08.webp",
    "arlo-parks-history-09.webp",
    "arlo-parks-history-10.webp",
    "arlo-parks-history-11.webp",
    "arlo-parks-history-12.webp",
    "arlo-parks-history-13.webp",
    "arlo-parks-history-14.webp",
    "arlo-parks-history-15.webp",
    "arlo-parks-history-16.webp",
    "arlo-parks-history-17.webp",
    "arlo-parks-history-18.webp",
    "arlo-parks-history-19.webp",
    "arlo-parks-history-20.webp",
    "arlo-parks-history-21.webp",
    "arlo-parks-history-22.webp",
    "arlo-parks-history-23.webp",
    "arlo-parks-history-24.webp",
    "arlo-parks-history-25.webp",
    "arlo-parks-history-26.webp",
    "arlo-parks-history-27.webp",
    "arlo-parks-history-28.webp",
    "arlo-parks-history-29.webp",
    "arlo-parks-history-30.webp",
    "arlo-parks-history-31.webp",
    "arlo-parks-history-32.webp",
    "arlo-parks-history-33.webp",
    "arlo-parks-history-34.webp",
    "arlo-parks-history-35.webp",
    "arlo-parks-history-36.webp",
    "arlo-parks-history-37.webp",
    "arlo-parks-history-38.webp",
  ],
};

const FULL_GALLERY_EZRA_COLLECTIVE_THE_CONCERT_HALL = {
  id: "ezra-collective-the-concert-hall",
  order: -4.5,
  title: "Ezra Collective @ The Concert Hall",
  preserveSourceOrder: true,
  /*
   * Closed preview (desktop/laptop): 01 | [05/06 stack], then 07|08.
   * Mobile also shows 04 as a spread under that. Later shots expand-only.
   */
  /* Rates / bio slideshow: shot 09. */
  ratesBioCycleSource: "ezra-collective-the-concert-hall-09.webp",
  previewSources: [
    "ezra-collective-the-concert-hall-01.webp",
    "ezra-collective-the-concert-hall-05.webp",
    "ezra-collective-the-concert-hall-06.webp",
    "ezra-collective-the-concert-hall-07.webp",
    "ezra-collective-the-concert-hall-08.webp",
  ],
  previewSourcesMobile: [
    "ezra-collective-the-concert-hall-01.webp",
    "ezra-collective-the-concert-hall-05.webp",
    "ezra-collective-the-concert-hall-06.webp",
    "ezra-collective-the-concert-hall-07.webp",
    "ezra-collective-the-concert-hall-08.webp",
    "ezra-collective-the-concert-hall-04.webp",
  ],
  previewStackAt: 1,
  previewStackCount: 2,
  previewSpreadSources: ["ezra-collective-the-concert-hall-04.webp"],
  sources: [
    "ezra-collective-the-concert-hall-01.webp",
    "ezra-collective-the-concert-hall-05.webp",
    "ezra-collective-the-concert-hall-06.webp",
    "ezra-collective-the-concert-hall-07.webp",
    "ezra-collective-the-concert-hall-08.webp",
    "ezra-collective-the-concert-hall-04.webp",
    "ezra-collective-the-concert-hall-02.webp",
    "ezra-collective-the-concert-hall-03.webp",
    "ezra-collective-the-concert-hall-09.webp",
    "ezra-collective-the-concert-hall-10.webp",
    "ezra-collective-the-concert-hall-11.webp",
    "ezra-collective-the-concert-hall-12.webp",
    "ezra-collective-the-concert-hall-13.webp",
    "ezra-collective-the-concert-hall-14.webp",
    "ezra-collective-the-concert-hall-15.webp",
    "ezra-collective-the-concert-hall-16.webp",
    "ezra-collective-the-concert-hall-17.webp",
    "ezra-collective-the-concert-hall-18.webp",
    "ezra-collective-the-concert-hall-19.webp",
    "ezra-collective-the-concert-hall-20.webp",
    "ezra-collective-the-concert-hall-21.webp",
    "ezra-collective-the-concert-hall-22.webp",
  ],
};

const FULL_GALLERY_LADY_MARGE_X_BASHT_LEES_PALACE = {
  id: "lady-marge-x-basht-lees-palace",
  order: -4.25,
  title: "Lady Marge x Basht @ Lee's Palace",
  preserveSourceOrder: true,
  /* Folder lead stays out of Rates; shot 04 is added as a spaced extra. */
  ratesBioCycle: false,
  /* Shot 1 leads the closed preview as a full-width row. */
  previewSpreadSources: ["lady-marge-x-basht-lees-palace-01.webp"],
  /* Last shot gets its own full-width row when the folder expands. */
  expandSpreadSources: ["lady-marge-x-basht-lees-palace-24.webp"],
  sources: [
    "lady-marge-x-basht-lees-palace-01.webp",
    "lady-marge-x-basht-lees-palace-02.webp",
    "lady-marge-x-basht-lees-palace-03.webp",
    "lady-marge-x-basht-lees-palace-04.webp",
    "lady-marge-x-basht-lees-palace-05.webp",
    "lady-marge-x-basht-lees-palace-06.webp",
    "lady-marge-x-basht-lees-palace-07.webp",
    "lady-marge-x-basht-lees-palace-08.webp",
    "lady-marge-x-basht-lees-palace-09.webp",
    "lady-marge-x-basht-lees-palace-10.webp",
    "lady-marge-x-basht-lees-palace-11.webp",
    "lady-marge-x-basht-lees-palace-12.webp",
    "lady-marge-x-basht-lees-palace-13.webp",
    "lady-marge-x-basht-lees-palace-14.webp",
    "lady-marge-x-basht-lees-palace-15.webp",
    "lady-marge-x-basht-lees-palace-16.webp",
    "lady-marge-x-basht-lees-palace-17.webp",
    "lady-marge-x-basht-lees-palace-18.webp",
    "lady-marge-x-basht-lees-palace-19.webp",
    "lady-marge-x-basht-lees-palace-20.webp",
    "lady-marge-x-basht-lees-palace-21.webp",
    "lady-marge-x-basht-lees-palace-22.webp",
    "lady-marge-x-basht-lees-palace-23.webp",
    "lady-marge-x-basht-lees-palace-24.webp",
  ],
};

const FULL_GALLERY_DANIELA_ANDRADE_MOD_CLUB = {
  id: "daniela-andrade-mod-club",
  order: -4,
  title: "Daniela Andrade @ Mod Club",
  preserveSourceOrder: true,
  previewCount: 3,
  /* Shot that sat last in the paired layout leads as a full-width preview row. */
  previewSpreadSources: ["daniela-andrade-mod-club-16.webp"],
  /* Rates / bio slideshow: third image in the folder (16, 01, then 02). */
  ratesBioCycleSource: "daniela-andrade-mod-club-02.webp",
  sources: [
    "daniela-andrade-mod-club-16.webp",
    "daniela-andrade-mod-club-01.webp",
    "daniela-andrade-mod-club-02.webp",
    "daniela-andrade-mod-club-03.webp",
    "daniela-andrade-mod-club-04.webp",
    "daniela-andrade-mod-club-05.webp",
    "daniela-andrade-mod-club-06.webp",
    "daniela-andrade-mod-club-07.webp",
    "daniela-andrade-mod-club-08.webp",
    "daniela-andrade-mod-club-09.webp",
    "daniela-andrade-mod-club-10.webp",
    "daniela-andrade-mod-club-11.webp",
    "daniela-andrade-mod-club-12.webp",
    "daniela-andrade-mod-club-13.webp",
    "daniela-andrade-mod-club-14.webp",
    "daniela-andrade-mod-club-15.webp",
    "daniela-andrade-mod-club-17.webp",
    "daniela-andrade-mod-club-18.webp",
    "daniela-andrade-mod-club-19.webp",
    "daniela-andrade-mod-club-20.webp",
    "daniela-andrade-mod-club-21.webp",
    "daniela-andrade-mod-club-22.webp",
  ],
};

const FULL_GALLERY_CONCRETE_BREAKS_STANDARD_TIME = {
  id: "concrete-breaks-standard-time",
  order: -1.9,
  title: "Concrete Breaks @ Standard Time",
  ratesBioCycle: false,
  sources: [
    "concrete-breaks-standard-time-01.webp",
    "concrete-breaks-standard-time-02.webp",
    "concrete-breaks-standard-time-03.webp",
    "concrete-breaks-standard-time-04.webp",
    "concrete-breaks-standard-time-05.webp",
    "concrete-breaks-standard-time-06.webp",
    "concrete-breaks-standard-time-07.webp",
    "concrete-breaks-standard-time-08.webp",
    "concrete-breaks-standard-time-09.webp",
    "concrete-breaks-standard-time-10.webp",
    "concrete-breaks-standard-time-11.webp",
    "concrete-breaks-standard-time-12.webp",
    "concrete-breaks-standard-time-13.webp",
    "concrete-breaks-standard-time-14.webp",
    "concrete-breaks-standard-time-15.webp",
    "concrete-breaks-standard-time-16.webp",
    "concrete-breaks-standard-time-17.webp",
    "concrete-breaks-standard-time-18.webp",
    "concrete-breaks-standard-time-19.webp",
    "concrete-breaks-standard-time-20.webp",
    "concrete-breaks-standard-time-21.webp",
    "concrete-breaks-standard-time-22.webp",
    "concrete-breaks-standard-time-23.webp",
    "concrete-breaks-standard-time-24.webp",
    "concrete-breaks-standard-time-25.webp",
    "concrete-breaks-standard-time-26.webp",
    "concrete-breaks-standard-time-27.webp",
    "concrete-breaks-standard-time-28.webp",
    "concrete-breaks-standard-time-29.webp",
    "concrete-breaks-standard-time-30.webp",
    "concrete-breaks-standard-time-31.webp",
    "concrete-breaks-standard-time-32.webp",
    "concrete-breaks-standard-time-33.webp",
  ],
};

const FULL_GALLERY_TAPLIN_THE_BABY_G = {
  id: "taplin-the-baby-g",
  order: -1.825,
  title: "Taplin @ The Baby G",
  preserveSourceOrder: true,
  /* Home flow: only the first Taplin shot (other pinned shows use HOME_FLOW_LEADS_PER_FOLDER). */
  homeFlowLeads: 1,
  sources: [
    "taplin-the-baby-g-01.webp",
    "taplin-the-baby-g-02.webp",
    "taplin-the-baby-g-03.webp",
    "taplin-the-baby-g-04.webp",
    "taplin-the-baby-g-05.webp",
    "taplin-the-baby-g-06.webp",
    "taplin-the-baby-g-07.webp",
    "taplin-the-baby-g-08.webp",
    "taplin-the-baby-g-09.webp",
    "taplin-the-baby-g-10.webp",
    "taplin-the-baby-g-11.webp",
    "taplin-the-baby-g-12.webp",
    "taplin-the-baby-g-13.webp",
    "taplin-the-baby-g-14.webp",
    "taplin-the-baby-g-15.webp",
    "taplin-the-baby-g-16.webp",
    "taplin-the-baby-g-17.webp",
    "taplin-the-baby-g-18.webp",
    "taplin-the-baby-g-19.webp",
    "taplin-the-baby-g-20.webp",
    "taplin-the-baby-g-21.webp",
    "taplin-the-baby-g-22.webp",
    "taplin-the-baby-g-23.webp",
    "taplin-the-baby-g-24.webp",
    "taplin-the-baby-g-25.webp",
    "taplin-the-baby-g-26.webp",
    "taplin-the-baby-g-27.webp"
  ],
};

const FULL_GALLERY_LISTENING_ROOM = {
  id: "listening-room-longboat",
  order: -2,
  title: "Listening Room @ Longboat Hall",
  /* Rates / bio slideshow: 6th tile in the paired grid layout. */
  ratesBioCycleSource: "listening-room-longboat-hall-06.webp",
  /* Home flow: use shot 4 instead of the folder cover (01). */
  homeFlowSources: [
    "listening-room-longboat-hall-04.webp",
    "listening-room-longboat-hall-02.webp",
    "listening-room-longboat-hall-03.webp",
    "listening-room-longboat-hall-05.webp",
  ],
  sources: [
    "listening-room-longboat-hall-01.webp",
    "listening-room-longboat-hall-02.webp",
    "listening-room-longboat-hall-03.webp",
    "listening-room-longboat-hall-04.webp",
    "listening-room-longboat-hall-05.webp",
    "listening-room-longboat-hall-06.webp",
    "listening-room-longboat-hall-07.webp",
    "listening-room-longboat-hall-08.webp",
    "listening-room-longboat-hall-09.webp",
    "listening-room-longboat-hall-10.webp",
    "listening-room-longboat-hall-11.webp",
    "listening-room-longboat-hall-12.webp",
    "listening-room-longboat-hall-13.webp",
    "listening-room-longboat-hall-14.webp",
    "listening-room-longboat-hall-15.webp",
    "listening-room-longboat-hall-16.webp",
    "listening-room-longboat-hall-17.webp",
    "listening-room-longboat-hall-18.webp",
    "listening-room-longboat-hall-19.webp",
    "listening-room-longboat-hall-20.webp",
  ],
};

const FULL_GALLERY_BIG_SPECIAL_THE_GARRISON = {
  id: "big-special-the-garrison",
  order: -1.95,
  title: "Big Special @ The Garrison",
  /* Rates / bio slideshow: 7th tile in the paired grid layout (file 09, not 07). */
  ratesBioCycleSource: "big-special-the-garrison-09.webp",
  /* Keep Big Special in the full gallery, but out of the home flow. */
  homeFlowLeads: 0,
  sources: [
    "big-special-the-garrison-01.webp",
    "big-special-the-garrison-02.webp",
    "big-special-the-garrison-03.webp",
    "big-special-the-garrison-04.webp",
    "big-special-the-garrison-05.webp",
    "big-special-the-garrison-06.webp",
    "big-special-the-garrison-07.webp",
    "big-special-the-garrison-08.webp",
    "big-special-the-garrison-09.webp",
    "big-special-the-garrison-10.webp",
    "big-special-the-garrison-11.webp",
    "big-special-the-garrison-12.webp",
  ],
};

const FULL_GALLERY_LADY_MARGE_DINAS = {
  id: "lady-marge-dinas-tavern",
  order: -1.8875,
  title: "Lady Marge @ Dina's Tavern",
  /* Rates / bio slideshow: third image in the folder grid (portrait 14). */
  ratesBioCycleSource: "lady-marge-dinas-tavern-14.webp",
  sources: [
    "lady-marge-dinas-tavern-01.webp",
    "lady-marge-dinas-tavern-02.webp",
    "lady-marge-dinas-tavern-03.webp",
    "lady-marge-dinas-tavern-04.webp",
    "lady-marge-dinas-tavern-05.webp",
    "lady-marge-dinas-tavern-06.webp",
    "lady-marge-dinas-tavern-07.webp",
    "lady-marge-dinas-tavern-08.webp",
    "lady-marge-dinas-tavern-09.webp",
    "lady-marge-dinas-tavern-10.webp",
    "lady-marge-dinas-tavern-11.webp",
    "lady-marge-dinas-tavern-12.webp",
    "lady-marge-dinas-tavern-13.webp",
    "lady-marge-dinas-tavern-14.webp",
    "lady-marge-dinas-tavern-15.webp",
    "lady-marge-dinas-tavern-16.webp",
  ],
};

const FULL_GALLERY_SUPERSTAR_CRUSH_DINAS = {
  id: "superstar-crush-dinas",
  order: -1.875,
  title: "Superstar Crush @ Dina's Tavern",
  ratesBioCycle: false,
  sources: [
    "superstar-crush-dinas-tavern-01.webp",
    "superstar-crush-dinas-tavern-02.webp",
    "superstar-crush-dinas-tavern-03.webp",
    "superstar-crush-dinas-tavern-04.webp",
    "superstar-crush-dinas-tavern-05.webp",
    "superstar-crush-dinas-tavern-06.webp",
    "superstar-crush-dinas-tavern-07.webp",
    "superstar-crush-dinas-tavern-08.webp",
    "superstar-crush-dinas-tavern-09.webp",
    "superstar-crush-dinas-tavern-10.webp",
    "superstar-crush-dinas-tavern-11.webp",
    "superstar-crush-dinas-tavern-12.webp",
    "superstar-crush-dinas-tavern-13.webp",
    "superstar-crush-dinas-tavern-14.webp",
    "superstar-crush-dinas-tavern-15.webp",
  ],
};

const FULL_GALLERY_METEOR_HEIST_DANCE_CAVE = {
  id: "meteor-heist-dance-cave",
  order: -1.85,
  title: "Meteor Heist @ Dance Cave",
  ratesBioCycle: false,
  preserveSourceOrder: true,
  /* Home flow: heroes + shot 7 only, then scrambled with other shows. */
  homeFlowSources: [
    "meteor-heist-dance-cave-01.webp",
    "meteor-heist-dance-cave-02.webp",
    "meteor-heist-dance-cave-07.webp",
  ],
  sources: [
    "meteor-heist-dance-cave-01.webp",
    "meteor-heist-dance-cave-02.webp",
    "meteor-heist-dance-cave-03.webp",
    "meteor-heist-dance-cave-04.webp",
    "meteor-heist-dance-cave-05.webp",
    "meteor-heist-dance-cave-06.webp",
    "meteor-heist-dance-cave-07.webp",
    "meteor-heist-dance-cave-08.webp",
    "meteor-heist-dance-cave-09.webp",
    "meteor-heist-dance-cave-10.webp",
    "meteor-heist-dance-cave-11.webp",
    "meteor-heist-dance-cave-12.webp",
    "meteor-heist-dance-cave-13.webp",
    "meteor-heist-dance-cave-14.webp",
    "meteor-heist-dance-cave-15.webp",
    "meteor-heist-dance-cave-16.webp",
    "meteor-heist-dance-cave-17.webp",
    "meteor-heist-dance-cave-18.webp",
    "meteor-heist-dance-cave-19.webp",
    "meteor-heist-dance-cave-20.webp",
    "meteor-heist-dance-cave-21.webp",
    "meteor-heist-dance-cave-22.webp",
    "meteor-heist-dance-cave-23.webp",
  ],
};

const FULL_GALLERY_STACKS_RATS_NEST = {
  id: "stacks-rats-nest",
  order: -1.5,
  title: "Stacks @ Rats Nest",
  /* Keep Stacks in the full gallery, but out of the home flow. */
  homeFlowLeads: 0,
  sources: [
    "stacks-rats-nest-01.webp",
    "stacks-rats-nest-02.webp",
    "stacks-rats-nest-03.webp",
    "stacks-rats-nest-04.webp",
    "stacks-rats-nest-05.webp",
    "stacks-rats-nest-06.webp",
    "stacks-rats-nest-07.webp",
  ],
};

const FULL_GALLERY_PINNED_SHOW = {
  id: "swt-burdock",
  order: -1,
  title: "Sam William Thomas @ Burdock",
  /* Keep SWT in the full gallery, but out of the home flow. */
  homeFlowLeads: 0,
  sources: [
    "sam-william-thomas-burdock-01.webp",
    "sam-william-thomas-burdock-02.webp",
    "sam-william-thomas-burdock-03.webp",
    "sam-william-thomas-burdock-04.webp",
    "sam-william-thomas-burdock-05.webp",
    "sam-william-thomas-burdock-06.webp",
    "sam-william-thomas-burdock-07.webp",
    "sam-william-thomas-burdock-08.webp",
    "sam-william-thomas-burdock-09.webp",
  ],
};

const FULL_GALLERY_MICO_HARD_LUCK = {
  id: "mico-hard-luck",
  order: -3,
  title: "MICO @ Hard Luck",
  /* Rates / bio slideshow: 2nd tile in the folder grid. */
  ratesBioCycleSource: "mico-hard-luck-02.webp",
  sources: [
    "mico-hard-luck-01.webp",
    "mico-hard-luck-02.webp",
    "mico-hard-luck-03.webp",
    "mico-hard-luck-04.webp",
    "mico-hard-luck-05.webp",
    "mico-hard-luck-06.webp",
    "mico-hard-luck-07.webp",
    "mico-hard-luck-08.webp",
    "mico-hard-luck-09.webp",
    "mico-hard-luck-10.webp",
    "mico-hard-luck-11.webp",
    "mico-hard-luck-12.webp",
    "mico-hard-luck-13.webp",
    "mico-hard-luck-14.webp",
    "mico-hard-luck-15.webp",
    "mico-hard-luck-16.webp",
    "mico-hard-luck-17.webp",
    "mico-hard-luck-18.webp",
    "mico-hard-luck-19.webp",
    "mico-hard-luck-20.webp",
    "mico-hard-luck-21.webp",
  ],
};

const FULL_GALLERY_PINNED_SHOWS = [
  FULL_GALLERY_ARLO_PARKS_HISTORY,
  FULL_GALLERY_EZRA_COLLECTIVE_THE_CONCERT_HALL,
  FULL_GALLERY_LADY_MARGE_X_BASHT_LEES_PALACE,
  FULL_GALLERY_DANIELA_ANDRADE_MOD_CLUB,
  FULL_GALLERY_CONCRETE_BREAKS_STANDARD_TIME,
  FULL_GALLERY_LISTENING_ROOM,
  FULL_GALLERY_BIG_SPECIAL_THE_GARRISON,
  FULL_GALLERY_LADY_MARGE_DINAS,
  FULL_GALLERY_SUPERSTAR_CRUSH_DINAS,
  FULL_GALLERY_METEOR_HEIST_DANCE_CAVE,
  FULL_GALLERY_TAPLIN_THE_BABY_G,
  FULL_GALLERY_STACKS_RATS_NEST,
  FULL_GALLERY_PINNED_SHOW,
  FULL_GALLERY_MICO_HARD_LUCK,
];

function getPinnedShowById(id) {
  return FULL_GALLERY_PINNED_SHOWS.find((show) => show.id === id);
}

/** Leading shots per pinned folder used in the home flow (then scrambled). */
const HOME_FLOW_LEADS_PER_FOLDER = 4;
/** Fixed seed so the scramble is stable across reloads. */
const HOME_FLOW_SHUFFLE_SEED = 20260810;
/** First shots mobile (and desktop) users see when the flow opens. */
const HOME_FLOW_OPENING_PATHS = [
  "daniela-andrade-mod-club-01.webp",
  "arlo-parks-history-05.webp",
  "taplin-the-baby-g-01.webp",
  "listening-room-longboat-hall-04.webp",
];
const HOME_FLOW_OPENING_PATH = HOME_FLOW_OPENING_PATHS[0];
const HOME_FLOW_NO_ADJACENT_PREFIX = "daniela-andrade-mod-club-";
/** Push these shots later in the scramble (min fraction along the flow, after the opener). */
const HOME_FLOW_DEFERRED_PATHS = [
  { path: "meteor-heist-dance-cave-02.webp", minFraction: 0.45 },
];

function mulberry32(seed) {
  let t = seed >>> 0;
  return () => {
    t += 0x6d2b79f5;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffleDeterministic(items, seed) {
  const arr = [...items];
  const rand = mulberry32(seed);
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rand() * (i + 1));
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  return arr;
}

function pinHomeFlowOpeningPaths(items, openingPaths = HOME_FLOW_OPENING_PATHS) {
  const lead = openingPaths.filter((path) => items.includes(path));
  if (!lead.length) return items;
  const leadSet = new Set(lead);
  return [...lead, ...items.filter((path) => !leadSet.has(path))];
}

function isHomeFlowPathInGroup(path, prefix) {
  return typeof path === "string" && path.startsWith(prefix);
}

/** Keep same-show shots from sitting next to each other after the scramble. */
function separateAdjacentHomeFlowGroup(items, prefix, seed = HOME_FLOW_SHUFFLE_SEED) {
  if (!prefix || items.length < 3) return items;

  const isGroup = (path) => isHomeFlowPathInGroup(path, prefix);
  const group = [];
  const others = [];
  items.forEach((path) => {
    if (isGroup(path)) group.push(path);
    else others.push(path);
  });
  if (group.length <= 1 || !others.length) return items;

  const opening = isGroup(items[0]) ? group.shift() : null;
  const result = opening ? [opening] : [];
  others.forEach((path) => result.push(path));

  const lockCount = Math.min(HOME_FLOW_OPENING_PATHS.length, result.length);
  const rand = mulberry32((seed ^ 0x9e3779b9) >>> 0);
  group.forEach((path) => {
    const candidates = [];
    for (let i = lockCount; i <= result.length; i += 1) {
      const left = i > 0 ? result[i - 1] : null;
      const right = i < result.length ? result[i] : null;
      if (left && isGroup(left)) continue;
      if (right && isGroup(right)) continue;
      candidates.push(i);
    }
    const insertAt = candidates.length
      ? candidates[Math.floor(rand() * candidates.length)]
      : result.length;
    result.splice(insertAt, 0, path);
  });
  return result;
}

function deferHomeFlowPath(items, path, minFraction) {
  const idx = items.indexOf(path);
  if (idx < 0) return items;
  const minIndex = Math.max(
    HOME_FLOW_OPENING_PATHS.length,
    Math.min(items.length - 1, Math.floor(items.length * minFraction))
  );
  if (idx >= minIndex) return items;
  const next = items.filter((entry) => entry !== path);
  const insertAt = Math.min(minIndex, next.length);
  next.splice(insertAt, 0, path);
  return next;
}

function deferHomeFlowPaths(items, deferred = HOME_FLOW_DEFERRED_PATHS) {
  return deferred.reduce(
    (acc, rule) =>
      deferHomeFlowPath(acc, rule.path, Number.isFinite(rule.minFraction) ? rule.minFraction : 0.5),
    items
  );
}

function getHomeFlowLeadsForShow(show, leadsPerFolder) {
  if (Array.isArray(show.homeFlowSources) && show.homeFlowSources.length) {
    const allowed = new Set(show.sources || []);
    return show.homeFlowSources.filter(
      (path) => typeof path === "string" && path.length > 0 && allowed.has(path)
    );
  }
  const take = Number.isFinite(show.homeFlowLeads)
    ? Math.max(0, show.homeFlowLeads)
    : leadsPerFolder;
  return (show.sources || [])
    .filter((path) => typeof path === "string" && path.length > 0)
    .slice(0, take);
}

/**
 * Home flow images: leading shots from the latest gallery folders (pinned shows),
 * then scrambled so shows stay mixed.
 */
function buildHomeFlowItemsFromPinnedShows(
  shows = FULL_GALLERY_PINNED_SHOWS,
  leadsPerFolder = HOME_FLOW_LEADS_PER_FOLDER,
  seed = HOME_FLOW_SHUFFLE_SEED
) {
  const folders = [...shows].sort((a, b) => a.order - b.order);
  const leads = folders.flatMap((show) => getHomeFlowLeadsForShow(show, leadsPerFolder));
  return deferHomeFlowPaths(
    separateAdjacentHomeFlowGroup(
      pinHomeFlowOpeningPaths(shuffleDeterministic(leads, seed)),
      HOME_FLOW_NO_ADJACENT_PREFIX,
      seed
    )
  );
}

function dedupeFlowItems(items) {
  const seen = new Set();
  return items.filter((path) => {
    if (seen.has(path)) return false;
    seen.add(path);
    return true;
  });
}

const fullGalleryCustomGroupByPath = new Map();
FULL_GALLERY_PINNED_SHOWS.forEach((show) => {
  show.sources.forEach((path) => {
    fullGalleryCustomGroupByPath.set(path, {
      label: show.id,
      order: show.order,
    });
  });
});

const fullGalleryNumberedItems = [
  ...FULL_GALLERY_ARLO_PARKS_HISTORY.sources,
  ...FULL_GALLERY_EZRA_COLLECTIVE_THE_CONCERT_HALL.sources,
  ...FULL_GALLERY_LADY_MARGE_X_BASHT_LEES_PALACE.sources,
  ...FULL_GALLERY_DANIELA_ANDRADE_MOD_CLUB.sources,
  ...FULL_GALLERY_CONCRETE_BREAKS_STANDARD_TIME.sources,
  ...FULL_GALLERY_LISTENING_ROOM.sources,
  ...FULL_GALLERY_BIG_SPECIAL_THE_GARRISON.sources,
  ...FULL_GALLERY_LADY_MARGE_DINAS.sources,
  ...FULL_GALLERY_SUPERSTAR_CRUSH_DINAS.sources,
  ...FULL_GALLERY_METEOR_HEIST_DANCE_CAVE.sources,
  ...FULL_GALLERY_TAPLIN_THE_BABY_G.sources,
  ...FULL_GALLERY_STACKS_RATS_NEST.sources,
  ...FULL_GALLERY_PINNED_SHOW.sources,
  ...FULL_GALLERY_MICO_HARD_LUCK.sources,
  "boston-church-scandal-the-drake-01.webp",
  "boston-church-scandal-the-drake-02.webp",
  "boston-church-scandal-the-drake-03.webp",
  "boston-church-scandal-the-drake-04.webp",
  "boston-church-scandal-the-drake-05.webp",
  "boston-church-scandal-the-drake-06.webp",
  "daphne-the-drake-01.webp",
  "daphne-the-drake-02.webp",
  "daphne-the-drake-03.webp",
  "daphne-the-drake-04.webp",
  "daphne-the-drake-05.webp",
  "angelique-the-ivy-01.webp",
  "angelique-the-ivy-02.webp",
  "angelique-the-ivy-03.webp",
  "angelique-the-ivy-04.webp",
  "angelique-the-ivy-05.webp",
];

/** Used on full gallery page but not in the grid (e.g. page background). */
const FULL_GALLERY_PAGE_ONLY_PATHS = [
  "home-hero-backdrop.webp",
];

const FULL_GALLERY_PATH_SET = new Set([
  ...fullGalleryNumberedItems,
  ...FULL_GALLERY_PAGE_ONLY_PATHS,
]);

const FULL_GALLERY_PATH_ASPECTS = {
  "angelique-the-ivy-01.webp": 0.667,
  "angelique-the-ivy-02.webp": 0.667,
  "angelique-the-ivy-03.webp": 1.5,
  "angelique-the-ivy-04.webp": 1.5,
  "angelique-the-ivy-05.webp": 1.5,
  "arlo-parks-history-01.webp": 1.333,
  "arlo-parks-history-02.webp": 1.501,
  "arlo-parks-history-03.webp": 1.333,
  "arlo-parks-history-04.webp": 0.75,
  "arlo-parks-history-05.webp": 1.333,
  "arlo-parks-history-06.webp": 0.75,
  "arlo-parks-history-07.webp": 0.75,
  "arlo-parks-history-08.webp": 1.333,
  "arlo-parks-history-09.webp": 1.333,
  "arlo-parks-history-10.webp": 0.75,
  "arlo-parks-history-11.webp": 1.333,
  "arlo-parks-history-12.webp": 0.75,
  "arlo-parks-history-13.webp": 1.333,
  "arlo-parks-history-14.webp": 1.333,
  "arlo-parks-history-15.webp": 1.333,
  "arlo-parks-history-16.webp": 0.75,
  "arlo-parks-history-17.webp": 1.333,
  "arlo-parks-history-18.webp": 1.333,
  "arlo-parks-history-19.webp": 0.75,
  "arlo-parks-history-20.webp": 1.333,
  "arlo-parks-history-21.webp": 0.75,
  "arlo-parks-history-22.webp": 0.75,
  "arlo-parks-history-23.webp": 0.75,
  "arlo-parks-history-24.webp": 0.75,
  "arlo-parks-history-25.webp": 1.333,
  "arlo-parks-history-26.webp": 1.333,
  "arlo-parks-history-27.webp": 0.75,
  "arlo-parks-history-28.webp": 0.75,
  "arlo-parks-history-29.webp": 1.333,
  "arlo-parks-history-30.webp": 0.75,
  "arlo-parks-history-31.webp": 1.333,
  "arlo-parks-history-32.webp": 1.333,
  "arlo-parks-history-33.webp": 1.333,
  "arlo-parks-history-34.webp": 1.333,
  "arlo-parks-history-35.webp": 1.333,
  "arlo-parks-history-36.webp": 0.75,
  "arlo-parks-history-37.webp": 0.75,
  "arlo-parks-history-38.webp": 0.75,
  "big-special-the-garrison-01.webp": 1.5,
  "big-special-the-garrison-02.webp": 1.5,
  "big-special-the-garrison-03.webp": 1.5,
  "big-special-the-garrison-04.webp": 1.5,
  "big-special-the-garrison-05.webp": 0.667,
  "big-special-the-garrison-06.webp": 1.5,
  "big-special-the-garrison-07.webp": 0.667,
  "big-special-the-garrison-08.webp": 0.75,
  "big-special-the-garrison-09.webp": 0.667,
  "big-special-the-garrison-10.webp": 0.667,
  "big-special-the-garrison-11.webp": 1.5,
  "big-special-the-garrison-12.webp": 0.75,
  "boston-church-scandal-the-drake-01.webp": 0.667,
  "boston-church-scandal-the-drake-02.webp": 0.667,
  "boston-church-scandal-the-drake-03.webp": 0.667,
  "boston-church-scandal-the-drake-04.webp": 1.5,
  "boston-church-scandal-the-drake-05.webp": 1.5,
  "boston-church-scandal-the-drake-06.webp": 1.501,
  "concrete-breaks-standard-time-01.webp": 0.667,
  "concrete-breaks-standard-time-02.webp": 0.75,
  "concrete-breaks-standard-time-03.webp": 0.667,
  "concrete-breaks-standard-time-04.webp": 0.667,
  "concrete-breaks-standard-time-05.webp": 0.667,
  "concrete-breaks-standard-time-06.webp": 0.667,
  "concrete-breaks-standard-time-07.webp": 1.5,
  "concrete-breaks-standard-time-08.webp": 1.5,
  "concrete-breaks-standard-time-09.webp": 1.5,
  "concrete-breaks-standard-time-10.webp": 1.5,
  "concrete-breaks-standard-time-11.webp": 1.5,
  "concrete-breaks-standard-time-12.webp": 1.5,
  "concrete-breaks-standard-time-13.webp": 1.5,
  "concrete-breaks-standard-time-14.webp": 1.5,
  "concrete-breaks-standard-time-15.webp": 1.5,
  "concrete-breaks-standard-time-16.webp": 1.5,
  "concrete-breaks-standard-time-17.webp": 1.5,
  "concrete-breaks-standard-time-18.webp": 1.5,
  "concrete-breaks-standard-time-19.webp": 1.5,
  "concrete-breaks-standard-time-20.webp": 1.5,
  "concrete-breaks-standard-time-21.webp": 1.5,
  "concrete-breaks-standard-time-22.webp": 1.5,
  "concrete-breaks-standard-time-23.webp": 1.5,
  "concrete-breaks-standard-time-24.webp": 1.5,
  "concrete-breaks-standard-time-25.webp": 1.5,
  "concrete-breaks-standard-time-26.webp": 1.5,
  "concrete-breaks-standard-time-27.webp": 1.5,
  "concrete-breaks-standard-time-28.webp": 1.5,
  "concrete-breaks-standard-time-29.webp": 1.5,
  "concrete-breaks-standard-time-30.webp": 1.5,
  "concrete-breaks-standard-time-31.webp": 1.5,
  "concrete-breaks-standard-time-32.webp": 1.5,
  "concrete-breaks-standard-time-33.webp": 1.5,
  "daniela-andrade-mod-club-01.webp": 0.667,
  "daniela-andrade-mod-club-02.webp": 0.667,
  "daniela-andrade-mod-club-03.webp": 0.667,
  "daniela-andrade-mod-club-04.webp": 0.667,
  "daniela-andrade-mod-club-05.webp": 0.667,
  "daniela-andrade-mod-club-06.webp": 0.667,
  "daniela-andrade-mod-club-07.webp": 0.667,
  "daniela-andrade-mod-club-08.webp": 0.667,
  "daniela-andrade-mod-club-09.webp": 0.667,
  "daniela-andrade-mod-club-10.webp": 0.667,
  "daniela-andrade-mod-club-11.webp": 0.75,
  "daniela-andrade-mod-club-12.webp": 0.75,
  "daniela-andrade-mod-club-13.webp": 0.75,
  "daniela-andrade-mod-club-14.webp": 0.751,
  "daniela-andrade-mod-club-15.webp": 1.0,
  "daniela-andrade-mod-club-16.webp": 1.332,
  "daniela-andrade-mod-club-17.webp": 1.333,
  "daniela-andrade-mod-club-18.webp": 1.333,
  "daniela-andrade-mod-club-19.webp": 1.5,
  "daniela-andrade-mod-club-20.webp": 1.5,
  "daniela-andrade-mod-club-21.webp": 1.5,
  "daniela-andrade-mod-club-22.webp": 1.5,
  "daphne-the-drake-01.webp": 0.667,
  "daphne-the-drake-02.webp": 0.667,
  "daphne-the-drake-03.webp": 0.766,
  "daphne-the-drake-04.webp": 1.5,
  "daphne-the-drake-05.webp": 1.5,
  "ezra-collective-the-concert-hall-01.webp": 0.75,
  "ezra-collective-the-concert-hall-02.webp": 1.5,
  "ezra-collective-the-concert-hall-03.webp": 1.5,
  "ezra-collective-the-concert-hall-04.webp": 1.333,
  "ezra-collective-the-concert-hall-05.webp": 1.5,
  "ezra-collective-the-concert-hall-06.webp": 1.333,
  "ezra-collective-the-concert-hall-07.webp": 1.5,
  "ezra-collective-the-concert-hall-08.webp": 1.333,
  "ezra-collective-the-concert-hall-09.webp": 0.75,
  "ezra-collective-the-concert-hall-10.webp": 1.5,
  "ezra-collective-the-concert-hall-11.webp": 0.75,
  "ezra-collective-the-concert-hall-12.webp": 0.75,
  "ezra-collective-the-concert-hall-13.webp": 1.5,
  "ezra-collective-the-concert-hall-14.webp": 1.333,
  "ezra-collective-the-concert-hall-15.webp": 1.5,
  "ezra-collective-the-concert-hall-16.webp": 0.75,
  "ezra-collective-the-concert-hall-17.webp": 0.75,
  "ezra-collective-the-concert-hall-18.webp": 0.75,
  "ezra-collective-the-concert-hall-19.webp": 0.75,
  "ezra-collective-the-concert-hall-20.webp": 0.75,
  "ezra-collective-the-concert-hall-21.webp": 0.75,
  "ezra-collective-the-concert-hall-22.webp": 0.75,
  "gallery-page-backdrop.webp": 1.5,
  "home-hero-backdrop.webp": 0.481,
  "lady-marge-dinas-tavern-01.webp": 1.5,
  "lady-marge-dinas-tavern-02.webp": 1.5,
  "lady-marge-dinas-tavern-03.webp": 1.5,
  "lady-marge-dinas-tavern-04.webp": 1.5,
  "lady-marge-dinas-tavern-05.webp": 1.5,
  "lady-marge-dinas-tavern-06.webp": 1.5,
  "lady-marge-dinas-tavern-07.webp": 1.5,
  "lady-marge-dinas-tavern-08.webp": 1.5,
  "lady-marge-dinas-tavern-09.webp": 1.5,
  "lady-marge-dinas-tavern-10.webp": 1.5,
  "lady-marge-dinas-tavern-11.webp": 1.5,
  "lady-marge-dinas-tavern-12.webp": 1.5,
  "lady-marge-dinas-tavern-13.webp": 1.5,
  "lady-marge-dinas-tavern-14.webp": 0.75,
  "lady-marge-dinas-tavern-15.webp": 1.5,
  "lady-marge-dinas-tavern-16.webp": 1.5,
  "lady-marge-x-basht-lees-palace-01.webp": 1.5,
  "lady-marge-x-basht-lees-palace-02.webp": 0.75,
  "lady-marge-x-basht-lees-palace-03.webp": 0.75,
  "lady-marge-x-basht-lees-palace-04.webp": 0.75,
  "lady-marge-x-basht-lees-palace-05.webp": 1.5,
  "lady-marge-x-basht-lees-palace-06.webp": 1.5,
  "lady-marge-x-basht-lees-palace-07.webp": 0.75,
  "lady-marge-x-basht-lees-palace-08.webp": 1.5,
  "lady-marge-x-basht-lees-palace-09.webp": 1.5,
  "lady-marge-x-basht-lees-palace-10.webp": 1.5,
  "lady-marge-x-basht-lees-palace-11.webp": 1.5,
  "lady-marge-x-basht-lees-palace-12.webp": 1.333,
  "lady-marge-x-basht-lees-palace-13.webp": 1.5,
  "lady-marge-x-basht-lees-palace-14.webp": 1.5,
  "lady-marge-x-basht-lees-palace-15.webp": 1.5,
  "lady-marge-x-basht-lees-palace-16.webp": 1.333,
  "lady-marge-x-basht-lees-palace-17.webp": 1.5,
  "lady-marge-x-basht-lees-palace-18.webp": 1.333,
  "lady-marge-x-basht-lees-palace-19.webp": 1.5,
  "lady-marge-x-basht-lees-palace-20.webp": 1.778,
  "lady-marge-x-basht-lees-palace-21.webp": 1.5,
  "lady-marge-x-basht-lees-palace-22.webp": 1.5,
  "lady-marge-x-basht-lees-palace-23.webp": 1.5,
  "lady-marge-x-basht-lees-palace-24.webp": 1.5,
  "listening-room-longboat-hall-01.webp": 0.667,
  "listening-room-longboat-hall-02.webp": 0.667,
  "listening-room-longboat-hall-03.webp": 0.667,
  "listening-room-longboat-hall-04.webp": 0.667,
  "listening-room-longboat-hall-05.webp": 0.667,
  "listening-room-longboat-hall-06.webp": 0.667,
  "listening-room-longboat-hall-07.webp": 0.667,
  "listening-room-longboat-hall-08.webp": 1.5,
  "listening-room-longboat-hall-09.webp": 1.5,
  "listening-room-longboat-hall-10.webp": 1.5,
  "listening-room-longboat-hall-11.webp": 0.667,
  "listening-room-longboat-hall-12.webp": 1.5,
  "listening-room-longboat-hall-13.webp": 1.5,
  "listening-room-longboat-hall-14.webp": 0.667,
  "listening-room-longboat-hall-15.webp": 0.667,
  "listening-room-longboat-hall-16.webp": 1.5,
  "listening-room-longboat-hall-17.webp": 0.667,
  "listening-room-longboat-hall-18.webp": 0.667,
  "listening-room-longboat-hall-19.webp": 1.5,
  "listening-room-longboat-hall-20.webp": 1.5,
  "mico-hard-luck-01.webp": 0.75,
  "mico-hard-luck-02.webp": 0.75,
  "mico-hard-luck-03.webp": 0.75,
  "mico-hard-luck-04.webp": 0.75,
  "mico-hard-luck-05.webp": 0.75,
  "mico-hard-luck-06.webp": 0.75,
  "mico-hard-luck-07.webp": 0.75,
  "mico-hard-luck-08.webp": 0.75,
  "mico-hard-luck-09.webp": 0.75,
  "mico-hard-luck-10.webp": 0.75,
  "mico-hard-luck-11.webp": 0.75,
  "mico-hard-luck-12.webp": 0.75,
  "mico-hard-luck-13.webp": 0.75,
  "mico-hard-luck-14.webp": 0.75,
  "mico-hard-luck-15.webp": 1.332,
  "mico-hard-luck-16.webp": 1.333,
  "mico-hard-luck-17.webp": 1.332,
  "mico-hard-luck-18.webp": 1.332,
  "mico-hard-luck-19.webp": 1.333,
  "mico-hard-luck-20.webp": 1.5,
  "mico-hard-luck-21.webp": 1.5,
  "sam-william-thomas-burdock-01.webp": 1.5,
  "sam-william-thomas-burdock-02.webp": 1.5,
  "sam-william-thomas-burdock-03.webp": 0.667,
  "sam-william-thomas-burdock-04.webp": 0.667,
  "sam-william-thomas-burdock-05.webp": 1.0,
  "sam-william-thomas-burdock-06.webp": 1.0,
  "sam-william-thomas-burdock-07.webp": 1.5,
  "sam-william-thomas-burdock-08.webp": 1.5,
  "sam-william-thomas-burdock-09.webp": 1.5,
  "stacks-rats-nest-01.webp": 0.667,
  "stacks-rats-nest-02.webp": 0.667,
  "stacks-rats-nest-03.webp": 1.261,
  "stacks-rats-nest-04.webp": 1.5,
  "stacks-rats-nest-05.webp": 0.667,
  "stacks-rats-nest-06.webp": 0.667,
  "stacks-rats-nest-07.webp": 0.667,
  "taplin-the-baby-g-01.webp": 0.75,
  "taplin-the-baby-g-02.webp": 0.75,
  "taplin-the-baby-g-03.webp": 1.333,
  "taplin-the-baby-g-04.webp": 1.333,
  "taplin-the-baby-g-05.webp": 0.75,
  "taplin-the-baby-g-06.webp": 0.75,
  "taplin-the-baby-g-07.webp": 1.0,
  "taplin-the-baby-g-08.webp": 1.333,
  "taplin-the-baby-g-09.webp": 1.333,
  "taplin-the-baby-g-10.webp": 1.333,
  "taplin-the-baby-g-11.webp": 1.333,
  "taplin-the-baby-g-12.webp": 1.333,
  "taplin-the-baby-g-13.webp": 1.333,
  "taplin-the-baby-g-14.webp": 1.333,
  "taplin-the-baby-g-15.webp": 1.333,
  "taplin-the-baby-g-16.webp": 1.333,
  "taplin-the-baby-g-17.webp": 1.333,
  "taplin-the-baby-g-18.webp": 1.333,
  "taplin-the-baby-g-19.webp": 1.333,
  "taplin-the-baby-g-20.webp": 1.333,
  "taplin-the-baby-g-21.webp": 0.75,
  "taplin-the-baby-g-22.webp": 1.333,
  "taplin-the-baby-g-23.webp": 1.333,
  "taplin-the-baby-g-24.webp": 1.333,
  "taplin-the-baby-g-25.webp": 0.75,
  "taplin-the-baby-g-26.webp": 1.5,
  "taplin-the-baby-g-27.webp": 1.333,
  "superstar-crush-dinas-tavern-01.webp": 0.667,
  "superstar-crush-dinas-tavern-02.webp": 0.75,
  "superstar-crush-dinas-tavern-03.webp": 0.667,
  "superstar-crush-dinas-tavern-04.webp": 0.667,
  "superstar-crush-dinas-tavern-05.webp": 0.667,
  "superstar-crush-dinas-tavern-06.webp": 0.667,
  "superstar-crush-dinas-tavern-07.webp": 1.5,
  "superstar-crush-dinas-tavern-08.webp": 1.5,
  "superstar-crush-dinas-tavern-09.webp": 1.0,
  "superstar-crush-dinas-tavern-10.webp": 1.0,
  "superstar-crush-dinas-tavern-11.webp": 1.5,
  "superstar-crush-dinas-tavern-12.webp": 1.5,
  "superstar-crush-dinas-tavern-13.webp": 1.5,
  "superstar-crush-dinas-tavern-14.webp": 0.667,
  "superstar-crush-dinas-tavern-15.webp": 0.667,
  "meteor-heist-dance-cave-01.webp": 0.667,
  "meteor-heist-dance-cave-02.webp": 0.75,
  "meteor-heist-dance-cave-03.webp": 0.667,
  "meteor-heist-dance-cave-04.webp": 0.75,
  "meteor-heist-dance-cave-05.webp": 0.75,
  "meteor-heist-dance-cave-06.webp": 0.75,
  "meteor-heist-dance-cave-07.webp": 0.75,
  "meteor-heist-dance-cave-08.webp": 0.75,
  "meteor-heist-dance-cave-09.webp": 0.75,
  "meteor-heist-dance-cave-10.webp": 0.75,
  "meteor-heist-dance-cave-11.webp": 0.75,
  "meteor-heist-dance-cave-12.webp": 0.75,
  "meteor-heist-dance-cave-13.webp": 1.333,
  "meteor-heist-dance-cave-14.webp": 1.333,
  "meteor-heist-dance-cave-15.webp": 1.333,
  "meteor-heist-dance-cave-16.webp": 1.333,
  "meteor-heist-dance-cave-17.webp": 1.333,
  "meteor-heist-dance-cave-18.webp": 1.333,
  "meteor-heist-dance-cave-19.webp": 1.333,
  "meteor-heist-dance-cave-20.webp": 1.333,
  "meteor-heist-dance-cave-21.webp": 1.5,
  "meteor-heist-dance-cave-22.webp": 1.5,
  "meteor-heist-dance-cave-23.webp": 1.5,
  "zach-savage-portrait.webp": 1.5,
  "zach-savage-portrait-mobile.webp": 0.8,
};

function getPathAspectRatio(path) {
  const aspect = FULL_GALLERY_PATH_ASPECTS[path];
  return Number.isFinite(aspect) && aspect > 0 ? aspect : null;
}

function isPathLandscape(path) {
  const aspect = getPathAspectRatio(path);
  return aspect !== null && aspect >= 1;
}

function pairPathsByClosestAspect(paths) {
  if (paths.length <= 1) return [...paths];
  const unpaired = [...paths];
  const result = [];
  while (unpaired.length >= 2) {
    let bestI = 0;
    let bestJ = 1;
    let bestDiff = Infinity;
    for (let i = 0; i < unpaired.length; i += 1) {
      const aspectI = getPathAspectRatio(unpaired[i]) ?? 0.75;
      for (let j = i + 1; j < unpaired.length; j += 1) {
        const aspectJ = getPathAspectRatio(unpaired[j]) ?? 0.75;
        const diff = Math.abs(aspectI - aspectJ);
        if (diff < bestDiff) {
          bestDiff = diff;
          bestI = i;
          bestJ = j;
        }
      }
    }
    result.push(unpaired[bestI], unpaired[bestJ]);
    unpaired.splice(bestJ, 1);
    unpaired.splice(bestI, 1);
  }
  if (unpaired.length) result.push(unpaired[0]);
  return result;
}

function findBestSameOrientationPair(paths) {
  if (paths.length < 2) return null;
  let bestI = 0;
  let bestJ = 1;
  let bestDiff = Infinity;
  for (let i = 0; i < paths.length; i += 1) {
    const aspectI = getPathAspectRatio(paths[i]) ?? 0.75;
    for (let j = i + 1; j < paths.length; j += 1) {
      if (isPathLandscape(paths[i]) !== isPathLandscape(paths[j])) continue;
      const aspectJ = getPathAspectRatio(paths[j]) ?? 0.75;
      const diff = Math.abs(aspectI - aspectJ);
      if (diff < bestDiff) {
        bestDiff = diff;
        bestI = i;
        bestJ = j;
      }
    }
  }
  if (!Number.isFinite(bestDiff)) return null;
  return [paths[bestI], paths[bestJ]];
}

/** Pair same-orientation images by closest aspect ratio so 2-col rows align in height. */
function sortPathsForPairedGridLayout(paths, options = {}) {
  const lockFirst = Math.max(0, options.lockFirst ?? 0);
  const useBestPreviewPair = options.useBestPreviewPair ?? false;
  if (!paths?.length) return [];

  let locked = [];
  let rest = [...paths];

  if (useBestPreviewPair) {
    const previewPair = findBestSameOrientationPair(paths);
    if (previewPair) {
      locked = previewPair;
      const lockedSet = new Set(previewPair);
      rest = paths.filter((path) => !lockedSet.has(path));
    }
  } else if (lockFirst > 0) {
    locked = paths.slice(0, Math.min(lockFirst, paths.length));
    rest = paths.slice(locked.length);
  }

  const portraits = rest.filter((path) => !isPathLandscape(path));
  const landscapes = rest.filter((path) => isPathLandscape(path));
  return [
    ...locked,
    ...pairPathsByClosestAspect(portraits),
    ...pairPathsByClosestAspect(landscapes),
  ];
}

function getNumberedFolderSortedSources(label, collectedSources) {
  const explicit = FULL_GALLERY_NUMBERED_FOLDER_SOURCE_ORDER[label];
  if (!explicit?.length) {
    return sortPathsForPairedGridLayout(collectedSources, { useBestPreviewPair: true });
  }

  const inFolder = new Set(collectedSources);
  const ordered = explicit.filter((path) => inFolder.has(path));
  const remainder = collectedSources.filter((path) => !ordered.includes(path));
  return sortPathsForPairedGridLayout([...ordered, ...remainder], {
    lockFirst: Math.min(2, ordered.length),
  });
}

function isInFullGallery(path) {
  return FULL_GALLERY_PATH_SET.has(path);
}

/** Contact section background — must be full-gallery images only. */
const CONTACT_BG_HERO_PATH = "daniela-andrade-mod-club-20.webp";
const CONTACT_BG_IMAGES = [
  CONTACT_BG_HERO_PATH,
  "stacks-rats-nest-01.webp",
  "listening-room-longboat-hall-01.webp",
  "stacks-rats-nest-03.webp",
  "boston-church-scandal-the-drake-05.webp",
  "sam-william-thomas-burdock-03.webp",
];

const mediaItems = dedupeFlowItems(buildHomeFlowItemsFromPinnedShows()).filter(isInFullGallery);

let activeGalleryItems = mediaItems;
const fullGalleryExpandedGroups = new Set();
const fullGallerySectionTitles = {
  [FULL_GALLERY_ARLO_PARKS_HISTORY.id]: FULL_GALLERY_ARLO_PARKS_HISTORY.title,
  [FULL_GALLERY_EZRA_COLLECTIVE_THE_CONCERT_HALL.id]: FULL_GALLERY_EZRA_COLLECTIVE_THE_CONCERT_HALL.title,
  [FULL_GALLERY_LADY_MARGE_X_BASHT_LEES_PALACE.id]: FULL_GALLERY_LADY_MARGE_X_BASHT_LEES_PALACE.title,
  [FULL_GALLERY_DANIELA_ANDRADE_MOD_CLUB.id]: FULL_GALLERY_DANIELA_ANDRADE_MOD_CLUB.title,
  [FULL_GALLERY_CONCRETE_BREAKS_STANDARD_TIME.id]: FULL_GALLERY_CONCRETE_BREAKS_STANDARD_TIME.title,
  [FULL_GALLERY_LISTENING_ROOM.id]: FULL_GALLERY_LISTENING_ROOM.title,
  [FULL_GALLERY_BIG_SPECIAL_THE_GARRISON.id]: FULL_GALLERY_BIG_SPECIAL_THE_GARRISON.title,
  [FULL_GALLERY_LADY_MARGE_DINAS.id]: FULL_GALLERY_LADY_MARGE_DINAS.title,
  [FULL_GALLERY_SUPERSTAR_CRUSH_DINAS.id]: FULL_GALLERY_SUPERSTAR_CRUSH_DINAS.title,
  [FULL_GALLERY_METEOR_HEIST_DANCE_CAVE.id]: FULL_GALLERY_METEOR_HEIST_DANCE_CAVE.title,
  [FULL_GALLERY_TAPLIN_THE_BABY_G.id]: FULL_GALLERY_TAPLIN_THE_BABY_G.title,
  [FULL_GALLERY_STACKS_RATS_NEST.id]: FULL_GALLERY_STACKS_RATS_NEST.title,
  [FULL_GALLERY_PINNED_SHOW.id]: FULL_GALLERY_PINNED_SHOW.title,
  [FULL_GALLERY_MICO_HARD_LUCK.id]: FULL_GALLERY_MICO_HARD_LUCK.title,
  "1": "Boston Church Scandal @ The Drake",
  "2": "DAPHNE @ The Drake",
  "4": "Angelique @ The Ivy",
};

/** Descriptive alt text for gallery photographs, keyed by asset filename. */
const photoAltTextByPath = new Map();

function registerShowAltText(title, sources) {
  const showName = String(title).replace(" @ ", " at ");
  sources.forEach((path, index) => {
    photoAltTextByPath.set(
      path,
      `${showName} — live concert photo ${index + 1} of ${sources.length} by Zach Savage`
    );
  });
}

FULL_GALLERY_PINNED_SHOWS.forEach((show) => registerShowAltText(show.title, show.sources));
Object.entries(FULL_GALLERY_NUMBERED_SHOW_SOURCES).forEach(([label, sources]) => {
  registerShowAltText(fullGallerySectionTitles[label] || "Live show", sources);
});
photoAltTextByPath.set(
  "zach-savage-portrait.webp",
  "Portrait of Zach Savage, Toronto concert and event photographer"
);
photoAltTextByPath.set(
  "zach-savage-portrait-mobile.webp",
  "Portrait of Zach Savage, Toronto concert and event photographer"
);

/** Alt text for a photo path; decorative backdrops keep an empty alt. */
function getPhotoAltText(assetPath) {
  const key = (normalizeAssetPath(assetPath).split("/").pop() || "").trim();
  return photoAltTextByPath.get(key) || "";
}

/** Paired preview + same-height rows (same layout rules as DAPHNE / folder "2"). */
const FULL_GALLERY_NUMBERED_FOLDER_SOURCE_ORDER = {
  "1": [
    "boston-church-scandal-the-drake-01.webp",
    "boston-church-scandal-the-drake-02.webp",
    "boston-church-scandal-the-drake-03.webp",
    "boston-church-scandal-the-drake-04.webp",
    "boston-church-scandal-the-drake-05.webp",
    "boston-church-scandal-the-drake-06.webp",
  ],
  "2": [
    "daphne-the-drake-01.webp",
    "daphne-the-drake-02.webp",
    "daphne-the-drake-03.webp",
    "daphne-the-drake-04.webp",
    "daphne-the-drake-05.webp",
  ],
};

const ALL_FLOW_ROW_IDS = ["row-top", "row-bottom"];

function getActiveFlowRowIds() {
  return isFlowMobileLayout() ? ["row-top"] : ALL_FLOW_ROW_IDS;
}

function isMobileSingleFlowRow() {
  return getActiveFlowRowIds().length === 1;
}

let lastFlowLayoutMode = null;

function getFlowLayoutMode() {
  return isMobileSingleFlowRow() ? "mobile-single" : "desktop-dual";
}

function syncFlowLayoutModeTracking() {
  lastFlowLayoutMode = getFlowLayoutMode();
}

function hasFlowLayoutModeChange() {
  const mode = getFlowLayoutMode();
  if (lastFlowLayoutMode === null) {
    lastFlowLayoutMode = mode;
    return false;
  }
  if (lastFlowLayoutMode === mode) return false;
  lastFlowLayoutMode = mode;
  return true;
}

function getItemsForFlowRow(rowIndex) {
  const entries = mediaItems.map((item, mediaIndex) => ({ item, mediaIndex }));
  if (isMobileSingleFlowRow()) return entries;
  return entries.filter(({ mediaIndex }) =>
    rowIndex === 0 ? mediaIndex % 2 === 0 : mediaIndex % 2 === 1
  );
}
/** First N tiles per flow row (top + bottom = 6) — eager decode + GPU layer for Instagram WebKit. */
const FLOW_PRIORITY_TILES_PER_ROW = 3;
const FULL_GALLERY_PRIORITY_TILE_COUNT = 6;

function buildFlowPriorityPreloadPaths(
  maxCount = FLOW_PRIORITY_TILES_PER_ROW * getActiveFlowRowIds().length
) {
  const rowIds = getActiveFlowRowIds();
  const perRow = Math.ceil(maxCount / rowIds.length);
  const paths = [];
  for (let slot = 0; slot < perRow && paths.length < maxCount; slot += 1) {
    for (let row = 0; row < rowIds.length && paths.length < maxCount; row += 1) {
      const mediaIndex = slot * rowIds.length + row;
      const item = mediaItems[mediaIndex];
      if (typeof item === "string") paths.push(item);
    }
  }
  return paths.slice(0, maxCount);
}

/** Pre-decode images inside a grid/tile so scroll-back doesn't flash empty in WebKit. */
function warmGalleryGridImages(root) {
  if (!root) return;
  root.querySelectorAll("img").forEach((img) => {
    if (!img.src) return;
    if (img.complete && img.decode) {
      img.decode().catch(() => {});
      return;
    }
    img.addEventListener("load", () => img.decode?.().catch(() => {}), { once: true });
  });
}

/** Decode flow images after layout so WebKit keeps bitmaps when scrolling back. */
function warmFlowImages(rowsState) {
  if (!rowsState?.length) return;
  rowsState.forEach((rowState) => {
    rowState.mediaElements?.forEach((tile) => {
      warmGalleryGridImages(tile);
    });
  });
}

const GALLERY_FOLDER_PREVIEW_ATTR = "data-gallery-folder-preview";

/** Phone-width closed preview (desktop/laptop use the default preview list). */
function isGalleryMobilePreview() {
  return window.innerWidth <= 768;
}

/** Active closed-preview path list for a pinned show (mobile override when set). */
function getPinnedShowPreviewSources(show) {
  if (!show) return null;
  if (
    isGalleryMobilePreview() &&
    Array.isArray(show.previewSourcesMobile) &&
    show.previewSourcesMobile.length
  ) {
    return show.previewSourcesMobile;
  }
  if (Array.isArray(show.previewSources) && show.previewSources.length) {
    return show.previewSources;
  }
  return null;
}

/**
 * Closed-folder preview count. Default: first four images.
 * A pinned show can set `previewCount` or `previewSources` to override
 * (e.g. Arlo Parks, Ezra Collective).
 */
function getGalleryFolderPreviewCount(folderLabel) {
  if (folderLabel) {
    const show = getPinnedShowById(folderLabel);
    const previewSources = getPinnedShowPreviewSources(show);
    if (previewSources?.length) return previewSources.length;
    if (Number.isFinite(show?.previewCount) && show.previewCount > 0) {
      return show.previewCount;
    }
  }
  return 4;
}

/** Paths shown while a folder is closed. */
function getGalleryFolderPreviewPaths(folderLabel, sources = []) {
  const show = folderLabel ? getPinnedShowById(folderLabel) : null;
  const previewSources = getPinnedShowPreviewSources(show);
  if (previewSources?.length) return previewSources.slice();
  return sources.slice(0, getGalleryFolderPreviewCount(folderLabel));
}

/** Remaining paths loaded when a folder expands. */
function getGalleryFolderExtraPaths(folderLabel, sources = []) {
  const previewSet = new Set(getGalleryFolderPreviewPaths(folderLabel, sources));
  return sources.filter((path) => !previewSet.has(path));
}

function getGalleryFolderPreviewAssetPaths() {
  const paths = [];
  FULL_GALLERY_PINNED_SHOWS.forEach((show) => {
    const listed = new Set();
    if (Array.isArray(show.previewSources)) {
      show.previewSources.forEach((path) => listed.add(path));
    }
    if (Array.isArray(show.previewSourcesMobile)) {
      show.previewSourcesMobile.forEach((path) => listed.add(path));
    }
    if (listed.size) {
      listed.forEach((path) => paths.push(path));
      return;
    }
    getGalleryFolderPreviewPaths(show.id, show.sources).forEach((path) => paths.push(path));
  });

  const byNumberGroup = new Map();
  fullGalleryNumberedItems.forEach((item) => {
    if (typeof item !== "string") return;
    if (fullGalleryCustomGroupByPath.has(item)) return;
    const group = getNumberedShowGroup(item);
    if (!group) return;
    if (!byNumberGroup.has(group)) byNumberGroup.set(group, []);
    byNumberGroup.get(group).push(item);
  });
  const numberedPreviewCount = getGalleryFolderPreviewCount();
  byNumberGroup.forEach((items) => {
    items.slice(0, numberedPreviewCount).forEach((path) => paths.push(path));
  });

  return [...new Set(paths)];
}

/** One folder = one ordered source list (pinned shows + numbered buckets). */
function getFullGalleryFolderDefinitions() {
  const folders = FULL_GALLERY_PINNED_SHOWS.map((show) => ({
    label: show.id,
    order: show.order,
    sources: sortPathsForPairedGridLayout(show.sources, {
      lockFirst: show.preserveSourceOrder ? show.sources.length : 2,
    }),
  }));

  const byNumber = new Map();
  fullGalleryNumberedItems.forEach((path) => {
    if (typeof path !== "string") return;
    if (fullGalleryCustomGroupByPath.has(path)) return;
    const group = getNumberedShowGroup(path);
    if (!group) return;
    if (!byNumber.has(group)) byNumber.set(group, []);
    byNumber.get(group).push(path);
  });
  byNumber.forEach((sources, label) => {
    folders.push({
      label,
      order: Number(label),
      sources: getNumberedFolderSortedSources(label, sources),
    });
  });

  return folders.sort((a, b) => a.order - b.order);
}

/** Artist / show name for UI copy — text before " @ " when present. */
function getGalleryFolderArtistName(title) {
  const raw = String(title || "").trim();
  if (!raw) return "";
  const at = raw.indexOf(" @ ");
  return (at >= 0 ? raw.slice(0, at) : raw).trim();
}

let galleryFolderByPathCache = null;

/** Map an asset path to its gallery folder label + title. */
function findGalleryFolderForPath(path) {
  const key = normalizeAssetPath(path);
  if (!key) return null;

  if (!galleryFolderByPathCache) {
    galleryFolderByPathCache = new Map();
    FULL_GALLERY_PINNED_SHOWS.forEach((show) => {
      (show.sources || []).forEach((source) => {
        galleryFolderByPathCache.set(normalizeAssetPath(source), {
          label: show.id,
          title: show.title,
        });
      });
    });
    Object.entries(FULL_GALLERY_NUMBERED_SHOW_SOURCES).forEach(([label, sources]) => {
      const title = fullGallerySectionTitles[label] || `Show ${label}`;
      sources.forEach((source) => {
        galleryFolderByPathCache.set(normalizeAssetPath(source), { label, title });
      });
    });
  }

  return galleryFolderByPathCache.get(key) || null;
}

function getLightboxGalleryLinkEl() {
  return lightbox?.querySelector(".lightbox__gallery-link") || null;
}

function hideLightboxGalleryLink() {
  const link = getLightboxGalleryLinkEl();
  if (!link) return;
  link.hidden = true;
  link.removeAttribute("href");
  link.textContent = "";
  link.setAttribute("aria-label", "View show in gallery");
}

/** Home flow lightbox only: top-left “View {artist}” deep-link to that folder. */
function updateLightboxGalleryLink(item) {
  const link = getLightboxGalleryLinkEl();
  if (!link) return;

  if (!document.body.classList.contains("page-home") || typeof item !== "string") {
    hideLightboxGalleryLink();
    return;
  }

  const folder = findGalleryFolderForPath(item);
  const artist = getGalleryFolderArtistName(folder?.title);
  if (!folder?.label || !artist) {
    hideLightboxGalleryLink();
    return;
  }

  const label = `View ${artist}`;
  link.hidden = false;
  link.href = `full-gallery.html#folder-${encodeURIComponent(folder.label)}`;
  link.textContent = label;
  link.setAttribute("aria-label", label);
}

/** Deep-link: #folder-{id} scrolls to and expands that gallery section. */
function focusGalleryFolderFromHash() {
  if (!document.body.classList.contains("page-full-gallery")) return false;
  const raw = (window.location.hash || "").trim();
  if (!raw.startsWith("#folder-")) return false;
  let label = raw.slice("#folder-".length);
  try {
    label = decodeURIComponent(label);
  } catch (_e) {
    /* keep raw label */
  }
  if (!label) return false;

  const section = document.querySelector(
    `.portfolio-date-group[data-folder-label="${CSS.escape(label)}"]`
  );
  if (!section) return false;

  section.id = `folder-${label}`;
  if (typeof section.expandFolder === "function") {
    section.expandFolder();
  }
  // Expand changes layout height — scroll after the open class is applied.
  requestAnimationFrame(() => {
    scrollToFolderPreview(section);
  });
  return true;
}

function getMediaIndexForAssetPath(path) {
  const idx = fullGalleryNumberedItems.indexOf(path);
  return idx >= 0 ? idx : 0;
}

function createGridTilesFromPaths(paths) {
  return paths.map((path) => createGridTile(path, getMediaIndexForAssetPath(path)));
}

function getFullGalleryBootImagePaths() {
  return [...new Set([HOME_PAGE_BG_PATH, ...getGalleryFolderPreviewAssetPaths()])];
}

const preparedGalleryFolderGroups = new Set();
let galleryFolderGroupObserver = null;

let galleryFolderPreviewPathSet = null;

function getGalleryFolderPreviewPathSet() {
  if (!galleryFolderPreviewPathSet) {
    galleryFolderPreviewPathSet = new Set(getGalleryFolderPreviewAssetPaths());
  }
  return galleryFolderPreviewPathSet;
}

function isGalleryFolderPreviewPath(path) {
  return getGalleryFolderPreviewPathSet().has(path);
}

function retainGalleryFolderPreviewTile(tile) {
  if (!tile) return;
  tile.setAttribute(GALLERY_FOLDER_PREVIEW_ATTR, "true");
  const path = getTileAssetPath(tile);
  const img = tile.querySelector("img");
  if (img && path) {
    assignPinnedImageAttributes(img, path);
  }
  markTilePriorityRender(tile);
}

function retainGalleryFolderPreviewTiles(tiles) {
  if (!tiles?.length) return;
  tiles.forEach(retainGalleryFolderPreviewTile);
}

function warmGalleryFolderPreviewTiles(root) {
  if (!root) return;
  root.querySelectorAll(`[${GALLERY_FOLDER_PREVIEW_ATTR}]`).forEach((tile) => {
    warmGalleryGridImages(tile);
  });
}

/** Build expanded folder tiles synchronously (call before revealing the container). */
function ensureGalleryFolderExpandedDom(extraInner, extraPaths) {
  if (!extraInner || !extraPaths?.length) return [];

  let tiles = Array.from(extraInner.querySelectorAll(".media-item"));
  if (!tiles.length) {
    tiles = createGridTilesFromPaths(extraPaths);
    const folderLabel =
      extraInner.closest("[data-folder-label]")?.dataset?.folderLabel || "";
    const show = folderLabel ? getPinnedShowById(folderLabel) : null;
    const expandSpreads = Array.isArray(show?.expandSpreadSources)
      ? show.expandSpreadSources
      : [];
    renderFolderBody(extraInner, tiles, expandSpreads);
  }

  tiles.forEach((tile) => {
    const path = getTileAssetPath(tile);
    const img = tile.querySelector("img");
    if (img && path) {
      assignPinnedImageAttributes(img, path);
    }
  });

  return tiles;
}

async function loadGalleryFolderExpandedImages(extraInner, extraPaths) {
  const tiles = ensureGalleryFolderExpandedDom(extraInner, extraPaths);
  if (!tiles.length) return;

  await pinImagePaths(extraPaths, { concurrency: extraPaths.length });
  appendImageMemoryKeeper(extraPaths);

  tiles.forEach((tile) => {
    const path = getTileAssetPath(tile);
    const img = tile.querySelector("img");
    if (img && path) {
      assignPinnedImageAttributes(img, path);
    }
    markTilePriorityRender(tile);
  });

  refreshPinnedImageSources(extraInner);
  await Promise.all(tiles.map((tile) => ensureDomImagesDecoded(tile)));
  warmGalleryGridImages(extraInner);
  refineFullGalleryFolderRowHeights(extraInner);
}

/** Decode + warm folder preview tiles when scrolled near (blobs pinned at boot). */
async function warmGalleryFolderSection(section, label) {
  if (!section || preparedGalleryFolderGroups.has(label)) return;
  preparedGalleryFolderGroups.add(label);

  section.querySelectorAll(`[${GALLERY_FOLDER_PREVIEW_ATTR}]`).forEach((tile) => {
    retainGalleryFolderPreviewTile(tile);
  });
  refreshPinnedImageSources(section);
  const rowsWrap = section.querySelector(".portfolio-date-rows");
  if (rowsWrap) {
    await ensureDomImagesDecoded(rowsWrap);
    warmGalleryGridImages(rowsWrap);
  }
}

function disconnectGalleryFolderGroupObservers() {
  galleryFolderGroupObserver?.disconnect();
  galleryFolderGroupObserver = null;
}

function ensureGalleryFolderGroupObservers(grid) {
  if (!grid || !("IntersectionObserver" in window)) return;

  disconnectGalleryFolderGroupObservers();
  galleryFolderGroupObserver = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        const label = entry.target.dataset.folderLabel;
        if (label) {
          warmGalleryFolderSection(entry.target, label);
        }
      });
    },
    { rootMargin: "40% 0px 40% 0px", threshold: 0.01 }
  );

  grid.querySelectorAll(".portfolio-date-group[data-folder-label]").forEach((section) => {
    galleryFolderGroupObserver.observe(section);
  });
}

async function pinGalleryFolderPreviewImages() {
  const paths = getGalleryFolderPreviewAssetPaths();
  if (!paths.length) return;
  await pinImagePaths(paths, { concurrency: 4 });
  const grid = document.getElementById("gallery-grid");
  if (!grid) return;
  refreshPinnedImageSources(grid);
  warmGalleryFolderPreviewTiles(grid);
}

const FLOW_PRIORITY_PRELOAD_PATHS = buildFlowPriorityPreloadPaths();

const HOME_BIO_IMAGE_PATH = "zach-savage-portrait.webp";
/** Kept for legacy asset maps; bio uses the desktop portrait on all breakpoints. */
const HOME_BIO_IMAGE_MOBILE_PATH = "zach-savage-portrait-mobile.webp";

function getHomeBioImagePath() {
  return HOME_BIO_IMAGE_PATH;
}

function setupHomeBioImageMediaSwap() {
  // No mobile/desktop swap — both use the desktop portrait.
}

/** Blob + in-memory Image() refs so WebKit cannot discard decoded hero tiles. */
const pinnedBlobUrlByPath = new Map();
const pinnedMemoryImages = [];

function normalizeAssetPath(path) {
  if (!path) return "";
  try {
    return decodeURIComponent(path.split("?")[0].split("#")[0]);
  } catch {
    return path.split("?")[0].split("#")[0];
  }
}

const IMAGE_BASE_PATH = "assets/images/";
/** Bump when replacing image bytes under the same filename (pinImagePath uses force-cache). */
const ASSET_CACHE_VERSION = "basht-lees-1";

/** Show folders under `assets/images/shows/`; every photo filename is prefixed with its slug.
 *  Longest slug first so an added slug that extends another still matches the right folder. */
const SHOW_IMAGE_FOLDERS = [
  "angelique-the-ivy",
  "arlo-parks-history",
  "big-special-the-garrison",
  "boston-church-scandal-the-drake",
  "concrete-breaks-standard-time",
  "daniela-andrade-mod-club",
  "daphne-the-drake",
  "ezra-collective-the-concert-hall",
  "lady-marge-dinas-tavern",
  "lady-marge-x-basht-lees-palace",
  "listening-room-longboat-hall",
  "meteor-heist-dance-cave",
  "mico-hard-luck",
  "sam-william-thomas-burdock",
  "stacks-rats-nest",
  "superstar-crush-dinas-tavern",
  "taplin-the-baby-g",
].sort((a, b) => b.length - a.length);

/**
 * Asset paths stay bare filenames everywhere in this file — they double as keys into
 * the aspect, alt-text, and gallery-membership maps. This is the only place that turns
 * one into a URL, so the on-disk layout can change without touching those maps.
 */
function getAssetUrl(assetPath) {
  const filename = normalizeAssetPath(assetPath).split("/").pop() || "";
  if (!filename) return assetPath;
  const folder = SHOW_IMAGE_FOLDERS.find((slug) => filename.startsWith(`${slug}-`));
  return `${IMAGE_BASE_PATH}${folder ? `shows/${folder}` : "site"}/${filename}?v=${ASSET_CACHE_VERSION}`;
}

function getAllFlowImagePaths() {
  return mediaItems.filter((item) => typeof item === "string");
}

const HOME_PAGE_BG_PATH = "home-hero-backdrop.webp";

/**
 * Extra Rates slideshow stills (must be declared before beginSiteBoot — boot pins
 * these via getRatesBioCyclePaths()).
 */
const RATES_BIO_CYCLE_EXTRA_SOURCES = [
  "arlo-parks-history-23.webp",
  "ezra-collective-the-concert-hall-16.webp",
  "lady-marge-x-basht-lees-palace-04.webp",
];
const RATES_BIO_CYCLE_EXTRA_SEED = 20261126;

function ratesBioPathFolderKey(path) {
  return String(path || "").replace(/-\d+\.webp$/i, "");
}

/**
 * Insert bonus stills into the Rates cycle at stable pseudo-random indices,
 * keeping space from same-folder neighbors when possible.
 */
function insertRatesBioCycleExtras(paths, extras, seed = RATES_BIO_CYCLE_EXTRA_SEED) {
  const out = paths.slice();
  const rand = mulberry32(seed >>> 0);
  for (const extra of extras) {
    if (typeof extra !== "string" || !extra) continue;
    if (out.includes(extra)) continue;
    const key = ratesBioPathFolderKey(extra);
    const spaced = [];
    for (let i = 0; i <= out.length; i++) {
      const prev = out[i - 1];
      const next = out[i];
      const touches =
        (prev && ratesBioPathFolderKey(prev) === key) ||
        (next && ratesBioPathFolderKey(next) === key);
      if (!touches) spaced.push(i);
    }
    const pool =
      spaced.length > 0
        ? spaced
        : Array.from({ length: out.length + 1 }, (_, i) => i);
    const at = pool[Math.floor(rand() * pool.length)] ?? out.length;
    out.splice(at, 0, extra);
  }
  return out;
}

function getBootImagePaths() {
  if (document.body?.classList.contains("page-full-gallery")) {
    return getFullGalleryBootImagePaths();
  }
  if (document.body?.classList.contains("page-home")) {
    return [
      ...new Set([
        ...getAllFlowImagePaths(),
        HOME_BIO_IMAGE_PATH,
        HOME_BIO_IMAGE_MOBILE_PATH,
        ...getRatesBioCyclePaths(),
        HOME_PAGE_BG_PATH,
        CONTACT_BG_HERO_PATH,
      ]),
    ];
  }
  if (document.body?.classList.contains("page-rates")) {
    return [];
  }
  return getAllFlowImagePaths();
}

function getPinnedImageSrc(assetPath) {
  const key = normalizeAssetPath(assetPath);
  return pinnedBlobUrlByPath.get(key) || getAssetUrl(assetPath);
}

function loadImageElement(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.decoding = "sync";
    img.onload = () => {
      if (img.decode) {
        img.decode().then(() => resolve(img)).catch(() => resolve(img));
      } else {
        resolve(img);
      }
    };
    img.onerror = () => reject(new Error(`Failed to load ${src}`));
    img.src = src;
    if (img.complete) {
      img.onload();
    }
  });
}

async function pinImagePath(assetPath) {
  const key = normalizeAssetPath(assetPath);
  if (!key || pinnedBlobUrlByPath.has(key)) {
    return pinnedBlobUrlByPath.get(key) || assetPath;
  }

  const assetUrl = getAssetUrl(assetPath);
  try {
    const response = await fetch(assetUrl, { cache: "force-cache" });
    if (!response.ok) throw new Error(String(response.status));
    const blob = await response.blob();
    const blobUrl = URL.createObjectURL(blob);
    pinnedBlobUrlByPath.set(key, blobUrl);
    const keeper = await loadImageElement(blobUrl);
    pinnedMemoryImages.push(keeper);
    return blobUrl;
  } catch {
    pinnedBlobUrlByPath.set(key, assetUrl);
    const keeper = await loadImageElement(assetUrl);
    pinnedMemoryImages.push(keeper);
    return assetUrl;
  }
}

async function pinImagePaths(paths, { concurrency = 6 } = {}) {
  const unique = [...new Set(paths.filter(Boolean))];
  for (let i = 0; i < unique.length; i += concurrency) {
    const batch = unique.slice(i, i + concurrency);
    await Promise.all(batch.map((path) => pinImagePath(path)));
  }
  appendImageMemoryKeeper(unique);
}

function appendImageMemoryKeeper(paths) {
  let keeper = document.getElementById("image-memory-keeper");
  if (!keeper) {
    keeper = document.createElement("div");
    keeper.id = "image-memory-keeper";
    keeper.setAttribute("aria-hidden", "true");
    document.body.appendChild(keeper);
  }
  paths.forEach((path) => {
    const key = normalizeAssetPath(path);
    const exists = [...keeper.querySelectorAll("img")].some(
      (img) => normalizeAssetPath(img.dataset.assetPath || "") === key
    );
    if (exists) return;
    const img = document.createElement("img");
    img.dataset.assetPath = path;
    img.src = getPinnedImageSrc(path);
    img.alt = "";
    img.loading = "eager";
    img.decoding = "sync";
    img.classList.add("priority-render-img");
    keeper.appendChild(img);
  });
}

function assignPinnedImageAttributes(img, assetPath) {
  img.alt = getPhotoAltText(assetPath);
  img.loading = "eager";
  img.decoding = "sync";
  img.draggable = false;
  img.setAttribute("fetchpriority", "high");
  img.classList.add("priority-render-img");
  img.dataset.assetPath = assetPath;
  img.src = getPinnedImageSrc(assetPath);
}

function assignFlowImageAttributes(img, assetPath, { priority = false } = {}) {
  if (priority || !isFlowMobileLayout()) {
    assignPinnedImageAttributes(img, assetPath);
    return;
  }
  img.alt = getPhotoAltText(assetPath);
  img.loading = "lazy";
  img.decoding = "async";
  img.draggable = false;
  img.dataset.assetPath = assetPath;
  img.src = getPinnedImageSrc(assetPath);
}

function refreshPinnedImageSources(root = document) {
  root.querySelectorAll("img[data-asset-path]").forEach((img) => {
    const assetPath = img.dataset.assetPath;
    if (!assetPath) return;
    const nextSrc = getPinnedImageSrc(assetPath);
    if (img.src !== nextSrc) img.src = nextSrc;
    img.loading = "eager";
    img.decoding = "sync";
  });
  root.querySelectorAll(".home-bio-image").forEach((img) => {
    assignPinnedImageAttributes(img, getHomeBioImagePath());
  });
  root.querySelectorAll(".home-page-bg img").forEach((img) => {
    assignPinnedImageAttributes(img, HOME_PAGE_BG_PATH);
  });
  root.querySelectorAll(".full-gallery-page-bg img").forEach((img) => {
    assignPinnedImageAttributes(img, HOME_PAGE_BG_PATH);
  });
  root.querySelectorAll(".contact-bg__image[data-asset-path]").forEach((img) => {
    assignPinnedImageAttributes(img, img.dataset.assetPath);
  });
}

/** Hard caps so a slow network can never leave the page stuck behind the boot gate. */
const SITE_BOOT_PIN_TIMEOUT_MS = 2500;
const SITE_BOOT_FAILSAFE_MS = 4000;

let siteBootGateReleased = false;

function lockSiteBootGate() {
  document.documentElement.classList.add("site-boot-locked");
}

function releaseSiteBootGate() {
  if (siteBootGateReleased) return;
  siteBootGateReleased = true;
  document.documentElement.classList.remove("site-boot-locked");
  document.documentElement.classList.add("site-boot-ready");
  document.getElementById("site-boot-gate")?.setAttribute("hidden", "");
  refreshPinnedImageSources();
}

function withBootTimeout(promise, ms = SITE_BOOT_PIN_TIMEOUT_MS) {
  return Promise.race([
    promise,
    new Promise((resolve) => window.setTimeout(resolve, ms)),
  ]);
}

async function ensureDomImagesDecoded(root) {
  if (!root) return;
  const imgs = Array.from(root.querySelectorAll("img")).filter((img) => {
    // Empty-src placeholders (cycle layers) never fire load/error.
    if (
      img.classList.contains("home-bio-cycle__img") ||
      img.classList.contains("contact-rates-slideshow__img")
    ) {
      return false;
    }
    const src = (img.getAttribute("src") || img.currentSrc || "").trim();
    return Boolean(src);
  });
  await Promise.all(imgs.map((img) => ensureImageDecoded(img)));
}

async function ensureImageDecoded(img) {
  if (!img) return;
  const src = (img.getAttribute("src") || img.currentSrc || "").trim();
  if (!src) return;
  return new Promise((resolve) => {
    const finish = () => {
      if (img.decode) {
        img.decode().then(resolve).catch(resolve);
      } else {
        resolve();
      }
    };
    if (img.complete && img.naturalWidth > 0) {
      finish();
      return;
    }
    // Broken/empty cached images can be complete with naturalWidth 0 and never load again.
    if (img.complete) {
      resolve();
      return;
    }
    img.addEventListener("load", finish, { once: true });
    img.addEventListener("error", resolve, { once: true });
  });
}

async function prepareVisibleMediaBeforeUnlock() {
  refreshPinnedImageSources();

  const isHome = document.body.classList.contains("page-home");
  const isFullGallery = document.body.classList.contains("page-full-gallery");

  if (isHome) {
    await ensureDomImagesDecoded(document.querySelector(".home-page-bg"));
    await ensureDomImagesDecoded(document.querySelector(".gallery"));
    await ensureDomImagesDecoded(document.querySelector(".home-bio-row"));
    await ensureDomImagesDecoded(document.querySelector(".onepage-section--contact .contact-bg"));
    await ensureDomImagesDecoded(document.getElementById("image-memory-keeper"));
    return;
  }

  if (isFullGallery) {
    await ensureDomImagesDecoded(document.querySelector(".full-gallery-page-bg"));
    const grid = document.getElementById("gallery-grid");
    if (grid) {
      const previewTiles = grid.querySelectorAll(`[${GALLERY_FOLDER_PREVIEW_ATTR}]`);
      if (previewTiles.length) {
        previewTiles.forEach((tile) => retainGalleryFolderPreviewTile(tile));
        refreshPinnedImageSources(grid);
        await Promise.all(
          Array.from(previewTiles).map((tile) => ensureDomImagesDecoded(tile))
        );
      }
    }
    await ensureDomImagesDecoded(document.getElementById("image-memory-keeper"));
    return;
  }

  await ensureDomImagesDecoded(document.getElementById("image-memory-keeper"));
}

function beginSiteBoot() {
  if (!document.body) return Promise.resolve();
  lockSiteBootGate();
  // Absolute failsafe: reveal the page even if downloads or decodes stall.
  window.setTimeout(releaseSiteBootGate, SITE_BOOT_FAILSAFE_MS);
  const paths = getBootImagePaths();
  const concurrency = document.body.classList.contains("page-full-gallery") ? 8 : 6;
  return withBootTimeout(pinImagePaths(paths, { concurrency })).catch(() => {});
}

const siteBootPromise = beginSiteBoot();

function markTilePriorityRender(tileEl) {
  if (!tileEl) return;
  tileEl.classList.add("media-item--priority-render");
  const img = tileEl.querySelector("img");
  if (img) {
    img.classList.add("priority-render-img");
    img.loading = "eager";
    img.decoding = "sync";
  }
  const video = tileEl.querySelector("video");
  if (video) {
    video.classList.add("priority-render-img");
    video.preload = "auto";
  }
}

function cloneFlowMediaTile(original) {
  const clone = original.cloneNode(true);
  attachHoverAndClickBehavior(clone, Number(original.dataset.mediaIndex));
  return clone;
}
const FLOW_BASE_SPEEDS = [24, 30];
/** Mobile single-row marquee: 1.3 × 1.25 vs desktop base speeds. */
const FLOW_MOBILE_SPEED_MULTIPLIER = 1.625;
let galleryRowsState = null;
let flowDirection = 1;
let flowMultiplier = 1;
let magneticCursorX = null;
let magneticCursorY = null;
let magneticCursorItem = null;
let lightbox;
let lightboxImage;
let lightboxVideo;
let lightboxCurrentIndex = null;
/** Android synthesizes a click after the pointerup that opened the lightbox; ignore it. */
let lightboxInputQuietUntil = 0;
/** History entry pushed while the lightbox is open (Android back gesture closes it first). */
let lightboxHistoryActive = false;
let lightboxHistoryIgnorePopstate = false;
const LIGHTBOX_HISTORY_STATE = { zspLightbox: true };

function isLightboxOpen() {
  return lightbox?.getAttribute("data-state") === "open";
}

function pushLightboxHistory() {
  if (typeof history.pushState !== "function") return;
  try {
    history.pushState(LIGHTBOX_HISTORY_STATE, "");
    lightboxHistoryActive = true;
  } catch (_e) {}
}

function setupLightboxHistory() {
  window.addEventListener("popstate", () => {
    if (lightboxHistoryIgnorePopstate) {
      lightboxHistoryIgnorePopstate = false;
      return;
    }
    if (!isLightboxOpen()) return;
    lightboxHistoryActive = false;
    closeLightbox({ fromHistory: true });
  });
}

function isLightboxInputQuiet() {
  return performance.now() < lightboxInputQuietUntil;
}

function armLightboxInputQuiet(ms = 650) {
  lightboxInputQuietUntil = performance.now() + ms;
}
let scrollRevealObserver = null;

const MAX_HOVER_SCALE = 1.18;
const MAX_NEIGHBOR_SCALE = 1.16;
const MAGNETIC_RADIUS_PX = 320;

function getShouldReduceMotion() {
  return window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;
}

function observeRevealElement(el, delayMs = 0, variant = null) {
  if (!el) return;
  el.classList.add("reveal-on-scroll");
  if (variant) {
    el.classList.add(`reveal-on-scroll--${variant}`);
  }
  if (delayMs > 0) {
    el.style.setProperty("--reveal-delay", `${delayMs}ms`);
  }
  if (getShouldReduceMotion()) {
    el.classList.add("is-visible");
    return;
  }
  if (!scrollRevealObserver) {
    scrollRevealObserver = new IntersectionObserver(
      (entries, observer) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-visible");
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.05, rootMargin: "14% 0px -8% 0px" }
    );
  }
  scrollRevealObserver.observe(el);
}

let flowRewarmRafId = 0;
let flowRewarmScrollBound = false;
let galleryPreviewRewarmRafId = 0;
let galleryPreviewRewarmScrollBound = false;
let lastFlowRewarmAt = 0;
let lastGalleryPreviewRewarmAt = 0;
let lastContactRewarmAt = 0;
const FLOW_REWARM_VIEWPORT_MARGIN = 0.45;
const FLOW_REWARM_MIN_INTERVAL_MS = () => (isFlowMobileLayout() ? 900 : 200);
const GALLERY_PREVIEW_REWARM_MIN_INTERVAL_MS = () => (isFlowMobileLayout() ? 900 : 200);
const CONTACT_REWARM_MIN_INTERVAL_MS = () => (isFlowMobileLayout() ? 900 : 200);

function isElementNearViewport(el, marginRatio = FLOW_REWARM_VIEWPORT_MARGIN) {
  if (!el) return false;
  const vh = window.innerHeight || document.documentElement.clientHeight;
  const rect = el.getBoundingClientRect();
  const margin = vh * marginRatio;
  return rect.bottom > -margin && rect.top < vh + margin;
}

function maybeRewarmFlowGallery() {
  if (!document.body.classList.contains("page-home")) return;
  const flow = document.querySelector(".onepage-section--home .gallery");
  if (!flow || !isElementNearViewport(flow)) return;

  const now = Date.now();
  if (now - lastFlowRewarmAt < FLOW_REWARM_MIN_INTERVAL_MS()) return;
  lastFlowRewarmAt = now;

  refreshPinnedImageSources(flow);
  if (!isFlowMobileLayout()) {
    warmGalleryGridImages(flow);
    if (galleryRowsState) warmFlowImages(galleryRowsState);
  }
}

function maybeRewarmGalleryFolderPreviews() {
  if (!document.body.classList.contains("page-full-gallery")) return;
  const grid = document.getElementById("gallery-grid");
  if (!grid || !isElementNearViewport(grid)) return;

  const now = Date.now();
  if (now - lastGalleryPreviewRewarmAt < GALLERY_PREVIEW_REWARM_MIN_INTERVAL_MS()) return;
  lastGalleryPreviewRewarmAt = now;

  refreshPinnedImageSources(grid);
  if (!isFlowMobileLayout()) {
    warmGalleryFolderPreviewTiles(grid);
  }
}

function maybeRewarmContactBackground() {
  if (!document.body.classList.contains("page-home")) return;
  const contactSection = document.querySelector(".onepage-section--contact");
  if (!contactSection || !isElementNearViewport(contactSection)) return;

  const now = Date.now();
  if (now - lastContactRewarmAt < CONTACT_REWARM_MIN_INTERVAL_MS()) return;
  lastContactRewarmAt = now;

  const contactBg = contactSection.querySelector(".contact-bg");
  if (!contactBg) return;
  refreshPinnedImageSources(contactBg);
  if (!isFlowMobileLayout()) {
    warmGalleryGridImages(contactBg);
  }
}

function scheduleGalleryPreviewRewarmOnScroll() {
  if (galleryPreviewRewarmRafId) return;
  galleryPreviewRewarmRafId = requestAnimationFrame(() => {
    galleryPreviewRewarmRafId = 0;
    maybeRewarmGalleryFolderPreviews();
  });
}

function ensureGalleryPreviewRewarmListener() {
  if (galleryPreviewRewarmScrollBound || !document.body.classList.contains("page-full-gallery")) {
    return;
  }
  galleryPreviewRewarmScrollBound = true;

  const runRewarm = () => maybeRewarmGalleryFolderPreviews();
  const onLayoutResize = () => {
    if (!hasMeaningfulLayoutWidthChange()) return;
    if (isFlowMobileLayout()) {
      runRewarm();
    } else {
      scheduleGalleryPreviewRewarmOnScroll();
    }
  };

  if (isFlowMobileLayout()) {
    registerMobileScrollHandler(runRewarm);
  } else {
    const onScroll = () => scheduleGalleryPreviewRewarmOnScroll();
    const scrollRoot = getOnePageScrollRoot();
    scrollRoot.addEventListener("scroll", onScroll, { passive: true });
    if (scrollRoot !== window) {
      window.addEventListener("scroll", onScroll, { passive: true });
    }
  }
  window.addEventListener("resize", onLayoutResize, { passive: true });
}

function scheduleFlowRewarmOnScroll() {
  if (flowRewarmRafId) return;
  flowRewarmRafId = requestAnimationFrame(() => {
    flowRewarmRafId = 0;
    maybeRewarmFlowGallery();
    maybeRewarmContactBackground();
  });
}

function ensureFlowRewarmListener() {
  if (flowRewarmScrollBound || !document.body.classList.contains("page-home")) return;
  flowRewarmScrollBound = true;

  const runRewarm = () => {
    maybeRewarmFlowGallery();
    maybeRewarmContactBackground();
  };
  const onLayoutResize = () => {
    if (!hasMeaningfulLayoutWidthChange()) return;
    if (isFlowMobileLayout()) {
      runRewarm();
    } else {
      scheduleFlowRewarmOnScroll();
    }
  };

  if (isFlowMobileLayout()) {
    registerMobileScrollHandler(runRewarm);
  } else {
    const onScroll = () => scheduleFlowRewarmOnScroll();
    const scrollRoot = getOnePageScrollRoot();
    scrollRoot.addEventListener("scroll", onScroll, { passive: true });
    if (scrollRoot !== window) {
      window.addEventListener("scroll", onScroll, { passive: true });
    }
  }
  window.addEventListener("resize", onLayoutResize, { passive: true });
}

function setupScrollReveal() {
  const isFullGalleryPage = document.body.classList.contains("page-full-gallery");
  if (isFullGalleryPage) return;

  const revealSequence = [];

  revealSequence.forEach((step) => {
    const el = document.querySelector(step.selector);
    if (!el) return;
    observeRevealElement(el, step.delay, step.variant);
  });
}

function triggerFlowShockwave(epicenter) {
  // Shockwave reveal intentionally disabled.
}

function openLightboxFromIndex(index) {
  if (!lightbox) return;
  const item = activeGalleryItems[index];
  if (!item) return;

  document.querySelectorAll("#gallery-grid video").forEach((v) => {
    try {
      v.pause();
    } catch (_e) {}
  });

  // Only swallow the opening gesture's ghost click — re-arming on every next/prev
  // made the following tap a no-op, so gallery fullscreen felt like it needed a double tap.
  const wasClosed = lightbox.getAttribute("data-state") !== "open";
  if (wasClosed) {
    armLightboxInputQuiet();
    pushLightboxHistory();
  }
  lightboxCurrentIndex = index;
  lightbox.setAttribute("data-state", "open");
  document.documentElement.style.overflow = "hidden";

  if (typeof item === "string") {
    lightboxVideo.pause();
    lightboxVideo.removeAttribute("src");
    lightboxVideo.removeAttribute("data-active");
    lightboxImage.src = getPinnedImageSrc(item);
    lightboxImage.alt = getPhotoAltText(item);
    lightboxImage.setAttribute("data-active", "true");
  } else {
    lightboxImage.removeAttribute("src");
    lightboxImage.removeAttribute("data-active");
    lightboxVideo.src = item.src;
    lightboxVideo.loop = true;
    lightboxVideo.setAttribute("data-active", "true");
    lightboxVideo.play().catch(() => {});
  }
  updateLightboxGalleryLink(item);
}

function closeLightbox({ fromHistory = false } = {}) {
  if (!lightbox) return;
  const state = lightbox.getAttribute("data-state");
  if (state === "closed" || state === "closing") return;

  if (!fromHistory && lightboxHistoryActive) {
    lightboxHistoryActive = false;
    if (typeof history.back === "function") {
      lightboxHistoryIgnorePopstate = true;
      try {
        history.back();
      } catch (_e) {
        lightboxHistoryIgnorePopstate = false;
      }
    }
  } else if (fromHistory) {
    lightboxHistoryActive = false;
  }

  // Stay in the hit-testing stack briefly so the same tap can't fall through to the
  // menu under the × after display:none removes the overlay.
  lightbox.setAttribute("data-state", "closing");
  document.documentElement.style.overflow = "";
  lightboxCurrentIndex = null;

  if (document.body.classList.contains("page-full-gallery")) {
    activeGalleryItems = fullGalleryNumberedItems;
  }

  if (lightboxVideo) {
    lightboxVideo.pause();
    lightboxVideo.removeAttribute("src");
    lightboxVideo.removeAttribute("data-active");
  }
  if (lightboxImage) {
    lightboxImage.removeAttribute("src");
    lightboxImage.removeAttribute("data-active");
  }
  hideLightboxGalleryLink();

  window.setTimeout(() => {
    if (lightbox?.getAttribute("data-state") === "closing") {
      lightbox.setAttribute("data-state", "closed");
    }
  }, 400);
}

function changeLightboxBy(delta) {
  if (lightboxCurrentIndex === null) return;
  const total = activeGalleryItems.length;
  openLightboxFromIndex((lightboxCurrentIndex + delta + total) % total);
}

/** Whichever of the two media elements is currently on screen. */
function getActiveLightboxMedia() {
  if (lightboxImage?.getAttribute("data-active") === "true") return lightboxImage;
  if (lightboxVideo?.getAttribute("data-active") === "true") return lightboxVideo;
  return null;
}

/**
 * Which action a pointer position maps to. Measured against the photo's own box
 * rather than its frame, so left/right halves stay correct on every aspect ratio.
 * Same on mobile and desktop: left → prev, right → next; only × closes.
 */
function getLightboxPointerZone(event) {
  const media = getActiveLightboxMedia();
  if (!media) {
    return event.clientX < window.innerWidth / 2 ? "prev" : "next";
  }
  const rect = media.getBoundingClientRect();
  if (!(rect.width > 0 && rect.height > 0)) {
    return event.clientX < window.innerWidth / 2 ? "prev" : "next";
  }
  const midX = rect.left + rect.width / 2;
  return event.clientX < midX ? "prev" : "next";
}

function setupLightboxPointerNav() {
  if (!lightbox) return;

  const closeBtn = lightbox.querySelector(".lightbox__close");
  function handleCloseGesture(event) {
    event.preventDefault();
    event.stopPropagation();
    closeLightbox();
  }
  // Close on pointerdown and cancel the synthetic click — otherwise the click lands
  // on the menu pill sitting under the × once the overlay is gone.
  closeBtn?.addEventListener("pointerdown", handleCloseGesture, { passive: false });
  closeBtn?.addEventListener("click", handleCloseGesture);

  const galleryLink = getLightboxGalleryLinkEl();
  galleryLink?.addEventListener("click", (event) => {
    event.preventDefault();
    event.stopPropagation();
    const href = galleryLink.getAttribute("href");
    if (!href) return;
    // Replace the lightbox history entry so Back from gallery returns to home closed.
    lightboxHistoryActive = false;
    document.documentElement.style.overflow = "";
    try {
      history.replaceState(null, "", window.location.pathname + window.location.search);
    } catch (_e) {}
    window.location.assign(href);
  });

  lightbox.addEventListener("click", (event) => {
    if (event.target.closest?.(".lightbox__close")) return;
    if (event.target.closest?.(".lightbox__gallery-link")) return;
    if (lightbox.getAttribute("data-state") !== "open") return;
    if (isLightboxInputQuiet()) return;
    const zone = getLightboxPointerZone(event);
    changeLightboxBy(zone === "prev" ? -1 : 1);
  });

  // With no arrows on screen the cursor is the only affordance for which half
  // does what, so point it the way the photo will move.
  lightbox.addEventListener("mousemove", (event) => {
    if (isLightboxInputQuiet()) return;
    if (lightbox.getAttribute("data-state") !== "open") return;
    const zone = getLightboxPointerZone(event);
    const cursor = zone === "prev" ? "w-resize" : "e-resize";
    lightbox.style.cursor = cursor;
    const media = getActiveLightboxMedia();
    if (media) media.style.cursor = cursor;
  });
}

function applyMagneticScale() {
  // Magnetic hover scaling intentionally disabled.
}

/** Pointer travel past this is a swipe, not a tap on a tile. */
const TILE_TAP_SLOP_PX = 12;
/** After a flow-row scrub, ignore tile activates briefly so mouse click doesn't open lightbox. */
let flowScrubBlockClicksUntil = 0;

/**
 * Visual hit-test for the CSS-marquee flow. Android Chrome often delivers
 * pointer events to the untransformed layout box; getBoundingClientRect still
 * reflects the animated position, so we resolve the photo from coordinates.
 */
function findFlowTileAtPoint(clientX, clientY) {
  if (!Number.isFinite(clientX) || !Number.isFinite(clientY)) return null;
  const tiles = document.querySelectorAll(".gallery-flow-track .media-item");
  let best = null;
  for (const tile of tiles) {
    const rect = tile.getBoundingClientRect();
    if (
      clientX < rect.left ||
      clientX > rect.right ||
      clientY < rect.top ||
      clientY > rect.bottom
    ) {
      continue;
    }
    const area = rect.width * rect.height;
    if (!best || area < best.area) best = { tile, area };
  }
  return best?.tile || null;
}

function getFlowTileAssetPath(tile) {
  if (!tile) return "";
  const imgPath = tile.querySelector("img[data-asset-path]")?.dataset.assetPath;
  if (imgPath) return normalizeAssetPath(imgPath);
  const mediaIndex = Number(tile.dataset.mediaIndex);
  if (Number.isFinite(mediaIndex) && mediaItems[mediaIndex]) {
    return normalizeAssetPath(flowItemPath(mediaItems[mediaIndex]));
  }
  return "";
}

function findLightboxIndexForPath(path) {
  const key = normalizeAssetPath(path);
  if (!key) return -1;
  const inActive = activeGalleryItems.findIndex(
    (item) => normalizeAssetPath(flowItemPath(item)) === key
  );
  if (inActive >= 0) return inActive;
  if (!document.body.classList.contains("page-home")) return -1;
  return mediaItems.findIndex(
    (item) => normalizeAssetPath(flowItemPath(item)) === key
  );
}

function openLightboxFromPath(path) {
  if (document.body.classList.contains("page-home")) {
    activeGalleryItems = mediaItems;
  }
  const index = findLightboxIndexForPath(path);
  if (index < 0) return;
  openLightboxFromIndex(index);
}

function attachHoverAndClickBehavior(wrapper, mediaIndex) {
  let lastActivateAt = 0;
  let pointerStartX = 0;
  let pointerStartY = 0;
  let pointerDragged = false;
  // Android fires pointerup then click; only open once for the gesture.
  let openedFromPointerUp = false;
  let pressPath = "";

  function capturePressPath(clientX, clientY) {
    const visualTile = findFlowTileAtPoint(clientX, clientY) || wrapper;
    pressPath =
      getFlowTileAssetPath(visualTile) ||
      getFlowTileAssetPath(wrapper) ||
      normalizeAssetPath(flowItemPath(mediaItems[mediaIndex] || ""));
  }

  function activateTile(e) {
    if (e) {
      if (e.cancelable) e.preventDefault();
      e.stopPropagation();
    }
    const now = Date.now();
    if (now < flowScrubBlockClicksUntil) return;
    if (now - lastActivateAt < 400) return;

    if (e && Number.isFinite(e.clientX) && Number.isFinite(e.clientY)) {
      // Re-resolve under the finger in case the marquee moved since pointerdown.
      capturePressPath(e.clientX, e.clientY);
    }

    const path =
      pressPath ||
      getFlowTileAssetPath(e?.currentTarget || wrapper) ||
      normalizeAssetPath(flowItemPath(mediaItems[mediaIndex] || ""));
    if (!path) return;

    lastActivateAt = now;
    pressPath = "";
    openLightboxFromPath(path);
  }

  wrapper.classList.remove("media-item--no-lightbox");
  wrapper.setAttribute("role", "button");
  wrapper.setAttribute("tabindex", "0");
  wrapper.setAttribute("aria-label", "Open image in lightbox");

  wrapper.addEventListener(
    "pointerdown",
    (e) => {
      pointerStartX = e.clientX;
      pointerStartY = e.clientY;
      pointerDragged = false;
      openedFromPointerUp = false;
      capturePressPath(e.clientX, e.clientY);
    },
    { passive: true }
  );

  wrapper.addEventListener(
    "pointermove",
    (e) => {
      if (pointerDragged) return;
      if (
        Math.abs(e.clientX - pointerStartX) > TILE_TAP_SLOP_PX ||
        Math.abs(e.clientY - pointerStartY) > TILE_TAP_SLOP_PX
      ) {
        pointerDragged = true;
        pressPath = "";
      }
    },
    { passive: true }
  );

  wrapper.addEventListener(
    "pointercancel",
    () => {
      pointerDragged = true;
      pressPath = "";
    },
    { passive: true }
  );

  // Touch: open on pointerup. Android also synthesizes click afterward — ignore that.
  wrapper.addEventListener("pointerup", (e) => {
    if (e.pointerType === "mouse") return;
    if (!e.isPrimary) return;
    if (pointerDragged) return;
    openedFromPointerUp = true;
    activateTile(e);
    window.setTimeout(() => {
      openedFromPointerUp = false;
    }, 450);
  });

  wrapper.addEventListener("click", (e) => {
    if (pointerDragged) return;
    if (openedFromPointerUp) return;
    activateTile(e);
  });

  wrapper.addEventListener("keydown", (e) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      activateTile(e);
    }
  });
}

/** Cap flow segment length (multiplier of viewport width) to limit DOM/decodes. */
const FLOW_SEGMENT_MAX_VIEWPORT_MULTIPLIER = 2;

function getFlowViewportWidth() {
  return getFlowLayoutViewportWidth();
}

function flowItemPath(item) {
  return typeof item === "string" ? item : item.src;
}

function flowTilePath(tileEl) {
  const mediaIndex = Number(tileEl.dataset.mediaIndex);
  if (!Number.isFinite(mediaIndex) || mediaIndex < 0) return "";
  const item = mediaItems[mediaIndex];
  return item ? flowItemPath(item) : "";
}

function getFlowVisibleTileSlots(viewportWidth, itemW, spacing) {
  return Math.max(2, Math.ceil((viewportWidth + spacing) / (itemW + spacing)) + 1);
}

/** True if `path` appears among the last `minDistance` tiles (prevents on-screen duplicates). */
function isPathBlockedByRecentTiles(tilesA, path, minDistance) {
  if (!path || minDistance <= 0) return false;
  const start = Math.max(0, tilesA.length - minDistance);
  for (let i = start; i < tilesA.length; i += 1) {
    if (flowTilePath(tilesA[i]) === path) return true;
  }
  return false;
}

function pickNextFlowEntry(itemsForRow, tilesA, minDistance, cursor, { allowReuse = false } = {}) {
  const n = itemsForRow.length;
  if (!n) return null;
  const gap = allowReuse ? minDistance : Math.max(minDistance, tilesA.length + 1);

  for (let offset = 0; offset < n; offset += 1) {
    const idx = (cursor + offset) % n;
    const entry = itemsForRow[idx];
    const path = flowItemPath(entry.item);
    if (!isPathBlockedByRecentTiles(tilesA, path, gap)) {
      return { entry, nextCursor: (idx + 1) % n };
    }
  }

  return null;
}

/** Order each row's images once with no adjacent duplicate paths. */
function orderRowItemsWithoutAdjacentDupes(itemsForRow) {
  const remaining = [...itemsForRow];
  const ordered = [];
  let prevPath = null;

  while (remaining.length) {
    let pickIdx = remaining.findIndex((entry) => flowItemPath(entry.item) !== prevPath);
    if (pickIdx === -1) pickIdx = 0;
    const entry = remaining.splice(pickIdx, 1)[0];
    ordered.push(entry);
    prevPath = flowItemPath(entry.item);
  }

  return ordered;
}

function computeFlowSegmentTargetWidth(viewportWidth, itemW, spacing, itemsForRowLength) {
  const tileStep = itemW + spacing;
  const minTiles = Math.max(2, Math.ceil((viewportWidth + tileStep) / tileStep));
  const minWidth = Math.max(
    minTiles * itemW + (minTiles - 1) * spacing,
    viewportWidth + tileStep * 2
  );

  const uncapped = viewportWidth + itemsForRowLength * tileStep;
  const capped = Math.min(uncapped, viewportWidth * FLOW_SEGMENT_MAX_VIEWPORT_MULTIPLIER);
  return { targetWidth: Math.max(minWidth, capped), maxTiles: Math.ceil(capped / tileStep) + itemsForRowLength };
}

function buildFlowSegmentTiles(itemsForRow, targetWidth, maxTiles, itemW, spacing, track, viewportWidth) {
  const tileStep = itemW + spacing;
  const visibleSlots = getFlowVisibleTileSlots(viewportWidth, itemW, spacing);
  /** Same image must not reappear within this many tiles (covers full viewport). */
  const minPathGap = Math.max(visibleSlots + 1, 3);
  const tilesA = [];
  let segmentWidthPx = 0;

  orderRowItemsWithoutAdjacentDupes(itemsForRow).forEach(({ item, mediaIndex }) => {
    const el = createFlowMediaElement(item, mediaIndex);
    track.appendChild(el);
    tilesA.push(el);
  });
  segmentWidthPx =
    tilesA.length > 0 ? tilesA.length * itemW + (tilesA.length - 1) * spacing : 0;

  const minFillWidth = viewportWidth + tileStep;
  let cursor = 0;
  while (segmentWidthPx < Math.max(targetWidth, minFillWidth) && tilesA.length < maxTiles) {
    const picked = pickNextFlowEntry(itemsForRow, tilesA, minPathGap, cursor, { allowReuse: false });
    if (!picked) break;

    const { entry, nextCursor } = picked;
    const el = createFlowMediaElement(entry.item, entry.mediaIndex);
    track.appendChild(el);
    tilesA.push(el);
    cursor = nextCursor;
    segmentWidthPx = tilesA.length * itemW + (tilesA.length - 1) * spacing;
  }

  if (tilesA.length > 1 && itemsForRow.length > 1) {
    const firstPath = flowTilePath(tilesA[0]);
    let lastPath = flowTilePath(tilesA[tilesA.length - 1]);
    let guard = 0;
    while (lastPath === firstPath && tilesA.length > 2 && guard < itemsForRow.length + 2) {
      guard += 1;
      const removed = tilesA.pop();
      track.removeChild(removed);
      segmentWidthPx =
        tilesA.length > 0 ? tilesA.length * itemW + (tilesA.length - 1) * spacing : 0;
      const repick = pickNextFlowEntry(itemsForRow, tilesA, minPathGap, cursor, { allowReuse: false });
      if (!repick) break;
      const { entry, nextCursor } = repick;
      const el = createFlowMediaElement(entry.item, entry.mediaIndex);
      track.appendChild(el);
      tilesA.push(el);
      cursor = nextCursor;
      lastPath = flowItemPath(entry.item);
      segmentWidthPx = tilesA.length * itemW + (tilesA.length - 1) * spacing;
    }
  }

  tilesA.forEach((el, index) => {
    if (!isFlowMobileLayout() || index < FLOW_PRIORITY_TILES_PER_ROW) {
      markTilePriorityRender(el);
    }
  });

  return { segmentWidthPx, tilesA };
}

function createFlowMediaElement(item, mediaIndex) {
  const wrapper = document.createElement("div");
  wrapper.className = "media-item";
  wrapper.dataset.mediaIndex = String(mediaIndex);

  if (typeof item === "string") {
    const img = document.createElement("img");
    assignFlowImageAttributes(img, item);
    if (!isFlowMobileLayout()) {
      wrapper.classList.add("media-item--priority-render");
    }
    wrapper.appendChild(img);
  } else {
    const video = document.createElement("video");
    video.src = item.src;
    video.muted = true;
    video.autoplay = true;
    video.loop = true;
    video.playsInline = true;
    video.preload = "auto";
    if (item.src.includes("GIF")) wrapper.classList.add("media-item--gif");
    wrapper.appendChild(video);
  }

  attachHoverAndClickBehavior(wrapper, mediaIndex);
  return wrapper;
}

function setupRows() {
  const rowsState = [];
  const activeRowIds = new Set(getActiveFlowRowIds());
  ALL_FLOW_ROW_IDS.forEach((id) => {
    const rowElement = document.getElementById(id);
    if (!rowElement) return;
    const isActive = activeRowIds.has(id);
    rowElement.hidden = !isActive;
    if (!isActive) {
      rowElement.replaceChildren();
      return;
    }
    rowElement.replaceChildren();
    const scrubElement = document.createElement("div");
    scrubElement.className = "gallery-flow-scrub";
    const trackElement = document.createElement("div");
    trackElement.className = "gallery-flow-track";
    scrubElement.appendChild(trackElement);
    rowElement.appendChild(scrubElement);
    const rowState = {
      rowElement,
      scrubElement,
      trackElement,
      segmentWidthPx: 0,
      segmentTileCount: 0,
      /** User scrub offset on top of the idle CSS marquee (wrapped by segment width). */
      scrubOffsetPx: 0,
      /** Scroll accumulator; transform uses -positiveModulo(this, W) so the row stays filled. */
      trackScroll: 0,
      mediaElements: [],
      scrubAttached: false,
    };
    rowsState.push(rowState);
    attachFlowRowScrub(rowState);
  });
  syncFlowLayoutModeTracking();
  return rowsState;
}

function updateFlowLayoutWidths(rowsState) {
  const spacing = 10;
  const itemW = getFlowItemWidth();
  document.documentElement.style.setProperty("--flow-item-width", `${itemW}px`);

  rowsState.forEach((rowState, rowIndex) => {
    const tileCount = rowState.segmentTileCount || 0;
    if (!rowState.trackElement || tileCount <= 0) return;
    rowState.segmentWidthPx = tileCount * itemW + (tileCount - 1) * spacing;
    if (rowState.segmentWidthPx > 0) {
      rowState.scrubOffsetPx = wrapFlowOffset(
        rowState.scrubOffsetPx || 0,
        rowState.segmentWidthPx
      );
    }
    applyFlowScrub(rowState);
    applyFlowTrackMotion(rowState, rowIndex);
  });
}

function measureAndPosition(rowsState, { forceRebuild = false } = {}) {
  const viewportWidth = getFlowViewportWidth();
  const spacing = 10;
  const itemW = getFlowItemWidth();
  document.documentElement.style.setProperty("--flow-item-width", `${itemW}px`);

  const canUpdateWidthsOnly =
    !forceRebuild &&
    rowsState.every(
      (row) =>
        (row.segmentTileCount || 0) > 0 &&
        row.trackElement &&
        row.trackElement.querySelector(".media-item")
    );
  if (canUpdateWidthsOnly) {
    updateFlowLayoutWidths(rowsState);
    return;
  }

  rowsState.forEach((rowState, rowIndex) => {
    if (!rowState?.trackElement) return;
    const track = rowState.trackElement;
    track.replaceChildren();

    const itemsForRow = getItemsForFlowRow(rowIndex);

    if (!itemsForRow.length) {
      rowState.segmentWidthPx = 0;
      rowState.segmentTileCount = 0;
      rowState.mediaElements = [];
      track.style.transform = "translate3d(0, 0, 0)";
      return;
    }

    const { targetWidth, maxTiles } = computeFlowSegmentTargetWidth(
      viewportWidth,
      itemW,
      spacing,
      itemsForRow.length
    );
    const { segmentWidthPx, tilesA } = buildFlowSegmentTiles(
      itemsForRow,
      targetWidth,
      maxTiles,
      itemW,
      spacing,
      track,
      viewportWidth
    );

    tilesA.forEach((el) => {
      track.appendChild(cloneFlowMediaTile(el));
    });

    rowState.segmentWidthPx = segmentWidthPx;
    rowState.segmentTileCount = tilesA.length;
    rowState.mediaElements = Array.from(track.querySelectorAll(".media-item"));
    rowState.trackScroll = 0;
    // Keep scrub phase continuous across rebuilds when possible.
    if (segmentWidthPx > 0) {
      rowState.scrubOffsetPx = wrapFlowOffset(rowState.scrubOffsetPx || 0, segmentWidthPx);
    } else {
      rowState.scrubOffsetPx = 0;
    }
    applyFlowScrub(rowState);
    applyFlowTrackMotion(rowState, rowIndex);
  });

  warmFlowImages(rowsState);
  refreshPinnedImageSources(document.querySelector(".gallery"));
}

/** Wrap a scrub offset into [0, W). */
function wrapFlowOffset(x, widthPx) {
  const W = Number(widthPx) || 0;
  if (!(W > 0)) return 0;
  return ((Number(x) % W) + W) % W;
}

/**
 * Map a scrub offset to a translate in [-W, 0).
 * The track is [segment|segment] and the marquee already moves in [-W, 0]; a
 * positive outer translate opens empty space on the left. The phase-equivalent
 * negative translate keeps the loop filled while matching the same photos.
 *
 * Phase 0 maps to -W (visually identical to 0) so the first step away from rest
 * stays continuous — `phase === 0 ? 0 : phase - W` jumped by nearly W and made
 * the first fling feel reversed.
 */
function flowScrubTranslateX(offsetPx, widthPx) {
  const W = Number(widthPx) || 0;
  if (!(W > 0)) return 0;
  const phase = wrapFlowOffset(offsetPx, W); // [0, W)
  return phase - W; // [-W, 0)
}

/**
 * Apply the user scrub layer without touching the CSS marquee on the track.
 * Keep `scrubOffsetPx` as a continuous raw value (for fling velocity). Only the
 * CSS translate is wrapped — rewriting storage to [0, W) made the first
 * leftward drag sample jump to ~W and coast the wrong way.
 */
function applyFlowScrub(rowState) {
  const scrub = rowState?.scrubElement;
  if (!scrub) return;
  const W = rowState.segmentWidthPx || 0;
  const raw = Number(rowState.scrubOffsetPx) || 0;
  // Bound storage so long sessions don't grow without limit.
  if (W > 0 && Math.abs(raw) > W * 8) {
    rowState.scrubOffsetPx = wrapFlowOffset(raw, W);
  }
  scrub.style.setProperty(
    "--flow-scrub-x",
    `${flowScrubTranslateX(rowState.scrubOffsetPx || 0, W)}px`
  );
}

/** Viewport-pixel deltas → layout px under root page-scale zoom. */
function flowScrubDeltaToLayoutPx(deltaViewportPx) {
  const scale = appliedPageScale > 0 ? appliedPageScale : 1;
  return deltaViewportPx / scale;
}

/** Stop any in-flight scrub momentum on a flow row. */
function stopFlowScrubCoast(rowState) {
  if (!rowState) return;
  if (rowState.scrubCoastRaf) {
    cancelAnimationFrame(rowState.scrubCoastRaf);
    rowState.scrubCoastRaf = 0;
  }
}

/**
 * After a touch fling, keep scrubbing with decaying velocity so the strip
 * coasts instead of stopping dead under the finger.
 */
function startFlowScrubCoast(rowState, velocityPxPerMs, stillActive) {
  stopFlowScrubCoast(rowState);
  if (!rowState || typeof stillActive !== "function") return;
  if (!Number.isFinite(velocityPxPerMs)) return;

  const MAX_V = 3.2 * 0.8; // px/ms (20% softer than the first coast pass)
  const MIN_V = 0.045;
  let v = Math.max(-MAX_V, Math.min(MAX_V, velocityPxPerMs * 0.8));
  if (Math.abs(v) < MIN_V) return;

  let lastT = performance.now();
  const tick = (now) => {
    if (!stillActive()) {
      rowState.scrubCoastRaf = 0;
      return;
    }
    const dt = Math.min(34, Math.max(0, now - lastT));
    lastT = now;
    // ~frame-rate-stable friction (feels like a short native fling).
    v *= Math.pow(0.962, dt / 16.67);
    rowState.scrubOffsetPx = (rowState.scrubOffsetPx || 0) + v * dt;
    applyFlowScrub(rowState);
    if (Math.abs(v) < MIN_V) {
      rowState.scrubCoastRaf = 0;
      return;
    }
    rowState.scrubCoastRaf = requestAnimationFrame(tick);
  };
  rowState.scrubCoastRaf = requestAnimationFrame(tick);
}

/**
 * Drag / swipe / trackpad scrub on a flow row. Marquee keeps running underneath;
 * vertical page scroll wins until the gesture locks to horizontal.
 *
 * Touch (esp. Android Chrome): `touch-action: none` on the row so the browser
 * cannot steal the gesture with pointercancel. Horizontal lock scrubs; vertical
 * lock scrolls the page from JS. Desktop keeps native `pan-y`.
 */
function attachFlowRowScrub(rowState) {
  const row = rowState?.rowElement;
  if (!row || rowState.scrubAttached) return;
  rowState.scrubAttached = true;

  let pointerId = null;
  let pointerType = "";
  let startX = 0;
  let startY = 0;
  let lastClientY = 0;
  let originScrub = 0;
  /** @type {null | "x" | "y"} */
  let axis = null;
  let scrubbing = false;
  let windowListening = false;
  /** @type {{ t: number, scrub: number }[]} */
  let velocitySamples = [];

  const canScrub = () =>
    !row.classList.contains("gallery-row--manual-scroll") &&
    rowState.segmentWidthPx > 0 &&
    row.isConnected;

  const isTouchLike = () => pointerType === "touch" || pointerType === "pen";

  const recordScrubSample = () => {
    const t = performance.now();
    velocitySamples.push({ t, scrub: rowState.scrubOffsetPx || 0 });
    while (velocitySamples.length > 1 && t - velocitySamples[0].t > 120) {
      velocitySamples.shift();
    }
  };

  const releaseVelocityPxPerMs = () => {
    if (velocitySamples.length < 2) return 0;
    const first = velocitySamples[0];
    const last = velocitySamples[velocitySamples.length - 1];
    const dt = last.t - first.t;
    if (!(dt > 8)) return 0;
    return (last.scrub - first.scrub) / dt;
  };

  const onWindowPointerMove = (event) => {
    handlePointerMove(event);
  };

  const onWindowPointerEnd = (event) => {
    endScrub(event);
  };

  const stopWindowListeners = () => {
    if (!windowListening) return;
    windowListening = false;
    window.removeEventListener("pointermove", onWindowPointerMove);
    window.removeEventListener("pointerup", onWindowPointerEnd);
    window.removeEventListener("pointercancel", onWindowPointerEnd);
  };

  const startWindowListeners = () => {
    if (windowListening) return;
    windowListening = true;
    window.addEventListener("pointermove", onWindowPointerMove, { passive: false });
    window.addEventListener("pointerup", onWindowPointerEnd, { passive: true });
    window.addEventListener("pointercancel", onWindowPointerEnd, { passive: true });
  };

  const clearScrubGesture = (wasScrubbing = false) => {
    if (wasScrubbing || scrubbing) {
      flowScrubBlockClicksUntil = Date.now() + 450;
    }
    stopWindowListeners();
    pointerId = null;
    pointerType = "";
    axis = null;
    scrubbing = false;
    row.classList.remove("gallery-row--scrubbing");
  };

  const handlePointerMove = (event) => {
    if (pointerId === null || event.pointerId !== pointerId) return;
    if (!canScrub()) {
      clearScrubGesture();
      return;
    }

    const dx = event.clientX - startX;
    const dyFromStart = event.clientY - startY;

    if (!axis) {
      if (Math.hypot(dx, dyFromStart) < TILE_TAP_SLOP_PX) {
        lastClientY = event.clientY;
        return;
      }
      // Touch: bias toward horizontal so a slightly diagonal finger drag still scrubs.
      const horizontalBias = isTouchLike() ? 0.75 : 1;
      if (Math.abs(dx) > Math.abs(dyFromStart) * horizontalBias) {
        axis = "x";
        scrubbing = true;
        row.classList.add("gallery-row--scrubbing");
      } else {
        axis = "y";
        // Desktop pan-y: drop our gesture and let the browser scroll.
        if (!isTouchLike()) {
          clearScrubGesture();
          return;
        }
      }
    }

    if (axis === "x") {
      if (event.cancelable) event.preventDefault();
      // Content follows the pointer (rightward drag → positive translate).
      // Slight touch gain so a short flick throws farther on phones.
      const gain = isTouchLike() ? 1.2 * 0.8 : 1;
      rowState.scrubOffsetPx =
        originScrub + flowScrubDeltaToLayoutPx(dx) * gain;
      applyFlowScrub(rowState);
      recordScrubSample();
      lastClientY = event.clientY;
      return;
    }

    if (axis === "y" && isTouchLike()) {
      // touch-action:none — drive page scroll ourselves so vertical still works.
      if (event.cancelable) event.preventDefault();
      const step = event.clientY - lastClientY;
      lastClientY = event.clientY;
      if (step !== 0) setPageScrollTop(getPageScrollTop() - step);
    }
  };

  const endScrub = (event) => {
    if (pointerId === null || event.pointerId !== pointerId) return;
    const wasScrubbing = scrubbing;
    const shouldCoast = wasScrubbing && isTouchLike();
    const velocity = shouldCoast ? releaseVelocityPxPerMs() : 0;
    clearScrubGesture(wasScrubbing);
    if (shouldCoast) startFlowScrubCoast(rowState, velocity, canScrub);
  };

  row.addEventListener(
    "pointerdown",
    (event) => {
      if (!event.isPrimary) return;
      if (event.pointerType === "mouse" && event.button !== 0) return;
      if (!canScrub()) return;

      stopFlowScrubCoast(rowState);
      pointerId = event.pointerId;
      pointerType = event.pointerType || "";
      startX = event.clientX;
      startY = event.clientY;
      lastClientY = event.clientY;
      originScrub = rowState.scrubOffsetPx || 0;
      axis = null;
      scrubbing = false;
      velocitySamples = [{ t: performance.now(), scrub: originScrub }];
      // Window listeners keep the drag alive if the pointer leaves the row.
      startWindowListeners();
    },
    { passive: true }
  );

  row.addEventListener("pointermove", handlePointerMove, { passive: false });
  row.addEventListener("pointerup", endScrub, { passive: true });
  row.addEventListener("pointercancel", endScrub, { passive: true });

  // Laptop trackpads scrub with two-finger sideways scroll (wheel deltaX), not click-drag.
  row.addEventListener(
    "wheel",
    (event) => {
      if (!canScrub()) return;

      let dx = event.deltaX;
      const dy = event.deltaY;
      // Shift+wheel is the common horizontal-scroll fallback on mice.
      if (event.shiftKey && Math.abs(dy) >= Math.abs(dx)) dx = dy;

      if (Math.abs(dx) < 0.5) return;
      if (!event.shiftKey && Math.abs(dx) <= Math.abs(dy)) return;

      stopFlowScrubCoast(rowState);
      if (event.cancelable) event.preventDefault();
      // Match native overflow: positive deltaX → content moves left.
      rowState.scrubOffsetPx =
        (rowState.scrubOffsetPx || 0) - flowScrubDeltaToLayoutPx(dx);
      applyFlowScrub(rowState);
    },
    { passive: false }
  );
}

/** Current translateX of a track, reading through any running animation. */
function readTrackTranslateX(track) {
  const value = getComputedStyle(track).transform;
  if (!value || value === "none") return 0;
  const parsed = value.match(/matrix(3d)?\(([^)]+)\)/);
  if (!parsed) return 0;
  const parts = parsed[2].split(",").map((n) => parseFloat(n));
  const x = parsed[1] ? parts[12] : parts[4];
  return Number.isFinite(x) ? x : 0;
}

function enableFlowManualScroll(rowState) {
  stopFlowScrubCoast(rowState);
  rowState?.rowElement?.classList.add("gallery-row--manual-scroll");
  if (rowState?.scrubElement) {
    rowState.scrubOffsetPx = 0;
    rowState.scrubElement.style.setProperty("--flow-scrub-x", "0px");
  }
}

function disableFlowManualScroll(rowState) {
  const row = rowState?.rowElement;
  if (!row || !row.classList.contains("gallery-row--manual-scroll")) return;
  row.classList.remove("gallery-row--manual-scroll");
  row.scrollLeft = 0;
  // Re-arm the watchdog: if the marquee still refuses to run, hand the row back.
  if (rowState.trackElement) flowStallWatchedTracks.delete(rowState.trackElement);
  applyFlowScrub(rowState);
}

const FLOW_STALL_SAMPLE_MS = 1500;
const flowStallWatchedTracks = new WeakSet();

/**
 * iPadOS/Safari can silently refuse to run the compositor marquee. Sample the
 * track twice; if it never moves, hand the row over to native touch scrolling so
 * the strip is still swipeable instead of frozen.
 */
function watchFlowMarqueeStall(rowState) {
  const track = rowState?.trackElement;
  const row = rowState?.rowElement;
  if (!track || !row || flowStallWatchedTracks.has(track)) return;
  flowStallWatchedTracks.add(track);

  let strikes = 0;

  const stillWatching = () =>
    track.isConnected && !row.classList.contains("gallery-row--manual-scroll");

  const sample = () => {
    if (!stillWatching()) return;
    // A hidden tab freezes animations legitimately — wait for it to come back.
    if (document.visibilityState !== "visible") {
      window.setTimeout(sample, FLOW_STALL_SAMPLE_MS);
      return;
    }

    const before = readTrackTranslateX(track);
    window.setTimeout(() => {
      if (!stillWatching()) return;
      if (document.visibilityState !== "visible") {
        window.setTimeout(sample, FLOW_STALL_SAMPLE_MS);
        return;
      }
      if (Math.abs(readTrackTranslateX(track) - before) > 0.5) return;

      strikes += 1;
      if (strikes < 2) {
        window.setTimeout(sample, FLOW_STALL_SAMPLE_MS);
        return;
      }
      enableFlowManualScroll(rowState);
    }, FLOW_STALL_SAMPLE_MS);
  };

  window.setTimeout(sample, FLOW_STALL_SAMPLE_MS);
}

/** CSS marquee on the compositor thread (stable in Safari while the page scrolls). */
function applyFlowTrackMotion(rowState, rowIndex) {
  const track = rowState.trackElement;
  const W = rowState.segmentWidthPx;
  if (!track || !(W > 0)) return;

  track.style.setProperty("--flow-segment-width", `${W}px`);

  if (getShouldReduceMotion()) {
    track.classList.add("flow-marquee-active");
    track.style.animation = "none";
    track.style.transform = "translate3d(0, 0, 0)";
    enableFlowManualScroll(rowState);
    return;
  }

  const baseSpeed = (FLOW_BASE_SPEEDS[rowIndex] || FLOW_BASE_SPEEDS[0]) * flowMultiplier;
  const speed = baseSpeed * (isFlowMobileLayout() ? FLOW_MOBILE_SPEED_MULTIPLIER : 1);
  const durationSec = W / speed;
  track.style.setProperty("--flow-marquee-duration", `${durationSec}s`);
  track.style.setProperty("--flow-marquee-direction", flowDirection < 0 ? "reverse" : "normal");
  track.style.removeProperty("animation");
  disableFlowManualScroll(rowState);

  // Safari resolves the custom properties a keyframe reads when the animation is
  // created and won't pick up later edits, so restart it whenever the loop
  // distance changes. Every variable above is already set at this point.
  if (
    track.classList.contains("flow-marquee-active") &&
    rowState.appliedSegmentWidthPx !== W
  ) {
    track.classList.remove("flow-marquee-active");
    void track.offsetWidth;
  }
  track.classList.add("flow-marquee-active");
  rowState.appliedSegmentWidthPx = W;

  watchFlowMarqueeStall(rowState);
}

function refreshFlowTrackAnimations() {
  if (!galleryRowsState?.length) return;
  galleryRowsState.forEach((rowState, rowIndex) => {
    applyFlowTrackMotion(rowState, rowIndex);
  });
  syncViewGalleryBurstSpinDuration();
}

/** Keep View Gallery burst spin in sync with flow marquee speed. */
function syncViewGalleryBurstSpinDuration() {
  if (!document.body.classList.contains("page-home")) return;

  const tracks = document.querySelectorAll(
    ".onepage-section--home .gallery-flow-track.flow-marquee-active"
  );
  if (!tracks.length) return;

  let totalSec = 0;
  let count = 0;
  tracks.forEach((track) => {
    const raw = track.style.getPropertyValue("--flow-marquee-duration").trim();
    const sec = parseFloat(raw);
    if (Number.isFinite(sec) && sec > 0) {
      totalSec += sec;
      count += 1;
    }
  });

  if (count > 0) {
    const avgSec = totalSec / count;
    document.documentElement.style.setProperty(
      "--view-gallery-burst-spin-duration",
      `${avgSec}s`
    );
  }
}

/** Prime clip-path, spin animation, and hover fonts so the first hover stays smooth. */
function prewarmViewGalleryHoverFx() {
  if (!document.body.classList.contains("page-home")) return;
  if (!window.matchMedia("(min-width: 769px) and (hover: hover) and (pointer: fine)").matches) {
    return;
  }

  const btn = document.querySelector(".home-bio-row .home-start-btn--pov");
  if (!btn || btn.classList.contains("is-burst-ready")) return;

  syncViewGalleryBurstSpinDuration();

  const warmFonts = [];
  if (document.fonts?.load) {
    warmFonts.push(
      document.fonts.load('700 1rem "DM Sans"'),
      document.fonts.load('900 1rem "DM Sans"'),
      document.fonts.load('900 italic 1rem "DM Sans"')
    );
  }

  const runWarm = () => {
    btn.classList.add("is-hover-prewarming");
    void btn.offsetHeight;
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        btn.classList.remove("is-hover-prewarming");
        btn.classList.add("is-burst-ready");
      });
    });
  };

  if (warmFonts.length) {
    Promise.allSettled(warmFonts).finally(runWarm);
  } else {
    runWarm();
  }
}

let viewGalleryHoverPrewarmScheduled = false;

function scheduleViewGalleryHoverPrewarm() {
  if (!document.body.classList.contains("page-home")) return;
  if (viewGalleryHoverPrewarmScheduled) return;
  viewGalleryHoverPrewarmScheduled = true;

  const btn = document.querySelector(".home-bio-row .home-start-btn--pov");
  if (!btn) return;

  btn.addEventListener(
    "mouseenter",
    () => {
      if (!btn.classList.contains("is-burst-ready")) prewarmViewGalleryHoverFx();
    },
    { once: true, passive: true }
  );

  const run = () => prewarmViewGalleryHoverFx();
  if (typeof requestIdleCallback === "function") {
    requestIdleCallback(run, { timeout: 1800 });
  } else {
    window.setTimeout(run, 700);
  }
}

function startFlowAnimation(rowsState) {
  galleryRowsState = rowsState;
  refreshFlowTrackAnimations();
  scheduleViewGalleryHoverPrewarm();
}

function createGridTile(item, mediaIndex) {
  const tile = document.createElement("button");
  tile.type = "button";
  tile.className = "media-item portfolio-tile";
  tile.dataset.mediaIndex = String(mediaIndex);
  tile.dataset.kind = typeof item === "string" ? "stills" : "video";
  const isFullGalleryPage = document.body.classList.contains("page-full-gallery");
  const isBootPinnedTile =
    !isFullGalleryPage &&
    mediaIndex < FULL_GALLERY_PRIORITY_TILE_COUNT &&
    typeof item === "string";

  // Attach grouping metadata for full-gallery name-prefix sections.
  const src = typeof item === "string" ? item : item.src;
  const knownAspect = typeof item === "string" ? getPathAspectRatio(src) : null;
  if (knownAspect !== null) {
    tile.dataset.aspect = String(knownAspect);
  }
  const customGroup = fullGalleryCustomGroupByPath.get(src);
  if (customGroup) {
    tile.dataset.groupLabel = customGroup.label;
    tile.dataset.groupOrder = String(customGroup.order);
  } else {
    const numberGroup = getNumberedShowGroup(src);
    if (numberGroup !== null) {
      tile.dataset.groupLabel = numberGroup;
      tile.dataset.groupOrder = numberGroup;
    } else {
      tile.dataset.groupLabel = "other";
      tile.dataset.groupOrder = "9999";
    }
  }

  if (typeof item === "string") {
    const img = document.createElement("img");
    if (isBootPinnedTile) {
      assignPinnedImageAttributes(img, item);
    } else if (isFullGalleryPage) {
      if (isGalleryFolderPreviewPath(item)) {
        assignPinnedImageAttributes(img, item);
      } else {
        img.alt = getPhotoAltText(item);
        img.loading = "lazy";
        img.decoding = "async";
        img.dataset.assetPath = item;
        img.src = getAssetUrl(item);
      }
    } else {
      assignPinnedImageAttributes(img, item);
      img.removeAttribute("fetchpriority");
    }
    tile.appendChild(img);
  } else {
    const video = document.createElement("video");
    video.muted = true;
    video.loop = true;
    video.playsInline = true;
    video.preload = isBootPinnedTile ? "auto" : "metadata";
    video.dataset.src = item.src;
    tile.appendChild(video);
  }

  if (isBootPinnedTile) {
    markTilePriorityRender(tile);
  }

  tile.addEventListener("click", () => {
    // Full gallery: swipe through this folder in the same order as the grid.
    if (document.body.classList.contains("page-full-gallery")) {
      const path = typeof item === "string" ? item : item?.src;
      const label = tile.dataset.groupLabel;
      const folder = getFullGalleryFolderDefinitions().find((f) => f.label === label);
      if (path && folder?.sources?.length) {
        const folderIndex = folder.sources.indexOf(path);
        if (folderIndex >= 0) {
          activeGalleryItems = folder.sources;
          openLightboxFromIndex(folderIndex);
          return;
        }
      }
    }
    openLightboxFromIndex(mediaIndex);
  });
  return tile;
}

function readTileNaturalSize(tile) {
  const img = tile.querySelector("img");
  const video = tile.querySelector("video");
  if (img?.naturalWidth && img.naturalHeight) {
    return { nw: img.naturalWidth, nh: img.naturalHeight };
  }
  if (video?.videoWidth && video.videoHeight) {
    return { nw: video.videoWidth, nh: video.videoHeight };
  }
  const nw = parseFloat(tile.dataset.nw || "0");
  const nh = parseFloat(tile.dataset.nh || "0");
  if (nw > 0 && nh > 0) return { nw, nh };
  return { nw: 4, nh: 5 };
}

function waitForTileDimensions(tile) {
  return new Promise((resolve) => {
    const img = tile.querySelector("img");
    const video = tile.querySelector("video");
    const finish = (nw, nh) => {
      tile.dataset.nw = String(nw);
      tile.dataset.nh = String(nh);
      resolve(tile);
    };

    if (img) {
      if (img.complete && img.naturalWidth) {
        finish(img.naturalWidth, img.naturalHeight);
        return;
      }
      img.addEventListener(
        "load",
        () => finish(img.naturalWidth || 1, img.naturalHeight || 1),
        { once: true }
      );
      img.addEventListener("error", () => finish(4, 5), { once: true });
      return;
    }

    if (video) {
      if (video.dataset.src && !video.src) {
        video.src = video.dataset.src;
        video.load();
      }
      const fromVideo = () => {
        const vw = video.videoWidth;
        const vh = video.videoHeight;
        if (vw && vh) finish(vw, vh);
        else finish(16, 9);
      };
      if (video.readyState >= 1 && video.videoWidth) {
        fromVideo();
        return;
      }
      video.addEventListener("loadedmetadata", fromVideo, { once: true });
      video.addEventListener("error", () => finish(16, 9), { once: true });
    } else {
      finish(4, 5);
    }
  });
}

/** Pack items into rows so each row spans the container width (Flickr-style). */
function packJustifiedRows(items, rowWidth, gap, minRowHeight, maxRowHeight) {
  const rows = [];
  let i = 0;
  while (i < items.length) {
    const row = [];
    while (i < items.length) {
      row.push(items[i]);
      i += 1;
      const sumA = row.reduce((s, t) => s + parseFloat(t.dataset.aspect || 1), 0);
      const n = row.length;
      const h = (rowWidth - (n - 1) * gap) / sumA;
      if (h < minRowHeight && row.length > 1) {
        i -= 1;
        row.pop();
        break;
      }
      if (h <= maxRowHeight) {
        break;
      }
    }
    if (row.length) rows.push(row);
  }
  return rows;
}

function getPortfolioGridContentWidth(grid) {
  const rect = grid.getBoundingClientRect();
  const styles = window.getComputedStyle(grid);
  const pl = parseFloat(styles.paddingLeft) || 0;
  const pr = parseFloat(styles.paddingRight) || 0;
  return Math.max(200, rect.width - pl - pr);
}

function renderJustifiedPortfolio(grid, tiles) {
  const visible = tiles.filter((t) => !t.classList.contains("is-hidden"));
  const isNarrowPhone = window.innerWidth <= 414;
  const gap = isNarrowPhone ? 10 : 16;
  const maxRowH = isNarrowPhone ? 240 : 320;
  const minRowH = isNarrowPhone ? 84 : 72;
  const W = getPortfolioGridContentWidth(grid);

  grid.textContent = "";
  if (!visible.length) return;

  const rows = packJustifiedRows(visible, W, gap, minRowH, maxRowH);

  rows.forEach((rowTiles) => {
    const rowEl = document.createElement("div");
    rowEl.className = "portfolio-row";
    rowEl.style.gap = `${gap}px`;
    const sumA = rowTiles.reduce((s, t) => s + parseFloat(t.dataset.aspect || 1), 0);
    const n = rowTiles.length;
    let h = (W - (n - 1) * gap) / sumA;
    if (h > maxRowH) h = maxRowH;

    rowTiles.forEach((tile) => {
      const a = parseFloat(tile.dataset.aspect || 1);
      const w = h * a;
      // Floor values to prevent 1px cumulative overflow on narrow screens.
      tile.style.width = `${Math.floor(w)}px`;
      tile.style.height = `${Math.floor(h)}px`;
      tile.style.flexShrink = "0";
      rowEl.appendChild(tile);
    });

    const usedW = rowTiles.reduce((s, t) => {
      const a = parseFloat(t.dataset.aspect || 1);
      return s + h * a;
    }, 0) + (n - 1) * gap;
    if (usedW < W - 2) {
      rowEl.classList.add("portfolio-row--short");
    }
    grid.appendChild(rowEl);
  });
}

function getTileAspect(tile) {
  const { nw, nh } = readTileNaturalSize(tile);
  const aspect = nw / nh;
  if (Number.isFinite(aspect) && aspect > 0) {
    tile.dataset.aspect = String(aspect);
    tile.dataset.nw = String(nw);
    tile.dataset.nh = String(nh);
    return aspect;
  }
  return parseFloat(tile.dataset.aspect || "1");
}

function prepareFullGalleryTile(tile) {
  tile.classList.add("full-gallery-tile");
  tile.classList.remove(
    "full-gallery-tile--fullwidth",
    "full-gallery-tile--center-x",
    "full-gallery-tile--orphan-portrait"
  );
  tile.style.width = "";
  tile.style.height = "";
  tile.style.flexShrink = "";
}

function appendTilesToFullGalleryGrid(gridEl, tileList) {
  tileList.forEach((tile) => {
    prepareFullGalleryTile(tile);
    gridEl.appendChild(tile);
  });
  if (tileList.length % 2 === 1) {
    const lastTile = tileList[tileList.length - 1];
    if (!lastTile) return;
    lastTile.classList.add("full-gallery-tile--fullwidth");
    if (!isTileLandscape(lastTile)) {
      lastTile.classList.add("full-gallery-tile--orphan-portrait");
    }
  }
  schedulePairedRowHeightSync(gridEl);
}

/** Equalize side-by-side tile heights in 2-col folder grids (DAPHNE-style pairing). */
function syncPairedRowHeightsInGrid(gridEl) {
  if (!gridEl?.classList.contains("portfolio-date-grid")) return;
  if (gridEl.classList.contains("portfolio-date-grid--stacked")) return;

  const tiles = Array.from(
    gridEl.querySelectorAll(":scope > .media-item.full-gallery-tile")
  );
  const gridWidth = gridEl.getBoundingClientRect().width;
  const gapPx = parseFloat(getComputedStyle(gridEl).columnGap || getComputedStyle(gridEl).gap) || 0;
  const colWidth = gridWidth > 0 ? (gridWidth - gapPx) / 2 : 0;

  for (let i = 0; i + 1 < tiles.length; i += 2) {
    const left = tiles[i];
    const right = tiles[i + 1];
    if (!left || !right || right.classList.contains("full-gallery-tile--fullwidth")) break;

    left.style.height = "";
    right.style.height = "";
    let maxH = Math.max(left.getBoundingClientRect().height, right.getBoundingClientRect().height);

    if (maxH < 2 && colWidth > 0) {
      const leftAspect = getTileAspect(left);
      const rightAspect = getTileAspect(right);
      const leftH = leftAspect > 0 ? colWidth / leftAspect : 0;
      const rightH = rightAspect > 0 ? colWidth / rightAspect : 0;
      maxH = Math.max(leftH, rightH);
    }

    if (maxH > 0) {
      left.style.height = `${maxH}px`;
      right.style.height = `${maxH}px`;
    }
  }
}

function schedulePairedRowHeightSync(gridEl) {
  if (!gridEl) return;
  const run = () => syncPairedRowHeightsInGrid(gridEl);
  requestAnimationFrame(() => {
    run();
    requestAnimationFrame(run);
  });
  gridEl.querySelectorAll("img").forEach((img) => {
    if (img.complete && img.naturalWidth > 0) return;
    img.addEventListener("load", run, { once: true });
    img.addEventListener("error", run, { once: true });
  });
}

function refineFullGalleryFolderRowHeights(root) {
  if (!root) return;
  root.querySelectorAll(".portfolio-date-grid").forEach((gridEl) => {
    if (gridEl.classList.contains("portfolio-date-preview-grid--with-stack")) {
      schedulePreviewStackHeightSync(gridEl);
    } else {
      schedulePairedRowHeightSync(gridEl);
    }
  });
}

/** Match a stacked preview column to the height of the tile beside it. */
function syncPreviewStackHeights(gridEl) {
  if (!gridEl) return;
  const lead = gridEl.querySelector(":scope > .media-item.full-gallery-tile");
  const stack = gridEl.querySelector(":scope > .portfolio-date-preview-stack");
  if (!lead || !stack) return;

  // Clear prior sync. Use setProperty(..., 'important') so we win against
  // `.full-gallery-tile { height: auto !important }` (Safari otherwise collapses).
  lead.style.removeProperty("height");
  stack.style.removeProperty("height");
  stack.querySelectorAll(":scope > .media-item").forEach((tile) => {
    tile.style.removeProperty("height");
    tile.style.removeProperty("--stack-slot-h");
  });

  const scale = appliedPageScale > 0 ? appliedPageScale : 1;
  const gridWidth = gridEl.getBoundingClientRect().width / scale;
  const gapPx = parseFloat(getComputedStyle(gridEl).columnGap || getComputedStyle(gridEl).gap) || 0;
  const colWidth = gridWidth > 0 ? (gridWidth - gapPx) / 2 : 0;

  // Prefer aspect-derived height in layout px so page-scale zoom can't skew Safari.
  let targetH = 0;
  if (colWidth > 0) {
    const aspect = getTileAspect(lead);
    if (aspect > 0) targetH = colWidth / aspect;
  }
  if (targetH < 2) {
    targetH = lead.getBoundingClientRect().height / scale;
  }
  if (targetH <= 1) return;

  lead.style.setProperty("height", `${targetH}px`, "important");
  stack.style.setProperty("height", `${targetH}px`, "important");

  const stackGap =
    parseFloat(getComputedStyle(stack).rowGap || getComputedStyle(stack).gap) || 0;
  const kids = Array.from(stack.querySelectorAll(":scope > .media-item"));
  if (!kids.length) return;

  const slotH = Math.max(0, (targetH - stackGap * (kids.length - 1)) / kids.length);
  kids.forEach((tile) => {
    tile.style.setProperty("--stack-slot-h", `${slotH}px`);
    tile.style.setProperty("height", `${slotH}px`, "important");
  });
}

function schedulePreviewStackHeightSync(gridEl) {
  if (!gridEl) return;
  const run = () => syncPreviewStackHeights(gridEl);
  requestAnimationFrame(() => {
    run();
    requestAnimationFrame(run);
  });
  gridEl.querySelectorAll("img").forEach((img) => {
    if (img.complete && img.naturalWidth > 0) return;
    img.addEventListener("load", run, { once: true });
    img.addEventListener("error", run, { once: true });
  });
}

/** One full-width preview row (landscape spread). */
function renderFolderPreviewSpreadTile(parentEl, tile) {
  const gridEl = document.createElement("div");
  gridEl.className =
    "portfolio-date-grid portfolio-date-preview-grid portfolio-date-grid--stacked";
  prepareFullGalleryTile(tile);
  tile.classList.add("full-gallery-tile--fullwidth");
  gridEl.appendChild(tile);
  parentEl.appendChild(gridEl);
}

/** Place preview tiles after the stack: spreads alone, others paired. */
function renderFolderPreviewAfterTiles(parentEl, tiles, spreadSources = []) {
  if (!tiles.length) return;
  const spreadSet = new Set(spreadSources);
  let i = 0;
  while (i < tiles.length) {
    const path = getTileAssetPath(tiles[i]);
    if (spreadSet.has(path)) {
      renderFolderPreviewSpreadTile(parentEl, tiles[i]);
      i += 1;
      continue;
    }
    const run = [];
    while (i < tiles.length && !spreadSet.has(getTileAssetPath(tiles[i]))) {
      run.push(tiles[i]);
      i += 1;
    }
    const gridEl = document.createElement("div");
    gridEl.className = "portfolio-date-grid portfolio-date-preview-grid";
    appendTilesToFullGalleryGrid(gridEl, run);
    parentEl.appendChild(gridEl);
  }
}

/**
 * Closed preview with one column slot holding a vertical stack
 * (Ezra: shot 1 beside stacked 5+6, then 4 as a spread, then 9).
 */
function renderFolderPreviewWithStack(parentEl, tiles, stackAt, stackCount, spreadSources = []) {
  const before = tiles.slice(0, stackAt);
  const stacked = tiles.slice(stackAt, stackAt + stackCount);
  const after = tiles.slice(stackAt + stackCount);
  if (!before.length || stacked.length < stackCount) return false;

  const stackRow = document.createElement("div");
  stackRow.className =
    "portfolio-date-grid portfolio-date-preview-grid portfolio-date-preview-grid--with-stack";

  before.forEach((tile) => {
    prepareFullGalleryTile(tile);
    stackRow.appendChild(tile);
  });

  const stackEl = document.createElement("div");
  stackEl.className = "portfolio-date-preview-stack";
  stacked.forEach((tile) => {
    prepareFullGalleryTile(tile);
    stackEl.appendChild(tile);
  });
  stackRow.appendChild(stackEl);
  parentEl.appendChild(stackRow);
  schedulePreviewStackHeightSync(stackRow);

  renderFolderPreviewAfterTiles(parentEl, after, spreadSources);

  retainGalleryFolderPreviewTiles(tiles);
  return true;
}

/** Always-visible folder preview: first two on desktop, first four on mobile. */
function renderFolderPreview(parentEl, layoutTiles, folderLabel) {
  const show = folderLabel ? getPinnedShowById(folderLabel) : null;
  const preview = layoutTiles.slice(0, getGalleryFolderPreviewCount(folderLabel));
  if (!preview.length) return;

  preview.forEach((tile) => {
    tile.classList.remove(
      "full-gallery-tile--fullwidth",
      "full-gallery-tile--center-x",
      "full-gallery-tile--orphan-portrait"
    );
  });

  const stackAt = Number.isFinite(show?.previewStackAt) ? show.previewStackAt : -1;
  const stackCount = Number.isFinite(show?.previewStackCount) ? show.previewStackCount : 2;
  const spreadSources = Array.isArray(show?.previewSpreadSources)
    ? show.previewSpreadSources
    : [];
  if (
    stackAt >= 0 &&
    renderFolderPreviewWithStack(parentEl, preview, stackAt, stackCount, spreadSources)
  ) {
    return;
  }

  const sameOrientation =
    preview.length === 2 && isTileLandscape(preview[0]) === isTileLandscape(preview[1]);

  if (preview.length > 2) {
    if (spreadSources.length) {
      // Pair consecutive non-spreads; configured spreads each take a full row
      // (e.g. Arlo 01|02, then 03 and 04 alone).
      renderFolderPreviewAfterTiles(parentEl, preview, spreadSources);
    } else {
      // Keep source order and pair consecutive shots.
      for (let i = 0; i < preview.length; i += 2) {
        const pair = preview.slice(i, i + 2);
        const gridEl = document.createElement("div");
        gridEl.className = "portfolio-date-grid portfolio-date-preview-grid";
        appendTilesToFullGalleryGrid(gridEl, pair);
        parentEl.appendChild(gridEl);
      }
    }
  } else if (sameOrientation) {
    const gridEl = document.createElement("div");
    gridEl.className = "portfolio-date-grid portfolio-date-preview-grid";
    appendTilesToFullGalleryGrid(gridEl, preview);
    parentEl.appendChild(gridEl);
  } else {
    preview.forEach((tile) => {
      const gridEl = document.createElement("div");
      gridEl.className = "portfolio-date-grid portfolio-date-preview-grid portfolio-date-grid--stacked";
      prepareFullGalleryTile(tile);
      tile.classList.add("full-gallery-tile--fullwidth");
      gridEl.appendChild(tile);
      parentEl.appendChild(gridEl);
    });
  }

  retainGalleryFolderPreviewTiles(preview);
}

/** One full-width expand row (matches preview spreads, without preview-grid class). */
function renderFolderExpandSpreadTile(parentEl, tile) {
  const gridEl = document.createElement("div");
  gridEl.className = "portfolio-date-grid portfolio-date-grid--stacked";
  prepareFullGalleryTile(tile);
  tile.classList.add("full-gallery-tile--fullwidth");
  gridEl.appendChild(tile);
  parentEl.appendChild(gridEl);
}

/**
 * Expanded folder body: keep folder source order; row-split by orientation,
 * with optional configured full-width spreads (e.g. Lady Marge x Basht 24).
 */
function renderFolderBody(parentEl, tiles, spreadSources = []) {
  if (!tiles.length) return;

  // Tiles arrive in folder source order from createGridTilesFromPaths — do not
  // re-sort by aspect here, or the grid and lightbox swipe order diverge.
  const spreadSet = new Set(spreadSources);
  if (!spreadSet.size) {
    splitTilesIntoSourceOrderOrientationRuns(tiles).forEach((run) => {
      const gridEl = document.createElement("div");
      gridEl.className = "portfolio-date-grid";
      appendTilesToFullGalleryGrid(gridEl, run);
      parentEl.appendChild(gridEl);
    });
    return;
  }

  let i = 0;
  while (i < tiles.length) {
    const path = getTileAssetPath(tiles[i]);
    if (spreadSet.has(path)) {
      renderFolderExpandSpreadTile(parentEl, tiles[i]);
      i += 1;
      continue;
    }
    const run = [];
    while (i < tiles.length && !spreadSet.has(getTileAssetPath(tiles[i]))) {
      run.push(tiles[i]);
      i += 1;
    }
    splitTilesIntoSourceOrderOrientationRuns(run).forEach((orientRun) => {
      const gridEl = document.createElement("div");
      gridEl.className = "portfolio-date-grid";
      appendTilesToFullGalleryGrid(gridEl, orientRun);
      parentEl.appendChild(gridEl);
    });
  }
}

function getTileAssetPath(tile) {
  const idx = Number(tile.dataset.mediaIndex);
  if (Number.isFinite(idx) && activeGalleryItems[idx]) {
    const item = activeGalleryItems[idx];
    return typeof item === "string" ? item : item.src;
  }
  const img = tile.querySelector("img");
  if (img?.src) {
    const match = img.src.match(/Assets\/optimized\/[^?#]+/);
    if (match) return match[0];
  }
  return "";
}

function sortTilesByAssetOrder(tiles, sourcePaths) {
  const order = new Map(sourcePaths.map((path, index) => [path, index]));
  return [...tiles].sort((a, b) => {
    const rankA = order.get(getTileAssetPath(a)) ?? 9999;
    const rankB = order.get(getTileAssetPath(b)) ?? 9999;
    return rankA - rankB;
  });
}

function sortTilesByFullGalleryListOrder(tiles) {
  const order = new Map();
  fullGalleryNumberedItems.forEach((item, index) => {
    if (typeof item === "string") order.set(item, index);
  });
  return [...tiles].sort((a, b) => {
    const rankA = order.get(getTileAssetPath(a)) ?? 9999;
    const rankB = order.get(getTileAssetPath(b)) ?? 9999;
    return rankA - rankB;
  });
}

function isTileLandscape(tile) {
  return getTileAspect(tile) >= 1;
}

/** Split in source order; each run is same orientation so 2-col rows never mix L+P. */
function splitTilesIntoSourceOrderOrientationRuns(tiles) {
  if (!tiles.length) return [];
  const runs = [];
  let run = [tiles[0]];
  let runLandscape = isTileLandscape(tiles[0]);

  for (let i = 1; i < tiles.length; i += 1) {
    const tile = tiles[i];
    if (isTileLandscape(tile) === runLandscape) {
      run.push(tile);
    } else {
      runs.push(run);
      run = [tile];
      runLandscape = isTileLandscape(tile);
    }
  }
  runs.push(run);
  return runs;
}

/** Render tiles in separate 2-col grids so landscapes and portraits are never side-by-side. */
function appendTilesInOrientationGroups(parentEl, tiles) {
  renderFolderBody(parentEl, tiles);
}

/** Minimal expand/collapse control — bottom-right of the folder. */
function createFolderToggleButton(isExpanded) {
  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = "portfolio-date-toggle";
  if (isExpanded) btn.classList.add("portfolio-date-toggle--expanded");
  btn.setAttribute("aria-expanded", String(isExpanded));
  btn.setAttribute("aria-label", isExpanded ? "Show Less" : "View More");

  const label = document.createElement("span");
  label.className = "portfolio-date-toggle__label";
  label.textContent = isExpanded ? "Show Less" : "View More";
  btn.appendChild(label);

  const icon = document.createElement("span");
  icon.className = "portfolio-date-toggle__icon";
  icon.setAttribute("aria-hidden", "true");
  icon.innerHTML =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.75" stroke-linecap="round" stroke-linejoin="round"><polyline points="4 9 12 17 20 9"></polyline></svg>';
  btn.appendChild(icon);
  return btn;
}

function setFolderToggleState(btn, isOpen) {
  if (!btn) return;
  btn.classList.toggle("portfolio-date-toggle--expanded", isOpen);
  btn.setAttribute("aria-expanded", String(isOpen));
  btn.setAttribute("aria-label", isOpen ? "Show Less" : "View More");
  const label = btn.querySelector(".portfolio-date-toggle__label");
  if (label) label.textContent = isOpen ? "Show Less" : "View More";
}

/** Small up-arrow control in the folder header — visible only while expanded. */
function createFolderTopCollapseButton() {
  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = "portfolio-date-collapse";
  btn.setAttribute("aria-label", "Show Less");

  const label = document.createElement("span");
  label.className = "portfolio-date-collapse__label";
  label.textContent = "Show Less";
  btn.appendChild(label);

  const icon = document.createElement("span");
  icon.className = "portfolio-date-collapse__icon";
  icon.setAttribute("aria-hidden", "true");
  icon.innerHTML =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.75" stroke-linecap="round" stroke-linejoin="round"><polyline points="4 9 12 17 20 9"></polyline></svg>';
  btn.appendChild(icon);
  return btn;
}

/**
 * Root `zoom` (laptop page-scale) makes getBoundingClientRect live in viewport
 * space while window.scrollY stays in layout space. A viewport-pixel delta must
 * be multiplied by the page scale before it's applied as a scroll delta.
 */
function getPageScaleFactor() {
  return appliedPageScale > 0 ? appliedPageScale : 1;
}

/** First closed-preview row (the first two images, or Ezra's 01 + stack). */
function getGalleryFolderFirstPreviewRow(sectionEl) {
  const rowsWrap = sectionEl?.querySelector(".portfolio-date-rows");
  if (!rowsWrap) return null;

  const firstGrid = rowsWrap.querySelector(":scope > .portfolio-date-preview-grid");
  if (firstGrid) return firstGrid;

  const tiles = Array.from(
    rowsWrap.querySelectorAll(":scope > .portfolio-date-grid .media-item")
  ).slice(0, 2);
  if (!tiles.length) return null;

  // No dedicated preview grid — union the first two tiles into a synthetic box
  // via the first tile's parent grid when possible.
  return tiles[0].closest(".portfolio-date-grid") || tiles[0];
}

/**
 * Scroll target for folder jumps (side nav / hash / collapse).
 * Pin the folder heading just under the fixed gallery bar so the title stays
 * visible and the first preview row sits centred in the space below — matching
 * the closed-folder landing composition.
 */
function getGalleryFolderPreviewCenteredScrollTarget(sectionEl) {
  if (!sectionEl) return null;

  const heading =
    sectionEl.querySelector(".portfolio-date-header") ||
    getGalleryFolderFirstPreviewRow(sectionEl) ||
    sectionEl;
  const rect = heading.getBoundingClientRect();
  if (!Number.isFinite(rect.top)) return null;

  const headerOffset = getFixedHeaderScrollOffset();
  const scale = getPageScaleFactor();
  return Math.max(0, getPageScrollTop() + (rect.top - headerOffset) * scale);
}

/** Instant jump to the folder landing position (after collapse or nav pick). */
function scrollToFolderPreview(sectionEl) {
  if (!sectionEl) return;
  const run = () => {
    const target = getGalleryFolderPreviewCenteredScrollTarget(sectionEl);
    if (target !== null) setPageScrollTop(target);
  };
  run();
  // Row-height sync / image decode can nudge layout after the jump.
  requestAnimationFrame(() => {
    run();
    requestAnimationFrame(run);
  });
}

function createPortfolioDateGroupSection(folderDef, gap, isFullGalleryPage) {
  const label = folderDef.label;
  const sources = folderDef.sources || [];
  const layoutTiles = createGridTilesFromPaths(sources);

  const section = document.createElement("section");
  section.className = "portfolio-date-group";
  section.dataset.folderLabel = label;
  if (isFullGalleryPage) {
    section.id = `folder-${label}`;
    section.style.setProperty("--portfolio-section-gap", `${gap}px`);
  }

  const isExpanded = fullGalleryExpandedGroups.has(label);
  section.classList.add(isExpanded ? "portfolio-date-group--expanded" : "portfolio-date-group--collapsed");

  const headerRow = document.createElement("div");
  headerRow.className = "portfolio-date-header";
  const heading = document.createElement("h3");
  heading.className = "portfolio-date-heading";
  heading.textContent = fullGallerySectionTitles[label] || `Placeholder Heading ${label}_`;
  headerRow.appendChild(heading);

  const rowsWrap = document.createElement("div");
  rowsWrap.className = "portfolio-date-rows";
  rowsWrap.style.setProperty("--portfolio-section-gap", `${gap}px`);

  const previewPaths = getGalleryFolderPreviewPaths(label, sources);
  const tilesByPath = new Map();
  layoutTiles.forEach((tile) => {
    const path = getTileAssetPath(tile);
    if (path && !tilesByPath.has(path)) tilesByPath.set(path, tile);
  });
  const previewTiles = previewPaths
    .map((path) => tilesByPath.get(path))
    .filter(Boolean);
  // Fresh tiles if a preview path was missing from the layout list.
  if (previewTiles.length !== previewPaths.length) {
    previewTiles.length = 0;
    createGridTilesFromPaths(previewPaths).forEach((tile) => previewTiles.push(tile));
  }
  const extraPaths = getGalleryFolderExtraPaths(label, sources);
  const hasCollapsibleExtra = isFullGalleryPage && extraPaths.length > 0;

  const topCollapseBtn = hasCollapsibleExtra ? createFolderTopCollapseButton() : null;
  if (topCollapseBtn) {
    headerRow.appendChild(topCollapseBtn);
  }

  if (isFullGalleryPage) {
    retainGalleryFolderPreviewTiles(previewTiles);
    if (!hasCollapsibleExtra) {
      retainGalleryFolderPreviewTiles(layoutTiles);
    }
  }

  if (hasCollapsibleExtra) {
    renderFolderPreview(rowsWrap, previewTiles, label);

    const extraOuter = document.createElement("div");
    extraOuter.className = "portfolio-date-extra";
    if (isExpanded) {
      extraOuter.classList.add("portfolio-date-extra--open");
    }
    const extraInner = document.createElement("div");
    extraInner.className = "portfolio-date-extra-inner";
    extraOuter.appendChild(extraInner);
    rowsWrap.appendChild(extraOuter);

    if (isExpanded) {
      loadGalleryFolderExpandedImages(extraInner, extraPaths);
    }

    const toggleBtn = createFolderToggleButton(isExpanded);

    const setFolderExpanded = (open) => {
      if (open) {
        fullGalleryExpandedGroups.add(label);
        ensureGalleryFolderExpandedDom(extraInner, extraPaths);
        extraOuter.classList.add("portfolio-date-extra--open");
        section.classList.remove("portfolio-date-group--collapsed");
        section.classList.add("portfolio-date-group--expanded");
        setFolderToggleState(toggleBtn, true);
        refineFullGalleryFolderRowHeights(extraInner);
        void loadGalleryFolderExpandedImages(extraInner, extraPaths);
        return;
      }

      fullGalleryExpandedGroups.delete(label);
      extraOuter.classList.remove("portfolio-date-extra--open");
      section.classList.remove("portfolio-date-group--expanded");
      section.classList.add("portfolio-date-group--collapsed");
      setFolderToggleState(toggleBtn, false);
      void extraOuter.offsetHeight;
      scrollToFolderPreview(section);
    };

    toggleBtn.addEventListener("click", () => {
      setFolderExpanded(!extraOuter.classList.contains("portfolio-date-extra--open"));
    });

    topCollapseBtn.addEventListener("click", () => {
      setFolderExpanded(false);
    });

    section.expandFolder = () => setFolderExpanded(true);

    section.appendChild(headerRow);
    section.appendChild(rowsWrap);
    section.appendChild(toggleBtn);
    return section;
  }

  renderFolderBody(rowsWrap, layoutTiles);
  section.appendChild(headerRow);
  section.appendChild(rowsWrap);
  return section;
}

function getFullGallerySectionGap() {
  const isNarrowPhone = window.innerWidth <= 414;
  const baseGap = isNarrowPhone ? 10 : 16;
  return Math.round(baseGap * 0.8);
}

function getFullGalleryFolderDisplayTitle(label) {
  return fullGallerySectionTitles[label] || `Placeholder Heading ${label}_`;
}

function getFullGalleryLeftGutterPx() {
  const visualWidth = document.documentElement.clientWidth || window.innerWidth;
  const scale = appliedPageScale > 0 ? appliedPageScale : 1;
  const viewportWidth = visualWidth / scale;
  const rootFontPx =
    parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
  const gridMaxPx = Math.min(83.2 * rootFontPx, viewportWidth * 0.8);
  return Math.max(0, (viewportWidth - gridMaxPx) / 2);
}

function ensureFullGalleryFolderNav() {
  let nav = document.getElementById("full-gallery-folder-nav");
  if (!nav) {
    nav = document.createElement("nav");
    nav.id = "full-gallery-folder-nav";
    nav.className = "full-gallery-folder-nav";
    nav.setAttribute("aria-label", "Gallery folders");
    nav.hidden = true;
    const list = document.createElement("ol");
    list.className = "full-gallery-folder-nav__list";
    nav.appendChild(list);
    document.body.appendChild(nav);
  }
  return nav;
}

/** Flag which edges of the folder index are cut off, so CSS can fade them. */
function updateFullGalleryFolderNavFades(list) {
  if (!list) return;
  const overflow = list.scrollHeight - list.clientHeight;
  const overflowing = overflow > 1;
  list.classList.toggle("full-gallery-folder-nav__list--overflowing", overflowing);
  list.classList.toggle(
    "full-gallery-folder-nav__list--scrolled-from-top",
    overflowing && list.scrollTop > 1
  );
  list.classList.toggle(
    "full-gallery-folder-nav__list--scrolled-to-end",
    overflowing && list.scrollTop >= overflow - 1
  );
}

function setupFullGalleryFolderNavScroll(list) {
  if (!list || list.dataset.scrollFadesBound === "true") return;
  list.dataset.scrollFadesBound = "true";

  let rafId = null;
  const schedule = () => {
    if (rafId !== null) return;
    rafId = requestAnimationFrame(() => {
      rafId = null;
      updateFullGalleryFolderNavFades(list);
    });
  };

  list.addEventListener("scroll", schedule, { passive: true });
  window.addEventListener("resize", schedule, { passive: true });
}

/**
 * Folder index labels swell toward the pointer: nearer items get larger,
 * farther ones stay at the idle 85% scale. Opacity stays hover-only in CSS.
 *
 * Labels use `rotate: 22deg` from the left edge — hit-test that oriented box.
 *
 * Root page-scale sets `html { zoom }`. Under that zoom, mouse clientX/Y are in
 * visual viewport px (0…innerWidth), while getBoundingClientRect / offsetWidth
 * stay in layout px (the 1920-wide desktop space). Convert the pointer into
 * layout space before comparing — desktop scale=1 is a no-op.
 */
function setupFullGalleryFolderNavProximity(nav) {
  if (!nav || nav.dataset.proximityBound === "true") return;
  nav.dataset.proximityBound = "true";

  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  /** Soft falloff outside the label box, in layout px. */
  const RADIUS_LAYOUT_PX = 88;
  /** Matches CSS idle `scale(0.85)` on `.full-gallery-folder-nav__link`. */
  const IDLE_SCALE = 0.85;
  /** Matches CSS `rotate: 22deg` on `.full-gallery-folder-nav__link`. */
  const LABEL_ROT_RAD = (22 * Math.PI) / 180;
  const COS_R = Math.cos(LABEL_ROT_RAD);
  const SIN_R = Math.sin(LABEL_ROT_RAD);
  let pointerX = 0;
  let pointerY = 0;
  let hasPointer = false;
  let rafId = null;

  const resetLinks = () => {
    nav.querySelectorAll(".full-gallery-folder-nav__link").forEach((link) => {
      link.style.removeProperty("--folder-nav-t");
    });
  };

  /** Visual clientX/Y → layout px under root `zoom`. */
  const pointerToLayout = (clientX, clientY) => {
    const scale = getPageScaleFactor();
    if (!(scale > 0) || scale >= 0.999) return { x: clientX, y: clientY };
    return { x: clientX / scale, y: clientY / scale };
  };

  /**
   * Distance from layout-space pointer to the rotated idle label rectangle.
   * Origin = transform-origin (left center), including the link's negative margin.
   */
  const distToRotatedLabel = (link, item, layoutX, layoutY) => {
    const itemRect = item.getBoundingClientRect();
    if (!(itemRect.width > 0) || !(itemRect.height > 0)) return Infinity;

    // offset* matches getBoundingClientRect space (layout under page zoom).
    const labelW = Math.max(1, link.offsetWidth * IDLE_SCALE);
    const labelH = Math.max(1, link.offsetHeight * IDLE_SCALE);
    const marginLeft = parseFloat(getComputedStyle(link).marginLeft) || 0;

    const ox = itemRect.left + marginLeft;
    const oy = itemRect.top + itemRect.height * 0.5;

    const px = layoutX - ox;
    const py = layoutY - oy;
    // Unrotate into label-local space (x along the type, y across it).
    const localX = px * COS_R + py * SIN_R;
    const localY = -px * SIN_R + py * COS_R;

    const dx = localX < 0 ? -localX : localX > labelW ? localX - labelW : 0;
    const halfH = labelH * 0.5;
    const dy = Math.abs(localY) <= halfH ? 0 : Math.abs(localY) - halfH;
    return Math.hypot(dx, dy);
  };

  const apply = () => {
    rafId = null;
    if (
      reducedMotion.matches ||
      nav.hidden ||
      !document.body.classList.contains("is-gallery-dark")
    ) {
      resetLinks();
      return;
    }

    const links = nav.querySelectorAll(".full-gallery-folder-nav__link");
    if (!links.length) return;

    if (!hasPointer) {
      resetLinks();
      return;
    }

    const { x: layoutX, y: layoutY } = pointerToLayout(pointerX, pointerY);

    links.forEach((link) => {
      const item = link.closest(".full-gallery-folder-nav__item") || link;
      const dist = distToRotatedLabel(link, item, layoutX, layoutY);
      const linear = Math.max(0, 1 - dist / RADIUS_LAYOUT_PX);
      // Smoothstep so neighbors ease in instead of hard banding.
      const t = linear * linear * (3 - 2 * linear);
      link.style.setProperty("--folder-nav-t", t.toFixed(4));
    });
  };

  const schedule = () => {
    if (rafId !== null) return;
    rafId = requestAnimationFrame(apply);
  };

  window.addEventListener(
    "pointermove",
    (event) => {
      if (event.pointerType === "touch") return;
      hasPointer = true;
      pointerX = event.clientX;
      pointerY = event.clientY;
      schedule();
    },
    { passive: true }
  );

  document.documentElement.addEventListener(
    "mouseleave",
    () => {
      hasPointer = false;
      schedule();
    },
    { passive: true }
  );

  window.addEventListener(
    "blur",
    () => {
      hasPointer = false;
      schedule();
    },
    { passive: true }
  );

  // Theme class toggles while scrolling the gallery peach→black fade.
  const themeObserver = new MutationObserver(schedule);
  themeObserver.observe(document.body, {
    attributes: true,
    attributeFilter: ["class"],
  });

  const list = nav.querySelector(".full-gallery-folder-nav__list");
  if (list) {
    list.addEventListener("scroll", schedule, { passive: true });
  }
  window.addEventListener("resize", schedule, { passive: true });
}

function renderFullGalleryFolderNav(grid) {
  const nav = ensureFullGalleryFolderNav();
  const list = nav.querySelector(".full-gallery-folder-nav__list");
  if (!list) return;

  list.textContent = "";
  const isDesktop = window.matchMedia("(min-width: 769px)").matches;
  const gutterPx = getFullGalleryLeftGutterPx();
  const folders = getFullGalleryFolderDefinitions();

  if (!isDesktop || folders.length === 0 || gutterPx < 68) {
    nav.hidden = true;
    return;
  }

  nav.hidden = false;
  nav.style.setProperty("--full-gallery-nav-max-width", `${Math.max(56, gutterPx - 14)}px`);

  folders.forEach((folder) => {
    const label = folder.label;
    const li = document.createElement("li");
    li.className = "full-gallery-folder-nav__item";

    const link = document.createElement("a");
    link.className = "full-gallery-folder-nav__link";
    link.href = `#folder-${CSS.escape(label)}`;
    link.textContent = getFullGalleryFolderDisplayTitle(label);

    const section = grid.querySelector(
      `.portfolio-date-group[data-folder-label="${label}"]`
    );
    if (section) {
      section.id = `folder-${label}`;
      link.addEventListener("click", (event) => {
        event.preventDefault();
        if (typeof section.expandFolder === "function") {
          section.expandFolder();
        }
        scrollToFolderPreview(section);
      });
    }

    li.appendChild(link);
    list.appendChild(li);
  });

  setupFullGalleryFolderNavScroll(list);
  setupFullGalleryFolderNavProximity(nav);
  requestAnimationFrame(() => updateFullGalleryFolderNavFades(list));
}

function renderFullGalleryFolders(grid) {
  const gap = getFullGallerySectionGap();
  grid.style.setProperty("--portfolio-section-gap", `${gap}px`);
  grid.textContent = "";

  getFullGalleryFolderDefinitions().forEach((folderDef) => {
    grid.appendChild(createPortfolioDateGroupSection(folderDef, gap, true));
  });

  ensureGalleryFolderGroupObservers(grid);
  grid.querySelectorAll(`[${GALLERY_FOLDER_PREVIEW_ATTR}]`).forEach((tile) => {
    retainGalleryFolderPreviewTile(tile);
  });
  refreshPinnedImageSources(grid);
  warmGalleryFolderPreviewTiles(grid);

  const aboveFoldSections = grid.querySelectorAll(
    ".portfolio-date-group[data-folder-label]"
  );
  for (let i = 0; i < Math.min(3, aboveFoldSections.length); i += 1) {
    const section = aboveFoldSections[i];
    const label = section.dataset.folderLabel;
    if (label) {
      preparedGalleryFolderGroups.add(label);
    }
  }

  preparedGalleryFolderGroups.forEach((label) => {
    const section = grid.querySelector(`.portfolio-date-group[data-folder-label="${label}"]`);
    if (!section) return;
    section.querySelectorAll(`[${GALLERY_FOLDER_PREVIEW_ATTR}]`).forEach((tile) => {
      retainGalleryFolderPreviewTile(tile);
    });
    refreshPinnedImageSources(section);
    if (fullGalleryExpandedGroups.has(label)) {
      const folder = getFullGalleryFolderDefinitions().find((f) => f.label === label);
      const extraInner = section.querySelector(".portfolio-date-extra-inner");
      if (folder && extraInner) {
        loadGalleryFolderExpandedImages(
          extraInner,
          getGalleryFolderExtraPaths(label, folder.sources)
        );
      }
    }
  });

  renderFullGalleryFolderNav(grid);
  refineFullGalleryFolderRowHeights(grid);
}

function refineVisibleGalleryFolderLayouts(grid) {
  if (!grid) return;
  grid.querySelectorAll(`[${GALLERY_FOLDER_PREVIEW_ATTR}]`).forEach((tile) => {
    getTileAspect(tile);
  });
  refineFullGalleryFolderRowHeights(grid);
}

function setupFullGalleryPage(grid) {
  activeGalleryItems = fullGalleryNumberedItems;

  renderFullGalleryFolders(grid);
  refineVisibleGalleryFolderLayouts(grid);

  let resizeTimer;
  let lastGalleryWidth = window.innerWidth;
  function onResizeFullGallery() {
    const nextWidth = window.innerWidth;
    if (Math.abs(nextWidth - lastGalleryWidth) < 2) return;
    lastGalleryWidth = nextWidth;
    clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(() => {
      renderFullGalleryFolders(grid);
      refineVisibleGalleryFolderLayouts(grid);
    }, 120);
  }
  window.addEventListener("resize", onResizeFullGallery);

  refineFullGalleryFolderRowHeights(grid);
}

// Full-gallery helper: group visible tiles by leading filename number and render
// each numeric bucket as its own section, ordered 1 -> n.
function renderJustifiedPortfolioByNamePrefix(grid, tiles) {
  renderFullGalleryFolders(grid);
}

function setupGridGallery() {
  const grid = document.getElementById("gallery-grid");
  if (!grid) return;
  const isFullGalleryPage = document.body.classList.contains("page-full-gallery");

  if (isFullGalleryPage) {
    setupFullGalleryPage(grid);
    return;
  }

  const sourceItems = mediaItems;
  activeGalleryItems = sourceItems;
  const fragment = document.createDocumentFragment();
  sourceItems.forEach((item, idx) => fragment.appendChild(createGridTile(item, idx)));
  grid.appendChild(fragment);

  const tiles = Array.from(grid.querySelectorAll(".media-item"));
  const metaEl = document.getElementById("portfolio-meta");
  const filterButtons = Array.from(document.querySelectorAll(".portfolio-filter[data-filter]"));
  const MAX_COLLAPSED_ITEMS = 12;
  let currentFilter = "all";
  const groupByNamePrefix = false;

  let toggleWrap = null;
  let toggleBtn = null;
  if (!isFullGalleryPage) {
    toggleWrap = document.createElement("div");
    toggleWrap.className = "portfolio-toggle";
    toggleBtn = document.createElement("button");
    toggleBtn.type = "button";
    toggleBtn.className = "portfolio-toggle__button";
    toggleBtn.textContent = "View full gallery";
    toggleWrap.appendChild(toggleBtn);
    grid.insertAdjacentElement("afterend", toggleWrap);
  }

  const io =
    "IntersectionObserver" in window
      ? new IntersectionObserver(
          (entries) => {
            entries.forEach((entry) => {
              const video = entry.target.querySelector("video");
              if (!video) return;
              if (entry.isIntersecting) {
                if (!video.src && video.dataset.src) {
                  video.src = video.dataset.src;
                  video.load();
                }
                video.play().catch(() => {});
              } else {
                video.pause();
              }
            });
          },
          { rootMargin: "420px 0px 420px 0px", threshold: 0.01 }
        )
      : null;

  function applyFilter(filterValue) {
    currentFilter = filterValue;
    tiles.forEach((tile) => {
      const kind = tile.dataset.kind || "stills";
      const show =
        filterValue === "all" ||
        (filterValue === "stills" && kind === "stills") ||
        (filterValue === "video" && kind === "video");
      tile.classList.toggle("is-hidden", !show);
      tile.classList.remove("is-collapsed-hidden");
      if (!show) tile.querySelector("video")?.pause();
    });

    const matchingTiles = tiles.filter((t) => !t.classList.contains("is-hidden"));
    matchingTiles.forEach((tile, idx) => {
      const shouldHideForCollapse = !isFullGalleryPage && idx >= MAX_COLLAPSED_ITEMS;
      tile.classList.toggle("is-collapsed-hidden", shouldHideForCollapse);
      if (shouldHideForCollapse) tile.querySelector("video")?.pause();
    });

    if (!isFullGalleryPage && toggleWrap && toggleBtn) {
      const hasOverflow = matchingTiles.length > MAX_COLLAPSED_ITEMS;
      toggleWrap.classList.toggle("is-hidden", !hasOverflow);
      if (hasOverflow) {
        toggleBtn.textContent = "View full gallery";
      }
    }

    if (metaEl) {
      metaEl.textContent = `${matchingTiles.length} works`;
    }
    if (groupByNamePrefix) {
      renderJustifiedPortfolioByNamePrefix(grid, tiles);
    } else {
      renderJustifiedPortfolio(grid, tiles);
    }
  }

  filterButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      filterButtons.forEach((b) => b.classList.remove("is-active"));
      btn.classList.add("is-active");
      applyFilter(btn.dataset.filter || "all");
    });
  });

  toggleBtn?.addEventListener("click", () => {
    const target = new URL("full-gallery.html", window.location.href);
    if (currentFilter && currentFilter !== "all") {
      target.searchParams.set("filter", currentFilter);
    }
    window.location.href = target.toString();
  });

  let resizeTimer;
  let lastGalleryWidth = window.innerWidth;
  function onResizeGallery() {
    const nextWidth = window.innerWidth;
    // Mobile browser chrome show/hide emits resize during scroll.
    // Re-layout only when width meaningfully changes.
    if (Math.abs(nextWidth - lastGalleryWidth) < 2) return;
    lastGalleryWidth = nextWidth;
    clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(() => {
      if (groupByNamePrefix) {
        renderJustifiedPortfolioByNamePrefix(grid, tiles);
      } else {
        renderJustifiedPortfolio(grid, tiles);
      }
    }, 120);
  }
  window.addEventListener("resize", onResizeGallery);

  const requestedFilter = new URLSearchParams(window.location.search).get("filter");
  const initialFilter =
    requestedFilter === "stills" || requestedFilter === "video" ? requestedFilter : "all";
  const initialBtn = filterButtons.find((b) => (b.dataset.filter || "all") === initialFilter);
  if (initialBtn) {
    filterButtons.forEach((b) => b.classList.remove("is-active"));
    initialBtn.classList.add("is-active");
  }

  // Render immediately with available/fallback dimensions so gallery appears at once.
  tiles.forEach((t) => {
    const { nw, nh } = readTileNaturalSize(t);
    t.dataset.aspect = String(nw / nh);
  });
  if (isFullGalleryPage) {
    applyFilter(initialFilter);
  } else {
    requestAnimationFrame(() => {
      requestAnimationFrame(() => applyFilter(initialFilter));
    });
  }

  // Refine layout as images load; re-render when aspects change so orientation runs stay correct.
  const refineLayoutFromTiles = (tilesToRefine) => {
    Promise.all(tilesToRefine.map((t) => waitForTileDimensions(t))).then(() => {
      let needsRerender = false;
      tilesToRefine.forEach((t) => {
        const prevAspect = Number(t.dataset.aspect || 0);
        getTileAspect(t);
        const nextAspect = Number(t.dataset.aspect || 0);
        if (!Number.isFinite(prevAspect) || Math.abs(prevAspect - nextAspect) > 0.02) {
          needsRerender = true;
        }
      });
      if (!needsRerender) return;
      requestAnimationFrame(() => {
        if (groupByNamePrefix) {
          renderJustifiedPortfolioByNamePrefix(grid, tiles);
        } else {
          renderJustifiedPortfolio(grid, tiles);
        }
      });
    });
  };

  refineLayoutFromTiles(tiles);

  if (io) tiles.forEach((tile) => io.observe(tile));
}

/** Pixels from viewport top where section content should align (fixed bar + small gap). */
function getFixedHeaderScrollOffset() {
  const bar = document.querySelector(".gallery-bar");
  const h = bar?.getBoundingClientRect().height ?? 0;
  const fallback = window.innerWidth <= 768 ? 104 : 128;
  return (h > 0 ? h : fallback) + 16;
}

function getPageScrollTop() {
  const se = document.scrollingElement || document.documentElement;
  return window.scrollY ?? se?.scrollTop ?? document.body?.scrollTop ?? 0;
}

function setPageScrollTop(top) {
  const y = Math.max(0, top);
  window.scrollTo({ top: y, behavior: "auto" });
}

/** Actual scroll container for the one-page layout. */
function getOnePageScrollRoot() {
  return document.scrollingElement || document.documentElement || document.body;
}

/** Mobile: one passive scroll listener + one RAF per frame for all scroll-driven UI. */
let mobileScrollBatchRafId = 0;
let mobileScrollListenerBound = false;
const mobileScrollHandlers = [];

function registerMobileScrollHandler(fn) {
  if (!isFlowMobileLayout()) return null;
  mobileScrollHandlers.push(fn);
  ensureMobileScrollListener();
  return () => {
    const index = mobileScrollHandlers.indexOf(fn);
    if (index >= 0) mobileScrollHandlers.splice(index, 1);
  };
}

function ensureMobileScrollListener() {
  if (mobileScrollListenerBound || !mobileScrollHandlers.length) return;
  mobileScrollListenerBound = true;

  const onScroll = () => {
    if (mobileScrollBatchRafId) return;
    mobileScrollBatchRafId = requestAnimationFrame(() => {
      mobileScrollBatchRafId = 0;
      mobileScrollHandlers.slice().forEach((fn) => fn());
    });
  };

  window.addEventListener("scroll", onScroll, { passive: true });
}

/** Keep finger-scroll position when flow DOM above the fold is rebuilt. */
function preserveScrollPosition(fn) {
  const scrollY = getPageScrollTop();
  fn();
  requestAnimationFrame(() => {
    if (Math.abs(getPageScrollTop() - scrollY) > 2) {
      setPageScrollTop(scrollY);
    }
  });
}

/**
 * Same scroll math as gallery menu in-page links (fixed header offset).
 * Contact jumps center the contact card in the viewport (menu / hash).
 * @param {Element} target
 * @param {{ instant?: boolean }} [options] Pass `{ instant: true }` for immediate jump (e.g. hire pill).
 */
function isContactScrollTarget(target) {
  if (!target) return false;
  if (target.id === "contact-heading" || target.id === "contact-section") return true;
  return Boolean(target.closest?.(".onepage-section--contact"));
}

function scrollContactCardToViewportCenter(options) {
  const opts = options || {};
  const section =
    document.querySelector(".page--onepage .onepage-section--contact") ||
    document.getElementById("contact-section");
  const card = section?.querySelector(".contact__card");
  if (!card) return false;

  const root = getOnePageScrollRoot();
  const instant =
    opts.instant === true || window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;

  suppressMobileBioExpand(instant ? 400 : 1800);
  revealContactFromNav();
  scheduleContactSectionLayout();

  const run = () => {
    const currentTop = getPageScrollTop();
    const rect = card.getBoundingClientRect();
    if (!(rect.height > 0)) return;
    const cardCenterDoc = rect.top + currentTop + rect.height / 2;
    const destination = Math.max(0, Math.round(cardCenterDoc - window.innerHeight / 2));
    if (root === document.body || root === document.documentElement) {
      window.scrollTo({ top: destination, behavior: instant ? "auto" : "smooth" });
      return;
    }
    root.scrollTo({ top: destination, behavior: instant ? "auto" : "smooth" });
  };

  // Let contact reveal + layout offset settle before measuring the card.
  if (instant) {
    run();
  } else {
    window.requestAnimationFrame(() => window.requestAnimationFrame(run));
  }
  return true;
}

function scrollToSectionWithOffset(target, options) {
  if (!target) return;
  if (isContactScrollTarget(target) && scrollContactCardToViewportCenter(options)) {
    return;
  }

  const opts = options || {};
  const root = getOnePageScrollRoot();
  const currentTop = getPageScrollTop();
  const targetTop = target.getBoundingClientRect().top + currentTop;
  // Menu clicks were landing ~1in too high; reduce the header offset for nav jumps.
  const offset = Math.max(0, getFixedHeaderScrollOffset() - 96);
  const destination = Math.max(0, targetTop - offset);
  const instant =
    opts.instant === true || window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;

  // Rates jumps pass the bio — don't let expand+pin steal the smooth scroll.
  if (
    target.id === "rates-heading" ||
    target.id === "rates-section" ||
    Boolean(target.closest?.(".onepage-section--rates"))
  ) {
    suppressMobileBioExpand(instant ? 400 : 1800);
  }

  if (root === document.body || root === document.documentElement) {
    window.scrollTo({ top: destination, behavior: instant ? "auto" : "smooth" });
    return;
  }
  root.scrollTo({ top: destination, behavior: instant ? "auto" : "smooth" });
}

/**
 * Map URL hash fragment id to the element we scroll to on the home page,
 * matching `.gallery-bar__menu-link` targets (e.g. contact uses `#contact-heading`).
 * @param {string} hashId raw id without `#`
 */
function resolveIndexHashScrollTarget(hashId) {
  if (!hashId) return null;
  const id = decodeURIComponent(hashId.split("&")[0]);
  if (id === "contact-section") {
    return document.getElementById("contact-heading") || document.getElementById("contact-section");
  }
  if (id === "rates-section") {
    return document.getElementById("rates-heading") || document.getElementById("rates-section");
  }
  if (id === "gallery-section" || id === "gallery-section-heading") {
    window.location.replace("full-gallery.html");
    return null;
  }
  return document.getElementById(id);
}

function setupMenuAndSections() {
  const isFullGalleryPage = document.body.classList.contains("page-full-gallery");
  const titleEl = document.getElementById("section-title");
  const menuContainer = document.getElementById("gallery-bar-menu");
  const menuLinks = Array.from(document.querySelectorAll(".gallery-bar__menu-link[href^='#']"));
  const allMenuLinks = Array.from(document.querySelectorAll(".gallery-bar__menu-link"));
  const sections = Array.from(document.querySelectorAll(".onepage-section"));

  /** After menu-driven in-page jumps, ignore scroll-spy briefly so it doesn’t fight smooth scroll. */
  let ignoreSpyUntil = 0;

  function clearBrandWidthMorph() {
    if (menuContainer) {
      menuContainer.style.removeProperty("width");
      menuContainer.style.removeProperty("transition");
    }
  }

  /** @param {string} label */
  function setActiveSection(label) {
    if (!titleEl) return;
    if (!label) return;
    if (titleEl.dataset.sectionLabel === label) return;

    clearBrandWidthMorph();

    titleEl.textContent = label;
    titleEl.dataset.sectionLabel = label;
    allMenuLinks.forEach((link) => {
      const linkLabel = (link.textContent || "").trim().toLowerCase();
      link.classList.toggle("is-hidden", linkLabel === label);
    });
  }

  let closeGalleryMenu = () => {};
  if (typeof window.setupGalleryBarMenu === "function") {
    const menuApi = window.setupGalleryBarMenu();
    closeGalleryMenu = (opts) => menuApi.closeMenu(opts);
  }

  // Scroll spy state (also synced from menu clicks so it never fights `scrollIntoView`).
  let spyActiveIndex = 0;
  let spyInitialized = false;
  const SPY_HYSTERESIS_PX = 56;

  function updateActiveSectionFromScroll() {
    if (!sections.length) return;
    if (typeof performance !== "undefined" && performance.now() < ignoreSpyUntil) return;

    const scrollY = getPageScrollTop();
    const tops = sections.map((s) => s.getBoundingClientRect().top + scrollY);
    const probe = scrollY + getFixedHeaderScrollOffset();

    let raw = 0;
    for (let i = 0; i < sections.length; i += 1) {
      if (tops[i] <= probe) raw = i;
    }

    if (!spyInitialized) {
      spyActiveIndex = raw;
      spyInitialized = true;
    } else if (raw > spyActiveIndex) {
      spyActiveIndex = raw;
    } else if (raw < spyActiveIndex) {
      if (probe < tops[spyActiveIndex] - SPY_HYSTERESIS_PX) {
        spyActiveIndex = raw;
      }
    }

    const active = sections[spyActiveIndex];
    const label = active.dataset?.sectionLabel;
    if (label) setActiveSection(label);
  }

  menuLinks.forEach((link) => {
    link.addEventListener("click", (event) => {
      event.preventDefault();
      const target = document.querySelector(link.getAttribute("href"));
      const navLabel =
        target?.dataset?.sectionLabel ??
        target?.closest?.(".onepage-section")?.dataset?.sectionLabel;
      closeGalleryMenu({ instant: true });
      if (navLabel) {
        ignoreSpyUntil = performance.now() + 1100;
        setActiveSection(navLabel);
        const idx = sections.findIndex((s) => s.dataset.sectionLabel === navLabel);
        if (idx >= 0) {
          spyActiveIndex = idx;
          spyInitialized = true;
        }
      }
      if (target) {
        window.requestAnimationFrame(() => {
          if (navLabel === "home") {
            // Smooth scroll up past the bio — don't let expand+pin interrupt.
            suppressMobileBioExpand(1800);
            if (!ratesBioCycleApi) ratesBioCycleApi = setupRatesBioCycle();
            ratesBioCycleApi?.stop?.();
            const root = getOnePageScrollRoot();
            if (root === document.body || root === document.documentElement) {
              window.scrollTo({ top: 0, behavior: "smooth" });
            } else {
              root.scrollTo({ top: 0, behavior: "smooth" });
            }
            return;
          }
          scrollToSectionWithOffset(target);
        });
      }
    });
  });

  // Scroll spy: keep the menu title aligned with whichever section has crossed
  // the header line (more reliable than a single IntersectionObserver threshold).
  if (isFlowMobileLayout()) {
    registerMobileScrollHandler(updateActiveSectionFromScroll);
  } else {
    let scrollSpyTicking = false;
    function onScrollSpy() {
      if (scrollSpyTicking) return;
      scrollSpyTicking = true;
      requestAnimationFrame(() => {
        scrollSpyTicking = false;
        updateActiveSectionFromScroll();
      });
    }

    const scrollRoot = getOnePageScrollRoot();
    scrollRoot.addEventListener("scroll", onScrollSpy, { passive: true });
    if (scrollRoot !== window) {
      window.addEventListener("scroll", onScrollSpy, { passive: true });
    }
  }
  function onResizeSections() {
    if (!hasMeaningfulLayoutWidthChange()) return;
    clearBrandWidthMorph();
    spyInitialized = false;
    updateActiveSectionFromScroll();
  }

  window.addEventListener("resize", onResizeSections);
  if (isFullGalleryPage) {
    setActiveSection("gallery");
  } else {
    updateActiveSectionFromScroll();
  }

  // Cross-page links (e.g. full gallery → index.html#contact-heading) use the browser's
  // default hash scroll, which does not match our menu's scrollToSectionWithOffset.
  if (!isFullGalleryPage) {
    function applyInitialHashNavigation() {
      const raw = (window.location.hash || "").trim();
      if (!raw || raw === "#") return;
      const hashId = raw.slice(1);
      const el = resolveIndexHashScrollTarget(hashId);
      if (!el) return;

      const navLabel =
        el.dataset?.sectionLabel ?? el.closest?.(".onepage-section")?.dataset?.sectionLabel;
      if (navLabel) {
        ignoreSpyUntil = performance.now() + 1100;
        setActiveSection(navLabel);
        const idx = sections.findIndex((s) => s.dataset.sectionLabel === navLabel);
        if (idx >= 0) {
          spyActiveIndex = idx;
          spyInitialized = true;
        }
      }
      window.requestAnimationFrame(() => scrollToSectionWithOffset(el));
    }
    applyInitialHashNavigation();
  }
}

let contactLayoutRafId = 0;

function isContactTabletLayout() {
  const vw = window.innerWidth;
  return vw > 768 && vw <= 1100;
}

/**
 * Unclipped card height. The card is `max-height: 100%` with its own scroll, so
 * `offsetHeight` stops at the cap and can't reveal that the content overflows.
 */
function getContactCardContentHeight(card) {
  if (!card) return 0;
  return Math.max(card.scrollHeight, card.offsetHeight);
}

/**
 * Large-desktop contact card nudge: square heroes need more upward shift than
 * wide landscapes. Always clamp so the card never rides up into the bio block.
 */
function getContactCardOffsetY(section, card) {
  if (!section || !card) return 0;

  const aspectRaw = getComputedStyle(section).getPropertyValue("--contact-bg-aspect").trim();
  let aspect = 1.5;
  const aspectMatch = aspectRaw.match(/([\d.]+)\s*\/\s*([\d.]+)/);
  if (aspectMatch) {
    const w = parseFloat(aspectMatch[1]);
    const h = parseFloat(aspectMatch[2]);
    if (w > 0 && h > 0) aspect = w / h;
  }

  const sectionH = section.getBoundingClientRect().height;
  const cardH = getContactCardContentHeight(card);
  if (!(sectionH > 0 && cardH > 0)) return 0;

  let offsetPx = 0;
  if (aspect <= 1.05) {
    offsetPx = Math.min(384, Math.round(sectionH * 0.22));
  } else if (aspect <= 1.35) {
    offsetPx = Math.min(160, Math.round(sectionH * 0.08));
  }

  const maxUp = Math.max(0, Math.floor((sectionH - cardH) / 2 - 16));
  return Math.min(offsetPx, maxUp);
}

function updateContactSectionLayout() {
  if (contactLayoutRafId) return;
  contactLayoutRafId = requestAnimationFrame(() => {
    contactLayoutRafId = 0;

    const section = document.querySelector(".page--onepage .onepage-section--contact");
    if (!section) return;

    const card = section.querySelector(".contact__card");
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const tabletLayout = isContactTabletLayout();

    section.classList.toggle("onepage-section--contact-tablet", tabletLayout);

    if (vw <= 768) {
      section.style.removeProperty("--contact-section-min-height");
      section.style.removeProperty("--contact-card-max-width");
      section.style.removeProperty("--contact-card-offset-y");
      return;
    }

    if (tabletLayout) {
      const maxW = Math.round(Math.min(680, Math.max(560, vw * 0.62)));
      let minH = Math.round(Math.min(Math.max(vh * 0.78, 520), 760));
      if (card) {
        const needed = getContactCardContentHeight(card) + 48;
        if (needed > minH) minH = needed;
      }
      section.style.setProperty("--contact-card-max-width", `${maxW}px`);
      section.style.setProperty("--contact-card-offset-y", "0px");
      section.style.setProperty("--contact-section-min-height", `${minH}px`);
      return;
    }

    section.style.removeProperty("--contact-section-min-height");
    section.style.setProperty("--contact-card-max-width", `${Math.min(720, Math.round(vw * 0.56))}px`);
    let offsetPx = card ? getContactCardOffsetY(section, card) : 0;
    const homeDesktop = document.body.classList.contains("page-home") && vw >= 1024;
    // Home desktop pads the section ~1cm under the wave. Only apply the old
    // upward translate nudge when there is free room after that padding.
    if (homeDesktop && card) {
      const sectionH = section.getBoundingClientRect().height;
      const cardH = getContactCardContentHeight(card);
      const free = Math.max(0, sectionH - cardH);
      const maxUp = Math.max(0, Math.floor(free / 2 - 16));
      offsetPx = Math.min(offsetPx, maxUp);
    }
    section.style.setProperty("--contact-card-offset-y", `${-offsetPx}px`);

    // Panel height comes from the backdrop aspect ratio; grow when the form needs room.
    if (card) {
      // Match desktop CSS: wave height + reading pad above the heading.
      const homePad = homeDesktop ? Math.round(Math.min(74, Math.max(30, vw * 0.048)) + 40) : 0;
      const needed = getContactCardContentHeight(card) + 48 + homePad;
      if (needed > section.getBoundingClientRect().height) {
        section.style.setProperty("--contact-section-min-height", `${Math.round(needed)}px`);
      }
    }
  });
}

function scheduleContactSectionLayout() {
  updateContactSectionLayout();
}

function ensureContactSectionLayoutListener() {
  if (ensureContactSectionLayoutListener.bound) return;
  ensureContactSectionLayoutListener.bound = true;
  window.addEventListener("resize", scheduleContactSectionLayout, { passive: true });
  window.addEventListener(
    "orientationchange",
    () => {
      window.setTimeout(scheduleContactSectionLayout, 250);
    },
    { passive: true }
  );
}

function setupContactBackground() {
  const layerA = document.querySelector(".contact-bg__layer--a");
  const layerB = document.querySelector(".contact-bg__layer--b");
  if (!layerA) return;

  const heroPath = CONTACT_BG_HERO_PATH;
  const contactSection = document.querySelector(".page--onepage .onepage-section--contact");

  let img = layerA.querySelector(".contact-bg__image");
  if (!img) {
    img = document.createElement("img");
    img.className = "contact-bg__image";
    layerA.textContent = "";
    layerA.appendChild(img);
  }

  assignPinnedImageAttributes(img, heroPath);
  layerA.classList.add("is-visible", "contact-bg__layer--static");
  layerB?.classList.remove("is-visible");

  const applyAspect = (w, h) => {
    if (!(w > 0 && h > 0)) return;
    const aspect = `${w} / ${h}`;
    document.documentElement.style.setProperty("--contact-bg-aspect", aspect);
    contactSection?.style.setProperty("--contact-bg-aspect", aspect);
    scheduleContactSectionLayout();
  };

  if (img.complete && img.naturalWidth > 0) {
    applyAspect(img.naturalWidth, img.naturalHeight);
  } else {
    img.addEventListener(
      "load",
      () => applyAspect(img.naturalWidth, img.naturalHeight),
      { once: true }
    );
  }
}

function setupContactBackgroundCrossfade() {
  setupContactBackground();
  ensureContactSectionLayoutListener();
  scheduleContactSectionLayout();
}

/**
 * Web3Forms delivery key. Public by design — the browser has to send it — so it
 * is not a secret; the honeypot and Web3Forms' own filtering handle abuse.
 * Emptying this makes the form fall back to the visitor's mail app.
 */
const CONTACT_FORM_ACCESS_KEY = "24208dee-50fd-4eef-bf07-451a4293059f";

const CONTACT_FORM_ENDPOINT = "https://api.web3forms.com/submit";
const CONTACT_EMAIL = "zachsavage.works@gmail.com";

/** Clipboard API needs a secure context and permission, so keep a fallback. */
async function copyTextToClipboard(text) {
  if (navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      /* Fall through to the selection-based copy below. */
    }
  }
  const helper = document.createElement("textarea");
  helper.value = text;
  helper.setAttribute("readonly", "");
  helper.style.position = "fixed";
  helper.style.top = "-1000px";
  helper.style.opacity = "0";
  document.body.appendChild(helper);
  helper.select();
  let copied = false;
  try {
    copied = document.execCommand("copy");
  } catch {
    copied = false;
  }
  helper.remove();
  return copied;
}

function setupContactForm() {
  const form = document.getElementById("contact-form");
  if (!form) return;

  const statusEl = document.getElementById("contact-status");
  const submitBtn = form.querySelector(".contact__submit");
  const submitLabel = form.querySelector(".contact__submit-label");
  const submitLabelIdle = submitLabel?.textContent?.trim() || "Send inquiry";
  const field = (name) => form.querySelector(`[name="${name}"]`);

  const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  const validators = [
    {
      el: field("name"),
      errorEl: document.getElementById("contact-name-error"),
      validate: (value) => (value ? "" : "Please enter your name."),
    },
    {
      el: field("email"),
      errorEl: document.getElementById("contact-email-error"),
      validate: (value) => {
        if (!value) return "Please add your email so I can reply.";
        return emailPattern.test(value) ? "" : "That email address doesn't look right.";
      },
    },
    {
      el: field("message"),
      errorEl: document.getElementById("contact-message-error"),
      validate: (value) =>
        value.length >= 10 ? "" : "Please tell me a little more about the shoot.",
    },
  ].filter((entry) => entry.el);

  let submitting = false;

  function setFieldError(entry, message) {
    if (message) {
      entry.el.setAttribute("aria-invalid", "true");
    } else {
      entry.el.removeAttribute("aria-invalid");
    }
    if (!entry.errorEl) return;
    entry.errorEl.textContent = message;
    entry.errorEl.hidden = !message;
  }

  // Only re-check while a field is already flagged, so typing isn't nagged at.
  validators.forEach((entry) => {
    entry.el.addEventListener("input", () => {
      if (!entry.el.hasAttribute("aria-invalid")) return;
      setFieldError(entry, entry.validate(entry.el.value.trim()));
    });
  });

  function clearStatus() {
    if (!statusEl) return;
    statusEl.textContent = "";
    statusEl.hidden = true;
    statusEl.classList.remove("contact__status--success", "contact__status--error");
  }

  function showStatus(kind, nodes) {
    if (!statusEl) return;
    statusEl.textContent = "";
    statusEl.classList.remove("contact__status--success", "contact__status--error");
    statusEl.classList.add(`contact__status--${kind}`);
    nodes.forEach((node) => statusEl.appendChild(node));
    statusEl.hidden = false;
    statusEl.focus();
    scheduleContactSectionLayout();
  }

  function statusText(text, className) {
    const el = document.createElement("p");
    el.className = className || "contact__status-text";
    el.textContent = text;
    return el;
  }

  function setBusy(busy) {
    submitting = busy;
    if (submitBtn) {
      submitBtn.disabled = busy;
      submitBtn.setAttribute("aria-busy", busy ? "true" : "false");
    }
    if (submitLabel) submitLabel.textContent = busy ? "Sending…" : submitLabelIdle;
  }

  function readValues() {
    return {
      name: field("name")?.value.trim() || "",
      email: field("email")?.value.trim() || "",
      eventDate: field("event_date")?.value.trim() || "",
      package: field("package")?.value.trim() || "",
      message: field("message")?.value.trim() || "",
    };
  }

  function inquiryAsText(values) {
    const lines = [`Name: ${values.name}`, `Email: ${values.email}`];
    if (values.package) lines.push(`Package: ${values.package}`);
    if (values.eventDate) lines.push(`Event date: ${values.eventDate}`);
    lines.push("", values.message);
    return lines.join("\n");
  }

  function mailtoHref(values) {
    const packageBit = values.package ? ` (${values.package})` : "";
    const subject = `Photography inquiry${packageBit} — ${values.name}`;
    return `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(
      subject
    )}&body=${encodeURIComponent(inquiryAsText(values))}`;
  }

  function openMailClient(values) {
    try {
      window.location.href = mailtoHref(values);
    } catch {
      /* No registered mail handler — the on-screen fallback covers it. */
    }
  }

  function showSuccess(values) {
    form.hidden = true;
    const firstName = values.name.split(" ")[0];
    showStatus("success", [
      statusText(
        `Thanks${firstName ? `, ${firstName}` : ""} — your inquiry is on its way.`,
        "contact__status-heading"
      ),
      statusText("I'll get back to you within a couple of days."),
    ]);
  }

  /**
   * A mailto can open nothing at all on a device with no mail app configured,
   * which is how a hand-off silently eats an inquiry. Always leave the message
   * on screen with a way to copy it so nothing typed here is ever lost.
   */
  function showMailFallback(values, heading) {
    const actions = document.createElement("div");
    actions.className = "contact__status-actions";

    const copyBtn = document.createElement("button");
    copyBtn.type = "button";
    copyBtn.className = "contact__status-btn";
    copyBtn.textContent = "Copy message";
    copyBtn.addEventListener("click", async () => {
      const copied = await copyTextToClipboard(inquiryAsText(values));
      copyBtn.textContent = copied ? "Copied" : "Copy failed — select it manually";
      window.setTimeout(() => {
        copyBtn.textContent = "Copy message";
      }, 2400);
    });

    const mailLink = document.createElement("a");
    mailLink.className = "contact__status-btn contact__status-btn--link";
    mailLink.href = mailtoHref(values);
    mailLink.textContent = "Try email app again";

    actions.appendChild(copyBtn);
    actions.appendChild(mailLink);

    showStatus("error", [
      statusText(heading, "contact__status-heading"),
      statusText(
        `Your email app should have opened with this message ready to send. If nothing happened, copy it and send it to ${CONTACT_EMAIL}.`
      ),
      actions,
    ]);
  }

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (submitting) return;

    let firstInvalid = null;
    validators.forEach((entry) => {
      const message = entry.validate(entry.el.value.trim());
      setFieldError(entry, message);
      if (message && !firstInvalid) firstInvalid = entry.el;
    });

    if (firstInvalid) {
      clearStatus();
      firstInvalid.focus();
      return;
    }

    if (field("botcheck")?.checked) return;

    const values = readValues();
    clearStatus();

    if (!CONTACT_FORM_ACCESS_KEY) {
      openMailClient(values);
      showMailFallback(values, "One more step — send it from your email app.");
      return;
    }

    setBusy(true);
    try {
      const response = await fetch(CONTACT_FORM_ENDPOINT, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({
          access_key: CONTACT_FORM_ACCESS_KEY,
          subject: values.package
            ? `New photography inquiry (${values.package}) from ${values.name}`
            : `New photography inquiry from ${values.name}`,
          from_name: "zachsavagephotography.ca",
          name: values.name,
          email: values.email,
          event_date: values.eventDate || "Not specified",
          package: values.package || "Not specified",
          message: values.message,
        }),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok || result.success === false) {
        throw new Error(result.message || `Request failed (${response.status})`);
      }
      showSuccess(values);
    } catch {
      openMailClient(values);
      showMailFallback(values, "That didn't send — here's a backup.");
    } finally {
      setBusy(false);
    }
  });
}

/**
 * Home contact appearance: bio-style curtain on mobile + desktop.
 * Opens once bio is ready and the CTAs sit ~1/3 viewport up from the bottom.
 */
function setupContactScrollFade() {
  if (!document.body.classList.contains("page-home")) return;

  const section = document.querySelector(".page--onepage .onepage-section--contact");
  const heading = document.getElementById("contact-heading");
  if (!section || !heading) return;

  const contactEl = section.querySelector(".contact");
  /** Curtain: open when bio CTAs sit ~1/3 viewport up from the bottom. */
  const CONTACT_CTA_FROM_BOTTOM_RATIO = 1 / 3;
  let ticking = false;

  function openContactReveal() {
    if (section.classList.contains("is-contact-reveal-open")) {
      contactStayVisible = true;
      return;
    }
    section.classList.add("is-contact-reveal-open");
    if (contactEl) contactEl.removeAttribute("inert");
    contactStayVisible = true;
    // Contact rates slideshow starts only after the curtain opens.
    window.dispatchEvent(new Event("scroll"));
  }

  function updateContactCurtain() {
    section.style.removeProperty("--contact-scroll-opacity");

    if (
      contactEl &&
      !section.classList.contains("is-contact-reveal-open") &&
      !contactStayVisible
    ) {
      contactEl.setAttribute("inert", "");
    }

    if (contactStayVisible || getShouldReduceMotion()) {
      openContactReveal();
      return;
    }

    if (!isBioFullyExpandedForContact() && !contactFadeBypassBioGate && !contactFullyVisibleAfterRates) {
      return;
    }

    const actions = document.querySelector(".home-bio-actions");
    const vh = window.innerHeight || document.documentElement.clientHeight || 1;
    const triggerY = vh * (1 - CONTACT_CTA_FROM_BOTTOM_RATIO);
    // Prefer CTA mid-line; fall back to contact section top if CTAs aren't in the DOM.
    let probeY = section.getBoundingClientRect().top;
    if (actions) {
      const rect = actions.getBoundingClientRect();
      if (rect.height > 0 || rect.width > 0) {
        probeY = rect.top + rect.height / 2;
      }
    }
    if (probeY <= triggerY) {
      openContactReveal();
    }
  }

  function update() {
    ticking = false;
    updateContactCurtain();
  }

  contactScrollFadeUpdate = update;

  function schedule() {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(update);
  }

  if (isFlowMobileLayout()) {
    registerMobileScrollHandler(update);
  } else {
    const scrollRoot = getOnePageScrollRoot();
    scrollRoot.addEventListener("scroll", schedule, { passive: true });
    if (scrollRoot !== window) {
      window.addEventListener("scroll", schedule, { passive: true });
    }
  }

  window.addEventListener("resize", schedule, { passive: true });
  update();
}

/** Social icons are document-attached (absolute); no viewport pin. */
function setupHeaderSocialViewportPin() {}

function setupHeaderPillsScrollFade() {
  const centerTitle = document.querySelector(".page-center-title");
  const menuPill = document.querySelector(".gallery-bar__brand");
  const menuFill = document.querySelector(".gallery-bar__plate");
  const isFullGallery = document.body.classList.contains("page-full-gallery");
  // Blur (frost) stays on; only the black fill plate fades in with scroll.
  if (menuPill) menuPill.classList.remove("gallery-bar__brand--scroll-hidden");

  let lastTop = getPageScrollTop();
  let ticking = false;
  const deltaThreshold = 2;
  /** Hold black fill off for ~1in, then fade it in over this distance. */
  const MENU_FILL_FADE_DELAY_PX = 192;
  const MENU_FILL_FADE_PX = 96;

  function updateMenuFillFade(top = getPageScrollTop()) {
    if (!menuFill) return;
    // Open and closed pills share the same fill rules (scroll/theme driven).
    if (isFullGallery) {
      const themeT =
        Number.parseFloat(
          document.documentElement.style.getPropertyValue("--gallery-dark-t") || "0"
        ) || 0;
      menuFill.style.setProperty(
        "--menu-fill-opacity",
        String(Math.min(1, Math.max(0, themeT)))
      );
      return;
    }
    let t = Math.min(
      1,
      Math.max(0, (top - MENU_FILL_FADE_DELAY_PX) / MENU_FILL_FADE_PX)
    );

    // Home: fade the black plate back out as the peach contact field rises
    // under the chrome, so the pill returns to its clear appearance.
    if (document.body.classList.contains("page-home")) {
      const contact = document.querySelector(".onepage-section--contact");
      if (contact) {
        const contactTop = contact.getBoundingClientRect().top;
        const vh = window.innerHeight || 1;
        const clearStart = vh * 0.52;
        const clearEnd = Math.max(96, (window.matchMedia("(max-width: 768px)").matches ? 104 : 128));
        if (contactTop < clearStart) {
          const clearT = Math.min(
            1,
            Math.max(0, (clearStart - contactTop) / Math.max(1, clearStart - clearEnd))
          );
          // Keep a 10% plate over contact (was fully cleared to 0).
          t *= 1 - clearT * 0.9;
        }
      }
    }

    menuFill.style.setProperty("--menu-fill-opacity", String(t));
  }

  function update() {
    ticking = false;
    const top = getPageScrollTop();
    const delta = top - lastTop;
    lastTop = top;

    updateMenuFillFade(top);

    if (!centerTitle) return;

    if (top <= 8) {
      centerTitle.classList.remove("page-center-title--hidden");
      return;
    }

    if (delta > deltaThreshold) {
      centerTitle.classList.add("page-center-title--hidden");
    }
  }

  if (menuPill && typeof MutationObserver === "function") {
    const openObserver = new MutationObserver(() => updateMenuFillFade());
    openObserver.observe(menuPill, { attributes: true, attributeFilter: ["class"] });
  }

  updateMenuFillFade();

  if (isFlowMobileLayout()) {
    registerMobileScrollHandler(update);
    return;
  }

  function onScroll() {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(update);
  }

  const scrollRoot = getOnePageScrollRoot();
  scrollRoot.addEventListener("scroll", onScroll, { passive: true });
  if (scrollRoot !== window) {
    window.addEventListener("scroll", onScroll, { passive: true });
  }
}

/**
 * Full gallery: peach → black as you scroll through Arlo Parks preview thumbs.
 * Completes at ¾ through those thumbs; past that, chrome/copy goes white.
 */
function setupFullGalleryScrollTheme() {
  if (!document.body?.classList.contains("page-full-gallery")) return;

  const root = document.documentElement;
  const body = document.body;
  const bgEl = document.querySelector(".full-gallery-page-bg");
  const ARLO_FOLDER = "arlo-parks-history";
  /** Fade completes by this fraction through the Arlo preview block. */
  const COMPLETE_AT = 0.75;
  /**
   * Negative = push the ramp later (page stays peach longer).
   * ~8in at 96css-px/in — desktop/laptop only.
   */
  const EARLY_PX_DESKTOP = -768;
  const EARLY_PX_MOBILE = 0;
  /** Desktop: short scroll for a rapid peach→black ramp. */
  const DURATION_SCALE_DESKTOP = 0.1;
  /** Mobile: keep prior feel (was desktop 0.2 × 3 × 0.75 × 0.75). */
  const DURATION_SCALE_MOBILE = 0.2 * 3 * 0.75 * 0.75;
  let ticking = false;
  let dark = false;

  function getArloPreviewRect() {
    const section = document.querySelector(
      `.portfolio-date-group[data-folder-label="${ARLO_FOLDER}"]`
    );
    if (!section) return null;
    const grids = section.querySelectorAll(".portfolio-date-preview-grid");
    if (!grids.length) return null;
    const first = grids[0].getBoundingClientRect();
    const last = grids[grids.length - 1].getBoundingClientRect();
    const top = first.top;
    const bottom = last.bottom;
    const height = bottom - top;
    if (!(height > 0)) return null;
    return { top, height };
  }

  function applyTheme(t) {
    const clamped = Math.min(1, Math.max(0, t));
    root.style.setProperty("--gallery-dark-t", String(clamped));
    if (bgEl) bgEl.style.setProperty("--gallery-dark-t", String(clamped));
    const menuFill = document.querySelector(".gallery-bar__plate");
    if (menuFill) {
      menuFill.style.setProperty("--menu-fill-opacity", String(clamped));
    }
    const nextDark = clamped >= 1;
    if (nextDark !== dark) {
      dark = nextDark;
      body.classList.toggle("is-gallery-dark", dark);
    }
  }

  function update() {
    ticking = false;
    // Hard-stop: resting at the top is always the peach field.
    if (getPageScrollTop() <= 16) {
      applyTheme(0);
      return;
    }
    const preview = getArloPreviewRect();
    if (!preview) {
      applyTheme(0);
      return;
    }
    const refY = getFixedHeaderScrollOffset();
    const mobile = isFlowMobileLayout();
    const earlyPx = mobile ? EARLY_PX_MOBILE : EARLY_PX_DESKTOP;
    const durationScale = mobile ? DURATION_SCALE_MOBILE : DURATION_SCALE_DESKTOP;
    const t =
      (refY - preview.top + earlyPx) /
      (preview.height * COMPLETE_AT * durationScale);
    applyTheme(t);
  }

  function onScrollOrResize() {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(update);
  }

  const scrollRoot = getOnePageScrollRoot();
  scrollRoot.addEventListener("scroll", onScrollOrResize, { passive: true });
  if (scrollRoot !== window) {
    window.addEventListener("scroll", onScrollOrResize, { passive: true });
  }
  window.addEventListener("resize", onScrollOrResize, { passive: true });

  const arloSection = document.querySelector(
    `.portfolio-date-group[data-folder-label="${ARLO_FOLDER}"]`
  );
  if (arloSection && typeof ResizeObserver === "function") {
    const ro = new ResizeObserver(onScrollOrResize);
    ro.observe(arloSection);
    const rows = arloSection.querySelector(".portfolio-date-rows");
    if (rows) ro.observe(rows);
  }
  if (arloSection && typeof MutationObserver === "function") {
    const mo = new MutationObserver(onScrollOrResize);
    mo.observe(arloSection, {
      attributes: true,
      attributeFilter: ["class"],
      subtree: true,
      childList: true,
    });
  }

  if (isFlowMobileLayout()) {
    registerMobileScrollHandler(update);
  }

  update();
}

async function waitForHomeFlowLayout(rowsState) {
  let flowStarted = false;

  function runFlowMeasure() {
    measureAndPosition(rowsState);
    const flowReady = rowsState.every((row) => row.segmentWidthPx > 0);
    if (!flowStarted && flowReady) {
      startFlowAnimation(rowsState);
      flowStarted = true;
    }
  }

  await new Promise((resolve) => {
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        const widthAtPaint = getFlowViewportWidth();
        runFlowMeasure();
        setTimeout(() => {
          const widthNow = Math.round(
            document.documentElement.clientWidth || window.innerWidth
          );
          const widthThreshold = isFlowMobileLayout() ? 56 : 2;
          if (Math.abs(widthNow - widthAtPaint) >= widthThreshold) {
            if (!flowStarted) {
              unlockFlowLayoutViewportWidth();
              preserveScrollPosition(() => {
                measureAndPosition(rowsState, { forceRebuild: true });
              });
              if (rowsState.every((row) => row.segmentWidthPx > 0) && !flowStarted) {
                startFlowAnimation(rowsState);
                flowStarted = true;
              }
            } else {
              updateFlowLayoutWidths(rowsState);
            }
          }
          lockFlowLayoutViewportWidth();
          resolve();
        }, 280);
      });
    });
  });
}

let onePageInitialized = false;

async function initOnePage() {
  if (onePageInitialized) return;
  onePageInitialized = true;

  const isHome = document.body.classList.contains("page-home");

  await siteBootPromise;

  let rowsState = null;

  if (isHome) {
    rowsState = setupRows();
    galleryRowsState = rowsState;
    await waitForHomeFlowLayout(rowsState);
    setupContactBackground();
    ensureContactSectionLayoutListener();
    scheduleContactSectionLayout();
  }

  await prepareVisibleMediaBeforeUnlock();
  releaseSiteBootGate();

  let flowStarted = rowsState?.every((row) => row.segmentWidthPx > 0) ?? false;
  function runFlowMeasure() {
    if (!rowsState) return;
    measureAndPosition(rowsState);
    const flowReady = rowsState.every((row) => row.segmentWidthPx > 0);
    if (!flowStarted && flowReady) {
      startFlowAnimation(rowsState);
      flowStarted = true;
    }
  }

  if (!isHome) {
    rowsState = setupRows();
    galleryRowsState = rowsState;
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        runFlowMeasure();
      });
    });
  }

  const flowGallery = document.querySelector(".gallery");
  flowGallery?.addEventListener("mouseleave", () => {
    magneticCursorX = null;
    magneticCursorY = null;
    magneticCursorItem = null;
    galleryRowsState?.forEach((row) =>
      row.mediaElements?.forEach((el) => el.style.setProperty("--scale", "1"))
    );
  });

  let resizeTimeout;

  function applyFlowLayoutWidthChange() {
    if (!rowsState) return;
    if (hasFlowLayoutModeChange()) {
      rowsState = setupRows();
      galleryRowsState = rowsState;
      preserveScrollPosition(() => {
        measureAndPosition(rowsState, { forceRebuild: true });
      });
      refreshFlowTrackAnimations();
      flowStarted = rowsState.every((row) => row.segmentWidthPx > 0);
      return;
    }
    const nextWidth = Math.max(
      1,
      Math.round(document.documentElement.clientWidth || window.innerWidth)
    );
    if (isFlowMobileLayout()) {
      unlockFlowLayoutViewportWidth();
      flowLayoutViewportWidth = nextWidth;
      lockFlowLayoutViewportWidth();
    }
    const flowReady = rowsState.every((row) => (row.segmentTileCount || 0) > 0);
    if (flowReady) {
      updateFlowLayoutWidths(rowsState);
    } else {
      preserveScrollPosition(() => {
        measureAndPosition(rowsState);
      });
    }
    refreshFlowTrackAnimations();
  }

  function scheduleFlowRemeasure() {
    const pendingModeChange =
      lastFlowLayoutMode !== null && getFlowLayoutMode() !== lastFlowLayoutMode;
    if (!hasMeaningfulLayoutWidthChange() && !pendingModeChange) return;
    clearTimeout(resizeTimeout);
    resizeTimeout = setTimeout(() => {
      applyFlowLayoutWidthChange();
      scheduleHomeFlowHeadingFit();
    }, 150);
  }

  window.addEventListener("resize", () => {
    scheduleFlowRemeasure();
    scheduleHomeFlowHeadingFit();
  }, { passive: true });
  window.addEventListener(
    "orientationchange",
    () => {
      window.setTimeout(() => {
        const pendingModeChange =
          lastFlowLayoutMode !== null && getFlowLayoutMode() !== lastFlowLayoutMode;
        if (hasMeaningfulLayoutWidthChange() || pendingModeChange) {
          applyFlowLayoutWidthChange();
        }
        scheduleHomeFlowHeadingFit();
      }, 250);
    },
    { passive: true }
  );

  setupGridGallery();
  initSharedPageUi();

  if (isHome) {
    ensureFlowRewarmListener();
    maybeRewarmFlowGallery();
    maybeRewarmContactBackground();
    scheduleHomeFlowHeadingFit();
    scheduleViewGalleryHoverPrewarm();
    if (document.fonts?.ready) {
      document.fonts.ready.then(scheduleHomeFlowHeadingFit).catch(() => {});
    }
  }
}

let ratesPageInitialized = false;

async function initRatesPage() {
  if (ratesPageInitialized) return;
  ratesPageInitialized = true;

  await siteBootPromise;
  await prepareVisibleMediaBeforeUnlock();
  releaseSiteBootGate();
  initSharedPageUi();
}

/** Boot on DOMContentLoaded (not window.load) so image downloads never delay page setup. */
function scheduleOnePageInit() {
  if (document.body?.classList.contains("page-full-gallery")) return;
  if (document.body?.classList.contains("page-rates")) {
    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", initRatesPage, { once: true });
    } else {
      initRatesPage();
    }
    return;
  }
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initOnePage, { once: true });
  } else {
    initOnePage();
  }
}

scheduleOnePageInit();

let fullGalleryPageInitialized = false;

/** Keep an element's viewport Y stable while layout height changes beneath/around it. */
function pinElementTopWhile(el, fn, durationMs = 700) {
  if (!el || typeof fn !== "function") {
    fn?.();
    return;
  }
  if (getShouldReduceMotion()) {
    fn();
    return;
  }
  const topBefore = el.getBoundingClientRect().top;
  fn();
  const apply = () => {
    const drift = el.getBoundingClientRect().top - topBefore;
    if (Math.abs(drift) > 0.5) {
      setPageScrollTop(getPageScrollTop() + drift);
    }
  };
  apply();
  const started = performance.now();
  const tick = (now) => {
    apply();
    if (now - started < durationMs) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

function setupRatesReveal() {
  const root = document.querySelector(".rates--reveal");
  if (!root) return;

  const section = root.closest(".onepage-section--rates");
  const toggle = root.querySelector(".rates__toggle");
  const panel = root.querySelector(".rates__panel");
  if (!toggle || !panel) return;

  const RATES_MOBILE_QUERY = "(max-width: 1023px)";
  const RATES_EXPAND_FOLLOW_MS = 600;
  const isRatesMobile = () => window.matchMedia?.(RATES_MOBILE_QUERY)?.matches ?? false;
  let ratesFollowRaf = 0;

  /** Mobile: pin the toggle so close/open doesn't yank the page. Desktop: no scroll fighting. */
  function pinToggleWhile(fn) {
    if (isRatesMobile()) {
      pinElementTopWhile(toggle, fn, 650);
      return;
    }
    fn();
  }

  function stopRatesCenterFollow() {
    if (ratesFollowRaf) {
      window.cancelAnimationFrame(ratesFollowRaf);
      ratesFollowRaf = 0;
    }
  }

  /** Keep the price block centered while the panel height is changing. */
  function scrollRatesPricesToCenter() {
    if (!isRatesMobile()) return;
    const target =
      root.querySelector(".rates__table") ||
      root.querySelector(".rates__panel-inner") ||
      panel;
    if (!target) return;

    const rect = target.getBoundingClientRect();
    if (rect.height < 8) return;

    const scrollY = getPageScrollTop();
    const targetCenter = rect.top + scrollY + rect.height / 2;
    const destination = Math.max(0, targetCenter - window.innerHeight / 2);
    setPageScrollTop(destination);
  }

  /** Track the expanding panel into center for the duration of the open animation. */
  function followRatesPricesCenterWhileExpanding() {
    stopRatesCenterFollow();
    if (!isRatesMobile()) return;

    const started = performance.now();
    const tick = (now) => {
      ratesFollowRaf = 0;
      if (!root.classList.contains("is-open")) return;
      scrollRatesPricesToCenter();
      if (now - started < RATES_EXPAND_FOLLOW_MS) {
        ratesFollowRaf = window.requestAnimationFrame(tick);
      }
    };
    ratesFollowRaf = window.requestAnimationFrame(tick);
  }

  let collapseClearTimer = 0;

  const clearCollapsing = () => {
    if (collapseClearTimer) {
      window.clearTimeout(collapseClearTimer);
      collapseClearTimer = 0;
    }
    root.classList.remove("is-collapsing");
    section?.classList.remove("is-collapsing");
  };

  const setOpen = (open) => {
    const wasOpen = root.classList.contains("is-open");

    if (!open && wasOpen) {
      // Hold open through the close animation, then clear.
      clearCollapsing();
      root.classList.add("is-collapsing");
      section?.classList.add("is-collapsing");
      const onPanelTransitionEnd = (event) => {
        if (event.target !== panel) return;
        if (event.propertyName !== "grid-template-rows") return;
        panel.removeEventListener("transitionend", onPanelTransitionEnd);
        clearCollapsing();
      };
      panel.addEventListener("transitionend", onPanelTransitionEnd);
      collapseClearTimer = window.setTimeout(() => {
        panel.removeEventListener("transitionend", onPanelTransitionEnd);
        clearCollapsing();
      }, 700);
    }

    if (open) clearCollapsing();

    root.classList.toggle("is-open", open);
    section?.classList.toggle("is-open", open);
    toggle.setAttribute("aria-expanded", open ? "true" : "false");
    toggle.setAttribute("aria-label", open ? "Hide pricing" : "Show pricing");
    panel.setAttribute("aria-hidden", open ? "false" : "true");
    panel.hidden = false;
    if (open) panel.removeAttribute("inert");
    else panel.setAttribute("inert", "");
    setRatesBioCycleActive(open);
    if (open) {
      // Latch contact after the panel starts opening — don't couple it into the height transition.
      contactFullyVisibleAfterRates = true;
      contactStayVisible = true;
      requestAnimationFrame(() => contactScrollFadeUpdate?.());
    } else {
      contactScrollFadeUpdate?.();
    }
  };

  const toggleOpen = (event) => {
    event.preventDefault();
    event.stopPropagation();
    const willOpen = !root.classList.contains("is-open");
    stopRatesCenterFollow();
    // Keep focus on the control without forcing a :focus-visible ring after mouse click
    // (that reads as a second outline on top of the open inverted border).
    try {
      toggle.focus({ preventScroll: true, focusVisible: false });
    } catch (_e) {
      try {
        toggle.focus({ preventScroll: true });
      } catch (_e2) {
        toggle.focus();
      }
    }

    if (willOpen && isRatesMobile()) {
      setOpen(true);
      followRatesPricesCenterWhileExpanding();
      return;
    }

    pinToggleWhile(() => setOpen(willOpen));
  };

  // Attach first so a cycle-setup failure cannot leave Rates without a handler.
  toggle.addEventListener("click", toggleOpen);
  try {
    setOpen(false);
  } catch (_err) {
    root.classList.remove("is-open");
    section?.classList.remove("is-open");
    toggle.setAttribute("aria-expanded", "false");
    panel.setAttribute("aria-hidden", "true");
    panel.setAttribute("inert", "");
  }
}

/** Swap two paths in the Rates cycle by first-match predicates. */
function swapRatesBioCycleEntries(paths, matchA, matchB) {
  const i = paths.findIndex(matchA);
  const j = paths.findIndex(matchB);
  if (i < 0 || j < 0 || i === j) return paths;
  const out = paths.slice();
  const tmp = out[i];
  out[i] = out[j];
  out[j] = tmp;
  return out;
}

/** Lead image from each eligible gallery folder (Rates / bio slideshow). */
function getRatesBioCyclePaths(limit = Infinity) {
  const folderLeads = [...FULL_GALLERY_PINNED_SHOWS]
    .sort((a, b) => a.order - b.order)
    .filter((show) => show.ratesBioCycle !== false)
    .slice(0, Number.isFinite(limit) ? limit : undefined)
    .map((show) => {
      if (typeof show.ratesBioCycleSource === "string" && show.ratesBioCycleSource) {
        return show.ratesBioCycleSource;
      }
      return show.sources?.[0];
    })
    .filter((path) => typeof path === "string" && path.length > 0);
  const paths = dedupeFlowItems(folderLeads);
  // Drop the last two folder leads so the cycle stays a bit shorter.
  const trimmed = paths.length > 2 ? paths.slice(0, -2) : paths;
  const withExtras = insertRatesBioCycleExtras(trimmed, RATES_BIO_CYCLE_EXTRA_SOURCES);
  // Daniela ↔ first Basht still (folder lead or spaced extra, whichever appears first).
  return swapRatesBioCycleEntries(
    withExtras,
    (path) => path.includes("lady-marge-x-basht"),
    (path) => path.includes("daniela-andrade")
  );
}

const RATES_BIO_CYCLE_DESKTOP_QUERY = "(min-width: 1024px)";
const RATES_BIO_CYCLE_MOBILE_QUERY = "(max-width: 1023px)";
const RATES_BIO_CYCLE_INTERVAL_MS = 2560;
/** Mobile: start when the bio pic midpoint reaches viewport center (no delay). */
const RATES_BIO_CYCLE_MOBILE_START_DELAY_MS = 0;

/** Menu/hash jumps past the bio — skip expand so smooth scroll isn't stalled. */
let mobileBioExpandSuppressUntil = 0;
/** Intentional contact nav (menu/hash) — show contact without waiting for bio expand. */
let contactFadeBypassBioGate = false;
/** Once Rates has been opened, keep contact fully opaque for the rest of the session. */
let contactFullyVisibleAfterRates = false;
/** Once contact has been shown (scroll or nav), keep it opaque — never fade out again. */
let contactStayVisible = false;
/** Recompute contact scroll opacity when bio expand state changes. */
let contactScrollFadeUpdate = null;

function suppressMobileBioExpand(durationMs = 1600) {
  mobileBioExpandSuppressUntil = performance.now() + Math.max(0, durationMs);
}

function isMobileBioExpandSuppressed() {
  return performance.now() < mobileBioExpandSuppressUntil;
}

function isContactForcedVisible() {
  return contactStayVisible || contactFullyVisibleAfterRates || isRatesSectionOpen();
}

/** Bypass the bio-text gate so scroll fade can run (does not lock opacity to 1). */
function unlockContactFadeForNav() {
  contactFadeBypassBioGate = true;
  contactScrollFadeUpdate?.();
}

/** Menu/hash jump to contact — show the card now and keep it for the session. */
function revealContactFromNav() {
  contactFadeBypassBioGate = true;
  contactStayVisible = true;
  contactScrollFadeUpdate?.();
}

function isBioFullyExpandedForContact() {
  if (contactFadeBypassBioGate || contactStayVisible) return true;
  // Contact curtain waits until heading + bio text have finished revealing.
  return Boolean(document.querySelector(".home-bio-row.is-bio-copy-ready"));
}

function isRatesSectionOpen() {
  return Boolean(
    document.querySelector(".rates--reveal.is-open, .onepage-section--rates.is-open")
  );
}

function isRatesBioCycleDesktop() {
  return window.matchMedia?.(RATES_BIO_CYCLE_DESKTOP_QUERY)?.matches ?? false;
}

function isRatesBioCycleMobile() {
  return window.matchMedia?.(RATES_BIO_CYCLE_MOBILE_QUERY)?.matches ?? false;
}

function setupRatesBioCycle() {
  const picture = document.querySelector(".home-bio-picture");
  if (!picture) return null;

  // Mobile: cycle over the bio portrait. Desktop: contact-section slideshow instead.
  const cycle = picture.querySelector(".home-bio-cycle");
  const imgA = cycle?.querySelector(".home-bio-cycle__img--a");
  const imgB = cycle?.querySelector(".home-bio-cycle__img--b");
  const hasCycle = Boolean(cycle && imgA && imgB);

  const paths = hasCycle ? getRatesBioCyclePaths() : [];

  let index = 0;
  let showingA = true;
  let timerId = 0;
  let mobileStartTimerId = 0;
  let active = false;
  let ratesOpen = false;
  let bioCentered = false;
  // Mobile: once the slideshow has started, keep playing after the user scrolls
  // *down* past the bio. Only reset to the portrait when they scroll *up* past it.
  let playPastBioDown = false;
  // Flinged past the bio without opening — stay collapsed until they scroll back up to it.
  let skipBioExpandUntilReturn = false;
  // Once the mobile frame has opened, keep it until the user dwells at page top.
  let frameStayOpen = false;
  let topCollapseTimerId = 0;
  const TOP_COLLAPSE_MS = 3000;
  const TOP_SCROLL_PX = 8;
  let lastBioScrollY = getPageScrollTop();
  let lastBioScrollTs = performance.now();

  const clearTopCollapseTimer = () => {
    if (!topCollapseTimerId) return;
    window.clearTimeout(topCollapseTimerId);
    topCollapseTimerId = 0;
  };

  /** Collapse the mobile bio frame only after dwelling at the very top of the page. */
  const scheduleTopCollapseIfNeeded = (scrollY) => {
    if (!isRatesBioCycleMobile()) {
      clearTopCollapseTimer();
      return;
    }
    const frameOpen = picture.classList.contains("is-bio-frame-open") || frameStayOpen;
    if (!frameOpen) {
      clearTopCollapseTimer();
      return;
    }
    if (scrollY > TOP_SCROLL_PX) {
      clearTopCollapseTimer();
      return;
    }
    if (topCollapseTimerId) return;
    topCollapseTimerId = window.setTimeout(() => {
      topCollapseTimerId = 0;
      if (!isRatesBioCycleMobile()) return;
      if (getPageScrollTop() > TOP_SCROLL_PX) return;
      frameStayOpen = false;
      playPastBioDown = false;
      bioCentered = false;
      stopFrame();
    }, TOP_COLLAPSE_MS);
  };

  const setLayerSrc = (img, path) => {
    if (!img || !path) return;
    img.src = getPinnedImageSrc(path);
    img.dataset.assetPath = path;
    img.alt = getPhotoAltText(path) || "";
  };

  const showIndex = (nextIndex, { immediate = false } = {}) => {
    if (!hasCycle || paths.length < 1) return;
    index = ((nextIndex % paths.length) + paths.length) % paths.length;
    const path = paths[index];
    const incoming = showingA ? imgB : imgA;
    const outgoing = showingA ? imgA : imgB;
    setLayerSrc(incoming, path);
    if (immediate) {
      incoming.classList.add("is-active");
      outgoing.classList.remove("is-active");
    } else {
      // Force paint of the incoming frame before fading it in.
      void incoming.offsetWidth;
      incoming.classList.add("is-active");
      outgoing.classList.remove("is-active");
    }
    showingA = !showingA;
  };

  const clearMobileStartTimer = () => {
    if (!mobileStartTimerId) return;
    window.clearTimeout(mobileStartTimerId);
    mobileStartTimerId = 0;
  };

  const syncBioExpandRevealA11y = () => {
    const row = picture.closest(".home-bio-row");
    if (!row) return;
    const reveals = row.querySelectorAll(".home-bio-expand-reveal");
    const open = row.classList.contains("is-bio-copy-open");
    reveals.forEach((el) => {
      el.toggleAttribute("inert", !open);
      el.setAttribute("aria-hidden", open ? "false" : "true");
    });
  };

  // Mobile: frame opens when bio image center hits viewport center.
  // Heading + intro stagger open after the frame expand starts.
  const MOBILE_FRAME_ENTER_RATIO = 1 / 2;
  const MOBILE_EXIT_RATIO = 3 / 5;
  /** Mobile expand ~2.22× faster than base timings (additional ~35% slower than prior 2.99×). Desktop unchanged. */
  const BIO_EXPAND_MOBILE_SPEEDUP = 2.22;
  const BIO_COPY_STAGGER_BASE_MS = 500;
  /** Matches CSS: --bio-reveal-dur (1.15s) + intro delay (0.22s). */
  const BIO_COPY_READY_BASE_MS = 1400;
  const BIO_FRAME_SETTLE_BASE_MS = 1300;
  const bioExpandMs = (ms) =>
    isRatesBioCycleMobile()
      ? Math.max(1, Math.round(ms / BIO_EXPAND_MOBILE_SPEEDUP))
      : ms;
  let frameExpandSettleId = 0;
  let copyStaggerTimerId = 0;
  let copyReadyTimerId = 0;

  const getBioPicMidY = () => {
    const rect = picture.getBoundingClientRect();
    return rect.top + rect.height / 2;
  };

  const markBioFullyExpanded = () => {
    if (!picture.classList.contains("is-bio-frame-open")) return;
    if (picture.classList.contains("is-bio-fully-expanded")) return;
    picture.classList.add("is-bio-fully-expanded");
    contactScrollFadeUpdate?.();
  };

  const clearFrameExpandSettle = () => {
    if (!frameExpandSettleId) return;
    window.clearTimeout(frameExpandSettleId);
    frameExpandSettleId = 0;
  };

  const clearCopyStaggerTimer = () => {
    if (!copyStaggerTimerId) return;
    window.clearTimeout(copyStaggerTimerId);
    copyStaggerTimerId = 0;
  };

  const clearCopyReadyTimer = () => {
    if (!copyReadyTimerId) return;
    window.clearTimeout(copyReadyTimerId);
    copyReadyTimerId = 0;
  };

  const markBioCopyReady = (row) => {
    if (!row || row.classList.contains("is-bio-copy-ready")) return;
    row.classList.add("is-bio-copy-ready");
    contactScrollFadeUpdate?.();
  };

  const setBioCopyOpen = (open) => {
    const row = picture.closest(".home-bio-row");
    if (!row) return;
    const next = Boolean(open);

    // Once heading + text have revealed, keep them for the session.
    if (!next) {
      if (row.classList.contains("is-bio-copy-open")) return;
      clearCopyReadyTimer();
      syncBioExpandRevealA11y();
      return;
    }

    const wasOpen = row.classList.contains("is-bio-copy-open");
    row.classList.add("is-bio-copy-open");

    if (!wasOpen) {
      clearCopyReadyTimer();
      row.classList.remove("is-bio-copy-ready");
      if (getShouldReduceMotion()) {
        markBioCopyReady(row);
      } else {
        copyReadyTimerId = window.setTimeout(() => {
          copyReadyTimerId = 0;
          if (row.classList.contains("is-bio-copy-open")) markBioCopyReady(row);
        }, bioExpandMs(BIO_COPY_READY_BASE_MS));
      }
    }

    syncBioExpandRevealA11y();
  };

  const scheduleBioCopyAfterFrame = () => {
    clearCopyStaggerTimer();
    if (getShouldReduceMotion()) {
      setBioCopyOpen(true);
      return;
    }
    copyStaggerTimerId = window.setTimeout(() => {
      copyStaggerTimerId = 0;
      if (
        picture.classList.contains("is-bio-frame-open") ||
        playPastBioDown
      ) {
        setBioCopyOpen(true);
      }
    }, bioExpandMs(BIO_COPY_STAGGER_BASE_MS));
  };

  const setBioFrameOpen = (open) => {
    const next = Boolean(open);
    const wasOpen = picture.classList.contains("is-bio-frame-open");
    picture.classList.toggle("is-bio-frame-open", next);
    if (!next) {
      frameStayOpen = false;
      clearTopCollapseTimer();
      clearFrameExpandSettle();
      clearCopyStaggerTimer();
      picture.classList.remove("is-cycling");
      picture.classList.remove("is-bio-fully-expanded");
      imgA?.classList.remove("is-active");
      imgB?.classList.remove("is-active");
      contactScrollFadeUpdate?.();
      return;
    }
    frameStayOpen = true;
    clearTopCollapseTimer();
    if (next && !wasOpen) {
      picture.classList.remove("is-bio-fully-expanded");
      clearFrameExpandSettle();
      scheduleBioCopyAfterFrame();
      if (getShouldReduceMotion()) {
        markBioFullyExpanded();
      } else {
        // Fallback if transitionend is skipped (tab background, interrupted layout).
        frameExpandSettleId = window.setTimeout(() => {
          frameExpandSettleId = 0;
          markBioFullyExpanded();
        }, bioExpandMs(BIO_FRAME_SETTLE_BASE_MS));
      }
    }
  };

  picture.addEventListener("transitionend", (event) => {
    if (event.target !== picture) return;
    if (event.propertyName !== "height") return;
    clearFrameExpandSettle();
    if (picture.classList.contains("is-bio-frame-open")) {
      markBioFullyExpanded();
    } else {
      picture.classList.remove("is-bio-fully-expanded");
      contactScrollFadeUpdate?.();
    }
  });

  const stopFrame = () => {
    active = false;
    bioCentered = false;
    frameStayOpen = false;
    clearTopCollapseTimer();
    clearMobileStartTimer();
    clearFrameExpandSettle();
    if (timerId) {
      window.clearInterval(timerId);
      timerId = 0;
    }
    setBioFrameOpen(false);
  };

  const stop = () => {
    playPastBioDown = false;
    clearCopyStaggerTimer();
    stopFrame();
    // Heading + bio text stay once revealed; only the image frame collapses.
  };

  /** px/ms — only a hard fling through the bio gate skips expand. */
  const BIO_FAST_DOWN_VELOCITY = 2.4;

  const shouldPlay = () => {
    // Desktop rates cycling lives on the contact slideshow, not over the portrait.
    if (isRatesBioCycleDesktop()) return false;
    if (isRatesBioCycleMobile()) {
      if (frameStayOpen || picture.classList.contains("is-bio-frame-open")) return true;
      if (skipBioExpandUntilReturn) return false;
      return bioCentered || playPastBioDown;
    }
    return false;
  };

  const start = () => {
    if (!shouldPlay()) {
      stopFrame();
      return;
    }
    if (active) return;
    if (isRatesBioCycleMobile() && isMobileBioExpandSuppressed()) return;
    // Frame may only open at/above the center line (or past the bio).
    // Once latched open, keep playback without re-checking the gate.
    if (isRatesBioCycleMobile() && !playPastBioDown && !frameStayOpen) {
      const midY = getBioPicMidY();
      if (midY >= 0 && midY > window.innerHeight * MOBILE_FRAME_ENTER_RATIO) return;
    }
    active = true;
    setBioFrameOpen(true);

    if (!hasCycle || paths.length < 1) return;

    showingA = true;
    const resumeIndex = ((index % paths.length) + paths.length) % paths.length;
    index = resumeIndex;
    setLayerSrc(imgA, paths[resumeIndex]);
    imgA.classList.add("is-active");
    imgB.classList.remove("is-active");
    picture.classList.add("is-cycling");

    if (getShouldReduceMotion() || paths.length < 2) return;

    timerId = window.setInterval(() => {
      if (!active || !shouldPlay()) {
        stopFrame();
        return;
      }
      showIndex(index + 1);
    }, RATES_BIO_CYCLE_INTERVAL_MS);
  };

  const syncPlayback = () => {
    if (!shouldPlay()) {
      // Never tear down copy here — only the frame/slideshow.
      stopFrame();
      return;
    }
    clearMobileStartTimer();
    if (isRatesBioCycleDesktop()) {
      start();
      return;
    }
    if (active) return;
    if (isMobileBioExpandSuppressed()) return;
    if (RATES_BIO_CYCLE_MOBILE_START_DELAY_MS <= 0) {
      start();
      return;
    }
    if (mobileStartTimerId) return;
    if (playPastBioDown && !bioCentered) {
      start();
      return;
    }
    mobileStartTimerId = window.setTimeout(() => {
      mobileStartTimerId = 0;
      if (shouldPlay()) start();
    }, RATES_BIO_CYCLE_MOBILE_START_DELAY_MS);
  };

  const desktopMq = window.matchMedia?.(RATES_BIO_CYCLE_DESKTOP_QUERY);
  const mobileMq = window.matchMedia?.(RATES_BIO_CYCLE_MOBILE_QUERY);
  const onViewportChange = () => {
    if (!isRatesBioCycleMobile()) {
      bioCentered = false;
      playPastBioDown = false;
      skipBioExpandUntilReturn = false;
      stop();
    }
    if (!isRatesBioCycleDesktop()) ratesOpen = Boolean(
      document.querySelector(".rates--reveal.is-open, .onepage-section--rates.is-open")
    );
    syncPlayback();
  };
  if (desktopMq) {
    if (typeof desktopMq.addEventListener === "function") {
      desktopMq.addEventListener("change", onViewportChange);
    } else {
      desktopMq.addListener?.(onViewportChange);
    }
  }
  if (mobileMq) {
    if (typeof mobileMq.addEventListener === "function") {
      mobileMq.addEventListener("change", onViewportChange);
    } else {
      mobileMq.addListener?.(onViewportChange);
    }
  }

  let mobileTriggerRaf = 0;
  /** Desktop: open bio curtains as soon as the portrait enters the lower viewport. */
  const DESKTOP_COPY_ENTER_RATIO = 0.82;
  const updateDesktopBioCopyTrigger = () => {
    const row = picture.closest(".home-bio-row");
    if (!row) return;

    // Menu/hash smooth-scroll: open so contact gate + a11y aren't stuck mid-jump.
    if (isMobileBioExpandSuppressed()) {
      setBioCopyOpen(true);
      return;
    }

    if (row.classList.contains("is-bio-copy-open")) return;

    // Collapsed clip still reserves height — gate off the portrait top.
    const picRect = picture.getBoundingClientRect();
    const gateY = picRect.top + Math.max(picRect.height, 1) * 0.08;
    if (gateY <= window.innerHeight * DESKTOP_COPY_ENTER_RATIO || picRect.bottom < 0) {
      setBioCopyOpen(true);
    }
  };

  const updateMobileBioTrigger = () => {
    mobileTriggerRaf = 0;
    if (!isRatesBioCycleMobile()) {
      // Desktop: curtain-reveal bio copy; rates slideshow stays rates-driven.
      bioCentered = false;
      playPastBioDown = false;
      skipBioExpandUntilReturn = false;
      frameStayOpen = false;
      clearTopCollapseTimer();
      if (isRatesBioCycleDesktop()) updateDesktopBioCopyTrigger();
      return;
    }

    const now = performance.now();
    const scrollY = getPageScrollTop();
    const dt = Math.max(1, now - lastBioScrollTs);
    const dy = scrollY - lastBioScrollY;
    const velocity = dy / dt;
    lastBioScrollY = scrollY;
    lastBioScrollTs = now;
    const scrollingDownFast = velocity >= BIO_FAST_DOWN_VELOCITY;
    const scrollingUpFast = velocity <= -BIO_FAST_DOWN_VELOCITY;
    const scrollingFast = scrollingDownFast || scrollingUpFast;

    const midY = getBioPicMidY();
    const vh = window.innerHeight;
    const frameEnterLine = vh * MOBILE_FRAME_ENTER_RATIO;
    const exitLine = vh * MOBILE_EXIT_RATIO;
    const row = picture.closest(".home-bio-row");
    const copyOpen = Boolean(row?.classList.contains("is-bio-copy-open"));
    const frameOpen = picture.classList.contains("is-bio-frame-open");
    const bioWasOpen = frameOpen || frameStayOpen || copyOpen || bioCentered;

    if (isMobileBioExpandSuppressed()) {
      if (midY < 0 && bioWasOpen) {
        playPastBioDown = true;
        bioCentered = false;
        clearCopyStaggerTimer();
        setBioCopyOpen(true);
        syncPlayback();
      }
      return;
    }

    // Collapse only after dwelling at the very top of the page (not on scroll-up).
    scheduleTopCollapseIfNeeded(scrollY);

    // Back above the bio — keep the frame latched; heading + text stay revealed.
    if (midY >= exitLine) {
      skipBioExpandUntilReturn = false;
      bioCentered = false;
      if (!(frameStayOpen || frameOpen)) {
        playPastBioDown = false;
      } else if (!active) {
        syncPlayback();
      }
      return;
    }

    // Slow return into the gate clears a prior fast-pass skip (either direction).
    if (
      skipBioExpandUntilReturn &&
      !scrollingFast &&
      midY > 0 &&
      midY <= frameEnterLine
    ) {
      skipBioExpandUntilReturn = false;
    }

    // Scrolled past bio downward.
    if (midY < 0) {
      if (skipBioExpandUntilReturn && !frameOpen) {
        // Fast-skipped the frame (first pass or after text is latched) — stay collapsed.
        playPastBioDown = false;
        bioCentered = false;
        if (!copyOpen) unlockContactFadeForNav();
        return;
      }
      if (bioWasOpen) {
        // Already opened — keep slideshow/copy while past.
        playPastBioDown = true;
        bioCentered = false;
        clearCopyStaggerTimer();
        setBioCopyOpen(true);
        if (!frameOpen) syncPlayback();
      } else {
        // Flew past without opening — stay collapsed until they scroll back up.
        skipBioExpandUntilReturn = true;
        playPastBioDown = false;
        bioCentered = false;
        unlockContactFadeForNav();
      }
      return;
    }

    if (skipBioExpandUntilReturn) {
      // Still in the bio band after a skip — don't expand on the way through.
      return;
    }

    // Fast fling through the gate (up or down): skip opening the frame for this pass.
    // Copy can stay latched; the image only re-opens on a slow return to center.
    if (scrollingFast && midY <= frameEnterLine && !frameOpen) {
      skipBioExpandUntilReturn = true;
      if (!copyOpen && scrollingDownFast) unlockContactFadeForNav();
      return;
    }

    // Frame/slideshow at screen center; copy opens on a stagger after expand.
    if (midY <= frameEnterLine) {
      const tryOpenFrame = () => {
        if (!isRatesBioCycleMobile()) return;
        if (isMobileBioExpandSuppressed()) return;
        if (skipBioExpandUntilReturn) return;
        const y = getBioPicMidY();
        if (y < 0) return;
        if (y > window.innerHeight * MOBILE_FRAME_ENTER_RATIO) return;
        bioCentered = true;
        playPastBioDown = false;
        if (!picture.classList.contains("is-bio-frame-open")) syncPlayback();
      };

      if (!frameOpen) tryOpenFrame();
    }
  };
  const scheduleMobileBioTrigger = () => {
    if (mobileTriggerRaf) return;
    mobileTriggerRaf = window.requestAnimationFrame(updateMobileBioTrigger);
  };
  window.addEventListener("scroll", scheduleMobileBioTrigger, { passive: true });
  window.addEventListener("resize", () => {
    syncBioExpandRevealA11y();
    scheduleMobileBioTrigger();
  });
  syncBioExpandRevealA11y();
  scheduleMobileBioTrigger();

  return {
    start,
    stop,
    setActive(open) {
      ratesOpen = Boolean(open);
      syncPlayback();
    },
  };
}

let ratesBioCycleApi = null;

function setRatesBioCycleActive(open) {
  if (!ratesBioCycleApi) ratesBioCycleApi = setupRatesBioCycle();
  ratesBioCycleApi?.setActive(Boolean(open));
}

/** Rates lead-shot cycle beside the homepage contact card. */
function setupContactRatesSlideshow() {
  if (!document.body.classList.contains("page-home")) return null;

  const root = document.querySelector(".contact-rates-slideshow");
  const frame = root?.querySelector(".contact-rates-slideshow__frame");
  const imgA = frame?.querySelector(".contact-rates-slideshow__img--a");
  const imgB = frame?.querySelector(".contact-rates-slideshow__img--b");
  if (!root || !frame || !imgA || !imgB) return null;

  const paths = getRatesBioCyclePaths();
  if (paths.length < 1) return null;

  let index = 0;
  let showingA = true;
  let timerId = 0;
  let active = false;

  const reducedMotion =
    window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches ?? false;

  const card =
    root.closest(".contact-layout")?.querySelector(".contact__card") || null;

  const setLayerSrc = (img, path) => {
    img.src = getPinnedImageSrc(path);
    img.dataset.assetPath = path;
    img.alt = getPhotoAltText(path) || "";
  };

  const isContactSlideshowViewport = () =>
    window.matchMedia?.(RATES_BIO_CYCLE_DESKTOP_QUERY)?.matches ?? false;

  /** Match form height; keep 3:4 by scaling width with height. Cap to layout. */
  const syncFrameToForm = () => {
    if (!card) return;
    // Mobile: rates cycle plays in the bio frame — clear any desktop sizing.
    if (!isContactSlideshowViewport()) {
      frame.style.removeProperty("width");
      frame.style.removeProperty("height");
      return;
    }
    const h = Math.round(card.offsetHeight);
    if (h < 1) return;
    let w = Math.round((h * 3) / 4);

    const layout = root.closest(".contact-layout");
    const contactCol = card.closest(".contact");
    if (layout && contactCol) {
      const cs = getComputedStyle(layout);
      const gap = Number.parseFloat(cs.columnGap || cs.gap) || 0;
      const pad =
        (Number.parseFloat(cs.paddingLeft) || 0) +
        (Number.parseFloat(cs.paddingRight) || 0);
      const contactW = contactCol.offsetWidth;
      const avail = Math.floor(layout.clientWidth - pad - gap - contactW);
      if (avail > 48 && w > avail) {
        // Prefer keeping 3:4 fully visible over matching full form height.
        w = avail;
        const cappedH = Math.round((w * 4) / 3);
        frame.style.width = `${w}px`;
        frame.style.height = `${cappedH}px`;
        return;
      }
    }

    frame.style.height = `${h}px`;
    frame.style.width = `${w}px`;
  };

  const showIndex = (nextIndex) => {
    index = ((nextIndex % paths.length) + paths.length) % paths.length;
    const path = paths[index];
    const incoming = showingA ? imgB : imgA;
    const outgoing = showingA ? imgA : imgB;
    setLayerSrc(incoming, path);
    void incoming.offsetWidth;
    incoming.classList.add("is-active");
    outgoing.classList.remove("is-active");
    showingA = !showingA;
  };

  const stop = () => {
    active = false;
    if (timerId) {
      window.clearInterval(timerId);
      timerId = 0;
    }
  };

  const start = () => {
    if (active) return;
    active = true;
    setLayerSrc(imgA, paths[0]);
    // First paint must not run a 0→1 transition under the contact curtain,
    // or the active slide can stick at opacity 0.
    imgA.style.transition = "none";
    imgB.style.transition = "none";
    imgA.classList.add("is-active");
    imgB.classList.remove("is-active");
    void imgA.offsetWidth;
    imgA.style.removeProperty("transition");
    imgB.style.removeProperty("transition");
    showingA = true;
    index = 0;
    root.classList.add("is-playing");
    if (reducedMotion || paths.length < 2) return;
    timerId = window.setInterval(() => showIndex(index + 1), RATES_BIO_CYCLE_INTERVAL_MS);
  };

  const sync = () => {
    syncFrameToForm();
    // Mobile keeps the rates cycle in the bio section.
    if (!isContactSlideshowViewport()) {
      stop();
      return;
    }
    const contactSection = root.closest(".onepage-section--contact");
    const revealed =
      !contactSection ||
      contactSection.classList.contains("is-contact-reveal-open");
    const rect = root.getBoundingClientRect();
    const near =
      rect.bottom > -120 && rect.top < window.innerHeight + 160;
    if (revealed && near) start();
    else stop();
  };

  let raf = 0;
  const onScroll = () => {
    if (raf) return;
    raf = window.requestAnimationFrame(() => {
      raf = 0;
      sync();
    });
  };

  const scrollRoot = getOnePageScrollRoot();
  scrollRoot.addEventListener("scroll", onScroll, { passive: true });
  if (scrollRoot !== window) {
    window.addEventListener("scroll", onScroll, { passive: true });
  }
  window.addEventListener("resize", onScroll, { passive: true });

  const contactSection = root.closest(".onepage-section--contact");
  if (contactSection && typeof MutationObserver === "function") {
    const mo = new MutationObserver(onScroll);
    mo.observe(contactSection, { attributes: true, attributeFilter: ["class"] });
  }

  if (card && typeof ResizeObserver === "function") {
    const ro = new ResizeObserver(() => {
      syncFrameToForm();
    });
    ro.observe(card);
  }

  syncFrameToForm();
  sync();

  return { start, stop, sync, syncFrameToForm };
}

function initSharedPageUi() {
  lightbox = document.querySelector(".lightbox");
  lightboxImage = document.querySelector(".lightbox__image");
  lightboxVideo = document.querySelector(".lightbox__video");
  setupLightboxPointerNav();
  setupLightboxHistory();

  // Laptop/desktop: block native image drag ghosts (CSS covers most; this is backup).
  document.addEventListener("dragstart", (event) => {
    const t = event.target;
    if (t && (t.tagName === "IMG" || t.closest?.("img, .media-item"))) {
      event.preventDefault();
    }
  });

  window.addEventListener("keydown", (event) => {
    if (lightbox?.getAttribute("data-state") !== "open") return;
    if (event.key === "Escape") closeLightbox();
    else if (event.key === "ArrowLeft") changeLightboxBy(-1);
    else if (event.key === "ArrowRight") changeLightboxBy(1);
  });

  setupScrollReveal();
  setupStableViewportBackgrounds();
  setupMenuAndSections();
  setupContactBackgroundCrossfade();
  setupContactForm();
  setupContactScrollFade();
  setupHeaderPillsScrollFade();
  setupHeaderSocialViewportPin();
  setupRatesReveal();
  if (!ratesBioCycleApi) ratesBioCycleApi = setupRatesBioCycle();
  setupContactRatesSlideshow();
  setupHomeBioImageMediaSwap();
}

async function initFullGalleryPage() {
  if (fullGalleryPageInitialized) return;
  fullGalleryPageInitialized = true;

  await siteBootPromise;
  refreshPinnedImageSources();
  setupGridGallery();
  await prepareVisibleMediaBeforeUnlock();
  releaseSiteBootGate();
  initSharedPageUi();
  setupFullGalleryScrollTheme();
  ensureGalleryPreviewRewarmListener();
  maybeRewarmGalleryFolderPreviews();
  // After unlock so folder scroll/expand isn't fighting the boot gate.
  requestAnimationFrame(() => {
    focusGalleryFolderFromHash();
  });
}

function scheduleFullGalleryInit() {
  if (fullGalleryPageInitialized) return;
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initFullGalleryPage, { once: true });
  } else {
    initFullGalleryPage();
  }
}

if (document.body?.classList.contains("page-full-gallery")) {
  scheduleFullGalleryInit();
}
