import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm";

const SUPABASE_URL = "https://fzjbinygaoutnoflqhil.supabase.co";
const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_mDriyhrXvHib-dDlH9lKHQ_g3meTBun";
const supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);

const menuButton = document.querySelector(".menu-toggle");
const navigation = document.querySelector(".main-nav");

menuButton?.addEventListener("click", () => {
  const isOpen = navigation.classList.toggle("open");
  menuButton.setAttribute("aria-expanded", String(isOpen));
  menuButton.setAttribute("aria-label", isOpen ? "Close navigation" : "Open navigation");
});

navigation?.querySelectorAll("a").forEach((link) => {
  link.addEventListener("click", () => {
    navigation.classList.remove("open");
    menuButton?.setAttribute("aria-expanded", "false");
  });
});

document.querySelector("#year").textContent = new Date().getFullYear();

async function loadTeam() {
  const grid = document.querySelector("#team-grid");
  if (!grid) return;
  const { data, error } = await supabase
    .from("team_members")
    .select("id, full_name, position, bio, image_url, facebook_url, instagram_url, linkedin_url, tiktok_url, display_order")
    .eq("is_published", true)
    .order("display_order", { ascending: true });
  if (error) {
    grid.innerHTML = '<p class="team-loading">Our team profiles will be available soon.</p>';
    console.error("Team profiles could not be loaded:", error);
    return;
  }
  grid.replaceChildren();
  if (!data.length) {
    grid.innerHTML = '<p class="team-loading">Our team profiles will be available soon.</p>';
    return;
  }
  // Always place the Managing Director first, regardless of display_order.
  data.sort((a, b) => {
    const isDirector = (member) => /^managing\\s+director$/i.test(String(member.position || "").trim());
    const priority = Number(isDirector(b)) - Number(isDirector(a));
    return priority || (Number(a.display_order) - Number(b.display_order));
  });
  data.forEach((member) => {
    const card = document.createElement("article");
    card.className = "team-card";
    const portrait = document.createElement("div");
    portrait.className = "team-portrait";
    const image = document.createElement("img");
    image.src = member.image_url || "logo.svg";
    image.alt = member.full_name ? member.full_name + " profile photo" : "Elshan Events and Media team";
    image.loading = "lazy";
    image.onerror = () => { image.onerror = null; image.src = "logo.svg"; };
    portrait.append(image);
    const content = document.createElement("div");
    content.className = "team-card-content";
    const eyebrow = document.createElement("span");
    eyebrow.className = "team-card-eyebrow";
    eyebrow.textContent = "ELSHAN EVENTS & MEDIA";
    const name = document.createElement("h3");
    name.textContent = member.full_name || member.position || "Our team";
    const position = document.createElement("p");
    position.className = "team-position";
    position.textContent = member.position;
    const bio = document.createElement("p");
    bio.className = "team-bio";
    bio.textContent = member.bio || "Helping bring thoughtful events, hospitality and creative experiences to life.";
    content.append(eyebrow, name, position, bio);
    const socials = [
      ["facebook_url", "Facebook", "f"],
      ["instagram_url", "Instagram", "ig"],
      ["linkedin_url", "LinkedIn", "in"],
      ["tiktok_url", "TikTok", "♪"]
    ];
    const links = document.createElement("div");
    links.className = "team-social-links";
    socials.forEach(([field, label, short]) => {
      const raw = String(member[field] || "").trim();
      if (!raw.startsWith("https://") && !raw.startsWith("http://")) return;
      try {
        const url = new URL(raw);
        if (url.protocol !== "https:" && url.protocol !== "http:") return;
        const link = document.createElement("a");
        link.href = url.href;
        link.target = "_blank";
        link.rel = "noopener noreferrer";
        link.setAttribute("aria-label", label + " profile for " + (member.full_name || member.position));
        link.title = label;
        link.textContent = short;
        links.append(link);
      } catch (_) { /* Ignore invalid social profile URLs. */ }
    });
    if (links.childElementCount) content.append(links);
    card.append(portrait, content);
    grid.append(card);
  });
}

loadTeam();

