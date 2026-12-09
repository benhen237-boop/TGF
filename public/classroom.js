const studentLoginPanel = document.querySelector("#student-login-panel");
const studentDashboard = document.querySelector("#student-dashboard");
const studentLessonPanel = document.querySelector("#student-lesson-panel");
const studentCourseList = document.querySelector("#student-course-list");
const studentPathwayList = document.querySelector("#student-pathway-list");
const studentDashboardViews = [...document.querySelectorAll("#student-dashboard .student-dashboard-view")];
const studentFeeList = document.querySelector("#student-fees-list");
const studentMobileMoneyList = document.querySelector("#student-mobile-money-list");
const teacherSalaryList = document.querySelector("#teacher-salary-list");
const teacherSalaryMessage = document.querySelector("#teacher-salary-message");
const studentEnrollmentPanel = document.querySelector("#student-enrollment-panel");
const studentEnrollmentList = document.querySelector("#student-enrollment-list");
const studentEnrollmentMessage = document.querySelector("#student-enrollment-message");
const studentRetryEnrollments = document.querySelector("#student-retry-enrollments");
const studentCourseRefreshMessage = document.querySelector("#student-course-refresh-message");
const studentPaymentProof = document.querySelector("#student-payment-proof");
const studentPaymentProofMessage = document.querySelector("#student-payment-proof-message");
const studentPendingPanel = document.querySelector("#student-pending-panel");
const studentPendingProgrammes = document.querySelector("#student-pending-programmes");
const studentPendingMessage = document.querySelector("#student-pending-message");
const studentLiveClassList = document.querySelector("#student-live-class-list");
const studentAccountStatusMessage = document.querySelector("#student-account-status-message");
const teacherLoginPanel = document.querySelector("#teacher-login-panel");
const teacherDashboard = document.querySelector("#teacher-dashboard");
const teacherCourseRefreshMessage = document.querySelector("#teacher-course-refresh-message");
const teacherRoom = document.querySelector("#teacher-room");
const teacherLiveRoom = document.querySelector("#teacher-live-room");
const teacherProfileForm = document.querySelector("#teacher-profile-form");
const classroomSignOut = document.querySelector("#classroom-sign-out");
const isStudentPage = Boolean(studentDashboard);
const isTeacherPage = Boolean(teacherDashboard);
const studentNavigationLinks = [...document.querySelectorAll("#student-dashboard .student-sidebar nav a")];
const teacherNavigationLinks = [...document.querySelectorAll("#teacher-dashboard .student-sidebar nav a")];
let activeCourseUpload = null;
let courseUploadPreviewUrl = "";
let courseUploadDraft = null;
let courseUploadStorageWarningShown = false;
const COURSE_UPLOAD_DRAFT_KEY = "tgf-course-upload-draft";
try {
  const dashboardTheme = window.localStorage.getItem("tgf-dashboard-theme");
  if (dashboardTheme === "dark" || dashboardTheme === "light") {
    document.querySelector(".classroom-page")?.classList.toggle("is-dark", dashboardTheme === "dark");
    document.body.classList.toggle("is-dark", dashboardTheme === "dark");
    document.documentElement.style.colorScheme = dashboardTheme;
  }
} catch {
  // Server preference is loaded after the account session is available.
}

function applyDirectDashboardTheme(theme) {
  if (!["light", "dark"].includes(theme)) return;
  const page = document.querySelector(".classroom-page");
  const toggle = document.querySelector("#dashboard-theme-toggle");
  if (!page || !toggle) return;
  const isDark = theme === "dark";
  page.classList.toggle("is-dark", isDark);
  document.body.classList.toggle("is-dark", isDark);
  document.documentElement.style.colorScheme = theme;
  toggle.hidden = false;
  toggle.disabled = false;
  toggle.setAttribute("aria-pressed", String(isDark));
  toggle.setAttribute("aria-label", `Switch to ${isDark ? "light" : "dark"} mode`);
  toggle.title = `Switch to ${isDark ? "light" : "dark"} mode`;
  try {
    window.localStorage.setItem("tgf-dashboard-theme", theme);
  } catch {
    // The server preference remains available as the fallback.
  }
}

function initializeDirectDashboardTheme() {
  const toggle = document.querySelector("#dashboard-theme-toggle");
  if (!toggle || toggle.dataset.directInitialized === "true") return;
  toggle.dataset.directInitialized = "true";
  toggle.hidden = false;
  let saved = "light";
  try {
    saved = window.localStorage.getItem("tgf-dashboard-theme") || "light";
  } catch {
    saved = "light";
  }
  applyDirectDashboardTheme(saved === "dark" ? "dark" : "light");
  toggle.addEventListener("click", async () => {
    const page = document.querySelector(".classroom-page");
    if (!page) return;
    const current = page.classList.contains("is-dark") ? "dark" : "light";
    const next = current === "dark" ? "light" : "dark";
    toggle.disabled = true;
    applyDirectDashboardTheme(next);
    try {
      const result = await requestJson("/api/collaboration/preferences", {
        method: "PUT",
        body: JSON.stringify({ theme: next }),
      });
      applyDirectDashboardTheme(result.theme || next);
    } catch {
      const status = document.querySelector("[data-user-theme-status]");
      if (status) {
        status.textContent = "Theme applied on this browser, but could not sync with your account.";
        status.classList.add("is-error");
      }
    } finally {
      toggle.disabled = false;
    }
  });
}

initializeDirectDashboardTheme();
let activeStudentLiveClassId;
let studentPresenceTimer;
let studentPaymentStatusSnapshot = "";
let studentPaymentRefreshInProgress = false;
let studentMobileMoneyLoadInProgress = false;
let teacherSalaryRefreshTimer = 0;
let teacherAccountRole = "";
let teacherAccountId = "";
let assignedTeacherProgrammes = [];
let selectedTeacherProgrammeId = "";
let teacherStudioLoadRevision = 0;
let teacherAssignmentRefreshInFlight = false;
let teacherProfilePhotoFile = null;
let teacherProfilePhotoPreviewUrl = "";
let activeStudentModule = null;
let studentLessonProgressRefreshInProgress = false;
let teacherDailyAnswerRefreshInProgress = false;
let teacherDailyAnswerRefreshTimer = 0;
let teacherDailyAnswerSubmissions = [];
let teacherDailyAnswerViewState = {
  search: "",
  filter: "all",
  openStudentKey: "",
  openDayKey: "",
};

function syncStudentNavigation() {
  const hash = window.location.hash;
  const activeHref = studentNavigationLinks.some((link) => link.hash === hash)
    ? hash
    : "#student-overview";

  for (const link of studentNavigationLinks) {
    const active = link.hash === activeHref;
    link.classList.toggle("is-active", active);
    if (active) link.setAttribute("aria-current", "location");
    else link.removeAttribute("aria-current");
  }
  for (const view of studentDashboardViews) {
    const active = view.id === activeHref.slice(1);
    view.hidden = !active;
    if (active && !studentDashboard.hidden) {
      window.requestAnimationFrame(() => view.scrollIntoView({ block: "start" }));
    }
  }
  if (activeHref === "#student-fees" && !studentDashboard.hidden) {
    void loadStudentMobileMoneyAccounts();
    void refreshStudentPaymentStatus();
  }
}

if (studentNavigationLinks.length) {
  syncStudentNavigation();
  window.addEventListener("hashchange", syncStudentNavigation);
}

function syncTeacherNavigation() {
  const hash = window.location.hash;
  const hashTarget = hash ? document.getElementById(hash.slice(1)) : null;
  const parentView = hashTarget?.closest("[data-teacher-dashboard-view]");
  const viewId = parentView?.dataset.teacherDashboardView;
  const activeHref = teacherNavigationLinks.some((link) => link.hash === hash)
    ? hash
    : teacherNavigationLinks.some((link) => link.hash === `#${viewId}`)
      ? `#${viewId}`
      : "#teacher-overview";
  const activeViewId = activeHref.slice(1);

  for (const link of teacherNavigationLinks) {
    const active = link.hash === activeHref;
    link.classList.toggle("is-active", active);
    if (active) link.setAttribute("aria-current", "location");
    else link.removeAttribute("aria-current");
  }
  for (const view of teacherDashboard.querySelectorAll("[data-teacher-dashboard-view]")) {
    const active = view.dataset.teacherDashboardView === activeViewId;
    view.hidden = !active;
    if (active && !teacherDashboard.hidden && hash) {
      window.requestAnimationFrame(() => view.scrollIntoView({ block: "start" }));
    }
  }
  if (activeViewId === "teacher-salary" && teacherAccountRole === "teacher") {
    void loadTeacherSalaryPayments();
  }
}

if (teacherNavigationLinks.length) {
  syncTeacherNavigation();
  window.addEventListener("hashchange", syncTeacherNavigation);
}

const paths = isStudentPage
  ? {
      session: "/api/dashboard/session",
      login: "/api/auth/login",
      loginPanel: studentLoginPanel,
      loginForm: document.querySelector("#student-login-form"),
      loginMessage: document.querySelector("#student-login-message"),
      dashboard: studentDashboard,
    }
  : isTeacherPage
    ? {
        session: "/api/dashboard/session",
        login: "/api/auth/login",
        loginPanel: teacherLoginPanel,
        loginForm: document.querySelector("#teacher-login-form"),
        loginMessage: document.querySelector("#teacher-login-message"),
        dashboard: teacherDashboard,
      }
    : null;

async function requestJson(url, options = {}) {
  const response = await fetch(url, {
    credentials: "same-origin",
    ...options,
    headers: {
      ...(options.body && !(options.body instanceof FormData)
        ? { "Content-Type": "application/json" }
        : {}),
      ...options.headers,
    },
  });
  let value;
  try {
    value = await response.json();
  } catch {
    throw new Error("The server returned an unreadable response. Please try again.");
  }
  if (!response.ok) {
    const error = new Error(value.error || "The request could not be completed.");
    if (typeof value.referenceCode === "string") error.referenceCode = value.referenceCode;
    throw error;
  }
  return value;
}

function node(tag, className = "", text = "") {
  const element = document.createElement(tag);
  if (className) element.className = className;
  const safeText = window.tgfSafeText ? window.tgfSafeText(text) : String(text || "");
  if (safeText) element.textContent = safeText;
  return element;
}

function formatXaf(amount) {
  return `XAF ${new Intl.NumberFormat("en-CM").format(amount)}`;
}

function getDoualaToday() {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Africa/Douala",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return `${values.year}-${values.month}-${values.day}`;
}

function getInstallmentAvailableDate(installment) {
  if (installment.windowStartDate) return installment.windowStartDate;
  if (!installment.dueAt) return "";
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Africa/Douala",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date(installment.dueAt));
  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return `${values.year}-${values.month}-${values.day}`;
}

function formatDoualaDate(value) {
  if (!value) return "";
  const date = new Date(`${value}T12:00:00+01:00`);
  return new Intl.DateTimeFormat("en-CM", {
    dateStyle: "medium",
    timeZone: "Africa/Douala",
  }).format(date);
}

function isPaymentProofVideo(file) {
  return /\.(mp4|mov|webm)$/i.test(file.name);
}

function paymentProofSizeLimit(file) {
  return isPaymentProofVideo(file) ? 100 * 1024 * 1024 : 10 * 1024 * 1024;
}

function createPaymentPlanSummary(programme) {
  const installments = Array.isArray(programme.installments) ? programme.installments : [];
  if (!installments.length) return null;
  const summary = node("div", "student-fee-schedule");
  summary.append(
    node("h4", "", `Total course fee: ${formatXaf(programme.totalFee)}`),
    node("p", "admin-field-hint", "Payment windows use inclusive dates in Africa/Douala."),
  );
  for (const installment of installments) {
    const window = installment.windowStartDate && installment.windowEndDate
      ? `${formatDoualaDate(installment.windowStartDate)} – ${formatDoualaDate(installment.windowEndDate)}`
      : Number.isInteger(installment.dueDaysAfterEnrollment)
        ? `${installment.dueDaysAfterEnrollment} days after enrollment`
        : "Date to be confirmed";
    summary.append(node(
      "p",
      "student-fee-installment",
      `${installment.label}: ${formatXaf(installment.amount)} · ${window}`,
    ));
  }
  return summary;
}

function parsePageRange(text) {
  const match = String(text || "").match(/\bpages?\s+(\d+)(?:\s*(?:-|–|to)\s*(\d+))?/i);
  if (!match) return null;
  const start = Number(match[1]);
  const end = Number(match[2] || match[1]);
  return Number.isInteger(start) && Number.isInteger(end) && end >= start
    ? { start, end }
    : null;
}

function pageRangeForWeek(week) {
  const materialRanges = (week?.materials || [])
    .filter((material) => Number.isInteger(material.pageStart) && Number.isInteger(material.pageEnd))
    .map((material) => ({ start: material.pageStart, end: material.pageEnd }));
  if (materialRanges.length) {
    return {
      start: Math.min(...materialRanges.map((range) => range.start)),
      end: Math.max(...materialRanges.map((range) => range.end)),
    };
  }
  const lessonRanges = [...String(week?.lessonContent || "").matchAll(/^Day [1-5] \| ([^\n]+)/gm)]
    .map((marker) => parsePageRange(marker[1]))
    .filter(Boolean);
  return lessonRanges.length
    ? {
        start: Math.min(...lessonRanges.map((range) => range.start)),
        end: Math.max(...lessonRanges.map((range) => range.end)),
      }
    : null;
}

function pageRangeForModule(module) {
  const ranges = (module?.weeks || []).map(pageRangeForWeek).filter(Boolean);
  return ranges.length
    ? {
        start: Math.min(...ranges.map((range) => range.start)),
        end: Math.max(...ranges.map((range) => range.end)),
      }
    : null;
}

function pageRangeLabel(range) {
  if (!range) return "";
  return range.start === range.end
    ? `page ${range.start}`
    : `pages ${range.start}-${range.end}`;
}

function hasSourceExtractionWarning(module) {
  return [module?.description, ...(module?.weeks || []).map((week) => week.description)]
    .some((description) => /automatic text extraction could not read this source/i.test(description || ""));
}

function formatModuleTitle(module) {
  let title = String(module?.title || "")
    .replace(/^(?:Module\s+\d+\s*:\s*)+/i, "")
    .trim();
  const pageRange = pageRangeForModule(module);
  if (pageRange && /^(?:page\s+\d+|source segment\s+\d+|source section|assigned source section)$/i.test(title)) {
    title = `Source ${pageRangeLabel(pageRange)}`;
  }
  return title || (pageRange ? `Source ${pageRangeLabel(pageRange)}` : "Course materials");
}

function formatModuleSummary(module) {
  const weeks = module?.weeks || [];
  const hasDailyPlan = weeks.length > 0 &&
    weeks.every((week) => parseWeekDayMarkers(week.lessonContent).length === 5);
  const planSummary = weeks.length
    ? `${weeks.length} weeks${hasDailyPlan ? ` · ${weeks.length * 5} study days` : ""}`
    : "";
  const pageRange = pageRangeForModule(module);
  const pageSummary = pageRange ? `Source ${pageRangeLabel(pageRange)}` : "";
  if (hasSourceExtractionWarning(module)) {
    return [
      planSummary,
      pageSummary,
      "Open the assigned pages in the original document; daily prompts are study guidance, not extracted lesson text.",
    ].filter(Boolean).join(" · ");
  }
  return module?.description || [planSummary, pageSummary].filter(Boolean).join(" · ") || "Course outline";
}

function stripSourceExtractionWarning(description) {
  return String(description || "")
    .replace(/Automatic text extraction could not read this source\.[\s\S]*$/i, "")
    .trim();
}

function formatWeekTitle(week) {
  const weekNumber = Number(week?.weekNumber) || 0;
  let topic = String(week?.title || "").replace(/^Week\s+\d+\s*:\s*/i, "").trim();
  const pageRange = pageRangeForWeek(week);
  if (pageRange && /^(?:page\s+\d+|source segment\s+\d+|source section|assigned source section)$/i.test(topic)) {
    topic = `Source ${pageRangeLabel(pageRange)}`;
  }
  return `Week ${weekNumber}${topic ? `: ${topic}` : ""}`;
}

function getStudentPaymentStatusSnapshot(programmes) {
  return JSON.stringify(programmes.map((programme) => [
    programme.id,
    programme.enrollmentId || "",
    programme.paymentStatus || "",
    Number(programme.amountPaid) || 0,
    Number(programme.amountPending) || 0,
    Number(programme.outstandingBalance) || 0,
    programme.paymentRejectionReason || "",
    (programme.paymentHistory || []).map((payment) => [
      payment.id,
      payment.status,
      payment.amount,
    ]),
  ]));
}

async function loadStudentMobileMoneyAccounts() {
  if (!studentMobileMoneyList || studentMobileMoneyLoadInProgress) return;
  studentMobileMoneyLoadInProgress = true;
  try {
    const result = await requestJson("/api/public/mobile-money", { cache: "no-store" });
    studentMobileMoneyList.replaceChildren();
    if (!result.items.length) {
      studentMobileMoneyList.append(node("p", "admin-empty", "Payment numbers will be announced soon."));
      return;
    }
    for (const account of result.items) {
      const card = node("article", "student-mobile-money-card");
      const details = node("div", "student-mobile-money-details");
      details.append(
        node("p", "micro-label", account.providerName),
        node("h4", "", account.accountHolderName),
        node("strong", "student-mobile-money-number", account.phone),
      );
      const copy = node("button", "small-action", "Copy number");
      copy.type = "button";
      copy.addEventListener("click", async () => {
        copy.disabled = true;
        try {
          await navigator.clipboard.writeText(account.phone);
          copy.textContent = "Copied";
        } catch {
          showMessage(document.querySelector("#student-course-message"), "The number could not be copied. Select and copy it manually.", true);
        } finally {
          copy.disabled = false;
        }
      });
      card.append(details, copy);
      studentMobileMoneyList.append(card);
    }
  } catch {
    studentMobileMoneyList.replaceChildren(
      node("p", "admin-empty", "Payment numbers could not be loaded. Try again when you return to this page."),
    );
  } finally {
    studentMobileMoneyLoadInProgress = false;
  }
}

function renderTeacherSalaryPayments(payments) {
  teacherSalaryList.replaceChildren();
  if (!payments.length) {
    teacherSalaryList.append(node("p", "admin-empty", "No salary payments have been recorded yet."));
    return;
  }
  for (const payment of payments) {
    const card = node("article", "teacher-salary-payment-card");
    const status = payment.resolvedAt && payment.status === "not_received"
      ? "Dispute resolved"
      : payment.status === "awaiting_confirmation"
        ? "Awaiting confirmation"
        : payment.status === "received"
          ? "Received"
          : "Not received";
    const period = new Intl.DateTimeFormat("en-CM", {
      month: "long",
      year: "numeric",
      timeZone: "Africa/Douala",
    }).format(new Date(`${String(payment.period).slice(0, 7)}-01T12:00:00+01:00`));
    const amount = `XAF ${new Intl.NumberFormat("en-CM").format(payment.amount)}`;
    card.append(
      node("h3", "", amount),
      node("p", "", `${period} · Recorded ${new Intl.DateTimeFormat("en-CM", { dateStyle: "medium" }).format(new Date(payment.createdAt))}`),
      node("span", `student-fee-status${payment.status === "awaiting_confirmation" ? " is-pending" : payment.status === "received" ? " is-paid" : " is-rejected"}`, status),
    );
    if (payment.note) card.append(node("p", "admin-location-subtitle", payment.note));
    if (payment.paymentMethod || payment.paymentReference) {
      card.append(node("p", "admin-location-subtitle",
        [payment.paymentMethod, payment.paymentReference].filter(Boolean).join(" · ")));
    }
    if (payment.status === "not_received" && payment.disputeNote) {
      card.append(node("p", "admin-message is-error", `Your note: ${payment.disputeNote}`));
    }
    if (payment.status === "awaiting_confirmation") {
      const actions = node("div", "admin-user-controls");
      const confirm = node("button", "small-action", "Confirm received");
      confirm.type = "button";
      confirm.addEventListener("click", () => void respondToSalaryPayment(payment.id, "received"));
      const dispute = node("button", "small-action small-action-danger", "I haven't received it");
      dispute.type = "button";
      dispute.addEventListener("click", () => void respondToSalaryPayment(payment.id, "not_received"));
      actions.append(confirm, dispute);
      card.append(actions);
    }
    teacherSalaryList.append(card);
  }
}

async function loadTeacherSalaryPayments() {
  if (!teacherSalaryList || teacherAccountRole !== "teacher") return;
  try {
    const result = await requestJson("/api/teacher/salary", { cache: "no-store" });
    renderTeacherSalaryPayments(result.items);
    showMessage(teacherSalaryMessage, "");
  } catch (error) {
    showMessage(teacherSalaryMessage, error.message, true);
  }
}

async function respondToSalaryPayment(paymentId, action) {
  let note = "";
  if (action === "not_received") {
    const entered = await window.tgfDialogs.prompt(
      "I haven't received this payment. Add an optional note for the administrator:",
    );
    if (entered === null) return;
    note = entered.trim();
  }
  try {
    await requestJson(`/api/teacher/salary/${encodeURIComponent(paymentId)}/respond`, {
      method: "POST",
      body: JSON.stringify({ action, note }),
    });
    await loadTeacherSalaryPayments();
    showMessage(
      teacherSalaryMessage,
      action === "received"
        ? "Your confirmation was sent to the administrator."
        : "Your report was sent to the administrator.",
    );
  } catch (error) {
    showMessage(teacherSalaryMessage, error.message, true);
  }
}

function showMessage(element, message, error = false) {
  if (!element) return;
  element.textContent = message;
  element.classList.toggle("is-error", error);
}

function clearPaymentProofError() {
  showMessage(studentPaymentProofMessage, "");
}

function showPaymentProofFailure(error) {
  const referenceCode = error && typeof error === "object" && "referenceCode"
    ? String(error.referenceCode || "")
    : "";
  showMessage(
    studentPaymentProofMessage,
    "We couldn't save your payment proof. Please try again, or upload a smaller image.",
    true,
  );
  if (referenceCode) {
    studentPaymentProofMessage.append(document.createTextNode(` Reference: ${referenceCode}`));
  }
  const retry = document.createElement("button");
  retry.type = "button";
  retry.className = "small-action";
  retry.textContent = "Retry";
  retry.addEventListener("click", () => {
    clearPaymentProofError();
    if (studentPaymentProof.dataset.programmeId) studentPaymentProof.click();
  });
  studentPaymentProofMessage.append(retry);
}

function createButton(text, callback, className = "button button-dark") {
  const button = node("button", className, text);
  button.type = "button";
  button.addEventListener("click", callback);
  return button;
}

function lockDashboardActions(dashboard) {
  if (!dashboard) return;
  dashboard.classList.add("is-account-locked");
  dashboard.querySelectorAll("button, input, select, textarea, form").forEach((element) => {
    if (element.closest("[data-lock-exempt]")) return;
    element.disabled = true;
  });
  dashboard.querySelectorAll("a[href]").forEach((link) => {
    if (link.closest("[data-lock-exempt]")) return;
    link.setAttribute("aria-disabled", "true");
    link.dataset.lockedHref = link.getAttribute("href") || "";
    link.removeAttribute("href");
  });
  dashboard.querySelectorAll("[title]").forEach((element) => {
    element.title = "Available after admin approval";
  });
}

function unlockDashboardActions(dashboard) {
  if (!dashboard) return;
  dashboard.classList.remove("is-account-locked");
  dashboard.querySelectorAll("[data-locked-href]").forEach((link) => {
    link.setAttribute("href", link.dataset.lockedHref);
  });
  dashboard.querySelectorAll("[aria-disabled='true']").forEach((element) => {
    element.removeAttribute("aria-disabled");
  });
  dashboard.querySelectorAll("button, input, select, textarea").forEach((element) => {
    element.disabled = false;
  });
}

