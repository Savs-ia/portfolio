(() => {
  "use strict";

  // Allowlisted relative slide paths to prevent any untrusted attribute injection.
  const ALLOWED_SLIDE_RE = /^\.\/assets\/portfolio_0[1-5]_slide[12]\.png$/;

  const filterButtons = Array.from(document.querySelectorAll(".filter-btn"));
  const caseCards = Array.from(document.querySelectorAll(".case-card"));
  const slideTriggers = Array.from(document.querySelectorAll(".slide-trigger"));

  const lightbox = document.getElementById("lightbox");
  const lightboxImg = document.getElementById("lightbox-img");
  const lightboxTitle = document.getElementById("lightbox-title");
  const lightboxCounter = document.getElementById("lb-counter");
  const prevBtn = document.getElementById("lb-prev");
  const nextBtn = document.getElementById("lb-next");
  const closeBtn = document.getElementById("lb-close");

  // Slide metadata list built from DOM triggers with relative-path validation.
  const slides = slideTriggers.map((trigger) => {
    const img = trigger.querySelector("img");
    const caption = trigger.querySelector(".slide-caption");
    const cardTitle = trigger.closest(".case-card")?.querySelector("h3");
    const rawSrc = img?.getAttribute("src") || "";
    const safeSrc = ALLOWED_SLIDE_RE.test(rawSrc) ? rawSrc : "./assets/portfolio_01_slide1.png";
    const titlePrefix = cardTitle?.textContent?.trim() || "Кейс портфолио";
    const slideLabel = caption?.textContent?.trim() || "";
    return {
      src: safeSrc,
      alt: img?.getAttribute("alt") || titlePrefix,
      title: slideLabel ? `${titlePrefix} — ${slideLabel}` : titlePrefix,
    };
  });

  let activeSlideIndex = 0;
  // Tracks opener button to restore focus on lightbox close.
  let lastFocusedTrigger = null;

  function applyFilter(filterKey) {
    filterButtons.forEach((btn) => {
      const isMatch = btn.getAttribute("data-filter") === filterKey;
      btn.classList.toggle("is-active", isMatch);
      btn.setAttribute("aria-pressed", isMatch ? "true" : "false");
    });

    caseCards.forEach((card) => {
      const category = card.getAttribute("data-category") || "";
      const visible = filterKey === "all" || category === filterKey;
      card.hidden = !visible;
    });
  }

  function normalizeSlideIndex(index, total) {
    if (!Number.isInteger(index) || total <= 0) {
      return 0;
    }
    return ((index % total) + total) % total;
  }

  function renderLightboxSlide(index) {
    if (!slides.length || !lightboxImg || !lightboxTitle || !lightboxCounter) {
      return;
    }
    const normalized = normalizeSlideIndex(index, slides.length);
    activeSlideIndex = normalized;
    const current = slides[normalized];
    lightboxImg.setAttribute("src", current.src);
    lightboxImg.setAttribute("alt", current.alt);
    lightboxTitle.textContent = current.title;
    lightboxCounter.textContent = `${normalized + 1} / ${slides.length}`;
  }

  function openLightbox(index, triggerEl) {
    if (!lightbox) {
      return;
    }
    lastFocusedTrigger = triggerEl instanceof HTMLElement ? triggerEl : null;
    renderLightboxSlide(index);
    lightbox.hidden = false;
    document.body.classList.add("modal-open");
    if (closeBtn instanceof HTMLElement) {
      closeBtn.focus();
    }
  }

  function closeLightbox() {
    if (!lightbox || lightbox.hidden) {
      return;
    }
    lightbox.hidden = true;
    document.body.classList.remove("modal-open");
    if (lastFocusedTrigger) {
      lastFocusedTrigger.focus();
      lastFocusedTrigger = null;
    }
  }

  filterButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      const filterKey = btn.getAttribute("data-filter") || "all";
      applyFilter(filterKey);
    });
  });

  slideTriggers.forEach((trigger) => {
    trigger.addEventListener("click", () => {
      const idx = Number.parseInt(trigger.getAttribute("data-slide-index") || "0", 10);
      openLightbox(Number.isNaN(idx) ? 0 : idx, trigger);
    });
  });

  prevBtn?.addEventListener("click", () => renderLightboxSlide(activeSlideIndex - 1));
  nextBtn?.addEventListener("click", () => renderLightboxSlide(activeSlideIndex + 1));
  closeBtn?.addEventListener("click", closeLightbox);

  lightbox?.addEventListener("click", (event) => {
    const target = event.target;
    if (target instanceof HTMLElement && target.getAttribute("data-close-lightbox") === "true") {
      closeLightbox();
    }
  });

  document.addEventListener("keydown", (event) => {
    if (!lightbox || lightbox.hidden) {
      return;
    }
    if (event.key === "Escape") {
      event.preventDefault();
      closeLightbox();
    } else if (event.key === "ArrowLeft") {
      event.preventDefault();
      renderLightboxSlide(activeSlideIndex - 1);
    } else if (event.key === "ArrowRight") {
      event.preventDefault();
      renderLightboxSlide(activeSlideIndex + 1);
    }
  });
})();
