/* LeadFlow Demo Core — Dual-Mode EN Runtime (Live Node API + Static Fallback) */

const STORAGE_LEADS_KEY = "leadflow_demo_leads_v1";
const STORAGE_OVERRIDES_KEY = "leadflow_brand_overrides_v1";
const HEX_COLOR_RE = /^#[0-9A-Fa-f]{6}$/;

const DEFAULT_LIVE_SHEET_URL =
  "https://docs.google.com/spreadsheets/d/1FsbrcGyClGGjwhWQB75bDYQKETOKX4slitzTnlZd6A8/edit?usp=sharing";

const TARGET_PROFILES = {
  "uk-clinic": {
    preset: "uk-clinic",
    brandName: "UK Private Medical Clinic",
    tagline:
      "Private GP consultations, health screenings, and specialist referrals. Instant triage, duplicate protection, Google Sheets + Calendar sync, and <5s appointment confirmation.",
    primaryColor: "#1B4332",
    accentColor: "#B45309",
    bookingLink: "https://cal.com/uk-private-clinic/gp-consult",
    crmTarget: "Google Sheets + Google Calendar",
    ownerAlertChannel: "Telegram + Front Desk Email",
  },
  "steek-lab": {
    preset: "clinic",
    brandName: "Steek Lab",
    tagline:
      "Reusable dental & vet clinic intake flow: AI priority triage, deduplication, Sheets/CRM sync, and <5s booking confirmation.",
    primaryColor: "#0F4C5C",
    accentColor: "#B45309",
    bookingLink: "https://cal.com/steeklab/20min",
    crmTarget: "Clinic CRM + Google Sheets",
    ownerAlertChannel: "Telegram · Steek Lab Ops",
  },
  automatch: {
    preset: "clinic",
    brandName: "AutoMatch SMB Demo",
    tagline:
      "US small-business inquiry qualification, duplicate protection, Google Sheets sync, and <5s appointment confirmation.",
    primaryColor: "#1D3557",
    accentColor: "#B45309",
    bookingLink: "https://useautomatch.com",
    crmTarget: "Google Sheets + Front Desk",
    ownerAlertChannel: "Telegram + Owner Alerts",
  },
  "austin-dental": {
    preset: "clinic",
    brandName: "Austin Dental Spa",
    tagline:
      "Cosmetic dentistry, porcelain veneers, and smile consultations in Austin. Instant priority triage and scheduling.",
    primaryColor: "#1B4332",
    accentColor: "#B45309",
    bookingLink: "https://www.austindentalspa.com/contact-us/",
    crmTarget: "Google Sheets + Front Desk",
    ownerAlertChannel: "Telegram · Austin Dental Spa",
  },
  "austin-implant": {
    preset: "clinic",
    brandName: "Austin Cosmetic & Implant Dentistry",
    tagline:
      "Implant and restorative consultations in Austin. Priority routing, duplicate check, and instant booking confirmation.",
    primaryColor: "#1E3A5F",
    accentColor: "#B45309",
    bookingLink: "https://austintopdentist.com/contact/",
    crmTarget: "Google Sheets + Front Desk",
    ownerAlertChannel: "Telegram · Implant Desk",
  },
  "boutique-re": {
    preset: "realestate",
    brandName: "The Boutique Real Estate",
    tagline:
      "Central Austin residential advisory. Instant buyer & seller lead scoring, duplicate protection, and tour scheduling.",
    primaryColor: "#1E3A5F",
    accentColor: "#9A6B2F",
    bookingLink: "https://www.theboutiquerealestate.com/contact/",
    crmTarget: "Google Sheets + CRM",
    ownerAlertChannel: "Telegram · Austin Agents",
  },
  "florence-re": {
    preset: "realestate",
    brandName: "Florence Realty Co.",
    tagline:
      "Denver boutique residential brokerage. Instant buyer/seller triage, duplicate check, and showing confirmation.",
    primaryColor: "#273B47",
    accentColor: "#9A6B2F",
    bookingLink: "https://www.florencerealtyco.com/contact",
    crmTarget: "Google Sheets + Broker Alerts",
    ownerAlertChannel: "Telegram · Florence Realty",
  },
};

const state = {
  runtimeMode: "checking", // "live" | "static"
  aiProvider: "deterministic-fallback",
  presets: [],
  activeSlug: "clinic",
  overrides: loadOverrides(),
  urlOverrides: {},
  isClientView: false,
  isClientLocked: false,
  leads: [],
  stats: emptyStats(),
  selectedLeadId: null,
  activeTab: "trace", // "trace" | "email" | "alert"
  submitting: false,
  retryingIds: new Set(),
};

const els = {
  presetButtons: () => Array.from(document.querySelectorAll("[data-preset]")),
  fillButtons: () => Array.from(document.querySelectorAll("[data-fill]")),
  toggleOutage: document.getElementById("toggle-outage"),
  runtimeDot: document.getElementById("runtime-dot"),
  runtimeLabel: document.getElementById("runtime-label"),
  btnToggleClientView: document.getElementById("btn-toggle-client-view"),
  btnOpenDrawer: document.getElementById("btn-open-drawer"),
  btnReset: document.getElementById("btn-reset"),

  clientBar: document.getElementById("client-bar"),
  clientBarLabel: document.getElementById("client-bar-label"),
  clientSheetLink: document.getElementById("client-sheet-link"),
  clientSheetLinkText: document.getElementById("client-sheet-link-text"),
  btnClientSample: document.getElementById("btn-client-sample"),
  btnShowOperator: document.getElementById("btn-show-operator"),

  formSheet: document.getElementById("form-sheet"),
  brandMonogram: document.getElementById("brand-monogram"),
  brandName: document.getElementById("brand-name"),
  brandTagline: document.getElementById("brand-tagline"),
  intakeForm: document.getElementById("intake-form"),
  dynamicFields: document.getElementById("dynamic-fields"),
  formError: document.getElementById("form-error"),
  btnSubmit: document.getElementById("btn-submit"),
  formFeedback: document.getElementById("form-feedback"),
  sheetSlaNote: document.getElementById("sheet-sla-note"),

  opsHeading: document.getElementById("ops-heading"),
  opsMeta: document.getElementById("ops-meta"),
  opsSheetLink: document.getElementById("ops-sheet-link"),
  opsSheetLinkText: document.getElementById("ops-sheet-link-text"),
  opsSlaChip: document.getElementById("ops-sla-chip"),
  sandboxNote: document.getElementById("sandbox-transparency-note"),
  btnRequestSetup: document.getElementById("btn-request-setup"),
  sampleLinkToast: document.getElementById("sample-link-toast"),
  kpiLabelTotal: document.getElementById("kpi-label-total"),
  kpiLabelHot: document.getElementById("kpi-label-hot"),
  kpiLabelSynced: document.getElementById("kpi-label-synced"),
  kpiLabelDup: document.getElementById("kpi-label-dup"),
  kpiTotal: document.getElementById("kpi-total"),
  kpiHot: document.getElementById("kpi-hot"),
  kpiSyncedRetried: document.getElementById("kpi-synced-retried"),
  kpiDuplicates: document.getElementById("kpi-duplicates"),

  panelTitleLeads: document.getElementById("panel-title-leads"),
  ledgerCount: document.getElementById("ledger-count"),
  ledgerTable: document.getElementById("ledger-table"),
  ledgerTbody: document.getElementById("ledger-tbody"),
  ledgerEmpty: document.getElementById("ledger-empty"),
  ledgerEmptyTitle: document.getElementById("ledger-empty-title"),
  ledgerEmptyCopy: document.getElementById("ledger-empty-copy"),
  thLead: document.getElementById("th-lead"),
  thIntent: document.getElementById("th-intent"),
  thPriority: document.getElementById("th-priority"),
  thStatus: document.getElementById("th-status"),
  thLatency: document.getElementById("th-latency"),
  thAction: document.getElementById("th-action"),

  inspectorLeadName: document.getElementById("inspector-lead-name"),
  inspectorLeadId: document.getElementById("inspector-lead-id"),
  inspectorHeaderActions: document.getElementById("inspector-header-actions"),
  inspectorTabs: () => Array.from(document.querySelectorAll("[data-tab]")),
  tabTrace: document.getElementById("tab-trace"),
  tabEmail: document.getElementById("tab-email"),
  tabAlert: document.getElementById("tab-alert"),
  inspectorEmpty: document.getElementById("inspector-empty"),
  paneTrace: document.getElementById("pane-trace"),
  paneEmail: document.getElementById("pane-email"),
  paneAlert: document.getElementById("pane-alert"),
  traceStepRail: document.getElementById("trace-step-rail"),
  traceMetaGrid: document.getElementById("trace-meta-grid"),
  traceErrorRow: document.getElementById("trace-error-row"),
  emailEnvelope: document.getElementById("email-envelope"),
  emailBody: document.getElementById("email-body"),
  emailCtaRow: document.getElementById("email-cta-row"),
  alertHeaderRow: document.getElementById("alert-header-row"),
  alertKvList: document.getElementById("alert-kv-list"),

  drawerScrim: document.getElementById("drawer-scrim"),
  brandDrawer: document.getElementById("brand-drawer"),
  btnCloseDrawer: document.getElementById("btn-close-drawer"),
  btnRestoreDefaults: document.getElementById("btn-restore-defaults"),
  btnDrawerDone: document.getElementById("btn-drawer-done"),
  customBrandName: document.getElementById("custom-brand-name"),
  customTagline: document.getElementById("custom-tagline"),
  customPrimaryPicker: document.getElementById("custom-primary-picker"),
  customPrimaryHex: document.getElementById("custom-primary-hex"),
  customAccentPicker: document.getElementById("custom-accent-picker"),
  customAccentHex: document.getElementById("custom-accent-hex"),
  customBookingLink: document.getElementById("custom-booking-link"),
  customCrmTarget: document.getElementById("custom-crm-target"),
  customWebhookUrl: document.getElementById("custom-webhook-url"),
  customSheetUrl: document.getElementById("custom-sheet-url"),
};