function showClassroomLogin(message = "", error = false) {
  const messageCenter = document.querySelector('[data-message-center="user"]');
  if (messageCenter) messageCenter.hidden = true;
  clearPaymentProofError();
  window.dispatchEvent(new Event("tgf-account-signed-out"));
  paths.loginPanel.hidden = false;
  paths.dashboard.hidden = true;
  if (isStudentPage) {
    studentAccountStatusMessage.hidden = true;
    studentLoginPanel.querySelector(".admin-intro").textContent =
      "Sign in to continue your course, or create your student account to enroll.";
    document.querySelector("#student-login-form").hidden = false;
    document.querySelector("#student-register-form").hidden = false;
  }
  if (isTeacherPage) {
    teacherAccountRole = "";
    teacherAccountId = "";
    assignedTeacherProgrammes = [];
    selectedTeacherProgrammeId = "";
    document.querySelector("#teacher-login-form").hidden = false;
    document.querySelector("#teacher-register-form").hidden = false;
  }
  if (studentEnrollmentPanel) studentEnrollmentPanel.hidden = true;
  if (studentPendingPanel) studentPendingPanel.hidden = true;
  if (studentLessonPanel) studentLessonPanel.hidden = true;
  if (teacherRoom) teacherRoom.hidden = true;
  if (teacherLiveRoom) teacherLiveRoom.hidden = true;
  classroomSignOut.hidden = true;
  const teacherAccountStatusMessage = document.querySelector("#teacher-account-status-message");
  if (teacherAccountStatusMessage) teacherAccountStatusMessage.hidden = true;
  if (message) showMessage(paths.loginMessage, message, error);
}

async function loadStudentCourses(programmesSnapshot) {
  const shouldReturnToDashboard = studentDashboard.hidden;
  const pendingPanelWasVisible = !studentPendingPanel.hidden;
  clearPaymentProofError();
  if (shouldReturnToDashboard) {
    studentDashboard.hidden = true;
    if (pendingPanelWasVisible) {
      studentPendingPanel.setAttribute("aria-busy", "true");
    } else {
      studentPendingPanel.hidden = true;
      studentEnrollmentPanel.hidden = false;
      studentEnrollmentList.setAttribute("aria-busy", "true");
    }
  }
  showMessage(studentEnrollmentMessage, "");
  try {
    const programmes = programmesSnapshot || await requestJson("/api/student/courses");
    studentRetryEnrollments.hidden = true;
    studentEnrollmentList.setAttribute("aria-busy", "false");
    studentPendingPanel.setAttribute("aria-busy", "false");
    showMessage(studentCourseRefreshMessage, "");
    studentPaymentStatusSnapshot = getStudentPaymentStatusSnapshot(programmes);
    void loadStudentMobileMoneyAccounts();
    const approvedProgrammes = programmes.filter((programme) => programme.enrollmentStatus === "approved");
    const pendingProgrammes = programmes.filter((programme) => programme.enrollmentStatus === "pending");
    renderStudentLearningProgress(approvedProgrammes);
    studentCourseList.replaceChildren();
    studentPathwayList.replaceChildren();
    studentFeeList.replaceChildren();
    studentEnrollmentList.replaceChildren();
    studentLiveClassList.replaceChildren();

    if (!approvedProgrammes.length) {
      studentDashboard.hidden = true;
      if (pendingProgrammes.length) {
        studentEnrollmentPanel.hidden = true;
        studentPendingPanel.hidden = false;
        studentPendingProgrammes.replaceChildren(
          ...pendingProgrammes.map((programme) => {
            const card = node("article", "course-card");
            card.append(
              node("p", "micro-label", "Awaiting administrator confirmation"),
              node("h2", "", programme.title),
              node(
                "p",
                "admin-intro",
                programme.paymentStatus === "not_required"
                  ? "No registration fee is due. Your enrollment is awaiting administrator approval."
                  : programme.paymentStatus === "approved"
                  ? "Payment verified. Your enrollment is awaiting administrator approval."
                  : programme.paymentStatus === "pending"
                    ? "Your payment evidence is being reviewed."
                    : "Your enrollment request is received. Upload payment evidence for review.",
              ),
            );
            const paymentPlanSummary = createPaymentPlanSummary(programme);
            if (paymentPlanSummary) card.append(paymentPlanSummary);
            if (programme.paymentStatus === "not_required") {
              card.append(node("span", "enrollment-badge", "Enrollment pending"));
            } else if (programme.paymentStatus === "approved") {
              card.append(node("span", "enrollment-badge is-open", "Payment verified · Enrollment pending"));
            } else if (programme.paymentStatus === "pending") {
              card.append(node("span", "enrollment-badge", "Payment review pending"));
            } else {
              if (programme.paymentRejectionReason) {
                card.append(node("p", "admin-message is-error", `Payment not accepted: ${programme.paymentRejectionReason}`));
              }
              if (Number(programme.registrationFee) > 0) {
                card.append(node(
                  "p",
                  "admin-field-hint",
                  programme.paymentInstructions || "Contact the administrator for payment instructions.",
                ));
              }
              card.append(
                createButton(
                  "Upload payment evidence",
                  () => void requestStudentEnrollment(programme),
                  "button button-orange",
                ),
              );
            }
            return card;
          }),
        );
        showMessage(studentPendingMessage, "Your learning dashboard will become available as soon as your enrollment is approved.");
        return;
      }

      studentPendingPanel.hidden = true;
      studentEnrollmentPanel.hidden = false;
      if (!programmes.length) {
        studentEnrollmentList.append(
          node("p", "admin-empty", "There are no programmes open for enrollment yet. Please check back soon."),
        );
      }
      for (const programme of programmes) {
        const card = node("article", "course-card");
        card.append(
          node("p", "micro-label", "TGFVP programme"),
          node("h2", "", programme.title),
          node("p", "admin-intro", programme.description || "Contact TGFVP for programme details."),
          node(
            "p",
            "admin-location-subtitle",
            Number(programme.registrationFee) > 0
              ? `Registration fee: XAF ${new Intl.NumberFormat("en-CM").format(programme.registrationFee)}`
              : "No registration fee",
          ),
        );
        const paymentPlanSummary = createPaymentPlanSummary(programme);
        if (paymentPlanSummary) card.append(paymentPlanSummary);
        if (Number(programme.registrationFee) > 0) {
          card.append(
            node(
              "p",
              "admin-field-hint",
              "You can submit your enrollment request now and upload payment evidence afterward.",
            ),
            node(
              "p",
              "admin-field-hint",
              programme.paymentInstructions || "Contact the administrator for payment instructions.",
            ),
          );
        }
        if (programme.enrollmentStatus === "rejected" && programme.rejectionReason) {
          card.append(node("p", "admin-message is-error", `Previous request: ${programme.rejectionReason}`));
        }
        card.append(
          createButton(
            "Request enrollment",
            () => void requestStudentEnrollment(programme),
            "button button-orange",
          ),
        );
        studentEnrollmentList.append(card);
      }
      showMessage(studentEnrollmentMessage, "");
      return;
    }

    studentEnrollmentPanel.hidden = true;
    studentPendingPanel.hidden = true;
    studentDashboard.hidden = false;
    if (shouldReturnToDashboard) window.scrollTo(0, 0);
    syncStudentNavigation();
    const allModules = approvedProgrammes.flatMap((programme) => programme.modules);
    const liveClasses = approvedProgrammes.flatMap((programme) => programme.liveClasses || []);
    document.querySelector("#student-active-count").textContent = String(approvedProgrammes.length);
    document.querySelector("#student-completed-count").textContent = String(allModules.filter((module) => module.completed).length);
    const liveCount = document.querySelector("#student-live-count");
    liveCount.dataset.courseLiveCount = String(liveClasses.length);
    liveCount.textContent = String(
      liveClasses.length +
      Number(liveCount.dataset.timetableLiveCount || 0) +
      Number(liveCount.dataset.invitationLiveCount || 0),
    );

    for (const programme of approvedProgrammes) {
      const card = node("article", "student-pathway-card");
      const details = node("div", "student-pathway-copy");
      const completedModules = programme.modules.filter((module) => module.completed).length;
      details.append(
        node("p", "micro-label", "Enrolled programme"),
        node("h3", "", programme.title),
        node("p", "", programme.description || "Continue your studies in this programme."),
      );
      card.append(
        details,
        node(
          "span",
          "student-pathway-progress",
          programme.modules.length
            ? `${completedModules} of ${programme.modules.length} modules complete`
            : "Your instructor is preparing the first module.",
        ),
        createButton(
          "View course",
          () => {
            window.location.hash = "#student-my-course";
          },
          "button button-quiet",
        ),
      );
      studentPathwayList.append(card);
    }

    const enrolledProgrammes = programmes.filter((programme) => programme.enrollmentStatus !== "not_enrolled");
    for (const programme of enrolledProgrammes) {
      const card = node("details", "course-card student-course-details");
      const header = node("summary", "student-course-summary");
      const heading = node("div", "admin-panel-heading");
      const description = node("div");
      description.append(
        node("p", "micro-label", programme.enrollmentStatus === "approved" ? "Your enrolled course" : "TGFVP programme"),
        node("h2", "", programme.title),
        node("p", "admin-intro", programme.description || "Contact TGFVP for programme details."),
      );
      const badge = node(
        "span",
        programme.enrollmentStatus === "approved" ? "enrollment-badge is-open" : "enrollment-badge",
        programme.enrollmentStatus === "approved"
          ? "Enrolled"
          : programme.enrollmentStatus === "pending"
            ? "Awaiting approval"
            : programme.isActive
              ? "Enrollment open"
              : "Enrollment closed",
      );
      heading.append(description, badge);
      header.append(heading);
      card.append(header);

      if (programme.enrollmentStatus === "pending") {
        card.append(node("span", "enrollment-badge", "Pending approval"));
        const paymentPlanSummary = createPaymentPlanSummary(programme);
        if (paymentPlanSummary) card.append(paymentPlanSummary);
        if (Number(programme.registrationFee) > 0 &&
            programme.paymentStatus !== "pending" &&
            programme.paymentStatus !== "approved") {
          card.append(
            node(
              "p",
              "admin-field-hint",
              programme.paymentInstructions || "Contact the administrator for payment instructions.",
            ),
            createButton(
              "Upload payment evidence",
              () => void requestStudentEnrollment(programme),
              "button button-orange",
            ),
          );
        }
      } else if (programme.enrollmentStatus !== "approved") {
        const actions = node("div", "course-actions");
        actions.append(node(
          "p",
          "admin-location-subtitle",
          Number(programme.registrationFee) > 0
            ? `Registration fee: XAF ${new Intl.NumberFormat("en-CM").format(programme.registrationFee)}`
            : "No registration fee",
        ));
        const paymentPlanSummary = createPaymentPlanSummary(programme);
        if (paymentPlanSummary) card.append(paymentPlanSummary);
        actions.append(
          createButton(
            "Request enrollment",
            () => void requestStudentEnrollment(programme),
            "button button-orange",
          ),
        );
        card.append(actions);
      } else {
        const paymentInfo = node("article", "student-fee-card");
        const feeHeading = node("div", "student-fee-heading");
        const feeTitle = node("div");
        feeTitle.append(
          node("p", "micro-label", "Payment plan"),
          node("h3", "", programme.title),
        );
        const feeStatus = programme.amountPending > 0
          ? "Awaiting review"
          : programme.outstandingBalance <= 0
            ? "Paid in full"
            : programme.paymentStatus === "rejected"
              ? "Receipt declined"
              : "Payment due";
        const feeStatusClass = programme.amountPending > 0
          ? "student-fee-status is-pending"
          : programme.outstandingBalance <= 0
            ? "student-fee-status is-paid"
            : programme.paymentStatus === "rejected"
              ? "student-fee-status is-rejected"
              : "student-fee-status";
        feeHeading.append(feeTitle, node("span", feeStatusClass, feeStatus));
        paymentInfo.append(feeHeading);
        const paymentMetrics = node("div", "student-fee-metrics");
        for (const [label, amount] of [
          ["Total fee", programme.totalFee],
          ["Paid", programme.amountPaid],
          ["Awaiting approval", programme.amountPending],
          ["Balance due", programme.outstandingBalance],
        ]) {
          const metric = node("div", "student-fee-metric");
          metric.append(
            node("span", "", label),
            node("strong", "", formatXaf(amount)),
          );
          paymentMetrics.append(metric);
        }
        paymentInfo.append(paymentMetrics);
        if (programme.totalFee > 0) {
          const progress = document.createElement("progress");
          progress.className = "student-fee-progress";
          progress.max = programme.totalFee;
          progress.value = Math.min(programme.amountPaid, programme.totalFee);
          progress.setAttribute(
            "aria-label",
            `${formatXaf(programme.amountPaid)} paid of ${formatXaf(programme.totalFee)}`,
          );
          paymentInfo.append(progress);
        }
        if (programme.amountPending > 0) {
          paymentInfo.append(node(
            "p",
            "student-fee-notice is-pending",
            `Payment evidence sent · Waiting for administrator approval. ${formatXaf(programme.amountPending)} will be deducted from your balance after approval.`,
          ));
        } else if (programme.paymentStatus === "rejected" && programme.paymentRejectionReason) {
          paymentInfo.append(node(
            "p",
            "student-fee-notice is-rejected",
            `Your receipt was declined: ${programme.paymentRejectionReason}. Please upload a new receipt for this payment.`,
          ));
        }
        const instructions = node("div", "student-fee-instructions");
        instructions.append(
          node("span", "", "How to pay"),
          node(
            "p",
            "",
            programme.paymentInstructions ||
              "Payment instructions have not been added yet. Contact the administrator before paying.",
          ),
        );
        paymentInfo.append(instructions);
        const paymentHistory = Array.isArray(programme.paymentHistory)
          ? programme.paymentHistory
          : [];
        const historySection = node("details", "student-payment-history");
        const historyHeading = node("summary", "", `Payment history · ${paymentHistory.length}`);
        const historyList = node("div", "payment-history");
        historySection.append(historyHeading);
        for (const payment of paymentHistory) {
          const entry = node("div", "payment-history-entry");
          const label = payment.paymentLabel ||
            (payment.paymentType === "manual" ? "School-recorded payment" : "Receipt submitted");
          const date = new Intl.DateTimeFormat("en-CM", {
            dateStyle: "medium",
            timeStyle: "short",
          }).format(new Date(payment.occurredAt));
          const status = payment.status === "approved"
            ? "Approved"
            : payment.status === "rejected"
              ? "Declined"
              : "Awaiting review";
          entry.append(
            node("strong", "", label),
            node("span", "", `${formatXaf(payment.amount)} · ${status} · ${date}`),
          );
          historyList.append(entry);
        }
        historySection.append(historyList);
        paymentInfo.append(historySection);
        const installments = Array.isArray(programme.installments)
          ? [...programme.installments].sort((left, right) => left.sequenceNumber - right.sequenceNumber)
          : [];
        const pendingReview = Number(programme.amountPending) > 0;
        let paidToAllocate = Math.max(Number(programme.amountPaid) || 0, 0);
        const paymentOptions = installments.map((installment, index) => {
          const installmentAmount = Number(installment.amount);
          const paidTowardInstallment = Math.min(paidToAllocate, installmentAmount);
          paidToAllocate -= paidTowardInstallment;
          return {
            ...installment,
            sequenceNumber: Number(installment.sequenceNumber) || index + 1,
            amountDue: Math.max(installmentAmount - paidTowardInstallment, 0),
          };
        });
        const nextInstallment = paymentOptions.find((installment) => installment.amountDue > 0);
        const nextPaymentWindowNotOpen = Boolean(nextInstallment) &&
          getInstallmentAvailableDate(nextInstallment) > getDoualaToday();
        if (paymentOptions.length) {
          const scheduleSection = node("div", "student-fee-schedule");
          const scheduleHeading = node("div", "student-fee-schedule-heading");
          scheduleHeading.append(
            node("h4", "", "Your payment schedule"),
            node("p", "", "Registration is included in the total course fee."),
          );
          scheduleSection.append(scheduleHeading);
          for (const installment of paymentOptions) {
            const windowStart = installment.windowStartDate || "";
            const windowEnd = installment.windowEndDate || "";
            const availableDate = getInstallmentAvailableDate(installment);
            const dueDate = installment.dueAt
              ? new Intl.DateTimeFormat("en-CM", {
                  dateStyle: "medium",
                  timeZone: "Africa/Douala",
                }).format(new Date(installment.dueAt))
              : "Date to be confirmed";
            const dateWindow = windowStart && windowEnd
              ? `Inclusive window: ${formatDoualaDate(windowStart)} – ${formatDoualaDate(windowEnd)} (Africa/Douala)`
              : `Due ${dueDate}`;
            const windowNotOpen = Boolean(availableDate) && getDoualaToday() < availableDate;
            const windowExpired = Boolean(windowEnd) && getDoualaToday() > windowEnd;
            const status = installment.amountDue === 0
              ? "Paid"
              : pendingReview && installment.sequenceNumber === nextInstallment?.sequenceNumber
                ? "Awaiting review"
                : installment.sequenceNumber === nextInstallment?.sequenceNumber
                  ? windowNotOpen
                    ? `Opens ${formatDoualaDate(availableDate)}`
                    : windowExpired
                      ? `Overdue · ${formatXaf(installment.amountDue)}`
                      : `Next · ${formatXaf(installment.amountDue)}`
                  : "Due after previous payment";
            const row = node("div", "student-fee-installment");
            const installmentName = node("div", "student-fee-installment-name");
            installmentName.append(
              node("strong", "", installment.label),
              node("span", "", dateWindow),
            );
            row.append(
              installmentName,
              node("strong", "student-fee-installment-amount", formatXaf(installment.amount)),
              node(
                "span",
                `student-fee-installment-status${installment.amountDue === 0 ? " is-paid" : ""}`,
                status,
              ),
            );
            scheduleSection.append(row);
          }
          paymentInfo.append(scheduleSection);
        }
        if (programme.outstandingBalance > 0) {
          if (installments.length) {
            const installmentLabel = document.createElement("label");
            installmentLabel.className = "student-payment-label";
            installmentLabel.textContent = "Select the payment you are making";
            const installmentSelect = document.createElement("select");
            installmentSelect.setAttribute("aria-label", `Installment to pay for ${programme.title}`);
            const placeholder = document.createElement("option");
            placeholder.value = "";
            placeholder.textContent = "Choose an installment";
            placeholder.selected = true;
            placeholder.disabled = true;
            installmentSelect.append(placeholder);

            for (const [index, installment] of paymentOptions.entries()) {
              const option = document.createElement("option");
              option.value = String(installment.sequenceNumber);
              const title = installment.label ||
                (installment.paymentCategory === "registration"
                  ? "Registration fee"
                  : `Installment ${index + 1}`);
              const dueDate = installment.dueAt
                ? new Intl.DateTimeFormat("en-CM", {
                    dateStyle: "medium",
                    timeZone: "Africa/Douala",
                  }).format(new Date(installment.dueAt))
                : "Date to be confirmed";
              const windowStart = installment.windowStartDate || "";
              const windowEnd = installment.windowEndDate || "";
              const availableDate = getInstallmentAvailableDate(installment);
              const windowNotOpen = Boolean(availableDate) && getDoualaToday() < availableDate;
              const dateLabel = windowStart && windowEnd
                ? `${formatDoualaDate(windowStart)}–${formatDoualaDate(windowEnd)} (Africa/Douala)`
                : dueDate;
              const status = installment.amountDue === 0
                ? "Paid"
                : pendingReview
                  ? "Awaiting verification"
                  : "Not paid";
              const amountToShow = installment.amountDue || installment.amount;
              option.textContent =
                `${title} · ${formatXaf(amountToShow)} · ${dateLabel} · ${status}`;
              option.dataset.label = title;
              option.dataset.windowStartDate = windowStart;
              option.disabled = pendingReview || installment.amountDue === 0;
              option.dataset.amount = String(installment.amountDue);
              installmentSelect.append(option);
            }
            if (nextInstallment) {
              installmentSelect.value = String(nextInstallment.sequenceNumber);
            }
            installmentLabel.append(installmentSelect);

            const paymentHint = node(
              "p",
              "admin-field-hint",
              pendingReview
                ? "Your submitted payment is being reviewed. Another installment cannot be submitted until it is verified."
                : programme.allowEarlyPayment === false && nextPaymentWindowNotOpen
                  ? `Early payment is off. This payment is due ${formatDoualaDate(getInstallmentAvailableDate(nextInstallment))}.`
                : nextInstallment
                  ? `Due ${formatDoualaDate(getInstallmentAvailableDate(nextInstallment))}. You can pay earlier if you prefer.`
                  : "Attach payment evidence to the selected unpaid installment, then submit.",
            );
            const evidenceLabel = document.createElement("label");
            evidenceLabel.className = "student-payment-label";
            evidenceLabel.textContent = "Payment evidence (PDF, image, Word or MP4/MOV/WebM; max 100 MB for video, 10 MB otherwise)";
            const evidenceInput = document.createElement("input");
            evidenceInput.type = "file";
            evidenceInput.name = "paymentProof";
            evidenceInput.accept = ".pdf,.jpg,.jpeg,.png,.webp,.doc,.docx,.mp4,.mov,.webm";
            evidenceInput.setAttribute("aria-label", `Payment evidence for ${programme.title}`);
            evidenceInput.hidden = true;
            evidenceLabel.append(evidenceInput);
            const uploadBox = node("div", "payment-evidence-dropzone");
            uploadBox.append(
              node("strong", "", "Choose payment evidence"),
              node("span", "admin-location-subtitle", "PDF, image, Word or video · up to 10 MB, or 100 MB for video"),
            );
            const chooseButton = node("button", "button button-quiet payment-evidence-choose", "Choose file");
            chooseButton.type = "button";
            uploadBox.append(chooseButton);
            evidenceLabel.append(uploadBox);
            const preview = node("div", "payment-evidence-preview");
            preview.hidden = true;
            evidenceLabel.append(preview);
            const clearPaymentError = () => {
              const message = document.querySelector("#student-course-message");
              if (message.classList.contains("is-error")) showMessage(message, "");
            };
            const earlyLockedInitially = programme.allowEarlyPayment === false && nextPaymentWindowNotOpen;
            evidenceInput.disabled = pendingReview || !nextInstallment || earlyLockedInitially;
            uploadBox.classList.toggle("is-disabled", evidenceInput.disabled);
            chooseButton.disabled = evidenceInput.disabled;
            installmentSelect.addEventListener("change", () => {
              clearPaymentError();
              if (programme.allowEarlyPayment === false) {
                const selected = paymentOptions.find((item) =>
                  String(item.sequenceNumber) === installmentSelect.value);
                const availableDate = selected ? getInstallmentAvailableDate(selected) : "";
                const locked = Boolean(availableDate) && getDoualaToday() < availableDate;
                evidenceInput.disabled = pendingReview || !nextInstallment || locked;
                uploadBox.classList.toggle("is-disabled", evidenceInput.disabled);
                chooseButton.disabled = evidenceInput.disabled;
                paymentHint.textContent = locked
                  ? `Early payment is off. Due ${formatDoualaDate(availableDate)}.`
                  : `Due ${formatDoualaDate(availableDate || "")}. You can pay earlier if you prefer.`;
              }
            });
            chooseButton.addEventListener("click", () => evidenceInput.click());
            uploadBox.addEventListener("click", (event) => {
              if (event.target !== chooseButton) evidenceInput.click();
            });
            uploadBox.addEventListener("dragover", (event) => {
              event.preventDefault();
              uploadBox.classList.add("is-dragover");
            });
            uploadBox.addEventListener("dragleave", () => uploadBox.classList.remove("is-dragover"));
            uploadBox.addEventListener("drop", (event) => {
              event.preventDefault();
              uploadBox.classList.remove("is-dragover");
              const file = event.dataTransfer?.files?.[0];
              if (!file) return;
              const transfer = new DataTransfer();
              transfer.items.add(file);
              evidenceInput.files = transfer.files;
              evidenceInput.dispatchEvent(new Event("change", { bubbles: true }));
            });
            evidenceInput.addEventListener("change", () => {
              clearPaymentError();
              const file = evidenceInput.files?.[0];
              preview.replaceChildren();
              preview.hidden = !file;
              if (!file) {
                paymentButton.disabled = true;
                return;
              }
              const validType = /\.(pdf|jpe?g|png|webp|docx?|mp4|mov|webm)$/i.test(file.name);
              const validSize = file.size <= paymentProofSizeLimit(file);
              const name = node("strong", "", file.name);
              const size = node("span", "admin-location-subtitle", `${Math.max(1, Math.round(file.size / 1024))} KB`);
              preview.append(name, size);
              const previewActions = node("div", "payment-evidence-preview-actions");
              const replaceButton = node("button", "small-action", "Replace");
              replaceButton.type = "button";
              replaceButton.addEventListener("click", () => evidenceInput.click());
              const removeButton = node("button", "small-action small-action-danger", "Remove");
              removeButton.type = "button";
              removeButton.addEventListener("click", () => {
                evidenceInput.value = "";
                evidenceInput.dispatchEvent(new Event("change", { bubbles: true }));
              });
              previewActions.append(replaceButton, removeButton);
              preview.append(previewActions);
              if (/^image\/(jpeg|png|webp)$/i.test(file.type) || /\.(jpe?g|png|webp)$/i.test(file.name)) {
                const image = document.createElement("img");
                image.alt = "";
                image.src = URL.createObjectURL(file);
                image.addEventListener("load", () => URL.revokeObjectURL(image.src), { once: true });
                preview.prepend(image);
              }
              if (!validType || !validSize) {
                showMessage(document.querySelector("#student-course-message"),
                  validSize ? "Choose a supported PDF, image, Word or video file." : "This file is too large. Use 10 MB or less, or 100 MB or less for video.",
                  true);
                paymentButton.disabled = true;
                return;
              }
              paymentButton.disabled = pendingReview;
            });

            const paymentForm = document.createElement("form");
            paymentForm.className = "student-payment-submission-form";
            const paymentButton = node(
              "button",
              "button button-orange",
              pendingReview ? "Waiting for approval" : "Submit payment evidence",
            );
            paymentButton.type = "submit";
            installmentSelect.disabled = pendingReview || !nextInstallment;
            paymentButton.disabled = true;
            paymentForm.addEventListener("submit", (event) => {
              event.preventDefault();
              void submitStudentInstallmentPayment(
                programme,
                installmentSelect,
                evidenceInput,
                paymentButton,
              );
            });
            paymentForm.append(installmentLabel, evidenceLabel, paymentHint, paymentButton);
            paymentInfo.append(paymentForm);
          } else {
            paymentInfo.append(node(
              "p",
              "admin-message is-error",
              "No payment schedule is available. Contact the administrator before making a payment.",
            ));
          }
        }

        if (Number(programme.totalFee) > 0) studentFeeList.append(paymentInfo);
        if (programme.courseCompleted) {
          card.append(node(
            "p",
            "admin-message",
            "Congratulations! You have completed this programme. Please be patient while TGFVP prepares the official certificate ceremony.",
          ));
        }
        if (programme.courseContent?.fileUrl) {
          const source = node("section", "course-approved-source");
          source.append(
            node("h3", "", "Approved course content"),
            node("p", "admin-location-subtitle", programme.courseContent.title),
            renderCourseSourceContent(programme.courseContent),
          );
          card.append(source);
        }
        const list = node("div", "course-module-list");
        if (!programme.modules.length) {
          list.append(
            node(
              "p",
              "admin-empty",
              "Your instructor is preparing the first module. It will appear here when the administrator releases it.",
            ),
          );
        }
        for (const module of programme.modules) {
          const item = node(
            "article",
            `course-module-card${module.completed ? " is-complete" : ""}${module.isUnlocked ? "" : " is-locked"}`,
          );
          const moduleTitle = node("div", "course-module-title");
          moduleTitle.append(node("span", "module-position-badge", String(module.position)));
          const moduleDetails = node("div");
          moduleDetails.append(
            node("h3", "", formatModuleTitle(module)),
            node(
              "p",
              "",
              module.completed
                ? "Completed"
                : module.isUnlocked
                  ? formatModuleSummary(module)
                  : module.isReleased
                    ? "Complete the previous module to unlock this lesson."
                    : "Waiting for your administrator to release this module.",
            ),
          );
          moduleTitle.append(moduleDetails);
          item.append(moduleTitle);
          if (module.completed) {
            item.append(node("span", "enrollment-badge is-open", "Complete"));
          } else if (module.isUnlocked) {
            item.append(
              createButton("Open module", () => void openStudentLesson(module), "button button-orange"),
            );
          } else {
            item.append(node("span", "enrollment-badge", "Locked"));
          }
          list.append(item);
        }
        card.append(list);
      }
      studentCourseList.append(card);
    }

    const availableProgrammes = programmes.filter((programme) => programme.enrollmentStatus === "not_enrolled");
    if (availableProgrammes.length) {
      const browse = node("details", "student-course-browse");
      const browseHeading = node("summary", "student-course-browse-heading");
      browseHeading.append(
        node("strong", "", "Browse other programmes"),
        node("span", "", "Not enrolled yet"),
      );
      const browseList = node("div", "student-course-browse-list");
      for (const programme of availableProgrammes) {
        const option = node("article", "student-course-option");
        option.append(
          node("h3", "", programme.title),
          node("p", "", programme.description || "Contact TGFVP for programme details."),
          node(
            "p",
            "admin-location-subtitle",
            Number(programme.registrationFee) > 0
              ? `Registration fee: ${formatXaf(programme.registrationFee)}`
              : "No registration fee",
          ),
        );
        if (Number(programme.registrationFee) > 0) {
          option.append(
            node(
              "p",
              "admin-field-hint",
              "You can submit your enrollment request now and upload payment evidence afterward.",
            ),
            node(
              "p",
              "admin-field-hint",
              programme.paymentInstructions || "Contact the administrator for payment instructions.",
            ),
          );
        }
        option.append(
          createButton(
            "Request enrollment",
            () => void requestStudentEnrollment(programme),
            "button button-orange",
          ),
        );
        browseList.append(option);
      }
      browse.append(browseHeading, browseList);
      studentCourseList.append(browse);
    }

    if (!studentFeeList.childElementCount) {
      studentFeeList.append(node("p", "admin-empty", "There are no programme fees to pay at this time."));
    }

    if (!liveClasses.length) {
      studentLiveClassList.append(node("p", "admin-empty", "No upcoming live classes are scheduled."));
    }
    for (const liveClass of liveClasses) {
      const classCard = node("article", "live-class-card");
      const details = node("div");
      const when = new Intl.DateTimeFormat("en-CM", {
        dateStyle: "medium",
        timeStyle: "short",
      }).format(new Date(liveClass.startsAt));
      details.append(
        node("h3", "", liveClass.title),
        node("p", "", `${liveClass.programmeTitle} · ${liveClass.moduleTitle} · ${when}`),
        node("p", "admin-location-subtitle", liveClass.deliveryMode === "location"
          ? `Training location · ${liveClass.locationName || "Contact TGFVP for details"}`
          : liveClass.deliveryMode === "venue"
            ? `Venue · ${liveClass.venue}`
            : "Online class"),
      );
      if (liveClass.teacherProfile) {
        const profile = liveClass.teacherProfile;
        if (profile.photoUrl) {
          const photo = node("img", "teacher-profile-photo-preview");
          photo.src = profile.photoUrl;
          photo.alt = `${profile.name}'s profile photo`;
          details.append(photo);
        }
        details.append(
          node("p", "micro-label", `Tutor · ${profile.name}${profile.title ? ` · ${profile.title}` : ""}`),
        );
        if (profile.biography) details.append(node("p", "admin-location-subtitle", profile.biography));
        if (profile.qualifications) {
          details.append(node("p", "admin-location-subtitle", profile.qualifications));
        }
      }
      classCard.append(details);
      if (liveClass.deliveryMode === "online") {
        classCard.append(
          createButton("Join class", () => void joinStudentClass(liveClass), "button button-orange"),
        );
      }
      studentLiveClassList.append(classCard);
    }
    showMessage(document.querySelector("#student-course-message"), "");
  } catch (error) {
    studentEnrollmentList.setAttribute("aria-busy", "false");
    studentPendingPanel.setAttribute("aria-busy", "false");
    if (shouldReturnToDashboard && pendingPanelWasVisible) {
      showMessage(studentPendingMessage,
        "Approval status could not be refreshed. Use Check approval status to try again.", true);
    } else if (shouldReturnToDashboard) {
      showMessage(studentEnrollmentMessage, error.message, true);
      studentEnrollmentList.replaceChildren(
        node("p", "admin-empty", "Course information is temporarily unavailable. Please try again."),
      );
      studentRetryEnrollments.hidden = false;
    } else {
      showMessage(studentEnrollmentMessage, error.message, true);
      showStudentLearningProgressError(error);
      showMessage(
        studentCourseRefreshMessage,
        "Your latest course details could not be loaded. Use Refresh course to try again.",
        true,
      );
    }
  }
}