// Premium portfolio: category filters, responsive cards and accessible photo lightbox.
const portfolioCategories = {
  weddings: "Weddings & Celebrations",
  corporate: "Corporate Events",
  catering: "Catering & Cafeteria",
  decor: "Event Decorations & Setups",
  "photo-video": "Photography & Videography",
  branding: "Graphic Design & Branding",
  "band-entertainment": "Band & Entertainment"
};
function portfolioCategory(value, title = "") {
  const text = (String(value || "") + " " + String(title || "")).toLowerCase();
  if (/band|entertainment|music|musician|dj|mc|emcee|performer|sound system/.test(text)) return "band-entertainment";
  if (/corporate|conference|business|office|seminar|workshop/.test(text)) return "corporate";
  if (/cater|food|cafeteria|meal|buffet|kitchen/.test(text)) return "catering";
  if (/photo|video|camera|film|media/.test(text)) return "photo-video";
  if (/graphic|design|brand|logo|poster|print/.test(text)) return "branding";
  if (/decor|floral|marquee|tent|setup|table|venue|stage|chair/.test(text)) return "decor";
  return "weddings";
}
function setupPortfolioLightbox() {
  if (document.querySelector("#portfolio-lightbox")) return;
  const dialog = document.createElement("dialog");
  dialog.id = "portfolio-lightbox";
  dialog.className = "portfolio-lightbox";
  dialog.innerHTML = '<form method="dialog"><button class="portfolio-lightbox-close" aria-label="Close image viewer">×</button></form><img alt=""><p></p>';
  document.body.append(dialog);
  dialog.addEventListener("click", event => { if (event.target === dialog) dialog.close(); });
  return dialog;
}
function initPortfolio() {
  const grid = document.querySelector(".gallery-grid");
  const filters = document.querySelector("#portfolio-filters");
  if (!grid || !filters) return;
  const sliderControls = document.querySelector(".portfolio-slider-controls");
  const counter = sliderControls?.querySelector("span");
  let selectedCategory = "all";
  let currentIndex = 0;
  let galleryPaused = false;
  const tiles = () => [...grid.querySelectorAll(".gallery-tile")];
  tiles().forEach(tile => {
    const label = tile.querySelector("figcaption")?.textContent || "";
    const alt = tile.querySelector("img")?.alt || "";
    tile.dataset.category = tile.dataset.category || portfolioCategory(label + " " + alt);
    const image = tile.querySelector("img");
    if (image) { image.tabIndex = 0; image.setAttribute("role", "button"); image.setAttribute("aria-label", "View " + label); }
  });
  function matchingTiles() {
    return tiles().filter(tile => selectedCategory === "all" || tile.dataset.category === selectedCategory);
  }
  function showSlide(index, direction = 1) {
    const available = matchingTiles();
    if (!available.length) {
      tiles().forEach(tile => { tile.hidden = true; tile.classList.remove("is-active"); });
      if (counter) counter.textContent = "No photos in this category yet";
      return;
    }
    currentIndex = (index + available.length) % available.length;
    tiles().forEach(tile => {
      const active = tile === available[currentIndex];
      tile.hidden = !active;
      tile.classList.toggle("is-active", active);
      if (active) {
        tile.style.setProperty("--slide-direction", direction < 0 ? "-1" : "1");
        const image = tile.querySelector("img");
        if (image) image.loading = "eager";
      }
    });
    if (counter) counter.textContent = (currentIndex + 1) + " / " + available.length;
  }
  function moveSlide(direction) { showSlide(currentIndex + direction, direction); }
  sliderControls?.addEventListener("click", event => {
    const button = event.target.closest("[data-gallery-direction]");
    if (button) moveSlide(Number(button.dataset.galleryDirection));
  });
  filters.addEventListener("click", event => {
    const button = event.target.closest("[data-filter]");
    if (!button) return;
    selectedCategory = button.dataset.filter;
    filters.querySelectorAll(".portfolio-filter").forEach(item => {
      const active = item === button;
      item.classList.toggle("active", active);
      item.setAttribute("aria-pressed", String(active));
    });
    showSlide(0, 1);
  });
  const dialog = setupPortfolioLightbox();
  function openImage(image) {
    if (!dialog || !image) return;
    const preview = dialog.querySelector("img");
    preview.src = image.currentSrc || image.src;
    preview.alt = image.alt || "Elshan Events portfolio image";
    dialog.querySelector("p").textContent = image.closest("figure")?.querySelector("figcaption")?.textContent || image.alt;
    if (!dialog.open) dialog.showModal();
  }
  grid.addEventListener("click", event => {
    const image = event.target.closest(".gallery-tile img");
    if (image) openImage(image);
  });
  grid.addEventListener("keydown", event => {
    const image = event.target.closest(".gallery-tile img");
    if (image && (event.key === "Enter" || event.key === " ")) { event.preventDefault(); openImage(image); }
  });
  const pause = () => { galleryPaused = true; };
  const resume = () => { galleryPaused = false; };
  [grid, sliderControls].filter(Boolean).forEach(element => {
    element.addEventListener("mouseenter", pause);
    element.addEventListener("mouseleave", resume);
    element.addEventListener("focusin", pause);
    element.addEventListener("focusout", resume);
    element.addEventListener("touchstart", pause, { passive: true });
    element.addEventListener("touchend", () => window.setTimeout(resume, 3000), { passive: true });
  });
  let touchStartX = null;
  grid.addEventListener("touchstart", event => { touchStartX = event.changedTouches[0]?.clientX ?? null; }, { passive: true });
  grid.addEventListener("touchend", event => {
    if (touchStartX === null) return;
    const delta = event.changedTouches[0].clientX - touchStartX;
    if (Math.abs(delta) > 45) moveSlide(delta < 0 ? 1 : -1);
    touchStartX = null;
  }, { passive: true });
  showSlide(0);
  window.setInterval(() => {
    if (!galleryPaused && !document.hidden && !dialog?.open) moveSlide(1);
  }, 4800);
}
async function loadGallery() {
  const grid = document.querySelector(".gallery-grid");
  if (!grid) return;
  const { data, error } = await supabase.from("gallery_items")
    .select("id, title, description, media_url, media_type, category, display_order, created_at")
    .eq("is_published", true).order("display_order", { ascending: true })
    .order("created_at", { ascending: false }).limit(100);
  if (error) console.error("Gallery uploads could not be loaded:", error);
  if (data?.length) {
    const fragment = document.createDocumentFragment();
    data.filter(item => item.media_type !== "video").forEach(item => {
      if (!item.media_url) return;
      const figure = document.createElement("figure");
      figure.className = "gallery-tile";
      figure.dataset.category = portfolioCategory(item.category, item.title);
      const image = document.createElement("img");
      image.src = item.media_url;
      image.alt = item.description || item.title || "Elshan Events portfolio photo";
      image.loading = "lazy";
      image.tabIndex = 0;
      image.setAttribute("role", "button");
      image.setAttribute("aria-label", "View " + image.alt);
      image.onerror = () => figure.remove();
      figure.append(image);
      const caption = document.createElement("figcaption");
      caption.textContent = item.title || portfolioCategories[figure.dataset.category];
      figure.append(caption);
      fragment.append(figure);
    });
    grid.append(fragment);
  }
  initPortfolio();
}
loadGallery();

