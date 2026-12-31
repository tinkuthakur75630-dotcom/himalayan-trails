(function () {
  "use strict";

  // Supabase project details
  const SUPABASE_URL = "https://frehdsmrvfsrmmswcqnh.supabase.co";
  const SUPABASE_KEY = "sb_publishable_mMMvpGoZfRFUez0nyQpSag_Z7FRD4Pk";

  const $ = (id) => document.getElementById(id);

  function refreshIcons() {
    if (window.lucide) window.lucide.createIcons();
  }

  function el(tag, attrs, children) {
    const node = document.createElement(tag);
    if (attrs) {
      for (const [key, value] of Object.entries(attrs)) {
        if (value === undefined || value === null || value === false) continue;
        if (key === "className") node.className = value;
        else if (key === "text") node.textContent = value;
        else node.setAttribute(key, value);
      }
    }
    (children || []).forEach((child) => {
      if (child === null || child === undefined || child === false) return;
      node.append(typeof child === "string" ? document.createTextNode(child) : child);
    });
    return node;
  }

  function icon(name) {
    return el("i", { "data-lucide": name, "aria-hidden": "true" });
  }

  const inr = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 });

  /* ------------------------------------------------------------------ */
  /* Auth (existing behaviour preserved)                                */
  /* ------------------------------------------------------------------ */

  const authForm = $("authForm");
  const message = $("message");
  const formTitle = $("formTitle");
  const formIntro = $("formIntro");
  const nameField = $("nameField");
  const fullNameInput = $("fullName");
  const submitButton = $("submitButton");
  const switchButton = $("switchButton");
  const switchText = $("switchText");
  const authArea = $("authArea");
  const accountArea = $("accountArea");
  const userEmail = $("userEmail");
  const logoutButton = $("logoutButton");
  const accountMessage = $("accountMessage");
  const passwordInput = $("password");

  let isSignup = false;
  let supabaseClient = null;
  let isBusy = false;
  let currentSession = null;

  function showMessage(text) {
    message.textContent = text;
  }

  function setFormMode(signupMode) {
    isSignup = signupMode;
    authForm.reset();
    showMessage("");

    nameField.classList.toggle("hidden", !isSignup);
    fullNameInput.required = isSignup;
    passwordInput.autocomplete = isSignup ? "new-password" : "current-password";

    formTitle.textContent = isSignup ? "Create Your Account" : "Welcome Back";
    formIntro.textContent = isSignup
      ? "Join Himalayan Trails today."
      : "Sign in to your account.";

    submitButton.textContent = isSignup ? "Create Account" : "Sign In";
    switchText.textContent = isSignup
      ? "Already have an account?"
      : "Don't have an account?";

    switchButton.textContent = isSignup ? "Sign In" : "Create Account";
  }

  function setLoggedIn(session) {
    const loggedIn = !!session;
    const wasLoggedIn = !!currentSession;
    currentSession = session || null;

    authArea.style.display = loggedIn ? "none" : "block";
    accountArea.style.display = loggedIn ? "block" : "none";

    const dashboard = $("dashboard");
    if (dashboard) {
      dashboard.style.display = loggedIn ? "block" : "none";
    }
    $("bookingsSignedOut").style.display = loggedIn ? "none" : "";

    $("headerAuthLabel").textContent = loggedIn ? "My account" : "Sign in";

    if (loggedIn) {
      userEmail.textContent = session.user.email || "Your account";
      if (!wasLoggedIn) loadBookings();
    } else {
      userEmail.textContent = "";
    }

    updateDialogCta();
  }

  /* ------------------------------------------------------------------ */
  /* Packages                                                           */
  /* ------------------------------------------------------------------ */

  const packageGrid = $("packageGrid");
  const resultsCount = $("resultsCount");
  const pkgSearch = $("pkgSearch");
  const pkgDuration = $("pkgDuration");
  const pkgSort = $("pkgSort");
  const categoryChips = $("categoryChips");

  const CATEGORY_PATTERNS = {
    trekking: /trek|pass|hike|trail/i,
    devotional: /devot|yatra|pilgrim|mahadev|temple|kailash|spiritual/i,
    camping: /camp|lake|tent/i,
    adventure: /advent|rafting|paragliding|ski|bike|expedition/i,
  };

  const IMAGE_RULES = [
    [/shrikhand|mahadev|yatra|devot|pilgrim|kailash/i, "/images/shrikhand.jpg"],
    [/spiti|kaza|chandratal/i, "/images/spiti.jpg"],
    [/kinnaur|chitkul|sangla|kalpa/i, "/images/kinnaur.jpg"],
    [/camp|lake|prashar/i, "/images/camping.jpg"],
    [/manali|solang|advent|snow/i, "/images/manali.jpg"],
    [/hampta|pass|trek/i, "/images/hampta.jpg"],
  ];

  const filters = { query: "", category: "all", duration: "any", sort: "recommended" };
  let packages = [];
  let packagesLoaded = false;

  function packageText(pkg) {
    return [pkg.title, pkg.destination, pkg.category, pkg.description].filter(Boolean).join(" ");
  }

  function imageFor(pkg) {
    if (typeof pkg.cover_image_url === "string" && /^https:\/\//i.test(pkg.cover_image_url)) {
      return pkg.cover_image_url;
    }
    const text = packageText(pkg);
    const match = IMAGE_RULES.find(([pattern]) => pattern.test(text));
    return match ? match[1] : "/images/hero-himalaya.jpg";
  }

  function durationLabel(days) {
    const d = Number(days);
    if (!d) return "Flexible";
    const nights = Math.max(d - 1, 0);
    return d + (d === 1 ? " day" : " days") + (nights ? " / " + nights + (nights === 1 ? " night" : " nights") : "");
  }

  function priceLabel(value) {
    const n = Number(value);
    return n ? inr.format(n) : "On request";
  }

  function matchesFilters(pkg) {
    if (filters.query) {
      const q = filters.query.toLowerCase();
      if (!packageText(pkg).toLowerCase().includes(q)) return false;
    }
    if (filters.category !== "all") {
      const pattern = CATEGORY_PATTERNS[filters.category];
      if (!pattern.test([pkg.category, pkg.title].join(" "))) return false;
    }
    const days = Number(pkg.duration_days) || 0;
    if (filters.duration === "short" && !(days >= 1 && days <= 3)) return false;
    if (filters.duration === "medium" && !(days >= 4 && days <= 7)) return false;
    if (filters.duration === "long" && !(days >= 8)) return false;
    return true;
  }

  function sortPackages(list) {
    const sorted = list.slice();
    if (filters.sort === "price-asc") sorted.sort((a, b) => Number(a.price_per_person) - Number(b.price_per_person));
    if (filters.sort === "price-desc") sorted.sort((a, b) => Number(b.price_per_person) - Number(a.price_per_person));
    if (filters.sort === "duration") sorted.sort((a, b) => Number(a.duration_days) - Number(b.duration_days));
    return sorted;
  }

  function renderPackageCard(pkg) {
    const card = el("article", { className: "pkg-card" }, [
      el("div", { className: "pkg-media" }, [
        el("img", { src: imageFor(pkg), alt: "", loading: "lazy", width: "1000", height: "625" }),
        pkg.category ? el("span", { className: "badge", text: pkg.category }) : null,
      ]),
      el("div", { className: "pkg-body" }, [
        el("h3", { className: "pkg-title", text: pkg.title || "Himalayan journey" }),
        pkg.destination
          ? el("p", { className: "pkg-dest" }, [icon("map-pin"), pkg.destination])
          : null,
        pkg.description ? el("p", { className: "pkg-desc", text: pkg.description }) : null,
        el("div", { className: "pkg-facts" }, [
          el("span", {}, [icon("clock"), durationLabel(pkg.duration_days)]),
          el("span", {}, [icon("users"), "Guided group"]),
        ]),
        el("div", { className: "pkg-foot" }, [
          el("div", {}, [
            el("span", { className: "from", text: "From" }),
            el("span", { className: "price" }, [priceLabel(pkg.price_per_person), " ", el("small", { text: "/ person" })]),
          ]),
          el("button", { className: "btn btn-navy", type: "button", "data-package-id": pkg.id }, ["View details"]),
        ]),
      ]),
    ]);
    return card;
  }

  function renderPackages() {
    if (!packagesLoaded) return;
    const visible = sortPackages(packages.filter(matchesFilters));
    packageGrid.replaceChildren();
    packageGrid.setAttribute("aria-busy", "false");

    const hasFilters = filters.query || filters.category !== "all" || filters.duration !== "any";

    if (!visible.length) {
      resultsCount.textContent = "No journeys found";
      packageGrid.append(
        el("div", { className: "empty-state" }, [
          icon("mountain"),
          el("h3", { text: hasFilters ? "No matching journeys yet" : "New journeys coming soon" }),
          el("p", {
            text: hasFilters
              ? "Our partners are adding new treks and yatras regularly. Try a different destination or clear your filters."
              : "Our partners are preparing new treks, yatras and camps. Check back shortly.",
          }),
          hasFilters
            ? el("button", { className: "btn btn-navy", type: "button", id: "clearFilters" }, ["Show all packages"])
            : null,
        ])
      );
    } else {
      resultsCount.textContent = visible.length + (visible.length === 1 ? " journey" : " journeys") + " found";
      visible.forEach((pkg) => packageGrid.append(renderPackageCard(pkg)));
    }
    refreshIcons();
  }

  function setCategory(category) {
    filters.category = category;
    categoryChips.querySelectorAll(".chip").forEach((chip) => {
      chip.setAttribute("aria-checked", String(chip.dataset.category === category));
    });
  }

  function resetFilters() {
    filters.query = "";
    filters.duration = "any";
    pkgSearch.value = "";
    pkgDuration.value = "any";
    setCategory("all");
    renderPackages();
  }

  async function loadPackages() {
    if (!supabaseClient) {
      packagesLoaded = true;
      renderPackages();
      return;
    }
    const { data, error } = await supabaseClient
      .from("packages")
      .select("id,title,destination,category,price_per_person,duration_days,description,itinerary,inclusions,exclusions,cover_image_url,available_dates,status,created_at")
      .eq("status", "approved")
      .order("created_at", { ascending: false });

    packagesLoaded = true;
    if (error) {
      packageGrid.replaceChildren(
        el("div", { className: "empty-state" }, [
          icon("cloud-off"),
          el("h3", { text: "Packages couldn't load" }),
          el("p", { text: "Please check your connection and refresh the page." }),
        ])
      );
      packageGrid.setAttribute("aria-busy", "false");
      resultsCount.textContent = "";
      refreshIcons();
      return;
    }
    packages = data || [];
    renderPackages();
  }

  pkgSearch.addEventListener("input", () => {
    filters.query = pkgSearch.value.trim();
    renderPackages();
  });
  pkgDuration.addEventListener("change", () => {
    filters.duration = pkgDuration.value;
    renderPackages();
  });
  pkgSort.addEventListener("change", () => {
    filters.sort = pkgSort.value;
    renderPackages();
  });
  categoryChips.addEventListener("click", (event) => {
    const chip = event.target.closest(".chip");
    if (!chip) return;
    setCategory(chip.dataset.category);
    renderPackages();
  });
  categoryChips.addEventListener("keydown", (event) => {
    if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") return;
    const chips = Array.from(categoryChips.querySelectorAll(".chip"));
    const index = chips.indexOf(document.activeElement);
    if (index < 0) return;
    const next = chips[(index + (event.key === "ArrowRight" ? 1 : chips.length - 1)) % chips.length];
    next.focus();
    setCategory(next.dataset.category);
    renderPackages();
  });

  packageGrid.addEventListener("click", (event) => {
    if (event.target.closest("#clearFilters")) {
      resetFilters();
      return;
    }
    const button = event.target.closest("[data-package-id]");
    if (button) openPackage(button.dataset.packageId);
  });

  function goToPackages() {
    $("packages").scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  }

  $("heroSearch").addEventListener("submit", (event) => {
    event.preventDefault();
    filters.query = $("heroQuery").value.trim();
    filters.duration = $("heroDuration").value;
    pkgSearch.value = filters.query;
    pkgDuration.value = filters.duration;
    setCategory($("heroCategory").value);
    renderPackages();
    goToPackages();
  });

  $("destinationList").addEventListener("click", (event) => {
    const card = event.target.closest("[data-query]");
    if (!card) return;
    filters.query = card.dataset.query;
    pkgSearch.value = filters.query;
    setCategory("all");
    renderPackages();
    goToPackages();
  });

  /* ------------------------------------------------------------------ */
  /* Package details dialog                                             */
  /* ------------------------------------------------------------------ */

  const dialog = $("packageDialog");

  function toList(text, stripHeading) {
    if (!text || typeof text !== "string") return [];
    return text
      .split(/\r?\n/)
      .map((line) => line.replace(/^[-•*]\s*/, "").trim())
      .filter((line) => line && line.toLowerCase() !== "none" && !(stripHeading && /^[a-z ]+:$/i.test(line)));
  }

  function dialogSection(title, items, iconName) {
    if (!items.length) return null;
    return el("div", { className: "dialog-section" }, [
      el("h3", { text: title }),
      el("ul", {}, items.map((item) => el("li", {}, [icon(iconName), el("span", { text: item })]))),
    ]);
  }

  function updateDialogCta() {
    const cta = $("dialogCta");
    if (currentSession) {
      cta.textContent = "View my bookings";
      cta.setAttribute("href", "#bookings");
    } else {
      cta.textContent = "Sign in to book";
      cta.setAttribute("href", "#login");
    }
  }

  function openPackage(id) {
    const pkg = packages.find((p) => String(p.id) === String(id));
    if (!pkg) return;

    $("dialogImage").src = imageFor(pkg);
    $("dialogCategory").textContent = pkg.category || "Journey";
    $("dialogTitle").textContent = pkg.title || "Himalayan journey";
    $("dialogDestination").replaceChildren(icon("map-pin"), document.createTextNode(pkg.destination || "Himachal Pradesh"));
    $("dialogDuration").textContent = durationLabel(pkg.duration_days);
    $("dialogPrice").textContent = priceLabel(pkg.price_per_person);
    $("dialogFooterPrice").textContent = priceLabel(pkg.price_per_person);
    $("dialogDescription").textContent = pkg.description || "";

    const dates = Array.isArray(pkg.available_dates)
      ? pkg.available_dates.map((d) => {
          const date = new Date(d);
          return isNaN(date) ? String(d) : date.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
        })
      : [];

    $("dialogSections").replaceChildren(
      ...[
        dialogSection("Itinerary", toList(pkg.itinerary), "footprints"),
        dialogSection("Inclusions", toList(pkg.inclusions, true), "check"),
        dialogSection("Exclusions", toList(pkg.exclusions, true), "x"),
        dialogSection("Available dates", dates, "calendar"),
      ].filter(Boolean)
    );

    updateDialogCta();
    refreshIcons();
    dialog.showModal();
  }

  $("dialogClose").addEventListener("click", () => dialog.close());
  $("dialogCta").addEventListener("click", () => dialog.close());
  dialog.addEventListener("click", (event) => {
    if (event.target === dialog) dialog.close();
  });

  /* ------------------------------------------------------------------ */
  /* Customer bookings                                                  */
  /* ------------------------------------------------------------------ */

  function pick(row, keys) {
    for (const key of keys) {
      if (row[key] !== undefined && row[key] !== null && row[key] !== "") return row[key];
    }
    return null;
  }

  function formatDate(value) {
    const date = new Date(value);
    return isNaN(date) ? String(value) : date.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
  }

  async function loadBookings() {
    const container = $("myBookings");
    if (!supabaseClient || !container) return;
    container.textContent = "Loading your bookings...";

    const { data, error } = await supabaseClient.from("bookings").select("*");

    if (error) {
      container.textContent = "We couldn't load your bookings right now. Please try again later.";
      return;
    }

    if (!data || !data.length) {
      container.replaceChildren(
        el("div", { className: "panel" }, [
          icon("compass"),
          el("div", {}, [
            el("h3", { text: "No bookings yet" }),
            el("p", { text: "Your next Himalayan story is waiting to be written." }),
          ]),
          el("a", { className: "btn btn-gold", href: "#packages" }, ["Explore packages"]),
        ])
      );
      refreshIcons();
      return;
    }

    container.replaceChildren(
      ...data.map((booking) => {
        const pkg = packages.find((p) => String(p.id) === String(booking.package_id));
        const title = (pkg && pkg.title) || pick(booking, ["package_title", "title"]) || "Himalayan Trails booking";
        const status = pick(booking, ["status", "booking_status"]);
        const travelDate = pick(booking, ["travel_date", "start_date", "trip_date", "date"]);
        const people = pick(booking, ["travellers", "travelers", "num_people", "number_of_people", "persons", "guests", "quantity"]);
        const amount = pick(booking, ["total_amount", "total_price", "amount", "total"]);
        const created = pick(booking, ["created_at"]);

        return el("article", { className: "booking-item" }, [
          el("div", { className: "booking-top" }, [
            el("h3", { text: title }),
            status ? el("span", { className: "booking-status", text: String(status) }) : null,
          ]),
          el("div", { className: "booking-meta" }, [
            travelDate ? el("span", {}, [icon("calendar"), formatDate(travelDate)]) : null,
            people ? el("span", {}, [icon("users"), String(people) + " traveller(s)"]) : null,
            amount ? el("span", {}, [icon("indian-rupee"), priceLabel(amount)]) : null,
            !travelDate && created ? el("span", {}, [icon("clock"), "Booked " + formatDate(created)]) : null,
          ]),
        ]);
      })
    );
    refreshIcons();
  }

  /* ------------------------------------------------------------------ */
  /* Mobile bottom navigation state                                     */
  /* ------------------------------------------------------------------ */

  const navLinks = Array.from(document.querySelectorAll(".bottom-nav a"));
  const sectionToNav = {
    home: "home",
    "why-us": "home",
    destinations: "packages",
    packages: "packages",
    stories: "packages",
    bookings: "bookings",
    login: "login",
    "partner-registration": "login",
  };

  function setActiveNav(key) {
    navLinks.forEach((link) => {
      if (link.dataset.nav === key) link.setAttribute("aria-current", "page");
      else link.removeAttribute("aria-current");
    });
  }

  if ("IntersectionObserver" in window) {
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) setActiveNav(sectionToNav[entry.target.id]);
        });
      },
      { rootMargin: "-45% 0px -50% 0px" }
    );
    Object.keys(sectionToNav).forEach((id) => {
      const section = $(id);
      if (section) observer.observe(section);
    });
  }

  /* ------------------------------------------------------------------ */
  /* Supabase wiring (existing behaviour preserved)                     */
  /* ------------------------------------------------------------------ */

  refreshIcons();

  if (!window.supabase) {
    showMessage("Supabase library could not load. Please refresh the page.");
    loadPackages();
  } else if (
    !SUPABASE_URL.startsWith("https://") ||
    !SUPABASE_KEY.startsWith("sb_publishable_")
  ) {
    showMessage("Please add your Supabase Publishable Key in the code.");
    loadPackages();
  } else {
    supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);

    loadPackages();

    // Check existing login
    supabaseClient.auth.getSession().then(({ data, error }) => {
      if (error) {
        showMessage(error.message);
        return;
      }
      setLoggedIn(data.session);
    });

    // Login and Signup
    authForm.addEventListener("submit", async function (event) {
      event.preventDefault();

      if (isBusy) return;

      const email = $("email").value.trim();
      const password = passwordInput.value;
      const fullName = fullNameInput.value.trim();

      if (!email || !password) {
        showMessage("Please enter your email and password.");
        return;
      }

      if (password.length < 6) {
        showMessage("Password must be at least 6 characters.");
        return;
      }

      if (isSignup && !fullName) {
        showMessage("Please enter your full name.");
        return;
      }

      isBusy = true;
      submitButton.disabled = true;
      submitButton.textContent = "Please wait...";

      try {
        if (isSignup) {
          const { data, error } = await supabaseClient.auth.signUp({
            email: email,
            password: password,
            options: {
              data: { full_name: fullName },
            },
          });

          if (error) throw error;

          if (data.session) {
            showMessage("Account created successfully!");
          } else {
            showMessage("Account created. Please check your email to confirm it.");
          }
        } else {
          const { error } = await supabaseClient.auth.signInWithPassword({
            email: email,
            password: password,
          });

          if (error) throw error;

          showMessage("Login successful!");
        }
      } catch (error) {
        showMessage(error.message || "Something went wrong. Please try again.");
      } finally {
        isBusy = false;
        submitButton.disabled = false;
        submitButton.textContent = isSignup ? "Create Account" : "Sign In";
      }
    });

    // Switch between Login and Signup
    switchButton.addEventListener("click", function () {
      setFormMode(!isSignup);
    });

    // Logout
    logoutButton.addEventListener("click", async function () {
      if (isBusy) return;

      isBusy = true;
      logoutButton.disabled = true;
      accountMessage.textContent = "Signing out...";

      try {
        const { error } = await supabaseClient.auth.signOut();

        if (error) throw error;

        accountMessage.textContent = "You have signed out.";
      } catch (error) {
        accountMessage.textContent = error.message || "Logout failed.";
      } finally {
        isBusy = false;
        logoutButton.disabled = false;
      }
    });

    // Partner Registration
    const partnerForm = $("partnerForm");
    const partnerMessage = $("partnerMessage");

    partnerForm.addEventListener("submit", async function (event) {
      event.preventDefault();

      partnerMessage.textContent = "Submitting registration...";

      try {
        const { data: userData, error: userError } = await supabaseClient.auth.getUser();

        if (userError || !userData.user) {
          partnerMessage.textContent = "Please sign in first.";
          return;
        }

        const { error } = await supabaseClient.from("partners").insert({
          user_id: userData.user.id,
          full_name: $("partnerFullName").value.trim(),
          business_name: $("partnerBusinessName").value.trim(),
          business_type: $("partnerBusinessType").value,
          state: $("partnerState").value.trim(),
          district: $("partnerDistrict").value.trim(),
          service: $("partnerService").value.trim(),
          service_region: $("partnerRegion").value.trim(),
          experience_years: Number($("partnerExperience").value),
          description: $("partnerDescription").value.trim(),
          status: "pending",
        });

        if (error) throw error;

        partnerMessage.textContent = "Registration submitted! Waiting for admin approval.";

        partnerForm.reset();
      } catch (error) {
        partnerMessage.textContent = error.message;
      }
    });

    // Keep the page updated when login state changes
    supabaseClient.auth.onAuthStateChange((event, session) => {
      setLoggedIn(session);
    });
  }
})();