function renderStudentLearningProgress(programmes) {
  const container = document.querySelector("[data-student-learning-progress]");
  if (!container) return;
  container.replaceChildren();

  const heading = node("div", "student-learning-progress-heading");
  heading.append(
    node("h3", "", "Course performance rate"),
    node(
      "p",
      "",
      "Each week is scored out of 100% from teacher-approved daily answers. Module performance is the average across its four weeks.",
    ),
  );
  container.append(heading);

  if (!programmes.length) {
    container.append(node("p", "admin-empty", "Your course performance will appear here after your enrollment is approved."));
    return;
  }

  const programmeList = node("div", "student-learning-progress-programmes");
  const moduleScores = [];
  for (const programme of programmes) {
    const programmeCard = node("section", "student-learning-progress-programme");
    programmeCard.append(node("h4", "", programme.title));

    const modules = Array.isArray(programme.modules) ? programme.modules : [];
    if (!modules.length) {
      programmeCard.append(node("p", "admin-empty", "Your instructor is preparing the first module."));
      programmeList.append(programmeCard);
      continue;
    }

    const moduleList = node("div", "student-learning-progress-modules");
    for (const module of modules) {
      const weeks = Array.isArray(module.weeks) ? module.weeks : [];
      const weekProgress = Array.from({ length: 4 }, (_, index) => {
        const weekNumber = index + 1;
        const week = weeks.find((item) => Number(item.weekNumber) === weekNumber);
        const approvedDays = Math.min(5, Math.max(0, Number(week?.completedDays) || 0));
        const percentage = module.completed ? 100 : approvedDays * 20;
        return {
          weekNumber,
          approvedDays,
          hasDailyPlan: Number(week?.totalDays) > 0,
          percentage,
          isLocked: module.isUnlocked === false || week?.isAccessible === false,
        };
      });
      const modulePercentage = Math.round(
        weekProgress.reduce((total, week) => total + week.percentage, 0) / 4,
      );
      moduleScores.push(modulePercentage);

      const moduleCard = node("article", "student-learning-progress-module");
      const moduleHeading = node("div", "student-learning-progress-module-heading");
      moduleHeading.append(
        node("h5", "", `Module ${module.position}: ${module.title}`),
        node("strong", "", `${modulePercentage}%`),
      );
      const moduleBar = document.createElement("progress");
      moduleBar.className = "student-learning-progress-module-bar";
      moduleBar.max = 100;
      moduleBar.value = modulePercentage;
      moduleBar.setAttribute("aria-label", `Module ${module.position} progress across four weeks`);
      moduleCard.append(moduleHeading, moduleBar);

      const weekGrid = node("div", "student-learning-progress-weeks");
      for (const week of weekProgress) {
        const weekCard = node("div", "student-learning-progress-week");
        const weekHeading = node("div", "student-learning-progress-week-heading");
        weekHeading.append(
          node("span", "", `Week ${week.weekNumber}`),
          node("strong", "", `${week.percentage}%`),
        );
        const weekBar = document.createElement("progress");
        weekBar.max = 100;
        weekBar.value = week.percentage;
        weekBar.setAttribute("aria-label", `Week ${week.weekNumber} progress`);
        weekCard.append(
          weekHeading,
          weekBar,
          node(
            "small",
            "",
            week.isLocked
              ? "Locked until earlier work is approved"
              : week.hasDailyPlan
                ? `${week.approvedDays} of 5 daily answers approved`
                : "No daily plan available",
          ),
        );
        weekGrid.append(weekCard);
      }
      moduleCard.append(weekGrid);
      moduleList.append(moduleCard);
    }

    programmeCard.append(moduleList);
    programmeList.append(programmeCard);
  }

  if (moduleScores.length) {
    const overallPercentage = Math.round(
      moduleScores.reduce((total, percentage) => total + percentage, 0) / moduleScores.length,
    );
    const overallCard = node("div", "student-learning-progress-overall");
    const overallHeading = node("div", "student-learning-progress-module-heading");
    overallHeading.append(
      node("strong", "", "Overall performance"),
      node("strong", "", `${overallPercentage}%`),
    );
    const overallBar = document.createElement("progress");
    overallBar.max = 100;
    overallBar.value = overallPercentage;
    overallBar.setAttribute("aria-label", `Overall course performance ${overallPercentage}%`);
    overallCard.append(overallHeading, overallBar);
    container.append(overallCard);
  }
  container.append(programmeList);
}

function showStudentLearningProgressError(error) {
  const container = document.querySelector("[data-student-learning-progress]");
  if (!container) return;
  const heading = node("div", "student-learning-progress-heading");
  heading.append(
    node("h3", "", "Course performance rate"),
    node("p", "", "Each week is scored out of 100% from teacher-approved daily answers."),
  );
  container.replaceChildren(
    heading,
    node("p", "admin-message is-error", `Course performance could not be loaded: ${error.message}`),
  );
}

async function refreshStudentLearningProgress() {
  const refreshButton = document.querySelector("[data-student-progress-refresh]");
  if (refreshButton) refreshButton.disabled = true;
  try {
    const programmes = await requestJson("/api/student/courses");
    renderStudentLearningProgress(
      programmes.filter((programme) => programme.enrollmentStatus === "approved"),
    );
  } catch (error) {
    showStudentLearningProgressError(error);
  } finally {
    if (refreshButton) refreshButton.disabled = false;
  }
}

async function refreshStudentPaymentStatus() {
  if (!isStudentPage || document.visibilityState !== "visible" ||
      (studentDashboard.hidden && studentPendingPanel.hidden) ||
      studentPaymentRefreshInProgress ||
      studentCourseList.querySelector('.student-payment-submission-form input[type="file"]')?.files?.length) {
    return;
  }
  studentPaymentRefreshInProgress = true;
  try {
    const programmes = await requestJson("/api/student/courses");
    if (getStudentPaymentStatusSnapshot(programmes) !== studentPaymentStatusSnapshot) {
      await loadStudentCourses(programmes);
    }
  } catch (error) {
    const message = studentPendingPanel.hidden
      ? document.querySelector("#student-course-message")
      : studentPendingMessage;
    showMessage(message,
      `Payment status could not be refreshed: ${error.message}`, true);
  } finally {
    studentPaymentRefreshInProgress = false;
  }
}

async function requestStudentEnrollment(programme) {
  if (Number(programme.registrationFee) > 0 && programme.enrollmentStatus === "pending") {
    studentPaymentProof.value = "";
    studentPaymentProof.dataset.paymentMode = "activation";
    studentPaymentProof.dataset.programmeId = programme.id;
    showMessage(
      studentPaymentProofMessage,
      "Choose payment evidence to upload. Submission starts after you select a file.",
    );
    studentPaymentProof.click();
    return;
  }
  const message = !studentPendingPanel.hidden
    ? studentPendingMessage
    : studentDashboard.hidden
      ? studentEnrollmentMessage
      : document.querySelector("#student-course-message");
  const form = new FormData();
  form.set("programmeId", programme.id);
  showMessage(message, `Requesting enrollment in ${programme.title}…`);
  try {
    await requestJson("/api/student/enrollments", { method: "POST", body: form });
    await loadStudentCourses();
  } catch (error) {
    showMessage(message, error.message, true);
  }
}

async function submitStudentInstallmentPayment(
  programme,
  installmentSelect,
  evidenceInput,
  submitButton,
) {
  const selectedOption = installmentSelect.selectedOptions[0];
  const amount = Number(selectedOption?.dataset.amount);
  const sequenceNumber = Number(installmentSelect.value);
  const file = evidenceInput.files?.[0];
  if (!Number.isSafeInteger(amount) || amount < 1 || amount > programme.outstandingBalance) {
    const message = document.querySelector("#student-course-message");
    showMessage(message, "Choose the next unpaid payment before submitting payment evidence.", true);
    installmentSelect.focus();
    return;
  }
  if (!file) {
    showMessage(document.querySelector("#student-course-message"), "Choose a payment evidence file to submit.", true);
    evidenceInput.focus();
    return;
  }
  if (file.size > paymentProofSizeLimit(file)) {
    showMessage(
      document.querySelector("#student-course-message"),
      isPaymentProofVideo(file)
        ? "Payment evidence videos must be 100 MB or smaller."
        : "Payment evidence files must be smaller than 10 MB.",
      true,
    );
    evidenceInput.focus();
    return;
  }

  const form = new FormData();
  form.set("enrollmentId", programme.enrollmentId);
  form.set("amount", String(amount));
  form.set("sequenceNumber", String(sequenceNumber));
  form.set("paymentProof", file);
  submitButton.disabled = true;
  installmentSelect.disabled = true;
  evidenceInput.disabled = true;
  const originalButtonText = submitButton.textContent;
  submitButton.textContent = "Submitting receipt…";
  const message = document.querySelector("#student-course-message");
  showMessage(message, `Submitting ${formatXaf(amount)} for ${selectedOption.dataset.label || "the selected payment"}…`);
  try {
    await requestJson("/api/student/payments", { method: "POST", body: form });
  } catch (error) {
    showMessage(
      message,
      "We couldn't save your payment proof. Please try again, or upload a smaller image.",
      true,
    );
    if (error && typeof error === "object" && "referenceCode") {
      message.append(document.createTextNode(` Reference: ${error.referenceCode || ""}`));
    }
    const retry = document.createElement("button");
    retry.type = "button";
    retry.className = "small-action";
    retry.textContent = "Retry";
    retry.addEventListener("click", () => {
      showMessage(message, "");
      evidenceInput.click();
    });
    message.append(retry);
    submitButton.disabled = false;
    installmentSelect.disabled = false;
    evidenceInput.disabled = false;
    submitButton.textContent = originalButtonText;
    return;
  }
  evidenceInput.value = "";
  submitButton.textContent = "Waiting for approval";
  showMessage(message, "Receipt submitted. It will update your balance after the administrator approves it.");
  void refreshStudentPaymentStatus();
}

async function submitStudentPaymentProof() {
  const file = studentPaymentProof.files?.[0];
  const programmeId = studentPaymentProof.dataset.programmeId;
  const paymentMode = studentPaymentProof.dataset.paymentMode || "activation";
  if (!file || (paymentMode === "installment"
    ? !studentPaymentProof.dataset.enrollmentId
    : !programmeId)) return;
  if (file.size > paymentProofSizeLimit(file)) {
    showMessage(
      studentPaymentProofMessage,
      isPaymentProofVideo(file)
        ? "Payment evidence videos must be 100 MB or smaller."
        : "Payment evidence files must be smaller than 10 MB.",
      true,
    );
    return;
  }
  const form = new FormData();
  if (paymentMode === "installment") {
    form.set("enrollmentId", studentPaymentProof.dataset.enrollmentId || "");
    form.set("amount", studentPaymentProof.dataset.amount || "");
    form.set("sequenceNumber", studentPaymentProof.dataset.installmentSequence || "");
  } else {
    form.set("programmeId", programmeId);
  }
  form.set("paymentProof", file);
  showMessage(studentPaymentProofMessage, `Uploading ${file.name}…`);
  try {
    await requestJson(paymentMode === "installment" ? "/api/student/payments" : "/api/student/enrollments", {
      method: "POST",
      body: form,
    });
    studentPaymentProof.value = "";
    await loadStudentCourses();
    showMessage(studentPaymentProofMessage, "Payment evidence submitted. The administrator will review it.");
  } catch (error) {
    showPaymentProofFailure(error);
  }
}

function parseWeekDayMarkers(lessonContent) {
  const markers = [...String(lessonContent || "").matchAll(/^Day ([1-5]) \| ([^\n]+)\r?\n/gm)];
  return markers.length === 5 &&
      markers.every((marker, index) => Number(marker[1]) === index + 1) &&
      markers[0].index === 0
    ? markers
    : [];
}

function renderStudentDailyAnswerForm(moduleId, weekNumber, dayNumber, answer) {
  const panel = node("section", "daily-answer-panel");
  const heading = node("div", "daily-answer-heading");
  heading.append(
    node("h5", "", "Daily questions and activities"),
    node(
      "span",
      `daily-answer-status${answer?.reviewStatus ? ` is-${answer.reviewStatus.replaceAll("_", "-")}` : ""}`,
      answer?.reviewStatus === "approved"
        ? "Approved"
        : answer?.reviewStatus === "submitted"
          ? "Awaiting review"
          : answer?.reviewStatus === "changes_requested"
            ? "Changes requested"
            : "Not submitted",
    ),
  );
  panel.append(heading);
  const responseText = typeof answer?.responseText === "string" ? answer.responseText : "";
  const teacherFeedback = typeof answer?.teacherFeedback === "string" ? answer.teacherFeedback : "";
  if (answer?.reviewStatus) {
    const reviewMessage = node(
      "p",
      `daily-answer-review-message is-${answer.reviewStatus.replaceAll("_", "-")}`,
      answer.reviewStatus === "submitted"
        ? "Submitted. Your teacher will review this answer."
        : answer.reviewStatus === "approved"
          ? "Your teacher approved this answer."
          : "Your teacher requested changes. Revise your response and resubmit it.",
    );
    panel.append(reviewMessage);
    if (responseText) panel.append(node("p", "daily-answer-response", responseText));
    if (teacherFeedback) {
      panel.append(node("p", "admin-location-subtitle", `Teacher feedback: ${teacherFeedback}`));
    }
    if (answer.reviewStatus !== "changes_requested") return panel;
  }

  const form = node("form", "admin-form daily-answer-form");
  form.dataset.moduleId = moduleId;
  form.dataset.weekNumber = String(weekNumber);
  form.dataset.dayNumber = String(dayNumber);
  const label = node("label", "", "Write your answer or describe the completed activity");
  const textarea = document.createElement("textarea");
  textarea.name = "responseText";
  textarea.maxLength = 12000;
  textarea.minLength = 10;
  textarea.rows = 4;
  textarea.required = true;
  textarea.value = answer?.reviewStatus === "changes_requested" ? responseText : "";
  label.append(textarea);
  const button = node(
    "button",
    "small-action",
    answer?.reviewStatus === "changes_requested" ? "Resubmit daily answer" : "Submit daily answer",
  );
  button.type = "submit";
  form.append(label, button);
  panel.append(form);
  return panel;
}

function updateSourcePageCarousel(carousel) {
  const startPage = Number(carousel.dataset.startPage);
  const endPage = Number(carousel.dataset.endPage);
  const pageNumber = Number(carousel.dataset.currentPage);
  const pageIndex = pageNumber - startPage;
  const pageCount = endPage - startPage + 1;
  const canvas = carousel.querySelector(".source-page-canvas");
  const indicator = carousel.querySelector(".source-page-indicator");
  const previous = carousel.querySelector('[data-source-page-step="-1"]');
  const next = carousel.querySelector('[data-source-page-step="1"]');
  if (!canvas || !indicator || !previous || !next) return;

  indicator.textContent = `Source page ${pageNumber} · ${pageIndex + 1} of ${pageCount}`;
  previous.disabled = pageIndex <= 0;
  next.disabled = pageIndex >= pageCount - 1;
  canvas.dataset.pageNumber = String(pageNumber);
  canvas.width = 0;
  canvas.height = 0;
  if (carousel.dataset.deferRender === "true") {
    canvas.dataset.renderPending = "true";
    return;
  }
  requestSourcePageRender(canvas);
}

function requestSourcePageRender(canvas) {
  const renderPage = window.tgfRenderPdfPage;
  if (typeof renderPage !== "function") {
    canvas.dataset.renderPending = "true";
    return;
  }
  delete canvas.dataset.renderPending;
  const pageNumber = Number(canvas.dataset.pageNumber);
  const message = canvas.parentElement?.querySelector(".source-page-preview-message");
  if (message) {
    message.hidden = false;
    message.classList.remove("is-error");
    message.textContent = "Loading assigned page…";
  }
  void renderPage(canvas, canvas.dataset.fileUrl, pageNumber).then(() => {
    if (canvas.dataset.pageNumber === String(pageNumber) && message) message.hidden = true;
  }).catch(() => {
    if (canvas.dataset.pageNumber !== String(pageNumber) || !message) return;
    message.hidden = false;
    message.textContent = "Page preview unavailable. Open the assigned page in a new tab.";
    message.classList.add("is-error");
  });
}