// Public video showcase: displays published video uploads from the existing portfolio.
async function loadVideoShowcase() {
  const grid = document.querySelector("#video-showcase-grid");
  if (!grid) return;
  const { data, error } = await supabase.from("gallery_items")
    .select("id, title, description, media_url, category, created_at")
    .eq("is_published", true).eq("media_type", "video")
    .order("created_at", { ascending: false }).limit(24);
  if (error) {
    console.error("Video showcase could not be loaded:", error);
    grid.textContent = "Videos are temporarily unavailable. Please check back soon.";
    return;
  }
  grid.replaceChildren();
  if (!data?.length) {
    const empty = document.createElement("p");
    empty.className = "video-showcase-empty";
    empty.textContent = "Our event videos will appear here soon.";
    grid.append(empty);
    return;
  }
  data.forEach(item => {
    if (!item.media_url) return;
    const card = document.createElement("article");
    card.className = "video-showcase-card";
    const player = document.createElement("video");
    player.src = item.media_url;
    player.controls = true;
    player.preload = "metadata";
    player.playsInline = true;
    player.setAttribute("aria-label", item.title || "Elshan Events portfolio video");
    const details = document.createElement("div");
    details.className = "video-showcase-details";
    const title = document.createElement("h3");
    title.textContent = item.title || "Elshan Events video";
    details.append(title);
    if (item.category) {
      const category = document.createElement("p");
      category.textContent = item.category;
      details.append(category);
    }
    card.append(player, details);
    grid.append(card);
  });
}
loadVideoShowcase();


// Event budget calculator uses the published indicative starting prices.
const budgetRates = {
  "Catering Services": { rate: 800, unit: "guest" },
  "Cafeteria Services": { rate: 250, unit: "meal" },
  "Photography": { rate: 8000, unit: "package" },
  "Videography": { rate: 12000, unit: "package" },
  "Live Band": { rate: 20000, unit: "performance" },
  "MC Services": { rate: 5000, unit: "event" },
  "Event Decorations": { rate: 15000, unit: "setup" },
  "Graphic Design": { rate: 500, unit: "design" }
};
const budgetChecks = [...document.querySelectorAll("[data-budget-service]")];
const budgetTotal = document.querySelector("#budget-total");
const budgetSummary = document.querySelector("#budget-summary");
const budgetBreakdown = document.querySelector("#budget-breakdown");
const budgetUseButton = document.querySelector("#budget-use-estimate");
const money = amount => new Intl.NumberFormat("en-KE", { maximumFractionDigits: 0 }).format(amount);
let latestBudgetItems = [];
let latestBudgetTotal = 0;

