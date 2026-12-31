(() => {
  "use strict";

  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  // Lightweight page routing keeps the existing Supabase-connected DOM and IDs intact.
  const pageSections = Array.from(document.querySelectorAll("main > section"));
  const pageRules = {
    home: (section) => !["login", "dashboard", "partnerDashboard", "adminDashboard"].includes(section.id),
    about: (section) => section.id === "about" ||
      ["trust-strip", "why-section", "quote-section", "gallery-section"].some((name) => section.classList.contains(name)),
    destinations: (section) => section.id === "destinations",
    explore: (section) => section.id === "tours" || section.classList.contains("search-band"),
    partner: (section) => section.id === "partner-registration",
    account: (section) => ["login", "dashboard", "partnerDashboard", "adminDashboard"].includes(section.id),
    contact: (section) => section.id === "contact",
    package: (section) => section.id === "package-details"
  };

  function pageFromHash() {
    const hash = decodeURIComponent(window.location.hash.replace(/^#/, ""));
    if (!hash || hash === "home") return "home";
    if (hash === "about") return "about";
    if (hash === "destinations") return "destinations";
    if (hash === "tours") return "explore";
    if (hash === "partner-registration") return "partner";
    if (hash === "contact") return "contact";
    if (hash === "package-details") return "package";
    if (hash === "login" || hash === "dashboard" ||
        /^(partnerDashboard|adminDashboard|myBookings|savedTours|myReviews|customerProfile|partnerPackages|partnerBookings|partnerTrips|partnerEarnings|partnerProfile|adminUsers|adminApprovals|adminBookings|adminFinance|adminSupport|adminSecurity)$/.test(hash)) {
      return "account";
    }
    return "home";
  }

  function applyRoute() {
    const page = pageFromHash();
    document.body.dataset.page = page;
    pageSections.forEach((section) => {
      const visible = pageRules[page] ? pageRules[page](section) : true;
      section.classList.toggle("route-hidden", !visible);
    });

    document.querySelectorAll(".desktop-nav a, .mobile-nav a, .mobile-menu a").forEach((link) => {
      const targetPage = (() => {
        const href = link.getAttribute("href") || "";
        if (href === "#about") return "about";
        if (href === "#destinations") return "destinations";
        if (href === "#tours") return "explore";
        if (href === "#partner-registration") return "partner";
        if (href === "#contact") return "contact";
        if (href === "#login" || href === "#dashboard") return "account";
        return "home";
      })();
      if (targetPage === page) link.setAttribute("aria-current", "page");
      else link.removeAttribute("aria-current");
    });

    const targetId = decodeURIComponent(window.location.hash.replace(/^#/, ""));
    if (targetId) {
      const target = document.getElementById(targetId);
      if (target && !target.classList.contains("route-hidden")) {
        window.requestAnimationFrame(() => {
          target.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "start" });
        });
      } else {
        window.scrollTo({ top: 0, behavior: reduceMotion ? "auto" : "smooth" });
      }
    } else {
      window.scrollTo({ top: 0, behavior: "auto" });
    }
  }

  window.addEventListener("hashchange", applyRoute);
  applyRoute();

  // Accessible mobile menu.
  const menu = document.getElementById("mobileMenu");
  const menuToggle = document.getElementById("mobileMenuToggle");
  const menuClose = document.getElementById("mobileMenuClose");

  function closeMenu() {
    if (!menu || !menuToggle) return;
    menu.hidden = true;
    menuToggle.setAttribute("aria-expanded", "false");
    menuToggle.setAttribute("aria-label", "Open navigation menu");
    document.body.classList.remove("menu-open");
  }

  function openMenu() {
    if (!menu || !menuToggle) return;
    menu.hidden = false;
    menuToggle.setAttribute("aria-expanded", "true");
    menuToggle.setAttribute("aria-label", "Close navigation menu");
    document.body.classList.add("menu-open");
  }

  menuToggle?.addEventListener("click", () => {
    if (menu?.hidden) openMenu();
    else closeMenu();
  });
  menuClose?.addEventListener("click", closeMenu);
  menu?.querySelectorAll("a").forEach((link) => link.addEventListener("click", closeMenu));
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") closeMenu();
  });

  // Four-slide hero carousel: auto-advance, arrows, dots, keyboard and touch swipe.
  const hero = document.querySelector(".hero");
  const slides = Array.from(document.querySelectorAll(".hero-slide"));
  const dots = Array.from(document.querySelectorAll("[data-hero-dot]"));
  const eyebrow = document.getElementById("heroEyebrow");
  const title = document.getElementById("heroTitle");
  const copy = document.getElementById("heroCopy");

  const heroContent = [
    {
      eyebrow: "CURATED HIMALAYAN EXPERIENCES",
      title: "Discover the Himalayas.<br><em>Experience the extraordinary.</em>",
      copy: "From high mountain trails to soul-stirring pilgrimages, find thoughtfully planned journeys shaped by local Himalayan expertise."
    },
    {
      eyebrow: "FOLLOW THE CALL OF THE MOUNTAINS",
      title: "Find your trail.<br><em>Find your story.</em>",
      copy: "Explore beautiful valleys, alpine paths and unforgettable trekking experiences across the Indian Himalayas."
    },
    {
      eyebrow: "ADVENTURE, YOUR WAY",
      title: "Go a little further.<br><em>Feel a little freer.</em>",
      copy: "Discover camping, outdoor adventures and mountain escapes created for curious travellers and bold spirits."
    },
    {
      eyebrow: "JOURNEYS WITH MEANING",
      title: "Travel with faith.<br><em>Return with memories.</em>",
      copy: "Experience sacred Himalayan yatras and meaningful journeys with thoughtful planning and trusted local partners."
    }
  ];

  let activeSlide = 0;
  let autoPlay = null;
  let touchStartX = null;

  function showSlide(index) {
    if (!slides.length) return;
    activeSlide = (index + slides.length) % slides.length;
    slides.forEach((slide, i) => {
      slide.classList.toggle("is-active", i === activeSlide);
      slide.setAttribute("aria-hidden", String(i !== activeSlide));
    });
    dots.forEach((dot, i) => {
      const active = i === activeSlide;
      dot.classList.toggle("is-active", active);
      if (active) dot.setAttribute("aria-current", "true");
      else dot.removeAttribute("aria-current");
    });
    const content = heroContent[activeSlide];
    if (content && eyebrow && title && copy) {
      eyebrow.textContent = content.eyebrow;
      title.innerHTML = content.title;
      copy.textContent = content.copy;
    }
  }

  function stopAutoPlay() {
    if (autoPlay) window.clearInterval(autoPlay);
    autoPlay = null;
  }

  function startAutoPlay() {
    stopAutoPlay();
    if (!reduceMotion && slides.length > 1) {
      autoPlay = window.setInterval(() => showSlide(activeSlide + 1), 5000);
    }
  }

  document.querySelector("[data-hero-prev]")?.addEventListener("click", () => {
    showSlide(activeSlide - 1);
    startAutoPlay();
  });
  document.querySelector("[data-hero-next]")?.addEventListener("click", () => {
    showSlide(activeSlide + 1);
    startAutoPlay();
  });
  dots.forEach((dot) => dot.addEventListener("click", () => {
    showSlide(Number(dot.dataset.heroDot));
    startAutoPlay();
  }));

  hero?.addEventListener("pointerdown", (event) => {
    if (event.pointerType === "touch") touchStartX = event.clientX;
  }, { passive: true });
  hero?.addEventListener("pointerup", (event) => {
    if (touchStartX === null) return;
    const delta = event.clientX - touchStartX;
    touchStartX = null;
    if (Math.abs(delta) > 48) {
      showSlide(activeSlide + (delta < 0 ? 1 : -1));
      startAutoPlay();
    }
  }, { passive: true });
  hero?.addEventListener("mouseenter", stopAutoPlay);
  hero?.addEventListener("mouseleave", startAutoPlay);
  hero?.addEventListener("focusin", stopAutoPlay);
  hero?.addEventListener("focusout", startAutoPlay);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) stopAutoPlay();
    else startAutoPlay();
  });

  showSlide(0);
  startAutoPlay();
})();