function renderSourcePageCarousel(material, pageRange, deferRender = false) {
  const carousel = node("section", "source-page-carousel");
  carousel.setAttribute("aria-label", "Assigned source pages");
  carousel.dataset.fileUrl = material.fileUrl;
  carousel.dataset.startPage = String(pageRange.start);
  carousel.dataset.endPage = String(pageRange.end);
  carousel.dataset.currentPage = String(pageRange.start);
  carousel.dataset.deferRender = String(deferRender);

  const header = node("div", "source-page-carousel-header");
  header.append(
    node("span", "source-page-carousel-label", "Assigned reading"),
    node("span", "source-page-indicator"),
  );
  const viewport = node("div", "source-page-viewport");
  const canvas = document.createElement("canvas");
  canvas.className = "source-page-canvas";
  canvas.dataset.fileUrl = material.fileUrl;
  canvas.dataset.pageNumber = String(pageRange.start);
  canvas.setAttribute("role", "img");
  viewport.append(canvas, node("p", "source-page-preview-message", "Loading assigned page…"));

  const controls = node("div", "source-page-carousel-controls");
  const previous = node("button", "small-action source-page-control", "Previous page");
  previous.type = "button";
  previous.dataset.sourcePageStep = "-1";
  previous.setAttribute("aria-label", "Show previous assigned page");
  const next = node("button", "small-action source-page-control", "Next page");
  next.type = "button";
  next.dataset.sourcePageStep = "1";
  next.setAttribute("aria-label", "Show next assigned page");
  controls.append(previous, next);
  carousel.append(header, viewport, controls);
  updateSourcePageCarousel(carousel);
  return carousel;
}

function assignedPageHref(fileUrl, markdownUrl, pageNumber) {
  for (const candidate of [fileUrl, markdownUrl]) {
    if (!candidate) continue;
    try {
      const url = new URL(candidate, window.location.origin);
      if (url.origin !== window.location.origin || !/^\/api\/private-files\/[^/]+$/.test(url.pathname)) {
        continue;
      }
      url.hash = `page=${pageNumber}`;
      return url.href;
    } catch {
      continue;
    }
  }
  return "";
}

function appendLessonContent(container, content, fileUrl = "") {
  content = window.tgfSafeText ? window.tgfSafeText(content) : String(content || "");
  const markdownLink = /\[([^\]]+)\]\(([^)]+)\)/g;
  let textStart = 0;
  let match;
  while ((match = markdownLink.exec(content))) {
    const assignedPage = match[1].match(/^Open assigned pages?\s+(\d+)/i);
    if (!assignedPage) continue;

    container.append(document.createTextNode(content.slice(textStart, match.index)));
    const href = assignedPageHref(fileUrl, match[2], Number(assignedPage[1]));
    if (href) {
      const link = node("a", "assigned-page-inline-link", match[1]);
      link.href = href;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      container.append(link);
    } else {
      container.append(document.createTextNode(match[1]));
    }
    textStart = markdownLink.lastIndex;
  }
  container.append(document.createTextNode(content.slice(textStart)));
}

function lessonTextNode(tag, className, content, fileUrl = "") {
  const element = node(tag, className);
  appendLessonContent(element, String(content || ""), fileUrl);
  return element;
}

function handleSourcePageCarouselNavigation(event) {
  if (!(event.target instanceof Element)) return;
  const button = event.target.closest("[data-source-page-step]");
  const carousel = button?.closest(".source-page-carousel");
  if (!button || !carousel) return;
  const nextPage = Number(carousel.dataset.currentPage) + Number(button.dataset.sourcePageStep);
  const startPage = Number(carousel.dataset.startPage);
  const endPage = Number(carousel.dataset.endPage);
  if (nextPage < startPage || nextPage > endPage) return;
  carousel.dataset.currentPage = String(nextPage);
  updateSourcePageCarousel(carousel);
}

function handleModuleDayDialogClick(event) {
  if (!(event.target instanceof Element)) return;
  const openButton = event.target.closest("[data-open-module-day]");
  if (openButton) {
    const dialog = openButton.closest(".module-week-day")?.querySelector(".module-day-dialog");
    if (!(dialog instanceof HTMLDialogElement) || dialog.open) return;
    dialog.showModal();
    for (const carousel of dialog.querySelectorAll(".source-page-carousel")) {
      carousel.dataset.deferRender = "false";
    }
    for (const canvas of dialog.querySelectorAll(".source-page-canvas[data-render-pending]")) {
      requestSourcePageRender(canvas);
    }
    return;
  }

  const closeButton = event.target.closest("[data-close-module-day]");
  const dialog = closeButton?.closest(".module-day-dialog");
  if (dialog instanceof HTMLDialogElement) dialog.close();
}

document.addEventListener("click", handleSourcePageCarouselNavigation);
document.addEventListener("click", handleModuleDayDialogClick);
document.addEventListener("tgf-pdf-renderer-ready", () => {
  for (const canvas of document.querySelectorAll(".source-page-canvas[data-render-pending]")) {
    const dialog = canvas.closest(".module-day-dialog");
    if (!dialog || dialog.open) requestSourcePageRender(canvas);
  }
});

function renderWeekLessonContent(lessonContent, week, moduleId = "") {
  const markers = parseWeekDayMarkers(lessonContent);
  if (!markers.length) {
    const lesson = node("div", "module-week-lesson");
    const lessonText = node("div", "module-week-lesson-text");
    appendLessonContent(lessonText, lessonContent, week?.materials?.[0]?.fileUrl);
    lesson.append(lessonText);
    for (const material of week?.materials || []) {
      if (
        /\.pdf$/i.test(material.originalFilename || "") &&
        Number.isInteger(material.pageStart) &&
        Number.isInteger(material.pageEnd) &&
        material.fileUrl
      ) {
        lesson.append(renderSourcePageCarousel(material, {
          start: material.pageStart,
          end: material.pageEnd,
        }));
      }
    }
    return lesson;
  }

  const days = node("div", "module-week-days");
  const materials = week?.materials || [];
  for (const [index, marker] of markers.entries()) {
    const nextMarker = markers[index + 1];
    const contentStart = marker.index + marker[0].length;
    const contentEnd = nextMarker ? nextMarker.index : lessonContent.length;
    const pageRange = parsePageRange(marker[2]);
    const material = materials.find((candidate) =>
      !pageRange ||
      !Number.isInteger(candidate.pageStart) ||
      !Number.isInteger(candidate.pageEnd) ||
      (candidate.pageStart <= pageRange.start && candidate.pageEnd >= pageRange.end)) ||
      materials[0];
    const assignedPageRange = pageRange || (
      Number.isInteger(material?.pageStart) && Number.isInteger(material?.pageEnd)
        ? { start: material.pageStart, end: material.pageEnd }
        : null
    );
    const day = node("section", "module-week-day");
    const dayAnswer = isStudentPage
      ? (week.dailyAnswers || []).find((submission) => submission?.dayNumber === Number(marker[1]))
      : null;
    day.dataset.reviewStatus = dayAnswer?.reviewStatus || "not_submitted";
    const dayHeading = node("div", "module-week-day-heading");
    const title = node("h4");
    const openButton = node("button", "module-day-open");
    openButton.type = "button";
    openButton.dataset.openModuleDay = "true";
    openButton.setAttribute("aria-haspopup", "dialog");
    const dayTitle = window.tgfSafeText
      ? window.tgfSafeText(marker[2], `Day ${marker[1]}`)
      : marker[2] || `Day ${marker[1]}`;
    const dayLabel = /^Day [1-5]$/i.test(dayTitle.trim())
      ? dayTitle
      : `Day ${marker[1]}: ${dayTitle}`;
    openButton.append(
      node("span", "module-day-open-title", dayLabel),
      node("span", "module-day-open-hint", "Open lesson"),
    );
    title.append(openButton);
    dayHeading.append(title);
    if (isStudentPage) {
      dayHeading.append(node(
        "span",
        `module-day-status${dayAnswer?.reviewStatus ? ` is-${dayAnswer.reviewStatus.replaceAll("_", "-")}` : ""}`,
        dayAnswer?.reviewStatus === "approved"
          ? "Approved"
          : dayAnswer?.reviewStatus === "submitted"
            ? "Awaiting review"
            : dayAnswer?.reviewStatus === "changes_requested"
              ? "Changes requested"
              : "In progress",
      ));
    }
    const dayContent = lessonContent.slice(contentStart, contentEnd).trim()
      .replace(/Open the approved document/gi, "Open the original document")
      .replace(
        /The platform could not extract its text, so verify this day against the original before teaching\./gi,
        "Text extraction was unavailable, so use the assigned pages as today's lesson content.",
      );
    const preview = node("p", "module-week-day-preview");
    appendLessonContent(preview, dayContent, material?.fileUrl);
    day.append(dayHeading, preview);
    const dialog = document.createElement("dialog");
    dialog.className = "module-day-dialog";
    dialog.dataset.deferRender = "true";
    dialog.setAttribute("aria-label", `Day ${marker[1]} lesson`);
    const dialogPanel = node("div", "module-day-dialog-panel");
    const dialogHeader = node("div", "module-day-dialog-header");
    const dialogTitle = node("h3", "", dayLabel);
    const closeIcon = node("button", "module-day-dialog-x", "X");
    closeIcon.type = "button";
    closeIcon.dataset.closeModuleDay = "true";
    closeIcon.setAttribute("aria-label", `Close Day ${marker[1]} lesson`);
    dialogHeader.append(dialogTitle, closeIcon);
    const lessonText = node("div", "module-week-day-content");
    appendLessonContent(lessonText, dayContent, material?.fileUrl);
    dialogPanel.append(
      dialogHeader,
      lessonText,
    );
    if (material?.fileUrl) {
      const isPdf = /\.pdf$/i.test(material.originalFilename || "");
      if (isPdf && assignedPageRange) {
        dialogPanel.append(renderSourcePageCarousel(material, assignedPageRange, true));
      }
      const sourceLink = assignedPageRange
        ? node("button", "small-action module-day-source", `Open assigned ${pageRangeLabel(assignedPageRange)}`)
        : node("a", "small-action module-day-source", "Open original document");
      if (assignedPageRange) {
        sourceLink.type = "button";
        sourceLink.disabled = true;
      } else {
        sourceLink.href = material.fileUrl;
        sourceLink.target = "_blank";
        sourceLink.rel = "noopener noreferrer";
      }
      dialogPanel.append(sourceLink);
    }
    if (isStudentPage && moduleId) {
      const dayNumber = Number(marker[1]);
      dialogPanel.append(renderStudentDailyAnswerForm(moduleId, week.weekNumber, dayNumber, dayAnswer));
    }
    const dialogFooter = node("div", "module-day-dialog-footer");
    const closeButton = node("button", "small-action", "Close");
    closeButton.type = "button";
    closeButton.dataset.closeModuleDay = "true";
    dialogFooter.append(closeButton);
    dialogPanel.append(dialogFooter);
    dialog.append(dialogPanel);
    dialog.addEventListener("click", (event) => {
      if (event.target === dialog) dialog.close();
    });
    day.append(dialog);
    days.append(day);
  }
  return days;
}

function captureStudentDailyAnswerDrafts() {
  const drafts = new Map();
  for (const form of document.querySelectorAll("#student-module-weeks .daily-answer-form")) {
    const key = `${form.dataset.weekNumber}:${form.dataset.dayNumber}`;
    const response = form.querySelector('textarea[name="responseText"]')?.value;
    if (response) drafts.set(key, response);
  }
  return drafts;
}

function renderStudentModuleWeeks(module, drafts = new Map()) {
  const weeks = module.weeks || [];
  const weekList = document.querySelector("#student-module-weeks");
  weekList.replaceChildren();
  weekList.hidden = weeks.length === 0;
  const studyGuidance = document.querySelector("#student-module-study-guidance");
  if (studyGuidance) {
    studyGuidance.hidden = weeks.length === 0;
    studyGuidance.textContent =
      "Each week has five daily blocks. Submit all five daily answers for teacher review to open the following week. The Week 4 capstone follows the approved daily work.";
  }

  for (const week of weeks) {
    const card = node("article", "module-week-card");
    card.append(node("p", "micro-label", `Week ${week.weekNumber}`), node("h3", "", formatWeekTitle(week)));
    if (week.isAccessible === false) {
      const releaseDate = week.availableAt ? new Date(week.availableAt) : null;
      const message = releaseDate && releaseDate.getTime() > Date.now()
        ? `Available from ${new Intl.DateTimeFormat("en-CM", { dateStyle: "medium" }).format(releaseDate)}.`
        : `Complete and receive approval for all five daily answers in Week ${week.weekNumber - 1} to open this week.`;
      card.append(node("p", "admin-message", message));
      weekList.append(card);
      continue;
    }

    if (week.totalDays > 0) {
      card.append(node(
        "p",
        "admin-location-subtitle",
        `${week.completedDays} of ${week.totalDays} daily answers approved.`,
      ));
    }
    const weekDescription = stripSourceExtractionWarning(week.description);
    if (weekDescription) {
      card.append(lessonTextNode("p", "", weekDescription, week.materials?.[0]?.fileUrl));
    }
    if (week.learningObjectives) {
      card.append(lessonTextNode(
        "p",
        "admin-location-subtitle",
        `Learning objectives: ${week.learningObjectives}`,
        week.materials?.[0]?.fileUrl,
      ));
    }
    if (week.lessonContent) {
      card.append(renderWeekLessonContent(week.lessonContent, week, module.id));
    }
    for (const material of week.materials || []) {
      const resource = node("p", "module-week-resource");
      const label = [
        material.sectionTitle,
        material.category.replaceAll("_", " "),
        material.pageStart ? `pp. ${material.pageStart}–${material.pageEnd}` : "",
      ].filter(Boolean).join(" · ");
      resource.append(node("strong", "", label));
      if (material.sectionDescription) {
        resource.append(lessonTextNode("span", "", material.sectionDescription, material.fileUrl));
      }
      if (material.learningObjectives) {
        resource.append(lessonTextNode("span", "", material.learningObjectives, material.fileUrl));
      }
      const link = node("a", "small-action", `Open ${material.title}`);
      link.href = material.fileUrl;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      resource.append(link);
      card.append(resource);
    }

    for (const form of card.querySelectorAll(".daily-answer-form")) {
      const key = `${form.dataset.weekNumber}:${form.dataset.dayNumber}`;
      const draft = drafts.get(key);
      const textarea = form.querySelector('textarea[name="responseText"]');
      if (draft && textarea && !textarea.value) textarea.value = draft;
    }
    if (module.capstoneRequired && week.weekNumber === 4) {
      if (week.totalDays === 5 && week.isComplete === true) renderStudentCapstone(module, card);
      else card.append(node(
        "p",
        "admin-message",
        "The module capstone opens after all five Week 4 daily answers are approved.",
      ));
    }
    weekList.append(card);
  }

  const completeButton = document.querySelector("#complete-module");
  completeButton.dataset.moduleId = module.id;
  completeButton.hidden = Boolean(module.capstoneRequired) ||
    (weeks.length > 0 && !weeks.every((week) => week.isComplete !== false));
}

function studentProgressSignature(module) {
  return JSON.stringify((module.weeks || []).map((week) => [
    week.weekNumber,
    week.isAccessible,
    week.isComplete,
    week.completedDays,
    (week.dailyAnswers || []).map((answer) => [
      answer?.dayNumber,
      answer?.reviewStatus,
      answer?.responseText,
      answer?.teacherFeedback,
    ]),
  ]).concat([module.capstoneSubmission?.status, module.capstoneSubmission?.feedback]));
}

async function openStudentLesson(module) {
  try {
    configureCanvas("student-board-canvas", false);
    await loadBoard(module.id, "student-board-canvas");
    document.querySelector("#student-lesson-title").textContent =
      `Module ${module.position}: ${formatModuleTitle(module)}`;
    document.querySelector("#student-lesson-description").textContent = formatModuleSummary(module);
    const moduleLessonContent = module.lessonContent || (module.weeks?.length
        ? "Follow the four weekly blocks below in order. Each week has five daily study blocks."
        : "Your teacher will add learning content for this module.");
    const lessonContent = document.querySelector("#student-lesson-content");
    lessonContent.replaceChildren();
    appendLessonContent(lessonContent, moduleLessonContent, module.weeks?.[0]?.materials?.[0]?.fileUrl);
    activeStudentModule = module;
    renderStudentModuleWeeks(module);
    showMessage(document.querySelector("#module-message"), "");
    studentDashboard.hidden = true;
    studentLessonPanel.hidden = false;
    window.requestAnimationFrame(() => drawBoard(
      document.querySelector("#student-board-canvas"),
      activeCanvasState?.strokes || [],
    ));
  } catch (error) {
    showMessage(document.querySelector("#student-course-message"), error.message, true);
  }
}

async function refreshStudentLessonProgress() {
  if (!isStudentPage || !activeStudentModule || studentLessonPanel.hidden ||
      document.visibilityState !== "visible" || studentLessonProgressRefreshInProgress) {
    return;
  }
  studentLessonProgressRefreshInProgress = true;
  try {
    const programmes = await requestJson("/api/student/courses");
    const updatedModule = programmes
      .flatMap((programme) => programme.modules || [])
      .find((module) => module.id === activeStudentModule.id);
    if (!updatedModule ||
        studentProgressSignature(updatedModule) === studentProgressSignature(activeStudentModule)) {
      return;
    }
    const newlyAccessibleWeek = (updatedModule.weeks || []).find((week) =>
      week.isAccessible && !activeStudentModule.weeks?.find((current) =>
        current.weekNumber === week.weekNumber,
      )?.isAccessible,
    );
    const drafts = captureStudentDailyAnswerDrafts();
    activeStudentModule = updatedModule;
    renderStudentModuleWeeks(updatedModule, drafts);
    if (newlyAccessibleWeek) {
      showMessage(
        document.querySelector("#module-message"),
        `Week ${newlyAccessibleWeek.weekNumber} is now open.`,
      );
    }
  } catch (error) {
    showMessage(
      document.querySelector("#module-message"),
      `Course progress could not be refreshed: ${error.message}`,
      true,
    );
  } finally {
    studentLessonProgressRefreshInProgress = false;
  }
}

async function refreshTeacherDailyAnswers() {
  if (!isTeacherPage || teacherAccountRole !== "teacher" || teacherDashboard.hidden ||
      teacherDailyAnswerRefreshInProgress) {
    return;
  }
  const programmeId = selectedTeacherProgrammeId;
  if (!programmeId) {
    renderTeacherDailyAnswers([]);
    return;
  }
  teacherDailyAnswerRefreshInProgress = true;
  const refreshButton = document.querySelector("#teacher-refresh-daily-answers");
  if (refreshButton) refreshButton.disabled = true;
  renderTeacherDailyAnswersLoading();
  try {
    const submissions = await requestJson(
      teacherProgrammeUrl("/api/teacher/daily-answers", programmeId),
      { cache: "no-store" },
    );
    if (programmeId !== selectedTeacherProgrammeId) return;
    if (!Array.isArray(submissions)) throw new Error("The review list could not be read.");
    renderTeacherDailyAnswers(submissions);
    showMessage(document.querySelector("#teacher-daily-answer-message"), "");
  } catch (error) {
    if (programmeId === selectedTeacherProgrammeId) renderTeacherDailyAnswersError(error);
  } finally {
    teacherDailyAnswerRefreshInProgress = false;
    if (refreshButton) refreshButton.disabled = false;
  }
}

function renderTeacherDailyAnswersLoading() {
  const list = document.querySelector("#teacher-daily-answer-list");
  if (!list) return;
  list.replaceChildren();
  list.setAttribute("aria-busy", "true");
  for (let index = 0; index < 3; index += 1) {
    list.append(node("div", "teacher-daily-answer-skeleton", ""));
  }
}

function renderTeacherDailyAnswersError() {
  const list = document.querySelector("#teacher-daily-answer-list");
  if (!list) return;
  list.replaceChildren();
  list.setAttribute("aria-busy", "false");
  list.append(
    node("p", "admin-empty", "We couldn't load daily answer reviews. Please try again."),
    createButton("Retry", () => void refreshTeacherDailyAnswers(), "small-action"),
  );
}

function renderStudentCapstone(module, parent) {
  const section = node("section", "module-capstone");
  section.append(
    node("p", "micro-label", "Module capstone"),
    node("h3", "", "Apply what you learned"),
    node("p", "", module.capstonePrompt || "Complete the capstone task for this module."),
  );
  const submission = module.capstoneSubmission;
  if (submission?.responseText) {
    section.append(node("p", "admin-location-subtitle", `Your response: ${submission.responseText}`));
  }
  if (submission?.fileUrl) {
    const link = node("a", "small-action", "View your submitted project file");
    link.href = submission.fileUrl;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    section.append(link);
  }
  if (submission?.status === "approved") {
    section.append(node("p", "admin-message", "Your teacher approved this capstone. The next module is now available."));
  } else if (submission?.status === "submitted") {
    section.append(node("p", "admin-message", "Your capstone is with your teacher for review."));
  } else {
    if (submission?.status === "changes_requested" && submission.feedback) {
      section.append(node("p", "admin-message is-error", `Required changes: ${submission.feedback}`));
    }
    const form = node("form", "admin-form capstone-submission-form");
    form.id = "student-capstone-form";
    form.dataset.moduleId = module.id;
    const responseLabel = node("label", "", "Your written response");
    const response = document.createElement("textarea");
    response.name = "responseText";
    response.maxLength = 12000;
    response.rows = 5;
    response.value = submission?.status === "changes_requested" ? submission.responseText || "" : "";
    responseLabel.append(response);
    const fileLabel = node("label", "", "Optional project file (PDF, Word, JPG or PNG · up to 10 MB)");
    const file = document.createElement("input");
    file.type = "file";
    file.name = "file";
    file.accept = ".pdf,.doc,.docx,.jpg,.jpeg,.png";
    fileLabel.append(file);
    const button = node("button", "button button-orange", "Submit capstone");
    button.type = "submit";
    form.append(responseLabel, fileLabel, button);
    section.append(form);
  }
  parent.append(section);
}

async function submitStudentCapstone(event) {
  event.preventDefault();
  const form = event.target;
  if (!(form instanceof HTMLFormElement)) {
    showMessage(document.querySelector("#module-message"), "The capstone form could not be found. Refresh and try again.", true);
    return;
  }
  const file = form.elements.file.files?.[0];
  if (file && file.size > 10 * 1024 * 1024) {
    showMessage(document.querySelector("#module-message"), "Files must be smaller than 10 MB.", true);
    return;
  }
  const button = form.querySelector('button[type="submit"]');
  const data = new FormData();
  data.set("responseText", form.elements.responseText.value);
  if (file) data.set("file", file);
  button.disabled = true;
  showMessage(document.querySelector("#module-message"), "Submitting your capstone…");
  try {
    await requestJson(`/api/student/capstones/${encodeURIComponent(form.dataset.moduleId)}`, {
      method: "POST",
      body: data,
    });
    activeStudentModule.capstoneSubmission = { status: "submitted", responseText: data.get("responseText") || "" };
    const weeks = document.querySelector("#student-module-weeks");
    weeks.querySelector(".module-capstone")?.remove();
    renderStudentCapstone(activeStudentModule, weeks);
    showMessage(document.querySelector("#module-message"), "Your capstone was submitted for teacher review.");
  } catch (error) {
    showMessage(document.querySelector("#module-message"), error.message, true);
    button.disabled = false;
  }
}

