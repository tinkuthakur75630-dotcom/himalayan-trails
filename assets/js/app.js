// Supabase project details
  const SUPABASE_URL = "https://frehdsmrvfsrmmswcqnh.supabase.co";
  const SUPABASE_KEY = "sb_publishable_mMMvpGoZfRFUez0nyQpSag_Z7FRD4Pk";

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

  let isSignup = false;
  let supabaseClient = null;
  let isBusy = false;
  let isPartnerSubmitting = false;
  let hasActiveSession = false;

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
  }

  let dashboardLoadToken = 0;

  function hideDashboards() {
    const customerDashboard = document.getElementById("dashboard");
    const partnerDashboard = document.getElementById("partnerDashboard");
    const adminDashboard = document.getElementById("adminDashboard");

    if (customerDashboard) customerDashboard.style.display = "none";
    if (partnerDashboard) partnerDashboard.hidden = true;
    if (adminDashboard) adminDashboard.hidden = true;
  }

  async function syncDashboardAccess(session) {
    const requestToken = ++dashboardLoadToken;
    hideDashboards();

    if (!session || !supabaseClient) return;

    try {
      const { data: profile, error: profileError } = await supabaseClient
        .from("profiles")
        .select("id, full_name, role")
        .eq("id", session.user.id)
        .single();

      if (requestToken !== dashboardLoadToken) return;
      if (profileError || !profile) {
        throw profileError || new Error("Your account profile could not be verified.");
      }

      const { data: partner, error: partnerError } = await supabaseClient
        .from("partners")
        .select("id, status")
        .eq("user_id", session.user.id)
        .maybeSingle();

      if (requestToken !== dashboardLoadToken) return;
      if (partnerError) throw partnerError;

      const customerDashboard = document.getElementById("dashboard");
      const partnerDashboard = document.getElementById("partnerDashboard");
      const adminDashboard = document.getElementById("adminDashboard");
      const roleStatus = document.getElementById("dashboardRoleStatus");

      if (profile.role === "admin") {
        if (adminDashboard) adminDashboard.hidden = false;
        return;
      }

      if (profile.role === "partner") {
        if (partnerDashboard) partnerDashboard.hidden = false;
        const status = partnerDashboard?.querySelector(".dashboard-status");
        if (status) {
          status.textContent = partner?.status === "approved"
            ? "Approved partner"
            : "Partner access pending verification";
        }
        return;
      }

      if (profile.role === "customer") {
        if (customerDashboard) customerDashboard.style.display = "block";
        if (roleStatus) roleStatus.textContent = "Customer area";

        if (partner) {
          if (partnerDashboard) partnerDashboard.hidden = false;
          const status = partnerDashboard?.querySelector(".dashboard-status");
          if (status) {
            status.textContent = partner.status === "approved"
              ? "Partner approval recorded · account setup pending"
              : partner.status === "rejected"
                ? "Partner application not approved"
                : "Partner application pending · limited access";
          }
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
    hasActiveSession = loggedIn;

    authArea.style.display = loggedIn ? "none" : "block";
    accountArea.style.display = loggedIn ? "block" : "none";
    hideDashboards();

    if (loggedIn) {
      userEmail.textContent = session.user.email || "Your account";
      const dashboardEmail = document.getElementById("dashboardEmail");
      if (dashboardEmail) dashboardEmail.textContent = session.user.email || "Not available";
      accountMessage.textContent = "";
      void syncDashboardAccess(session);
    } else {
      dashboardLoadToken++;
      userEmail.textContent = "";
      const dashboardEmail = document.getElementById("dashboardEmail");
      if (dashboardEmail) dashboardEmail.textContent = "—";
      accountMessage.textContent = "";
    }
  }

  // Guests must be sent to sign-in when they tap the Bookings tab.
  const mobileBookingsLink = document.querySelector('.mobile-nav a[href="#dashboard"]');
  if (mobileBookingsLink) {
    mobileBookingsLink.addEventListener("click", (event) => {
      if (!hasActiveSession) {
        event.preventDefault();
        const loginSection = document.getElementById("login");
        if (window.location.hash !== "#login") window.location.hash = "login";
        loginSection?.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    });
  }

  if (!window.supabase) {
    showMessage("Supabase library could not load. Please refresh the page.");
  } else if (
    !SUPABASE_URL.startsWith("https://") ||
    !SUPABASE_KEY.startsWith("sb_publishable_")
  ) {
    showMessage("Please add your Supabase Publishable Key in the code.");
  } else {
    supabaseClient = window.supabase.createClient(
      SUPABASE_URL,
      SUPABASE_KEY
    );

    // Check existing login
    supabaseClient.auth.getSession().then(({ data, error }) => {
      if (error) {
        showMessage(error.message);
        return;
      }
      setLoggedIn(data.session);
    });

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

const partnerSubmitButton = partnerForm.querySelector('button[type="submit"]');

partnerForm.addEventListener("submit", async function(event) {
  event.preventDefault();

  if (isPartnerSubmitting) return;

  isPartnerSubmitting = true;
  if (partnerSubmitButton) {
    partnerSubmitButton.disabled = true;
    partnerSubmitButton.textContent = "Submitting...";
  }
  partnerMessage.textContent = "Submitting registration...";

  try {
    if (!supabaseClient) {
      throw new Error("Registration service is unavailable. Please try again later.");
    }

    const { data: userData, error: userError } =
      await supabaseClient.auth.getUser();

    if (userError || !userData.user) {
      partnerMessage.textContent = "Please sign in first.";
      return;
    }

    const services = document.getElementById("partnerService").value
      .split(",")
      .map(service => service.trim())
      .filter(Boolean);

    if (services.length === 0) {
      throw new Error("Please enter at least one service.");
    }

    const partnerDetails = {
      full_name: document.getElementById("partnerFullName").value.trim(),
      phone: document.getElementById("partnerPhone").value.trim(),
      business_name: document.getElementById("partnerBusinessName").value.trim(),
      business_type: document.getElementById("partnerBusinessType").value,
      state: document.getElementById("partnerState").value.trim(),
      district: document.getElementById("partnerDistrict").value.trim(),
      services: services,
      service_region: document.getElementById("partnerRegion").value.trim(),
      experience_years: Number(document.getElementById("partnerExperience").value),
      description: document.getElementById("partnerDescription").value.trim()
    };

    const { data: existingPartner, error: lookupError } = await supabaseClient
      .from("partners")
      .select("id")
      .eq("user_id", userData.user.id)
      .maybeSingle();

    if (lookupError) throw lookupError;

    if (existingPartner) {
      const { error } = await supabaseClient
        .from("partners")
        .update(partnerDetails)
        .eq("id", existingPartner.id);
      if (error) throw error;
    } else {
      const { error } = await supabaseClient
        .from("partners")
        .insert({
          ...partnerDetails,
          user_id: userData.user.id,
          status: "pending"
        });
      if (error) throw error;
    }

    partnerMessage.textContent =
      "Registration submitted! Waiting for admin approval.";

    partnerForm.reset();
    const { data: sessionData } = await supabaseClient.auth.getSession();
    await syncDashboardAccess(sessionData.session);

  } catch (error) {
    partnerMessage.textContent = error.message || "Registration failed. Please try again.";
  } finally {
    isPartnerSubmitting = false;
    if (partnerSubmitButton) {
      partnerSubmitButton.disabled = false;
      partnerSubmitButton.textContent = "Submit Partner Registration";
    }
  }
});
    
    // Keep the page updated when login state changes
    supabaseClient.auth.onAuthStateChange((event, session) => {
      setLoggedIn(session);
    });
  }
