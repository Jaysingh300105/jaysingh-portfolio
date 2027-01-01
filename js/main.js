// ==========================================
// PROFILE CONFIGURATION
// ==========================================

const PROFILE = {
  email: "jaysinghthakurofficial@gmail.com",
  instagram: "https://www.instagram.com/jaysingh.thakur.official/",
  youtube: "https://youtube.com/@jaysingh_thakur_official",
  linkedin: "https://linkedin.com/in/jaysinghthakur301",
  github: "https://github.com/Jaysingh300105",
};

// ==========================================
// MAIN WEBSITE FUNCTIONALITY
// ==========================================

document.addEventListener("DOMContentLoaded", () => {
  const $ = (selector, scope = document) => scope.querySelector(selector);

  const $$ = (selector, scope = document) =>
    Array.from(scope.querySelectorAll(selector));

  // 1. DYNAMIC COPYRIGHT YEAR
  const currentYear = new Date().getFullYear();

  $$("#year, #footerYear").forEach((element) => {
    element.textContent = currentYear;
  });

  // 2. CONTACT DETAILS AND EMAIL LINKS
  const emailButton = $("#emailButton");
  const emailText = $("#emailText");

  if (PROFILE.email) {
    const encodedEmail = encodeURIComponent(PROFILE.email);

    const gmailComposeUrl = `https://mail.google.com/mail/?view=cm&fs=1&to=${encodedEmail}`;

    if (emailButton) {
      emailButton.href = gmailComposeUrl;
      emailButton.target = "_blank";
      emailButton.rel = "noopener noreferrer";
      emailButton.setAttribute("aria-label", "Send an email using Gmail");
    }

    if (emailText) {
      emailText.href = `mailto:${PROFILE.email}`;
      emailText.textContent = `${PROFILE.email} ↗`;
    }
  }

  // 3. SOCIAL MEDIA PROFILE LINKS
  $$("[data-social]").forEach((link) => {
    const profileKey = link.dataset.social;
    const profileUrl = PROFILE[profileKey];

    if (typeof profileUrl === "string" && profileUrl.trim()) {
      link.href = profileUrl;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
    } else {
      link.removeAttribute("href");
      link.setAttribute("aria-disabled", "true");

      link.addEventListener("click", (event) => {
        event.preventDefault();
      });

      console.warn(`No valid profile URL configured for: ${profileKey}`);
    }
  });

  // 4. MOBILE NAVIGATION
  const sidebar = $("#sidebar");
  const backdrop = $("#menuBackdrop");
  const menuToggle = $("#menuToggle");
  const closeMenuButton = $("#closeMenu");

  const openMenu = () => {
    if (!sidebar || !backdrop) return;

    sidebar.classList.add("open");
    backdrop.classList.add("show");
    document.body.classList.add("menu-open");
    document.body.classList.remove("sidebar-collapsed");

    if (menuToggle) {
      menuToggle.setAttribute("aria-expanded", "true");
    }

    if (closeMenuButton) {
      closeMenuButton.focus();
    }
  };

  const closeMenu = ({ restoreFocus = false } = {}) => {
    if (sidebar) {
      sidebar.classList.remove("open");
    }

    if (backdrop) {
      backdrop.classList.remove("show");
    }

    document.body.classList.remove("menu-open");

    if (menuToggle) {
      menuToggle.setAttribute("aria-expanded", "false");

      if (restoreFocus) {
        menuToggle.focus();
      }
    }
  };

  if (menuToggle) {
    menuToggle.setAttribute("aria-expanded", "false");

    menuToggle.addEventListener("click", () => {
      if (window.matchMedia("(max-width: 800px)").matches) {
        const isOpen = menuToggle.getAttribute("aria-expanded") === "true";
        if (isOpen) closeMenu();
        else openMenu();
        return;
      }

      const collapsed = document.body.classList.toggle("sidebar-collapsed");
      menuToggle.setAttribute("aria-expanded", String(!collapsed));
      menuToggle.setAttribute("aria-label", collapsed ? "Show navigation" : "Hide navigation");
    });
  }

  if (closeMenuButton) {
    closeMenuButton.addEventListener("click", () => {
      closeMenu({ restoreFocus: true });
    });
  }

  if (backdrop) {
    backdrop.addEventListener("click", () => {
      closeMenu({ restoreFocus: true });
    });
  }

  $$(".nav-link, .top-nav a, .topbar-cta").forEach((link) => {
    link.addEventListener("click", () => {
      closeMenu();
      if (link.getAttribute("href") === "#contact") {
        const contact = $("#contact");
        if (contact) {
          // Keep the section visible even if its scroll-reveal observer has not fired.
          contact.classList.add("visible", "premium-visible");
          contact.classList.remove("contact-arrival");
          // Restart the child animations on every Contact navigation.
          const animatedParts = $$(".contact-intro, .contact-details", contact);
          animatedParts.forEach((part) => {
            part.style.animation = "none";
          });
          void contact.offsetWidth;
          animatedParts.forEach((part, index) => {
            part.style.animation = `contactArrival .85s cubic-bezier(.2,.8,.2,1) ${index ? "120ms" : "0ms"} both`;
          });
          contact.classList.add("contact-arrival");
        }
      }
    });
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      if (window.matchMedia("(max-width: 800px)").matches) {
        closeMenu({ restoreFocus: true });
      } else if (document.body.classList.contains("sidebar-collapsed")) {
        document.body.classList.remove("sidebar-collapsed");
        menuToggle?.setAttribute("aria-expanded", "true");
      }
    }
  });

  // 5. ACTIVE SECTION INDICATOR
  const sections = $$("main section[id]");
  const navLinks = $$(".nav-link");

  if ("IntersectionObserver" in window && sections.length && navLinks.length) {
    const sectionObserver = new IntersectionObserver(
      (entries) => {
        const visibleEntries = entries
          .filter((entry) => entry.isIntersecting)
          .sort(
            (a, b) =>
              Math.abs(a.boundingClientRect.top) -
              Math.abs(b.boundingClientRect.top),
          );

        if (!visibleEntries.length) return;

        const activeId = visibleEntries[0].target.id;

        navLinks.forEach((link) => {
          const isActive = link.getAttribute("href") === `#${activeId}`;

          link.classList.toggle("active", isActive);

          if (isActive) {
            link.setAttribute("aria-current", "location");
          } else {
            link.removeAttribute("aria-current");
          }
        });
      },
      {
        rootMargin: "-30% 0px -60% 0px",
        threshold: 0,
      },
    );

    sections.forEach((section) => {
      sectionObserver.observe(section);
    });
  }

  // 6. PROJECT CATEGORY FILTERS
  const filters = $$(".filter-btn");
  const projects = $$(".project-card");

  if (filters.length && projects.length) {
    filters.forEach((button) => {
      button.setAttribute(
        "aria-pressed",
        button.classList.contains("active") ? "true" : "false",
      );

      button.addEventListener("click", () => {
        const selectedFilter = button.dataset.filter || "all";

        filters.forEach((filterButton) => {
          const isSelected = filterButton === button;

          filterButton.classList.toggle("active", isSelected);

          filterButton.setAttribute("aria-pressed", String(isSelected));
        });

        projects.forEach((card) => {
          const category = card.dataset.category || "";

          const shouldHide =
            selectedFilter !== "all" && category !== selectedFilter;

          card.classList.toggle("is-hidden", shouldHide);

          card.setAttribute("aria-hidden", String(shouldHide));
        });
      });
    });
  }

  // 6A. SELF TRACKER EMAIL ENQUIRY (no payment/order processing)
  const trackerDialog = $("#trackerDialog");
  const trackerOpenButton = $("#trackerBuyBtn");
  const trackerCloseButton = $("#trackerDialogClose");
  const trackerEnquiryForm = $("#trackerEnquiryForm");
  if (trackerDialog && trackerOpenButton) trackerOpenButton.addEventListener("click", () => trackerDialog.showModal());
  if (trackerDialog && trackerCloseButton) {
    trackerCloseButton.addEventListener("click", () => trackerDialog.close());
    trackerDialog.addEventListener("click", (event) => { if (event.target === trackerDialog) trackerDialog.close(); });
  }
  if (trackerEnquiryForm) {
    trackerEnquiryForm.addEventListener("submit", (event) => {
      event.preventDefault();
      const formData = new FormData(trackerEnquiryForm);
      const customerName = String(formData.get("name") || "").trim();
      const customerEmail = String(formData.get("email") || "").trim();
      const subject = encodeURIComponent("2027 Self Tracker enquiry");
      const body = encodeURIComponent(`Hello Jaysingh,

I’m interested in the 2027 Self Tracker.

Name: ${customerName}
Email: ${customerEmail}
Listed price: ₹149/-

Please share the next steps.

Thank you.`);
      window.location.href = `mailto:jaysinghthakurofficial@gmail.com?subject=${subject}&body=${body}`;
      trackerDialog.close();
    });
  }

  // 7. SCROLL REVEAL ANIMATIONS
  const revealTargets = $$(
    ".section-heading, .panel, .venture-band, .aaroh-identity, .aaroh-venture-card, .principle-grid > div, .contact-section",
  );

  const reduceMotionQuery = window.matchMedia(
    "(prefers-reduced-motion: reduce)",
  );

  if (reduceMotionQuery.matches || !("IntersectionObserver" in window)) {
    revealTargets.forEach((element) => {
      element.classList.add("reveal", "visible");
    });
  } else {
    revealTargets.forEach((element) => {
      element.classList.add("reveal");
    });

    const revealObserver = new IntersectionObserver(
      (entries, observer) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("visible");
            observer.unobserve(entry.target);
          }
        });
      },
      {
        threshold: 0.12,
        rootMargin: "0px 0px -35px 0px",
      },
    );

    revealTargets.forEach((element) => {
      revealObserver.observe(element);
    });

    reduceMotionQuery.addEventListener?.("change", (event) => {
      if (event.matches) {
        revealTargets.forEach((element) => {
          element.classList.add("visible");
          revealObserver.unobserve(element);
        });
      }
    });
  }

  // 8. POINTER-BASED MICRO-INTERACTIONS
  const finePointerQuery = window.matchMedia(
    "(hover: hover) and (pointer: fine)",
  );

  if (!reduceMotionQuery.matches && finePointerQuery.matches) {
    // 9. SUBTLE 3D POINTER TILT
    const tiltTargets = $$(".portrait-frame, .project-card, .venture-band, .aaroh-venture-card");

    tiltTargets.forEach((target) => {
      target.addEventListener("pointermove", (event) => {
        const rect = target.getBoundingClientRect();

        if (!rect.width || !rect.height) return;

        const pointerX = (event.clientX - rect.left) / rect.width;

        const pointerY = (event.clientY - rect.top) / rect.height;

        const rotateY = (pointerX - 0.5) * 5;
        const rotateX = (0.5 - pointerY) * 4;

        target.style.setProperty(
          "--pointer-tilt",
          `perspective(900px) rotateX(${rotateX}deg) rotateY(${rotateY}deg)`,
        );

        target.classList.add("is-pointer-tilting");
      });

      target.addEventListener("pointerleave", () => {
        target.style.removeProperty("--pointer-tilt");
        target.classList.remove("is-pointer-tilting");
      });
    });

    // 10. HERO ORBIT PARALLAX
    const heroVisual = $(".hero-visual");

    if (heroVisual) {
      const orbitElements = $$(".visual-orbit", heroVisual);

      heroVisual.addEventListener("pointermove", (event) => {
        const rect = heroVisual.getBoundingClientRect();

        if (!rect.width || !rect.height) return;

        const offsetX = (event.clientX - rect.left) / rect.width - 0.5;

        const offsetY = (event.clientY - rect.top) / rect.height - 0.5;

        orbitElements.forEach((orbit, index) => {
          const depth = index + 1;

          orbit.style.translate = `${offsetX * depth * 7}px ${offsetY * depth * 5}px`;
        });
      });

      heroVisual.addEventListener("pointerleave", () => {
        orbitElements.forEach((orbit) => {
          orbit.style.removeProperty("translate");
        });
      });
    }
  }

  // 11. CLOSE MOBILE MENU WHEN SWITCHING TO DESKTOP
  const mobileBreakpoint = window.matchMedia("(min-width: 900px)");

  mobileBreakpoint.addEventListener?.("change", (event) => {
    if (event.matches) {
      closeMenu();
    }
  });

  // 9. CREATOR TILES — hover on desktop, tap/focus on touch devices
  const creatorTiles = $$(".creator-tile");
  creatorTiles.forEach((tile) => {
    tile.addEventListener("click", () => {
      const willActivate = !tile.classList.contains("is-active");
      creatorTiles.forEach((item) => item.classList.remove("is-active"));
      if (willActivate) tile.classList.add("is-active");
    });
    tile.addEventListener("keydown", (event) => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        tile.click();
      }
    });
  });

  // SELF TRACKER — PURCHASE FLOW
  const trackerBuyBtn = $("#trackerBuyBtn");
  const trackerModal = $("#trackerModal");
  const trackerOrderForm = $("#trackerOrderForm");
  const trackerFormStatus = $("#trackerFormStatus");
  const trackerSubmitBtn = $("#trackerSubmitBtn");
  const trackerCopyUpi = $("#trackerCopyUpi");

  const closeTrackerModal = () => {
    if (!trackerModal) return;
    trackerModal.classList.remove("is-open");
    trackerModal.setAttribute("aria-hidden", "true");
    document.body.classList.remove("tracker-modal-open");
  };

  if (trackerBuyBtn && trackerModal) {
    trackerBuyBtn.addEventListener("click", () => {
      trackerModal.classList.add("is-open");
      trackerModal.setAttribute("aria-hidden", "false");
      document.body.classList.add("tracker-modal-open");
      $("#trackerCustomerName")?.focus();
    });

    $$("[data-tracker-close]", trackerModal).forEach((button) => {
      button.addEventListener("click", closeTrackerModal);
    });

    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape" && trackerModal.classList.contains("is-open")) {
        closeTrackerModal();
      }
    });
  }

  if (trackerCopyUpi) {
    trackerCopyUpi.addEventListener("click", async () => {
      const upiId = $("#trackerUpiId")?.textContent?.trim();
      if (!upiId) return;
      try {
        await navigator.clipboard.writeText(upiId);
        trackerCopyUpi.textContent = "Copied";
      } catch {
        trackerCopyUpi.textContent = upiId;
      }
      window.setTimeout(() => { trackerCopyUpi.textContent = "Copy UPI ID"; }, 1800);
    });
  }

  if (trackerOrderForm) {
    trackerOrderForm.addEventListener("submit", async (event) => {
      event.preventDefault();
      if (!trackerOrderForm.reportValidity()) return;

      const formData = new FormData(trackerOrderForm);
      const payload = {
        name: String(formData.get("name") || "").trim(),
        email: String(formData.get("email") || "").trim(),
        utr: String(formData.get("utr") || "").trim(),
      };

      if (!payload.name || !payload.email || !payload.utr) return;

      trackerSubmitBtn.disabled = true;
      trackerSubmitBtn.textContent = "Submitting…";
      trackerFormStatus.textContent = "Submitting your order securely…";
      trackerFormStatus.className = "tracker-form-status";

      try {
        const response = await fetch("https://trdiizpdmrdubwvxbjuk.supabase.co/functions/v1/submit-tracker-order", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        const result = await response.json().catch(() => ({}));

        if (!response.ok || !result.success || !result.order_id) {
          throw new Error(result.error || result.message || "Order could not be submitted. Please check your details and try again.");
        }

        if (result.download_token) {
          sessionStorage.setItem("selfTrackerOrder", JSON.stringify({
            order_id: result.order_id,
            download_token: result.download_token,
          }));
        }

        trackerFormStatus.textContent = "Order submitted. Payment verification is pending. Save your order ID: " + result.order_id;
        trackerFormStatus.classList.add("is-success");
        trackerOrderForm.reset();
      } catch (error) {
        trackerFormStatus.textContent = error.message || "Something went wrong. Please try again.";
        trackerFormStatus.classList.add("is-error");
      } finally {
        trackerSubmitBtn.disabled = false;
        trackerSubmitBtn.innerHTML = 'Submit payment details <span>→</span>';
      }
    });
  }

});