async function submitStudentDailyAnswer(event) {
  event.preventDefault();
  const form = event.target;
  if (!(form instanceof HTMLFormElement)) {
    showMessage(document.querySelector("#module-message"), "The daily answer form could not be found. Refresh and try again.", true);
    return;
  }
  const button = form.querySelector('button[type="submit"]');
  const weekNumber = Number(form.dataset.weekNumber);
  const dayNumber = Number(form.dataset.dayNumber);
  const responseText = form.elements.responseText.value.trim();
  button.disabled = true;
  showMessage(document.querySelector("#module-message"), "Submitting your daily answer…");
  try {
    await requestJson(`/api/student/daily-answers/${encodeURIComponent(form.dataset.moduleId)}`, {
      method: "POST",
      body: JSON.stringify({ weekNumber, dayNumber, responseText }),
    });
    const answer = {
      dayNumber,
      responseText,
      reviewStatus: "submitted",
      teacherFeedback: "",
    };
    const week = activeStudentModule?.weeks?.find((item) => item.weekNumber === weekNumber);
    if (week) {
      week.dailyAnswers = [
        ...(week.dailyAnswers || []).filter((item) => item.dayNumber !== dayNumber),
        answer,
      ];
    }
    form.closest(".daily-answer-panel")
      .replaceWith(renderStudentDailyAnswerForm(form.dataset.moduleId, weekNumber, dayNumber, answer));
    showMessage(document.querySelector("#module-message"), "Your daily answer was submitted for teacher review.");
  } catch (error) {
    showMessage(document.querySelector("#module-message"), error.message, true);
    button.disabled = false;
  }
}

async function completeStudentModule() {
  const button = document.querySelector("#complete-module");
  const moduleId = button.dataset.moduleId;
  if (!moduleId || !(await window.tgfDialogs.confirm("Mark this module as complete? Your completion unlocks the next released module."))) {
    return;
  }
  button.disabled = true;
  try {
    await requestJson(`/api/student/modules/${encodeURIComponent(moduleId)}`, {
      method: "POST",
      body: JSON.stringify({}),
    });
    stopBoardRefresh();
    studentLessonPanel.hidden = true;
    studentDashboard.hidden = false;
    await loadStudentCourses();
  } catch (error) {
    showMessage(document.querySelector("#module-message"), error.message, true);
  } finally {
    button.disabled = false;
  }
}

async function joinStudentClass(liveClass) {
  try {
    stopStudentPresence();
    const result = await requestJson(`/api/live-classes/${encodeURIComponent(liveClass.id)}`);
    configureCanvas("student-live-board-canvas", false);
    await loadBoard(liveClass.moduleId, "student-live-board-canvas");
    studentDashboard.hidden = true;
    studentLessonPanel.hidden = true;
    studentLiveRoom.hidden = false;
    window.requestAnimationFrame(() => drawBoard(
      document.querySelector("#student-live-board-canvas"),
      activeCanvasState?.strokes || [],
    ));
    document.querySelector("#live-room-title").textContent = liveClass.title;
    const meeting = document.querySelector("#live-meeting-link");
    meeting.href = result.meetingUrl;
    meeting.dataset.ready = "true";
    startStudentPresence(liveClass.id);
    startBoardRefresh(liveClass.moduleId, "student-live-board-canvas");
  } catch (error) {
    showMessage(document.querySelector("#student-course-message"), error.message, true);
  }
}

function startStudentPresence(liveClassId) {
  activeStudentLiveClassId = liveClassId;
  const heartbeat = () => {
    if (!activeStudentLiveClassId) return;
    void requestJson(`/api/live-classes/${encodeURIComponent(activeStudentLiveClassId)}/presence`, {
      method: "POST",
      body: JSON.stringify({}),
    }).catch(() => {});
  };
  heartbeat();
  studentPresenceTimer = window.setInterval(heartbeat, 30000);
}

function stopStudentPresence() {
  if (studentPresenceTimer) window.clearInterval(studentPresenceTimer);
  studentPresenceTimer = undefined;
  const liveClassId = activeStudentLiveClassId;
  activeStudentLiveClassId = undefined;
  if (liveClassId) {
    void requestJson(`/api/live-classes/${encodeURIComponent(liveClassId)}/leave`, {
      method: "POST",
      body: JSON.stringify({}),
    }).catch(() => {});
  }
}

function getUpcomingTeacherClasses(classes) {
  const now = Date.now();
  return classes
    .filter((liveClass) => {
      const startsAt = Date.parse(liveClass.startsAt);
      return Number.isFinite(startsAt) && startsAt > now && liveClass.approvalStatus !== "rejected";
    })
    .sort((first, second) => Date.parse(first.startsAt) - Date.parse(second.startsAt));
}

function renderTeacherNextClass(liveClass) {
  const target = document.querySelector("#teacher-next-class");
  if (!target) return;
  target.replaceChildren();
  if (!liveClass) {
    target.append(node("p", "admin-empty", "No upcoming class is scheduled yet."));
    return;
  }

  const details = node("div");
  const when = new Intl.DateTimeFormat("en-CM", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(liveClass.startsAt));
  details.append(
    node("span", liveClass.approvalStatus === "approved" ? "visibility-badge" : "visibility-badge is-hidden",
      liveClass.approvalStatus === "approved" ? "Approved" : "Pending approval"),
    node("h3", "", liveClass.title),
    node("p", "", `${liveClass.programmeTitle} · ${liveClass.moduleTitle} · ${when}`),
    node("p", "admin-location-subtitle", liveClass.deliveryMode === "location"
      ? `TGFVP location · ${liveClass.locationName || "Location unavailable"}`
      : liveClass.deliveryMode === "venue"
        ? `Other venue · ${liveClass.venue}`
        : "Online class"),
  );
  const card = node("article", "live-class-card");
  card.append(details);
  if (liveClass.approvalStatus === "approved" && liveClass.deliveryMode === "online") {
    card.append(createButton("Open class", () => void openTeacherClass(liveClass), "button button-orange"));
  }
  target.append(card);
}

function teacherProgrammeStorageKey() {
  return `tgf-teacher-course:${teacherAccountId}`;
}

function courseUploadDraftStorageKey(programmeId) {
  return `${COURSE_UPLOAD_DRAFT_KEY}:${teacherAccountId}:${programmeId}`;
}

function saveSelectedTeacherProgramme(programmeId) {
  selectedTeacherProgrammeId = programmeId;
  window.tgfTeacherCourseId = programmeId;
  try {
    if (programmeId) window.localStorage.setItem(teacherProgrammeStorageKey(), programmeId);
    else window.localStorage.removeItem(teacherProgrammeStorageKey());
  } catch {
    // The selection remains active for this page session.
  }
}

function populateTeacherProgrammeSelect(select, programmes, selectedId) {
  if (!select) return;
  select.replaceChildren();
  const placeholder = document.createElement("option");
  placeholder.value = "";
  placeholder.textContent = programmes.length ? "Choose a course" : "No assigned courses";
  placeholder.disabled = programmes.length > 0;
  select.append(placeholder);
  for (const programme of programmes) {
    const option = document.createElement("option");
    option.value = programme.id;
    option.textContent = programme.title;
    option.title = programme.title;
    select.append(option);
  }
  select.value = programmes.some((programme) => programme.id === selectedId) ? selectedId : "";
  select.disabled = programmes.length === 0;
  if (select.dataset.teacherCourseBound !== "true") {
    select.dataset.teacherCourseBound = "true";
    select.addEventListener("change", () => {
      if (select.value) void selectTeacherProgramme(select.value);
    });
  }
}

function teacherProgrammeStatusLabel(status) {
  return {
    approved: "Approved content",
    pending: "Pending review",
    rejected: "Rejected",
    preparing: "Being prepared",
    empty: "No content yet",
  }[status] || "No content yet";
}

function renderTeacherProgrammeControls(programmes) {
  const context = document.querySelector("#teacher-course-context");
  const switcher = document.querySelector("#teacher-course-switcher");
  const currentName = document.querySelector("#teacher-current-course-name");
  const cards = document.querySelector("#teacher-course-cards");
  const noCourse = document.querySelector("#teacher-no-assigned-course");
  const previousSelection = selectedTeacherProgrammeId;
  const selectedProgrammeExists = programmes.some((programme) =>
    programme.id === selectedTeacherProgrammeId);
  if (!selectedProgrammeExists) {
    let remembered = "";
    try {
      remembered = window.localStorage.getItem(teacherProgrammeStorageKey()) || "";
    } catch {
      remembered = "";
    }
    const rememberedIsValid = programmes.some((programme) => programme.id === remembered);
    saveSelectedTeacherProgramme(rememberedIsValid ? remembered : programmes[0]?.id || "");
  }
  assignedTeacherProgrammes = programmes;
  if (teacherAccountRole === "teacher" && previousSelection !== selectedTeacherProgrammeId) {
    window.dispatchEvent(new CustomEvent("tgf:teacher-course-change", {
      detail: { programmeId: selectedTeacherProgrammeId },
    }));
  }
  const selected = programmes.find((programme) => programme.id === selectedTeacherProgrammeId);
  if (context) context.hidden = teacherAccountRole !== "teacher";
  if (currentName) {
    currentName.textContent = selected?.title || "No assigned course";
    currentName.title = selected?.title || "";
    currentName.hidden = programmes.length > 1;
  }
  if (switcher) {
    populateTeacherProgrammeSelect(switcher, programmes, selectedTeacherProgrammeId);
    switcher.hidden = programmes.length <= 1;
  }
  populateTeacherProgrammeSelect(
    document.querySelector("#material-course"),
    programmes,
    selectedTeacherProgrammeId,
  );
  populateTeacherProgrammeSelect(
    document.querySelector("#course-submission-programme"),
    programmes,
    selectedTeacherProgrammeId,
  );
  document.querySelector("#teacher-material-form button[type=submit]").disabled =
    programmes.length === 0;
  document.querySelector("#teacher-course-submission-form button[type=submit]").disabled =
    programmes.length === 0 || teacherAccountRole !== "teacher";
  setCourseUploadControls(activeCourseUpload);
  if (noCourse) noCourse.hidden = teacherAccountRole !== "teacher" || programmes.length > 0;
  if (cards) {
    cards.replaceChildren();
    cards.setAttribute("aria-busy", "false");
    cards.hidden = teacherAccountRole !== "teacher";
    for (const programme of teacherAccountRole === "teacher" ? programmes : []) {
      const card = node("button", "teacher-course-card");
      card.type = "button";
      card.title = programme.title;
      card.setAttribute("aria-label", `${programme.title}, ${teacherProgrammeStatusLabel(programme.contentStatus)}`);
      card.setAttribute("aria-pressed", String(programme.id === selectedTeacherProgrammeId));
      card.append(
        node("strong", "", programme.title),
        node("span", "", teacherProgrammeStatusLabel(programme.contentStatus)),
      );
      card.addEventListener("click", () => void selectTeacherProgramme(programme.id));
      cards.append(card);
    }
  }
}

function resetTeacherCourseForms() {
  const materialForm = document.querySelector("#teacher-material-form");
  materialForm.reset();
  materialForm.elements.programmeId.value = selectedTeacherProgrammeId;
  showMessage(document.querySelector("#teacher-material-message"), "");
  const submissionForm = document.querySelector("#teacher-course-submission-form");
  submissionForm.reset();
  submissionForm.elements.programmeId.value = selectedTeacherProgrammeId;
  showCourseSubmissionPreview(null);
  showMessage(document.querySelector("#teacher-course-submission-message"), "");
}

async function selectTeacherProgramme(programmeId) {
  if (!assignedTeacherProgrammes.some((programme) => programme.id === programmeId) ||
      programmeId === selectedTeacherProgrammeId) return;
  if (activeCourseUpload) {
    showMessage(
      courseUploadElements().message,
      "Finish or cancel the current course upload before switching courses.",
      true,
    );
    renderTeacherProgrammeControls(assignedTeacherProgrammes);
    return;
  }
  courseUploadDraft = null;
  clearTeacherProgrammeContent();
  resetTeacherCourseForms();
  setCourseUploadControls(null);
  saveSelectedTeacherProgramme(programmeId);
  renderTeacherProgrammeControls(assignedTeacherProgrammes);
  window.dispatchEvent(new CustomEvent("tgf:teacher-course-change", {
    detail: { programmeId },
  }));
  await loadTeacherStudio();
  await restoreCourseUploadDraft();
}

function focusCourseSubmissionForm() {
  const form = document.querySelector("#teacher-course-submission-form");
  if (!form) return;
  form.scrollIntoView({ behavior: "smooth", block: "start" });
  form.elements.title.focus({ preventScroll: true });
}

function renderTeacherCourseContentState(programme, modules) {
  const status = document.querySelector("#teacher-course-content-status");
  if (!status) return;
  status.replaceChildren();
  status.hidden = false;
  if (!programme) {
    status.textContent = "No course has been assigned to you yet. The administrator will assign one soon.";
    return;
  }
  const state = programme.contentStatus || "empty";
  if (state === "pending") {
    status.textContent = "Your content is waiting for administrator review.";
  } else if (state === "rejected") {
    status.append(
      node("strong", "", "Your course content was not approved."),
      node("p", "", programme.adminFeedback || "The administrator has not added a reason."),
    );
    const submitAgain = createButton("Submit again", focusCourseSubmissionForm, "small-action");
    status.append(submitAgain);
  } else if (state === "preparing" || (state === "approved" && modules.length === 0)) {
    status.textContent = "Your course is being prepared. Modules will appear here once approved.";
  } else if (state === "empty") {
    status.append(node("p", "", `You haven't added content for ${programme.title} yet. Submit your course for review.`));
    status.append(createButton("Submit course content", focusCourseSubmissionForm, "button button-orange"));
  } else {
    status.textContent = `Approved course content for ${programme.title} is shown below.`;
  }
}

function teacherProgrammeUrl(path, programmeId = selectedTeacherProgrammeId) {
  if (!programmeId) return path;
  return `${path}?programmeId=${encodeURIComponent(programmeId)}`;
}

function clearTeacherProgrammeContent() {
  for (const selector of [
    "#teacher-module-list",
    "#teacher-class-list",
    "#teacher-material-list",
    "#teacher-course-submission-list",
    "#teacher-capstone-list",
    "#teacher-daily-answer-list",
  ]) {
    document.querySelector(selector)?.replaceChildren();
  }
  document.querySelector("#teacher-class-count").textContent = "0";
  document.querySelector("#teacher-module-count").textContent = "0";
  document.querySelector("#teacher-material-count").textContent = "0";
  renderTeacherNextClass(null);
}

async function refreshTeacherAssignments(forceStudioRefresh = false) {
  if (teacherAccountRole !== "teacher" || teacherDashboard.hidden ||
      teacherAssignmentRefreshInFlight) return;
  teacherAssignmentRefreshInFlight = true;
  try {
    const previousProgrammes = assignedTeacherProgrammes;
    const previousIds = new Set(previousProgrammes.map((programme) => programme.id));
    const programmes = await requestJson("/api/teacher/programmes");
    const selectedBeforeRefresh = selectedTeacherProgrammeId;
    const newlyAssigned = programmes.filter((programme) => !previousIds.has(programme.id));
    const assignmentsChanged = programmes.length !== previousIds.size ||
      programmes.some((programme) => !previousIds.has(programme.id));
    const selectedBefore = previousProgrammes.find((programme) =>
      programme.id === selectedBeforeRefresh);
    const selectedAfter = programmes.find((programme) =>
      programme.id === selectedBeforeRefresh);
    const selectedStatusChanged = Boolean(selectedBefore && selectedAfter &&
      (selectedBefore.contentStatus !== selectedAfter.contentStatus ||
        selectedBefore.adminFeedback !== selectedAfter.adminFeedback));
    renderTeacherProgrammeControls(programmes);
    if (assignmentsChanged) {
      window.dispatchEvent(new Event("tgf:teacher-course-assignments-change"));
    }
    if (newlyAssigned.length) {
      const notice = document.querySelector("#teacher-assignment-notice");
      notice.textContent = `You have been assigned a new course: ${newlyAssigned.map((programme) => programme.title).join(", ")}`;
      notice.hidden = false;
    }
    if (selectedBeforeRefresh !== selectedTeacherProgrammeId) {
      clearTeacherProgrammeContent();
      courseUploadDraft = null;
      resetTeacherCourseForms();
      setCourseUploadControls(null);
    }
    if (selectedBeforeRefresh !== selectedTeacherProgrammeId || selectedStatusChanged ||
        forceStudioRefresh) {
      await loadTeacherStudio(programmes);
      await restoreCourseUploadDraft();
    }
    showMessage(teacherCourseRefreshMessage, "");
  } catch (error) {
    showMessage(document.querySelector("#teacher-class-message"), error.message, true);
    showMessage(teacherCourseRefreshMessage,
      "Course data could not be refreshed. Use Refresh course data to try again.", true);
    renderTeacherDailyAnswersError(error);
  } finally {
    teacherAssignmentRefreshInFlight = false;
  }
}

async function loadTeacherStudio(programmesSnapshot) {
  const revision = ++teacherStudioLoadRevision;
  renderTeacherDailyAnswersLoading();
  showMessage(document.querySelector("#teacher-class-message"), "");
  showMessage(teacherCourseRefreshMessage, "");
  try {
    const [programmes, profile, courseSubmissions] = await Promise.all([
      programmesSnapshot || (teacherAccountRole === "teacher"
        ? requestJson("/api/teacher/programmes")
        : requestJson("/api/admin/programmes")),
      teacherAccountRole === "teacher" ? requestJson("/api/teacher/profile") : Promise.resolve(null),
      teacherAccountRole === "teacher" ? requestJson("/api/teacher/course-submissions") : Promise.resolve([]),
    ]);
    if (revision !== teacherStudioLoadRevision) return;
    const courseOptions = teacherAccountRole === "teacher"
      ? programmes
      : programmes.map((programme) => ({ ...programme, contentStatus: "empty", adminFeedback: "" }));
    renderTeacherProgrammeControls(courseOptions);
    const selectedProgramme = courseOptions.find((programme) => programme.id === selectedTeacherProgrammeId) || null;
    const hasSelectedCourse = Boolean(selectedProgramme);
    const dailyAnswersPromise = hasSelectedCourse && teacherAccountRole === "teacher"
      ? requestJson(teacherProgrammeUrl("/api/teacher/daily-answers"), { cache: "no-store" })
        .then((submissions) => ({ submissions }))
        .catch((error) => ({ error }))
      : Promise.resolve({ submissions: [] });
    const courseData = hasSelectedCourse
      ? Promise.all([
          requestJson(teacherProgrammeUrl("/api/teacher/modules")),
          requestJson(teacherProgrammeUrl("/api/teacher/classes")),
          requestJson(teacherProgrammeUrl("/api/teacher/materials")),
          teacherAccountRole === "teacher"
            ? requestJson(teacherProgrammeUrl("/api/teacher/capstones"))
            : Promise.resolve([]),
          dailyAnswersPromise,
        ])
      : Promise.resolve([[], [], [], [], { submissions: [] }]);
    const [modules, classes, materials, capstones, dailyAnswers] = await courseData;
    if (revision !== teacherStudioLoadRevision) return;
    const upcomingClasses = getUpcomingTeacherClasses(classes);
    document.querySelector("#teacher-class-count").textContent = String(upcomingClasses.length);
    renderTeacherNextClass(upcomingClasses[0]);
    document.querySelector("#teacher-module-count").textContent = String(modules.length);
    document.querySelector("#teacher-material-count").textContent = String(materials.length);
    if (profile) {
      document.querySelector("#teacher-profile-title").value = profile.title;
      document.querySelector("#teacher-profile-biography").value = profile.biography;
      document.querySelector("#teacher-profile-qualifications").value = profile.qualifications;
      document.querySelector("#teacher-profile-photo-url").value = profile.photoUrl || "";
      setTeacherProfilePhotoPreview(profile.photoUrl || "");
      showMessage(
        document.querySelector("#teacher-profile-status"),
        profile.isVisible
          ? "Your profile is currently visible to learners."
          : "Your profile is private until an administrator publishes it.",
      );
    } else {
      teacherProfileForm.hidden = true;
    }
    const materialCourse = document.querySelector("#material-course");
    if (materialCourse) materialCourse.disabled = !hasSelectedCourse;
    const submissionCourse = document.querySelector("#course-submission-programme");
    if (submissionCourse) submissionCourse.disabled = !hasSelectedCourse || teacherAccountRole !== "teacher";
    renderTeacherMaterials(materials);
    renderTeacherCourseSubmissions(courseSubmissions.filter((submission) =>
      submission.programmeId === selectedTeacherProgrammeId));
    renderTeacherCapstones(capstones);
    if (dailyAnswers.error) renderTeacherDailyAnswersError(dailyAnswers.error);
    else renderTeacherDailyAnswers(dailyAnswers.submissions);
    renderTeacherCourseContentState(selectedProgramme, modules);
    const moduleList = document.querySelector("#teacher-module-list");
    moduleList.replaceChildren();
    if (!modules.length) {
      moduleList.append(node("p", "admin-empty", selectedProgramme
        ? `No approved modules are available for ${selectedProgramme.title} yet.`
        : "No course has been assigned to you yet. The administrator will assign one soon."));
    }
    for (const module of modules) {
      const item = node("article", "teacher-module-card");
      const details = node("div");
      details.append(
        node("h3", "", `${module.programmeTitle} · Module ${module.position}: ${formatModuleTitle(module)}`),
        node("p", "", formatModuleSummary(module)),
      );
      item.append(
        details,
        renderTeacherModuleOutline(module),
        createButton("Open whiteboard", () => void openTeacherBoard(module), "small-action"),
      );
      moduleList.append(item);
    }
    const classList = document.querySelector("#teacher-class-list");
    classList.replaceChildren();
    if (!upcomingClasses.length) classList.append(node("p", "admin-empty", "No upcoming live class is scheduled yet."));
    for (const liveClass of upcomingClasses.slice(0, 1)) {
      const item = node("article", "live-class-card");
      const details = node("div");
      details.append(
        node("h3", "", liveClass.title),
        node(
          "p",
          "",
          `${liveClass.programmeTitle} · ${liveClass.moduleTitle} · ${new Intl.DateTimeFormat("en-CM", { dateStyle: "medium", timeStyle: "short" }).format(new Date(liveClass.startsAt))}`,
        ),
        node("span", liveClass.approvalStatus === "approved" ? "visibility-badge" : "visibility-badge is-hidden",
          liveClass.approvalStatus || "approved"),
        node("p", "admin-location-subtitle", liveClass.deliveryMode === "location"
          ? `TGFVP location · ${liveClass.locationName || "Location unavailable"}`
          : liveClass.deliveryMode === "venue"
            ? `Other venue · ${liveClass.venue}`
            : "Online meeting"),
      );
      if (liveClass.rejectionReason) details.append(node("p", "admin-message is-error", `Decline reason: ${liveClass.rejectionReason}`));
      item.append(details);
      if (liveClass.approvalStatus === "approved" && liveClass.deliveryMode === "online") {
        item.append(createButton("Open class", () => void openTeacherClass(liveClass), "button button-orange"));
      }
      item.append(
        createButton("Cancel", () => void cancelTeacherClass(liveClass), "small-action small-action-danger"),
      );
      classList.append(item);
    }
    showMessage(document.querySelector("#teacher-class-message"), "");
    if (teacherAccountRole === "teacher") renderTeacherProgrammeControls(programmes);
  } catch (error) {
    showMessage(document.querySelector("#teacher-class-message"), error.message, true);
    showMessage(teacherCourseRefreshMessage,
      "Course data could not be refreshed. Use Refresh course data to try again.", true);
    const cards = document.querySelector("#teacher-course-cards");
    if (cards?.querySelector(".dashboard-skeleton-card")) {
      cards.replaceChildren(node("p", "admin-empty", "Course information is temporarily unavailable."));
      cards.setAttribute("aria-busy", "false");
    }
    const nextClass = document.querySelector("#teacher-next-class");
    if (nextClass?.querySelector(".dashboard-skeleton-stack")) {
      nextClass.replaceChildren(node("p", "admin-empty", "Your next class could not be loaded."));
    }
  }
}