const COPY = {
  clientBarLabel: "Interactive Demo",
  clientBarLiveLabel: "Live Sheet Connected",
  viewLiveSheet: "Sample 27-Col Sheet",
  sandboxNote: "Browser sandbox preview · Production syncs directly to your Google Workspace",
  liveWebhookNote: "Live webhook connected · Syncing directly to your Google Workspace",
  sampleBookingNotice:
    "Sample booking URL — replaced with your live Cal.com / Calendly link during 48h setup",
  engineOfflineSafe: "Instant Triage Engine (Offline-Safe)",
  fillSample: "Fill Sample Inquiry",
  operatorTools: "Operator Tools",
  opsHeading: "Operations Ledger",
  kpiTotal: "Total Leads",
  kpiHot: "Hot Priority",
  kpiSynced: "Synced / Retried",
  kpiDup: "Duplicates Caught",
  capturedLeads: "Captured Leads",
  thLead: "Lead",
  thIntent: "Intent",
  thPriority: "Priority",
  thStatus: "Status",
  thLatency: "Latency",
  thAction: "Action",
  noLeadSelected: "No lead selected",
  tabTrace: "Pipeline Trace (6)",
  tabEmail: "Client Email",
  tabAlert: "Owner Alert",
  retryBtn: "Retry",
  retrySyncBtn: "Retry Sync",
  retryingBtn: "Retrying...",
  emptyTitle: (brand) => `No leads captured for ${brand} yet.`,
  emptyCopyClient:
    'Click "Fill Sample Inquiry" above or submit the inquiry form on the left to watch live lead triage, duplicate protection, and instant confirmation.',
  emptyCopyOperator:
    "Click Fill Hot Lead in the top operator strip or submit the client form on the left to observe live 6-step triage, deduplication, and CRM sync.",
  inspectorEmpty:
    "Submit an inquiry or select any row in the ledger above to inspect its 6-step pipeline trace, auto-dispatched client email, and owner alert payload.",
  statusLabels: {
    Synced: "Synced",
    Retried: "Retried",
    Failed: "Failed",
    Duplicate_Merged: "Duplicate_Merged",
  },
  stepNames: {
    webhook_intake: "webhook_intake",
    ai_triage: "ai_triage",
    dedupe_check: "dedupe_check",
    crm_sheet_sync: "crm_sheet_sync",
    instant_email_booking: "instant_email_booking",
    owner_telegram_alert: "owner_telegram_alert",
  },
  stepStatusLabels: {
    ok: "ok",
    retried: "retried",
    failed: "failed",
    skipped: "skipped",
  },
  traceReason: "Triage Reason",
  traceNextAction: "Recommended Next Action",
  traceDedupeKey: "Deduplication Key",
  traceEngine: "Engine & Attempts",
  emailFrom: "From",
  emailTo: "To",
  emailSubject: "Subject",
  emailDelivery: "Delivery",
  alertContact: "Contact",
  alertService: "Service",
  alertIntentScore: "Intent & Score",
  alertReason: "Triage Reason",
  alertNextAction: "Next Action",
  alertCrmRow: "CRM Row",
  alertBookingLink: "Booking Link",
};

/* ==========================================================================
   Utilities
   ========================================================================== */

function emptyStats() {
  return {
    total: 0,
    hot: 0,
    warm: 0,
    cold: 0,
    synced: 0,
    retried: 0,
    failed: 0,
    duplicatesMerged: 0,
  };
}

function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function safeHref(rawUrl) {
  const value = String(rawUrl || "").trim();
  if (/^https?:\/\//i.test(value)) {
    return value;
  }
  return "https://cal.com";
}