function updateBudgetEstimate() {
  latestBudgetItems = budgetChecks.filter(check => check.checked).map(check => {
    const name = check.dataset.budgetService;
    const rate = budgetRates[name];
    const quantityInput = document.querySelector('[data-budget-quantity="' + name + '"]');
    const quantity = Math.max(1, Number(quantityInput?.value) || 1);
    if (quantityInput && Number(quantityInput.value) !== quantity) quantityInput.value = quantity;
    return { name, quantity, unit: rate.unit, rate: rate.rate, amount: rate.rate * quantity };
  });
  latestBudgetTotal = latestBudgetItems.reduce((sum, item) => sum + item.amount, 0);
  budgetTotal.textContent = "KSh " + money(latestBudgetTotal);
  budgetSummary.textContent = latestBudgetItems.length
    ? latestBudgetItems.length + " service" + (latestBudgetItems.length === 1 ? "" : "s") + " selected"
    : "Select one or more services to calculate your estimate.";
  budgetBreakdown.replaceChildren();
  latestBudgetItems.forEach(item => {
    const row = document.createElement("div");
    row.className = "budget-breakdown-row";
    const label = document.createElement("span");
    label.textContent = item.name + " · " + money(item.quantity) + " " + item.unit + (item.quantity === 1 ? "" : "s");
    const amount = document.createElement("strong");
    amount.textContent = "KSh " + money(item.amount);
    row.append(label, amount);
    budgetBreakdown.append(row);
  });
  budgetUseButton.disabled = !latestBudgetItems.length;
}
budgetChecks.forEach(check => {
  check.addEventListener("change", updateBudgetEstimate);
  const name = check.dataset.budgetService;
  document.querySelector('[data-budget-quantity="' + name + '"]')?.addEventListener("input", updateBudgetEstimate);
});
budgetUseButton?.addEventListener("click", () => {
  if (!latestBudgetItems.length) return;
  const enquiryForm = document.querySelector("#enquiry-form");
  const serviceSelect = enquiryForm?.elements.service;
  if (serviceSelect) {
    const selectedName = latestBudgetItems[0].name;
    serviceSelect.value = latestBudgetItems.length > 1
      ? "Multiple services"
      : (selectedName === "Catering Services" || selectedName === "Cafeteria Services"
        ? "Catering & Cafeteria"
        : selectedName === "Live Band" || selectedName === "MC Services"
          ? "Live Band & MC"
          : selectedName);
  }
  const catering = latestBudgetItems.find(item => item.name === "Catering Services");
  const cafeteria = latestBudgetItems.find(item => item.name === "Cafeteria Services");
  if (catering && enquiryForm?.elements.guest_count) enquiryForm.elements.guest_count.value = catering.quantity;
  const details = latestBudgetItems.map(item => item.name + ": " + item.quantity + " " + item.unit + " × KSh " + money(item.rate) + " = KSh " + money(item.amount)).join("\n");
  const messageField = enquiryForm?.elements.message;
  if (messageField) messageField.value = "Please prepare a formal quotation based on this estimated budget:\n" + details + "\nEstimated starting total: KSh " + money(latestBudgetTotal) + (cafeteria ? "\nCafeteria meals: " + cafeteria.quantity : "");
  enquiryForm?.scrollIntoView({ behavior: "smooth", block: "start" });
  if (messageField) messageField.focus({ preventScroll: true });
});
updateBudgetEstimate();

// Public event date availability checker. The database function exposes only a yes/no result.
const availabilityInput = document.querySelector("#availability-date");
const availabilityButton = document.querySelector("#check-availability");
const availabilityStatus = document.querySelector("#availability-status");
const useAvailableDate = document.querySelector("#use-available-date");
const eventDateField = document.querySelector('#enquiry-form [name="event_date"]');
const todayLocal = new Date();
const localDateString = [todayLocal.getFullYear(), String(todayLocal.getMonth()+1).padStart(2,"0"), String(todayLocal.getDate()).padStart(2,"0")].join("-");
if (availabilityInput) availabilityInput.min = localDateString;
let verifiedAvailableDate = null;
availabilityInput?.addEventListener("change", () => {
  verifiedAvailableDate = null;
  useAvailableDate.hidden = true;
  availabilityStatus.textContent = "Select Check date to verify this date.";
});
availabilityButton?.addEventListener("click", async () => {
  const selectedDate = availabilityInput.value;
  verifiedAvailableDate = null;
  useAvailableDate.hidden = true;
  if (!selectedDate) {
    availabilityStatus.textContent = "Please choose an event date first.";
    availabilityInput.focus();
    return;
  }
  if (selectedDate < localDateString) {
    availabilityStatus.textContent = "Please choose today or a future date.";
    return;
  }
  availabilityButton.disabled = true;
  availabilityButton.textContent = "Checking…";
  availabilityStatus.textContent = "Checking confirmed bookings and reserved dates…";
  try {
    const { data, error } = await supabase.rpc("check_event_date_available", { p_event_date: selectedDate });
    if (error) throw error;
    if (data === true) {
      verifiedAvailableDate = selectedDate;
      availabilityStatus.textContent = "This date currently appears available! Send an enquiry so our team can review and confirm it.";
      useAvailableDate.hidden = false;
    } else {
      availabilityStatus.textContent = "This date is currently unavailable or cannot be checked. Please choose another date or contact our team.";
    }
  } catch (error) {
    console.error("Date availability check failed:", error);
    availabilityStatus.textContent = "We couldn't check this date right now. Please contact our team to confirm availability.";
  } finally {
    availabilityButton.disabled = false;
    availabilityButton.textContent = "Check date ↗";
  }
});
useAvailableDate?.addEventListener("click", () => {
  if (!verifiedAvailableDate || !eventDateField) return;
  eventDateField.value = verifiedAvailableDate;
  eventDateField.scrollIntoView({ behavior: "smooth", block: "center" });
  eventDateField.focus({ preventScroll: true });
});