function renderTeacherCourseSubmissions(submissions) {
  const list = document.querySelector("#teacher-course-submission-list");
  list.replaceChildren();
  if (!submissions.length) {
    list.append(node("p", "admin-empty", "You have not submitted course content yet."));
    return;
  }
  for (const submission of submissions) {
    const card = node("article", "teacher-module-card");
    const details = node("div");
    const statusLabels = {
      pending: "Pending · Waiting for review",
      generating: "Curriculum draft in progress",
      drafted: "Draft ready · Waiting for approval",
      approved: "Approved · Modules available",
      rejected: "Rejected",
    };
    details.append(
      node("h3", "", submission.title),
      node("p", "admin-location-subtitle", `${submission.programmeTitle} · ${submission.originalFilename}`),
      node("span", submission.reviewStatus === "approved" ? "visibility-badge" : "visibility-badge is-hidden",
        statusLabels[submission.reviewStatus] || submission.reviewStatus),
    );
    if (submission.adminFeedback) details.append(node("p", "admin-location-subtitle", submission.adminFeedback));
    if (submission.generationError) details.append(node("p", "admin-message is-error", submission.generationError));
    card.append(details);
    card.append(renderCourseSourceContent(submission));
    if (submission.contentType?.startsWith("video/")) {
      card.append(createButton("Delete video", () => void deleteTeacherCourseSubmission(submission), "small-action small-action-danger"));
    }
    list.append(card);
  }
}

function renderCourseSourceContent(source) {
  const preview = node("div", "course-source-preview");
  if (source.contentType?.startsWith("video/")) {
    const video = node("video", "course-source-video");
    video.controls = true;
    video.preload = "metadata";
    video.src = source.fileUrl;
    video.setAttribute("aria-label", source.title);
    preview.append(video);
  } else if (source.contentType?.startsWith("image/")) {
    const image = node("img", "course-source-image");
    image.src = source.fileUrl;
    image.alt = source.title;
    image.loading = "lazy";
    preview.append(image);
  } else if (source.fileUrl) {
    const link = node("a", "small-action", "Open or download source file");
    link.href = source.fileUrl;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    preview.append(link);
  }
  return preview;
}

async function deleteTeacherCourseSubmission(submission) {
  const message = document.querySelector("#teacher-course-submission-message");
  if (!(await window.tgfDialogs.confirm(
    `Delete the uploaded video "${submission.title}"?${submission.reviewStatus === "approved" ? " Its approved course lessons will remain available." : ""}`,
  ))) return;
  try {
    await requestJson("/api/teacher/course-submissions", {
      method: "DELETE",
      body: JSON.stringify({ id: submission.id }),
    });
    await loadTeacherStudio();
    showMessage(message, "Uploaded video deleted.");
  } catch (error) {
    showMessage(message, error.message, true);
  }
}

function renderTeacherCapstones(submissions) {
  const list = document.querySelector("#teacher-capstone-list");
  list.replaceChildren();
  if (!submissions.length) {
    list.append(node("p", "admin-empty", "There are no capstone submissions to review."));
    return;
  }
  for (const submission of submissions) {
    const card = node("article", "teacher-module-card");
    const details = node("div");
    details.append(
      node("h3", "", `${submission.learnerName} · ${submission.programmeTitle}`),
      node("p", "admin-location-subtitle",
        `Module ${submission.modulePosition}: ${submission.moduleTitle} · Attempt ${submission.submissionNumber}`),
      node("span", submission.reviewStatus === "approved" ? "visibility-badge" : "visibility-badge is-hidden",
        submission.reviewStatus.replaceAll("_", " ")),
    );
    if (submission.responseText) details.append(node("p", "", submission.responseText));
    if (submission.originalFilename && submission.fileUrl) {
      const link = node("a", "small-action", `View ${submission.originalFilename}`);
      link.href = submission.fileUrl;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      details.append(link);
    }
    if (submission.teacherFeedback) {
      details.append(node("p", "admin-location-subtitle", `Previous feedback: ${submission.teacherFeedback}`));
    }
    card.append(details);
    if (submission.reviewStatus === "submitted") {
      const actions = node("div", "admin-user-controls");
      const approve = createButton("Approve capstone", () =>
        void reviewTeacherCapstone(submission, "approve", approve), "small-action");
      const changes = createButton("Require changes", () =>
        void reviewTeacherCapstone(submission, "request_changes", changes), "small-action small-action-danger");
      actions.append(approve, changes);
      card.append(actions);
    }
    list.append(card);
  }
}

async function reviewTeacherCapstone(submission, action, button) {
  let feedback = "";
  if (action === "request_changes") {
    feedback = (await window.tgfDialogs.prompt(`What should ${submission.learnerName} change?`)) || "";
    feedback = feedback.trim();
    if (feedback.length < 5 || feedback.length > 2000) {
      showMessage(document.querySelector("#teacher-capstone-message"),
        "Enter required changes between 5 and 2000 characters.", true);
      return;
    }
  } else if (!(await window.tgfDialogs.confirm(`Approve ${submission.learnerName}'s capstone and unlock the next module?`))) {
    return;
  }
  button.disabled = true;
  try {
    const result = await requestJson(`/api/teacher/capstones/${encodeURIComponent(submission.id)}/review`, {
      method: "POST",
      body: JSON.stringify({ action, feedback }),
    });
    await loadTeacherStudio();
    showMessage(document.querySelector("#teacher-capstone-message"),
      result.courseCompleted
        ? "Capstone approved. The learner has completed the programme."
        : action === "approve"
          ? "Capstone approved. The next module is now released."
          : "Changes requested. The learner can revise and resubmit.");
  } catch (error) {
    showMessage(document.querySelector("#teacher-capstone-message"), error.message, true);
    button.disabled = false;
  }
}

function renderTeacherDailyAnswers(submissions) {
  const list = document.querySelector("#teacher-daily-answer-list");
  if (!list) return;
  teacherDailyAnswerSubmissions = Array.isArray(submissions) ? submissions : [];
  list.replaceChildren();
  list.setAttribute("aria-busy", "false");
  const waitingCount = teacherDailyAnswerSubmissions.filter((item) =>
    item.reviewStatus === "submitted" && !item.learnerDeleted).length;
  const navCount = document.querySelector("#teacher-daily-answer-nav-count");
  if (navCount) {
    navCount.textContent = String(waitingCount);
    navCount.hidden = waitingCount === 0;
  }

  const controls = node("div", "teacher-daily-answer-controls");
  const search = document.createElement("input");
  search.type = "search";
  search.placeholder = "Search by student name";
  search.setAttribute("aria-label", "Search by student name");
  search.value = teacherDailyAnswerViewState.search;
  const filter = document.createElement("select");
  filter.setAttribute("aria-label", "Filter daily answer reviews");
  for (const [value, label] of [["all", "All"], ["waiting", "Waiting"], ["approved", "Approved"], ["changes", "Changes requested"], ["former", "Former students"]]) {
    const option = document.createElement("option");
    option.value = value;
    option.textContent = label;
    filter.append(option);
  }
  filter.value = teacherDailyAnswerViewState.filter;
  controls.append(search, filter);
  list.append(controls);
  const results = node("div", "teacher-daily-answer-results");
  list.append(results);

  const statusLabel = (status) => ({
    submitted: "Waiting",
    approved: "Approved",
    changes_requested: "Changes requested",
    superseded: "Earlier attempt",
  }[status] || "Submitted");
  const dateLabel = (value) => {
    const time = Date.parse(value || "");
    return Number.isFinite(time) ? new Date(time).toLocaleString() : "Date unavailable";
  };
  const cleanName = (value, deleted) => {
    if (deleted) return "Former student";
    const name = typeof value === "string" ? value.trim() : "";
    return name && !["undefined", "null", "deleted account"].includes(name.toLowerCase())
      ? name
      : "Student";
  };
  const safeDomId = (value) => encodeURIComponent(value).replace(/%/g, "_");
  const statusMatches = (items, selectedStatus) => {
    if (selectedStatus === "waiting") return items.some((item) => item.reviewStatus === "submitted");
    if (selectedStatus === "approved") return items.some((item) => item.reviewStatus === "approved");
    if (selectedStatus === "changes") return items.some((item) => item.reviewStatus === "changes_requested");
    return true;
  };

  const renderList = () => {
    results.replaceChildren();
    if (!teacherDailyAnswerSubmissions.length) {
      results.append(node("p", "admin-empty daily-answer-empty", "No answers have been submitted yet."));
      return;
    }

    const query = teacherDailyAnswerViewState.search.trim().toLowerCase();
    const statusFilter = teacherDailyAnswerViewState.filter;
    const students = new Map();
    for (const item of teacherDailyAnswerSubmissions) {
      if (Boolean(item.learnerDeleted) !== (statusFilter === "former")) continue;
      const learnerName = cleanName(item.learnerName, item.learnerDeleted);
      if (query && !learnerName.toLowerCase().includes(query)) continue;
      const learnerId = String(item.learnerId || `submission-${item.id || students.size}`);
      const programmeId = String(item.programmeId || "");
      const key = `${programmeId}:${learnerId}`;
      if (!students.has(key)) students.set(key, {
        key,
        learnerId,
        learnerName,
        learnerPhotoUrl: item.learnerDeleted ? "" : item.learnerPhotoUrl || "",
        learnerDeleted: Boolean(item.learnerDeleted),
        programmeId,
        programmeTitle: item.programmeTitle || "",
        items: [],
      });
      students.get(key).items.push(item);
    }
    const rows = [...students.values()].filter((student) => {
      return statusFilter === "former" || statusMatches(student.items, statusFilter);
    }).sort((left, right) => {
      const leftWaiting = left.items.some((item) => item.reviewStatus === "submitted") ? 0 : 1;
      const rightWaiting = right.items.some((item) => item.reviewStatus === "submitted") ? 0 : 1;
      if (leftWaiting !== rightWaiting) return leftWaiting - rightWaiting;
      const leftLatest = Math.max(...left.items.map((item) => Date.parse(item.submittedAt || "") || 0));
      const rightLatest = Math.max(...right.items.map((item) => Date.parse(item.submittedAt || "") || 0));
      return rightLatest - leftLatest;
    });
    if (!rows.length) {
      const empty = node("div", "admin-empty daily-answer-empty");
      empty.append(
        node("p", "", "No answers match this filter."),
        createButton("Clear filters", () => {
          teacherDailyAnswerViewState.search = "";
          teacherDailyAnswerViewState.filter = "all";
          teacherDailyAnswerViewState.openStudentKey = "";
          teacherDailyAnswerViewState.openDayKey = "";
          void refreshTeacherDailyAnswers();
        }, "small-action"),
      );
      results.append(empty);
      return;
    }

    for (const student of rows) {
      const waiting = student.items.filter((item) => item.reviewStatus === "submitted").length;
      const approved = student.items.filter((item) => item.reviewStatus === "approved").length;
      const changes = student.items.filter((item) => item.reviewStatus === "changes_requested").length;
      const latest = [...student.items].sort((a, b) =>
        (Date.parse(b.submittedAt || "") || 0) - (Date.parse(a.submittedAt || "") || 0))[0];
      const card = node("article", "teacher-module-card teacher-daily-answer-student");
      const header = node("div", "teacher-daily-answer-student-header");
      const summary = node("button", "teacher-daily-answer-summary");
      summary.type = "button";
      const studentId = `teacher-daily-answer-student-${safeDomId(student.key)}`;
      const expanded = teacherDailyAnswerViewState.openStudentKey === student.key;
      summary.id = `${studentId}-toggle`;
      summary.setAttribute("aria-expanded", String(expanded));
      summary.setAttribute("aria-controls", `${studentId}-panel`);
      const avatar = node("span", "teacher-daily-answer-avatar");
      if (student.learnerPhotoUrl) {
        const image = document.createElement("img");
        image.src = student.learnerPhotoUrl;
        image.alt = "";
        image.addEventListener("error", () => {
          avatar.replaceChildren();
          avatar.textContent = student.learnerName.split(/\s+/).slice(0, 2)
            .map((part) => part[0] || "").join("").toUpperCase();
        }, { once: true });
        avatar.append(image);
      } else {
        avatar.textContent = student.learnerName.split(/\s+/).slice(0, 2)
          .map((part) => part[0] || "").join("").toUpperCase();
      }
      const studentInfo = node("span", "teacher-daily-answer-student-info");
      const studentName = node("strong", "teacher-daily-answer-name", student.learnerName);
      studentName.title = student.learnerName;
      studentInfo.append(
        studentName,
        node("span", "admin-location-subtitle",
          `${waiting} waiting · ${approved} approved · ${changes} changes requested`),
        node("span", "admin-location-subtitle",
          `${student.programmeTitle ? `${student.programmeTitle} · ` : ""}Latest: ${dateLabel(latest?.submittedAt)}`),
      );
      summary.append(avatar, studentInfo);

      if (!student.learnerDeleted && student.programmeId) {
        const messageButton = createButton("Message", () => {
          window.location.hash = "#teacher-peer-messages";
          window.dispatchEvent(new CustomEvent("tgf-open-learner-conversation", {
            detail: { learnerId: student.learnerId, programmeId: student.programmeId },
          }));
        }, "small-action teacher-daily-answer-message-button");
        messageButton.setAttribute("aria-label", `Message ${student.learnerName}`);
        header.append(summary, messageButton);
      } else {
        header.append(summary);
      }

      const detail = node("section", "teacher-daily-answer-detail");
      detail.id = `${studentId}-panel`;
      detail.hidden = !expanded;
      const studentClose = createButton("×", () => {
        teacherDailyAnswerViewState.openStudentKey = "";
        teacherDailyAnswerViewState.openDayKey = "";
        renderList();
        document.getElementById(`${studentId}-toggle`)?.focus();
      }, "teacher-daily-answer-close");
      studentClose.setAttribute("aria-label", `Close ${student.learnerName}'s answers`);
      studentClose.title = "Close";
      const detailHeading = node("div", "teacher-daily-answer-detail-heading");
      detailHeading.append(node("strong", "", "Submitted days"), studentClose);
      detail.append(detailHeading);

      const dayGroups = new Map();
      for (const item of student.items) {
        const moduleId = String(item.moduleId || "");
        const weekNumber = Number(item.weekNumber) || 0;
        const dayNumber = Number(item.dayNumber) || 0;
        const key = `${moduleId}:${weekNumber}:${dayNumber}`;
        if (!dayGroups.has(key)) dayGroups.set(key, {
          key,
          moduleId,
          moduleTitle: item.moduleTitle || "",
          modulePosition: Number(item.modulePosition) || 0,
          weekNumber,
          dayNumber,
          attempts: [],
        });
        dayGroups.get(key).attempts.push(item);
      }
      const sortedDayGroups = [...dayGroups.values()].sort((left, right) =>
        right.modulePosition - left.modulePosition ||
        right.weekNumber - left.weekNumber ||
        right.dayNumber - left.dayNumber);
      const visibleDayGroups = sortedDayGroups.filter((group) =>
        statusFilter === "former" || statusMatches(group.attempts, statusFilter));
      const firstWaiting = visibleDayGroups.find((group) =>
        group.attempts.some((attempt) => attempt.reviewStatus === "submitted"));

      let currentModuleKey = "";
      let moduleContainer = null;
      let currentWeekKey = "";
      let weekContainer = null;
      for (const group of visibleDayGroups) {
        if (!group.moduleId || !group.weekNumber || !group.dayNumber) continue;
        if (group.moduleId !== currentModuleKey) {
          currentModuleKey = group.moduleId;
          currentWeekKey = "";
          moduleContainer = node("section", "teacher-daily-answer-module");
          moduleContainer.append(node("h4", "", group.moduleTitle || "Course module"));
          detail.append(moduleContainer);
        }
        const weekKey = `${group.moduleId}:${group.weekNumber}`;
        if (weekKey !== currentWeekKey) {
          currentWeekKey = weekKey;
          weekContainer = node("div", "teacher-daily-answer-week");
          weekContainer.append(node("h5", "", `Week ${group.weekNumber}`));
          moduleContainer.append(weekContainer);
        }
        const attempts = [...group.attempts].sort((left, right) =>
          Number(right.submissionNumber) - Number(left.submissionNumber));
        const latestAttempt = attempts[0];
        const day = node("article", "teacher-daily-answer-day");
        const dayId = `teacher-daily-answer-day-${safeDomId(`${student.key}:${group.key}`)}`;
        const dayToggleId = `${dayId}-toggle`;
        const dayPanelId = `${dayId}-panel`;
        const dayKey = `${student.key}:${group.key}`;
        const dayExpanded = expanded && teacherDailyAnswerViewState.openDayKey === dayKey;
        const dayToggle = node("button", "teacher-daily-answer-day-toggle");
        dayToggle.type = "button";
        dayToggle.id = dayToggleId;
        dayToggle.setAttribute("aria-expanded", String(dayExpanded));
        dayToggle.setAttribute("aria-controls", dayPanelId);
        dayToggle.append(
          node("strong", "", `Week ${group.weekNumber}, Day ${group.dayNumber}`),
          node("span", "teacher-daily-answer-day-meta",
            `${statusLabel(latestAttempt.reviewStatus)} · Attempt ${latestAttempt.submissionNumber} · ${dateLabel(latestAttempt.submittedAt)}`),
        );
        dayToggle.addEventListener("click", () => {
          teacherDailyAnswerViewState.openDayKey = dayExpanded ? "" : dayKey;
          renderList();
          document.getElementById(dayToggleId)?.focus();
        });
        day.append(dayToggle);

        const dayPanel = node("section", "teacher-daily-answer-day-panel");
        dayPanel.id = dayPanelId;
        dayPanel.hidden = !dayExpanded;
        const closeDay = createButton("×", () => {
          teacherDailyAnswerViewState.openDayKey = "";
          renderList();
          document.getElementById(dayToggleId)?.focus();
        }, "teacher-daily-answer-close");
        closeDay.setAttribute("aria-label", `Close Week ${group.weekNumber}, Day ${group.dayNumber}`);
        closeDay.title = "Close";
        const dayHeading = node("div", "teacher-daily-answer-detail-heading");
        dayHeading.append(node("strong", "", `Week ${group.weekNumber}, Day ${group.dayNumber}`), closeDay);
        const lessonContent = String(latestAttempt.lessonContent || "");
        const questionLine = lessonContent.split(/\r?\n/).find((line) =>
          new RegExp(`^\\s*Day ${group.dayNumber}\\s*\\|\\s*`, "i").test(line));
        const question = questionLine
          ? questionLine.replace(new RegExp(`^\\s*Day ${group.dayNumber}\\s*\\|\\s*`, "i"), "").trim()
          : "";
        dayPanel.append(
          dayHeading,
          node("h5", "teacher-daily-answer-label", "Question"),
          node("p", "", question || "The daily question is unavailable."),
        );
        for (const attempt of attempts) {
          const attemptBlock = node("section", "teacher-daily-answer-attempt");
          attemptBlock.append(
            node("p", "teacher-daily-answer-label", "Answer"),
            node("p", "teacher-daily-answer-response",
              attempt.responseText || "No written answer was provided."),
            node("p", "admin-location-subtitle",
              `Attempt ${attempt.submissionNumber} · ${dateLabel(attempt.submittedAt)} · ${statusLabel(attempt.reviewStatus)}`),
          );
          if (attempt.teacherFeedback) {
            attemptBlock.append(node("p", "admin-location-subtitle",
              `Feedback: ${attempt.teacherFeedback}`));
          }
          const attachmentUrl = attempt.fileUrl || attempt.attachmentUrl;
          if (attachmentUrl) {
            const openAttachment = node("a", "small-action", "Open attachment");
            openAttachment.href = attachmentUrl;
            openAttachment.target = "_blank";
            openAttachment.rel = "noopener noreferrer";
            openAttachment.setAttribute("aria-label",
              `Open attachment${attempt.originalFilename ? ` ${attempt.originalFilename}` : ""}`);
            attemptBlock.append(openAttachment);
          }
          if (attempt.reviewStatus === "submitted" && !student.learnerDeleted) {
            const actions = node("div", "admin-user-controls");
            const approve = createButton("Approve answer", () =>
              void reviewTeacherDailyAnswer(attempt, "approve", approve), "small-action");
            const changes = createButton("Request changes", () =>
              void reviewTeacherDailyAnswer(attempt, "request_changes", changes), "small-action small-action-danger");
            actions.append(approve, changes);
            attemptBlock.append(actions);
          }
          dayPanel.append(attemptBlock);
        }
        day.append(dayPanel);
        weekContainer.append(day);
      }

      summary.addEventListener("click", () => {
        if (teacherDailyAnswerViewState.openStudentKey === student.key) {
          teacherDailyAnswerViewState.openStudentKey = "";
          teacherDailyAnswerViewState.openDayKey = "";
        } else {
          teacherDailyAnswerViewState.openStudentKey = student.key;
          teacherDailyAnswerViewState.openDayKey = firstWaiting
            ? `${student.key}:${firstWaiting.key}`
            : "";
        }
        renderList();
        const focusId = expanded
          ? `${studentId}-toggle`
          : firstWaiting
            ? `teacher-daily-answer-day-${safeDomId(`${student.key}:${firstWaiting.key}`)}-toggle`
            : `${studentId}-toggle`;
        document.getElementById(focusId)?.focus();
      });
      card.addEventListener("keydown", (event) => {
        if (event.key !== "Escape" ||
            teacherDailyAnswerViewState.openStudentKey !== student.key) return;
        const openDayKey = teacherDailyAnswerViewState.openDayKey;
        if (openDayKey && openDayKey.startsWith(`${student.key}:`)) {
          event.preventDefault();
          const toggleId = `teacher-daily-answer-day-${safeDomId(openDayKey)}-toggle`;
          teacherDailyAnswerViewState.openDayKey = "";
          renderList();
          document.getElementById(toggleId)?.focus();
        } else {
          event.preventDefault();
          teacherDailyAnswerViewState.openStudentKey = "";
          teacherDailyAnswerViewState.openDayKey = "";
          renderList();
          document.getElementById(`${studentId}-toggle`)?.focus();
        }
      });
      card.append(header, detail);
      results.append(card);
    }

    const openStudent = rows.find((student) => student.key === teacherDailyAnswerViewState.openStudentKey);
    if (openStudent && teacherDailyAnswerViewState.openDayKey) {
      const openDayToggleId = `teacher-daily-answer-day-${safeDomId(
        teacherDailyAnswerViewState.openDayKey,
      )}-toggle`;
      if (!document.getElementById(openDayToggleId)) teacherDailyAnswerViewState.openDayKey = "";
    }
  };

  search.addEventListener("input", () => {
    teacherDailyAnswerViewState.search = search.value;
    renderList();
    window.clearTimeout(teacherDailyAnswerRefreshTimer);
    teacherDailyAnswerRefreshTimer = window.setTimeout(() => {
      void refreshTeacherDailyAnswers();
    }, 350);
  });
  filter.addEventListener("change", () => {
    teacherDailyAnswerViewState.filter = filter.value;
    void refreshTeacherDailyAnswers();
  });
  renderList();
}

async function reviewTeacherDailyAnswer(submission, action, button) {
  let feedback = "";
  if (action === "request_changes") {
    feedback = (await window.tgfDialogs.prompt(`What should ${submission.learnerName} change in this daily answer?`)) || "";
    feedback = feedback.trim();
    if (feedback.length < 5 || feedback.length > 2000) {
      showMessage(document.querySelector("#teacher-daily-answer-message"),
        "Enter required changes between 5 and 2000 characters.", true);
      return;
    }
  } else if (!(await window.tgfDialogs.confirm(`Approve this daily answer from ${submission.learnerName}?`))) {
    return;
  }
  button.disabled = true;
  try {
    await requestJson(`/api/teacher/daily-answers/${encodeURIComponent(submission.id)}/review`, {
      method: "POST",
      body: JSON.stringify({ action, feedback }),
    });
    submission.reviewStatus = action === "approve" ? "approved" : "changes_requested";
    submission.teacherFeedback = feedback;
    renderTeacherDailyAnswers(teacherDailyAnswerSubmissions);
    showMessage(document.querySelector("#teacher-daily-answer-message"),
      action === "approve"
        ? "Daily answer approved."
        : "Changes requested. The learner can revise and resubmit.");
  } catch (error) {
    showMessage(document.querySelector("#teacher-daily-answer-message"), error.message, true);
    button.disabled = false;
  }
}

