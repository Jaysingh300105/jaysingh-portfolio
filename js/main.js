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
  const trackerUpiQr = $("#trackerUpiQr");
  const trackerPayBtn = $("#trackerPayBtn");
  const trackerPaymentUri = "upi://pay?pa=9423272610%40ybl&am=149&cu=INR&tn=2027%20Self%20Tracker";

  // The QR contains the same fixed ₹149 UPI payment request as the mobile deep link.
  if (trackerUpiQr) {
    trackerUpiQr.src = "data:image/png;base64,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";
  }
  if (trackerPayBtn) trackerPayBtn.href = trackerPaymentUri;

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
          headers: {
            "Content-Type": "application/json",
            "apikey": "sb_publishable_vRgDur9NRIyNK5yv72hHUg_5-bUyD6Y",
          },
          body: JSON.stringify(payload),
        });
        const result = await response.json().catch(() => ({}));

        if (!response.ok || !result.success || !result.order_id) {
          throw new Error(result.error || result.message || "Order could not be submitted. Please check your details and try again.");
        }

        if (result.download_token) {
          const savedCredential = JSON.stringify({
            order_id: result.order_id,
            download_token: result.download_token,
            saved_at: Date.now(),
          });
          // Keep the one-time download credential across browser restarts on this device.
          try {
            localStorage.setItem("selfTrackerOrder", savedCredential);
          } catch {
            // Fall back to the current tab if persistent storage is unavailable.
            sessionStorage.setItem("selfTrackerOrder", savedCredential);
          }
        }

        trackerFormStatus.textContent = "Order submitted successfully. Payment verification is pending. Sign in below with this same email to track approval and download your file.";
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


  // SELF TRACKER — EMAIL OTP ACCOUNT, ORDER HISTORY AND SECURE DOWNLOAD
  const trackerLoginForm = $("#trackerLoginForm");
  const trackerOtpForm = $("#trackerOtpForm");
  const trackerAccountMessage = $("#trackerAccountMessage");
  const trackerOrders = $("#trackerOrders");
  const trackerSendOtpBtn = $("#trackerSendOtpBtn");
  const trackerVerifyOtpBtn = $("#trackerVerifyOtpBtn");
  const trackerLogoutBtn = $("#trackerLogoutBtn");
  const trackerSupabaseUrl = "https://trdiizpdmrdubwvxbjuk.supabase.co";
  const trackerPublishableKey = "sb_publishable_vRgDur9NRIyNK5yv72hHUg_5-bUyD6Y";
  let trackerPendingEmail = "";
  let trackerCountdownTimer = null;

  const trackerSetMessage = (message, type = "") => {
    if (!trackerAccountMessage) return;
    trackerAccountMessage.textContent = message;
    trackerAccountMessage.className = "tracker-form-status" + (type ? " is-" + type : "");
  };

  const trackerAuthHeaders = () => ({
    "Content-Type": "application/json",
    "apikey": trackerPublishableKey,
  });

  const trackerAccountRequest = async (payload, accessToken) => {
    const response = await fetch(trackerSupabaseUrl + "/functions/v1/tracker-account", {
      method: "POST",
      headers: {
        ...trackerAuthHeaders(),
        "Authorization": "Bearer " + accessToken,
      },
      body: JSON.stringify(payload),
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok || !result.success) {
      throw new Error(result.error || "Unable to access your purchase account. Please try again.");
    }
    return result;
  };

  const trackerFormatRemaining = (milliseconds) => {
    const totalSeconds = Math.max(0, Math.floor(milliseconds / 1000));
    const hours = Math.floor(totalSeconds / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const seconds = totalSeconds % 60;
    return hours + "h " + String(minutes).padStart(2, "0") + "m " + String(seconds).padStart(2, "0") + "s";
  };

  const trackerLoadOrders = async (accessToken) => {
    const result = await trackerAccountRequest({ action: "list" }, accessToken);
    const orders = Array.isArray(result.orders) ? result.orders : [];
    trackerOrders.replaceChildren();
    if (!orders.length) {
      trackerOrders.hidden = false;
      trackerOrders.textContent = "No purchases were found for this email address. Please sign in with the exact email used at checkout.";
      return;
    }

    orders.forEach((order) => {
      const card = document.createElement("article");
      card.className = "tracker-order-card";
      const heading = document.createElement("div");
      heading.className = "tracker-order-heading";
      const title = document.createElement("strong");
      title.textContent = "2027 Self Tracker";
      const status = String(order.payment_status || "pending").toLowerCase();
      const statusTag = document.createElement("span");
      statusTag.className = "tracker-order-status " + (status === "approved" ? "approved" : status === "rejected" ? "rejected" : "pending");
      statusTag.textContent = status.toUpperCase();
      heading.append(title, statusTag);
      card.append(heading);

      const amount = document.createElement("p");
      amount.className = "tracker-order-meta";
      amount.textContent = "₹" + String(order.amount ?? 149) + " · Purchased " + new Date(order.created_at).toLocaleString();
      card.append(amount);

      if (status === "approved") {
        const download = document.createElement("button");
        download.type = "button";
        download.className = "tracker-submit-btn tracker-download-btn";
        download.textContent = "↓  Download Tracker";
        download.addEventListener("click", async () => {
          download.disabled = true;
          download.textContent = "Preparing secure download…";
          try {
            const recovered = await trackerAccountRequest({ action: "recover", order_id: order.id }, accessToken);
            if (!recovered.download_token) throw new Error("Secure download credential was not returned.");
            const downloadResponse = await fetch(trackerSupabaseUrl + "/functions/v1/download-tracker", {
              method: "POST",
              headers: trackerAuthHeaders(),
              body: JSON.stringify({ order_id: order.id, download_token: recovered.download_token }),
            });
            const downloadResult = await downloadResponse.json().catch(() => ({}));
            if (!downloadResponse.ok || !downloadResult.success || !downloadResult.download_url) {
              throw new Error(downloadResult.error || "The download link could not be created. Please try again.");
            }
            window.location.assign(downloadResult.download_url);
          } catch (error) {
            trackerSetMessage(error.message || "Download failed. Please try again.", "error");
            download.disabled = false;
            download.textContent = "↓  Download Tracker";
          }
        });
        card.append(download);
      } else if (status === "rejected") {
        const note = document.createElement("p");
        note.className = "tracker-order-note is-error";
        note.textContent = "This payment was not approved. Please contact support if you believe this is incorrect.";
        card.append(note);
      } else {
        const countdown = document.createElement("p");
        countdown.className = "tracker-order-note is-pending";
        countdown.dataset.deadline = String(new Date(order.created_at).getTime() + 24 * 60 * 60 * 1000);
        card.append(countdown);
      }
      trackerOrders.append(card);
    });
    trackerOrders.hidden = false;
    if (trackerCountdownTimer) window.clearInterval(trackerCountdownTimer);
    const updatePendingCountdowns = () => {
      $(".tracker-order-note[data-deadline]", trackerOrders).forEach((countdown) => {
        const remaining = Number(countdown.dataset.deadline) - Date.now();
        countdown.textContent = remaining > 0
          ? "Payment is pending manual verification. Time remaining in the 24-hour review window: " + trackerFormatRemaining(remaining) + "."
          : "Verification is taking longer than expected. Please contact support. Download will unlock only after payment approval.";
      });
    };
    updatePendingCountdowns();
    if ($(".tracker-order-note[data-deadline]", trackerOrders)) {
      trackerCountdownTimer = window.setInterval(updatePendingCountdowns, 1000);
    }
  };

  if (trackerLoginForm) {
    trackerLoginForm.addEventListener("submit", async (event) => {
      event.preventDefault();
      if (!trackerLoginForm.reportValidity()) return;
      trackerPendingEmail = String(new FormData(trackerLoginForm).get("email") || "").trim().toLowerCase();
      trackerSendOtpBtn.disabled = true;
      trackerSendOtpBtn.textContent = "Sending OTP…";
      trackerSetMessage("Sending a secure login code to your purchase email…");
      try {
        const response = await fetch(trackerSupabaseUrl + "/auth/v1/otp", {
          method: "POST",
          headers: trackerAuthHeaders(),
          body: JSON.stringify({ email: trackerPendingEmail, create_user: true }),
        });
        const result = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(result.msg || result.message || result.error_description || "Could not send the login code. Please try again.");
        trackerOtpForm.hidden = false;
        $("#trackerLoginOtp")?.focus();
        trackerSetMessage("A 6-digit login code has been sent. Check your inbox and spam folder.", "success");
      } catch (error) {
        trackerSetMessage(error.message || "Unable to send OTP.", "error");
      } finally {
        trackerSendOtpBtn.disabled = false;
        trackerSendOtpBtn.innerHTML = 'Send login OTP <span>→</span>';
      }
    });
  }

  if (trackerOtpForm) {
    trackerOtpForm.addEventListener("submit", async (event) => {
      event.preventDefault();
      if (!trackerOtpForm.reportValidity()) return;
      const otp = String(new FormData(trackerOtpForm).get("token") || "").trim();
      trackerVerifyOtpBtn.disabled = true;
      trackerVerifyOtpBtn.textContent = "Verifying…";
      trackerSetMessage("Verifying your email and loading purchases…");
      try {
        const response = await fetch(trackerSupabaseUrl + "/auth/v1/verify", {
          method: "POST",
          headers: trackerAuthHeaders(),
          body: JSON.stringify({ email: trackerPendingEmail, token: otp, type: "email" }),
        });
        const authResult = await response.json().catch(() => ({}));
        if (!response.ok || !authResult.access_token) {
          throw new Error(authResult.msg || authResult.message || authResult.error_description || "OTP is invalid or expired. Request a new code.");
        }
        sessionStorage.setItem("trackerAccountAccessToken", authResult.access_token);
        sessionStorage.setItem("trackerAccountEmail", trackerPendingEmail);
        trackerLoginForm.hidden = true;
        trackerOtpForm.hidden = true;
        trackerLogoutBtn.hidden = false;
        await trackerLoadOrders(authResult.access_token);
        trackerSetMessage("Signed in as " + trackerPendingEmail, "success");
      } catch (error) {
        trackerSetMessage(error.message || "Email verification failed.", "error");
      } finally {
        trackerVerifyOtpBtn.disabled = false;
        trackerVerifyOtpBtn.innerHTML = 'Verify & view orders <span>→</span>';
      }
    });
  }

  const trackerSignOut = () => {
    sessionStorage.removeItem("trackerAccountAccessToken");
    sessionStorage.removeItem("trackerAccountEmail");
    trackerPendingEmail = "";
    if (trackerCountdownTimer) window.clearInterval(trackerCountdownTimer);
    if (trackerLoginForm) trackerLoginForm.hidden = false;
    if (trackerOtpForm) trackerOtpForm.hidden = true;
    if (trackerOrders) { trackerOrders.replaceChildren(); trackerOrders.hidden = true; }
    if (trackerLogoutBtn) trackerLogoutBtn.hidden = true;
    if ($("#trackerLoginEmail")) $("#trackerLoginEmail").value = "";
    if ($("#trackerLoginOtp")) $("#trackerLoginOtp").value = "";
    trackerSetMessage("You have been signed out.");
  };
  trackerLogoutBtn?.addEventListener("click", trackerSignOut);

  // Restore the account only for the current browser session.
  const existingTrackerToken = sessionStorage.getItem("trackerAccountAccessToken");
  const existingTrackerEmail = sessionStorage.getItem("trackerAccountEmail");
  if (existingTrackerToken && existingTrackerEmail) {
    trackerPendingEmail = existingTrackerEmail;
    if (trackerLoginForm) trackerLoginForm.hidden = true;
    if (trackerOtpForm) trackerOtpForm.hidden = true;
    if (trackerLogoutBtn) trackerLogoutBtn.hidden = false;
    trackerLoadOrders(existingTrackerToken)
      .then(() => trackerSetMessage("Signed in as " + existingTrackerEmail, "success"))
      .catch((error) => {
        trackerSignOut();
        trackerSetMessage(error.message || "Please sign in again.", "error");
      });
  }

});