const form = document.querySelector("#enquiry-form");
const status = document.querySelector("#form-status");

form?.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!form.reportValidity()) return;

  const submitButton = form.querySelector('button[type="submit"]');
  const values = new FormData(form);
  submitButton.disabled = true;
  submitButton.textContent = "Sending...";
  status.textContent = "Sending your enquiry securely...";

  const guestCountValue = String(values.get("guest_count") || "").trim();
  const phone = String(values.get("phone") || "").trim();
  const referralCode = String(values.get("referred_by_code") || "").trim().toUpperCase();
  const trackingCode = Array.from(crypto.getRandomValues(new Uint8Array(10)), byte => byte.toString(16).padStart(2, "0")).join("").toUpperCase();
  const customerReferralCode = Array.from(crypto.getRandomValues(new Uint8Array(4)), byte => "0123456789ABCDEF"[byte % 16]).join("");
  const enquiry = {
    tracking_code: trackingCode,
    referral_code: customerReferralCode,
    referred_by_code: referralCode || null,
    name: String(values.get("name") || "").trim(),
    email: String(values.get("email") || "").trim(),
    phone,
    service: String(values.get("service") || "").trim(),
    event_date: String(values.get("event_date") || "").trim() || null,
    event_location: String(values.get("event_location") || "").trim() || null,
    guest_count: guestCountValue ? Number(guestCountValue) : null,
    message: String(values.get("message") || "").trim() || null
  };

  try {
    if (referralCode) {
      if (!/^[A-F0-9]{8}$/.test(referralCode)) throw new Error("Referral codes must contain exactly 8 letters or numbers.");
      const { data: validReferral, error: referralError } = await supabase.rpc("validate_referral_code", {
        p_code: referralCode,
        p_phone: phone
      });
      if (referralError) throw referralError;
      if (!validReferral) throw new Error("That referral code is invalid or belongs to the same phone number. Please check it and try again.");
    }
    const { error } = await supabase.from("enquiries").insert(enquiry);
    if (error) throw error;

    form.reset();
    status.textContent = "Thank you! Your enquiry has been received. Your tracking code is " + trackingCode + ". Your personal referral code is " + customerReferralCode + ". Share this code with friends. If they book using it, they receive KSh 500 off their booking. Once their booking is completed, you earn KSh 500 credit. Save your tracking code and use it with the same phone number in Track Booking to check updates.";
  } catch (error) {
    console.error("Enquiry submission failed:", error);
    status.textContent = error.message && /referral/i.test(error.message) ? error.message : "We couldn't send your enquiry just now. Please try again or contact us directly.";
  } finally {
    submitButton.disabled = false;
    submitButton.textContent = "Send Enquiry ↗";
  }
});

 
// Personal event countdown. The selected date stays on this device and is not saved.
const countdownInput = document.querySelector("#countdown-date");
const countdownStart = document.querySelector("#start-countdown");
const countdownStatus = document.querySelector("#countdown-status");
const countdownClock = document.querySelector("#countdown-clock");
let countdownTarget = null;
let countdownInterval = null;
const countdownParts = {
  days: document.querySelector("#countdown-days"),
  hours: document.querySelector("#countdown-hours"),
  minutes: document.querySelector("#countdown-minutes"),
  seconds: document.querySelector("#countdown-seconds")
};
function updateEventCountdown() {
  if (!countdownTarget) return;
  const remaining = countdownTarget.getTime() - Date.now();
  if (remaining <= 0) {
    countdownParts.days.textContent = "00";
    countdownParts.hours.textContent = "00";
    countdownParts.minutes.textContent = "00";
    countdownParts.seconds.textContent = "00";
    countdownStatus.textContent = "It's time! Your special event day has arrived.";
    clearInterval(countdownInterval);
    countdownInterval = null;
    return;
  }
  const totalSeconds = Math.floor(remaining / 1000);
  countdownParts.days.textContent = String(Math.floor(totalSeconds / 86400)).padStart(2, "0");
  countdownParts.hours.textContent = String(Math.floor((totalSeconds % 86400) / 3600)).padStart(2, "0");
  countdownParts.minutes.textContent = String(Math.floor((totalSeconds % 3600) / 60)).padStart(2, "0");
  countdownParts.seconds.textContent = String(totalSeconds % 60).padStart(2, "0");
  countdownStatus.textContent = "Your countdown is live. Every second brings the celebration closer!";
}
countdownStart?.addEventListener("click", () => {
  const selectedValue = countdownInput?.value;
  const target = selectedValue ? new Date(selectedValue) : null;
  if (!target || Number.isNaN(target.getTime())) {
    countdownStatus.textContent = "Please choose your event date and time first.";
    countdownInput?.focus();
    return;
  }
  if (target.getTime() <= Date.now()) {
    countdownStatus.textContent = "Please choose a future date and time.";
    countdownInput?.focus();
    return;
  }
  countdownTarget = target;
  countdownClock.hidden = false;
  if (countdownInterval) clearInterval(countdownInterval);
  updateEventCountdown();
  countdownInterval = setInterval(updateEventCountdown, 1000);
});
countdownInput?.addEventListener("change", () => {
  if (countdownInterval) clearInterval(countdownInterval);
  countdownInterval = null;
  countdownTarget = null;
  countdownClock.hidden = true;
  countdownStatus.textContent = "Select Start countdown to begin with your new event date.";
});


