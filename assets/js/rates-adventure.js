/**
 * Rates page: choose-your-own-adventure step slides.
 * Steps: purpose → event | artist → set-45 | set-90
 */
(function setupRatesAdventure() {
  const root = document.getElementById("rates-adventure");
  if (!root) return;

  const viewport = root.querySelector(".rates-adventure__viewport");
  const steps = Array.from(root.querySelectorAll("[data-rates-step]"));
  const contact = root.querySelector(".rates-adventure__contact");
  const packageField = document.getElementById("rates-package-field");
  if (!viewport || steps.length === 0) return;

  const DETAIL_STEPS = new Set(["event", "set-45", "set-90"]);
  const PACKAGE_LABELS = {
    event: "Event coverage — $100/hr (2 hr min)",
    "set-45": "Artist set — 45 min ($75)",
    "set-90": "Headliner set — 90 min ($125)",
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

  function setActive(stepId, { direction = 1 } = {}) {
    const next = stepById(stepId);
    const current = stepById(activeId);
    if (!next || stepId === activeId || animating) return;

    const instant = reducedMotion();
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
    root.dataset.activeStep = stepId;

    const focusTarget =
      next.querySelector(".rates-adventure__back") ||
      next.querySelector(".rates-adventure__choice") ||
      next.querySelector("h1, h2");
    window.requestAnimationFrame(() => {
      focusTarget?.focus?.({ preventScroll: true });
      next.scrollIntoView({ block: "nearest", behavior: instant ? "auto" : "smooth" });
    });

    if (instant) {
      animating = false;
      return;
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
  }

  root.addEventListener("click", (event) => {
    const trigger = event.target.closest("[data-rates-go]");
    if (!trigger || !root.contains(trigger)) return;
    event.preventDefault();
    const target = trigger.getAttribute("data-rates-go");
    if (!target || !stepById(target)) return;
    const direction = trigger.classList.contains("rates-adventure__back") ? -1 : 1;
    setActive(target, { direction });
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
      root.dataset.activeStep = "purpose";
      window.requestAnimationFrame(() => setActive(path, { direction: 1 }));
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
  root.dataset.activeStep = activeId;
})();