function stripProtocol(rawUrl) {
  return String(rawUrl || "").replace(/^https?:\/\//i, "").replace(/\/+$/, "");
}

const SAMPLE_BOOKING_HOSTS_RE = /^https?:\/\/(?:www\.)?cal\.com\/(?:uk-private-clinic\/gp-consult|steeklab\/20min|harborview-dental\/consultation|mercer-hayes\/private-tour|leadflow\/|[^/]+\/consult)(?:\/|\?|$)/i;

function isSampleBookingUrl(rawUrl) {
  const val = String(rawUrl || "").trim();
  return SAMPLE_BOOKING_HOSTS_RE.test(val);
}

function formatEngineName(engine) {
  const raw = String(engine || "").trim();
  if (!raw || raw === "deterministic-fallback") {
    return COPY.engineOfflineSafe;
  }
  return raw;
}

function sanitizeTraceDetail(detail) {
  return String(detail || "").replace(/\bdeterministic-fallback\b/gi, COPY.engineOfflineSafe);
}

let sampleToastTimer = null;
function showSampleBookingNotice() {
  if (!els.sampleLinkToast) return;
  els.sampleLinkToast.textContent = COPY.sampleBookingNotice;
  els.sampleLinkToast.hidden = false;
  if (sampleToastTimer) clearTimeout(sampleToastTimer);
  sampleToastTimer = setTimeout(() => {
    if (els.sampleLinkToast) els.sampleLinkToast.hidden = true;
  }, 4500);
}

function normalizeEmail(email) {
  return String(email || "").trim().toLowerCase();
}

function normalizePhone(phone) {
  return String(phone || "").replace(/\D+/g, "");
}

function formatIntent(intent) {
  const map = {
    Book_Now: "Book Now",
    Request_Quote: "Request Quote",
    Ask_Question: "Ask Question",
    Spam_Or_Irrelevant: "Irrelevant",
  };
  return map[intent] || String(intent || "Unknown").replace(/_/g, " ");
}

function formatTime(isoString) {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) {
    return "--:--:--";
  }
  return date.toLocaleTimeString("en-GB", {
    hour12: false,
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

function totalPipelineMs(steps) {
  if (!Array.isArray(steps) || steps.length === 0) {
    return 0;
  }
  return Math.round(steps.reduce((sum, item) => sum + (Number(item.ms) || 0), 0));
}

function computeStats(leads) {
  const stats = emptyStats();
  for (const item of leads) {
    stats.total += 1;
    const priority = item?.triage?.priority;
    if (priority === "Hot") stats.hot += 1;
    else if (priority === "Warm") stats.warm += 1;
    else if (priority === "Cold") stats.cold += 1;

    if (item.syncStatus === "Synced") stats.synced += 1;
    else if (item.syncStatus === "Retried") stats.retried += 1;
    else if (item.syncStatus === "Failed") stats.failed += 1;
    else if (item.syncStatus === "Duplicate_Merged") stats.duplicatesMerged += 1;
  }
  return stats;
}

function loadOverrides() {
  try {
    const raw = localStorage.getItem(STORAGE_OVERRIDES_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function saveOverrides() {
  try {
    localStorage.setItem(STORAGE_OVERRIDES_KEY, JSON.stringify(state.overrides));
  } catch {
    // Ignore storage quota errors in restricted sandboxes
  }
}

function loadStaticLeads() {
  try {
    const raw = localStorage.getItem(STORAGE_LEADS_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveStaticLeads(allLeads) {
  try {
    localStorage.setItem(STORAGE_LEADS_KEY, JSON.stringify(allLeads));
  } catch {
    // Ignore storage quota errors
  }
}

function getBasePreset(slug = state.activeSlug) {
  return state.presets.find((item) => item.slug === slug) || state.presets[0] || null;
}

function normalizeHexParam(raw) {
  const cleaned = String(raw || "").trim().replace(/^#+/, "");
  if (/^[0-9A-Fa-f]{6}$/.test(cleaned)) {
    return `#${cleaned.toUpperCase()}`;
  }
  if (/^[0-9A-Fa-f]{3}$/.test(cleaned)) {
    const expanded = cleaned
      .split("")
      .map((ch) => ch + ch)
      .join("");
    return `#${expanded.toUpperCase()}`;
  }
  return null;
}

function slugifyBrand(raw) {
  return String(raw || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 36);
}

function normalizeHttpUrlParam(raw) {
  const cleaned = String(raw || "").trim();
  if (!cleaned) return null;
  if (/^https?:\/\//i.test(cleaned)) return cleaned;
  if (/^localhost(:\d+)?(\/.*)?$/i.test(cleaned) || /^127\.0\.0\.1(:\d+)?(\/.*)?$/i.test(cleaned)) {
    return `http://${cleaned}`;
  }
  if (/^[a-z0-9.-]+\.[a-z]{2,}(\/.*)?$/i.test(cleaned)) {
    return `https://${cleaned}`;
  }
  return null;
}

function extractUrlQueryOverrides(params, targetProfile = null) {
  const overrides = {};
  if (targetProfile) {
    if (targetProfile.brandName) overrides.brandName = targetProfile.brandName;
    if (targetProfile.tagline) overrides.tagline = targetProfile.tagline;
    if (targetProfile.primaryColor) overrides.primaryColor = targetProfile.primaryColor;
    if (targetProfile.accentColor) overrides.accentColor = targetProfile.accentColor;
    if (targetProfile.bookingLink) overrides.bookingLink = targetProfile.bookingLink;
    if (targetProfile.crmTarget) overrides.crmTarget = targetProfile.crmTarget;
    if (targetProfile.ownerAlertChannel) overrides.ownerAlertChannel = targetProfile.ownerAlertChannel;
  }

  const brand = (params.get("brand") ?? params.get("brandName") ?? "").trim();
  const tagline = (params.get("tagline") ?? "").trim();
  const primary = normalizeHexParam(params.get("color") ?? params.get("primaryColor"));
  const accent = normalizeHexParam(params.get("accent") ?? params.get("accentColor"));
  const booking = normalizeHttpUrlParam(params.get("booking") ?? params.get("bookingLink"));
  const crm = (params.get("crm") ?? params.get("crmTarget") ?? "").trim();
  const alert = (params.get("alert") ?? params.get("ownerAlertChannel") ?? "").trim();
  const webhook = normalizeHttpUrlParam(params.get("webhook") ?? params.get("webhookUrl"));
  const sheet = normalizeHttpUrlParam(params.get("sheet") ?? params.get("sheetUrl"));

  if (brand) {
    overrides.brandName = brand;
    if (!tagline && !overrides.tagline) {
      overrides.tagline = `Submit your inquiry for ${brand}. Instant qualification, duplicate protection, and scheduling confirmation in under 5 seconds.`;
    }
    if (!booking && !overrides.bookingLink) {
      const slug = slugifyBrand(brand) || "team";
      overrides.bookingLink = `https://cal.com/${slug}/consult`;
    }
    if (!alert && !overrides.ownerAlertChannel) {
      overrides.ownerAlertChannel = `Telegram · ${brand}`;
    }
  }
  if (tagline) overrides.tagline = tagline;
  if (primary) overrides.primaryColor = primary;
  if (accent) overrides.accentColor = accent;
  if (booking) overrides.bookingLink = booking;
  if (crm) overrides.crmTarget = crm;
  if (alert) overrides.ownerAlertChannel = alert;
  if (webhook) overrides.webhookUrl = webhook;
  if (sheet) overrides.sheetUrl = sheet;

  return overrides;
}

function getEffectiveConfig(slug = state.activeSlug) {
  const base = getBasePreset(slug);
  if (!base) return null;
  const savedOv = state.overrides[base.slug] || {};
  const urlOv = state.urlOverrides[base.slug] || {};
  const ov = { ...savedOv, ...urlOv };
  return {
    ...base,
    market: "EN",
    brandName: ov.brandName !== undefined ? ov.brandName : base.brandName,
    tagline: ov.tagline !== undefined ? ov.tagline : base.tagline,
    primaryColor: HEX_COLOR_RE.test(ov.primaryColor || "") ? ov.primaryColor : base.primaryColor,
    accentColor: HEX_COLOR_RE.test(ov.accentColor || "") ? ov.accentColor : base.accentColor,
    bookingLink: ov.bookingLink !== undefined ? ov.bookingLink : base.bookingLink,
    crmTarget: ov.crmTarget !== undefined ? ov.crmTarget : base.crmTarget,
    ownerAlertChannel:
      ov.ownerAlertChannel !== undefined ? ov.ownerAlertChannel : base.ownerAlertChannel,
    webhookUrl: ov.webhookUrl !== undefined ? ov.webhookUrl : "",
    sheetUrl: ov.sheetUrl !== undefined ? ov.sheetUrl : DEFAULT_LIVE_SHEET_URL,
  };
}

async function fetchJsonWithTimeout(url, options = {}, timeoutMs = 4000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(url, { ...options, signal: controller.signal });
    const text = await response.text();
    let json = null;
    try {
      json = text ? JSON.parse(text) : null;
    } catch {
      json = null;
    }
    return { ok: response.ok, status: response.status, json };
  } finally {
    clearTimeout(timer);
  }
}

/* ==========================================================================
   Static Fallback Deterministic Engine (mirrors contracts/api-contract.md)
   ========================================================================== */

function runStaticTriage(lead, config) {
  const text = `${lead.serviceNeeded || ""} ${lead.message || ""}`.toLowerCase();

  const spamPattern = /\b(seo blast|crypto signal|buy followers|backlinks|casino|viagra|lottery)\b/i;
  const hotBookPattern =
    /\b(book|schedule|scan|showing|tour|appointment|urgent|emergency|same-day|gp|today|tomorrow|friday|thursday|saturday|this week|this month|pre-approved|cash|ready to start|immediately|bupa|axa)\b/i;
  const quotePattern =
    /\b(price|pricing|quote|cost|fees?|estimate|ballpark|financing|curious|planning ahead|autumn|summer|next month|later)\b/i;

  let intent = "Ask_Question";
  let priority = "Cold";
  let score = 38;
  let confidence = 0.84;
  let reason = "General inquiry without explicit booking window or budget readiness.";
  let nextAction = "Send concise service overview and offer an introductory discovery slot.";

  if (spamPattern.test(text)) {
    intent = "Spam_Or_Irrelevant";
    priority = "Cold";
    score = 12;
    confidence = 0.95;
    reason = "Detected unsolicited promotional wording unrelated to core services.";
    nextAction = "Archive in low-priority queue and suppress owner alert.";
  } else if (hotBookPattern.test(text)) {
    intent = "Book_Now";
    priority = "Hot";
    score = 94;
    confidence = 0.96;
    reason = "Explicit booking window, immediate readiness, and qualified service fit.";
    nextAction = "Dispatch instant calendar booking email and escalate immediately to owner channel.";
  } else if (quotePattern.test(text)) {
    intent = "Request_Quote";
    priority = "Warm";
    score = 68;
    confidence = 0.91;
    reason = "Explicit pricing inquiry with mid-term planning horizon; high conversion potential.";
    nextAction = "Send transparent pricing range with direct booking link and follow up in 24h.";
  }

  const firstName = String(lead.fullName || "").trim().split(/\s+/)[0] || "there";
  const service = lead.serviceNeeded || "your inquiry";
  const brand = config.brandName;
  const bookingUrl = config.bookingLink;

  const replySubject = `${brand}: Next steps for your ${service}`;
  const replyDraft = `Hi ${firstName},\n\nThank you for reaching out to ${brand} regarding ${service}. We received your inquiry and reviewed your notes right away.\n\nTo lock in your preferred window without back-and-forth, choose a time directly on our calendar below:\n${bookingUrl}\n\nReply directly to this email if you would like to add any extra details before we meet.\n\nWarm regards,\n${brand} Concierge`;

  return {
    intent,
    priority,
    score,
    confidence,
    reason,
    nextAction,
    replySubject,
    replyDraft,
    engineUsed: "deterministic-fallback",
  };
}

function isAllowedWebhookUrl(rawUrl) {
  const value = String(rawUrl || "").trim();
  if (!value) return false;
  try {
    const parsed = new URL(value);
    if (parsed.protocol === "https:") return true;
    if (
      parsed.protocol === "http:" &&
      (parsed.hostname === "127.0.0.1" || parsed.hostname === "localhost")
    ) {
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

async function dispatchStaticWebhook(webhookUrl, payload) {
  const startedAt = performance.now();
  let parsedUrl;
  try {
    parsedUrl = new URL(webhookUrl);
  } catch {
    return {
      ok: false,
      ms: Math.round(performance.now() - startedAt),
      detail: "Invalid webhook URL format",
      error: "Invalid webhook URL format.",
    };
  }

  const isGas = parsedUrl.hostname.toLowerCase().endsWith("script.google.com");
  const serialized = JSON.stringify(payload);

  const attemptPost = async (headers, mode = "cors") => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 12000);
    try {
      const resp = await fetch(webhookUrl, {
        method: "POST",
        mode,
        headers,
        body: serialized,
        signal: controller.signal,
      });
      const elapsed = Math.max(12, Math.round(performance.now() - startedAt));
      if (mode === "no-cors" || resp.type === "opaque") {
        return {
          ok: true,
          opaque: true,
          status: 200,
          ms: elapsed,
          detail: `Live webhook POST sent to ${parsedUrl.hostname} (opaque CORS response)`,
        };
      }
      const rawText = await resp.text();
      let json = null;
      try {
        json = rawText ? JSON.parse(rawText) : null;
      } catch {
        json = null;
      }
      if (!resp.ok || (json && json.ok === false)) {
        const msg = json?.error || `HTTP ${resp.status} ${resp.statusText || ""}`.trim();
        return {
          ok: false,
          status: resp.status,
          ms: elapsed,
          detail: `Live webhook failed: ${msg}`,
          error: `Live webhook rejected payload (${msg}). Click Retry to try again.`,
        };
      }
      return {
        ok: true,
        opaque: false,
        status: resp.status,
        ms: elapsed,
        json,
        detail: `Synced live to ${parsedUrl.hostname} (HTTP ${resp.status})`,
      };
    } finally {
      clearTimeout(timer);
    }
  };

  try {
    const primaryHeaders = isGas
      ? { "Content-Type": "text/plain;charset=utf-8" }
      : { "Content-Type": "application/json" };
    return await attemptPost(primaryHeaders, "cors");
  } catch (err) {
    if (err?.name !== "AbortError") {
      try {
        return await attemptPost({ "Content-Type": "text/plain;charset=utf-8" }, "no-cors");
      } catch (fallbackErr) {
        const elapsed = Math.max(12, Math.round(performance.now() - startedAt));
        const reason = fallbackErr?.message || err?.message || "Network error";
        return {
          ok: false,
          ms: elapsed,
          detail: `Live webhook unreachable (${reason})`,
          error: `Could not reach live webhook (${reason}). Click Retry to try again.`,
        };
      }
    }
    const elapsed = Math.max(12, Math.round(performance.now() - startedAt));
    return {
      ok: false,
      ms: elapsed,
      detail: "Live webhook request timed out (>12s)",
      error: "Live webhook request timed out (>12s). Click Retry to recover.",
    };
  }
}

async function staticIntakeAsync(payload, config) {
  const lead = payload.lead || {};
  const fullName = String(lead.fullName || "").trim();
  const email = String(lead.email || "").trim();
  const phone = String(lead.phone || "").trim();

  if (!fullName || (!email && !phone)) {
    return {
      ok: false,
      error: "Full name and at least one contact method (email or phone) are required.",
    };
  }

  const allLeads = loadStaticLeads();
  const normEmail = normalizeEmail(email);
  const normPhone = normalizePhone(phone);
  const dedupeKey = normEmail ? `email:${normEmail}` : `phone:${normPhone}`;

  const existingIndex = allLeads.findIndex((item) => {
    if (item.presetSlug !== config.slug) return false;
    const itemEmail = normalizeEmail(item.lead?.email);
    const itemPhone = normalizePhone(item.lead?.phone);
    return (normEmail && itemEmail && normEmail === itemEmail) || (normPhone && itemPhone && normPhone === itemPhone);
  });

  const triage = runStaticTriage(lead, config);
  const nowIso = new Date().toISOString();
  const simulateError = Boolean(payload.simulateError);
  const hasLiveWebhook = isAllowedWebhookUrl(config.webhookUrl);

  if (existingIndex >= 0) {
    const existing = allLeads[existingIndex];
    const prevMsg = String(existing.lead?.message || "").trim();
    const nextMsg = String(lead.message || "").trim();
    const combinedMessage =
      nextMsg && nextMsg !== prevMsg
        ? prevMsg
          ? `${prevMsg}\n[Follow-up] ${nextMsg}`
          : nextMsg
        : prevMsg;

    const mergedLead = {
      ...existing.lead,
      ...lead,
      fullName: lead.fullName || existing.lead.fullName,
      email: email || existing.lead.email || "",
      phone: phone || existing.lead.phone || "",
      serviceNeeded: lead.serviceNeeded || existing.lead.serviceNeeded || "",
      message: combinedMessage,
    };

    let crmSyncMs = 92;
    let crmSyncDetail = `Previewed 27-col Google Sheets merge — duplicate prevented (sandbox)`;
    let syncStatus = "Duplicate_Merged";
    let crmStepStatus = "ok";
    let errorMessage = null;

    if (hasLiveWebhook && !simulateError) {
      const webhookRes = await dispatchStaticWebhook(config.webhookUrl, {
        presetSlug: config.slug,
        market: "EN",
        brandName: config.brandName,
        bookingLink: config.bookingLink,
        crmTarget: config.crmTarget,
        triage,
        lead: mergedLead,
      });
      crmSyncMs = webhookRes.ms;
      if (webhookRes.ok) {
        crmSyncDetail = webhookRes.detail;
      } else {
        crmStepStatus = "failed";
        syncStatus = "Failed";
        errorMessage = webhookRes.error;
        crmSyncDetail = webhookRes.detail;
      }
    }

    const mergedSteps = [
      {
        step: "webhook_intake",
        status: "ok",
        ms: 24,
        detail: `Validated ${lead.sourceChannel || "Website Form"} payload for ${config.slug}`,
      },
      {
        step: "ai_triage",
        status: "ok",
        ms: 118,
        detail: `${triage.intent} · ${triage.priority} (${triage.score}/100) via ${formatEngineName(triage.engineUsed)}`,
      },
      {
        step: "dedupe_check",
        status: "ok",
        ms: 16,
        detail: `Matched existing record ${existing.id} on key ${dedupeKey}`,
      },
      {
        step: "crm_sheet_sync",
        status: crmStepStatus,
        ms: crmSyncMs,
        detail: crmSyncDetail,
      },
      {
        step: "instant_email_booking",
        status: "skipped",
        ms: 4,
        detail: "Suppressed duplicate auto-reply; linked to active thread",
      },
      {
        step: "owner_telegram_alert",
        status: syncStatus === "Failed" ? "skipped" : "ok",
        ms: syncStatus === "Failed" ? 0 : 46,
        detail:
          syncStatus === "Failed"
            ? "Held pending CRM retry recovery"
            : `Posted duplicate-update digest to ${config.ownerAlertChannel}`,
      },
    ];

    const mergedRecord = {
      ...existing,
      receivedAt: nowIso,
      brandName: config.brandName,
      bookingLink: config.bookingLink,
      crmTarget: config.crmTarget,
      ownerAlertChannel: config.ownerAlertChannel,
      webhookUrl: config.webhookUrl || existing.webhookUrl || "",
      lead: mergedLead,
      dedupe: {
        isDuplicate: true,
        matchedLeadId: existing.id,
        key: dedupeKey,
      },
      triage,
      syncStatus,
      attempts: (existing.attempts || 1) + 1,
      errorMessage,
      steps: mergedSteps,
    };

    allLeads.splice(existingIndex, 1);
    allLeads.unshift(mergedRecord);
    saveStaticLeads(allLeads);

    const presetLeads = allLeads.filter((item) => item.presetSlug === config.slug);
    return { ok: true, record: mergedRecord, stats: computeStats(presetLeads) };
  }

  const recordId = `ld_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
  const cleanLead = {
    fullName,
    email,
    phone,
    serviceNeeded: lead.serviceNeeded || "",
    message: lead.message || "",
    sourceChannel: lead.sourceChannel || "Website Form",
  };

  let crmStep;
  let syncStatus = "Synced";
  let errorMessage = null;

  if (simulateError) {
    crmStep = {
      step: "crm_sheet_sync",
      status: "failed",
      ms: 412,
      detail: `Simulated outage: ${config.crmTarget} returned HTTP 503`,
    };
    syncStatus = "Failed";
    errorMessage = `Simulated ${config.crmTarget} timeout (HTTP 503). Click Retry to recover.`;
  } else if (hasLiveWebhook) {
    const webhookRes = await dispatchStaticWebhook(config.webhookUrl, {
      presetSlug: config.slug,
      market: "EN",
      brandName: config.brandName,
      bookingLink: config.bookingLink,
      crmTarget: config.crmTarget,
      triage,
      lead: cleanLead,
    });
    if (webhookRes.ok) {
      crmStep = {
        step: "crm_sheet_sync",
        status: "ok",
        ms: webhookRes.ms,
        detail: webhookRes.detail,
      };
    } else {
      crmStep = {
        step: "crm_sheet_sync",
        status: "failed",
        ms: webhookRes.ms,
        detail: webhookRes.detail,
      };
      syncStatus = "Failed";
      errorMessage = webhookRes.error;
    }
  } else {
    crmStep = {
      step: "crm_sheet_sync",
      status: "ok",
      ms: 108,
      detail: "Previewed 27-col Google Sheets sync (sandbox)",
    };
  }

  const failed = syncStatus === "Failed";
  const steps = [
    {
      step: "webhook_intake",
      status: "ok",
      ms: 26,
      detail: `Validated ${cleanLead.sourceChannel} payload (${fullName})`,
    },
    {
      step: "ai_triage",
      status: "ok",
      ms: 124,
      detail: `${triage.intent} · ${triage.priority} (${triage.score}/100) via ${formatEngineName(triage.engineUsed)}`,
    },
    {
      step: "dedupe_check",
      status: "ok",
      ms: 14,
      detail: `No prior match in ${config.slug} (key: ${dedupeKey})`,
    },
    crmStep,
    failed
      ? {
          step: "instant_email_booking",
          status: "skipped",
          ms: 0,
          detail: "Held until CRM sync succeeds",
        }
      : {
          step: "instant_email_booking",
          status: "ok",
          ms: 64,
          detail: `Dispatched booking email to ${email || phone} (SLA <${config.responseSlaSeconds}s)`,
        },
    failed
      ? {
          step: "owner_telegram_alert",
          status: "skipped",
          ms: 0,
          detail: "Held pending CRM retry recovery",
        }
      : {
          step: "owner_telegram_alert",
          status: "ok",
          ms: 48,
          detail: `Delivered ${triage.priority} lead summary to ${config.ownerAlertChannel}`,
        },
  ];

  const record = {
    id: recordId,
    receivedAt: nowIso,
    presetSlug: config.slug,
    brandName: config.brandName,
    bookingLink: config.bookingLink,
    crmTarget: config.crmTarget,
    ownerAlertChannel: config.ownerAlertChannel,
    webhookUrl: config.webhookUrl || "",
    lead: cleanLead,
    dedupe: {
      isDuplicate: false,
      matchedLeadId: null,
      key: dedupeKey,
    },
    triage,
    syncStatus,
    attempts: 1,
    errorMessage,
    steps,
  };

  allLeads.unshift(record);
  saveStaticLeads(allLeads);
  const presetLeads = allLeads.filter((item) => item.presetSlug === config.slug);
  return { ok: true, record, stats: computeStats(presetLeads) };
}

async function staticRetryAsync(leadId, config) {
  const allLeads = loadStaticLeads();
  const idx = allLeads.findIndex((item) => item.id === leadId);
  if (idx < 0) {
    return { ok: false, error: "Lead not found" };
  }
  const existing = allLeads[idx];
  const crmName = existing.crmTarget || config.crmTarget;
  const alertChannel = existing.ownerAlertChannel || config.ownerAlertChannel;
  const contactTarget = existing.lead.email || existing.lead.phone;
  const targetWebhook = isAllowedWebhookUrl(config.webhookUrl)
    ? config.webhookUrl
    : isAllowedWebhookUrl(existing.webhookUrl)
      ? existing.webhookUrl
      : "";
  const nextAttempts = (existing.attempts || 1) + 1;

  let crmStep = {
    step: "crm_sheet_sync",
    status: "retried",
    ms: 132,
    detail: `Previewed 27-col Google Sheets recovery on attempt #${nextAttempts} (sandbox)`,
  };
  let nextStatus = "Retried";
  let nextError = null;

  if (targetWebhook) {
    const webhookRes = await dispatchStaticWebhook(targetWebhook, {
      presetSlug: existing.presetSlug || config.slug,
      market: "EN",
      brandName: existing.brandName || config.brandName,
      bookingLink: existing.bookingLink || config.bookingLink,
      crmTarget: crmName,
      triage: existing.triage,
      lead: existing.lead,
    });
    if (webhookRes.ok) {
      crmStep = {
        step: "crm_sheet_sync",
        status: "retried",
        ms: webhookRes.ms,
        detail: `Recovered via live webhook on attempt #${nextAttempts} (${webhookRes.ms}ms)`,
      };
    } else {
      crmStep = {
        step: "crm_sheet_sync",
        status: "failed",
        ms: webhookRes.ms,
        detail: webhookRes.detail,
      };
      nextStatus = "Failed";
      nextError = webhookRes.error;
    }
  }

  const stillFailed = nextStatus === "Failed";
  const updatedSteps = [
    existing.steps[0] || { step: "webhook_intake", status: "ok", ms: 26, detail: "Validated payload" },
    existing.steps[1] || { step: "ai_triage", status: "ok", ms: 124, detail: `${existing.triage.intent} · ${existing.triage.priority}` },
    existing.steps[2] || { step: "dedupe_check", status: "ok", ms: 14, detail: `Key ${existing.dedupe.key}` },
    crmStep,
    stillFailed
      ? {
          step: "instant_email_booking",
          status: "skipped",
          ms: 0,
          detail: "Held until CRM sync succeeds",
        }
      : {
          step: "instant_email_booking",
          status: "ok",
          ms: 58,
          detail: `Dispatched booking email to ${contactTarget}`,
        },
    stillFailed
      ? {
          step: "owner_telegram_alert",
          status: "skipped",
          ms: 0,
          detail: "Held pending CRM retry recovery",
        }
      : {
          step: "owner_telegram_alert",
          status: "ok",
          ms: 44,
          detail: `Delivered recovery alert to ${alertChannel}`,
        },
  ];

  const updated = {
    ...existing,
    syncStatus: nextStatus,
    attempts: nextAttempts,
    errorMessage: nextError,
    steps: updatedSteps,
  };

  allLeads[idx] = updated;
  saveStaticLeads(allLeads);
  const presetLeads = allLeads.filter((item) => item.presetSlug === config.slug);
  return { ok: true, record: updated, stats: computeStats(presetLeads) };
}

function staticReset(presetSlug) {
  const allLeads = loadStaticLeads();
  const kept = presetSlug ? allLeads.filter((item) => item.presetSlug !== presetSlug) : [];
  const cleared = allLeads.length - kept.length;
  saveStaticLeads(kept);
  return { ok: true, cleared };
}

/* ==========================================================================
   Data Transport Layer (Dual-Mode Live API / Static Fallback)
   ========================================================================== */

async function detectAndLoadPresets() {
  const host = String(window.location.hostname || "").toLowerCase();
  const isKnownStaticHost = host.endsWith(".github.io") || host.endsWith(".pages.dev");

  if (!isKnownStaticHost) {
    try {
      const health = await fetchJsonWithTimeout("/api/health", {}, 2200);
      if (health.ok && health.json?.ok === true && health.json.mode !== "stub") {
        const presetRes = await fetchJsonWithTimeout("/api/presets", {}, 3000);
        if (presetRes.ok && presetRes.json?.ok && Array.isArray(presetRes.json.presets) && presetRes.json.presets.length > 0) {
          state.runtimeMode = "live";
          state.aiProvider = health.json.aiProvider || "deterministic-fallback";
          state.presets = presetRes.json.presets;
          updateRuntimeBadge();
          return;
        }
      }
    } catch {
      // Fall through cleanly to static mode
    }
  }

  state.runtimeMode = "static";
  state.aiProvider = "deterministic-fallback";

  const idxRes = await fetchJsonWithTimeout("./presets/index.json", {}, 4000);
  if (!idxRes.ok || !idxRes.json) {
    throw new Error("Could not load ./presets/index.json");
  }

  const rawList = Array.isArray(idxRes.json)
    ? idxRes.json
    : Array.isArray(idxRes.json.presets)
      ? idxRes.json.presets
      : [];

  const loaded = await Promise.all(
    rawList.map(async (entry) => {
      if (typeof entry === "object" && entry !== null) return entry;
      const res = await fetchJsonWithTimeout(`./presets/${entry}`, {}, 4000);
      if (!res.ok || !res.json) {
        throw new Error(`Failed to load preset ${entry}`);
      }
      return res.json;
    })
  );

  state.presets = loaded;
  updateRuntimeBadge();
}

async function loadLeadsForActivePreset() {
  const slug = state.activeSlug;
  if (state.runtimeMode === "live") {
    try {
      const res = await fetchJsonWithTimeout(`/api/leads?preset=${encodeURIComponent(slug)}`, {}, 4000);
      if (res.ok && res.json?.ok) {
        state.leads = Array.isArray(res.json.leads) ? res.json.leads : [];
        state.stats = res.json.stats || computeStats(state.leads);
        reconcileSelection();
        renderOpsWorkbench();
        return;
      }
    } catch {
      // Keep UI responsive even if backend restarts
    }
  }

  const allLeads = loadStaticLeads();
  state.leads = allLeads.filter((item) => item.presetSlug === slug);
  state.stats = computeStats(state.leads);
  reconcileSelection();
  renderOpsWorkbench();
}

async function submitIntake(leadPayload) {
  const config = getEffectiveConfig();
  const intakePayload = {
    presetSlug: config.slug,
    brandName: config.brandName,
    bookingLink: config.bookingLink,
    crmTarget: config.crmTarget,
    webhookUrl: config.webhookUrl || "",
    simulateError: Boolean(els.toggleOutage.checked),
    lead: leadPayload,
  };

  if (state.runtimeMode === "live") {
    const res = await fetchJsonWithTimeout(
      "/api/leads/intake",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(intakePayload),
      },
      12000
    );
    if (!res.ok || !res.json?.ok) {
      return { ok: false, error: res.json?.error || `Intake failed (HTTP ${res.status})` };
    }
    const record = res.json.record;
    state.selectedLeadId = record.id;
    await loadLeadsForActivePreset();
    return { ok: true, record };
  }

  const result = await staticIntakeAsync(intakePayload, config);
  if (!result.ok) return result;
  state.selectedLeadId = result.record.id;
  await loadLeadsForActivePreset();
  return result;
}

async function retryLeadSync(leadId) {
  if (state.retryingIds.has(leadId)) return;
  state.retryingIds.add(leadId);
  renderOpsWorkbench();

  try {
    const config = getEffectiveConfig();
    if (state.runtimeMode === "live") {
      const res = await fetchJsonWithTimeout(
        `/api/leads/retry/${encodeURIComponent(leadId)}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({}),
        },
        12000
      );
      if (res.ok && res.json?.ok) {
        const retriedRecord = res.json.record;
        state.selectedLeadId = retriedRecord?.id || leadId;
        await loadLeadsForActivePreset();
        if (retriedRecord) {
          showFormFeedback(retriedRecord);
        }
      }
    } else {
      const result = await staticRetryAsync(leadId, config);
      if (result.ok) {
        state.selectedLeadId = result.record.id;
        await loadLeadsForActivePreset();
        showFormFeedback(result.record);
      }
    }
  } finally {
    state.retryingIds.delete(leadId);
    renderOpsWorkbench();
  }
}

async function resetActivePresetLeads() {
  const slug = state.activeSlug;
  if (state.runtimeMode === "live") {
    try {
      await fetchJsonWithTimeout(
        "/api/leads/reset",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ presetSlug: slug }),
        },
        5000
      );
    } catch {
      // Fall through to reload
    }
  } else {
    staticReset(slug);
  }

  state.selectedLeadId = null;
  els.intakeForm.reset();
  hideFormAlerts();
  clearInvalidStates();
  await loadLeadsForActivePreset();
}

function reconcileSelection() {
  if (state.leads.length === 0) {
    state.selectedLeadId = null;
    return;
  }
  const stillExists = state.leads.some((item) => item.id === state.selectedLeadId);
  if (!stillExists) {
    state.selectedLeadId = state.leads[0].id;
  }
}

/* ==========================================================================
   Rendering — Brand Tokens & Left Stage Editorial Intake Form
   ========================================================================== */

function updateRuntimeBadge() {
  const config = getEffectiveConfig();
  if (state.runtimeMode === "live") {
    els.runtimeDot.className = "status-dot dot-synced";
    els.runtimeLabel.textContent =
      state.aiProvider === "openrouter" ? "Live API · LLM" : "Live API";
  } else if (config && isAllowedWebhookUrl(config.webhookUrl)) {
    els.runtimeDot.className = "status-dot dot-synced";
    els.runtimeLabel.textContent = "Live Webhook";
  } else {
    els.runtimeDot.className = "status-dot dot-retried";
    els.runtimeLabel.textContent = "Interactive Demo";
  }
}

function setClientView(enabled, { locked = state.isClientLocked } = {}) {
  state.isClientView = Boolean(enabled);
  state.isClientLocked = Boolean(locked);
  document.body.classList.toggle("is-client-view", state.isClientView);
  if (els.clientBar) {
    els.clientBar.hidden = !state.isClientView;
  }
  if (els.btnShowOperator) {
    els.btnShowOperator.hidden = state.isClientLocked;
  }
  if (els.btnToggleClientView) {
    els.btnToggleClientView.setAttribute("aria-pressed", state.isClientView ? "true" : "false");
  }
}

function applyBrandTokens(config) {
  document.documentElement.style.setProperty("--brand-primary", config.primaryColor);
  document.documentElement.style.setProperty("--brand-accent", config.accentColor);
}

function renderClientSurface({ rebuildFields = true } = {}) {
  const config = getEffectiveConfig();
  if (!config) return;

  applyBrandTokens(config);
  updateRuntimeBadge();

  const initial = String(config.brandName || "L").trim().charAt(0).toUpperCase() || "L";
  els.brandMonogram.textContent = initial;
  els.brandName.textContent = config.brandName;
  els.brandName.setAttribute("data-market", "EN");
  els.brandTagline.textContent = config.tagline;
  document.title = `${config.brandName} — Live Intake & Operations Workbench`;

  els.btnSubmit.textContent = state.submitting ? "Routing inquiry..." : "Submit Inquiry";

  const cleanDomain = stripProtocol(config.bookingLink);
  const bookingIsSample = isSampleBookingUrl(config.bookingLink);
  els.sheetSlaNote.textContent = bookingIsSample
    ? `Instant calendar confirmation under ${config.responseSlaSeconds}s via ${cleanDomain} (sample booking link)`
    : `Instant calendar confirmation under ${config.responseSlaSeconds}s via ${cleanDomain}`;

  const hasLiveSheet = isAllowedWebhookUrl(config.sheetUrl);
  const hasLiveWebhook = isAllowedWebhookUrl(config.webhookUrl);
  if (els.sandboxNote) {
    els.sandboxNote.textContent = hasLiveWebhook ? COPY.liveWebhookNote : COPY.sandboxNote;
  }
  if (els.btnRequestSetup) {
    const setupSubject = config.brandName
      ? `LeadFlow 48h Setup — ${config.brandName}`
      : "LeadFlow 48h Setup";
    els.btnRequestSetup.href = `mailto:lucasnguyen1925@gmail.com?subject=${encodeURIComponent(setupSubject)}`;
  }
  if (els.clientBarLabel) {
    els.clientBarLabel.textContent =
      hasLiveWebhook ? COPY.clientBarLiveLabel : COPY.clientBarLabel;
  }
  if (els.btnClientSample) {
    els.btnClientSample.textContent = COPY.fillSample;
  }
  if (els.btnShowOperator) {
    els.btnShowOperator.textContent = COPY.operatorTools;
    els.btnShowOperator.hidden = state.isClientLocked;
  }
  if (els.clientSheetLink && els.clientSheetLinkText) {
    els.clientSheetLinkText.textContent = COPY.viewLiveSheet;
    els.clientSheetLink.href = hasLiveSheet ? safeHref(config.sheetUrl) : "#";
    els.clientSheetLink.hidden = !hasLiveSheet;
  }
  if (els.opsSheetLink && els.opsSheetLinkText) {
    els.opsSheetLinkText.textContent = COPY.viewLiveSheet;
    els.opsSheetLink.href = hasLiveSheet ? safeHref(config.sheetUrl) : "#";
    els.opsSheetLink.hidden = !hasLiveSheet;
  }

  els.opsHeading.textContent = COPY.opsHeading;
  els.opsMeta.textContent = `${config.crmTarget} · ${config.ownerAlertChannel}`;
  els.opsSlaChip.textContent = `SLA <${config.responseSlaSeconds}s`;

  els.kpiLabelTotal.textContent = COPY.kpiTotal;
  els.kpiLabelHot.textContent = COPY.kpiHot;
  els.kpiLabelSynced.textContent = COPY.kpiSynced;
  els.kpiLabelDup.textContent = COPY.kpiDup;
  els.panelTitleLeads.textContent = COPY.capturedLeads;
  els.thLead.textContent = COPY.thLead;
  els.thIntent.textContent = COPY.thIntent;
  els.thPriority.textContent = COPY.thPriority;
  els.thStatus.textContent = COPY.thStatus;
  els.thLatency.textContent = COPY.thLatency;
  els.thAction.textContent = COPY.thAction;
  els.tabTrace.textContent = COPY.tabTrace;
  els.tabEmail.textContent = COPY.tabEmail;
  els.tabAlert.textContent = COPY.tabAlert;

  els.ledgerEmptyTitle.textContent = COPY.emptyTitle(config.brandName);
  els.ledgerEmptyCopy.textContent = state.isClientView ? COPY.emptyCopyClient : COPY.emptyCopyOperator;
  els.inspectorEmpty.textContent = COPY.inspectorEmpty;

  if (rebuildFields) {
    renderFormFields(config.formFields);
  }
}

function shouldPairField(field, nextField) {
  if (!field || !nextField) return false;
  const pairable = new Set(["email", "tel", "select", "date", "number"]);
  return pairable.has(field.type) && pairable.has(nextField.type);
}

function renderFormFields(fields) {
  const pairedIndices = new Set();
  for (let i = 0; i < fields.length - 1; i += 1) {
    if (!pairedIndices.has(i) && shouldPairField(fields[i], fields[i + 1])) {
      pairedIndices.add(i);
      pairedIndices.add(i + 1);
      i += 1;
    }
  }

  const fragment = document.createDocumentFragment();
  fields.forEach((field, idx) => {
    const group = document.createElement("div");
    group.className = pairedIndices.has(idx) ? "field-group is-half" : "field-group";

    const fieldId = `field-${field.name}`;
    const label = document.createElement("label");
    label.className = "field-label";
    label.setAttribute("for", fieldId);
    label.textContent = field.label;

    if (field.required) {
      const req = document.createElement("span");
      req.className = "field-req";
      req.setAttribute("aria-hidden", "true");
      req.textContent = "*";
      label.appendChild(req);
    }

    let control;
    if (field.type === "textarea") {
      control = document.createElement("textarea");
      control.className = "field-textarea";
      control.rows = 3;
      if (field.placeholder) control.placeholder = field.placeholder;
    } else if (field.type === "select") {
      control = document.createElement("select");
      control.className = "field-select";
      const options = Array.isArray(field.options) ? field.options : [];
      options.forEach((optText) => {
        const opt = document.createElement("option");
        opt.value = optText;
        opt.textContent = optText;
        control.appendChild(opt);
      });
    } else {
      control = document.createElement("input");
      control.className = "field-input";
      control.type = field.type;
      if (field.placeholder) control.placeholder = field.placeholder;
    }

    control.id = fieldId;
    control.name = field.name;
    if (field.required) control.required = true;

    control.addEventListener("input", () => {
      control.classList.remove("is-invalid");
      if (!els.formError.hidden) {
        els.formError.hidden = true;
      }
    });

    group.appendChild(label);
    group.appendChild(control);
    fragment.appendChild(group);
  });

  els.dynamicFields.innerHTML = "";
  els.dynamicFields.appendChild(fragment);
}

function injectSampleLead(index) {
  const base = getBasePreset();
  if (!base || !Array.isArray(base.sampleLeads)) return;
  const sample = base.sampleLeads[index];
  if (!sample) return;

  hideFormAlerts();
  clearInvalidStates();

  for (const [key, val] of Object.entries(sample)) {
    const control = els.intakeForm.elements.namedItem(key);
    if (!control) continue;
    if (control.tagName === "SELECT") {
      const hasOption = Array.from(control.options).some((opt) => opt.value === val);
      if (!hasOption && val) {
        const opt = document.createElement("option");
        opt.value = val;
        opt.textContent = val;
        control.appendChild(opt);
      }
      control.value = val;
    } else {
      control.value = val ?? "";
    }
  }

  els.formSheet.classList.add("is-injected");
  setTimeout(() => {
    els.formSheet.classList.remove("is-injected");
  }, 220);
}

function clearInvalidStates() {
  els.intakeForm.querySelectorAll(".is-invalid").forEach((node) => {
    node.classList.remove("is-invalid");
  });
}

function hideFormAlerts() {
  els.formError.hidden = true;
  els.formError.textContent = "";
  els.formFeedback.hidden = true;
  els.formFeedback.textContent = "";
}

function showFormError(message) {
  els.formFeedback.hidden = true;
  els.formError.textContent = message;
  els.formError.hidden = false;
}

function showFormFeedback(record) {
  els.formError.hidden = true;
  const ms = totalPipelineMs(record.steps);
  let dotClass = "dot-synced";
  let text = `Inquiry received for ${record.lead.fullName} — routed and confirmed in ${ms}ms.`;

  if (record.syncStatus === "Failed") {
    dotClass = "dot-failed";
    const isSimulated = !record.errorMessage || record.errorMessage.includes("Simulated");
    text = isSimulated
      ? `Captured ${record.lead.fullName} with simulated CRM failure — use Retry in the ledger to recover.`
      : record.errorMessage;
  } else if (record.syncStatus === "Retried") {
    dotClass = "dot-retried";
    text = `Recovered CRM sync for ${record.lead.fullName} — confirmed on attempt #${record.attempts || 2} in ${ms}ms.`;
  } else if (record.syncStatus === "Duplicate_Merged") {
    dotClass = "dot-neutral";
    text = `Duplicate inquiry matched for ${record.lead.fullName} — merged into existing record ${record.dedupe?.matchedLeadId || record.id} in ${ms}ms.`;
  }

  els.formFeedback.innerHTML = `<span class="status-dot ${dotClass}" style="margin-top: 5px;" aria-hidden="true"></span><span>${escapeHtml(text)}</span>`;
  els.formFeedback.hidden = false;
}

/* ==========================================================================
   Rendering — Right Stage Swiss Ops Workbench
   ========================================================================== */

function statusDotClass(syncStatus) {
  if (syncStatus === "Synced") return "dot-synced";
  if (syncStatus === "Retried") return "dot-retried";
  if (syncStatus === "Failed") return "dot-failed";
  return "dot-neutral";
}

function stepDotClass(stepStatus) {
  if (stepStatus === "ok") return "dot-ok";
  if (stepStatus === "retried") return "dot-retried";
  if (stepStatus === "failed") return "dot-failed";
  return "dot-skipped";
}

function renderStatusPillHtml(syncStatus) {
  const safeClass = escapeHtml(syncStatus);
  const label = COPY.statusLabels[syncStatus] || syncStatus;
  return `<span class="status-pill status-${safeClass}"><span class="status-dot ${statusDotClass(syncStatus)}" aria-hidden="true"></span><span>${escapeHtml(label)}</span></span>`;
}

function renderPriorityTagHtml(triage) {
  const priority = triage?.priority || "Cold";
  const score = Number.isFinite(Number(triage?.score)) ? Number(triage.score) : 0;
  return `<span class="priority-tag priority-${escapeHtml(priority)}"><span>${escapeHtml(priority)}</span><span aria-hidden="true">&middot;</span><span class="priority-score">${score}</span></span>`;
}

function renderOpsWorkbench() {
  const stats = state.stats || computeStats(state.leads);

  els.kpiTotal.textContent = String(stats.total ?? 0);
  els.kpiHot.textContent = String(stats.hot ?? 0);
  els.kpiSyncedRetried.textContent = `${stats.synced ?? 0} / ${stats.retried ?? 0}`;
  els.kpiDuplicates.textContent = String(stats.duplicatesMerged ?? 0);

  const count = state.leads.length;
  els.ledgerCount.textContent = count === 1 ? "1 record" : `${count} records`;

  if (count === 0) {
    els.ledgerTbody.innerHTML = "";
    els.ledgerTable.hidden = true;
    els.ledgerEmpty.hidden = false;
  } else {
    els.ledgerTable.hidden = false;
    els.ledgerEmpty.hidden = true;
    els.ledgerTbody.innerHTML = state.leads
      .map((record) => {
        const selected = record.id === state.selectedLeadId;
        const ms = totalPipelineMs(record.steps);
        const isFailed = record.syncStatus === "Failed";
        const isRetrying = state.retryingIds.has(record.id);

        const actionCell = isFailed
          ? `<button type="button" class="btn-retry" data-retry-id="${escapeHtml(record.id)}" ${isRetrying ? "disabled" : ""}>${isRetrying ? COPY.retryingBtn : COPY.retryBtn}</button>`
          : `<span class="attempt-tag mono-num">#${Number(record.attempts || 1)}</span>`;

        return `
          <tr data-lead-id="${escapeHtml(record.id)}" class="${selected ? "is-selected" : ""}">
            <td>
              <div class="lead-cell">
                <span class="row-select-dot" aria-hidden="true"></span>
                <div class="lead-cell-text">
                  <span class="lead-name">${escapeHtml(record.lead?.fullName || "Unnamed")}</span>
                  <span class="lead-service">${escapeHtml(record.lead?.serviceNeeded || record.lead?.email || "")}</span>
                </div>
              </div>
            </td>
            <td><span class="intent-text">${escapeHtml(formatIntent(record.triage?.intent))}</span></td>
            <td>${renderPriorityTagHtml(record.triage)}</td>
            <td>${renderStatusPillHtml(record.syncStatus)}</td>
            <td class="col-right">
              <div class="latency-cell mono-num">
                <span class="latency-ms">${ms}ms</span>
                <span class="latency-time">${escapeHtml(formatTime(record.receivedAt))}</span>
              </div>
            </td>
            <td class="col-right">${actionCell}</td>
          </tr>
        `;
      })
      .join("");
  }

  renderInspector();
}

function renderInspector() {
  const record = state.leads.find((item) => item.id === state.selectedLeadId) || null;
  const config = getEffectiveConfig();

  if (!record || !config) {
    els.inspectorLeadName.textContent = COPY.noLeadSelected;
    els.inspectorLeadId.textContent = "";
    els.inspectorHeaderActions.innerHTML = "";
    els.inspectorEmpty.hidden = false;
    els.paneTrace.hidden = true;
    els.paneEmail.hidden = true;
    els.paneAlert.hidden = true;
    return;
  }

  els.inspectorEmpty.hidden = true;
  els.inspectorLeadName.textContent = record.lead?.fullName || "Lead Record";
  els.inspectorLeadId.textContent = `${record.id} · ${record.dedupe?.key || ""}`;

  const isFailed = record.syncStatus === "Failed";
  const isRetrying = state.retryingIds.has(record.id);
  els.inspectorHeaderActions.innerHTML = `
    ${isFailed ? `<button type="button" class="btn-retry" data-retry-id="${escapeHtml(record.id)}" ${isRetrying ? "disabled" : ""}>${isRetrying ? COPY.retryingBtn : COPY.retrySyncBtn}</button>` : ""}
    ${renderStatusPillHtml(record.syncStatus)}
  `;

  els.paneTrace.hidden = state.activeTab !== "trace";
  els.paneEmail.hidden = state.activeTab !== "email";
  els.paneAlert.hidden = state.activeTab !== "alert";

  renderTracePane(record);
  renderEmailPane(record, config);
  renderAlertPane(record, config);
}

function renderTracePane(record) {
  const steps = Array.isArray(record.steps) ? record.steps : [];
  els.traceStepRail.innerHTML = steps
    .map((step) => {
      const stepLabel = COPY.stepNames[step.step] || step.step;
      const stepStatusLabel = COPY.stepStatusLabels[step.status] || step.status;
      const safeDetail = sanitizeTraceDetail(step.detail);
      return `
      <li class="step-row">
        <span class="status-dot ${stepDotClass(step.status)}" aria-hidden="true"></span>
        <span class="step-name">${escapeHtml(stepLabel)}</span>
        <span class="step-detail" title="${escapeHtml(safeDetail)}">${escapeHtml(safeDetail)}</span>
        <span class="step-status is-${escapeHtml(step.status)}">${escapeHtml(stepStatusLabel)}</span>
        <span class="step-ms">${Math.round(Number(step.ms) || 0)}ms</span>
      </li>
    `;
    })
    .join("");

  const dedupeLabel = record.dedupe?.isDuplicate
    ? `Duplicate merged (${record.dedupe.matchedLeadId || "matched"})`
    : `Unique (${record.dedupe?.key || "n/a"})`;

  const engineDisplay = formatEngineName(record.triage?.engineUsed);
  const attemptsSummary = `${engineDisplay} · ${Number(record.attempts || 1)} attempt(s) · ${totalPipelineMs(steps)}ms total`;

  els.traceMetaGrid.innerHTML = `
    <div class="trace-meta-item">
      <span class="trace-meta-label">${escapeHtml(COPY.traceReason)}</span>
      <span class="trace-meta-value">${escapeHtml(record.triage?.reason || "—")}</span>
    </div>
    <div class="trace-meta-item">
      <span class="trace-meta-label">${escapeHtml(COPY.traceNextAction)}</span>
      <span class="trace-meta-value">${escapeHtml(record.triage?.nextAction || "—")}</span>
    </div>
    <div class="trace-meta-item">
      <span class="trace-meta-label">${escapeHtml(COPY.traceDedupeKey)}</span>
      <span class="trace-meta-value mono-num">${escapeHtml(dedupeLabel)}</span>
    </div>
    <div class="trace-meta-item">
      <span class="trace-meta-label">${escapeHtml(COPY.traceEngine)}</span>
      <span class="trace-meta-value mono-num">${escapeHtml(attemptsSummary)}</span>
    </div>
  `;

  if (record.errorMessage) {
    els.traceErrorRow.hidden = false;
    els.traceErrorRow.innerHTML = `<span>${escapeHtml(record.errorMessage)}</span>`;
  } else {
    els.traceErrorRow.hidden = true;
    els.traceErrorRow.textContent = "";
  }
}

function renderEmailPane(record, config) {
  const brandName = config.brandName || record.brandName;
  const bookingUrl = config.bookingLink || record.bookingLink || "https://cal.com";
  const slaSeconds = config.responseSlaSeconds || 5;
  const senderSlug = String(config.slug || "concierge").replace(/[^a-z0-9-]/gi, "");
  const recipient = record.lead?.email
    ? `${record.lead.fullName} <${record.lead.email}>`
    : `${record.lead?.fullName || "Lead"} (${record.lead?.phone || "No email"})`;

  const emailStep = (record.steps || []).find((s) => s.step === "instant_email_booking");
  const deliveryLabel =
    record.syncStatus === "Failed"
      ? "Held pending CRM retry"
      : emailStep?.status === "skipped"
        ? "Suppressed (duplicate thread)"
        : `Dispatched · SLA <${slaSeconds}s`;

  els.emailEnvelope.innerHTML = `
    <div class="kv-row">
      <span class="kv-key">${escapeHtml(COPY.emailFrom)}</span>
      <span class="kv-val">${escapeHtml(brandName)} &lt;concierge@${escapeHtml(senderSlug)}.leadflow.app&gt;</span>
    </div>
    <div class="kv-row">
      <span class="kv-key">${escapeHtml(COPY.emailTo)}</span>
      <span class="kv-val mono-num">${escapeHtml(recipient)}</span>
    </div>
    <div class="kv-row">
      <span class="kv-key">${escapeHtml(COPY.emailSubject)}</span>
      <span class="kv-val"><strong>${escapeHtml(record.triage?.replySubject || `Next steps with ${brandName}`)}</strong></span>
    </div>
    <div class="kv-row">
      <span class="kv-key">${escapeHtml(COPY.emailDelivery)}</span>
      <span class="kv-val mono-num">${escapeHtml(deliveryLabel)}</span>
    </div>
  `;

  els.emailBody.textContent = record.triage?.replyDraft || "";

  const href = safeHref(bookingUrl);
  const sampleAttr = isSampleBookingUrl(bookingUrl) ? ' data-sample-booking="1"' : "";
  const sampleBadge = isSampleBookingUrl(bookingUrl)
    ? '<span class="sample-url-tag">Sample URL</span>'
    : "";
  els.emailCtaRow.innerHTML = `
    <a class="btn-booking-cta" href="${escapeHtml(href)}"${sampleAttr} target="_blank" rel="noopener noreferrer">
      <span>Book Consultation Slot</span>
      <svg width="13" height="13" viewBox="0 0 16 16" fill="none" aria-hidden="true">
        <path d="M5 11L11 5M11 5H6.5M11 5V9.5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" />
      </svg>
    </a>
    <a class="booking-url-text" href="${escapeHtml(href)}"${sampleAttr} target="_blank" rel="noopener noreferrer">${escapeHtml(bookingUrl)}</a>${sampleBadge}
  `;
}

function renderAlertPane(record, config) {
  const channel = config.ownerAlertChannel || record.ownerAlertChannel || "Telegram · Owner Alerts";
  const crmTarget = config.crmTarget || record.crmTarget || "CRM + Google Sheets";
  const bookingUrl = config.bookingLink || record.bookingLink || "https://cal.com";

  els.alertHeaderRow.innerHTML = `
    <span class="alert-channel">
      <span class="status-dot ${statusDotClass(record.syncStatus)}" aria-hidden="true"></span>
      <span>${escapeHtml(channel)}</span>
    </span>
    <span class="alert-header-meta">
      ${renderPriorityTagHtml(record.triage)}
      <span class="mono-chip">${escapeHtml(formatTime(record.receivedAt))}</span>
    </span>
  `;

  const crmDetail = record.errorMessage
    ? `${crmTarget} — ${record.syncStatus} (${record.errorMessage})`
    : record.dedupe?.isDuplicate
      ? `${crmTarget} — ${record.syncStatus} (${record.dedupe.matchedLeadId})`
      : `${crmTarget} — ${record.syncStatus} (attempt #${record.attempts || 1})`;

  const href = safeHref(bookingUrl);
  const sampleAttr = isSampleBookingUrl(bookingUrl) ? ' data-sample-booking="1"' : "";
  const sampleBadge = isSampleBookingUrl(bookingUrl)
    ? '<span class="sample-url-tag">Sample URL</span>'
    : "";
  els.alertKvList.innerHTML = `
    <div class="kv-row">
      <span class="kv-key">${escapeHtml(COPY.alertContact)}</span>
      <span class="kv-val">${escapeHtml(record.lead?.fullName || "—")} &middot; <span class="mono-num">${escapeHtml(record.lead?.phone || "—")}</span> &middot; <span class="mono-num">${escapeHtml(record.lead?.email || "—")}</span></span>
    </div>
    <div class="kv-row">
      <span class="kv-key">${escapeHtml(COPY.alertService)}</span>
      <span class="kv-val">${escapeHtml(record.lead?.serviceNeeded || "—")} (${escapeHtml(record.lead?.sourceChannel || "Website Form")})</span>
    </div>
    <div class="kv-row">
      <span class="kv-key">${escapeHtml(COPY.alertIntentScore)}</span>
      <span class="kv-val mono-num">${escapeHtml(formatIntent(record.triage?.intent))} &middot; ${Number(record.triage?.score ?? 0)}/100</span>
    </div>
    <div class="kv-row">
      <span class="kv-key">${escapeHtml(COPY.alertReason)}</span>
      <span class="kv-val">${escapeHtml(record.triage?.reason || "—")}</span>
    </div>
    <div class="kv-row">
      <span class="kv-key">${escapeHtml(COPY.alertNextAction)}</span>
      <span class="kv-val">${escapeHtml(record.triage?.nextAction || "—")}</span>
    </div>
    <div class="kv-row">
      <span class="kv-key">${escapeHtml(COPY.alertCrmRow)}</span>
      <span class="kv-val">${escapeHtml(crmDetail)}</span>
    </div>
    <div class="kv-row">
      <span class="kv-key">${escapeHtml(COPY.alertBookingLink)}</span>
      <span class="kv-val"><a href="${escapeHtml(href)}"${sampleAttr} target="_blank" rel="noopener noreferrer" class="mono-num">${escapeHtml(bookingUrl)}</a>${sampleBadge}</span>
    </div>
  `;
}

/* ==========================================================================
   Slide-Over Brand Customizer Drawer (5-Minute Client Personalization)
   ========================================================================== */

function populateDrawerFields() {
  const config = getEffectiveConfig();
  if (!config) return;
  els.customBrandName.value = config.brandName;
  els.customTagline.value = config.tagline;
  els.customPrimaryPicker.value = config.primaryColor;
  els.customPrimaryHex.value = config.primaryColor.toUpperCase();
  els.customAccentPicker.value = config.accentColor;
  els.customAccentHex.value = config.accentColor.toUpperCase();
  els.customBookingLink.value = config.bookingLink;
  els.customCrmTarget.value = config.crmTarget;
  els.customWebhookUrl.value = config.webhookUrl || "";
  if (els.customSheetUrl) {
    els.customSheetUrl.value = config.sheetUrl || "";
  }
}

function openDrawer() {
  populateDrawerFields();
  els.drawerScrim.hidden = false;
  els.brandDrawer.hidden = false;
  els.customBrandName.focus();
}

function closeDrawer() {
  els.drawerScrim.hidden = true;
  els.brandDrawer.hidden = true;
  if (!state.isClientView) {
    els.btnOpenDrawer.focus();
  }
}

function updateOverrideField(key, value) {
  const slug = state.activeSlug;
  if (state.urlOverrides[slug] && Object.keys(state.urlOverrides[slug]).length > 0) {
    state.urlOverrides[slug][key] = value;
  } else {
    if (!state.overrides[slug]) {
      state.overrides[slug] = {};
    }
    state.overrides[slug][key] = value;
    saveOverrides();
  }
  renderClientSurface({ rebuildFields: false });
  renderInspector();
}

function restorePresetDefaults() {
  delete state.overrides[state.activeSlug];
  delete state.urlOverrides[state.activeSlug];
  saveOverrides();
  if (window.location.search) {
    const cleanUrl = `${window.location.pathname}?preset=${encodeURIComponent(state.activeSlug)}`;
    window.history.replaceState({}, "", cleanUrl);
  }
  populateDrawerFields();
  renderClientSurface({ rebuildFields: false });
  renderInspector();
}

/* ==========================================================================
   Preset Switching & Event Wiring
   ========================================================================== */

async function switchPreset(slug) {
  if (!state.presets.some((item) => item.slug === slug)) return;
  state.activeSlug = slug;
  state.selectedLeadId = null;

  els.presetButtons().forEach((btn) => {
    const active = btn.dataset.preset === slug;
    btn.classList.toggle("is-active", active);
    btn.setAttribute("aria-pressed", active ? "true" : "false");
  });

  hideFormAlerts();
  clearInvalidStates();
  renderClientSurface({ rebuildFields: true });
  if (!els.brandDrawer.hidden) {
    populateDrawerFields();
  }
  await loadLeadsForActivePreset();
}

function setActiveTab(tabName) {
  state.activeTab = tabName;
  els.inspectorTabs().forEach((tab) => {
    const active = tab.dataset.tab === tabName;
    tab.classList.toggle("is-active", active);
    tab.setAttribute("aria-selected", active ? "true" : "false");
  });
  renderInspector();
}

function bindEvents() {
  els.presetButtons().forEach((btn) => {
    btn.addEventListener("click", () => {
      switchPreset(btn.dataset.preset);
    });
  });

  els.fillButtons().forEach((btn) => {
    btn.addEventListener("click", () => {
      injectSampleLead(Number(btn.dataset.fill));
    });
  });

  els.btnReset.addEventListener("click", () => {
    resetActivePresetLeads();
  });

  els.intakeForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (state.submitting) return;

    const config = getEffectiveConfig();
    if (!config) return;

    clearInvalidStates();
    hideFormAlerts();

    const lead = {
      fullName: "",
      email: "",
      phone: "",
      serviceNeeded: "",
      message: "",
      sourceChannel: "Website Form",
    };

    let firstInvalid = null;
    for (const field of config.formFields) {
      const control = els.intakeForm.elements.namedItem(field.name);
      if (!control) continue;
      const value = String(control.value || "").trim();
      lead[field.name] = value;

      if (field.required && !value) {
        control.classList.add("is-invalid");
        if (!firstInvalid) firstInvalid = control;
      }
    }

    if (firstInvalid || !lead.fullName || (!lead.email && !lead.phone)) {
      showFormError(
        "Please complete all required fields, including your name and at least an email or phone number."
      );
      if (firstInvalid) firstInvalid.focus();
      return;
    }

    state.submitting = true;
    els.btnSubmit.disabled = true;
    renderClientSurface({ rebuildFields: false });

    try {
      const result = await submitIntake(lead);
      if (!result.ok) {
        showFormError(result.error || "Unable to process inquiry.");
      } else {
        showFormFeedback(result.record);
      }
    } catch (err) {
      showFormError(err?.message || "Unexpected network error while submitting inquiry.");
    } finally {
      state.submitting = false;
      els.btnSubmit.disabled = false;
      renderClientSurface({ rebuildFields: false });
    }
  });

  els.ledgerTbody.addEventListener("click", (event) => {
    const retryBtn = event.target.closest("[data-retry-id]");
    if (retryBtn) {
      event.stopPropagation();
      retryLeadSync(retryBtn.dataset.retryId);
      return;
    }
    const row = event.target.closest("tr[data-lead-id]");
    if (row) {
      state.selectedLeadId = row.dataset.leadId;
      renderOpsWorkbench();
    }
  });

  els.inspectorHeaderActions.addEventListener("click", (event) => {
    const retryBtn = event.target.closest("[data-retry-id]");
    if (retryBtn) {
      retryLeadSync(retryBtn.dataset.retryId);
    }
  });

  els.inspectorTabs().forEach((tab) => {
    tab.addEventListener("click", () => {
      setActiveTab(tab.dataset.tab);
    });
  });

  if (els.btnToggleClientView) {
    els.btnToggleClientView.addEventListener("click", () => {
      setClientView(!state.isClientView, { locked: false });
      renderClientSurface({ rebuildFields: false });
    });
  }
  if (els.btnShowOperator) {
    els.btnShowOperator.addEventListener("click", () => {
      if (state.isClientLocked) return;
      setClientView(false, { locked: false });
      renderClientSurface({ rebuildFields: false });
    });
  }
  if (els.btnClientSample) {
    els.btnClientSample.addEventListener("click", () => {
      injectSampleLead(0);
    });
  }

  els.btnOpenDrawer.addEventListener("click", openDrawer);
  els.btnCloseDrawer.addEventListener("click", closeDrawer);
  els.btnDrawerDone.addEventListener("click", closeDrawer);
  els.drawerScrim.addEventListener("click", closeDrawer);
  els.btnRestoreDefaults.addEventListener("click", restorePresetDefaults);

  document.addEventListener("click", (event) => {
    const sampleLink = event.target.closest('a[data-sample-booking="1"]');
    if (sampleLink) {
      event.preventDefault();
      showSampleBookingNotice();
    }
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !els.brandDrawer.hidden) {
      closeDrawer();
    }
  });

  els.customBrandName.addEventListener("input", (e) => {
    updateOverrideField("brandName", e.target.value);
  });

  els.customTagline.addEventListener("input", (e) => {
    updateOverrideField("tagline", e.target.value);
  });

  els.customPrimaryPicker.addEventListener("input", (e) => {
    const hex = e.target.value.toUpperCase();
    els.customPrimaryHex.value = hex;
    updateOverrideField("primaryColor", hex);
  });

  els.customPrimaryHex.addEventListener("input", (e) => {
    const hex = e.target.value.trim();
    if (HEX_COLOR_RE.test(hex)) {
      els.customPrimaryPicker.value = hex;
      updateOverrideField("primaryColor", hex.toUpperCase());
    }
  });

  els.customAccentPicker.addEventListener("input", (e) => {
    const hex = e.target.value.toUpperCase();
    els.customAccentHex.value = hex;
    updateOverrideField("accentColor", hex);
  });

  els.customAccentHex.addEventListener("input", (e) => {
    const hex = e.target.value.trim();
    if (HEX_COLOR_RE.test(hex)) {
      els.customAccentPicker.value = hex;
      updateOverrideField("accentColor", hex.toUpperCase());
    }
  });

  els.customBookingLink.addEventListener("input", (e) => {
    updateOverrideField("bookingLink", e.target.value.trim());
  });

  els.customCrmTarget.addEventListener("input", (e) => {
    updateOverrideField("crmTarget", e.target.value);
  });

  els.customWebhookUrl.addEventListener("input", (e) => {
    updateOverrideField("webhookUrl", e.target.value.trim());
  });

  if (els.customSheetUrl) {
    els.customSheetUrl.addEventListener("input", (e) => {
      updateOverrideField("sheetUrl", e.target.value.trim());
    });
  }
}

/* ==========================================================================
   Bootstrap
   ========================================================================== */

async function init() {
  bindEvents();
  try {
    await detectAndLoadPresets();
    const params = new URLSearchParams(window.location.search);
    const targetKey = (params.get("t") || params.get("target") || "").trim().toLowerCase();
    const targetProfile = TARGET_PROFILES[targetKey] || null;

    const requested = (params.get("preset") || targetProfile?.preset || "").trim().toLowerCase();
    const presetAliasMap = {
      re: "realestate",
      property: "realestate",
      dental: "clinic",
      med: "uk-clinic",
      uk: "uk-clinic",
      "uk-medical": "uk-clinic",
    };
    const resolvedPreset = presetAliasMap[requested] || requested;
    const initialSlug =
      resolvedPreset && state.presets.some((p) => p.slug === resolvedPreset)
        ? resolvedPreset
        : state.presets[0]?.slug || "clinic";

    const queryOverrides = extractUrlQueryOverrides(params, targetProfile);
    if (Object.keys(queryOverrides).length > 0) {
      state.urlOverrides[initialSlug] = queryOverrides;
      if (state.runtimeMode === "static" && (queryOverrides.brandName || params.get("clean") === "1")) {
        staticReset(initialSlug);
      }
    } else if (params.get("clean") === "1" && state.runtimeMode === "static") {
      staticReset(initialSlug);
    }

    const viewParam = (params.get("view") || "").trim().toLowerCase();
    const hasBrandQuery = Boolean(queryOverrides.brandName);
    const isClient =
      viewParam === "client" ||
      (Boolean(targetProfile) && viewParam !== "operator") ||
      (hasBrandQuery && viewParam !== "operator");
    const isClientLocked =
      viewParam === "client" ||
      (Boolean(targetProfile) && viewParam !== "operator") ||
      (hasBrandQuery && viewParam !== "operator");

    setClientView(isClient, { locked: isClientLocked });
    await switchPreset(initialSlug);
  } catch (err) {
    els.runtimeDot.className = "status-dot dot-failed";
    els.runtimeLabel.textContent = "Init Error";
    showFormError(`Failed to initialize presets: ${err?.message || "Unknown error"}`);
  }
}

init();