// Online quotation generator. Estimates are calculated locally from published starting rates.
const quoteRates = {
  "Catering Services": { rate: 800, unit: "guests" },
  "Cafeteria Services": { rate: 250, unit: "meals" },
  "Photography": { rate: 8000, unit: "package" },
  "Videography": { rate: 12000, unit: "package" },
  "Live Band": { rate: 20000, unit: "performance" },
  "MC Services": { rate: 5000, unit: "event" },
  "Event Decorations": { rate: 15000, unit: "setup" },
  "Graphic Design": { rate: 500, unit: "design" }
};
const quoteForm = document.querySelector("#quote-form");
const quoteStatus = document.querySelector("#quote-form-status");
const quotePreview = document.querySelector("#quotation-preview");
const quoteMoney = value => new Intl.NumberFormat("en-KE", { maximumFractionDigits: 0 }).format(value);
let currentQuote = null;

quoteForm?.addEventListener("submit", event => {
  event.preventDefault();
  const formValues = new FormData(quoteForm);
  const items = [...quoteForm.querySelectorAll("[data-quote-service]:checked")].map(check => {
    const name = check.dataset.quoteService;
    const rate = quoteRates[name];
    const quantityField = quoteForm.querySelector('[data-quote-quantity="' + name + '"]');
    const quantity = Math.max(1, Math.min(Number(quantityField?.max || 100000), Math.floor(Number(quantityField?.value) || 1)));
    if (quantityField) quantityField.value = quantity;
    return { name, rate: rate.rate, unit: rate.unit, quantity, amount: rate.rate * quantity };
  });
  if (!items.length) {
    quoteStatus.textContent = "Please select at least one service before generating your quotation.";
    return;
  }
  const total = items.reduce((sum, item) => sum + item.amount, 0);
  const now = new Date();
  const reference = "EL-" + now.getFullYear() + String(now.getMonth()+1).padStart(2,"0") + String(now.getDate()).padStart(2,"0") + "-" + Math.random().toString(36).slice(2,6).toUpperCase();
  currentQuote = {
    reference, prepared: now.toLocaleDateString("en-KE", { day:"numeric", month:"long", year:"numeric" }),
    name: String(formValues.get("client_name") || "").trim(),
    phone: String(formValues.get("client_phone") || "").trim(),
    email: String(formValues.get("client_email") || "").trim(),
    eventType: String(formValues.get("event_type") || "").trim(),
    date: String(formValues.get("event_date") || "").trim(),
    location: String(formValues.get("event_location") || "").trim(),
    guests: String(formValues.get("guest_count") || "").trim(),
    notes: String(formValues.get("extra_notes") || "").trim(),
    items, total
  };
  document.querySelector("#quote-reference").textContent = reference;
  document.querySelector("#quote-prepared").textContent = currentQuote.prepared;
  const clientDetails = document.querySelector("#quote-client-details");
  clientDetails.replaceChildren();
  const detailPairs = [
    ["Prepared for", currentQuote.name], ["Phone", currentQuote.phone], ["Email", currentQuote.email],
    ["Event", currentQuote.eventType], ["Event date", currentQuote.date], ["Location", currentQuote.location],
    ["Expected guests", currentQuote.guests], ["Additional details", currentQuote.notes]
  ].filter(pair => pair[1]);
  detailPairs.forEach(([label, value]) => {
    const p = document.createElement("p");
    const strong = document.createElement("strong");
    strong.textContent = label + ": ";
    p.append(strong, document.createTextNode(value));
    clientDetails.append(p);
  });
  const lines = document.querySelector("#quote-lines");
  lines.replaceChildren();
  items.forEach(item => {
    const tr = document.createElement("tr");
    [item.name, item.quantity + " " + item.unit, "KSh " + quoteMoney(item.rate), "KSh " + quoteMoney(item.amount)].forEach(value => {
      const td = document.createElement("td");
      td.textContent = value;
      tr.append(td);
    });
    lines.append(tr);
  });
  document.querySelector("#quote-total").textContent = "KSh " + quoteMoney(total);
  quotePreview.hidden = false;
  quoteStatus.textContent = "Your quotation is ready below. You can print it or save it as a PDF.";
  quotePreview.scrollIntoView({ behavior: "smooth", block: "start" });
});

