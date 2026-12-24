/* Premium motion layer: lightweight, dependency-free interactions. */
document.addEventListener("DOMContentLoaded", () => {
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (reduceMotion) return;

  // Reveal selected content progressively, with a safe fallback.
  const revealItems = document.querySelectorAll(
    ".story-main, .mini-panel, .timeline-item, .project-card, .skill-panel, .tools-showcase, .creator-tile, .principle-grid > div, .contact-details > div"
  );

  if ("IntersectionObserver" in window) {
    const observer = new IntersectionObserver((entries, currentObserver) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add("premium-visible");
        currentObserver.unobserve(entry.target);
      });
    }, { threshold: 0.12, rootMargin: "0px 0px -30px 0px" });

    revealItems.forEach((item, index) => {
      item.classList.add("premium-reveal");
      item.style.setProperty("--reveal-delay", `${Math.min(index % 4, 3) * 75}ms`);
      observer.observe(item);
    });
  }

  // Gentle magnetic response for prominent calls to action.
  if (window.matchMedia("(hover: hover) and (pointer: fine)").matches) {
    document.querySelectorAll(".button-primary, .topbar-cta").forEach((button) => {
      button.addEventListener("pointermove", (event) => {
        const rect = button.getBoundingClientRect();
        const x = (event.clientX - rect.left - rect.width / 2) * 0.07;
        const y = (event.clientY - rect.top - rect.height / 2) * 0.10;
        button.style.transform = `translate(${x}px, ${y}px)`;
      });
      button.addEventListener("pointerleave", () => {
        button.style.removeProperty("transform");
      });
    });
  }
});
