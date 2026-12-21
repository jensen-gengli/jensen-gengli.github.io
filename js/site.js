(function () {
  "use strict";

  const root = document.documentElement;

  /* 1. Theme toggle with localStorage persistence */
  const savedTheme = localStorage.getItem("theme");
  if (savedTheme === "light" || savedTheme === "dark") {
    root.setAttribute("data-theme", savedTheme);
  }

  const themeBtn = document.getElementById("theme-toggle");
  if (themeBtn) {
    themeBtn.addEventListener("click", () => {
      const prefersDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
      const current = root.getAttribute("data-theme") || (prefersDark ? "dark" : "light");
      const next = current === "dark" ? "light" : "dark";
      root.setAttribute("data-theme", next);
      localStorage.setItem("theme", next);
    });
  }

  /* 2. Scroll progress hairline */
  const progressEl = document.getElementById("scroll-progress");
  function updateProgress() {
    if (!progressEl) return;
    const scrollTop = window.scrollY || document.documentElement.scrollTop;
    const docHeight = document.documentElement.scrollHeight - window.innerHeight;
    const pct = docHeight > 0 ? Math.min(100, Math.max(0, (scrollTop / docHeight) * 100)) : 0;
    progressEl.style.width = pct.toFixed(2) + "%";
  }
  window.addEventListener("scroll", updateProgress, { passive: true });
  window.addEventListener("resize", updateProgress);
  updateProgress();

  /* 3. Scroll-spy navigation highlighting */
  const navLinks = Array.from(document.querySelectorAll(".site-nav a[href^='#']"));
  const sections = navLinks
    .map((link) => {
      const id = link.getAttribute("href").slice(1);
      return { link, el: document.getElementById(id) };
    })
    .filter((item) => item.el);

  function setCurrentLink(activeId) {
    navLinks.forEach((link) => {
      if (link.getAttribute("href") === "#" + activeId) {
        link.setAttribute("aria-current", "location");
      } else {
        link.removeAttribute("aria-current");
      }
    });
  }

  if ("IntersectionObserver" in window && sections.length) {
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible.length) {
          setCurrentLink(visible[0].target.id);
        }
      },
      { rootMargin: "-18% 0px -65% 0px", threshold: 0 }
    );
    sections.forEach((s) => observer.observe(s.el));
  }

  /* 4. News expand / collapse toggle */
  const newsList = document.getElementById("news-list");
  const newsBtn = document.getElementById("news-toggle");
  if (newsList && newsBtn) {
    const totalCount = newsList.querySelectorAll(".news-item").length;
    if (totalCount <= 5) {
      newsBtn.style.display = "none";
    } else {
      newsBtn.textContent = "Show all " + totalCount + " news items";
      newsBtn.addEventListener("click", () => {
        const collapsed = newsList.classList.toggle("is-collapsed");
        newsBtn.textContent = collapsed
          ? "Show all " + totalCount + " news items"
          : "Show recent news";
        newsBtn.setAttribute("aria-expanded", String(!collapsed));
      });
    }
  }

  /* 5. Publication category filter (Selected default / All) */
  const filterBtns = Array.from(document.querySelectorAll(".filter-btn[data-filter]"));
  const coauthorBlock = document.getElementById("pub-group-coauthored");
  const selectedLabel = document.getElementById("pub-label-selected");

  function applyPubFilter(mode) {
    filterBtns.forEach((b) => b.classList.toggle("is-active", b.getAttribute("data-filter") === mode));
    const showAll = mode === "all";
    if (coauthorBlock) {
      coauthorBlock.classList.toggle("is-hidden", !showAll);
    }
    if (selectedLabel) {
      selectedLabel.classList.toggle("is-hidden", !showAll);
    }
  }

  filterBtns.forEach((btn) => {
    btn.addEventListener("click", () => applyPubFilter(btn.getAttribute("data-filter")));
  });
  applyPubFilter("selected");
})();
