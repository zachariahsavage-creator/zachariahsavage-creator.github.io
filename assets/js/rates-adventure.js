/**
 * Rates page: choose-your-own-adventure step slides.
 * Steps: purpose → event | artist → set-45 | set-90
 * Browser / Android back steps through the adventure via history.
 */
(function setupRatesAdventure() {
  const root = document.getElementById("rates-adventure");
  if (!root) return;

  const viewport = root.querySelector(".rates-adventure__viewport");
  const steps = Array.from(root.querySelectorAll("[data-rates-step]"));
  const contact = root.querySelector(".rates-adventure__contact");
  const backBtn = root.querySelector(":scope > .rates-adventure__back");
  const packageField = document.getElementById("rates-package-field");
  if (!viewport || steps.length === 0) return;

  const DETAIL_STEPS = new Set(["event", "set-45", "set-90"]);
  const PACKAGE_LABELS = {
    event: "Event coverage — $100/hr (2 hr min)",
    "set-45": "Artist set — 45 min ($75)",
    "set-90": "Headliner set — 90 min ($125)",
    purpose: "",
    artist: "",
  };
  /** Parent step for the shared back control. */
  const STEP_BACK = {
    event: "purpose",
    artist: "purpose",
    "set-45": "artist",
    "set-90": "artist",
  };
  /** Depth used to pick slide direction on history pop. */
  const STEP_DEPTH = {
    purpose: 0,
    event: 1,
    artist: 1,
    "set-45": 2,
    "set-90": 2,
  };

  const reducedMotion = () =>
    window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches ?? false;

  let activeId =
    steps.find((step) => step.classList.contains("is-active"))?.dataset.ratesStep ||
    "purpose";
  let animating = false;

  function stepById(id) {
    return steps.find((step) => step.dataset.ratesStep === id) || null;
  }

  function ratesHistoryState(stepId) {
    return { ratesStep: stepId };
  }

  function isRatesHistoryState(state) {
    return Boolean(state && typeof state.ratesStep === "string" && stepById(state.ratesStep));
  }

  function replaceRatesHistory(stepId) {
    if (typeof history.replaceState !== "function") return;
    try {
      history.replaceState(ratesHistoryState(stepId), "", window.location.href);
    } catch (_err) {
      /* ignore */
    }
  }

  function pushRatesHistory(stepId) {
    if (typeof history.pushState !== "function") return;
    try {
      history.pushState(ratesHistoryState(stepId), "", window.location.href);
    } catch (_err) {
      /* ignore */
    }
  }

  function syncBack(stepId) {
    if (!backBtn) return;
    const parent = STEP_BACK[stepId];
    if (!parent) {
      backBtn.hidden = true;
      backBtn.removeAttribute("data-rates-go");
      return;
    }
    backBtn.hidden = false;
    backBtn.setAttribute("data-rates-go", parent);
  }

  function syncContact(stepId) {
    const show = DETAIL_STEPS.has(stepId);
    if (contact) {
      contact.hidden = !show;
      contact.setAttribute("aria-hidden", show ? "false" : "true");
    }
    if (packageField) {
      packageField.value = PACKAGE_LABELS[stepId] || "";
    }
  }

  function setActive(stepId, { direction = 1, force = false } = {}) {
    const next = stepById(stepId);
    const current = stepById(activeId);
    if (!next || stepId === activeId) return false;
    if (animating && !force) return false;

    const instant = reducedMotion() || force;
    animating = !instant;

    steps.forEach((step) => {
      step.classList.remove("is-enter-forward", "is-enter-back", "is-leave-forward", "is-leave-back");
    });

    if (current) {
      current.classList.remove("is-active");
      current.setAttribute("aria-hidden", "true");
      if (!instant) {
        current.classList.add(direction >= 0 ? "is-leave-forward" : "is-leave-back");
      }
    }

    next.classList.add("is-active");
    next.setAttribute("aria-hidden", "false");
    if (!instant) {
      next.classList.add(direction >= 0 ? "is-enter-forward" : "is-enter-back");
    }

    activeId = stepId;
    syncContact(stepId);
    syncBack(stepId);
    root.dataset.activeStep = stepId;

    const focusTarget =
      (!backBtn?.hidden && backBtn) ||
      next.querySelector(".rates-adventure__choice") ||
      next.querySelector("h1, h2");
    window.requestAnimationFrame(() => {
      focusTarget?.focus?.({ preventScroll: true });
      next.scrollIntoView({ block: "nearest", behavior: instant ? "auto" : "smooth" });
    });

    if (instant) {
      animating = false;
      return true;
    }

    window.setTimeout(() => {
      steps.forEach((step) => {
        step.classList.remove(
          "is-enter-forward",
          "is-enter-back",
          "is-leave-forward",
          "is-leave-back"
        );
      });
      animating = false;
    }, 420);

    return true;
  }

  function goTo(stepId, { direction = 1, historyMode = "push" } = {}) {
    if (!stepById(stepId) || stepId === activeId || animating) return;
    const ok = setActive(stepId, { direction });
    if (!ok) return;
    if (historyMode === "push") {
      pushRatesHistory(stepId);
    } else if (historyMode === "replace") {
      replaceRatesHistory(stepId);
    }
  }

  root.addEventListener("click", (event) => {
    const trigger = event.target.closest("[data-rates-go]");
    if (!trigger || !root.contains(trigger)) return;
    event.preventDefault();
    const target = trigger.getAttribute("data-rates-go");
    if (!target || !stepById(target)) return;

    const isBack = trigger.classList.contains("rates-adventure__back");
    if (isBack) {
      // Prefer history so Android system back and the UI back stay aligned.
      if (isRatesHistoryState(history.state) && typeof history.back === "function") {
        history.back();
        return;
      }
      goTo(target, { direction: -1, historyMode: "replace" });
      return;
    }

    goTo(target, { direction: 1, historyMode: "push" });
  });

  window.addEventListener("popstate", (event) => {
    const stepId = event.state?.ratesStep;
    if (!stepId || !stepById(stepId)) return;
    if (stepId === activeId) return;
    const fromDepth = STEP_DEPTH[activeId] ?? 0;
    const toDepth = STEP_DEPTH[stepId] ?? 0;
    // Force only if a slide is mid-flight so system back can't desync the stack.
    setActive(stepId, {
      direction: toDepth < fromDepth ? -1 : 1,
      force: animating,
    });
  });

  // Initial state — honor ?path=event|artist from the homepage Rates expand.
  try {
    const path = new URLSearchParams(window.location.search).get("path");
    if (path === "event" || path === "artist") {
      activeId = "purpose";
      steps.forEach((step) => {
        const on = step.dataset.ratesStep === "purpose";
        step.classList.toggle("is-active", on);
        step.setAttribute("aria-hidden", on ? "false" : "true");
      });
      syncContact("purpose");
      syncBack("purpose");
      root.dataset.activeStep = "purpose";
      replaceRatesHistory("purpose");
      window.requestAnimationFrame(() => {
        goTo(path, { direction: 1, historyMode: "push" });
      });
      return;
    }
  } catch (_err) {
    /* ignore bad search params */
  }

  steps.forEach((step) => {
    const on = step.dataset.ratesStep === activeId;
    step.classList.toggle("is-active", on);
    step.setAttribute("aria-hidden", on ? "false" : "true");
  });
  syncContact(activeId);
  syncBack(activeId);
  root.dataset.activeStep = activeId;
  replaceRatesHistory(activeId);
})();