function renderTeacherMaterials(materials) {
  const list = document.querySelector("#teacher-material-list");
  list.replaceChildren();
  if (!materials.length) {
    list.append(node("p", "admin-empty", "You have not submitted any learning materials."));
    return;
  }
  for (const material of materials) {
    const card = node("article", "teacher-module-card");
    const details = node("div");
    details.append(
      node("h3", "", material.title),
      node("p", "admin-location-subtitle", `${material.programmeTitle} · ${material.moduleTitle || "Awaiting module assignment"} · ${material.originalFilename}`),
      node("span", material.reviewStatus === "approved" ? "visibility-badge" : "visibility-badge is-hidden", material.reviewStatus),
    );
    if (material.adminFeedback) details.append(node("p", "admin-location-subtitle", material.adminFeedback));
    const link = node("a", "small-action", "View document");
    link.href = material.fileUrl;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    card.append(details, link);
    list.append(card);
  }
}

function renderTeacherModuleOutline(module) {
  const weeks = module.weeks || [];
  const outline = node("details", "teacher-module-outline");
  outline.append(node(
    "summary",
    "teacher-module-outline-summary",
    weeks.length
      ? `View course outline · ${weeks.length} weeks, ${weeks.length * 5} study days`
      : "Course outline not available yet",
  ));
  if (!weeks.length) return outline;

  if (hasSourceExtractionWarning(module)) {
    outline.append(node(
      "p",
      "course-source-warning",
      "Automatic text extraction could not read this source. The assigned page links open the original document; use it for the lesson content and its questions.",
    ));
  }

  const weekList = node("div", "teacher-module-outline-weeks");
  for (const week of weeks) {
    const card = node("section", "teacher-outline-week");
    card.append(
      node("p", "micro-label", `Week ${week.weekNumber}`),
      node("h4", "", formatWeekTitle(week)),
    );
    const description = stripSourceExtractionWarning(week.description);
    if (description) {
      card.append(lessonTextNode("p", "", description, week.materials?.[0]?.fileUrl));
    }
    if (week.learningObjectives) {
      card.append(lessonTextNode(
        "p",
        "admin-location-subtitle",
        `Learning objectives: ${week.learningObjectives}`,
        week.materials?.[0]?.fileUrl,
      ));
    }
    if (week.lessonContent) {
      card.append(renderWeekLessonContent(week.lessonContent, week));
    }
    if (!parseWeekDayMarkers(week.lessonContent)) {
      for (const material of week.materials || []) {
        if (!material.fileUrl) continue;
        const link = node("a", "small-action module-day-source", "Open original document");
        const pageRange = pageRangeForWeek(week);
        const isPdf = /\.pdf$/i.test(material.originalFilename || "");
        link.href = `${material.fileUrl}${isPdf && pageRange ? `#page=${pageRange.start}` : ""}`;
        link.target = "_blank";
        link.rel = "noopener noreferrer";
        card.append(link);
      }
    }
    weekList.append(card);
  }
  outline.append(weekList);
  return outline;
}

async function submitTeacherCourseContent(event) {
  event.preventDefault();
  const form = event.currentTarget;
  if (activeCourseUpload || !form.reportValidity()) return;
  const file = form.elements.file.files?.[0];
  if (!file) return;
  const savedDraft = courseUploadDraft || readCourseUploadDraft();
  if (savedDraft && !courseUploadDraftMatchesFile(savedDraft, file)) {
    showMessage(
      courseUploadElements().message,
      "Choose the same file used for the paused upload, or cancel it first.",
      true,
    );
    return;
  }
  const active = {
    file,
    programmeId: selectedTeacherProgrammeId,
    title: savedDraft ? savedDraft.title : form.elements.title.value.trim(),
    uploadId: savedDraft ? savedDraft.uploadId : null,
    offset: savedDraft ? savedDraft.offset : 0,
    xhr: null,
    cancelled: false,
    retryTimer: null,
    retryResolve: null,
  };
  activeCourseUpload = active;
  await runTeacherCourseUpload(active);
}

function courseUploadElements() {
  const form = document.querySelector("#teacher-course-submission-form");
  return {
    form,
    title: form.elements.title,
    file: form.elements.file,
    submit: form.querySelector('button[type="submit"]'),
    message: document.querySelector("#teacher-course-submission-message"),
    container: document.querySelector("#course-submission-progress"),
    progress: document.querySelector("#course-submission-progress-bar"),
    label: document.querySelector("#course-submission-progress-label"),
    cancel: document.querySelector("#course-submission-cancel"),
    retry: document.querySelector("#course-submission-retry"),
  };
}

function setCourseUploadControls(active, retryable = false) {
  const elements = courseUploadElements();
  const locked = Boolean(active);
  const canSubmit = teacherAccountRole === "teacher" && Boolean(selectedTeacherProgrammeId);
  elements.title.disabled = locked || !canSubmit;
  elements.file.disabled = locked || !canSubmit;
  elements.submit.disabled = locked || !canSubmit;
  document.querySelector("#course-submission-programme").disabled =
    locked || !selectedTeacherProgrammeId;
  const switcher = document.querySelector("#teacher-course-switcher");
  if (switcher) switcher.disabled = locked || assignedTeacherProgrammes.length <= 1;
  elements.cancel.hidden = !locked || (!active.uploadId && !retryable);
  elements.cancel.disabled = false;
  elements.retry.hidden = !retryable;
  elements.retry.disabled = !retryable;
}

function updateCourseUploadProgress(percent, label) {
  const elements = courseUploadElements();
  elements.container.hidden = false;
  elements.progress.value = Math.max(0, Math.min(100, percent));
  elements.label.textContent = label;
}

function readCourseUploadDraft() {
  try {
    const draft = JSON.parse(
      window.sessionStorage.getItem(courseUploadDraftStorageKey(selectedTeacherProgrammeId)) || "null",
    );
    if (!draft || typeof draft.uploadId !== "string" ||
        typeof draft.filename !== "string" || !Number.isSafeInteger(draft.fileSize) ||
        draft.fileSize < 1 || !Number.isSafeInteger(draft.lastModified) ||
        typeof draft.title !== "string" || !Number.isSafeInteger(draft.offset) ||
        draft.offset < 0 || draft.offset > draft.fileSize) {
      return null;
    }
    if (draft.programmeId !== selectedTeacherProgrammeId ||
        draft.teacherId !== teacherAccountId) return null;
    return draft;
  } catch {
    return null;
  }
}

function persistCourseUploadDraft(active) {
  if (!active.uploadId) return;
  courseUploadDraft = {
    uploadId: active.uploadId,
    programmeId: active.programmeId,
    teacherId: teacherAccountId,
    filename: active.file.name,
    fileSize: active.file.size,
    lastModified: active.file.lastModified,
    title: active.title,
    offset: active.offset,
  };
  try {
    window.sessionStorage.setItem(
      courseUploadDraftStorageKey(active.programmeId),
      JSON.stringify(courseUploadDraft),
    );
  } catch {
    if (!courseUploadStorageWarningShown) {
      courseUploadStorageWarningShown = true;
      showMessage(
        courseUploadElements().message,
        "Keep this page open: this browser couldn't save progress for a page reload.",
        true,
      );
    }
  }
}

function clearCourseUploadDraft() {
  const programmeId = courseUploadDraft?.programmeId || selectedTeacherProgrammeId;
  courseUploadDraft = null;
  try {
    if (programmeId) window.sessionStorage.removeItem(courseUploadDraftStorageKey(programmeId));
  } catch {
    courseUploadDraft = null;
  }
}

function courseUploadDraftMatchesFile(draft, file) {
  return Boolean(draft && file && draft.filename === file.name &&
    draft.fileSize === file.size && draft.lastModified === file.lastModified);
}

async function restoreCourseUploadDraft() {
  const draft = readCourseUploadDraft();
  if (!draft) {
    courseUploadDraft = null;
    const elements = courseUploadElements();
    elements.container.hidden = true;
    elements.cancel.hidden = true;
    elements.retry.hidden = true;
    setCourseUploadControls(null);
    return;
  }
  courseUploadDraft = draft;
  const elements = courseUploadElements();
  elements.title.value = draft.title;
  elements.cancel.hidden = false;
  elements.retry.hidden = false;
  elements.container.hidden = false;
  updateCourseUploadProgress(
    draft.offset * 100 / draft.fileSize,
    "Checking saved upload…",
  );
  showMessage(elements.message, "Select the same file, then choose Retry upload to continue.");
  try {
    const status = await requestJson(
      `/api/teacher/course-submission-upload/${encodeURIComponent(draft.uploadId)}`,
      { signal: AbortSignal.timeout(15000) },
    );
    if (status.complete) {
      clearCourseUploadDraft();
      elements.container.hidden = true;
      elements.cancel.hidden = true;
      elements.retry.hidden = true;
      await loadTeacherStudio();
      showMessage(elements.message, "Course content submitted for review");
      return;
    }
    draft.offset = status.nextOffset;
    courseUploadDraft = draft;
    updateCourseUploadProgress(
      status.nextOffset * 100 / draft.fileSize,
      "Upload paused · Choose Retry upload to resume",
    );
  } catch {
    updateCourseUploadProgress(
      draft.offset * 100 / draft.fileSize,
      "Upload paused · Choose Retry upload to resume",
    );
    showMessage(elements.message, "Your saved upload is available. Check your connection and retry.", true);
  }
}

function getCourseUploadFileType(file, config) {
  const extension = file.name.slice(file.name.lastIndexOf(".")).toLowerCase();
  const type = config.types.find((candidate) => candidate.extension === extension);
  if (!type || (file.type && file.type !== type.contentType)) return null;
  return type;
}

function showCourseSubmissionPreview(file) {
  const preview = document.querySelector("#course-submission-preview");
  if (courseUploadPreviewUrl) URL.revokeObjectURL(courseUploadPreviewUrl);
  courseUploadPreviewUrl = "";
  preview.replaceChildren();
  const config = file && /\.(jpg|jpeg|png|webp)$/i.test(file.name);
  if (!config) {
    preview.hidden = true;
    return;
  }
  courseUploadPreviewUrl = URL.createObjectURL(file);
  const image = node("img", "course-upload-preview-image");
  image.src = courseUploadPreviewUrl;
  image.alt = `Preview of ${document.querySelector("#course-submission-title").value.trim() || file.name}`;
  preview.append(image);
  preview.hidden = false;
}

async function createCourseUploadSession(active, type, durationSeconds) {
  const response = await requestJson("/api/teacher/course-submission-upload", {
    method: "POST",
    body: JSON.stringify({
      programmeId: active.programmeId,
      title: active.title,
      filename: active.file.name,
      contentType: type.contentType,
      fileSize: active.file.size,
      durationSeconds,
    }),
    signal: AbortSignal.timeout(15000),
  });
  active.uploadId = response.uploadId;
  active.offset = response.nextOffset;
  persistCourseUploadDraft(active);
}

function sendCourseUploadChunk(active, start, end, total) {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    active.xhr = xhr;
    xhr.open("PATCH", `/api/teacher/course-submission-upload/${encodeURIComponent(active.uploadId)}`);
    xhr.withCredentials = true;
    xhr.timeout = 120000;
    xhr.setRequestHeader("Content-Type", "application/octet-stream");
    xhr.setRequestHeader("Content-Range", `bytes ${start}-${end - 1}/${total}`);
    xhr.upload.onprogress = (event) => {
      if (!event.lengthComputable) return;
      const percent = Math.floor(((start + event.loaded) / total) * 100);
      updateCourseUploadProgress(
        Math.min(percent, 99),
        percent >= 100 ? "Finishing upload…" : `Uploading ${percent}%`,
      );
    };
    xhr.onload = () => {
      active.xhr = null;
      let payload = {};
      try {
        const parsed = JSON.parse(xhr.responseText);
        if (parsed && typeof parsed === "object") payload = parsed;
      } catch {
        reject(Object.assign(new Error("The upload could not be completed. Please retry."), { status: xhr.status }));
        return;
      }
      if (xhr.status < 200 || xhr.status >= 300) {
        reject(Object.assign(
          new Error(payload.error || "The upload could not be completed. Please retry."),
          { status: xhr.status, nextOffset: payload.nextOffset },
        ));
        return;
      }
      resolve(payload);
    };
    xhr.onerror = () => {
      active.xhr = null;
      reject(Object.assign(new Error("Connection lost. Retry the upload when you are back online."), { status: 0 }));
    };
    xhr.ontimeout = () => {
      active.xhr = null;
      reject(Object.assign(new Error("The upload timed out. Check your connection and retry."), { status: 0 }));
    };
    xhr.onabort = () => {
      active.xhr = null;
      reject(Object.assign(new Error("Upload cancelled."), { status: 0 }));
    };
    xhr.send(active.file.slice(start, end));
  });
}

function waitForCourseUploadRetry(active, delay) {
  return new Promise((resolve) => {
    active.retryResolve = resolve;
    active.retryTimer = window.setTimeout(() => {
      active.retryTimer = null;
      active.retryResolve = null;
      resolve();
    }, delay);
  });
}

function isRetryableCourseUploadError(error) {
  return !error.status || [408, 429, 502, 503, 504].includes(error.status);
}

async function sendCourseUploadChunkWithRetry(active, start, end, total) {
  const retryDelays = [1000, 2000, 4000, 8000];
  for (let attempt = 0; ; attempt += 1) {
    try {
      return await sendCourseUploadChunk(active, start, end, total);
    } catch (error) {
      if (error.status === 409 && Number.isSafeInteger(error.nextOffset) &&
          error.nextOffset > start && error.nextOffset <= total) {
        return { complete: false, nextOffset: error.nextOffset };
      }
      if (active.cancelled || !isRetryableCourseUploadError(error) ||
          attempt >= retryDelays.length) {
        throw error;
      }
      updateCourseUploadProgress(
        active.offset * 100 / total,
        "Connection is slow, retrying…",
      );
      await waitForCourseUploadRetry(active, retryDelays[attempt]);
      if (active.cancelled) throw error;
    }
  }
}

async function runTeacherCourseUpload(active) {
  const elements = courseUploadElements();
  const retrying = Boolean(active.uploadId);
  setCourseUploadControls(active);
  updateCourseUploadProgress(
    active.offset * 100 / active.file.size,
    retrying ? "Checking saved progress…" : "Preparing upload…",
  );
  try {
    const config = await requestJson("/api/teacher/course-submission-upload", {
      signal: AbortSignal.timeout(15000),
    });
    if (active.cancelled) return;
    const type = getCourseUploadFileType(active.file, config);
    if (!type) {
      throw Object.assign(new Error("Choose a supported file with a matching file type."), { status: 400 });
    }
    if (active.file.size > config.limits[type.kind]) {
      const label = type.kind === "video" ? "Videos" : type.kind === "image" ? "Images" : "Documents";
      throw Object.assign(
        new Error(`This file is too large. ${label} can be up to ${Math.round(config.limits[type.kind] / 1024 / 1024)} MB.`),
        { status: 400 },
      );
    }
    let durationSeconds = null;
    if (type.kind === "video") {
      updateCourseUploadProgress(0, "Checking video…");
      try {
        durationSeconds = await readCourseVideoDuration(active.file);
      } catch (error) {
        error.status = 400;
        throw error;
      }
      if (active.cancelled) return;
    }
    if (retrying) {
      try {
        const status = await requestJson(
          `/api/teacher/course-submission-upload/${encodeURIComponent(active.uploadId)}`,
          { signal: AbortSignal.timeout(15000) },
        );
        if (active.cancelled) return;
        if (status.complete) {
          await finishTeacherCourseUpload(active);
          return;
        }
        active.offset = status.nextOffset;
        persistCourseUploadDraft(active);
      } catch (error) {
        if (!/This upload is no longer available/.test(error.message)) throw error;
        throw Object.assign(
          new Error("This saved upload has expired. Select the file and submit again."),
          { status: 404 },
        );
      }
    }
    if (!active.uploadId) await createCourseUploadSession(active, type, durationSeconds);
    if (active.cancelled) return;
    setCourseUploadControls(active);
    const chunkBytes = config.browserChunkBytes;
    while (active.offset < active.file.size) {
      if (active.cancelled) return;
      const start = active.offset;
      const end = Math.min(start + chunkBytes, active.file.size);
      const response = await sendCourseUploadChunkWithRetry(active, start, end, active.file.size);
      active.offset = response.nextOffset;
      persistCourseUploadDraft(active);
      if (response.complete) {
        await finishTeacherCourseUpload(active);
        return;
      }
    }
    throw new Error("The upload could not be confirmed. Retry the upload.");
  } catch (error) {
    if (active.cancelled) return;
    const expired = error.status === 404;
    const retryable = !expired && (isRetryableCourseUploadError(error) || error.status === 409);
    if (retryable) {
      setCourseUploadControls(active, true);
    } else {
      activeCourseUpload = null;
      if (expired) clearCourseUploadDraft();
      setCourseUploadControls(null);
      elements.container.hidden = true;
    }
    showMessage(
      elements.message,
      expired
        ? error.message
        : retryable
          ? "The connection is unstable. Your progress is saved; retry when you are ready."
          : error.message || "The upload could not be completed. Please retry.",
      true,
    );
    if (retryable) {
      updateCourseUploadProgress(
        active.offset * 100 / active.file.size,
        "Upload paused · Retry when ready",
      );
    }
  }
}

async function finishTeacherCourseUpload(active) {
  const elements = courseUploadElements();
  updateCourseUploadProgress(100, "Upload complete · 100%");
  elements.cancel.hidden = true;
  elements.retry.hidden = true;
  elements.title.disabled = false;
  elements.file.disabled = false;
  elements.submit.disabled = false;
  activeCourseUpload = null;
  clearCourseUploadDraft();
  elements.form.reset();
  showCourseSubmissionPreview(null);
  await loadTeacherStudio();
  showMessage(elements.message, "Course content submitted for review");
}

async function cancelTeacherCourseUpload() {
  const active = activeCourseUpload;
  const draft = courseUploadDraft || readCourseUploadDraft();
  if (!active && !draft) return;
  if (active) {
    active.cancelled = true;
    active.xhr?.abort();
    if (active.retryTimer) {
      window.clearTimeout(active.retryTimer);
      active.retryTimer = null;
    }
    const resolveRetry = active.retryResolve;
    active.retryResolve = null;
    resolveRetry?.();
  }
  try {
    const uploadId = active?.uploadId || draft?.uploadId;
    if (uploadId) {
      await requestJson(`/api/teacher/course-submission-upload/${encodeURIComponent(uploadId)}`, {
        method: "DELETE",
        body: JSON.stringify({}),
        signal: AbortSignal.timeout(15000),
      });
    }
    activeCourseUpload = null;
    clearCourseUploadDraft();
    const elements = courseUploadElements();
    elements.form.elements.title.disabled = false;
    elements.form.elements.file.disabled = false;
    elements.submit.disabled = false;
    elements.container.hidden = true;
    elements.retry.hidden = true;
    elements.cancel.hidden = true;
    showMessage(elements.message, "Upload cancelled.");
  } catch (error) {
    if (active) active.cancelled = false;
    if (active) setCourseUploadControls(active, true);
    showMessage(courseUploadElements().message, error.message, true);
  }
}

async function retryTeacherCourseUpload() {
  if (activeCourseUpload) {
    await runTeacherCourseUpload(activeCourseUpload);
    return;
  }
  const draft = courseUploadDraft || readCourseUploadDraft();
  if (!draft) return;
  const elements = courseUploadElements();
  const file = elements.file.files?.[0];
  if (!file) {
    showMessage(elements.message, "Select the same file to resume your saved upload.");
    elements.file.click();
    return;
  }
  if (!courseUploadDraftMatchesFile(draft, file)) {
    showMessage(elements.message, "Choose the same file used for the paused upload, or cancel it first.", true);
    return;
  }
  const active = {
    file,
    programmeId: draft.programmeId,
    title: draft.title,
    uploadId: draft.uploadId,
    offset: draft.offset,
    xhr: null,
    cancelled: false,
    retryTimer: null,
    retryResolve: null,
  };
  activeCourseUpload = active;
  await runTeacherCourseUpload(active);
}

function readCourseVideoDuration(file) {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const video = document.createElement("video");
    const timeout = window.setTimeout(
      () => finish(new Error("The video check timed out. Check the file and try again.")),
      15000,
    );
    const finish = (error, duration) => {
      window.clearTimeout(timeout);
      URL.revokeObjectURL(objectUrl);
      video.removeAttribute("src");
      if (error) reject(error);
      else resolve(duration);
    };
    video.preload = "metadata";
    video.onloadedmetadata = () => {
      const duration = Math.ceil(video.duration);
      if (!Number.isFinite(duration) || duration < 1 || duration > 86400) {
        finish(new Error("Choose a video between 1 second and 24 hours long."));
        return;
      }
      finish(null, duration);
    };
    video.onerror = () => finish(new Error("The video duration could not be read. Check the file and try again."));
    video.src = objectUrl;
  });
}

async function submitTeacherMaterial(event) {
  event.preventDefault();
  const form = event.currentTarget;
  if (!form.reportValidity()) return;
  const file = document.querySelector("#material-file").files?.[0];
  if (!file) return;
  const button = form.querySelector('button[type="submit"]');
  const message = document.querySelector("#teacher-material-message");
  button.disabled = true;
  showMessage(message, "Uploading private learning material…");
  const data = new FormData();
  data.set("title", document.querySelector("#material-title").value);
  data.set("description", document.querySelector("#material-description").value);
  data.set("programmeId", document.querySelector("#material-course").value);
  data.set("file", file);
  try {
    await requestJson("/api/teacher/materials", { method: "POST", body: data });
    form.reset();
    await loadTeacherStudio();
    showMessage(message, "Material submitted. The administrator will choose its module and weekly block before approval.");
  } catch (error) {
    showMessage(message, error.message, true);
  } finally {
    button.disabled = false;
  }
}

async function saveTeacherProfile(event) {
  event.preventDefault();
  const button = teacherProfileForm.querySelector('button[type="submit"]');
  button.disabled = true;
  showMessage(document.querySelector("#teacher-profile-message"), "Saving profile…");
  try {
    let photoUrl = document.querySelector("#teacher-profile-photo-url").value;
    let photoUploaded = false;
    if (teacherProfilePhotoFile) {
      showMessage(document.querySelector("#teacher-profile-message"), "Uploading profile photo…");
      photoUrl = await uploadTeacherProfilePhoto(teacherProfilePhotoFile);
      photoUploaded = true;
      document.querySelector("#teacher-profile-photo-url").value = photoUrl;
      teacherProfilePhotoFile = null;
      document.querySelector("#teacher-profile-photo").value = "";
      setTeacherProfilePhotoPreview(photoUrl);
    }
    const profileFields = {
      title: document.querySelector("#teacher-profile-title").value,
      biography: document.querySelector("#teacher-profile-biography").value,
      qualifications: document.querySelector("#teacher-profile-qualifications").value,
    };
    if (!photoUploaded) profileFields.photoUrl = photoUrl;
    const profile = await requestJson("/api/teacher/profile", {
      method: "PATCH",
      body: JSON.stringify(profileFields),
    });
    document.querySelector("#teacher-profile-photo-url").value = profile.photoUrl || photoUrl;
    setTeacherProfilePhotoPreview(profile.photoUrl || photoUrl);
    showMessage(
      document.querySelector("#teacher-profile-status"),
      profile.isVisible
        ? "Your profile is currently visible to learners. Updates do not change administrator visibility."
        : "Your profile is private until an administrator publishes it.",
    );
    showMessage(document.querySelector("#teacher-profile-message"), "Profile saved.");
  } catch (error) {
    showMessage(document.querySelector("#teacher-profile-message"), error.message, true);
  } finally {
    button.disabled = false;
  }
}

function setTeacherProfilePhotoPreview(source) {
  const preview = document.querySelector("#teacher-profile-photo-preview");
  if (teacherProfilePhotoPreviewUrl) {
    URL.revokeObjectURL(teacherProfilePhotoPreviewUrl);
    teacherProfilePhotoPreviewUrl = "";
  }
  if (!source) {
    preview.removeAttribute("src");
    preview.hidden = true;
    return;
  }
  preview.src = source;
  preview.hidden = false;
}

async function uploadTeacherProfilePhoto(file) {
  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type) ||
      file.size <= 0 || file.size > 5 * 1024 * 1024) {
    throw new Error("Choose a JPG, PNG or WebP profile photo no larger than 5 MB.");
  }
  const formData = new FormData();
  formData.append("file", file);
  const response = await fetch("/api/teacher/profile-photo", {
    method: "POST",
    credentials: "same-origin",
    body: formData,
  });
  let result = {};
  try {
    result = await response.json();
  } catch {
    throw new Error("The profile photo could not be uploaded.");
  }
  if (!response.ok) throw new Error(result.error || "The profile photo could not be uploaded.");
  if (typeof result.photoUrl !== "string") throw new Error("The profile photo could not be uploaded.");
  return result.photoUrl;
}