document.querySelector("#quote-print")?.addEventListener("click", () => {
  if (!currentQuote) return;
  window.print();
});

document.querySelector("#quote-enquiry")?.addEventListener("click", () => {
  if (!currentQuote) return;
  const enquiry = document.querySelector("#enquiry-form");
  if (!enquiry) return;
  if (currentQuote.name) enquiry.elements.name.value = currentQuote.name;
  if (currentQuote.email) enquiry.elements.email.value = currentQuote.email;
  if (currentQuote.phone) enquiry.elements.phone.value = currentQuote.phone;
  if (currentQuote.date) enquiry.elements.event_date.value = currentQuote.date;
  if (currentQuote.location) enquiry.elements.event_location.value = currentQuote.location;
  if (currentQuote.guests) enquiry.elements.guest_count.value = currentQuote.guests;
  const names = currentQuote.items.map(item => item.name);
  enquiry.elements.service.value = names.length > 1 ? "Multiple services" :
    (names[0] === "Catering Services" || names[0] === "Cafeteria Services" ? "Catering & Cafeteria" :
    names[0] === "Live Band" || names[0] === "MC Services" ? "Live Band & MC" : names[0]);
  const breakdown = currentQuote.items.map(item => item.name + ": " + item.quantity + " " + item.unit + " × KSh " + quoteMoney(item.rate) + " = KSh " + quoteMoney(item.amount)).join("\n");
  enquiry.elements.message.value = "Please review my online quotation request. Reference: " + currentQuote.reference +
    (currentQuote.eventType ? "\nEvent type: " + currentQuote.eventType : "") +
    "\n" + breakdown + "\nEstimated starting total: KSh " + quoteMoney(currentQuote.total) +
    (currentQuote.notes ? "\nAdditional details: " + currentQuote.notes : "") +
    "\nI understand this is an indicative estimate and request your formal quotation.";
  enquiry.scrollIntoView({ behavior: "smooth", block: "start" });
  enquiry.elements.message.focus({ preventScroll: true });
});


// Event inspiration board: selecting an idea carries it into the existing enquiry form.
document.querySelectorAll(".inspiration-choose").forEach(button => {
  button.addEventListener("click", () => {
    const enquiry = document.querySelector("#enquiry-form");
    const message = enquiry?.querySelector('[name="message"]');
    const idea = button.dataset.inspiration || "";
    if (!enquiry || !message) return;
    const prefix = "Event inspiration: " + idea;
    const existing = message.value.trim();
    if (!existing.includes(prefix)) message.value = existing ? prefix + "\\n" + existing : prefix;
    enquiry.scrollIntoView({ behavior: "smooth", block: "start" });
    message.focus({ preventScroll: true });
  });
});


