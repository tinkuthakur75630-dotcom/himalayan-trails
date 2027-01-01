// Supabase project details
  const SUPABASE_URL = "https://valxjvnawdilqvtsgrgp.supabase.co";
  const SUPABASE_KEY = "sb_publishable_uk20N937mubX04Y8FKVAGw_Nj0FhQ2s";

  const authForm = document.getElementById("authForm");
  const message = document.getElementById("message");
  const formTitle = document.getElementById("formTitle");
  const formIntro = document.getElementById("formIntro");
  const nameField = document.getElementById("nameField");
  const fullNameInput = document.getElementById("fullName");
  const submitButton = document.getElementById("submitButton");
  const switchButton = document.getElementById("switchButton");
  const switchText = document.getElementById("switchText");
  const authArea = document.getElementById("authArea");
  const accountArea = document.getElementById("accountArea");
  const userEmail = document.getElementById("userEmail");
  const logoutButton = document.getElementById("logoutButton");
  const accountMessage = document.getElementById("accountMessage");
  const forgotPasswordButton = document.getElementById("forgotPasswordButton");
  const forgotPasswordArea = document.getElementById("forgotPasswordArea");
  const switchArea = document.getElementById("switchArea");
  const passwordResetForm = document.getElementById("passwordResetForm");
  const passwordResetMessage = document.getElementById("passwordResetMessage");

  let isSignup = false;
  let supabaseClient = null;
  let isBusy = false;
  let isPartnerSubmitting = false;
  let hasActiveSession = false;
  let isPasswordRecovery = false;
  let currentPartnerId = null;
  let currentSavedTourUserId = null;
  let currentPartnerCanSubmit = false;
  let editingPartnerPackageId = null;
  let editingApprovedPackageId = null;

  function showMessage(text) {
    message.textContent = text;
  }

  function setFormMode(signupMode) {
    isSignup = signupMode;
    authForm.reset();
    showMessage("");

    nameField.classList.toggle("hidden", !isSignup);
    fullNameInput.required = isSignup;

    formTitle.textContent = isSignup ? "Create Your Account" : "Welcome Back";
    formIntro.textContent = isSignup
      ? "Join Himalayan Trails today."
      : "Sign in to your account.";

    submitButton.textContent = isSignup ? "Create Account" : "Sign In";
    switchText.textContent = isSignup
      ? "Already have an account?"
      : "Don't have an account?";

    switchButton.textContent = isSignup ? "Sign In" : "Create Account";
    if (forgotPasswordArea) forgotPasswordArea.classList.toggle("hidden", isSignup);
    if (passwordResetForm) passwordResetForm.classList.add("hidden");
    if (authForm) authForm.classList.remove("hidden");
    if (switchArea) switchArea.classList.remove("hidden");
    if (passwordResetMessage) passwordResetMessage.textContent = "";
  }

  let dashboardLoadToken = 0;

  let adminPartnerApprovalsRequest = 0;
  async function loadAdminPartnerApprovals() {
    const requestId = ++adminPartnerApprovalsRequest;
    const queue = document.getElementById("partnerApprovalQueue");
    const message = document.getElementById("partnerApprovalMessage");
    const count = document.getElementById("adminPendingPartnerCount");
    if (!queue || !message || !supabaseClient) return;

    message.textContent = "Loading partner applications…";
    queue.replaceChildren();

    try {
      const { data, error } = await supabaseClient
        .from("partners")
        .select("id, full_name, business_name, business_type, phone, state, district, service_region, services, description, experience_years, status, created_at")
        .order("created_at", { ascending: false });

      if (error) throw error;
      if (requestId !== adminPartnerApprovalsRequest) return;

      const applications = data || [];
      const pendingCount = applications.filter(item => item.status === "pending").length;
      if (count) count.textContent = String(pendingCount);
      message.textContent = applications.length
        ? `${applications.length} application(s) found · ${pendingCount} pending review.`
        : "No partner applications have been submitted yet.";

      if (!applications.length) {
        const empty = document.createElement("div");
        empty.className = "dashboard-empty compact";
        const heading = document.createElement("h4");
        heading.textContent = "No partner applications";
        const detail = document.createElement("p");
        detail.textContent = "New partner registrations will appear here for review.";
        empty.append(heading, detail);
        queue.append(empty);
        return;
      }

      applications.forEach(application => {
        const card = document.createElement("article");
        card.className = "partner-approval-card";

        const header = document.createElement("div");
        header.className = "partner-approval-card-header";
        const titleWrap = document.createElement("div");
        const title = document.createElement("h4");
        title.textContent = application.business_name || application.full_name || "Partner application";
        const subtitle = document.createElement("p");
        subtitle.textContent = application.full_name || "Name not provided";
        titleWrap.append(title, subtitle);

        const status = document.createElement("span");
        status.className = "approval-status";
        status.textContent = application.status || "unknown";
        header.append(titleWrap, status);

        const details = document.createElement("dl");
        details.className = "partner-approval-details";
        const fields = [
          ["Partner type", application.business_type],
          ["Phone", application.phone],
          ["Location", [application.district, application.state].filter(Boolean).join(", ")],
          ["Service region", application.service_region],
          ["Services", Array.isArray(application.services) ? application.services.join(", ") : ""],
          ["Experience", application.experience_years == null ? "" : `${application.experience_years} years`]
        ];
        fields.forEach(([label, value]) => {
          if (!value) return;
          const wrapper = document.createElement("div");
          const term = document.createElement("dt");
          term.textContent = label;
          const description = document.createElement("dd");
          description.textContent = String(value);
          wrapper.append(term, description);
          details.append(wrapper);
        });

        const description = document.createElement("p");
        description.className = "partner-approval-description";
        description.textContent = application.description || "No service description provided.";

        const actions = document.createElement("div");
        actions.className = "partner-approval-actions";
        if (application.status === "pending") {
          const approve = document.createElement("button");
          approve.type = "button";
          approve.className = "button button-dark";
          approve.textContent = "Approve partner";
          approve.addEventListener("click", () => reviewPartnerApplication(application.id, "approved", approve, reject));
          const reject = document.createElement("button");
          reject.type = "button";
          reject.className = "button button-outline";
          reject.textContent = "Reject";
          reject.addEventListener("click", () => reviewPartnerApplication(application.id, "rejected", approve, reject));
          actions.append(approve, reject);
        } else {
          const reviewed = document.createElement("p");
          reviewed.className = "dashboard-note";
          reviewed.textContent = "This application has already been reviewed.";
          actions.append(reviewed);
        }

        card.append(header, details, description, actions);
        queue.append(card);
      });
    } catch (error) {
      message.textContent = "Could not load partner applications. Admin access or database permissions may be missing.";
      const detail = document.createElement("p");
      detail.className = "dashboard-note";
      detail.textContent = error.message || "Please refresh and try again.";
      queue.append(detail);
      if (requestId !== adminPartnerApprovalsRequest) return;
      if (count) count.textContent = "—";
    }
  }


  let adminPackageEditRequestsToken=0;
  async function loadAdminPackageEditRequests() {
    const requestId=++adminPackageEditRequestsToken;
    const queue = document.getElementById("packageEditRequestQueue");
    const message = document.getElementById("packageEditRequestMessage");
    if (!queue || !message || !supabaseClient) return;
    message.textContent = "Loading partner change requests…";
    queue.replaceChildren();
    try {
      const { data: requests, error } = await supabaseClient
        .from("package_edit_requests")
        .select("id, package_id, partner_id, proposed_data, created_at, status")
        .eq("status", "pending")
        .order("created_at", { ascending: false });
      if (requestId!==adminPackageEditRequestsToken)return;
      if (error) throw error;
      if (!requests?.length) {
        message.textContent = "No package change requests are waiting for review.";
        const empty = document.createElement("div");
        empty.className = "dashboard-empty compact";
        const title = document.createElement("h4");
        title.textContent = "All caught up";
        empty.append(title);
        queue.append(empty);
        return;
      }
      const packageIds = [...new Set(requests.map((item) => item.package_id))];
      const partnerIds = [...new Set(requests.map((item) => item.partner_id))];
      const [{ data: packages, error: packagesError }, { data: partners, error: partnersError }] = await Promise.all([
        supabaseClient.from("packages").select("id, title, destination").in("id", packageIds),
        supabaseClient.from("partners").select("id, business_name, full_name").in("id", partnerIds)
      ]);
      if (requestId!==adminPackageEditRequestsToken)return;
      if (packagesError) throw packagesError;
      if (partnersError) throw partnersError;
      const packageMap = new Map((packages || []).map((item) => [item.id, item]));
      const partnerMap = new Map((partners || []).map((item) => [item.id, item]));
      message.textContent = requests.length + " package change request(s) awaiting review.";
      requests.forEach((request) => {
        const pkg = packageMap.get(request.package_id);
        const partner = partnerMap.get(request.partner_id);
        const card = document.createElement("article");
        card.className = "partner-approval-card";
        const heading = document.createElement("h4");
        heading.textContent = pkg?.title || "Package change request";
        const owner = document.createElement("p");
        owner.className = "dashboard-note";
        owner.textContent = "Partner: " + (partner?.business_name || partner?.full_name || "Partner account") +
          (pkg?.destination ? " · " + pkg.destination : "");
        const changes = document.createElement("dl");
        changes.className = "partner-approval-details";
        const labels = {
          title: "Package title", destination: "Destination", category: "Category",
          price_per_person: "Price per person", duration_days: "Duration (days)",
          description: "Description", itinerary: "Itinerary", inclusions: "Inclusions",
          exclusions: "Exclusions", cover_image_url: "Cover image URL"
        };
        Object.entries(request.proposed_data || {}).forEach(([key, value]) => {
          const wrap = document.createElement("div");
          const term = document.createElement("dt");
          term.textContent = labels[key] || key;
          const detail = document.createElement("dd");
          detail.textContent = value == null || value === "" ? "—" : String(value);
          wrap.append(term, detail);
          changes.append(wrap);
        });
        const actions = document.createElement("div");
        actions.className = "partner-approval-actions";
        const approve = document.createElement("button");
        approve.type = "button";
        approve.className = "button button-dark";
        approve.textContent = "Approve changes";
        const reject = document.createElement("button");
        reject.type = "button";
        reject.className = "button button-outline";
        reject.textContent = "Reject request";
        approve.addEventListener("click", () => reviewPackageEditRequest(request.id, "approved", approve, reject));
        reject.addEventListener("click", () => reviewPackageEditRequest(request.id, "rejected", approve, reject));
        actions.append(approve, reject);
        card.append(heading, owner, changes, actions);
        queue.append(card);
      });
    } catch (error) {
      if(requestId!==adminPackageEditRequestsToken)return;
      message.textContent = "Could not load package change requests. Check admin access and database permissions.";
      const detail = document.createElement("p");
      detail.className = "dashboard-note";
      detail.textContent = error.message || "Please refresh and try again.";
      queue.append(detail);
    }
  }

  async function reviewPackageEditRequest(requestId, newStatus, approveButton, rejectButton) {
    const message = document.getElementById("packageEditRequestMessage");
    if (!supabaseClient || !requestId || !["approved", "rejected"].includes(newStatus)) return;
    approveButton.disabled = true;
    rejectButton.disabled = true;
    const selected = newStatus === "approved" ? approveButton : rejectButton;
    selected.textContent = "Saving…";
    if (message) message.textContent = "Saving admin review securely…";
    try {
      const { error } = await supabaseClient.rpc("review_package_edit_request", {
        p_request_id: requestId,
        p_status: newStatus,
        p_review_note: newStatus === "rejected" ? "Changes not approved. Please contact admin for details." : null
      });
      if (error) throw error;
      if (message) message.textContent = newStatus === "approved"
        ? "Changes approved. The live package has been updated."
        : "Change request rejected. The live package remains unchanged.";
      await Promise.all([loadAdminPackageEditRequests(), loadAdminPackageApprovals(), loadPublicApprovedPackages()]);
    } catch (error) {
      if (message) message.textContent = error.message || "The change request could not be reviewed.";
      approveButton.disabled = false;
      rejectButton.disabled = false;
      selected.textContent = newStatus === "approved" ? "Approve changes" : "Reject request";
    }
  }

  let adminPackageApprovalsToken=0;
  async function loadAdminPackageApprovals() {
    const requestId=++adminPackageApprovalsToken;
    const queue = document.getElementById("packageApprovalQueue");
    const message = document.getElementById("packageApprovalMessage");
    if (!queue || !message || !supabaseClient) return;
    message.textContent = "Loading submitted packages…";
    queue.replaceChildren();
    try {
      const [{ data: packages, error: packageError }, { data: partners, error: partnerError }] = await Promise.all([
        supabaseClient.from("packages").select("id, partner_id, title, destination, category, price_per_person, duration_days, description, itinerary, inclusions, exclusions, cover_image_url, status, created_at").order("created_at", { ascending: false }),
        supabaseClient.from("partners").select("id, full_name, business_name")
      ]);
      if(requestId!==adminPackageApprovalsToken)return;
      if (packageError) throw packageError;
      if (partnerError) throw partnerError;
      const partnerMap = new Map((partners || []).map((partner) => [partner.id, partner]));
      const pending = (packages || []).filter((item) => item.status === "pending");
      message.textContent = pending.length ? `${pending.length} package(s) waiting for review.` : "No packages are waiting for review.";
      if (!pending.length) {
        const empty = document.createElement("div");
        empty.className = "dashboard-empty compact";
        const heading = document.createElement("h4");
        heading.textContent = "No pending packages";
        empty.append(heading);
        queue.append(empty);
        return;
      }
      pending.forEach((item) => {
        const partner = partnerMap.get(item.partner_id);
        const card = document.createElement("article");
        card.className = "partner-approval-card";
        const heading = document.createElement("h4");
        heading.textContent = item.title;
        const detail = document.createElement("p");
        detail.textContent = `${item.destination} · ${item.category} · ₹${Number(item.price_per_person).toLocaleString("en-IN")} per person · ${item.duration_days} day(s)`;
        const owner = document.createElement("p");
        owner.className = "dashboard-note";
        owner.textContent = `Partner: ${partner?.business_name || partner?.full_name || "Partner account"}`;
        const description = document.createElement("p");
        description.className = "package-short-description";
        description.textContent = item.description;
        const actions = document.createElement("div");
        actions.className = "partner-approval-actions";
        const approve = document.createElement("button");
        approve.type = "button";
        approve.className = "button button-dark";
        approve.textContent = "Approve package";
        const reject = document.createElement("button");
        reject.type = "button";
        reject.className = "button button-outline";
        reject.textContent = "Reject";
        approve.addEventListener("click", () => reviewPackage(item.id, "approved", approve, reject));
        reject.addEventListener("click", () => reviewPackage(item.id, "rejected", approve, reject));
        actions.append(approve, reject);
        card.append(heading, detail, owner, description, actions);
        queue.append(card);
      });
    } catch (error) {
      if(requestId!==adminPackageApprovalsToken)return;
      message.textContent = "Could not load package approvals. Check Admin access and database permissions.";
      const detail = document.createElement("p");
      detail.className = "dashboard-note";
      detail.textContent = error.message || "Please refresh and try again.";
      queue.append(detail);
    }
  }

  async function reviewPackage(packageId, newStatus, approveButton, rejectButton) {
    const message = document.getElementById("packageApprovalMessage");
    if (!supabaseClient || !packageId || !["approved", "rejected"].includes(newStatus)) return;
    const actionButton = newStatus === "approved" ? approveButton : rejectButton;
    if (approveButton?.disabled || rejectButton?.disabled) return;
    const label = actionButton.textContent;
    approveButton.disabled = true;
    rejectButton.disabled = true;
    actionButton.textContent = "Saving…";
    try {
      const { data: userData, error: userError } = await supabaseClient.auth.getUser();
      if (userError || !userData.user) throw userError || new Error("Please sign in again.");
      const { error } = await supabaseClient.from("packages").update({ status: newStatus }).eq("id", packageId);
      if (error) throw error;
      if (message) message.textContent = newStatus === "approved" ? "Package approved and now eligible to appear publicly." : "Package rejected.";
      await loadAdminPackageApprovals();
    } catch (error) {
      if (message) message.textContent = error.message || "Package review could not be saved.";
      approveButton.disabled = false;
      rejectButton.disabled = false;
      actionButton.textContent = label;
    }
  }

  async function reviewPartnerApplication(partnerId, newStatus, approveButton, rejectButton) {
    const message = document.getElementById("partnerApprovalMessage");
    if (!supabaseClient || !partnerId || !["approved", "rejected"].includes(newStatus)) return;

    const actionButtons = [approveButton, rejectButton].filter(Boolean);
    const originalLabels = actionButtons.map(button => button.textContent);
    if (actionButtons.some(button => button.disabled)) return;
    actionButtons.forEach(button => { button.disabled = true; });
    const actionButton = newStatus === "approved" ? approveButton : rejectButton;
    if (actionButton) actionButton.textContent = "Saving…";
    if (message) message.textContent = "Saving review decision securely…";

    try {
      const { error } = await supabaseClient.rpc("review_partner_application", {
        p_partner_id: partnerId,
        p_status: newStatus
      });
      if (error) throw error;

      if (message) {
        message.textContent = newStatus === "approved"
          ? "Partner approved. The account now has Partner access."
          : "Application rejected. The account remains a customer.";
      }
      await loadAdminPartnerApprovals();
    } catch (error) {
      if (message) message.textContent = error.message || "The review could not be saved.";
      actionButtons.forEach((button, index) => {
        button.disabled = false;
        button.textContent = originalLabels[index];
      });
    }
  }



  let publicPackageDetailRequest = 0;
  let bookingPageRequest = 0;

  async function loadPublicPackageDetails(packageId) {
    const requestId = ++publicPackageDetailRequest;
    const content = document.getElementById("packageDetailContent");
    if (!content || !packageId) return;
    content.replaceChildren();
    if (!supabaseClient) {
      const message = document.createElement("p");
      message.className = "package-detail-error";
      message.textContent = "Journey details are temporarily unavailable. Please try again later.";
      content.append(message);
      return;
    }
    const loading = document.createElement("p");
    loading.className = "package-detail-loading";
    loading.textContent = "Loading journey details…";
    content.append(loading);
    try {
      const { data: item, error } = await supabaseClient
        .from("packages")
        .select("id, partner_id, title, destination, category, price_per_person, duration_days, description, itinerary, inclusions, exclusions, cover_image_url")
        .eq("id", packageId)
        .eq("status", "approved")
        .maybeSingle();
      if (requestId !== publicPackageDetailRequest) return;
      if (error) throw error;
      if (!item) throw new Error("This journey is unavailable or is no longer published.");

      let partnerLabel = "";
      if (item.partner_id) {
        const { data: partner } = await supabaseClient.from("partners")
          .select("business_name, full_name").eq("id", item.partner_id).maybeSingle();
        if (requestId !== publicPackageDetailRequest) return;
        partnerLabel = partner?.business_name || partner?.full_name || "";
      }

      content.replaceChildren();
      const image = document.createElement("img");
      image.className = "package-detail-hero-image";
      image.src = item.cover_image_url && /^https?:\/\//i.test(item.cover_image_url)
        ? item.cover_image_url
        : "https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?auto=format&fit=crop&w=1600&q=85";
      image.alt = item.title || "Himalayan journey";
      image.loading = "eager";
      image.addEventListener("error", () => {
        image.remove();
      }, { once: true });

      const intro = document.createElement("div");
      intro.className = "package-detail-intro";
      const eyebrow = document.createElement("p");
      eyebrow.className = "eyebrow";
      eyebrow.textContent = item.category || "HIMALAYAN EXPERIENCE";
      const heading = document.createElement("h1");
      heading.textContent = item.title || "Himalayan journey";
      const destination = document.createElement("p");
      destination.className = "package-detail-destination";
      destination.textContent = "⌖ " + (item.destination || "Himalayas");
      const summary = document.createElement("p");
      summary.className = "package-detail-summary";
      summary.textContent = item.description || "Explore this journey with Himalayan Trails.";

      const meta = document.createElement("div");
      meta.className = "package-detail-meta";
      [["Duration", item.duration_days ? String(item.duration_days) + " day(s)" : "To be confirmed"],
       ["Starting price", item.price_per_person != null ? "₹" + Number(item.price_per_person).toLocaleString("en-IN") + " / person" : "Price to be confirmed"]]
        .forEach(([label, value]) => {
          const chip = document.createElement("span");
          const small = document.createElement("small");
          small.textContent = label;
          const strong = document.createElement("strong");
          strong.textContent = value;
          chip.append(small, strong);
          meta.append(chip);
        });
      intro.append(eyebrow, heading, destination, summary, meta);
      if (partnerLabel) {
        const partner = document.createElement("p");
        partner.className = "package-detail-partner";
        partner.textContent = "Offered by " + partnerLabel;
        intro.append(partner);
      }

      const information = document.createElement("div");
      information.className = "package-detail-information";
      const addInfo = (label, value, extraClass) => {
        if (!value || !String(value).trim()) return;
        const panel = document.createElement("section");
        panel.className = "package-detail-panel" + (extraClass ? " " + extraClass : "");
        const title = document.createElement("h2");
        title.textContent = label;
        const body = document.createElement("p");
        body.textContent = String(value);
        body.style.whiteSpace = "pre-line";
        panel.append(title, body);
        information.append(panel);
      };
      addInfo("Your itinerary", item.itinerary);
      addInfo("What's included", item.inclusions);
      addInfo("What's not included", item.exclusions);

      const notes = document.createElement("section");
      notes.className = "package-detail-panel package-detail-notes";
      const notesTitle = document.createElement("h2");
      notesTitle.textContent = "Before you enquire";
      const notesList = document.createElement("ul");
      [
        "Available travel dates and slot confirmation must be checked with the travel partner.",
        "Cancellation and refund terms should be confirmed with the partner before you proceed.",
        "Any pickup or customisation, including Shimla pickup, may involve an additional charge. Confirm the amount before booking."
      ].forEach((value) => {
        const li = document.createElement("li");
        li.textContent = value;
        notesList.append(li);
      });
      notes.append(notesTitle, notesList);
      information.append(notes);

      const actions = document.createElement("div");
      actions.className = "package-detail-actions";
      const enquire = document.createElement("a");
      enquire.className = "button button-gold package-detail-action";
      enquire.href = "#/booking/" + encodeURIComponent(item.id);
      enquire.textContent = "Plan this journey";
      const more = document.createElement("a");
      more.className = "button button-outline package-detail-secondary";
      more.href = "#/explore";
      more.textContent = "Explore more packages";
      actions.append(enquire, more);

      const transparency = document.createElement("p");
      transparency.className = "package-detail-transparency";
      transparency.textContent = "An enquiry is not a confirmed booking. No payment is collected from this page.";
      content.append(image, intro, information, actions, transparency);
    } catch (error) {
      if (requestId !== publicPackageDetailRequest) return;
      content.replaceChildren();
      const message = document.createElement("p");
      message.className = "package-detail-error";
      message.textContent = error.message || "Could not load this journey. Please try again.";
      const back = document.createElement("a");
      back.href = "#/explore";
      back.textContent = "Back to journeys";
      content.append(message, back);
    }
  }
  window.HimalayanTrailsLoadPackageDetails = loadPublicPackageDetails;

  async function loadBookingPage(packageId) {
    const requestId = ++bookingPageRequest;
    const summary = document.getElementById("bookingPackageSummary");
    const form = document.getElementById("bookingEnquiryForm");
    const status = document.getElementById("bookingEnquiryStatus");
    if (!summary || !form || !packageId) return;
    form.hidden = false;
    form.dataset.packageId = "";
    if (status) status.textContent = "";
    if (!supabaseClient) {
      summary.textContent = "Package details are temporarily unavailable. Please try again later.";
      form.hidden = true;
      return;
    }
    const travelDateField = document.getElementById("bookingTravelDate");
    if (travelDateField) {
      const today = new Date();
      const localToday = String(today.getFullYear()) + "-" + String(today.getMonth() + 1).padStart(2, "0") + "-" + String(today.getDate()).padStart(2, "0");
      travelDateField.min = localToday;
    }
    summary.textContent = "Loading package…";
    try {
      const { data: item, error } = await supabaseClient.from("packages")
        .select("id,title,destination,category,price_per_person,duration_days,cover_image_url")
        .eq("id", packageId).eq("status", "approved").maybeSingle();
      if (requestId !== bookingPageRequest) return;
      if (error) throw error;
      if (!item) throw new Error("This package is unavailable.");
      summary.replaceChildren();
      const image = document.createElement("img");
      image.className = "booking-summary-image";
      if (item.cover_image_url && /^https?:\/\//i.test(item.cover_image_url)) image.src = item.cover_image_url;
      image.alt = item.title || "Selected package";
      const title = document.createElement("h2"); title.textContent = item.title || "Himalayan journey";
      const place = document.createElement("p"); place.textContent = item.destination || "Himalayas";
      const meta = document.createElement("p"); meta.className = "booking-summary-meta";
      meta.textContent = (item.duration_days ? item.duration_days + " day(s)" : "Duration to be confirmed") + " · " +
        (item.price_per_person != null ? "From ₹" + Number(item.price_per_person).toLocaleString("en-IN") + " per person" : "Price to be confirmed");
      summary.append(image,title,place,meta);
      form.dataset.packageId = item.id;
      const date = document.getElementById("bookingTravelDate");
      if (date) {
        const now = new Date();
        date.min = new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0,10);
      }
      // Booking is intentionally a trip-planning preview, not an account or contact-registration form.
      form.onsubmit = (event) => {
        event.preventDefault();
        if (status) status.textContent = "Your trip preferences are ready for review. This is a planning preview only; no booking request has been sent or saved.";
      };
    } catch (error) {
      if (requestId !== bookingPageRequest) return;
      summary.textContent = error.message || "Could not load this package.";
      form.hidden = true;
    }
  }
  window.HimalayanTrailsLoadBookingPage = loadBookingPage;

  // Saved tours are kept locally per signed-in customer (or as a guest on this device).
  function savedToursStorageKey(userId) {
    return userId ? "ht_saved_tours_" + userId : "ht_saved_tours_guest";
  }
  function readSavedTourIds(userId) {
    try {
      const parsed = JSON.parse(localStorage.getItem(savedToursStorageKey(userId)) || "[]");
      return Array.isArray(parsed) ? [...new Set(parsed.filter((id) => typeof id === "string" && id))] : [];
    } catch (_) { return []; }
  }
  function writeSavedTourIds(userId, ids) {
    try { localStorage.setItem(savedToursStorageKey(userId), JSON.stringify([...new Set(ids)])); return true; }
    catch (_) { return false; }
  }
  function migrateGuestSavedTours(userId) {
    if (!userId) return;
    const guestIds = readSavedTourIds(null);
    if (!guestIds.length) return;
    writeSavedTourIds(userId, [...readSavedTourIds(userId), ...guestIds]);
    try { localStorage.removeItem(savedToursStorageKey(null)); } catch (_) {}
  }
  let customerSavedToursRequest = 0;
  async function renderCustomerSavedTours(userId) {
    const requestId = ++customerSavedToursRequest;
    const list = document.getElementById("customerSavedToursList");
    const count = document.getElementById("savedTourCount");
    if (!list) return;
    const ids = readSavedTourIds(userId);
    if (count) count.textContent = String(ids.length);
    list.replaceChildren();
    if (!ids.length) {
      const empty = document.createElement("div");
      empty.className = "dashboard-empty compact";
      const title = document.createElement("h4"); title.textContent = "No saved tours yet";
      const copy = document.createElement("p"); copy.textContent = "Tap Save on any experience to keep it in your shortlist on this device.";
      const link = document.createElement("a"); link.className = "dashboard-text-link"; link.href = "#/explore"; link.textContent = "Browse tours ↗";
      empty.append(title, copy, link); list.append(empty); return;
    }
    if (!supabaseClient) {
      const unavailable = document.createElement("p"); unavailable.className = "dashboard-note"; unavailable.textContent = "Saved tour details are temporarily unavailable. Your shortlist is still stored on this device."; list.append(unavailable); return;
    }
    const loading = document.createElement("p"); loading.className = "dashboard-note"; loading.textContent = "Loading your saved tours…"; list.append(loading);
    try {
      const { data, error } = await supabaseClient.from("packages")
        .select("id,title,destination,category,price_per_person,duration_days,cover_image_url")
        .in("id", ids).eq("status", "approved");
      if (error) throw error;
      if (requestId !== customerSavedToursRequest) return;
      list.replaceChildren();
      const packages = data || [];
      if (!packages.length) {
        const empty = document.createElement("div"); empty.className = "dashboard-empty compact";
        empty.textContent = "Your saved tours are no longer available. Explore current experiences to save new ones.";
        list.append(empty); if (count) count.textContent = "0"; writeSavedTourIds(userId, []); return;
      }
      packages.forEach((item) => {
        const card = document.createElement("article"); card.className = "saved-tour-card";
        const title = document.createElement("strong"); title.textContent = item.title || "Himalayan journey";
        const meta = document.createElement("p"); meta.textContent = (item.destination || "Himalayas") + " · " + (item.duration_days || "—") + " day(s) · ₹" + Number(item.price_per_person || 0).toLocaleString("en-IN") + " per person";
        const actions = document.createElement("div"); actions.className = "saved-tour-actions";
        const view = document.createElement("a"); view.className = "button button-outline"; view.href = "#/package/" + encodeURIComponent(item.id); view.textContent = "View tour";
        const remove = document.createElement("button"); remove.type = "button"; remove.className = "button button-outline"; remove.textContent = "Remove";
        remove.addEventListener("click", () => {
          writeSavedTourIds(userId, readSavedTourIds(userId).filter((id) => id !== item.id));
          renderCustomerSavedTours(userId);
          updatePublicSaveButtons(userId);
        });
        actions.append(view, remove); card.append(title, meta, actions); list.append(card);
      });
    } catch (_) {
      if (requestId !== customerSavedToursRequest) return;
      list.replaceChildren();
      const error = document.createElement("p"); error.className = "dashboard-note"; error.textContent = "Your saved tours could not be loaded. Please try again later."; list.append(error);
    }
  }
  function updatePublicSaveButtons(userId) {
    const ids = new Set(readSavedTourIds(userId));
    document.querySelectorAll("[data-save-tour-id]").forEach((button) => {
      const saved = ids.has(button.dataset.saveTourId);
      button.textContent = saved ? "♥ Saved" : "♡ Save";
      button.setAttribute("aria-pressed", String(saved));
    });
  }

  async function loadPublicApprovedPackages() {
    const section = document.getElementById("livePackageSection");
    const grid = document.getElementById("livePackageGrid");
    if (!section || !grid || !supabaseClient) return;
    try {
      const { data, error } = await supabaseClient
        .from("packages")
        .select("id, title, destination, category, price_per_person, duration_days, cover_image_url")
        .eq("status", "approved")
        .order("created_at", { ascending: false });
      if (error) throw error;
      grid.replaceChildren();
      if (!data || data.length === 0) {
        section.hidden = !["home", "explore"].includes(document.body.dataset.route);
        const message = document.getElementById("packageResultsMessage");
        if (message) message.textContent = "No approved packages are available yet. Please check back soon.";
        return;
      }
      data.forEach((item) => {
        const card = document.createElement("article");
        card.className = "experience-card partner-live-card";
        const categoryKey = String(item.category || "").toLowerCase().replace(/[_-]+/g, " ");
        card.dataset.destination = String(item.destination || "").toLowerCase();
        card.dataset.price = String(Number(item.price_per_person || 0));
        card.dataset.duration = String(Number(item.duration_days || 0));
        card.dataset.category = /trek/.test(categoryKey) ? "trekking"
          : /(yatra|pilgrim|devotional|religious)/.test(categoryKey) ? "devotional"
          : /camp/.test(categoryKey) ? "camping"
          : /adventure/.test(categoryKey) ? "adventure"
          : /custom/.test(categoryKey) ? "custom"
          : categoryKey.trim();

        const photo = document.createElement("div");
        photo.className = "experience-photo";
        const img = document.createElement("img");
        img.src = item.cover_image_url && /^https?:\/\//i.test(item.cover_image_url)
          ? item.cover_image_url
          : "https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?auto=format&fit=crop&w=1000&q=85";
        img.alt = item.title || "Himalayan journey";
        img.loading = "lazy";
        const tag = document.createElement("span");
        tag.textContent = item.category || "HIMALAYAN JOURNEY";
        photo.append(img, tag);

        const info = document.createElement("div");
        info.className = "experience-info";
        const title = document.createElement("h3");
        title.textContent = item.title || "Himalayan journey";
        const meta = document.createElement("p");
        meta.className = "partner-package-public-meta";
        meta.textContent = `${item.destination || "Himalayas"} · ${item.duration_days || "—"} day(s) · ₹${Number(item.price_per_person || 0).toLocaleString("en-IN")} per person`;

        const actions = document.createElement("div");
        actions.className = "experience-card-actions";
        const detailsLink = document.createElement("a");
        detailsLink.className = "button button-outline package-details-link";
        detailsLink.href = "#/package/" + encodeURIComponent(item.id);
        detailsLink.textContent = "View Details";
        const saveButton = document.createElement("button");
        saveButton.type = "button";
        saveButton.className = "button button-outline save-tour-button";
        saveButton.dataset.saveTourId = item.id;
        const isSaved = readSavedTourIds(currentSavedTourUserId).includes(item.id);
        saveButton.textContent = isSaved ? "♥ Saved" : "♡ Save";
        saveButton.setAttribute("aria-pressed", String(isSaved));
        saveButton.setAttribute("aria-label", (isSaved ? "Remove " : "Save ") + (item.title || "tour"));
        saveButton.addEventListener("click", () => {
          const activeUserId = currentSavedTourUserId;
          const existingIds = readSavedTourIds(activeUserId);
          const nextIds = existingIds.includes(item.id)
            ? existingIds.filter((id) => id !== item.id)
            : [...existingIds, item.id];
          if (!writeSavedTourIds(activeUserId, nextIds)) {
            saveButton.textContent = "Try again";
            return;
          }
          updatePublicSaveButtons(activeUserId);
          if (activeUserId) renderCustomerSavedTours(activeUserId);
        });
        actions.append(detailsLink, saveButton);
        info.append(title, meta, actions);
        card.append(photo, info);
        grid.append(card);
      });
      section.hidden = !["home", "explore"].includes(document.body.dataset.route);
      window.dispatchEvent(new Event("himalayan:packages-loaded"));
    } catch (error) {
      console.warn("Approved partner packages could not be loaded.", error);
      section.hidden = !["home", "explore"].includes(document.body.dataset.route);
      grid.replaceChildren();
      const message = document.createElement("p");
      message.className = "dashboard-note";
      message.textContent = "Approved journeys are temporarily unavailable. Please try again later.";
      grid.append(message);
    }
  }

  let partnerBookingsRequest = 0;
  async function loadPartnerBookings(partnerId) {
    const requestId = ++partnerBookingsRequest;
    const list = document.getElementById("partnerBookingsList");
    const message = document.getElementById("partnerBookingsMessage");
    if (!list || !message || !supabaseClient || !partnerId) return;

    message.textContent = "Loading your booking requests…";
    list.replaceChildren();
    const loading = document.createElement("p");
    loading.textContent = "Loading bookings…";
    list.append(loading);

    try {
      const { data, error } = await supabaseClient
        .from("bookings")
        .select("id, travel_date, traveller_count, customer_notes, status, total_amount, payment_status, created_at, packages!inner(title, destination, partner_id)")
        .eq("packages.partner_id", partnerId)
        .order("travel_date", { ascending: true });
      if (error) throw error;
      if (requestId !== partnerBookingsRequest) return;

      const bookings = data || [];
      const newBookingCount = document.getElementById("partnerNewBookingCount");
      if (newBookingCount) newBookingCount.textContent = String(bookings.filter((item) => item.status === "requested").length);
      list.replaceChildren();
      message.textContent = bookings.length
        ? `${bookings.length} booking request(s) found for your packages.`
        : "No booking requests yet. New requests for your approved packages will appear here.";

      if (!bookings.length) {
        const empty = document.createElement("div");
        empty.className = "dashboard-empty compact";
        const heading = document.createElement("h4");
        heading.textContent = "No bookings yet";
        const detail = document.createElement("p");
        detail.textContent = "When a traveller submits a booking request for one of your packages, it will appear here.";
        empty.append(heading, detail);
        list.append(empty);
        return;
      }

      bookings.forEach((booking) => {
        const card = document.createElement("article");
        card.className = "partner-booking-item";
        const packageInfo = Array.isArray(booking.packages) ? booking.packages[0] : booking.packages;
        const heading = document.createElement("strong");
        heading.textContent = packageInfo?.title || "Tour booking";
        const destination = document.createElement("p");
        destination.textContent = packageInfo?.destination || "Destination not available";
        const details = document.createElement("p");
        const travelDate = booking.travel_date
          ? new Date(booking.travel_date + "T00:00:00").toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })
          : "Date not selected";
        details.textContent = `Travel date: ${travelDate} · Travellers: ${booking.traveller_count} · Total: ₹${Number(booking.total_amount || 0).toLocaleString("en-IN")}`;
        const status = document.createElement("span");
        status.className = "package-status";
        status.textContent = `Booking: ${String(booking.status || "requested").replaceAll("_", " ")} · Payment: ${String(booking.payment_status || "unpaid").replaceAll("_", " ")}`;
        const reference = document.createElement("small");
        reference.textContent = `Request ID: ${booking.id.slice(0, 8).toUpperCase()}`;
        card.append(heading, destination, details, status, reference);
        if (booking.customer_notes) {
          const notes = document.createElement("p");
          notes.textContent = "Traveller note: " + booking.customer_notes;
          card.append(notes);
        }
        list.append(card);
      });
    } catch (error) {
      if (requestId !== partnerBookingsRequest) return;
      list.replaceChildren();
      message.textContent = "Could not load your bookings.";
      const detail = document.createElement("p");
      detail.textContent = error.message || "Please try refreshing the booking list.";
      list.append(detail);
    }
  }

  let partnerPackagesRequest = 0;
  async function loadPartnerPackages(partnerId) {
    const requestId = ++partnerPackagesRequest;
    const list = document.getElementById("partnerPackageList");
    if (!list || !supabaseClient || !partnerId) return;
    list.replaceChildren();
    const loading = document.createElement("p");
    loading.textContent = "Loading your packages…";
    list.append(loading);

    try {
      const { data, error } = await supabaseClient
        .from("packages")
        .select("id, title, destination, category, price_per_person, duration_days, description, itinerary, inclusions, exclusions, cover_image_url, status, created_at")
        .eq("partner_id", partnerId)
        .order("created_at", { ascending: false });
      if (error) throw error;
      if (requestId !== partnerPackagesRequest) return;
      const packageIds = (data || []).map((item) => item.id);
      const activePackageCount = document.getElementById("partnerActivePackageCount");
      if (activePackageCount) activePackageCount.textContent = String((data || []).filter((item) => item.status === "approved").length);
      let editRequests = [];
      if (packageIds.length) {
        const { data: requestData, error: requestError } = await supabaseClient
          .from("package_edit_requests")
          .select("id, package_id, proposed_data, status, review_note, created_at")
          .in("package_id", packageIds)
          .order("created_at", { ascending: false });
        if (requestError) throw requestError;
        if (requestId !== partnerPackagesRequest) return;
        editRequests = requestData || [];
      }
      const latestRequestByPackage = new Map();
      editRequests.forEach((request) => {
        if (!latestRequestByPackage.has(request.package_id)) latestRequestByPackage.set(request.package_id, request);
      });
      list.replaceChildren();
      if (!data || data.length === 0) {
        const empty = document.createElement("p");
        empty.textContent = "You have not submitted any packages yet.";
        list.append(empty);
        return;
      }
      data.forEach((item) => {
        const card = document.createElement("div");
        card.className = "partner-package-item";
        const heading = document.createElement("strong");
        heading.textContent = item.title;
        const meta = document.createElement("p");
        meta.textContent = `${item.destination} · ${item.category} · ₹${Number(item.price_per_person).toLocaleString("en-IN")} per person · ${item.duration_days} day(s)`;
        const status = document.createElement("span");
        status.className = "package-status";
        status.textContent = item.status === "approved" ? "Approved · live on website" : item.status === "rejected" ? "Rejected · contact admin for review" : "Pending admin approval";
        card.append(heading, meta, status);
        if (item.status === "pending") {
          const edit = document.createElement("button");
          edit.type = "button";
          edit.className = "button button-outline";
          edit.textContent = "Edit pending package";
          edit.addEventListener("click", () => {
            editingPartnerPackageId = item.id;
            document.getElementById("packageTitle").value = item.title || "";
            document.getElementById("packageDestination").value = item.destination || "";
            document.getElementById("packageCategory").value = item.category || "";
            document.getElementById("packagePrice").value = item.price_per_person ?? "";
            document.getElementById("packageDuration").value = item.duration_days ?? "";
            document.getElementById("packageDescription").value = item.description || "";
            document.getElementById("packageItinerary").value = item.itinerary || "";
            document.getElementById("packageInclusions").value = item.inclusions || "";
            document.getElementById("packageExclusions").value = item.exclusions || "";
            document.getElementById("packageCoverImage").value = item.cover_image_url || "";
            const submit = document.getElementById("submitPackageButton");
            const cancel = document.getElementById("cancelPackageEditButton");
            const note = document.getElementById("partnerPackageMessage");
            if (submit) submit.textContent = "Save package changes";
            if (cancel) cancel.hidden = false;
            if (note) note.textContent = "Editing a pending package. It remains pending until admin approval.";
            const editor = document.getElementById("partnerPackageEditor");
            if (editor) { editor.open = true; editor.querySelector("summary").firstChild.textContent = "✎ Edit package"; }
            document.getElementById("partnerPackageForm")?.scrollIntoView({ behavior: "smooth", block: "start" });
          });
          card.append(edit);
        } else if (item.status === "approved") {
          const latestRequest = latestRequestByPackage.get(item.id);
          if (latestRequest?.status === "pending") {
            const pendingNote = document.createElement("p");
            pendingNote.className = "dashboard-note";
            pendingNote.textContent = "Change request pending admin review. Your live package has not been changed.";
            card.append(pendingNote);
          } else if (latestRequest?.status === "rejected") {
            const rejectedNote = document.createElement("p");
            rejectedNote.className = "dashboard-note";
            rejectedNote.textContent = "Latest change request was not approved." + (latestRequest.review_note ? " Admin note: " + latestRequest.review_note : "");
            card.append(rejectedNote);
          }
          const details = document.createElement("div");
          details.className = "partner-package-details";
          details.hidden = true;
          const detailFields = [
            ["Description", item.description],
            ["Itinerary", item.itinerary],
            ["Inclusions", item.inclusions],
            ["Exclusions", item.exclusions]
          ];
          detailFields.forEach(([label, value]) => {
            if (!value) return;
            const paragraph = document.createElement("p");
            paragraph.textContent = label + ": " + value;
            details.append(paragraph);
          });
          const view = document.createElement("button");
          view.type = "button";
          view.className = "button button-outline";
          view.textContent = "View package details";
          view.addEventListener("click", () => {
            details.hidden = !details.hidden;
            view.textContent = details.hidden ? "View package details" : "Hide package details";
          });
          card.append(view, details);
          if (latestRequest?.status !== "pending") {
            const request = document.createElement("button");
            request.type = "button";
            request.className = "button button-dark";
            request.textContent = "Request changes";
            request.addEventListener("click", () => {
              editingPartnerPackageId = null;
              editingApprovedPackageId = item.id;
              document.getElementById("packageTitle").value = item.title || "";
              document.getElementById("packageDestination").value = item.destination || "";
              document.getElementById("packageCategory").value = item.category || "";
              document.getElementById("packagePrice").value = item.price_per_person ?? "";
              document.getElementById("packageDuration").value = item.duration_days ?? "";
              document.getElementById("packageDescription").value = item.description || "";
              document.getElementById("packageItinerary").value = item.itinerary || "";
              document.getElementById("packageInclusions").value = item.inclusions || "";
              document.getElementById("packageExclusions").value = item.exclusions || "";
              document.getElementById("packageCoverImage").value = item.cover_image_url || "";
              const submit = document.getElementById("submitPackageButton");
              const cancel = document.getElementById("cancelPackageEditButton");
              const note = document.getElementById("partnerPackageMessage");
              if (submit) submit.textContent = "Submit edit request";
              if (cancel) cancel.hidden = false;
              if (note) note.textContent = "Your live package will remain unchanged until an admin approves this request.";
              document.getElementById("partnerPackageForm")?.scrollIntoView({ behavior: "smooth", block: "start" });
            });
            card.append(request);
          }
        }
        list.append(card);
      });
    } catch (error) {
      if (requestId !== partnerPackagesRequest) return;
      list.replaceChildren();
      const detail = document.createElement("p");
      detail.textContent = error.message || "Could not load your packages. Please refresh and try again.";
      list.append(detail);
    }
  }

  const partnerPackageForm = document.getElementById("partnerPackageForm");
  if (partnerPackageForm) {
    const cancelEdit = document.getElementById("cancelPackageEditButton");
    if (cancelEdit) cancelEdit.addEventListener("click", () => {
      resetPartnerPackageEditor();
      const note = document.getElementById("partnerPackageMessage");
      if (note) note.textContent = "Package editing cancelled.";
    });
    partnerPackageForm.addEventListener("submit", async (event) => {
      event.preventDefault();
      const message = document.getElementById("partnerPackageMessage");
      const button = document.getElementById("submitPackageButton");
      if (!supabaseClient || !currentPartnerId || !currentPartnerCanSubmit) {
        if (message) message.textContent = "Only an approved, signed-in partner can manage packages.";
        return;
      }
      if (partnerPackageForm.dataset.submitting === "true") return;
      partnerPackageForm.dataset.submitting = "true";
      if (button) { button.disabled = true; button.textContent = editingPartnerPackageId ? "Saving changes…" : "Submitting…"; }
      if (message) message.textContent = "Saving package securely…";
      try {
        const { data: userData, error: userError } = await supabaseClient.auth.getUser();
        if (userError || !userData.user) throw userError || new Error("Please sign in again.");
        const packageDetails = {
          title: document.getElementById("packageTitle").value.trim(),
          destination: document.getElementById("packageDestination").value.trim(),
          category: document.getElementById("packageCategory").value,
          price_per_person: Number(document.getElementById("packagePrice").value),
          duration_days: Number(document.getElementById("packageDuration").value),
          description: document.getElementById("packageDescription").value.trim(),
          itinerary: document.getElementById("packageItinerary").value.trim() || null,
          inclusions: document.getElementById("packageInclusions").value.trim() || null,
          exclusions: document.getElementById("packageExclusions").value.trim() || null,
          cover_image_url: document.getElementById("packageCoverImage").value.trim() || null
        };
        if (!packageDetails.title || !packageDetails.destination || !packageDetails.category ||
            !Number.isFinite(packageDetails.price_per_person) || packageDetails.price_per_person <= 0 ||
            !Number.isInteger(packageDetails.duration_days) || packageDetails.duration_days < 1 ||
            !packageDetails.description) {
          throw new Error("Please check all required fields and enter a valid price and duration.");
        }
        if (packageDetails.cover_image_url && !/^https?:\/\//i.test(packageDetails.cover_image_url)) {
          throw new Error("Cover image must use a valid HTTP or HTTPS link.");
        }
        if (editingApprovedPackageId) {
          const { error } = await supabaseClient.from("package_edit_requests").insert({
            package_id: editingApprovedPackageId,
            partner_id: currentPartnerId,
            submitted_by: userData.user.id,
            proposed_data: packageDetails,
            status: "pending"
          });
          if (error) throw error;
          resetPartnerPackageEditor();
          if (message) message.textContent = "Edit request submitted. Your live package remains unchanged until admin approval.";
        } else if (editingPartnerPackageId) {
          const { data, error } = await supabaseClient.from("packages")
            .update(packageDetails)
            .eq("id", editingPartnerPackageId)
            .eq("partner_id", currentPartnerId)
            .eq("status", "pending")
            .select("id")
            .maybeSingle();
          if (error) throw error;
          if (!data) throw new Error("This package is no longer pending or cannot be edited. Refresh your package list.");
          resetPartnerPackageEditor();
          if (message) message.textContent = "Package changes saved. It is still waiting for admin approval.";
        } else {
          const { error } = await supabaseClient.from("packages").insert({
            ...packageDetails,
            partner_id: currentPartnerId,
            status: "pending"
          });
          if (error) throw error;
          partnerPackageForm.reset();
          if (message) message.textContent = "Package submitted successfully. It will appear publicly after admin approval.";
        }
        await loadPartnerPackages(currentPartnerId);
      } catch (error) {
        if (message) message.textContent = error.message || "Package could not be saved. Please try again.";
      } finally {
        delete partnerPackageForm.dataset.submitting;
        if (button) {
          button.disabled = false;
          if (editingApprovedPackageId) button.textContent = "Submit edit request";
          else if (editingPartnerPackageId) button.textContent = "Save package changes";
          else button.innerHTML = 'Submit package for approval <span>↗</span>';
        }
      }
    });
  }

  function setMobileAccountTargets(role) {
    const links = Array.from(document.querySelectorAll(".mobile-bottom-nav a[data-account-target]"));
    const targets = role === "partner"
      ? ["partnerBookings", "partnerProfile"]
      : role === "admin"
        ? ["adminBookings", "adminUsers"]
        : ["myBookings", "customerProfile"];
    links.forEach((link, index) => {
      link.dataset.accountTarget = targets[index];
      link.href = "#/account/" + targets[index];
      const label = link.querySelector("small");
      if (label) label.textContent = role === "admin" && index === 1 ? "Manage" : index === 0 ? "Bookings" : "Profile";
    });
  }

  function hideDashboards() {
    setMobileAccountTargets("customer");
    const customerDashboard = document.getElementById("dashboard");
    const partnerDashboard = document.getElementById("partnerDashboard");
    const adminDashboard = document.getElementById("adminDashboard");

    if (customerDashboard) customerDashboard.style.display = "none";
    if (partnerDashboard) partnerDashboard.hidden = true;
    if (adminDashboard) adminDashboard.hidden = true;
    setBookingAdminOptionVisibility(false);
    currentPartnerId = null;
    currentPartnerCanSubmit = false;
  }

  function setBookingAdminOptionVisibility(visible) {
    const option = document.querySelector(".booking-role-admin");
    if (option) {
      option.hidden = !visible;
      option.setAttribute("aria-hidden", String(!visible));
      if (!visible) option.setAttribute("tabindex", "-1");
      else option.removeAttribute("tabindex");
    }
  }

  function setPartnerRegistrationVisibility(visible) {
    const section = document.getElementById("partner-registration");
    if (section) section.hidden = !visible || window.location.hash !== "#/partner";
    document.querySelectorAll('a[href="#partner-registration"], a[href="#/partner"]').forEach((link) => {
      link.hidden = !visible;
      link.setAttribute("aria-hidden", String(!visible));
      if (!visible) link.setAttribute("tabindex", "-1");
      else link.removeAttribute("tabindex");
    });
  }




  async function loadPartnerProfile(partner){
    const form=document.getElementById("partnerProfileForm");if(!form||!partner)return;
    const fields={partnerPublicName:partner.full_name,partnerProfileBusinessName:partner.business_name,partnerPublicDescription:partner.description,partnerProfileExperience:partner.experience_years,partnerServiceRegion:partner.service_region,partnerPhotoUrl:partner.profile_photo_url,partnerInstagramUrl:partner.instagram_url,partnerYoutubeUrl:partner.youtube_url,partnerGalleryUrls:(partner.gallery_urls||[]).join("\n")};
    Object.entries(fields).forEach(([id,value])=>{const el=document.getElementById(id);if(el)el.value=value??"";});
    const status=document.getElementById("partnerProfileRequestStatus"),msg=document.getElementById("partnerProfileMessage");
    if (!supabaseClient) { if (msg) msg.textContent = "Partner profile service is temporarily unavailable."; return; }
    const {data,error}=await supabaseClient.from("partner_profile_edit_requests").select("id,status,review_note,created_at").eq("partner_id",partner.id).order("created_at",{ascending:false}).limit(5);
    if(error){msg.textContent="Profile request history could not load: "+error.message;return;}
    status.replaceChildren();(data||[]).forEach(req=>{const p=document.createElement("p");p.className="dashboard-note";p.textContent="Profile request: "+req.status+(req.review_note?" · Admin note: "+req.review_note:"");status.append(p);});
    if(form.dataset.submitBound!=="true"){
      form.dataset.submitBound="true";
      form.addEventListener("submit",async ev=>{
      ev.preventDefault();if(form.dataset.submitting==="true")return;form.dataset.submitting="true";const button=form.querySelector('button[type="submit"]');if(button)button.disabled=true;
      try{
        const urls=document.getElementById("partnerGalleryUrls").value.split(/\r?\n/).map(x=>x.trim()).filter(Boolean);
        const proposed={full_name:document.getElementById("partnerPublicName").value.trim(),business_name:document.getElementById("partnerProfileBusinessName").value.trim(),description:document.getElementById("partnerPublicDescription").value.trim(),experience_years:Number(document.getElementById("partnerProfileExperience").value||0),service_region:document.getElementById("partnerServiceRegion").value.trim(),profile_photo_url:document.getElementById("partnerPhotoUrl").value.trim(),instagram_url:document.getElementById("partnerInstagramUrl").value.trim(),youtube_url:document.getElementById("partnerYoutubeUrl").value.trim(),gallery_urls:urls};
        const {error:rpcError}=await supabaseClient.rpc("submit_partner_profile_changes",{p_proposed_data:proposed});if(rpcError)throw rpcError;
        msg.textContent="Profile changes submitted. They will appear publicly after admin approval.";form.reset();await loadPartnerProfile(partner);
      }catch(err){msg.textContent=err.message||"Could not submit profile changes.";}finally{delete form.dataset.submitting;if(button)button.disabled=false;}
      });
    }
  }

  let adminPartnerProfileRequestsToken = 0;
  async function loadAdminPartnerProfileRequests(){
    const requestId = ++adminPartnerProfileRequestsToken;
    const queue = document.getElementById("partnerProfileReviewQueue");
    const msg = document.getElementById("partnerProfileReviewMessage");
    if (!queue || !msg || !supabaseClient) return;
    msg.textContent = "Loading partner profile requests…";
    queue.replaceChildren();
    try {
      const { data, error } = await supabaseClient.from("partner_profile_edit_requests")
        .select("id,partner_id,proposed_data,created_at").eq("status","pending").order("created_at",{ascending:true});
      if (error) throw error;
      if (requestId !== adminPartnerProfileRequestsToken) return;
      const requests = data || [];
      msg.textContent = requests.length + " profile request(s) awaiting review.";
      if (!requests.length) {
        const empty = document.createElement("p");
        empty.textContent = "No partner profile changes pending.";
        queue.append(empty);
        return;
      }
      const ids = [...new Set(requests.map(item => item.partner_id))];
      const { data: partners, error: partnerError } = await supabaseClient.from("partners")
        .select("id,business_name,full_name").in("id",ids);
      if (partnerError) throw partnerError;
      if (requestId !== adminPartnerProfileRequestsToken) return;
      const partnerMap = new Map((partners || []).map(item => [item.id,item]));
      requests.forEach(req => {
        const card = document.createElement("article");
        card.className = "partner-approval-card";
        const heading = document.createElement("h4");
        heading.textContent = partnerMap.get(req.partner_id)?.business_name || partnerMap.get(req.partner_id)?.full_name || "Partner profile";
        card.append(heading);
        const details = document.createElement("dl");
        details.className = "partner-approval-details";
        Object.entries(req.proposed_data || {}).forEach(([key,value]) => {
          const wrap = document.createElement("div");
          const term = document.createElement("dt");
          const description = document.createElement("dd");
          term.textContent = key.replaceAll("_"," ");
          description.textContent = Array.isArray(value) ? value.join(" | ") : String(value ?? "");
          wrap.append(term,description);
          details.append(wrap);
        });
        card.append(details);
        const actions = document.createElement("div");
        actions.className = "partner-approval-actions";
        const buttons = [];
        [["approved","Approve profile","button-dark"],["rejected","Reject","button-outline"]].forEach(([status,label,style]) => {
          const button = document.createElement("button");
          button.type = "button";
          button.className = "button " + style;
          button.textContent = label;
          button.addEventListener("click", async () => {
            if (buttons.some(item => item.disabled)) return;
            buttons.forEach(item => { item.disabled = true; });
            button.textContent = "Saving…";
            try {
              const { error: reviewError } = await supabaseClient.rpc("review_partner_profile_changes", {
                p_request_id: req.id, p_status: status, p_review_note: null
              });
              if (reviewError) throw reviewError;
              if (msg) msg.textContent = status === "approved" ? "Partner profile changes approved." : "Partner profile changes rejected.";
              await loadAdminPartnerProfileRequests();
            } catch (reviewError) {
              msg.textContent = reviewError.message || "Profile review could not be saved.";
              buttons.forEach((item,index) => {
                item.disabled = false;
                item.textContent = index === 0 ? "Approve profile" : "Reject";
              });
            }
          });
          buttons.push(button);
          actions.append(button);
        });
        card.append(actions);
        queue.append(card);
      });
    } catch (error) {
      if (requestId !== adminPartnerProfileRequestsToken) return;
      msg.textContent = "Profile review queue failed: " + (error.message || "check admin permissions");
    }
  }

  async function loadPartnerEarnings(partnerId){
    const msg=document.getElementById("partnerEarningsMessage"),summary=document.getElementById("partnerEarningsSummary"),history=document.getElementById("partnerPayoutHistory");
    if(!msg||!summary||!history||!supabaseClient||!partnerId)return;
    try{
      const [comm,payout]=await Promise.all([
        supabaseClient.from("commissions").select("id,gross_amount,commission_rate,commission_amount,partner_amount,bookings!inner(status,payment_status,packages!inner(partner_id,title))").eq("bookings.packages.partner_id",partnerId),
        supabaseClient.from("payouts").select("id,amount,status,payout_reference,created_at").eq("partner_id",partnerId).order("created_at",{ascending:false})
      ]);
      if(comm.error)throw comm.error;if(payout.error)throw payout.error;
      const rows=comm.data||[],gross=rows.reduce((a,x)=>a+Number(x.gross_amount||0),0),fee=rows.reduce((a,x)=>a+Number(x.commission_amount||0),0),share=rows.reduce((a,x)=>a+Number(x.partner_amount||0),0);
      const shareCount=document.getElementById("partnerShareCount");if(shareCount)shareCount.textContent="₹"+share.toLocaleString("en-IN");
      summary.replaceChildren();[["Verified gross booking value",gross],["Platform commission",fee],["Calculated partner share",share]].forEach(([label,value])=>{const row=document.createElement("div");row.className="profile-line";const a=document.createElement("span"),b=document.createElement("strong");a.textContent=label;b.textContent="₹"+Number(value).toLocaleString("en-IN");row.append(a,b);summary.append(row);});
      history.replaceChildren();if(!payout.data?.length){const e=document.createElement("p");e.textContent="No payout batches yet.";history.append(e);}else payout.data.forEach(p=>{const card=document.createElement("article");card.className="partner-booking-item";const title=document.createElement("h4");title.textContent="Payout · ₹"+Number(p.amount).toLocaleString("en-IN");const detail=document.createElement("p");detail.className="dashboard-note";detail.textContent=p.status+(p.payout_reference?" · Reference: "+p.payout_reference:"");card.append(title,detail);history.append(card);});
      msg.textContent=rows.length+" verified commission record(s).";
    }catch(err){msg.textContent="Earnings could not load: "+(err.message||"check permissions");}
  }

  async function loadPartnerTrips(partnerId) {
    const list=document.getElementById("partnerTripsList"), message=document.getElementById("partnerTripsMessage");
    if(!list||!message||!supabaseClient||!partnerId)return;
    try {
      const {data,error}=await supabaseClient.from("bookings")
        .select("id,travel_date,traveller_count,status,total_amount,payment_status,packages!inner(title,destination,partner_id)")
        .eq("packages.partner_id",partnerId).in("status",["confirmed","in_progress"]).order("travel_date",{ascending:true});
      if(error)throw error;
      const tripCount=document.getElementById("partnerUpcomingTripCount");if(tripCount)tripCount.textContent=String((data||[]).length);
      list.replaceChildren(); message.textContent=(data||[]).length+" active trip(s).";
      if(!data?.length){const e=document.createElement("div");e.className="dashboard-empty compact";e.textContent="No confirmed trips yet. Confirmed bookings will appear here.";list.append(e);return;}
      data.forEach(b=>{
        const card=document.createElement("article");card.className="partner-booking-item";
        const title=document.createElement("h4");title.textContent=b.packages?.title||"Trip";
        const meta=document.createElement("p");meta.className="dashboard-note";meta.textContent=[b.packages?.destination,b.travel_date,b.traveller_count+" traveller(s)","₹"+Number(b.total_amount||0).toLocaleString("en-IN"),b.status,b.payment_status].join(" · ");
        card.append(title,meta);
        const form=document.createElement("form");form.className="trip-completion-form";
        const notes=document.createElement("textarea");notes.required=true;notes.minLength=5;notes.maxLength=5000;notes.placeholder="Trip completion summary (required)";
        const evidence=document.createElement("input");evidence.type="url";evidence.placeholder="Evidence HTTPS link (optional)";
        const submit=document.createElement("button");submit.type="submit";submit.className="button button-dark";submit.textContent="Submit trip completion";
        const hint=document.createElement("small");hint.textContent="Optional: add one HTTPS photo/document link. Admin verifies before completion and commission.";
        form.append(notes,evidence,hint,submit);
        form.addEventListener("submit",async ev=>{
          ev.preventDefault();if(form.dataset.submitting==="true")return;form.dataset.submitting="true";submit.disabled=true;
          try{
            const urls=evidence.value.trim()?[evidence.value.trim()]:[];
            const {error:rpcError}=await supabaseClient.rpc("submit_trip_completion",{p_booking_id:b.id,p_completion_notes:notes.value.trim(),p_evidence_urls:urls});
            if(rpcError)throw rpcError;
            hint.textContent="Completion submitted for admin review.";form.reset();await loadPartnerTrips(partnerId);
          }catch(err){hint.textContent=err.message||"Could not submit completion.";}
          finally{delete form.dataset.submitting;submit.disabled=false;}
        });
        card.append(form);list.append(card);
      });
    }catch(err){message.textContent="Could not load trips: "+(err.message||"check access");}
  }

  let adminBookingsRequest = 0;
  async function loadAdminBookings(){
    const requestId = ++adminBookingsRequest;
    const list=document.getElementById("adminBookingsList"),message=document.getElementById("adminBookingsMessage");
    if(!list||!message||!supabaseClient)return;
    try{
      const {data,error}=await supabaseClient.from("bookings").select("id,customer_id,travel_date,traveller_count,status,total_amount,payment_status,created_at,packages!inner(title,destination,partner_id)").order("created_at",{ascending:false});
      if(error)throw error;if(requestId!==adminBookingsRequest)return;list.replaceChildren();message.textContent=(data||[]).length+" booking(s) across the platform.";
      const openCount=document.getElementById("adminOpenBookingCount");if(openCount)openCount.textContent=String((data||[]).filter((item)=>["requested","confirmed","in_progress"].includes(item.status)).length);
      if(!data?.length){const e=document.createElement("div");e.className="dashboard-empty compact";e.textContent="No booking requests have been received yet.";list.append(e);return;}
      const partnerIds=[...new Set(data.map(x=>x.packages?.partner_id).filter(Boolean))];
      const customerIds=[...new Set(data.map(x=>x.customer_id).filter(Boolean))];
      const [pr,cu]=await Promise.all([
        partnerIds.length?supabaseClient.from("partners").select("id,business_name,full_name").in("id",partnerIds):Promise.resolve({data:[],error:null}),
        customerIds.length?supabaseClient.from("profiles").select("id,full_name").in("id",customerIds):Promise.resolve({data:[],error:null})
      ]);
      if(pr.error)throw pr.error;if(cu.error)throw cu.error;if(requestId!==adminBookingsRequest)return;
      const pm=new Map((pr.data||[]).map(x=>[x.id,x])),cm=new Map((cu.data||[]).map(x=>[x.id,x]));
      data.forEach(b=>{
        const card=document.createElement("article");card.className="partner-approval-card";
        const title=document.createElement("h4");title.textContent=b.packages?.title||"Booking";
        const info=document.createElement("p");info.className="dashboard-note";
        info.textContent=[b.packages?.destination,"Customer: "+(cm.get(b.customer_id)?.full_name||"Customer"),"Partner: "+(pm.get(b.packages?.partner_id)?.business_name||pm.get(b.packages?.partner_id)?.full_name||"Partner"),b.travel_date,b.traveller_count+" traveller(s)","₹"+Number(b.total_amount||0).toLocaleString("en-IN"),"Booking: "+b.status,"Payment: "+b.payment_status].join(" · ");
        card.append(title,info);
        const actions=document.createElement("div");actions.className="partner-approval-actions";
        const choices=b.status==="requested"?[["confirmed","Confirm booking"],["cancelled","Cancel"]]:b.status==="confirmed"?[["in_progress","Mark trip in progress"],["cancelled","Cancel"]]:[];
        const bookingActionButtons=[];
        choices.forEach(([status,label])=>{const btn=document.createElement("button");btn.type="button";btn.className="button "+(status==="cancelled"?"button-outline":"button-dark");btn.textContent=label;btn.addEventListener("click",async()=>{if(bookingActionButtons.some(item=>item.disabled))return;bookingActionButtons.forEach(item=>{item.disabled=true;});btn.textContent="Saving…";try{const {error:rpcError}=await supabaseClient.rpc("admin_set_booking_status",{p_booking_id:b.id,p_status:status,p_note:null});if(rpcError)throw rpcError;await loadAdminBookings();}catch(err){message.textContent=err.message||"Could not update booking";bookingActionButtons.forEach((item,index)=>{item.disabled=false;item.textContent=choices[index][1];});}});bookingActionButtons.push(btn);actions.append(btn);});
        card.append(actions);list.append(card);
      });
    }catch(err){if(requestId!==adminBookingsRequest)return;message.textContent="Could not load bookings: "+(err.message||"check admin access");}
  }

  let tripCompletionReviewToken=0;
  async function loadTripCompletionReviews(){
    const requestId=++tripCompletionReviewToken;
    const queue=document.getElementById("tripCompletionReviewQueue"),message=document.getElementById("tripCompletionReviewMessage");
    if(!queue||!message||!supabaseClient)return;
    try{
      const {data,error}=await supabaseClient.from("trip_completion_requests").select("id,booking_id,partner_id,completion_notes,evidence_urls,created_at,bookings!inner(travel_date,traveller_count,total_amount,status,packages!inner(title,destination))").eq("status","pending").order("created_at",{ascending:true});
      if(requestId!==tripCompletionReviewToken)return;
      if(error)throw error;queue.replaceChildren();message.textContent=(data||[]).length+" completion request(s) pending.";
      if(!data?.length){const e=document.createElement("div");e.className="dashboard-empty compact";e.textContent="No trip completion requests pending review.";queue.append(e);return;}
      const pids=[...new Set(data.map(x=>x.partner_id))];const {data:partners,error:pe}=await supabaseClient.from("partners").select("id,business_name,full_name").in("id",pids);if(pe)throw pe;
      const pm=new Map((partners||[]).map(x=>[x.id,x]));
      data.forEach(req=>{
        const card=document.createElement("article");card.className="partner-approval-card";const b=req.bookings;const title=document.createElement("h4");title.textContent=b.packages?.title||"Trip completion";
        const detail=document.createElement("p");detail.className="dashboard-note";detail.textContent=[pm.get(req.partner_id)?.business_name||pm.get(req.partner_id)?.full_name||"Partner",b.packages?.destination,b.travel_date,b.traveller_count+" traveller(s)","₹"+Number(b.total_amount||0).toLocaleString("en-IN")].join(" · ");
        const notes=document.createElement("p");notes.textContent=req.completion_notes;card.append(title,detail,notes);
        (req.evidence_urls||[]).forEach(url=>{if(typeof url!=="string"||!/^https?:\/\//i.test(url))return;const link=document.createElement("a");link.href=url;link.target="_blank";link.rel="noopener noreferrer";link.textContent="Open evidence";card.append(link);});
        const actions=document.createElement("div");actions.className="partner-approval-actions";
        const reviewButtons=[];
        [["approved","Verify & complete trip","button-dark"],["rejected","Reject evidence","button-outline"]].forEach(([status,label,cls])=>{const btn=document.createElement("button");btn.type="button";btn.className="button "+cls;btn.textContent=label;btn.addEventListener("click",async()=>{if(reviewButtons.some(item=>item.disabled))return;reviewButtons.forEach(item=>{item.disabled=true;});btn.textContent="Saving…";try{const {error:rpcError}=await supabaseClient.rpc("review_trip_completion",{p_request_id:req.id,p_status:status,p_review_note:null});if(rpcError)throw rpcError;await Promise.all([loadTripCompletionReviews(),loadAdminBookings()]);}catch(err){message.textContent=err.message||"Could not review completion";reviewButtons.forEach((item,index)=>{item.disabled=false;item.textContent=index===0?"Verify & complete trip":"Reject evidence";});}});reviewButtons.push(btn);actions.append(btn);});
        card.append(actions);queue.append(card);
      });
    }catch(err){if(requestId!==tripCompletionReviewToken)return;message.textContent="Could not load completion reviews: "+(err.message||"check admin access");}
  }

  let adminFinanceRequestToken=0;
  async function loadAdminFinance(){
    const requestId=++adminFinanceRequestToken;
    const msg=document.getElementById("adminFinanceMessage"),summary=document.getElementById("adminFinanceSummary"),eligible=document.getElementById("eligibleCommissionsList"),payouts=document.getElementById("adminPayoutsList");
    if(!msg||!summary||!supabaseClient)return;
    msg.textContent="Loading finance records…";
    try{
      const [setting,comm,pay]=await Promise.all([
        supabaseClient.from("platform_commission_settings").select("commission_rate").eq("id",true).single(),
        supabaseClient.from("commissions").select("id,booking_id,gross_amount,commission_rate,commission_amount,partner_amount,bookings!inner(status,payment_status,packages!inner(partner_id,title))").order("created_at",{ascending:false}),
        supabaseClient.from("payouts").select("id,partner_id,amount,status,payout_reference,created_at").order("created_at",{ascending:false})
      ]);
      if(requestId!==adminFinanceRequestToken)return;
      if(setting.error)throw setting.error;if(comm.error)throw comm.error;if(pay.error)throw pay.error;
      const rate=document.getElementById("platformCommissionRate");if(rate&&document.activeElement!==rate)rate.value=setting.data.commission_rate??"";
      const totalGross=(comm.data||[]).reduce((a,x)=>a+Number(x.gross_amount||0),0),totalCommission=(comm.data||[]).reduce((a,x)=>a+Number(x.commission_amount||0),0);
      summary.innerHTML="";[["Commission rate",setting.data.commission_rate==null?"Not set":setting.data.commission_rate+"%"],["Gross verified booking value","₹"+totalGross.toLocaleString("en-IN")],["Platform commission","₹"+totalCommission.toLocaleString("en-IN")]].forEach(([k,v])=>{const row=document.createElement("div");row.className="profile-line";const a=document.createElement("span"),b=document.createElement("strong");a.textContent=k;b.textContent=v;row.append(a,b);summary.append(row);});
      eligible.replaceChildren();const {data:allocated,error:ae}=await supabaseClient.from("partner_payout_items").select("commission_id");if(requestId!==adminFinanceRequestToken)return;if(ae)throw ae;const used=new Set((allocated||[]).map(x=>x.commission_id));
      const canPay=(comm.data||[]).filter(x=>x.bookings?.status==="completed"&&x.bookings?.payment_status==="paid"&&!used.has(x.id));
      if(!canPay.length){const e=document.createElement("p");e.textContent="No payout-eligible earnings yet. Payment must be recorded as paid and trip completion verified.";eligible.append(e);}
      canPay.forEach(x=>{const label=document.createElement("label");label.className="payout-select-row";const cb=document.createElement("input");cb.type="checkbox";cb.value=x.id;cb.dataset.partnerId=x.bookings.packages.partner_id;const t=document.createElement("span");t.textContent=(x.bookings.packages.title||"Trip")+" · partner share ₹"+Number(x.partner_amount).toLocaleString("en-IN");label.append(cb,t);eligible.append(label);});
      payouts.replaceChildren();const pids=[...new Set((pay.data||[]).map(x=>x.partner_id))];const {data:partners,error:perr}=pids.length?await supabaseClient.from("partners").select("id,business_name,full_name").in("id",pids):{data:[],error:null};if(requestId!==adminFinanceRequestToken)return;if(perr)throw perr;const pmap=new Map((partners||[]).map(x=>[x.id,x]));
      (pay.data||[]).forEach(x=>{const card=document.createElement("article");card.className="partner-approval-card";const title=document.createElement("h4");title.textContent=(pmap.get(x.partner_id)?.business_name||pmap.get(x.partner_id)?.full_name||"Partner")+" · ₹"+Number(x.amount).toLocaleString("en-IN");const info=document.createElement("p");info.className="dashboard-note";info.textContent="Payout "+x.status+(x.payout_reference?" · Ref: "+x.payout_reference:"");card.append(title,info);
        if(x.status==="requested"||x.status==="approved"){const actions=document.createElement("div");actions.className="partner-approval-actions";const payoutButtons=[];(x.status==="requested"?[["approved","Approve"],["rejected","Reject"]]:[["paid","Mark paid"]]).forEach(([st,txt])=>{const btn=document.createElement("button");btn.type="button";btn.className="button button-dark";btn.textContent=txt;btn.addEventListener("click",async()=>{if(payoutButtons.some(item=>item.disabled))return;let ref=null;if(st==="paid"){ref=window.prompt("Enter actual bank/transfer reference");if(!ref)return;ref=ref.trim();if(!ref){msg.textContent="A transfer reference is required to mark a payout paid.";return;}}payoutButtons.forEach(item=>{item.disabled=true;});btn.textContent="Saving…";try{const {error:e}=await supabaseClient.rpc("admin_update_payout_status",{p_payout_id:x.id,p_status:st,p_reference:ref});if(e)throw e;await loadAdminFinance();}catch(err){msg.textContent=err.message||"Could not update payout.";payoutButtons.forEach((item,index)=>{item.disabled=false;item.textContent=(x.status==="requested"?["Approve","Reject"]:["Mark paid"])[index];});}});payoutButtons.push(btn);actions.append(btn);});card.append(actions);}payouts.append(card);});
      msg.textContent="Finance records loaded. No payment gateway or automatic transfer is active.";
    }catch(err){if(requestId!==adminFinanceRequestToken)return;msg.textContent="Finance data could not load: "+(err.message||"check permissions");}
  }

  let adminUsersRequest = 0;
  async function loadAdminUsers() {
    const requestId = ++adminUsersRequest;
    const list = document.getElementById("adminUsersList");
    const message = document.getElementById("adminUsersMessage");
    if (!supabaseClient || !list) return;
    list.replaceChildren();
    try {
      const [profilesResult, partnersResult] = await Promise.all([
        supabaseClient.from("profiles").select("id,full_name,role,phone,created_at").order("created_at",{ascending:false}).limit(100),
        supabaseClient.from("partners").select("user_id,business_name,business_type,status")
      ]);
      if (profilesResult.error) throw profilesResult.error;
      if (partnersResult.error) throw partnersResult.error;
      if (requestId !== adminUsersRequest) return;
      const partnerByUser = new Map((partnersResult.data || []).map((item) => [item.user_id,item]));
      const profiles = profilesResult.data || [];
      if (message) message.textContent = profiles.length + " recent accounts shown.";
      const userCount=document.getElementById("adminRegisteredUserCount");if(userCount)userCount.textContent=String(profiles.length);
      profiles.forEach((profile) => {
        const partner = partnerByUser.get(profile.id);
        const card = document.createElement("article"); card.className = "partner-approval-card";
        const title = document.createElement("h4"); title.textContent = profile.full_name || "Unnamed account";
        const meta = document.createElement("p"); meta.textContent = "Role: " + profile.role + " · " + (profile.phone || "No phone on profile");
        const status = document.createElement("p"); status.textContent = partner ? ((partner.business_name || partner.business_type) + " · Partner status: " + partner.status) : "Customer account";
        card.append(title,meta,status); list.append(card);
      });
      if (!profiles.length) list.textContent = "No accounts found.";
    } catch (error) {
      if (requestId !== adminUsersRequest) return;
      if (message) message.textContent = "Account directory could not be loaded: " + (error.message || "Please retry.");
    }
  }

  async function loadAdminSupport() {
    const enquiriesList = document.getElementById("adminEnquiriesList");
    const reviewsList = document.getElementById("adminReviewsList");
    const enquiriesMessage = document.getElementById("adminEnquiriesMessage");
    const reviewsMessage = document.getElementById("adminReviewsMessage");
    if (!supabaseClient) return;
    if (enquiriesList) enquiriesList.replaceChildren();
    if (reviewsList) reviewsList.replaceChildren();
    try {
      const { data, error } = await supabaseClient.from("enquiries")
        .select("id,name,email,subject,message,created_at")
        .order("created_at", { ascending: false }).limit(50);
      if (error) throw error;
      if (enquiriesMessage) enquiriesMessage.textContent = (data?.length || 0) + " recent customer enquiries.";
      const enquiryCount=document.getElementById("adminEnquiryCount");if(enquiryCount)enquiryCount.textContent=String(data?.length||0);
      (data || []).forEach((item) => {
        const card = document.createElement("article"); card.className = "partner-approval-card";
        const title = document.createElement("h4"); title.textContent = item.subject || "Customer enquiry";
        const meta = document.createElement("p"); meta.textContent = item.name + " · " + item.email + " · " + (item.created_at ? new Date(item.created_at).toLocaleString("en-IN") : "");
        const body = document.createElement("p"); body.textContent = item.message;
        card.append(title, meta, body); enquiriesList?.append(card);
      });
      if (!data?.length && enquiriesList) enquiriesList.textContent = "No enquiries received yet.";
    } catch (error) {
      if (enquiriesMessage) enquiriesMessage.textContent = "Enquiries could not be loaded: " + (error.message || "Please retry.");
    }
    try {
      const { data, error } = await supabaseClient.from("reviews")
        .select("id,rating,comment,status,created_at,packages(title)")
        .order("created_at", { ascending: false }).limit(50);
      if (error) throw error;
      if (reviewsMessage) reviewsMessage.textContent = (data?.length || 0) + " submitted reviews. Only approved reviews are shown publicly.";
      (data || []).forEach((item) => {
        const card = document.createElement("article"); card.className = "partner-approval-card";
        const title = document.createElement("h4"); title.textContent = (item.packages?.title || "Package review") + " · " + "★".repeat(Math.max(0, Math.min(5, Number(item.rating) || 0)));
        const meta = document.createElement("p"); meta.textContent = "Status: " + (item.status || "pending") + (item.created_at ? " · " + new Date(item.created_at).toLocaleDateString("en-IN") : "");
        const body = document.createElement("p"); body.textContent = item.comment || "No written comment.";
        card.append(title, meta, body);
        if (item.status === "pending") {
          const reviewDecisionButtons = [];
          ["approved","rejected"].forEach((status) => {
            const button = document.createElement("button"); button.type = "button"; button.className = "button " + (status === "approved" ? "button-dark" : "button-outline");
            button.textContent = status === "approved" ? "Approve review" : "Reject review";
            button.addEventListener("click", async () => {
              if (reviewDecisionButtons.some((entry) => entry.disabled)) return;
              reviewDecisionButtons.forEach((entry) => { entry.disabled = true; });
              button.textContent = "Saving…";
              try {
                const { error: updateError } = await supabaseClient.from("reviews").update({ status }).eq("id", item.id);
                if (updateError) throw updateError;
                await loadAdminSupport();
              } catch (updateError) {
                if (reviewsMessage) reviewsMessage.textContent = updateError.message || "Review moderation could not be saved.";
                reviewDecisionButtons.forEach((entry, index) => {
                  entry.disabled = false;
                  entry.textContent = index === 0 ? "Approve review" : "Reject review";
                });
              }
            });
            reviewDecisionButtons.push(button);
            card.append(button);
          });
        }
        reviewsList?.append(card);
      });
      if (!data?.length && reviewsList) reviewsList.textContent = "No reviews submitted yet. No sample ratings are fabricated.";
    } catch (error) {
      if (reviewsMessage) reviewsMessage.textContent = "Reviews could not be loaded: " + (error.message || "Please retry.");
    }
  }

  async function loadAdminAuditLog() {
    const list = document.getElementById("adminAuditLogList");
    const message = document.getElementById("adminAuditLogMessage");
    if (!supabaseClient || !list) return;
    list.replaceChildren();
    try {
      const { data, error } = await supabaseClient.from("admin_action_log")
        .select("action,entity_type,entity_id,details,created_at")
        .order("created_at", { ascending: false }).limit(30);
      if (error) throw error;
      if (message) message.textContent = (data?.length || 0) + " recorded admin actions.";
      (data || []).forEach((item) => {
        const row = document.createElement("article"); row.className = "partner-approval-card";
        const title = document.createElement("strong"); title.textContent = item.action + " · " + item.entity_type;
        const detail = document.createElement("p"); detail.textContent = "Reference: " + (item.entity_id || "—") + " · " + (item.created_at ? new Date(item.created_at).toLocaleString("en-IN") : "");
        row.append(title, detail); list.append(row);
      });
      if (!data?.length) list.textContent = "No admin actions have been recorded yet.";
    } catch (error) {
      if (message) message.textContent = "Admin action history is unavailable: " + (error.message || "Please retry.");
    }
  }

  function bindCustomerProfileForm(session) {
    const form = document.getElementById("customerProfileForm");
    if (!form || form.dataset.bound === "true") return;
    form.dataset.bound = "true";
    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      const name = document.getElementById("customerProfileName").value.trim();
      const phone = document.getElementById("customerProfilePhone").value.trim();
      const message = document.getElementById("customerProfileMessage");
      if (!name) { if (message) message.textContent = "Please enter your full name."; return; }
      if (!supabaseClient || !session?.user?.id) { if (message) message.textContent = "Your account session is unavailable. Please sign in again."; return; }
      if (form.dataset.submitting === "true") return;
      form.dataset.submitting = "true";
      const button = form.querySelector('button[type="submit"]');
      if (button) button.disabled = true;
      if (message) message.textContent = "Saving your profile…";
      try {
        const { error } = await supabaseClient.from("profiles").update({ full_name: name, phone: phone || null }).eq("id", session.user.id);
        if (error) throw error;
        if (message) message.textContent = "Profile updated successfully.";
      } catch (error) {
        if (message) message.textContent = error.message || "Profile could not be saved.";
      } finally { delete form.dataset.submitting; if (button) button.disabled = false; }
    });
  }

  function bindOperationsControls(){
    const bind=(id,fn)=>{
      const el=document.getElementById(id);
      if(el&&el.dataset.bound!=="true"){el.dataset.bound="true";el.addEventListener("click",fn);}
    };
    bind("refreshAdminSupport",loadAdminSupport);
    bind("refreshAdminReviews",loadAdminSupport);
    bind("refreshAdminAuditLog",loadAdminAuditLog);
    bind("refreshAdminUsers",loadAdminUsers);
    bind("refreshPartnerProfileRequests",loadAdminPartnerProfileRequests);
    bind("refreshAdminBookings",loadAdminBookings);
    bind("refreshTripCompletions",loadTripCompletionReviews);
    bind("createPartnerPayout",async()=>{
      const button=document.getElementById("createPartnerPayout");
      const message=document.getElementById("adminFinanceMessage");
      if(button?.dataset.busy==="true")return;
      const checks=[...document.querySelectorAll("#eligibleCommissionsList input:checked")];
      if(!checks.length){if(message)message.textContent="Select at least one eligible commission first.";return;}
      const partnerId=checks[0].dataset.partnerId;
      if(!partnerId||checks.some(x=>x.dataset.partnerId!==partnerId)){
        if(message)message.textContent="Select commissions for one partner at a time.";
        return;
      }
      if(!supabaseClient){if(message)message.textContent="Finance service is unavailable. Please try again later.";return;}
      if(button){button.dataset.busy="true";button.disabled=true;button.textContent="Creating payout…";}
      if(message)message.textContent="Creating partner payout…";
      try{
        const {data,error}=await supabaseClient.rpc("admin_create_partner_payout",{p_partner_id:partnerId,p_commission_ids:checks.map(x=>x.value)});
        if(error)throw error;
        if(message)message.textContent="Payout created successfully.";
        await loadAdminFinance();
      }catch(error){
        if(message)message.textContent=error.message||"Payout could not be created.";
      }finally{
        if(button){delete button.dataset.busy;button.disabled=false;button.textContent="Create payout batch for selected";}
      }
    });
    bind("saveCommissionRate",async()=>{
      const button=document.getElementById("saveCommissionRate");
      const field=document.getElementById("platformCommissionRate");
      const message=document.getElementById("adminFinanceMessage");
      if(button?.dataset.busy==="true")return;
      const raw=field?.value.trim()||"";
      const rate=Number(raw);
      if(!raw||!Number.isFinite(rate)||rate<0||rate>50){
        if(message)message.textContent="Enter a valid commission rate from 0 to 50.";
        field?.focus();
        return;
      }
      if(!supabaseClient){if(message)message.textContent="Finance service is unavailable. Please try again later.";return;}
      if(button){button.dataset.busy="true";button.disabled=true;button.textContent="Saving…";}
      if(message)message.textContent="Saving commission rate…";
      try{
        const {error}=await supabaseClient.rpc("admin_set_commission_rate",{p_rate:rate});
        if(error)throw error;
        if(message)message.textContent="Commission rate saved.";
        await loadAdminFinance();
      }catch(error){
        if(message)message.textContent=error.message||"Commission rate could not be saved.";
      }finally{
        if(button){delete button.dataset.busy;button.disabled=false;button.textContent="Save rate";}
      }
    });
  }
  function bindPublicEnquiryForm() {
    const form = document.getElementById("publicEnquiryForm");
    if (!form || form.dataset.bound === "true") return;
    form.dataset.bound = "true";
    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      const status = document.getElementById("publicEnquiryStatus");
      const trap = document.getElementById("enquiryWebsite");
      if (trap?.value) return;
      if (form.dataset.submitting === "true") return;
      if (!supabaseClient) {
        if (status) status.textContent = "Enquiry service is temporarily unavailable. Please try again later.";
        return;
      }
      const nameField = document.getElementById("enquiryName");
      const emailField = document.getElementById("enquiryEmail");
      const subjectField = document.getElementById("enquirySubject");
      const messageField = document.getElementById("enquiryMessage");
      if (!nameField || !emailField || !subjectField || !messageField) {
        if (status) status.textContent = "The enquiry form could not be loaded correctly. Please refresh and try again.";
        return;
      }
      const payload = {
        name: nameField.value.trim(),
        email: emailField.value.trim(),
        subject: subjectField.value.trim(),
        message: messageField.value.trim()
      };
      if (!payload.name || !payload.email || !payload.subject || !payload.message) {
        if (status) status.textContent = "Please complete all fields.";
        return;
      }
      if (!/^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/.test(payload.email)) {
        if (status) status.textContent = "Please enter a valid email address.";
        emailField.focus();
        return;
      }
      const button = form.querySelector('button[type="submit"]');
      const originalButtonText = button?.textContent || "Send enquiry ↗";
      form.dataset.submitting = "true";
      if (button) { button.disabled = true; button.textContent = "Sending…"; }
      if (status) status.textContent = "Sending your enquiry…";
      try {
        const { error } = await supabaseClient.from("enquiries").insert(payload);
        if (error) throw error;
        form.reset();
        if (status) status.textContent = "Thank you. Your enquiry has been received.";
      } catch (error) {
        if (status) status.textContent = "Your enquiry could not be sent. Please try again.";
      } finally {
        delete form.dataset.submitting;
        if (button) { button.disabled = false; button.textContent = originalButtonText; }
      }
    });
  }
  bindPublicEnquiryForm();
  bindOperationsControls();

  let customerBookingsRequest = 0;
  async function loadCustomerBookings(customerId) {
    const requestId = ++customerBookingsRequest;
    const list = document.getElementById("customerBookingsList");
    const empty = document.querySelector("#myBookings .dashboard-empty");
    const count = document.getElementById("bookingCount");
    const reviewList = document.getElementById("customerReviewsList");
    const reviewCount = document.getElementById("reviewCount");
    if (!list || !supabaseClient || !customerId) return;

    list.replaceChildren();
    if (empty) empty.hidden = true;
    if (count) count.textContent = "…";
    const loading = document.createElement("p");
    loading.className = "dashboard-note";
    loading.textContent = "Loading your trips…";
    list.append(loading);

    const bookingStatusLabels = {
      requested: "Request received",
      confirmed: "Confirmed",
      in_progress: "Trip in progress",
      completed: "Completed",
      cancelled: "Cancelled",
      rejected: "Not accepted"
    };
    const paymentStatusLabels = {
      unpaid: "Not paid",
      pending: "Payment pending",
      paid: "Paid",
      partially_paid: "Partially paid",
      refunded: "Refunded",
      failed: "Payment failed"
    };

    try {
      const { data, error } = await supabaseClient
        .from("bookings")
        .select("id, package_id, travel_date, traveller_count, customer_notes, status, total_amount, payment_status, created_at, packages!inner(title, destination)")
        .eq("customer_id", customerId)
        .order("travel_date", { ascending: true });
      if (error) throw error;
      if (requestId !== customerBookingsRequest) return;
      const bookings = data || [];
      const bookingIds = bookings.map((item) => item.id);
      let reviews = [];
      if (bookingIds.length) {
        const { data: reviewData, error: reviewError } = await supabaseClient.from("reviews")
          .select("booking_id,status,rating,comment").eq("customer_id", customerId).in("booking_id", bookingIds);
        if (reviewError) throw reviewError;
        if (requestId !== customerBookingsRequest) return;
        reviews = reviewData || [];
      }
      const bookingById = new Map(bookings.map((booking) => [booking.id, booking]));
      const reviewByBooking = new Map(reviews.map((review) => [review.booking_id, review]));
      if (reviewCount) reviewCount.textContent = String(reviews.length);
      if (reviewList) {
        reviewList.replaceChildren();
        reviews.forEach((review) => {
          const row = document.createElement("article");
          row.className = "partner-booking-item";
          const title = document.createElement("strong");
          const relatedBooking = bookingById.get(review.booking_id);
          title.textContent = (relatedBooking?.packages?.title || "Your trip") + " · " + "★".repeat(Math.max(0, Math.min(5, Number(review.rating) || 0)));
          const status = document.createElement("span");
          status.className = "package-status";
          status.textContent = "Moderation: " + (review.status || "pending");
          const comment = document.createElement("p");
          comment.textContent = review.comment || "No written comment.";
          row.append(title, status, comment);
          reviewList.append(row);
        });
        if (!reviews.length) reviewList.textContent = "No reviews submitted yet.";
      }

      if (count) count.textContent = String(bookings.length);
      list.replaceChildren();
      if (!bookings.length) {
        if (empty) empty.hidden = false;
        return;
      }
      if (empty) empty.hidden = true;

      bookings.forEach((booking) => {
        const card = document.createElement("article");
        card.className = "partner-booking-item customer-trip-card";

        const title = document.createElement("strong");
        title.className = "customer-trip-title";
        title.textContent = booking.packages?.title || "Himalayan journey";

        const destination = document.createElement("p");
        destination.className = "customer-trip-destination";
        destination.textContent = booking.packages?.destination || "Destination to be confirmed";

        const details = document.createElement("div");
        details.className = "customer-trip-details";
        const date = document.createElement("span");
        date.textContent = booking.travel_date
          ? new Date(booking.travel_date + "T00:00:00").toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })
          : "Travel date pending";
        const travellers = document.createElement("span");
        travellers.textContent = (booking.traveller_count || 1) + " traveller(s)";
        details.append(date, travellers);
        if (booking.total_amount !== null && booking.total_amount !== undefined) {
          const amount = document.createElement("span");
          amount.textContent = "₹" + Number(booking.total_amount).toLocaleString("en-IN");
          details.append(amount);
        }

        const statusRow = document.createElement("div");
        statusRow.className = "customer-trip-statuses";
        const bookingStatus = document.createElement("span");
        bookingStatus.className = "package-status customer-trip-status";
        const rawBookingStatus = String(booking.status || "requested").toLowerCase();
        bookingStatus.textContent = "Trip: " + (bookingStatusLabels[rawBookingStatus] || rawBookingStatus.replaceAll("_", " "));
        const paymentStatus = document.createElement("span");
        paymentStatus.className = "package-status customer-trip-payment";
        const rawPaymentStatus = String(booking.payment_status || "unpaid").toLowerCase();
        paymentStatus.textContent = "Payment: " + (paymentStatusLabels[rawPaymentStatus] || rawPaymentStatus.replaceAll("_", " "));
        statusRow.append(bookingStatus, paymentStatus);
        card.append(title, destination, details, statusRow);

        const existingReview = reviewByBooking.get(booking.id);
        if (rawBookingStatus === "completed" && !existingReview) {
          const reviewForm = document.createElement("form");
          reviewForm.className = "trip-completion-form";
          const ratingLabel = document.createElement("label");
          ratingLabel.textContent = "Rate this trip";
          const ratingSelect = document.createElement("select");
          [5, 4, 3, 2, 1].forEach((value) => {
            const option = document.createElement("option");
            option.value = String(value);
            option.textContent = value + " / 5";
            ratingSelect.append(option);
          });
          ratingLabel.append(ratingSelect);
          const commentLabel = document.createElement("label");
          commentLabel.textContent = "Your feedback (optional)";
          const commentInput = document.createElement("textarea");
          commentInput.rows = 3;
          commentInput.maxLength = 1500;
          commentInput.placeholder = "Share what went well…";
          commentLabel.append(commentInput);
          const reviewButton = document.createElement("button");
          reviewButton.type = "submit";
          reviewButton.className = "button button-dark";
          reviewButton.textContent = "Submit review";
          const reviewMessage = document.createElement("p");
          reviewMessage.className = "dashboard-note";
          reviewForm.append(ratingLabel, commentLabel, reviewButton, reviewMessage);
          reviewForm.addEventListener("submit", async (event) => {
            event.preventDefault();
            if (reviewForm.dataset.submitting === "true") return;
            reviewForm.dataset.submitting = "true";
            reviewButton.disabled = true;
            reviewMessage.textContent = "Submitting review…";
            let reviewInsertError = null;
            try {
              const result = await supabaseClient.from("reviews").insert({
                booking_id: booking.id,
                customer_id: customerId,
                package_id: booking.package_id,
                rating: Number(ratingSelect.value),
                comment: commentInput.value.trim() || null,
                status: "pending"
              });
              reviewInsertError = result.error;
            } catch (_) {
              reviewInsertError = new Error("submission_failed");
            }
            if (reviewInsertError) {
              reviewMessage.textContent = "Your review could not be submitted. Please try again later.";
              delete reviewForm.dataset.submitting;
              reviewButton.disabled = false;
              return;
            }
            reviewMessage.textContent = "Review submitted. It will appear publicly after admin approval.";
            await loadCustomerBookings(customerId);
          });
          card.append(reviewForm);
        } else if (existingReview) {
          const reviewStatus = document.createElement("p");
          reviewStatus.className = "dashboard-note";
          reviewStatus.textContent = "Review submitted · " + (existingReview.status || "pending") + " moderation";
          card.append(reviewStatus);
        }

        if (booking.customer_notes) {
          const note = document.createElement("p");
          note.className = "customer-trip-note";
          note.textContent = "Your note: " + booking.customer_notes;
          card.append(note);
        }
        list.append(card);
      });
    } catch (error) {
      if (requestId !== customerBookingsRequest) return;
      if (count) count.textContent = "—";
      if (empty) empty.hidden = true;
      list.replaceChildren();
      const message = document.createElement("p");
      message.className = "dashboard-note customer-trip-error";
      message.setAttribute("role", "alert");
      message.textContent = "Your trip history could not be loaded. Please try again later.";
      list.append(message);
    }
  }

  async function syncDashboardAccess(session) {
    const requestToken = ++dashboardLoadToken;
    hideDashboards();
    currentSavedTourUserId = session?.user?.id || null;

    if (!session || !supabaseClient) return;

    try {
      const { data: profile, error: profileError } = await supabaseClient
        .from("profiles")
        .select("id, full_name, role, phone")
        .eq("id", session.user.id)
        .single();

      if (requestToken !== dashboardLoadToken) return;
      if (profileError || !profile) {
        throw profileError || new Error("Your account profile could not be verified.");
      }
      setMobileAccountTargets(profile.role);

      if (profile.role === "customer") {
        const nameField = document.getElementById("customerProfileName");
        const phoneField = document.getElementById("customerProfilePhone");
        if (nameField) nameField.value = profile.full_name || "";
        if (phoneField) phoneField.value = profile.phone || "";
        bindCustomerProfileForm(session);
      }

      const { data: partner, error: partnerError } = await supabaseClient
        .from("partners")
        .select("id, status, full_name, business_name, description, experience_years, service_region, profile_photo_url, instagram_url, youtube_url, gallery_urls")
        .eq("user_id", session.user.id)
        .maybeSingle();

      if (requestToken !== dashboardLoadToken) return;
      if (partnerError) throw partnerError;

      const customerDashboard = document.getElementById("dashboard");
      const partnerDashboard = document.getElementById("partnerDashboard");
      const adminDashboard = document.getElementById("adminDashboard");
      const roleStatus = document.getElementById("dashboardRoleStatus");

      // Admin access shortcut is visible only to a verified partner account.
      setBookingAdminOptionVisibility(profile.role === "partner");

      // Approved partners and admins should not see the public partner-registration CTA.
      setPartnerRegistrationVisibility(profile.role !== "partner" && profile.role !== "admin");

      if (profile.role === "admin") {
        if (adminDashboard) adminDashboard.hidden = false;
        await loadAdminPartnerApprovals();
        await loadAdminPackageApprovals();
        await loadAdminPackageEditRequests();
        await loadAdminPartnerProfileRequests();
        await Promise.all([loadAdminBookings(),loadTripCompletionReviews(),loadAdminFinance(),loadAdminSupport(),loadAdminAuditLog(),loadAdminUsers()]);
        return;
      }

      if (profile.role === "partner") {
        if (partnerDashboard) partnerDashboard.hidden = false;
        currentPartnerId = partner?.id || null;
        currentPartnerCanSubmit = partner?.status === "approved" && !!currentPartnerId;
        const packageForm = document.getElementById("partnerPackageForm");
        const packageEditor = document.getElementById("partnerPackageEditor");
        if (packageForm) packageForm.hidden = !currentPartnerCanSubmit;
        if (packageEditor) packageEditor.hidden = !currentPartnerCanSubmit;
        const packageMessage = document.getElementById("partnerPackageMessage");
        if (packageMessage && !currentPartnerCanSubmit) packageMessage.textContent = "Your partner profile must be approved before you can submit packages.";
        if (currentPartnerCanSubmit) {
          await Promise.all([
            loadPartnerPackages(currentPartnerId),
            loadPartnerBookings(currentPartnerId),
            loadPartnerTrips(currentPartnerId),
            loadPartnerEarnings(currentPartnerId),
            loadPartnerProfile(partner)
          ]);
        }
        const status = document.getElementById("partnerDashboardStatus");
        if (status) {
          status.textContent = !partner
            ? "Partner profile not found · contact support"
            : partner.status === "approved"
              ? "Approved partner · package tools enabled"
              : partner.status === "rejected"
                ? "Application not approved · contact support"
                : "Application under review · package tools locked";
        }
        return;
      }

      if (profile.role === "customer") {
        if (customerDashboard) customerDashboard.style.display = "block";
        if (roleStatus) roleStatus.textContent = "Customer area";
        migrateGuestSavedTours(session.user.id);
        await Promise.all([loadCustomerBookings(session.user.id), renderCustomerSavedTours(session.user.id)]);
        updatePublicSaveButtons(session.user.id);

        // Keep the customer workspace separate; show partner application status
        // in the customer role indicator instead of opening a second dashboard.
        if (partner && roleStatus) {
          roleStatus.textContent = partner.status === "approved"
            ? "Partner application approved · access setup pending"
            : partner.status === "rejected"
              ? "Partner application not approved"
              : "Partner application under review";
        }
        return;
      }

      throw new Error("Your account role could not be verified. Dashboard access is disabled.");
    } catch (error) {
      if (requestToken !== dashboardLoadToken) return;
      accountMessage.textContent =
        "Account access could not be verified. Dashboards are hidden for security. Please sign out and sign in again.";
    }
  }

  function setLoggedIn(session) {
    const loggedIn = !!session;
    const authSection = document.getElementById("login");
    const accountNavLink = document.querySelector(".desktop-nav .nav-cta");
    const mobileAccountLink = document.querySelector('.mobile-menu a[href="#/account"]');
    if (authSection) authSection.classList.toggle("is-authenticated", loggedIn && !isPasswordRecovery);
    if (accountNavLink) accountNavLink.textContent = loggedIn ? "My account" : "Sign in";
    if (mobileAccountLink) mobileAccountLink.textContent = loggedIn ? "My account / Profile" : "Sign in / Profile";
    if (isPasswordRecovery && loggedIn) {
      hasActiveSession = true;
      authArea.style.display = "block";
      accountArea.style.display = "none";
      hideDashboards();
      return;
    }
    hasActiveSession = loggedIn;

    authArea.style.display = loggedIn ? "none" : "block";
    accountArea.style.display = loggedIn ? "block" : "none";
    hideDashboards();

    if (loggedIn) {
      setBookingAdminOptionVisibility(false);
      userEmail.textContent = session.user.email || "Your account";
      const dashboardEmail = document.getElementById("dashboardEmail");
      if (dashboardEmail) dashboardEmail.textContent = session.user.email || "Not available";
      accountMessage.textContent = "";
      void syncDashboardAccess(session);
    } else {
      dashboardLoadToken++;
      setPartnerRegistrationVisibility(true);
      setBookingAdminOptionVisibility(false);
      userEmail.textContent = "";
      const dashboardEmail = document.getElementById("dashboardEmail");
      if (dashboardEmail) dashboardEmail.textContent = "—";
      accountMessage.textContent = "";
    }
  }

  // Guests must be sent to sign-in when they tap the Bookings tab.
  const mobileMenuToggle = document.querySelector(".mobile-menu-toggle");
  const mobileMenu = document.getElementById("mobileMenu");
  if (mobileMenuToggle && mobileMenu) {
    mobileMenuToggle.addEventListener("click", () => {
      const expanded = mobileMenuToggle.getAttribute("aria-expanded") === "true";
      mobileMenuToggle.setAttribute("aria-expanded", String(!expanded));
      mobileMenuToggle.setAttribute("aria-label", expanded ? "Open menu" : "Close menu");
      mobileMenu.hidden = expanded;
    });
    mobileMenu.querySelectorAll("a").forEach((link) => link.addEventListener("click", () => {
      mobileMenu.hidden = true;
      mobileMenuToggle.setAttribute("aria-expanded", "false");
      mobileMenuToggle.setAttribute("aria-label", "Open menu");
    }));
    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape" && !mobileMenu.hidden) {
        mobileMenu.hidden = true;
        mobileMenuToggle.setAttribute("aria-expanded", "false");
        mobileMenuToggle.setAttribute("aria-label", "Open menu");
      }
    });
  }

  document.querySelectorAll('.mobile-nav a[data-account-target]').forEach((mobileAccountLink) => {
    mobileAccountLink.addEventListener("click", () => {
      if (!hasActiveSession) return;
      document.querySelectorAll('.mobile-nav a[data-account-target]').forEach((link) => {
        if (link === mobileAccountLink) link.setAttribute("aria-current", "page");
        else link.removeAttribute("aria-current");
      });
      const target = mobileAccountLink.dataset.accountTarget;
      window.setTimeout(() => {
        document.getElementById(target)?.scrollIntoView({ behavior: "smooth", block: "start" });
      }, 350);
    });
  });

  function setAuthUnavailable(reason) {
    showMessage(reason);
    authArea?.querySelectorAll('form button[type="submit"], #forgotPasswordButton').forEach((button) => {
      button.disabled = true;
    });
  }

  if (!window.supabase) {
    setAuthUnavailable("Supabase library could not load. Please refresh the page.");
  } else if (
    !SUPABASE_URL.startsWith("https://") ||
    !SUPABASE_KEY.startsWith("sb_publishable_")
  ) {
    setAuthUnavailable("Account services are not configured correctly. Please contact support.");
  } else {
    supabaseClient = window.supabase.createClient(
      SUPABASE_URL,
      SUPABASE_KEY
    );

    void loadPublicApprovedPackages();

    // Check existing login
    supabaseClient.auth.getSession().then(({ data, error }) => {
      if (error) {
        showMessage(error.message || "Could not check your sign-in status. Please refresh and try again.");
        return;
      }
      setLoggedIn(data.session);
    }).catch((error) => {
      showMessage(error?.message || "Could not check your sign-in status. Please refresh and try again.");
    });

    const refreshEditRequests = document.getElementById("refreshPackageEditRequests");
    if (refreshEditRequests) refreshEditRequests.addEventListener("click", () => void loadAdminPackageEditRequests());

    // Login and Signup
    authForm.addEventListener("submit", async function(event) {
      event.preventDefault();

      if (isBusy) return;

      const email = document.getElementById("email").value.trim();
      const password = document.getElementById("password").value;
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
              data: { full_name: fullName }
            }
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
            password: password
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

    // Password reset email and secure recovery flow
    if (forgotPasswordButton) {
      forgotPasswordButton.addEventListener("click", async function() {
        const email = document.getElementById("email").value.trim();
        if (!email) {
          showMessage("Enter your email address first, then tap Forgot password.");
          document.getElementById("email").focus();
          return;
        }
        if (isBusy) return;
        isBusy = true;
        forgotPasswordButton.disabled = true;
        passwordResetMessage.textContent = "Sending password reset link…";
        try {
          const redirectTo = window.location.origin + window.location.pathname + "?flow=reset";
          const { error } = await supabaseClient.auth.resetPasswordForEmail(email, { redirectTo });
          if (error) throw error;
          passwordResetMessage.textContent = "If this email is registered, a password reset link has been sent. Check your inbox and spam folder.";
        } catch (error) {
          passwordResetMessage.textContent = error.message || "Could not send the reset email. Please try again.";
        } finally {
          isBusy = false;
          forgotPasswordButton.disabled = false;
        }
      });
    }

    if (passwordResetForm) {
      passwordResetForm.addEventListener("submit", async function(event) {
        event.preventDefault();
        const newPassword = document.getElementById("newPassword").value;
        if (newPassword.length < 6) {
          passwordResetMessage.textContent = "Password must be at least 6 characters.";
          return;
        }
        const updateButton = passwordResetForm.querySelector('button[type="submit"]');
        if (isBusy) return;
        isBusy = true;
        if (updateButton) updateButton.disabled = true;
        passwordResetMessage.textContent = "Updating your password…";
        try {
          const { error } = await supabaseClient.auth.updateUser({ password: newPassword });
          if (error) throw error;
          isPasswordRecovery = false;
          await supabaseClient.auth.signOut();
          passwordResetForm.reset();
          passwordResetForm.classList.add("hidden");
          authForm.classList.remove("hidden");
          if (switchArea) switchArea.classList.remove("hidden");
          if (forgotPasswordArea) forgotPasswordArea.classList.remove("hidden");
          passwordResetMessage.textContent = "Password updated successfully. Please sign in with your new password.";
          showMessage("");
          window.history.replaceState({}, document.title, window.location.pathname);
        } catch (error) {
          passwordResetMessage.textContent = error.message || "Could not update password. Please open the latest reset link and try again.";
        } finally {
          isBusy = false;
          if (updateButton) updateButton.disabled = false;
        }
      });
    }

    // Switch between Login and Signup
    switchButton.addEventListener("click", function() {
      setFormMode(!isSignup);
    });

    // Logout
    logoutButton.addEventListener("click", async function() {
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
const partnerForm = document.getElementById("partnerForm");
const partnerMessage = document.getElementById("partnerMessage");

if (partnerForm) {
  const partnerSubmitButton = partnerForm.querySelector('button[type="submit"]');
  const originalPartnerButtonText = partnerSubmitButton?.textContent || "Submit interest ↗";
  partnerForm.addEventListener("submit", async function(event) {
    event.preventDefault();
    if (isPartnerSubmitting) return;

    const field = (id) => document.getElementById(id);
    const phoneInput = field("partnerPhone");
    const experienceInput = field("partnerExperience");
    const phoneDigits = (phoneInput?.value || "").replace(/\D/g, "");
    const experienceRaw = experienceInput?.value.trim() || "";
    const experienceValue = Number(experienceRaw);
    const requiredValues = ["partnerFullName","partnerBusinessType","partnerState","partnerDistrict","partnerService","partnerRegion","partnerDescription"]
      .map((id) => field(id)?.value.trim() || "");
    const missingIndex = requiredValues.findIndex((value) => !value);
    if (missingIndex !== -1) {
      partnerMessage.textContent = "Please complete all required fields.";
      const ids = ["partnerFullName","partnerBusinessType","partnerState","partnerDistrict","partnerService","partnerRegion","partnerDescription"];
      field(ids[missingIndex])?.focus();
      return;
    }
    if (phoneDigits.length < 7 || phoneDigits.length > 15) {
      partnerMessage.textContent = "Please enter a valid phone number with 7 to 15 digits.";
      phoneInput?.focus();
      return;
    }
    if (!experienceRaw || !Number.isInteger(experienceValue) || experienceValue < 0) {
      partnerMessage.textContent = "Please enter experience as a whole number of years (0 or more).";
      experienceInput?.focus();
      return;
    }
    const services = (field("partnerService")?.value || "")
      .split(",").map((service) => service.trim()).filter(Boolean);
    if (!services.length) {
      partnerMessage.textContent = "Please enter at least one service.";
      field("partnerService")?.focus();
      return;
    }

    isPartnerSubmitting = true;
    if (partnerSubmitButton) {
      partnerSubmitButton.disabled = true;
      partnerSubmitButton.textContent = "Submitting…";
    }
    partnerMessage.textContent = "Submitting registration…";

    try {
      if (!supabaseClient) throw new Error("Registration service is unavailable. Please try again later.");
      const { data: userData, error: userError } = await supabaseClient.auth.getUser();
      if (userError || !userData.user) {
        partnerMessage.textContent = "Please sign in first.";
        return;
      }

      const partnerDetails = {
        full_name: field("partnerFullName").value.trim(),
        phone: phoneInput.value.trim(),
        business_name: field("partnerBusinessName").value.trim(),
        business_type: field("partnerBusinessType").value,
        state: field("partnerState").value.trim(),
        district: field("partnerDistrict").value.trim(),
        services,
        service_region: field("partnerRegion").value.trim(),
        experience_years: experienceValue,
        description: field("partnerDescription").value.trim()
      };

      const { data: existingPartner, error: lookupError } = await supabaseClient
        .from("partners").select("id").eq("user_id", userData.user.id).maybeSingle();
      if (lookupError) throw lookupError;

      if (existingPartner) {
        const { error } = await supabaseClient.from("partners").update(partnerDetails).eq("id", existingPartner.id);
        if (error) throw error;
      } else {
        const { error } = await supabaseClient.from("partners").insert({
          ...partnerDetails, user_id: userData.user.id, status: "pending"
        });
        if (error) throw error;
      }

      partnerMessage.textContent = "Registration submitted! Waiting for admin approval.";
      partnerForm.reset();
      const { data: sessionData, error: sessionError } = await supabaseClient.auth.getSession();
      if (sessionError) throw sessionError;
      await syncDashboardAccess(sessionData.session);
    } catch (error) {
      partnerMessage.textContent = "Registration could not be submitted. Please try again.";
    } finally {
      isPartnerSubmitting = false;
      if (partnerSubmitButton) {
        partnerSubmitButton.disabled = false;
        partnerSubmitButton.textContent = originalPartnerButtonText;
      }
    }
  });
}

    const refreshPartnerBookings = document.getElementById("refreshPartnerBookings");
    if (refreshPartnerBookings) {
      refreshPartnerBookings.addEventListener("click", () => {
        if (currentPartnerId) void loadPartnerBookings(currentPartnerId);
      });
    }

    const refreshPackageApprovals = document.getElementById("refreshPackageApprovals");
    if (refreshPackageApprovals) {
      refreshPackageApprovals.addEventListener("click", () => {
        void loadAdminPackageApprovals();
      });
    }

    const refreshPartnerApprovals = document.getElementById("refreshPartnerApprovals");
    if (refreshPartnerApprovals) {
      refreshPartnerApprovals.addEventListener("click", () => {
        void loadAdminPartnerApprovals();
      });
    }

    // Keep the page updated when login state changes
    supabaseClient.auth.onAuthStateChange((event, session) => {
      if (event === "PASSWORD_RECOVERY") {
        isPasswordRecovery = true;
        hasActiveSession = true;
        authArea.style.display = "block";
        accountArea.style.display = "none";
        hideDashboards();
        authForm.classList.add("hidden");
        if (switchArea) switchArea.classList.add("hidden");
        if (forgotPasswordArea) forgotPasswordArea.classList.add("hidden");
        if (passwordResetForm) passwordResetForm.classList.remove("hidden");
        passwordResetMessage.textContent = "Choose a new password for your account.";
        return;
      }
      setLoggedIn(session);
    });
  }