function handleTeacherProfilePhotoChange(event) {
  const file = event.currentTarget.files?.[0];
  if (!file) return;
  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type) ||
      file.size <= 0 || file.size > 5 * 1024 * 1024) {
    event.currentTarget.value = "";
    teacherProfilePhotoFile = null;
    showMessage(document.querySelector("#teacher-profile-message"),
      "Choose a JPG, PNG or WebP profile photo no larger than 5 MB.", true);
    return;
  }
  teacherProfilePhotoFile = file;
  if (teacherProfilePhotoPreviewUrl) URL.revokeObjectURL(teacherProfilePhotoPreviewUrl);
  teacherProfilePhotoPreviewUrl = URL.createObjectURL(file);
  document.querySelector("#teacher-profile-photo-preview").src = teacherProfilePhotoPreviewUrl;
  document.querySelector("#teacher-profile-photo-preview").hidden = false;
  showMessage(document.querySelector("#teacher-profile-message"), "Photo selected. Save your profile to upload it.");
}

async function cancelTeacherClass(liveClass) {
  if (!(await window.tgfDialogs.confirm(`Cancel ${liveClass.title}?`))) return;
  try {
    await requestJson(`/api/teacher/classes/${encodeURIComponent(liveClass.id)}`, {
      method: "PATCH",
      body: JSON.stringify({ isActive: false }),
    });
    await loadTeacherStudio();
  } catch (error) {
    showMessage(document.querySelector("#teacher-class-message"), error.message, true);
  }
}

async function openTeacherClass(liveClass) {
  try {
    const result = await requestJson(`/api/live-classes/${encodeURIComponent(liveClass.id)}`);
    teacherDashboard.hidden = true;
    teacherLiveRoom.hidden = false;
    document.querySelector("#teacher-live-title").textContent = liveClass.title;
    document.querySelector("#teacher-live-link").href = result.meetingUrl;
  } catch (error) {
    showMessage(document.querySelector("#teacher-class-message"), error.message, true);
  }
}

let activeBoardRefresh;
let activeBoardPoll;
let activeCanvasState;
const configuredCanvases = new WeakMap();

function canvasPoint(canvas, event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width)),
    y: Math.max(0, Math.min(1, (event.clientY - rect.top) / rect.height)),
  };
}

function drawBoard(canvas, strokes) {
  const context = canvas.getContext("2d");
  if (!context) return;
  const rect = canvas.getBoundingClientRect();
  const ratio = window.devicePixelRatio || 1;
  const width = Math.max(1, Math.round(rect.width * ratio));
  const height = Math.max(1, Math.round(rect.height * ratio));
  if (canvas.width !== width || canvas.height !== height) {
    canvas.width = width;
    canvas.height = height;
  }
  context.setTransform(ratio, 0, 0, ratio, 0, 0);
  context.clearRect(0, 0, rect.width, rect.height);
  context.lineCap = "round";
  context.lineJoin = "round";
  for (const stroke of strokes) {
    if (!stroke.points?.length) continue;
    context.strokeStyle = stroke.color;
    context.lineWidth = stroke.width;
    context.beginPath();
    context.moveTo(stroke.points[0].x * rect.width, stroke.points[0].y * rect.height);
    for (const point of stroke.points.slice(1)) {
      context.lineTo(point.x * rect.width, point.y * rect.height);
    }
    if (stroke.points.length === 1) {
      context.lineTo(stroke.points[0].x * rect.width + 0.1, stroke.points[0].y * rect.height + 0.1);
    }
    context.stroke();
  }
}

function configureCanvas(canvasId, editable) {
  const canvas = document.querySelector(`#${canvasId}`);
  if (!(canvas instanceof HTMLCanvasElement)) return;
  let state = configuredCanvases.get(canvas);
  if (!state) {
    state = { strokes: [], drawing: false, lastStrokeCount: 0, configured: false };
    configuredCanvases.set(canvas, state);
  }
  activeCanvasState = state;
  drawBoard(canvas, state.strokes);
  if (!editable || state.configured) return;
  state.configured = true;

  const finish = () => {
    state.drawing = false;
    if (state.strokes.length > state.lastStrokeCount) {
      state.lastStrokeCount = state.strokes.length;
      scheduleBoardSave();
    }
  };
  canvas.addEventListener("pointerdown", (event) => {
    event.preventDefault();
    state.drawing = true;
    canvas.setPointerCapture(event.pointerId);
    const color = document.querySelector("#board-color").value;
    const width = Number(document.querySelector("#board-width").value);
    state.strokes.push({ color, width, points: [canvasPoint(canvas, event)] });
    state.lastStrokeCount = state.strokes.length - 1;
    drawBoard(canvas, state.strokes);
  });
  canvas.addEventListener("pointermove", (event) => {
    if (!state.drawing) return;
    state.strokes[state.strokes.length - 1].points.push(canvasPoint(canvas, event));
    drawBoard(canvas, state.strokes);
  });
  canvas.addEventListener("pointerup", finish);
  canvas.addEventListener("pointercancel", finish);
  canvas.addEventListener("lostpointercapture", finish);
  window.addEventListener("resize", () => drawBoard(canvas, state.strokes));
}

async function loadBoard(moduleId, canvasId) {
  const result = await requestJson(`/api/modules/${encodeURIComponent(moduleId)}/board`);
  const canvas = document.querySelector(`#${canvasId}`);
  const state = activeCanvasState;
  if (state && canvas) {
    state.strokes = result.strokes;
    state.lastStrokeCount = result.strokes.length;
    drawBoard(canvas, state.strokes);
  }
}

function startBoardRefresh(moduleId, canvasId) {
  stopBoardRefresh();
  activeBoardRefresh = moduleId;
  activeBoardPoll = window.setInterval(async () => {
    if (activeBoardRefresh !== moduleId) return;
    try {
      const result = await requestJson(`/api/modules/${encodeURIComponent(moduleId)}/board`);
      const canvas = document.querySelector(`#${canvasId}`);
      if (canvas && activeCanvasState) {
        activeCanvasState.strokes = result.strokes;
        activeCanvasState.lastStrokeCount = result.strokes.length;
        drawBoard(canvas, result.strokes);
      }
    } catch (error) {
      showMessage(document.querySelector("#module-message"), error.message, true);
      stopBoardRefresh();
    }
  }, 5000);
}

function stopBoardRefresh() {
  if (activeBoardPoll) window.clearInterval(activeBoardPoll);
  activeBoardRefresh = undefined;
  activeBoardPoll = undefined;
}

let boardSaveTimer;
function scheduleBoardSave() {
  if (!teacherRoom || teacherRoom.hidden) return;
  window.clearTimeout(boardSaveTimer);
  boardSaveTimer = window.setTimeout(() => void saveTeacherBoard(), 800);
}

async function saveTeacherBoard() {
  if (!activeCanvasState || !teacherRoom || teacherRoom.hidden) return;
  const button = document.querySelector("#board-save");
  button.disabled = true;
  showMessage(document.querySelector("#board-message"), "Saving shared whiteboard…");
  try {
    await requestJson(`/api/modules/${encodeURIComponent(teacherRoom.dataset.moduleId)}/board`, {
      method: "PUT",
      body: JSON.stringify({ strokes: activeCanvasState.strokes }),
    });
    showMessage(document.querySelector("#board-message"), "Whiteboard saved and shared with your learners.");
  } catch (error) {
    showMessage(document.querySelector("#board-message"), error.message, true);
  } finally {
    button.disabled = false;
  }
}

async function openTeacherBoard(module) {
  stopBoardRefresh();
  teacherDashboard.hidden = true;
  teacherRoom.hidden = false;
  teacherRoom.dataset.moduleId = module.id;
  document.querySelector("#teacher-room-title").textContent =
    `${module.programmeTitle} · Module ${module.position}: ${module.title}`;
  configureCanvas("teacher-board-canvas", true);
  try {
    await loadBoard(module.id, "teacher-board-canvas");
    showMessage(document.querySelector("#board-message"), "Teacher whiteboard ready.");
  } catch (error) {
    showMessage(document.querySelector("#board-message"), error.message, true);
  }
}

async function showClassroom(account, isRefresh = false) {
  if (paths) {
    paths.loginPanel.hidden = true;
    paths.dashboard.hidden = isStudentPage;
  }
  classroomSignOut.hidden = false;
  if (account.isFrozen) {
    paths.loginPanel.hidden = false;
    paths.dashboard.hidden = true;
    if (isStudentPage) {
      studentEnrollmentPanel.hidden = true;
      studentPendingPanel.hidden = true;
      studentAccountStatusMessage.hidden = false;
      studentAccountStatusMessage.textContent = account.freezeReason
        ? `Your account has been suspended. Reason: ${account.freezeReason}`
        : "Your account has been suspended. Contact the TGFVP administrator for details.";
      studentLoginPanel.querySelector(".admin-intro").textContent =
        "Your account is suspended and dashboard access is paused.";
      document.querySelector("#student-login-form").hidden = true;
      document.querySelector("#student-register-form").hidden = true;
    } else if (isTeacherPage) {
      document.querySelector("#teacher-login-form").hidden = true;
      document.querySelector("#teacher-register-form").hidden = true;
      const teacherAccountStatusMessage = document.querySelector("#teacher-account-status-message");
      teacherAccountStatusMessage.hidden = false;
      teacherAccountStatusMessage.textContent = account.freezeReason
        ? `Your account has been suspended. Reason: ${account.freezeReason}`
        : "Your account has been suspended. Contact the TGFVP administrator for details.";
    }
    return;
  }
  if (isStudentPage) {
    if (studentPaymentProof.dataset.initialized !== "true") {
      studentPaymentProof.dataset.initialized = "true";
      studentPaymentProof.addEventListener("change", () => void submitStudentPaymentProof());
    }
    if (account.role !== "learner") {
      showClassroomLogin("This page is for student accounts. Use your team portal for staff access.", true);
      return;
    }
    if (account.accountStatus !== "active") {
      const loginForm = document.querySelector("#student-login-form");
      const registerForm = document.querySelector("#student-register-form");
      const intro = studentLoginPanel.querySelector(".admin-intro");
      studentLoginPanel.hidden = true;
      studentDashboard.hidden = false;
      studentEnrollmentPanel.hidden = true;
      studentPendingPanel.hidden = true;
      studentAccountStatusMessage.hidden = true;
      loginForm.hidden = true;
      classroomSignOut.hidden = false;
      const banner = document.querySelector("#student-account-approval-banner");
      const bannerTitle = document.querySelector("#student-account-approval-title");
      const bannerDetails = document.querySelector("#student-account-approval-details");
      if (banner) banner.hidden = false;
      if (account.accountStatus === "rejected") {
        if (bannerTitle) bannerTitle.textContent = "Registration not approved";
        if (bannerDetails) bannerDetails.textContent = account.rejectionReason
          ? `Reason: ${account.rejectionReason} Contact support if you need help.`
          : "Contact support if you need help.";
      } else {
        if (bannerTitle) bannerTitle.textContent = "Account awaiting approval";
        if (bannerDetails) bannerDetails.textContent = "The dashboard is visible but locked until an administrator approves your account.";
      }
      lockDashboardActions(studentDashboard);
      return;
    }
    studentAccountStatusMessage.hidden = true;
    document.querySelector("#student-account-approval-banner").hidden = true;
    unlockDashboardActions(studentDashboard);
    document.querySelector("#student-login-form").hidden = false;
    document.querySelector("#student-register-form").hidden = false;
    document.querySelector("#student-display-name").textContent = account.fullName;
    if (!isRefresh) window.dispatchEvent(new Event("tgf-account-authenticated"));
    await loadStudentCourses();
  } else if (isTeacherPage) {
    if (account.role !== "teacher" && account.role !== "administrator") {
      showClassroomLogin("This page is for teacher accounts. Use your student learning space for learner access.", true);
      return;
    }
    document.querySelector("#teacher-display-name").textContent = account.fullName;
    teacherAccountRole = account.role;
    teacherAccountId = account.id;
    document.querySelector("#teacher-admin-link").hidden = account.role !== "administrator";
    if (account.accountStatus !== "active" && account.role !== "administrator") {
      paths.loginPanel.hidden = true;
      teacherDashboard.hidden = false;
      classroomSignOut.hidden = false;
      const banner = document.querySelector("#teacher-account-approval-banner");
      const bannerTitle = document.querySelector("#teacher-account-approval-title");
      const bannerDetails = document.querySelector("#teacher-account-approval-details");
      if (banner) banner.hidden = false;
      if (account.accountStatus === "rejected") {
        if (bannerTitle) bannerTitle.textContent = "Registration not approved";
        if (bannerDetails) bannerDetails.textContent = account.rejectionReason
          ? `Reason: ${account.rejectionReason} Contact support if you need help.`
          : "Contact support if you need help.";
      } else {
        if (bannerTitle) bannerTitle.textContent = "Account awaiting approval";
        if (bannerDetails) bannerDetails.textContent = "Your teacher dashboard is visible but locked until an administrator approves your account.";
      }
      lockDashboardActions(teacherDashboard);
      return;
    }
    document.querySelector("#teacher-account-approval-banner").hidden = true;
    unlockDashboardActions(teacherDashboard);
    if (account.role !== "administrator" && !isRefresh) {
      window.dispatchEvent(new Event("tgf-account-authenticated"));
    }
    await loadTeacherStudio();
    if (account.role === "teacher") {
      await loadTeacherSalaryPayments();
      if (!teacherSalaryRefreshTimer) {
        teacherSalaryRefreshTimer = window.setInterval(() => {
          if (teacherAccountRole === "teacher" &&
              document.querySelector("#teacher-salary") &&
              !document.querySelector("#teacher-salary").hidden &&
              document.visibilityState === "visible") {
            void loadTeacherSalaryPayments();
          }
        }, 15000);
      }
    }
    if (account.role === "teacher") await restoreCourseUploadDraft();
  }
}

async function loadClassroomSession() {
  try {
    const account = await requestJson(paths.session);
    if (account.isFrozen) {
      await showClassroom(account);
      return;
    }
    if (account.mustChangePassword) {
      showClassroomLogin("Please update your temporary password in the team portal before opening your classroom.", true);
      return;
    }
    await showClassroom(account);
  } catch {
    showClassroomLogin();
  }
}

async function refreshAccountStatus() {
  if (!paths) return;
  if (isStudentPage && !studentLessonPanel.hidden) {
    void refreshStudentLessonProgress();
    return;
  }
  try {
    const account = await requestJson(paths.session);
    await showClassroom(account, true);
  } catch {
    const message = isStudentPage ? studentCourseRefreshMessage : teacherCourseRefreshMessage;
    showMessage(message, "Your dashboard could not be refreshed. Use a refresh button to try again.", true);
  }
}

window.addEventListener("tgf:collaboration-event", (event) => {
  const type = event.detail?.type;
  if (type === "mobile-money-updated" && isStudentPage && !studentDashboard.hidden) {
    void loadStudentMobileMoneyAccounts();
  }
  if (type === "student-payment-updated" && isStudentPage && !studentDashboard.hidden) {
    void refreshStudentPaymentStatus();
  }
  if (type === "notification" && isTeacherPage && teacherAccountRole === "teacher" &&
      !document.querySelector("#teacher-salary")?.hidden) {
    void loadTeacherSalaryPayments();
  }
});

window.addEventListener("tgf:refresh-after-idle", () => {
  const dashboardVisible = isStudentPage
    ? !studentDashboard.hidden || !studentEnrollmentPanel.hidden || !studentPendingPanel.hidden
    : isTeacherPage && !teacherDashboard.hidden;
  if (paths && dashboardVisible) void refreshAccountStatus();
});

if (paths) {
  paths.loginForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (!paths.loginForm.reportValidity()) return;
    const form = paths.loginForm;
    const button = form.querySelector("button[type=submit]");
    button.disabled = true;
    showMessage(paths.loginMessage, "");
    try {
      await requestJson(paths.login, {
        method: "POST",
        body: JSON.stringify({
          email: form.elements.email.value.trim(),
          password: form.elements.password.value,
        }),
      });
      form.reset();
      await loadClassroomSession();
    } catch (error) {
      showMessage(paths.loginMessage, error.message, true);
    } finally {
      button.disabled = false;
    }
  });
}

const registerForm = document.querySelector("#student-register-form");
if (registerForm) {
  registerForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (!registerForm.reportValidity()) return;
    const button = registerForm.querySelector("button[type=submit]");
    button.disabled = true;
    const message = document.querySelector("#student-register-message");
    showMessage(message, "");
    try {
      await requestJson("/api/register", {
        method: "POST",
        body: JSON.stringify({
          fullName: registerForm.elements.fullName.value.trim(),
          gender: registerForm.elements.gender.value,
          email: registerForm.elements.email.value.trim(),
          whatsappNumber: registerForm.elements.whatsappNumber.value.trim(),
          password: registerForm.elements.password.value,
        }),
      });
      registerForm.reset();
      await loadClassroomSession();
    } catch (error) {
      showMessage(message, error.message, true);
    } finally {
      button.disabled = false;
    }
  });
}

const teacherRegisterForm = document.querySelector("#teacher-register-form");
if (teacherRegisterForm) {
  teacherRegisterForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (!teacherRegisterForm.reportValidity()) return;
    const button = teacherRegisterForm.querySelector("button[type=submit]");
    button.disabled = true;
    const message = document.querySelector("#teacher-register-message");
    showMessage(message, "");
    try {
      await requestJson("/api/register/teacher", {
        method: "POST",
        body: JSON.stringify({
          fullName: teacherRegisterForm.elements.fullName.value.trim(),
          email: teacherRegisterForm.elements.email.value.trim(),
          whatsappNumber: teacherRegisterForm.elements.whatsappNumber.value.trim(),
          password: teacherRegisterForm.elements.password.value,
        }),
      });
      teacherRegisterForm.reset();
      await loadClassroomSession();
    } catch (error) {
      showMessage(message, error.message, true);
    } finally {
      button.disabled = false;
    }
  });
}

if (isStudentPage) {
  document.querySelector("#complete-module").addEventListener("click", completeStudentModule);
  document.querySelector("#student-module-weeks").addEventListener("submit", (event) => {
    if (event.target.id === "student-capstone-form") void submitStudentCapstone(event);
    if (event.target.matches(".daily-answer-form")) void submitStudentDailyAnswer(event);
  });
  document.querySelector("#close-student-lesson").addEventListener("click", () => {
    stopBoardRefresh();
    studentLessonPanel.hidden = true;
    studentDashboard.hidden = false;
    void loadStudentCourses();
  });
  document.querySelector("#close-live-room").addEventListener("click", () => {
    stopBoardRefresh();
    stopStudentPresence();
    studentLiveRoom.hidden = true;
    studentDashboard.hidden = false;
  });
  document.querySelector("#student-refresh-enrollments").addEventListener("click", () => {
    void loadStudentCourses();
  });
  studentRetryEnrollments?.addEventListener("click", () => void loadStudentCourses());
  document.querySelector("#student-refresh-course").addEventListener("click", () => {
    void loadStudentCourses();
  });
  document.querySelector("#student-refresh-payments").addEventListener("click", () => {
    void refreshStudentPaymentStatus();
    void loadStudentMobileMoneyAccounts();
  });
  const refreshVisibleStudentFees = () => {
    if (studentDashboard.hidden || document.visibilityState !== "visible" ||
        document.querySelector("#student-fees")?.hidden) return;
    void refreshStudentPaymentStatus();
    void loadStudentMobileMoneyAccounts();
  };
  window.addEventListener("focus", refreshVisibleStudentFees);
  document.addEventListener("visibilitychange", refreshVisibleStudentFees);
  window.setInterval(refreshVisibleStudentFees, 15000);
  document.querySelector("[data-student-progress-refresh]")?.addEventListener("click", () => {
    void refreshStudentLearningProgress();
  });
  document.querySelector('a[href="#student-attendance"]')?.addEventListener("click", () => {
    if (!studentDashboard.hidden) void refreshStudentLearningProgress();
  });
}

const studentLiveRoom = document.querySelector("#live-room");
if (isTeacherPage) {
  document.querySelector("#teacher-salary-refresh").addEventListener("click", () => {
    void loadTeacherSalaryPayments();
  });
  const refreshVisibleTeacherSalary = () => {
    if (teacherAccountRole === "teacher" &&
        !document.querySelector("#teacher-salary")?.hidden &&
        document.visibilityState === "visible") void loadTeacherSalaryPayments();
  };
  window.addEventListener("focus", refreshVisibleTeacherSalary);
  document.addEventListener("visibilitychange", refreshVisibleTeacherSalary);
  document.querySelector("#teacher-refresh-course-data").addEventListener("click", () => {
    void refreshTeacherAssignments(true);
  });
  document.querySelector("#teacher-refresh-daily-answers").addEventListener("click", () => {
    void refreshTeacherDailyAnswers();
  });
  window.addEventListener("tgf:teacher-course-local-change", (event) => {
    if (teacherAccountRole === "teacher" && event.detail?.programmeId &&
        event.detail.programmeId !== selectedTeacherProgrammeId) {
      void selectTeacherProgramme(event.detail.programmeId);
    }
  });
  teacherProfileForm.addEventListener("submit", saveTeacherProfile);
  document.querySelector("#teacher-profile-photo").addEventListener("change", handleTeacherProfilePhotoChange);
  document.querySelector("#teacher-material-form").addEventListener("submit", submitTeacherMaterial);
  const courseSubmissionForm = document.querySelector("#teacher-course-submission-form");
  courseSubmissionForm.addEventListener("submit", submitTeacherCourseContent);
  courseSubmissionForm.elements.file.addEventListener("change", (event) => {
    const file = event.currentTarget.files?.[0] || null;
    showCourseSubmissionPreview(file);
    const draft = courseUploadDraft || readCourseUploadDraft();
    if (draft && file) {
      showMessage(
        courseUploadElements().message,
        courseUploadDraftMatchesFile(draft, file)
          ? "Saved progress found. Choose Retry upload to continue."
          : "Choose the same file used for the paused upload, or cancel it first.",
        !courseUploadDraftMatchesFile(draft, file),
      );
    }
  });
  document.querySelector("#course-submission-cancel").addEventListener("click", () => {
    void cancelTeacherCourseUpload();
  });
  document.querySelector("#course-submission-retry").addEventListener("click", () => {
    void retryTeacherCourseUpload();
  });
  document.querySelector("#board-save").addEventListener("click", () => void saveTeacherBoard());
  document.querySelector("#board-undo").addEventListener("click", () => {
    if (!activeCanvasState) return;
    activeCanvasState.strokes.pop();
    drawBoard(document.querySelector("#teacher-board-canvas"), activeCanvasState.strokes);
    void saveTeacherBoard();
  });
  document.querySelector("#board-clear").addEventListener("click", async () => {
    if (!(await window.tgfDialogs.confirm("Clear and save the shared classroom whiteboard?"))) return;
    activeCanvasState.strokes = [];
    drawBoard(document.querySelector("#teacher-board-canvas"), []);
    void saveTeacherBoard();
  });
  document.querySelector("#close-teacher-room").addEventListener("click", () => {
    teacherRoom.hidden = true;
    teacherDashboard.hidden = false;
    activeCanvasState = undefined;
  });
  document.querySelector("#close-teacher-live").addEventListener("click", () => {
    teacherLiveRoom.hidden = true;
    teacherDashboard.hidden = false;
  });
}

classroomSignOut.addEventListener("click", async () => {
  classroomSignOut.disabled = true;
  stopBoardRefresh();
  stopStudentPresence();
  clearPaymentProofError();
  try {
    await requestJson("/api/auth/logout", { method: "POST", body: JSON.stringify({}) });
    showClassroomLogin();
  } catch (error) {
    showMessage(
      document.querySelector(isStudentPage ? "#student-course-message" : "#teacher-class-message"),
      error.message,
      true,
    );
  } finally {
    classroomSignOut.disabled = false;
  }
});

void loadClassroomSession();