// Customer booking tracker. The database returns only status and basic event details
// after matching the private tracking code and the phone number supplied at booking.
const trackerForm = document.querySelector("#tracker-form");
const trackerStatus = document.querySelector("#tracker-status");
const trackerResult = document.querySelector("#tracker-result");
const trackerStatusText = {
  new: "Received — our team has your enquiry.",
  contacted: "Contacted — our team has reached out.",
  quoted: "Quotation sent — please check your phone or email.",
  confirmed: "Confirmed — your booking has been confirmed by our team.",
  completed: "Completed — thank you for choosing Elshan Events.",
  cancelled: "Cancelled — contact our team if you need assistance."
};
trackerForm?.addEventListener("submit", async event => {
  event.preventDefault();
  if (!trackerForm.reportValidity()) return;
  const values = new FormData(trackerForm);
  const code = String(values.get("tracking_code") || "").trim().toUpperCase();
  const phone = String(values.get("phone") || "").trim();
  const button = trackerForm.querySelector('button[type="submit"]');
  trackerResult.hidden = true;
  trackerResult.replaceChildren();
  trackerStatus.textContent = "Checking your enquiry securely…";
  button.disabled = true;
  try {
    const { data, error } = await supabase.rpc("track_customer_enquiry", {
      p_tracking_code: code,
      p_phone: phone
    });
    if (error) throw error;
    const record = Array.isArray(data) ? data[0] : data;
    if (!record) {
      trackerStatus.textContent = "We couldn't find a matching enquiry. Check your tracking code and enter the same phone number used when submitting it.";
      return;
    }
    const heading = document.createElement("h3");
    heading.textContent = trackerStatusText[record.enquiry_status] || "Your enquiry status has been updated.";
    const detail = document.createElement("p");
    detail.textContent = "Service: " + record.service +
      (record.event_date ? " · Event date: " + record.event_date : "") +
      " · Submitted: " + new Date(record.submitted_at).toLocaleDateString("en-KE", { day:"numeric", month:"short", year:"numeric" });
    const badge = document.createElement("span");
    badge.className = "tracker-state";
    badge.textContent = String(record.enquiry_status || "updated").toUpperCase();
    trackerResult.append(badge, heading, detail);
    trackerResult.hidden = false;
    trackerStatus.textContent = "Enquiry found. This status reflects the latest update made by our team.";
  } catch (error) {
    console.error("Booking tracker failed:", error);
    trackerStatus.textContent = "We couldn't check your enquiry right now. Please try again later or contact our team.";
  } finally {
    button.disabled = false;
  }
});

// Customer reviews: visitors can submit feedback, but only admin-approved reviews are public.
const reviewList = document.querySelector("#customer-reviews-list");
const reviewSummary = document.querySelector("#reviews-summary");
const reviewForm = document.querySelector("#customer-review-form");
const reviewFormStatus = document.querySelector("#review-form-status");

function reviewStars(rating) {
  return "★".repeat(Number(rating) || 0) + "☆".repeat(5 - (Number(rating) || 0));
}
async function loadCustomerReviews() {
  if (!reviewList) return;
  const { data, error } = await supabase.from("customer_reviews")
    .select("id, display_name, service, rating, review_text, created_at")
    .eq("status", "approved").order("created_at", { ascending: false }).limit(12);
  reviewList.replaceChildren();
  if (error) {
    console.error("Customer reviews could not be loaded:", error);
    reviewSummary.textContent = "Customer reviews are temporarily unavailable.";
    reviewList.textContent = "Please check back soon.";
    return;
  }
  if (!data?.length) {
    reviewSummary.textContent = "Be the first customer to share an approved review.";
    const empty = document.createElement("p");
    empty.className = "reviews-empty";
    empty.textContent = "No customer reviews have been published yet. If you have used our services, we would love to hear from you.";
    reviewList.append(empty);
    return;
  }
  const average = data.reduce((sum, item) => sum + Number(item.rating), 0) / data.length;
  reviewSummary.textContent = data.length + " published review" + (data.length === 1 ? "" : "s") + " · " + average.toFixed(1) + " / 5 average rating";
  data.forEach(item => {
    const card = document.createElement("article");
    card.className = "customer-review-card";
    const stars = document.createElement("div");
    stars.className = "customer-review-stars";
    stars.setAttribute("aria-label", item.rating + " out of 5 stars");
    stars.textContent = reviewStars(item.rating);
    const quote = document.createElement("p");
    quote.className = "customer-review-text";
    quote.textContent = "“" + item.review_text + "”";
    const name = document.createElement("strong");
    name.textContent = item.display_name;
    const service = document.createElement("small");
    service.textContent = item.service;
    const footer = document.createElement("div");
    footer.className = "customer-review-footer";
    footer.append(name, service);
    card.append(stars, quote, footer);
    reviewList.append(card);
  });
}
loadCustomerReviews();

reviewForm?.addEventListener("submit", async event => {
  event.preventDefault();
  if (!reviewForm.reportValidity()) return;
  const values = new FormData(reviewForm);
  if (String(values.get("website") || "").trim()) {
    reviewFormStatus.textContent = "Thank you. Your review has been received for checking.";
    reviewForm.reset();
    return;
  }
  const button = reviewForm.querySelector('button[type="submit"]');
  const payload = {
    display_name: String(values.get("display_name") || "").trim(),
    service: String(values.get("service") || "").trim(),
    rating: Number(values.get("rating")),
    review_text: String(values.get("review_text") || "").trim(),
    status: "pending"
  };
  button.disabled = true;
  reviewFormStatus.textContent = "Submitting your review…";
  try {
    const { error } = await supabase.from("customer_reviews").insert(payload);
    if (error) throw error;
    reviewForm.reset();
    reviewFormStatus.textContent = "Thank you for sharing your experience! Your review has been submitted and will appear after our team approves it.";
  } catch (error) {
    console.error("Customer review submission failed:", error);
    reviewFormStatus.textContent = "We couldn't submit your review right now. Please try again later.";
  } finally {
    button.disabled = false;
  }
});

