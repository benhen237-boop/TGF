const loginPanel = document.querySelector("#login-panel");
const dashboardPanel = document.querySelector("#dashboard-panel");
const loginForm = document.querySelector("#login-form");
const loginMessage = document.querySelector("#login-message");
const dashboardMessage = document.querySelector("#dashboard-message");
const adminShell = document.querySelector(".admin-page");
const adminThemeToggle = document.querySelector("#admin-theme-toggle");
const credentialEmail = document.querySelector("#credential-email");
const credentialLoginLink = document.querySelector("#credential-login-link");
const credentialPasswordHint = document.querySelector("#credential-password-hint");
const credentialMessage = document.querySelector("#credential-message");
const locationList = document.querySelector("#admin-location-list");
const locationCount = document.querySelector("#location-count");
const editorPanel = document.querySelector("#editor-panel");
const editorHeading = document.querySelector("#editor-heading");
const locationForm = document.querySelector("#location-form");
const locationIdField = document.querySelector("#location-id");
const cityField = document.querySelector("#location-city");
const regionField = document.querySelector("#location-region");
const addressField = document.querySelector("#location-address");
const descriptionField = document.querySelector("#location-description");
const sortOrderField = document.querySelector("#location-sort-order");
const activeField = document.querySelector("#location-active");
const imageUrlField = document.querySelector("#location-image-url");
const photoField = document.querySelector("#location-photo");
const photoPreviewWrap = document.querySelector("#photo-preview-wrap");
const photoPreview = document.querySelector("#photo-preview");
const formMessage = document.querySelector("#form-message");
const saveButton = document.querySelector("#save-location");
const signOutButton = document.querySelector("#sign-out");
const userList = document.querySelector("#admin-user-list");
const userCount = document.querySelector("#account-count");
const accountMessage = document.querySelector("#account-message");
const credentialCard = document.querySelector("#account-credential");
const credentialName = document.querySelector("#credential-name");
const credentialPassword = document.querySelector("#credential-password");
const accountForm = document.querySelector("#account-form");
const accountFormMessage = document.querySelector("#account-form-message");
const teacherAccountForm = document.querySelector("#teacher-account-form");
const teacherAccountFormMessage = document.querySelector("#teacher-account-form-message");
const accountPasswordDialog = document.querySelector("#account-password-dialog");
const accountPasswordForm = document.querySelector("#account-password-form");
const accountPasswordInput = document.querySelector("#account-new-password");
const accountPasswordConfirmation = document.querySelector("#account-confirm-password");
const accountPasswordMessage = document.querySelector("#account-password-message");
const saveAccountPasswordButton = document.querySelector("#save-account-password");
const settingsForm = document.querySelector("#settings-form");
const settingsMessage = document.querySelector("#settings-message");
const flyerFile = document.querySelector("#flyer-file");
const flyerImageUrl = document.querySelector("#flyer-image-url");
const flyerPreview = document.querySelector("#flyer-preview");
const flyerPreviewWrap = document.querySelector("#flyer-preview-wrap");
const flyerHistoryList = document.querySelector("#flyer-history-list");
const flyerHistoryMessage = document.querySelector("#flyer-history-message");
const flyerDateField = document.querySelector("#flyer-date-text");
const flyerPreviewDate = document.querySelector("#flyer-preview-date");
const saveSettingsButton = document.querySelector("#save-settings");
const boardList = document.querySelector("#board-member-list");
const boardCount = document.querySelector("#board-count");
const boardMessage = document.querySelector("#board-message");
const boardForm = document.querySelector("#board-member-form");
const boardFormMessage = document.querySelector("#board-form-message");
const boardPhoto = document.querySelector("#board-member-photo");
const boardPhotoUrl = document.querySelector("#board-member-photo-url");
const boardPhotoPreview = document.querySelector("#board-photo-preview");
const boardPhotoPreviewWrap = document.querySelector("#board-photo-preview-wrap");
const courseList = document.querySelector("#course-admin-list");
const courseMessage = document.querySelector("#course-message");
const courseSubmissionList = document.querySelector("#course-submission-list");
const courseSubmissionsMessage = document.querySelector("#course-submissions-message");
const programmeForm = document.querySelector("#programme-form");
const moduleForm = document.querySelector("#module-form");
const moduleFormMessage = document.querySelector("#module-form-message");
const adminSidebarNav = document.querySelector("#admin-sidebar-nav");
const adminWorkspace = document.querySelector("#admin-workspace");
const enrollmentList = document.querySelector("#enrollment-request-list");
const enrollmentCount = document.querySelector("#enrollment-count");
const enrollmentNavCount = document.querySelector("#enrollment-nav-count");
const enrollmentMessage = document.querySelector("#enrollment-message");
const receiptViewerDialog = document.querySelector("#receipt-viewer-dialog");
const receiptViewerTitle = document.querySelector("#receipt-viewer-title");
const receiptViewerClose = document.querySelector("#receipt-viewer-close");
const receiptViewerNewTab = document.querySelector("#receipt-viewer-new-tab");
const receiptViewerContent = document.querySelector("#receipt-viewer-content");
const receiptViewerUnavailable = document.querySelector("#receipt-viewer-unavailable");
const receiptViewerRefresh = document.querySelector("#receipt-viewer-refresh");
const receiptImageTools = document.querySelector("#receipt-image-tools");
const receiptZoomOut = document.querySelector("#receipt-zoom-out");
const receiptZoomIn = document.querySelector("#receipt-zoom-in");
const receiptRotate = document.querySelector("#receipt-rotate");
const paymentsList = document.querySelector("#payment-management-list");
const paymentsMessage = document.querySelector("#payments-message");
const paymentStatusFilter = document.querySelector("#payment-status-filter");
const paymentSearch = document.querySelector("#payment-search");
const paymentReceiptList = document.querySelector("#payment-receipt-list");
const paymentReceiptCount = document.querySelector("#payment-receipt-count");
const paymentReceiptStatusFilter = document.querySelector("#payment-receipt-status-filter");
const paymentRecordCount = document.querySelector("#payment-record-count");
const paymentSelectAll = document.querySelector("#payment-select-all");
const paymentSelectionBar = document.querySelector("#payment-selection-bar");
const paymentSelectionCount = document.querySelector("#payment-selection-count");
const paymentDeleteDialog = document.querySelector("#payment-delete-dialog");
const paymentDeleteForm = document.querySelector("#payment-delete-form");
const paymentDeleteItems = document.querySelector("#payment-delete-items");
const mobileMoneyList = document.querySelector("#mobile-money-list");
const mobileMoneyMessage = document.querySelector("#mobile-money-message");
const mobileMoneyForm = document.querySelector("#mobile-money-form");
const mobileMoneyFormMessage = document.querySelector("#mobile-money-form-message");
const salaryTeacherList = document.querySelector("#teacher-salary-teacher-list");
const salaryDetail = document.querySelector("#teacher-salary-detail");
const salaryMessage = document.querySelector("#teacher-salary-message");
const rejectionReasonDialog = document.querySelector("#rejection-reason-dialog");
const rejectionReasonForm = document.querySelector("#rejection-reason-form");
const rejectionReasonTemplate = document.querySelector("#rejection-reason-template");
const rejectionReasonText = document.querySelector("#rejection-reason-text");
const rejectionReasonMessage = document.querySelector("#rejection-reason-message");
const materialsList = document.querySelector("#admin-material-list");
const materialsMessage = document.querySelector("#materials-message");
const materialsCount = document.querySelector("#materials-count");
const lessonRepairList = document.querySelector("#admin-lesson-repair-list");
const lessonRepairMessage = document.querySelector("#lesson-repair-message");
const refreshLessonRepairsButton = document.querySelector("#refresh-lesson-repairs");
const timetableList = document.querySelector("#admin-timetable-list");
const timetableMessage = document.querySelector("#timetable-message");
const timetableStatusFilter = document.querySelector("#timetable-status-filter");
const timetableSearch = document.querySelector("#timetable-search");
const timetableEditorDialog = document.querySelector("#timetable-editor-dialog");
const timetableEditorForm = document.querySelector("#timetable-editor-form");
const teacherProfileList = document.querySelector("#admin-teacher-profile-list");
const teacherProfilesMessage = document.querySelector("#teacher-profiles-message");
const attendanceList = document.querySelector("#admin-activity-list");
const attendanceMessage = document.querySelector("#attendance-message");
const attendanceCategoryFilter = document.querySelector("#attendance-category-filter");
const attendancePeriodFilter = document.querySelector("#attendance-period-filter");
const attendanceStatusFilter = document.querySelector("#attendance-status-filter");
const attendanceSearch = document.querySelector("#attendance-search");
const trashList = document.querySelector("#admin-trash-list");
const trashMessage = document.querySelector("#trash-message");
const emptyTrashButton = document.querySelector("#empty-trash");
const pendingAccountList = document.querySelector("#pending-accounts-list");
const pendingAccountCount = document.querySelector("#pending-accounts-count");
const pendingAccountNavCount = document.querySelector("#pending-accounts-nav-count");
const paymentNavCount = document.querySelector("#payment-nav-count");
const pendingAccountMessage = document.querySelector("#pending-accounts-message");
const rejectAccountDialog = document.querySelector("#reject-account-dialog");
const rejectAccountForm = document.querySelector("#reject-account-form");
const rejectAccountReason = document.querySelector("#reject-account-reason");
const rejectAccountMessage = document.querySelector("#reject-account-message");
const overviewMessage = document.querySelector("#overview-message");
const overviewTasks = document.querySelector("#overview-tasks");
const overviewActivity = document.querySelector("#overview-activity");
const recordingStatus = document.querySelector("#overview-recording-status");
const recordingDetails = document.querySelector("#overview-recording-details");
const overviewStats = {
  students: document.querySelector("#overview-student-count"),
  pendingAccounts: document.querySelector("#overview-pending-account-count"),
  programmes: document.querySelector("#overview-programme-count"),
  teamMembers: document.querySelector("#overview-team-count"),
  pendingEnrollments: document.querySelector("#overview-enrollment-count"),
  activeLocations: document.querySelector("#overview-location-count"),
};
let adminOverviewRequest = 0;
const studentList = document.querySelector("#admin-student-list");
const studentsMessage = document.querySelector("#students-message");
const studentSearch = document.querySelector("#student-search");
const studentStatusFilter = document.querySelector("#student-status-filter");
const studentProgrammeFilter = document.querySelector("#student-programme-filter");
const memberSearch = document.querySelector("#member-search");
const memberRoleFilter = document.querySelector("#member-role-filter");
const memberSubsidiaryFilter = document.querySelector("#member-subsidiary-filter");
const studentModuleControls = document.querySelector("#student-module-controls");
const studentModuleList = document.querySelector("#admin-student-module-list");
const studentModuleMessage = document.querySelector("#student-module-message");
let locations = [];
let users = [];
let adminStudents = [];
let boardMembers = [];
let programmes = [];
let modulesByProgramme = new Map();
let activeCourseTeachers = [];
let programmeTeacherAssignments = [];
let courseSubmissions = [];
let courseSubmissionLoadInFlight = false;
let courseGenerationInProgress = false;
let courseReviewListActive = false;
const courseGenerationJobIds = new Set();
let hierarchyGroups = [];
let pendingAccounts = [];
let learningMaterials = [];
let weeklyLessonRepairs = [];
let adminTimetables = [];
let adminTeacherProfiles = [];
let paymentRecords = [];
const paymentSelection = new Set();
let pendingPaymentDeletion = [];
let mobileMoneyAccounts = [];
let salaryTeachers = [];
let salaryPayments = [];
let selectedSalaryTeacherId = "";
let selectedSalaryPeriod = "";
const salaryFormDrafts = new Map();
let salaryRefreshTimer = 0;
const viewedPaymentEvidence = new Set();
let accountBeingRejected = null;
let finishRejectionReason = null;
let activeReceiptId = "";
let activeReceiptObjectUrl = "";
let receiptViewerRequest = 0;
let receiptImageZoom = 1;
let receiptImageRotation = 0;
let accountBeingPasswordUpdated = null;
let accountPasswordStatusTarget = accountMessage;
let credentialIsTemporary = true;
const roleOptions = [
  ["administrator", "Administrator"],
  ["executive", "Executive"],
  ["subsidiary_manager", "Subsidiary manager"],
  ["supervisor", "Supervisor"],
  ["operations", "Operations"],
  ["teacher", "Teacher"],
  ["learner", "Learner"],
];
const subsidiaryOptions = [
  ["central_administration", "Central administration"],
  ["best_rides", "BEST RIDES"],
  ["dehivas", "DEHIVAS"],
  ["tgf_supersales", "TGF Supersales"],
  ["tgfvp", "TGF Vocational Pathways"],
];
const adminThemeStorageKey = "tgf-admin-theme";

function applyAdminTheme(theme) {
  const isDark = theme === "dark";
  adminShell.classList.toggle("is-dark", isDark);
  adminThemeToggle.setAttribute("aria-pressed", String(isDark));
  adminThemeToggle.setAttribute("aria-label", `Switch to ${isDark ? "light" : "dark"} mode`);
  adminThemeToggle.title = `Switch to ${isDark ? "light" : "dark"} mode`;
}

let savedAdminTheme = "light";
try {
  savedAdminTheme = window.localStorage.getItem(adminThemeStorageKey) || "light";
} catch (error) {
  console.warn("The dashboard theme preference could not be loaded.", error);
}
applyAdminTheme(savedAdminTheme);

adminThemeToggle.addEventListener("click", () => {
  const nextTheme = adminShell.classList.contains("is-dark") ? "light" : "dark";
  applyAdminTheme(nextTheme);
  try {
    window.localStorage.setItem(adminThemeStorageKey, nextTheme);
  } catch (error) {
    console.warn("The dashboard theme preference could not be saved.", error);
  }
});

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
  let result;
  try {
    result = await response.json();
  } catch {
    throw new Error("The server returned an unreadable response. Please try again.");
  }
  if (!response.ok) throw new Error(result.error || "The request could not be completed.");
  return result;
}

function showLogin() {
  loginPanel.hidden = false;
  dashboardPanel.hidden = true;
  signOutButton.hidden = true;
}

function showDashboard() {
  loginPanel.hidden = true;
  dashboardPanel.hidden = false;
  signOutButton.hidden = false;
  const requestedView = new URLSearchParams(window.location.search).get("view");
  const requestedViewButton = [...adminSidebarNav.querySelectorAll("[data-admin-view]")]
    .find((button) => button.dataset.adminView === requestedView);
  if (requestedViewButton instanceof HTMLButtonElement) requestedViewButton.click();
  else setDashboardView("overview");
  window.dispatchEvent(new Event("tgf-account-authenticated"));
}

function setMessage(element, message, isError = false) {
  if (!element) return;
  element.textContent = message;
  element.classList.toggle("is-error", isError);
}

function setButtonLoading(button, loading, label = "") {
  if (!button) return;
  if (loading) {
    button.dataset.originalLabel = button.textContent;
    button.disabled = true;
    button.classList.add("is-loading");
    button.setAttribute("aria-busy", "true");
    const spinner = makeTag("span", "button-spinner");
    spinner.setAttribute("aria-hidden", "true");
    button.replaceChildren(spinner, document.createTextNode(label || button.dataset.originalLabel));
    return;
  }
  const originalLabel = button.dataset.originalLabel || button.textContent;
  button.classList.remove("is-loading");
  button.removeAttribute("aria-busy");
  button.removeAttribute("data-original-label");
  button.disabled = false;
  button.textContent = originalLabel;
}

function setDashboardView(viewName) {
  const panels = [...dashboardPanel.querySelectorAll("[data-admin-view-panel]")];
  const selectedPanel = panels.find((panel) => panel.dataset.adminViewPanel === viewName);
  if (!selectedPanel) return;

  for (const panel of panels) panel.hidden = panel !== selectedPanel;
  for (const item of adminSidebarNav.querySelectorAll("[data-admin-view]")) {
    const active = item.dataset.adminView === viewName;
    item.classList.toggle("is-active", active);
    if (active) item.setAttribute("aria-current", "page");
    else item.removeAttribute("aria-current");
  }
  if (viewName === "messages") window.dispatchEvent(new Event("tgf-admin-messages-open"));
  if (viewName === "board-meetings") window.dispatchEvent(new Event("tgf-admin-board-meetings-open"));
  if (viewName === "overview") void loadAdminOverview();
  if (viewName === "enrollments") void loadEnrollments();
  if (viewName === "payments") void loadPayments();
  if (viewName === "payments") void loadMobileMoneyAccounts();
  if (viewName === "teacher-salary") {
    void loadTeacherSalaries();
    if (!salaryRefreshTimer) {
      salaryRefreshTimer = window.setInterval(() => {
        const active = dashboardPanel.querySelector("[data-admin-view-panel]:not([hidden])");
        const formBeingEdited = salaryDetail.querySelector(".teacher-salary-form");
        if (active?.dataset.adminViewPanel === "teacher-salary" &&
            document.visibilityState === "visible" &&
            formBeingEdited?.dataset.dirty !== "true") void loadTeacherSalaries();
      }, 15000);
    }
  }
  if (viewName === "materials") void loadLearningMaterials();
  if (viewName === "learning") void loadProgrammes();
  if (viewName === "timetables") void loadAdminTimetables();
  if (viewName === "teacher-profiles") void loadAdminTeacherProfiles();
  if (viewName === "attendance") void loadAdminActivity();
  if (viewName === "trash") void loadAdminTrash();
  if (viewName === "website") void loadFlyerHistory();
  if (viewName === "students") void loadAdminStudents();
  if (viewName === "pending-accounts") void loadPendingAccounts();
}

function refreshVisibleAdminView() {
  if (dashboardPanel.hidden) return;
  const activePanel = dashboardPanel.querySelector("[data-admin-view-panel]:not([hidden])");
  switch (activePanel?.dataset.adminViewPanel) {
    case "overview":
      void loadAdminOverview();
      break;
    case "enrollments":
      void loadEnrollments();
      break;
    case "payments":
      void loadPayments();
      void loadMobileMoneyAccounts();
      break;
    case "teacher-salary":
      void loadTeacherSalaries();
      break;
    case "materials":
      void loadLearningMaterials();
      break;
    case "learning":
      if (courseReviewListActive) void loadCourseSubmissions();
      else void loadProgrammes();
      break;
    case "timetables":
      void loadAdminTimetables();
      break;
    case "teacher-profiles":
      void loadAdminTeacherProfiles();
      break;
    case "attendance":
      void loadAdminActivity();
      break;
    case "trash":
      void loadAdminTrash();
      break;
    case "website":
      void loadFlyerHistory();
      break;
    case "students":
      void loadAdminStudents();
      break;
    case "pending-accounts":
      void loadPendingAccounts();
      break;
    case "messages":
      window.dispatchEvent(new Event("tgf-admin-messages-open"));
      break;
    case "board-meetings":
      window.dispatchEvent(new Event("tgf-admin-board-meetings-open"));
      break;
  }
}

window.addEventListener("tgf:refresh-after-idle", refreshVisibleAdminView);
window.addEventListener("tgf:collaboration-event", (event) => {
  const active = dashboardPanel.querySelector("[data-admin-view-panel]:not([hidden])");
  if (event.detail?.type === "notification" &&
      active?.dataset.adminViewPanel === "teacher-salary") {
    void loadTeacherSalaries();
  }
});

function renderAdminOverview(overview) {
  for (const [key, element] of Object.entries(overviewStats)) {
    element.textContent = String(overview.stats[key]);
  }
  const recordingConfigured = overview.integrations?.browserRecording?.configured === true;
  recordingStatus.textContent = recordingConfigured ? "Configured" : "Needs setup";
  recordingStatus.className = `admin-integration-status ${recordingConfigured ? "is-configured" : "is-missing"}`;
  recordingDetails.textContent = recordingConfigured
    ? "Tutor browser recordings can be uploaded to secure storage."
    : "Recording storage needs to be configured on the server.";

  const pendingPayments = overview.tasks.pendingPayments;
  paymentNavCount.textContent = String(pendingPayments);
  paymentNavCount.hidden = pendingPayments === 0;
  enrollmentNavCount.textContent = String(overview.tasks.pendingEnrollments);
  enrollmentNavCount.hidden = overview.tasks.pendingEnrollments === 0;

  const taskItems = [
    {
      count: overview.tasks.pendingAccounts,
      title: "Account approvals",
      description: "Student and teacher registrations are waiting for review.",
      view: "pending-accounts",
      action: "Review accounts",
    },
    {
      count: overview.tasks.pendingEnrollments,
      title: "Enrollment requests",
      description: "Learners are waiting for enrollment decisions.",
      view: "enrollments",
      action: "Review enrollments",
    },
    {
      count: pendingPayments,
      title: "Payment evidence",
      description: "Student payment submissions are waiting for verification.",
      view: "payments",
      action: "Review payments",
    },
    {
      count: overview.tasks.incompleteProgrammes,
      title: "Programme setup",
      description: "Active programmes do not have any modules yet.",
      view: "learning",
      action: "Manage courses",
    },
    {
      count: overview.tasks.pendingTimetables,
      title: "Timetable approvals",
      description: "Teacher-submitted classes are waiting for review.",
      view: "timetables",
      action: "Review timetables",
    },
  ].filter((task) => task.count > 0);

  overviewTasks.replaceChildren();
  if (!taskItems.length) {
    overviewTasks.append(makeTag("p", "admin-empty", "You're all caught up. No pending administrative tasks."));
  } else {
    for (const task of taskItems) {
      const row = makeTag("article", "admin-task");
      const label = makeTag("div", "admin-task-label");
      label.append(makeTag("strong", "", task.title), makeTag("small", "", task.description));
      const count = makeTag("span", "admin-task-count", String(task.count));
      const action = makeTag("button", "", task.action);
      action.type = "button";
      action.addEventListener("click", () => setDashboardView(task.view));
      row.append(label, count, action);
      overviewTasks.append(row);
    }
  }

  overviewActivity.replaceChildren();
  if (!overview.activities.length) {
    overviewActivity.append(makeTag("p", "admin-empty", "No recent activity has been recorded."));
    return;
  }
  const dateFormatter = new Intl.DateTimeFormat("en-CM", {
    dateStyle: "medium",
    timeStyle: "short",
  });
  for (const activity of overview.activities) {
    const row = makeTag("article", "admin-activity");
    const details = makeTag("div", "admin-activity-details");
    details.append(
      makeTag("strong", "", activity.label),
      makeTag("small", "", activity.subject),
    );
    const occurredAt = new Date(activity.occurredAt);
    const date = document.createElement("time");
    date.dateTime = occurredAt.toISOString();
    date.textContent = dateFormatter.format(occurredAt);
    row.append(details, date);
    overviewActivity.append(row);
  }
}

async function loadAdminOverview() {
  const requestId = ++adminOverviewRequest;
  const statsContainer = document.querySelector(".admin-overview-stats");
  statsContainer.setAttribute("aria-busy", "true");
  document.querySelector("#overview-tasks").setAttribute("aria-busy", "true");
  document.querySelector("#overview-activity").setAttribute("aria-busy", "true");
  setMessage(overviewMessage, "");
  try {
    const overview = await requestJson("/api/admin/overview");
    if (requestId !== adminOverviewRequest) return;
    renderAdminOverview(overview);
    setMessage(overviewMessage, `Updated ${new Intl.DateTimeFormat("en-CM", {
      timeStyle: "short",
    }).format(new Date())}.`);
  } catch (error) {
    if (requestId !== adminOverviewRequest) return;
    for (const element of Object.values(overviewStats)) element.textContent = "—";
    recordingStatus.textContent = "Status unavailable";
    recordingStatus.className = "admin-integration-status";
    recordingDetails.textContent = "The browser-recording configuration status could not be loaded.";
    overviewTasks.replaceChildren(makeTag("p", "admin-empty", "Overview data is unavailable."));
    overviewActivity.replaceChildren(makeTag("p", "admin-empty", "Recent activity is unavailable."));
    setMessage(overviewMessage, error.message, true);
  } finally {
    if (requestId === adminOverviewRequest) {
      statsContainer.setAttribute("aria-busy", "false");
      document.querySelector("#overview-tasks").setAttribute("aria-busy", "false");
      document.querySelector("#overview-activity").setAttribute("aria-busy", "false");
    }
  }
}

function renderAdminActivity(items) {
  attendanceList.replaceChildren();
  if (!items.length) {
    attendanceList.append(makeTag("p", "admin-empty", "No matching user activity was found."));
    return;
  }
  const dateFormatter = new Intl.DateTimeFormat("en-CM", {
    dateStyle: "medium",
    timeStyle: "short",
  });
  for (const item of items) {
    const row = makeTag("article", "admin-user");
    const details = makeTag("div", "admin-user-details");
    const lastActive = new Date(item.lastActive);
    const statusClass = item.status === "online" ? "visibility-badge" : item.status === "recently-active" ? "visibility-badge is-hidden" : "visibility-badge is-hidden";
    details.append(
      makeTag("h3", "", item.fullName || item.email),
      makeTag("p", "admin-location-subtitle", `${item.email} · ${item.accountCategory}`),
      makeTag("p", "admin-location-subtitle", `Last active ${dateFormatter.format(lastActive)}`),
      makeTag("span", statusClass, item.statusLabel),
    );
    row.append(details);
    attendanceList.append(row);
  }
}

async function loadAdminActivity() {
  setMessage(attendanceMessage, "");
  try {
    const params = new URLSearchParams({
      category: attendanceCategoryFilter.value,
      period: attendancePeriodFilter.value,
      status: attendanceStatusFilter.value,
      search: attendanceSearch.value.trim(),
    });
    const result = await requestJson(`/api/admin/activity?${params.toString()}`);
    renderAdminActivity(result.items);
    setMessage(attendanceMessage, "");
  } catch (error) {
    attendanceList.replaceChildren(makeTag("p", "admin-empty", "Platform activity is unavailable."));
    setMessage(attendanceMessage, error.message, true);
  }
}

async function loadAdminTrash() {
  setMessage(trashMessage, "");
  try {
    const result = await requestJson("/api/admin/trash");
    trashList.replaceChildren();
    emptyTrashButton.hidden = result.items.length === 0;
    if (!result.items.length) {
      trashList.append(makeTag("p", "admin-empty", "The trash is empty."));
      setMessage(trashMessage, "");
      return;
    }
    const dateFormatter = new Intl.DateTimeFormat("en-CM", {
      dateStyle: "medium",
      timeStyle: "short",
    });
    for (const item of result.items) {
      const row = makeTag("article", "admin-user");
      const details = makeTag("div", "admin-user-details");
      details.append(
        makeTag("h3", "", item.title),
        makeTag("p", "admin-location-subtitle", `Type: ${item.kind}`),
        makeTag("p", "admin-location-subtitle", `Deleted: ${dateFormatter.format(new Date(item.deletedAt))}`),
      );
      if (item.entityType === "class-recording") {
        details.append(
          makeTag("p", "admin-location-subtitle", `Tutor: ${item.teacherName}`),
          makeTag("p", "admin-location-subtitle", `Video permanently deleted: ${dateFormatter.format(new Date(item.permanentDeleteAt))}`),
        );
        if (!item.canRestore) {
          details.append(makeTag(
            "p",
            "admin-location-subtitle",
            "Permanent deletion has started; this video can no longer be restored.",
          ));
        }
      } else if (item.entityType === "live-class") {
        details.append(makeTag(
          "p",
          "admin-location-subtitle",
          `Permanent deletion: ${dateFormatter.format(new Date(item.permanentDeleteAt))}`,
        ));
      } else if (item.entityType === "board-meeting") {
        details.append(makeTag(
          "p",
          "admin-location-subtitle",
          "Class attendance and recording history are kept if this meeting entry is permanently deleted.",
        ));
      } else {
        details.append(makeTag("p", "admin-location-subtitle", "This record can be restored from trash."));
        if (item.entityType === "programme" &&
            (Number(item.learnerCount || 0) > 0 || Number(item.paymentCount || 0) > 0)) {
          details.append(makeTag(
            "p",
            "admin-location-subtitle",
            `Permanent deletion is blocked while ${item.learnerCount} learner record(s) and ${item.paymentCount} payment record(s) are retained.`,
          ));
        }
      }
      const controls = makeTag("div", "admin-user-controls");
      if (item.canRestore !== false) {
        const restore = makeTag("button", "small-action", "Restore");
        restore.type = "button";
        restore.addEventListener("click", async () => {
          try {
            const restoreUrl = item.entityType === "programme"
              ? `/api/admin/programmes/${encodeURIComponent(item.id)}/restore`
              : item.entityType === "weekly-timetable"
                ? `/api/admin/course-timetables/${encodeURIComponent(item.id)}/restore`
                : item.entityType === "class-recording"
                  ? `/api/admin/trash/recordings/${encodeURIComponent(item.id)}/restore`
                  : item.entityType === "board-meeting"
                    ? `/api/admin/trash/${encodeURIComponent(item.id)}/restore?entityType=board-meeting`
                  : `/api/admin/trash/${encodeURIComponent(item.id)}/restore`;
            await requestJson(restoreUrl, { method: "POST" });
            if (item.entityType === "class-recording") {
              document.querySelector('[data-collab-refresh="recordings"]')?.click();
            }
            if (item.entityType === "programme") await loadProgrammes();
            if (item.entityType === "weekly-timetable") {
              const refreshTimetables = document.querySelector('[data-collab-refresh="timetable"]');
              if (refreshTimetables) refreshTimetables.click();
            }
            if (item.entityType === "board-meeting") {
              document.querySelector('[data-collab-refresh="board-meetings"]')?.click();
            }
            await loadAdminTrash();
            setMessage(trashMessage, `${item.title} was restored.`);
          } catch (error) {
            setMessage(trashMessage, error.message, true);
          }
        });
        controls.append(restore);
      }
      const purge = makeTag("button", "small-action small-action-danger", "Delete permanently");
      purge.type = "button";
      purge.addEventListener("click", async () => {
        const impact = item.entityType === "programme"
          ? ` This course has ${item.learnerCount || 0} learner record(s) and ${item.paymentCount || 0} payment record(s) that must be preserved.`
          : item.entityType === "board-meeting"
            ? " The class, attendance, and recording history will be preserved."
          : "";
        if (!(await window.tgfDialogs.confirm(`Permanently delete "${item.title}" from trash? This cannot be undone.${impact}`))) return;
        try {
          const deleteUrl = item.entityType === "class-recording"
            ? `/api/admin/trash/recordings/${encodeURIComponent(item.id)}`
            : `/api/admin/trash/${encodeURIComponent(item.id)}?entityType=${encodeURIComponent(item.entityType)}`;
          await requestJson(deleteUrl, { method: "DELETE" });
          if (item.entityType === "class-recording") {
            document.querySelector('[data-collab-refresh="recordings"]')?.click();
          }
          if (item.entityType === "programme") await loadProgrammes();
          if (item.entityType === "weekly-timetable") {
            document.querySelector('[data-collab-refresh="timetable"]')?.click();
          }
          if (item.entityType === "board-meeting") {
            document.querySelector('[data-collab-refresh="board-meetings"]')?.click();
          }
          await loadAdminTrash();
          setMessage(trashMessage, `${item.title} was permanently deleted.`);
        } catch (error) {
          await loadAdminTrash();
          setMessage(trashMessage, error.message, true);
        }
      });
      controls.append(purge);
      row.append(details, controls);
      trashList.append(row);
    }
    setMessage(
      trashMessage,
      result.cleanupFailed
        ? "Some class recording videos could not be permanently deleted yet. They remain in Trash for another attempt."
        : "",
      Boolean(result.cleanupFailed),
    );
  } catch (error) {
    trashList.replaceChildren(makeTag("p", "admin-empty", "Trash is unavailable."));
    setMessage(trashMessage, error.message, true);
  }
}

function makeTag(tagName, className, text) {
  const element = document.createElement(tagName);
  if (className) element.className = className;
  const safeText = window.tgfSafeText ? window.tgfSafeText(text) : String(text || "");
  if (safeText) element.textContent = safeText;
  return element;
}

function renderLocations() {
  locationList.replaceChildren();
  locationCount.textContent = String(locations.length);

  if (!locations.length) {
    const empty = makeTag("p", "admin-empty", "No locations yet. Add the first location to get started.");
    locationList.append(empty);
    return;
  }
  renderLocationCards();
}

function renderBoardMembers() {
    boardList.replaceChildren();
    boardCount.textContent = String(boardMembers.length);
    if (!boardMembers.length) {
      boardList.append(makeTag("p", "admin-empty", "No board profiles have been added."));
      return;
    }
    for (const member of boardMembers) {
      const card = makeTag("article", "admin-user");
      const details = makeTag("div", "admin-user-details");
      const title = makeTag("h3", "", member.fullName);
      const description = makeTag(
        "p",
        "admin-location-subtitle",
        `${member.hierarchyGroup} · ${member.positionTitle}${member.isActive ? "" : " · Unpublished"}`,
      );
      details.append(title, description);
      const actions = makeTag("div", "admin-user-controls");
      const edit = makeTag("button", "small-action", "Edit");
      edit.type = "button";
      edit.addEventListener("click", () => openBoardEditor(member));
      const remove = makeTag("button", "small-action small-action-danger", "Delete");
      remove.type = "button";
      remove.addEventListener("click", () => void removeBoardMember(member));
      actions.append(edit, remove);
      card.append(details, actions);
      boardList.append(card);
    }
}

function renderCourses() {
    courseList.replaceChildren();
    if (!programmes.length) {
      courseList.append(makeTag("p", "admin-empty", "No programmes are available yet."));
      return;
    }
    for (const programme of programmes) {
      const section = makeTag("section", "course-admin-card");
      const heading = makeTag("div", "admin-panel-heading");
      const details = makeTag("div", "");
      details.append(
        makeTag("p", "micro-label", programme.isActive ? "Open for learner enrollment" : "Enrollment closed"),
        makeTag("h3", "", programme.title),
        makeTag("p", "admin-location-subtitle", programme.description || "No description yet."),
      );
      details.append(createProgrammePaymentPlanEditor(programme));
      const teacherAssignment = programmeTeacherAssignments.find((item) => item.programmeId === programme.id);
      const assignmentControls = makeTag("div", "admin-user-controls");
      const assignmentLabel = makeTag("label", "", "Assigned teacher");
      const teacherSelect = document.createElement("select");
      teacherSelect.setAttribute("aria-label", `Teacher assigned to ${programme.title}`);
      addSelectOptions(
        teacherSelect,
        [["", "No teacher assigned"], ...activeCourseTeachers.map((teacher) =>
          [teacher.id, `${teacher.name} · ${teacher.email}`])],
        teacherAssignment?.teacherId || "",
      );
      const canAssignTeacher = programme.isActive && activeCourseTeachers.length > 0;
      teacherSelect.disabled = !canAssignTeacher;
      assignmentLabel.append(teacherSelect);
      const saveAssignment = makeTag("button", "small-action", "Save assignment");
      saveAssignment.type = "button";
      saveAssignment.disabled = !canAssignTeacher;
      saveAssignment.addEventListener("click", () =>
        void saveProgrammeTeacher(programme, teacherSelect, saveAssignment));
      const assignmentHint = makeTag(
        "p",
        "admin-field-hint teacher-assignment-hint",
        !programme.isActive
          ? "Open enrollment before assigning a teacher to this course."
          : activeCourseTeachers.length === 0
            ? "No active teacher accounts are available. Create or activate one under Teacher profiles."
            : "Select an active teacher, then save. They can upload course material for Admin review.",
      );
      assignmentControls.append(assignmentLabel, saveAssignment, assignmentHint);
      details.append(assignmentControls);
      const toggle = makeTag(
        "button",
        "small-action",
        programme.isActive ? "Close enrollment" : "Open enrollment",
      );
      toggle.type = "button";
      toggle.addEventListener("click", () => void toggleProgramme(programme));
      const courseActions = makeTag("div", "admin-user-controls");
      const deleteCourse = makeTag("button", "small-action small-action-danger", "Move course to trash");
      deleteCourse.type = "button";
      deleteCourse.addEventListener("click", () => void trashProgramme(programme));
      courseActions.append(toggle, deleteCourse);
      heading.append(details, courseActions);
      const modules = makeTag("div", "module-admin-list");
      for (const module of modulesByProgramme.get(programme.id) || []) {
        const item = makeTag("article", "module-admin-card");
        const titleWrap = makeTag("div", "");
        titleWrap.append(
          makeTag("strong", "", `Module ${module.position}: ${module.title}`),
          makeTag("p", "admin-location-subtitle", module.description || "No summary."),
        );
        const release = makeTag(
          "button",
          module.isReleased ? "small-action" : "small-action small-action-danger",
          module.isReleased ? "Released" : "Locked · Release",
        );
        release.type = "button";
        release.setAttribute("aria-label", `${module.isReleased ? "Lock" : "Release"} ${module.title}`);
        release.addEventListener("click", () => void toggleModuleRelease(module));
        const actions = makeTag("div", "admin-user-controls");
        const edit = makeTag("button", "small-action", "Edit module");
        edit.type = "button";
        edit.addEventListener("click", () => openModuleEditor(programme, module));
        const editWeeks = makeTag("button", "small-action", "Edit 4-week plan");
        editWeeks.type = "button";
        const weeklyEditor = createModuleWeeksEditor(module);
        editWeeks.addEventListener("click", () => {
          weeklyEditor.hidden = !weeklyEditor.hidden;
          if (!weeklyEditor.hidden) weeklyEditor.scrollIntoView({ behavior: "smooth", block: "nearest" });
        });
        actions.append(edit, release);
        actions.append(editWeeks);
        item.append(titleWrap, actions, weeklyEditor);
        modules.append(item);
      }
      if (!modules.childElementCount) {
        modules.append(makeTag("p", "admin-empty", "No modules yet. Add the first module below."));
      }
      section.append(heading, modules);
      courseList.append(section);
    }
}

function createProgrammePaymentPlanEditor(programme) {
  const editor = makeTag("details", "programme-payment-plan");
  editor.append(makeTag("summary", "", "Payment arrangement"));
  const totalLabel = makeTag("label", "", "Total course fee (XAF)");
  const totalFee = document.createElement("input");
  totalFee.type = "number";
  totalFee.min = "0";
  totalFee.max = "9007199254740991";
  totalFee.step = "1";
  totalFee.value = String(programme.totalFee || 0);
  totalFee.setAttribute("aria-label", `Total programme fee for ${programme.title}`);
  totalLabel.append(totalFee);
  const registrationLabel = makeTag("label", "", "Registration fee (XAF) (paid at enrollment)");
  const registrationFee = document.createElement("input");
  registrationFee.type = "number";
  registrationFee.min = "0";
  registrationFee.max = "9007199254740991";
  registrationFee.step = "1";
  registrationFee.value = String(programme.registrationFee || 0);
  registrationFee.setAttribute("aria-label", `Registration fee for ${programme.title}`);
  registrationLabel.append(registrationFee);
  const pricingNote = makeTag(
    "p",
    "admin-field-hint programme-payment-note",
    "The registration fee is included in the total course fee. Balance = total course fee minus registration fee.",
  );
  const balanceSummary = makeTag("p", "programme-payment-balance", "");
  balanceSummary.setAttribute("aria-live", "polite");
  const earlyPaymentLabel = makeTag("label", "", "Allow early payment");
  const allowEarlyPayment = document.createElement("input");
  allowEarlyPayment.type = "checkbox";
  allowEarlyPayment.checked = programme.allowEarlyPayment !== false;
  earlyPaymentLabel.append(allowEarlyPayment);
  earlyPaymentLabel.append(makeTag("span", "admin-location-subtitle", "Students may submit evidence for unpaid installments before the due date."));

  const paymentChoiceLabel = makeTag("label", "", "How learners can pay the course balance");
  const paymentChoice = document.createElement("select");
  paymentChoice.setAttribute("aria-label", `Payment schedule for ${programme.title}`);
  const fullPayment = document.createElement("option");
  fullPayment.value = "full";
  fullPayment.textContent = "Pay the balance in full";
  const twoPayments = document.createElement("option");
  twoPayments.value = "2";
  twoPayments.textContent = "2 equal installments";
  const threePayments = document.createElement("option");
  threePayments.value = "3";
  threePayments.textContent = "3 equal installments";
  const fourPayments = document.createElement("option");
  fourPayments.value = "4";
  fourPayments.textContent = "4 equal installments";
  const currentInstallments = (programme.installments || []).map((item) => ({
    label: item.label,
    amount: Number(item.amount),
    dueDaysAfterEnrollment: item.dueDaysAfterEnrollment,
    windowStartDate: item.windowStartDate || "",
    windowEndDate: item.windowEndDate || "",
    paymentCategory: item.paymentCategory || "installment",
  }));
  const windowValues = currentInstallments.map((item) => ({
    startDate: item.windowStartDate,
    endDate: item.windowEndDate,
  }));
  const currentTotal = Number(programme.totalFee || 0);
  const currentRegistrationFee = Number(programme.registrationFee || 0);
  const currentRegistration = currentInstallments.find((item) => item.paymentCategory === "registration");
  const currentCoursePayments = currentInstallments.filter((item) => item.paymentCategory !== "registration");
  const registrationIsCurrent = currentRegistrationFee === 0
    ? !currentRegistration
    : currentRegistration?.amount === currentRegistrationFee;
  const hasRelativeSchedule = currentInstallments.length > 0 &&
    currentInstallments.every((item) => Number.isSafeInteger(item.dueDaysAfterEnrollment));
  const matchesMonthlyPaymentCount = (count) => {
    const balance = currentTotal - currentRegistrationFee;
    const base = Math.floor(balance / count);
    const remainder = balance % count;
    return registrationIsCurrent &&
      hasRelativeSchedule &&
      currentCoursePayments.length === count &&
      currentCoursePayments.every((item, index) =>
        item.amount === base + (index === count - 1 ? remainder : 0) &&
        item.dueDaysAfterEnrollment > (index
          ? currentCoursePayments[index - 1].dueDaysAfterEnrollment
          : 0)) &&
      currentCoursePayments.reduce((sum, item) => sum + item.amount, 0) === balance;
  };
  const monthlyPaymentCount = [2, 3, 4].find(matchesMonthlyPaymentCount);
  const isFullPayment = registrationIsCurrent && hasRelativeSchedule &&
    (currentCoursePayments.length === 0
      ? currentTotal === currentRegistrationFee
      : currentCoursePayments.length === 1 &&
        currentCoursePayments[0].amount === currentTotal - currentRegistrationFee &&
        currentCoursePayments[0].dueDaysAfterEnrollment === 0);
  const hasCustomSchedule = currentTotal > 0 && currentInstallments.length > 0 &&
    registrationIsCurrent && !monthlyPaymentCount && !isFullPayment;
  const useThreePaymentsByDefault = currentCoursePayments.length === 0 &&
    currentTotal - currentRegistrationFee >= 3;
  if (hasCustomSchedule) {
    const customChoice = document.createElement("option");
    customChoice.value = "custom";
    customChoice.textContent = "Keep current schedule";
    paymentChoice.append(customChoice);
  }
  paymentChoice.append(fullPayment, twoPayments, threePayments, fourPayments);
  paymentChoice.value = hasCustomSchedule
    ? "custom"
    : monthlyPaymentCount
      ? String(monthlyPaymentCount)
      : useThreePaymentsByDefault
        ? "3"
        : "full";
  paymentChoiceLabel.append(paymentChoice);
  const scheduleHint = makeTag("p", "admin-field-hint", "");
  scheduleHint.setAttribute("role", "status");
  scheduleHint.setAttribute("aria-live", "polite");
  const enrollmentCount = Number(programme.enrollmentCount || 0);
  const enrollmentWarning = enrollmentCount > 0
    ? makeTag(
        "p",
        "programme-payment-warning",
        `${enrollmentCount} existing ${enrollmentCount === 1 ? "learner has" : "learners have"} an enrollment. Changes apply to new enrollments; existing learners keep their saved arrangement.`,
      )
    : null;
  const windowsEditor = makeTag("div", "programme-payment-windows");

  const instructionsLabel = makeTag("label", "", "Payment method or account details (optional)");
  const instructions = document.createElement("textarea");
  instructions.maxLength = 2000;
  instructions.rows = 2;
  instructions.value = programme.paymentInstructions || "";
  instructions.setAttribute("aria-label", `Payment method or account details for ${programme.title}`);
  const preview = makeTag("div", "programme-payment-preview");
  const save = makeTag("button", "small-action", "Save arrangement");
  save.type = "button";
  const savedMonthlyDueDays = monthlyPaymentCount
    ? currentCoursePayments.map((item) => item.dueDaysAfterEnrollment)
    : null;
  let monthlyDueDays = [];
  let customDueDays = currentInstallments.map((item) => item.dueDaysAfterEnrollment);
  let fullPaymentDueDays = 0;
  const resetDueDaysForChoice = () => {
    if (paymentChoice.value === "custom") {
      customDueDays = currentInstallments.map((item) => item.dueDaysAfterEnrollment);
    } else if (paymentChoice.value === "full") {
      fullPaymentDueDays = 0;
    } else {
      const count = Number(paymentChoice.value);
      monthlyDueDays = count === monthlyPaymentCount && savedMonthlyDueDays
        ? [...savedMonthlyDueDays]
        : Array.from({ length: count }, (_, index) => (index + 1) * 30);
    }
  };
  resetDueDaysForChoice();
  const createInstallments = () => {
    const total = Number(totalFee.value);
    const registration = Number(registrationFee.value);
    if (!totalFee.value.trim() || !registrationFee.value.trim() ||
        !Number.isSafeInteger(total) || total < 0 ||
        !Number.isSafeInteger(registration) || registration < 0 || registration > total) return null;
    const courseBalance = total - registration;
    const monthlyCount = Number(paymentChoice.value);
    if ([2, 3, 4].includes(monthlyCount) && courseBalance < monthlyCount) return null;
    if (total === 0) return paymentChoice.value === "full" ? [] : null;
    if (paymentChoice.value === "custom") {
      if (total !== currentTotal || registration !== currentRegistrationFee) return null;
      return currentInstallments.map((item, index) => ({
        ...item,
        dueDaysAfterEnrollment: customDueDays[index],
      }));
    }

    const schedule = registration > 0
      ? [{
          label: "Registration fee",
          amount: registration,
          dueDaysAfterEnrollment: 0,
          paymentCategory: "registration",
        }]
      : [];
    if ([2, 3, 4].includes(monthlyCount)) {
      const base = Math.floor(courseBalance / monthlyCount);
      const remainder = courseBalance % monthlyCount;
      const labels = {
        2: ["First installment", "Second installment"],
        3: ["First installment", "Second installment", "Third installment"],
        4: ["First installment", "Second installment", "Third installment", "Fourth installment"],
      };
      return [
        ...schedule,
        ...Array.from({ length: monthlyCount }, (_, index) => ({
          label: labels[monthlyCount][index],
          amount: base + (index === monthlyCount - 1 ? remainder : 0),
          dueDaysAfterEnrollment: monthlyDueDays[index],
          paymentCategory: "installment",
        })),
      ];
    }
    return courseBalance > 0
      ? [
          ...schedule,
          {
            label: registration > 0 ? "Balance in full" : "Full course fee",
            amount: courseBalance,
            dueDaysAfterEnrollment: fullPaymentDueDays,
            paymentCategory: "installment",
          },
        ]
      : schedule;
  };
  const formatFee = (amount) =>
    `${amount.toLocaleString("fr-FR").replace(/[\u202f\u00a0]/g, " ")} XAF`;
  const renderPreview = () => {
    const enteredTotal = Number(totalFee.value);
    const enteredRegistration = Number(registrationFee.value);
    windowsEditor.replaceChildren();
    const hasTotal = totalFee.value.trim() !== "";
    const hasRegistration = registrationFee.value.trim() !== "";
    const validRegistration = hasTotal &&
      hasRegistration &&
      Number.isSafeInteger(enteredRegistration) &&
      enteredRegistration >= 0 &&
      Number.isSafeInteger(enteredTotal) &&
      enteredTotal >= enteredRegistration;
    const balance = validRegistration ? enteredTotal - enteredRegistration : null;
    balanceSummary.textContent = balance === null
      ? "Balance to pay after registration: —"
      : `Balance to pay after registration: ${formatFee(balance)}`;
    const selectedCount = [2, 3, 4].includes(Number(paymentChoice.value))
      ? Number(paymentChoice.value)
      : 0;
    scheduleHint.textContent = selectedCount && (!validRegistration || balance === 0)
      ? "Set a total course fee higher than the registration fee to split the balance into installments."
      : selectedCount && balance !== null && balance < selectedCount
        ? `The balance must be at least ${selectedCount} XAF to split it into ${selectedCount} installments.`
        : !validRegistration
          ? "Enter a whole-number total course fee and registration fee, with registration no higher than the total."
          : paymentChoice.value === "custom" && !hasRelativeSchedule
            ? "Set inclusive payment windows in Africa/Douala."
            : "Installments default to 30-day intervals after enrollment. Adjust the due days if needed.";
    const installments = createInstallments();
    preview.replaceChildren();
    if (!installments) {
      preview.append(makeTag(
        "p",
        "admin-message is-error",
        selectedCount && (!validRegistration || balance === 0)
          ? "Set a total course fee higher than the registration fee to split the balance into installments."
          : selectedCount && balance !== null && balance < selectedCount
            ? `The balance must be at least ${selectedCount} XAF to split it into ${selectedCount} installments.`
          : "Choose a valid fee and schedule. Select a standard schedule to replace a changed custom plan.",
      ));
      save.disabled = true;
      return;
    }
    if (!installments.length) {
      windowsEditor.replaceChildren();
      preview.append(makeTag("p", "", "No payment is due for a free programme."));
    } else {
      const rows = makeTag("div", "programme-payment-preview-list");
      windowsEditor.replaceChildren();
      const relativeSchedule = paymentChoice.value !== "custom" || hasRelativeSchedule;
      let allTimingValid = true;
      let previousWindowEnd = "";
      let previousDueDays = -1;
      let monthlyIndex = 0;
      const coursePaymentCount = installments.filter(
        (item) => item.paymentCategory !== "registration",
      ).length;
      for (const [index, item] of installments.entries()) {
        const itemRows = makeTag("div", "programme-payment-window-row");
        itemRows.append(makeTag("strong", "", `${item.label}: ${formatFee(item.amount)}`));
        if (relativeSchedule) {
          const dueDays = Number(item.dueDaysAfterEnrollment);
          const itemMonthlyIndex = monthlyIndex;
          if (item.paymentCategory !== "registration") monthlyIndex += 1;
          const dueLabel = makeTag("label", "", "Due after enrollment (days)");
          const dueInput = document.createElement("input");
          dueInput.type = "number";
          dueInput.min = item.paymentCategory === "registration" || coursePaymentCount === 1
            ? "0"
            : "1";
          dueInput.max = "3650";
          dueInput.step = "1";
          dueInput.value = Number.isSafeInteger(dueDays) ? String(dueDays) : "";
          dueInput.required = true;
          dueInput.setAttribute("aria-label", `${item.label} due days after enrollment`);
          dueInput.readOnly = item.paymentCategory === "registration";
          dueLabel.append(dueInput);
          itemRows.append(dueLabel);
          windowsEditor.append(itemRows);
          if (item.paymentCategory === "registration") {
            dueInput.value = "0";
            rows.append(makeTag(
              "p",
              "",
              `Registration: ${formatFee(item.amount)} at enrollment.`,
            ));
            if (dueDays !== 0) allTimingValid = false;
            previousDueDays = Math.max(previousDueDays, dueDays);
          } else {
            const updateDueDays = () => {
              const value = dueInput.value.trim() ? Number(dueInput.value) : NaN;
              if (paymentChoice.value === "custom") {
                customDueDays[index] = value;
              } else if (paymentChoice.value === "full") {
                fullPaymentDueDays = value;
              } else {
                monthlyDueDays[itemMonthlyIndex] = value;
              }
              const keepFocus = document.activeElement === dueInput;
              renderPreview();
              if (keepFocus) {
                windowsEditor.querySelector(`[data-payment-due-index="${index}"]`)?.focus();
              }
            };
            dueInput.dataset.paymentDueIndex = String(index);
            dueInput.addEventListener("input", updateDueDays);
            rows.append(makeTag(
              "p",
              "",
              Number.isSafeInteger(dueDays) && dueDays >= 0
                ? `${item.label}: ${formatFee(item.amount)}, ${dueDays === 0 ? "due at enrollment" : `${dueDays} days after enrollment`}.`
                : "Enter a whole number of days from 0 to 3650.",
            ));
            if (!Number.isSafeInteger(dueDays) || dueDays < 0 ||
                dueDays > 3650 ||
                (coursePaymentCount > 1
                  ? dueDays <= 0 || dueDays <= previousDueDays
                  : dueDays < previousDueDays)) {
              allTimingValid = false;
            }
            if (Number.isSafeInteger(dueDays)) previousDueDays = dueDays;
          }
        } else {
          const values = windowValues[index] || {
            startDate: item.windowStartDate || "",
            endDate: item.windowEndDate || "",
          };
          windowValues[index] = values;
          const startLabel = makeTag("label", "", "From");
          const startDate = document.createElement("input");
          startDate.type = "date";
          startDate.value = values.startDate;
          startDate.required = true;
          startDate.setAttribute("aria-label", `${item.label} payment window start date`);
          startLabel.append(startDate);
          const endLabel = makeTag("label", "", "To");
          const endDate = document.createElement("input");
          endDate.type = "date";
          endDate.value = values.endDate;
          endDate.required = true;
          endDate.setAttribute("aria-label", `${item.label} payment window end date`);
          endLabel.append(endDate);
          const updateWindow = () => {
            values.startDate = startDate.value;
            values.endDate = endDate.value;
            renderPreview();
          };
          startDate.addEventListener("change", updateWindow);
          endDate.addEventListener("change", updateWindow);
          itemRows.append(startLabel, endLabel);
          windowsEditor.append(itemRows);
          rows.append(makeTag(
            "p",
            "",
            values.startDate && values.endDate
              ? `${item.label}: ${formatFee(item.amount)}. Inclusive window: ${values.startDate} to ${values.endDate}`
              : "Set an inclusive start and end date.",
          ));
          if (!values.startDate || !values.endDate ||
              values.endDate < values.startDate ||
              (previousWindowEnd && values.startDate <= previousWindowEnd)) {
            allTimingValid = false;
          }
          previousWindowEnd = values.endDate;
        }
      }
      preview.append(rows);
      preview.append(makeTag(
        "p",
        "programme-payment-preview-total",
        `Total: ${formatFee(installments.reduce((sum, item) => sum + item.amount, 0))}`,
      ));
      if (!allTimingValid) {
        preview.append(makeTag(
          "p",
          "admin-message is-error",
          relativeSchedule
              ? "For multiple installments, enter whole-number due days greater than 0 in strictly increasing order, up to 3650."
            : "Set valid, non-overlapping date windows in chronological order for every payment.",
        ));
      }
      save.dataset.timingValid = String(allTimingValid);
    }
    const validFee = Number.isSafeInteger(enteredTotal) &&
      totalFee.value.trim() !== "" &&
      validRegistration;
    const validSchedule = installments.reduce((sum, item) => sum + item.amount, 0) === enteredTotal;
    const validTiming = installments.length === 0 || save.dataset.timingValid === "true";
    save.disabled = !validFee || !validSchedule || !validTiming;
    if (!validFee) {
      preview.append(makeTag(
        "p",
        "admin-message is-error",
        "The registration fee must be a whole amount that does not exceed the total course fee.",
      ));
    } else if (!validSchedule) {
      preview.append(makeTag("p", "admin-message is-error", "The payment schedule must add up to the total course fee."));
    }
  };
  totalFee.required = true;
  registrationFee.required = true;
  totalFee.addEventListener("input", renderPreview);
  registrationFee.addEventListener("input", renderPreview);
  paymentChoice.addEventListener("change", () => {
    resetDueDaysForChoice();
    if (paymentChoice.value !== "custom") windowValues.length = 0;
    renderPreview();
  });
  renderPreview();
  save.addEventListener("click", async () => {
    const installments = createInstallments();
    if (!installments || save.disabled) return;
    save.disabled = true;
    setMessage(courseMessage, `Saving payment arrangement for ${programme.title}…`);
    try {
      await requestJson(`/api/admin/programmes/${encodeURIComponent(programme.id)}/payment-plan`, {
        method: "PATCH",
        body: JSON.stringify({
          totalFee: Number(totalFee.value),
          registrationFee: Number(registrationFee.value),
          allowEarlyPayment: allowEarlyPayment.checked,
          paymentInstructions: instructions.value,
          installments: installments.map((item, index) => ({
            label: item.label,
            paymentCategory: item.paymentCategory,
            amount: item.amount,
            ...(Number.isSafeInteger(item.dueDaysAfterEnrollment)
              ? { dueDaysAfterEnrollment: item.dueDaysAfterEnrollment }
              : {
                  windowStartDate: windowValues[index]?.startDate || "",
                  windowEndDate: windowValues[index]?.endDate || "",
                }),
          })),
        }),
      });
      await loadProgrammes();
      setMessage(courseMessage, `Payment arrangement for ${programme.title} was saved.`);
    } catch (error) {
      setMessage(courseMessage, error.message, true);
      save.disabled = false;
    }
  });
  editor.append(
    totalLabel,
    registrationLabel,
    pricingNote,
    balanceSummary,
    earlyPaymentLabel,
    paymentChoiceLabel,
    scheduleHint,
    windowsEditor,
    ...(enrollmentWarning ? [enrollmentWarning] : []),
    instructionsLabel,
    instructions,
    makeTag("p", "admin-field-hint programme-payment-note", "Registration is due at enrollment. Choose 2, 3, or 4 installments for the remaining balance; defaults are due 30, 60, and 90 days after enrollment."),
    preview,
    save,
  );
  return editor;
}

function renderLocationCards() {
  for (const location of locations) {
    const card = makeTag("article", "admin-location");
    const marker = makeTag("span", "admin-location-marker", location.city.slice(0, 1).toUpperCase());
    marker.setAttribute("aria-hidden", "true");

    const details = makeTag("div", "admin-location-details");
    const heading = makeTag("div", "admin-location-heading");
    heading.append(
      makeTag("h3", "", location.city),
      makeTag(
        "span",
        location.isActive ? "visibility-badge" : "visibility-badge is-hidden",
        location.isActive ? "Visible" : "Hidden",
      ),
    );
    details.append(heading);
    const subtitle = [location.region, location.address].filter(Boolean).join(" · ");
    if (subtitle) details.append(makeTag("p", "admin-location-subtitle", subtitle));
    if (location.description) details.append(makeTag("p", "admin-location-description", location.description));

    const actions = makeTag("div", "admin-location-actions");
    const edit = makeTag("button", "small-action", "Edit");
    edit.type = "button";
    edit.addEventListener("click", () => openEditor(location));
    const remove = makeTag("button", "small-action small-action-danger", "Delete");
    remove.type = "button";
    remove.addEventListener("click", () => void deleteLocation(location));
    actions.append(edit, remove);
    card.append(marker, details, actions);
    locationList.append(card);
  }
}

function addSelectOptions(select, options, selected = "") {
  select.replaceChildren(
    ...options.map(([value, label]) => {
      const option = document.createElement("option");
      option.value = value;
      option.textContent = label;
      option.selected = value === selected;
      return option;
    }),
  );
}

function showCredential(name, password, email, role, mustChangePassword = true) {
  credentialName.textContent = `Login details for ${name}`;
  credentialEmail.textContent = email;
  credentialPassword.textContent = password;
  credentialIsTemporary = mustChangePassword;
  credentialPasswordHint.textContent = mustChangePassword
    ? "Share these login details securely. The temporary password is shown only once and must be changed at first sign-in."
    : "This password is active now. Share it securely with the account owner.";
  credentialLoginLink.href = role === "teacher" ? "/teacher" : role === "learner" ? "/student" : "/portal";
  credentialLoginLink.textContent = role === "teacher" ? "Teacher sign-in" : role === "learner" ? "Student sign-in" : "Team sign-in";
  setMessage(credentialMessage, "");
  document.querySelector("#copy-credential").textContent = "Copy login details";
  credentialCard.hidden = false;
  credentialCard.scrollIntoView({ behavior: "smooth", block: "nearest" });
}

function renderUsers() {
  userList.replaceChildren();
  const query = memberSearch.value.trim().toLowerCase();
  const roleFilter = memberRoleFilter.value;
  const subsidiaryFilter = memberSubsidiaryFilter.value;
  const filteredUsers = users.filter((user) =>
    (!query || `${user.fullName} ${user.email} ${user.whatsappNumber || ""}`.toLowerCase().includes(query)) &&
    (roleFilter === "all" || user.role === roleFilter) &&
    (subsidiaryFilter === "all" || user.subsidiary === subsidiaryFilter),
  );
  userCount.textContent = filteredUsers.length === users.length
    ? String(users.length)
    : `${filteredUsers.length} / ${users.length}`;
  if (!filteredUsers.length) {
    userList.append(makeTag(
      "p",
      "admin-empty",
      users.length ? "No members match these filters." : "No team accounts have been created.",
    ));
    return;
  }

  for (const user of filteredUsers) {
    const card = makeTag("article", "admin-user");
    const details = makeTag("div", "admin-user-details");
    details.append(
      makeTag("h3", "", user.fullName),
      makeTag("p", "admin-location-subtitle", `${user.email} · ${user.role.replaceAll("_", " ")}`),
      makeTag("p", "admin-location-subtitle", `Registered ${new Intl.DateTimeFormat("en-CM", { dateStyle: "medium" }).format(new Date(user.createdAt))}`),
    );
    if (user.isFrozen && user.freezeReason) {
      details.append(makeTag("p", "admin-message is-error", `Suspension reason: ${user.freezeReason}`));
    }
    if (user.role === "learner" && user.accountStatus === "active" && user.whatsappNumber) {
      const whatsapp = document.createElement("a");
      const whatsappLine = makeTag("p", "admin-location-subtitle");
      const digits = user.whatsappNumber.replace(/\D/g, "");
      const message = `Congratulations ${user.fullName}! Your TGFVP student account has been approved. You can now sign in at ${new URL("/student", window.location.origin).href} using your registered email address and password.`;
      whatsapp.className = "admin-location-subtitle";
      whatsapp.href = `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
      whatsapp.target = "_blank";
      whatsapp.rel = "noopener noreferrer";
      whatsapp.textContent = user.whatsappNumber;
      whatsapp.setAttribute("aria-label", `Open WhatsApp approval message for ${user.fullName}`);
      whatsappLine.append("WhatsApp: ", whatsapp);
      details.append(
        whatsappLine,
        makeTag("p", "admin-field-hint", "Opens a prefilled message; press Send in WhatsApp."),
      );
    }
    const controls = makeTag("div", "admin-user-controls");
    const role = document.createElement("select");
    role.setAttribute("aria-label", `Role for ${user.fullName}`);
    addSelectOptions(role, roleOptions, user.role);
    const subsidiary = document.createElement("select");
    subsidiary.setAttribute("aria-label", `Company for ${user.fullName}`);
    addSelectOptions(subsidiary, subsidiaryOptions, user.subsidiary);
    const gender = document.createElement("select");
    gender.setAttribute("aria-label", `Gender for ${user.fullName}`);
    addSelectOptions(gender, [
      ["unspecified", "Prefer not to say"],
      ["female", "Female"],
      ["male", "Male"],
    ], user.gender || "unspecified");
    const status = makeTag(
      "span",
      user.isFrozen ? "visibility-badge is-hidden" : "visibility-badge",
      user.isFrozen ? "Suspended" : "Active",
    );
    const save = makeTag("button", "small-action", "Save changes");
    save.type = "button";
    save.addEventListener("click", () =>
      void saveUser(user, role.value, subsidiary.value, user.isFrozen, false, accountMessage, null, gender.value));
    const freeze = makeTag(
      "button",
      "small-action",
      user.isFrozen ? "Unsuspend" : "Suspend",
    );
    freeze.type = "button";
    freeze.addEventListener("click", async () => {
      const freezeReason = user.isFrozen
        ? ""
        : (await window.tgfDialogs.prompt(`Why are you suspending ${user.fullName}?`, ""))?.trim();
      if (!user.isFrozen && !freezeReason) {
        setMessage(accountMessage, "Enter a reason to suspend this account.", true);
        return;
      }
      void saveUser(user, role.value, subsidiary.value, !user.isFrozen, false, accountMessage, null,
        gender.value, freezeReason || "");
    });
    const reset = makeTag("button", "small-action", "Reset password");
    reset.type = "button";
    reset.addEventListener("click", () => openAccountPasswordDialog(user, accountMessage));
    const support = makeTag("button", "small-action", "Access support");
    support.type = "button";
    support.addEventListener("click", async () => {
      try {
        const result = await requestJson(`/api/admin/users/${encodeURIComponent(user.id)}/support-access`, {
          method: "POST",
          body: JSON.stringify({ reason: "Administrator support review" }),
        });
        setMessage(accountMessage, `${result.recordedTarget} support access was approved and logged for ${result.actor}.`);
      } catch (error) {
        setMessage(accountMessage, error.message, true);
      }
    });
    const remove = makeTag("button", "small-action small-action-danger", "Delete");
    remove.type = "button";
    remove.addEventListener("click", () => void deleteUser(user));
    controls.append(role, subsidiary, gender, status, save, freeze, reset, support, remove);
    card.append(details, controls);
    userList.append(card);
  }
}

async function loadLocations() {
  setMessage(dashboardMessage, "");
  try {
    const result = await requestJson("/api/admin/locations");
    locations = result;
    renderLocations();
    setMessage(dashboardMessage, "");
  } catch (error) {
    setMessage(dashboardMessage, error.message, true);
    if (error.message.includes("sign in again")) showLogin();
  }
}

async function loadBoardMembers() {
  try {
    const result = await requestJson("/api/admin/board-members");
    boardMembers = result.members;
    hierarchyGroups = result.groups;
    addSelectOptions(document.querySelector("#board-member-group"), hierarchyGroups.map((group) => [group, group]));
    renderBoardMembers();
  } catch (error) {
    setMessage(boardMessage, error.message, true);
  }
}

async function loadProgrammes() {
  try {
    const [programmeList, teacherAssignments] = await Promise.all([
      requestJson("/api/admin/programmes"),
      requestJson("/api/admin/programme-teachers"),
    ]);
    programmes = programmeList;
    activeCourseTeachers = teacherAssignments.teachers;
    programmeTeacherAssignments = teacherAssignments.assignments;
    modulesByProgramme = new Map();
    await Promise.all(programmes.map(async (programme) => {
      modulesByProgramme.set(
        programme.id,
        await requestJson(`/api/admin/programmes/${encodeURIComponent(programme.id)}/modules`),
      );
    }));
    const moduleProgrammeSelect = document.querySelector("#module-programme");
    moduleProgrammeSelect.disabled = false;
    addSelectOptions(
      moduleProgrammeSelect,
      programmes.map((programme) => [programme.id, programme.title]),
      programmes[0]?.id || "",
    );
    renderCourses();
    void loadAdminCourseUploads();
    return true;
  } catch (error) {
    setMessage(courseMessage, error.message, true);
    return false;
  }
}

async function saveProgrammeTeacher(programme, select, button) {
  const teacherId = select.value;
  const existingAssignment = programmeTeacherAssignments.find((item) =>
    item.programmeId === programme.id);
  const changingAssignedTeacher = Boolean(existingAssignment?.teacherId &&
    existingAssignment.teacherId !== teacherId);
  if (changingAssignedTeacher && existingAssignment.learnerCount > 0) {
    const confirmed = await window.tgfDialogs.confirm(
      `This course has ${existingAssignment.learnerCount} enrolled learner${existingAssignment.learnerCount === 1 ? "" : "s"}. Removing or changing the assignment will revoke the current teacher's management access, but course content and learner enrollments will be kept. Continue?`,
    );
    if (!confirmed) {
      select.value = existingAssignment.teacherId;
      return;
    }
  }
  button.disabled = true;
  try {
    await requestJson("/api/admin/programme-teachers", {
      method: "PUT",
      body: JSON.stringify({ programmeId: programme.id, teacherId }),
    });
    if (!(await loadProgrammes())) {
      setMessage(courseMessage, "The save request succeeded, but the assignment list could not be refreshed. Reload the page to verify it.", true);
      button.disabled = false;
      return;
    }
    const savedAssignment = programmeTeacherAssignments.find((item) => item.programmeId === programme.id);
    if ((savedAssignment?.teacherId || "") !== teacherId) {
      setMessage(courseMessage, "The assignment did not appear after refreshing. It was not saved; please try again.", true);
      return;
    }
    setMessage(courseMessage, teacherId
      ? `Teacher assigned to ${programme.title}.`
      : `Teacher assignment removed from ${programme.title}.`);
  } catch (error) {
    setMessage(courseMessage, error.message, true);
    button.disabled = false;
  }
}

function renderCurriculumDraft(curriculum, editable = false) {
  const preview = makeTag("details", "course-curriculum-preview");
  preview.append(makeTag("summary", "", editable
    ? "Review and edit generated modules and daily lessons"
    : "Review generated modules and weekly lessons"));
  const addDraftField = (parent, labelText, value, path) => {
    const label = makeTag("label", "course-draft-editor-field", labelText);
    const input = document.createElement("textarea");
    input.value = window.tgfSafeText ? window.tgfSafeText(value) : typeof value === "string" ? value : "";
    input.rows = Math.min(8, Math.max(2, Math.ceil(input.value.length / 90)));
    input.dataset.draftPath = path.join(".");
    input.setAttribute("aria-label", labelText);
    label.append(input);
    parent.append(label);
  };
  if (curriculum?.sourceExtractionFallback) {
    preview.append(makeTag(
      "p",
      "material-ai-message is-wide is-warning",
      "The platform could not extract text from this source. It created a five-day page schedule where page information was available. Review every daily assignment against the original before approving.",
    ));
  }
  if (curriculum?.sourceContentWarning) {
    preview.append(makeTag(
      "p",
      "material-ai-message is-wide is-warning",
      curriculum.sourceContentWarning,
    ));
  }
  for (const [moduleIndex, module] of (curriculum?.modules || []).entries()) {
    const moduleDetails = makeTag("details", "course-draft-module");
    const moduleTitle = window.tgfSafeText ? window.tgfSafeText(module.title) : typeof module.title === "string" ? module.title.trim() : "";
    moduleDetails.append(makeTag("summary", "", moduleTitle
      ? `Module ${moduleIndex + 1}: ${moduleTitle}`
      : `Module ${moduleIndex + 1}`));
    if (editable) {
      addDraftField(moduleDetails, "Module title", module.title, ["modules", moduleIndex, "title"]);
      addDraftField(moduleDetails, "Module description", module.description, ["modules", moduleIndex, "description"]);
    } else {
      moduleDetails.append(makeTag("p", "admin-location-subtitle", module.description));
    }
    for (const [weekIndex, week] of (module.weeks || []).entries()) {
      const weekDetails = makeTag("details", "course-draft-week");
      const weekTitle = window.tgfSafeText ? window.tgfSafeText(week.title) : typeof week.title === "string" ? week.title.trim() : "";
      weekDetails.append(makeTag("summary", "", weekTitle
        ? `Week ${weekIndex + 1}: ${weekTitle}`
        : `Week ${weekIndex + 1}`));
      if (editable) {
        addDraftField(weekDetails, "Week title", week.title,
          ["modules", moduleIndex, "weeks", weekIndex, "title"]);
        addDraftField(weekDetails, "Week description", week.description,
          ["modules", moduleIndex, "weeks", weekIndex, "description"]);
        addDraftField(weekDetails, "Week learning objectives", week.learningObjectives,
          ["modules", moduleIndex, "weeks", weekIndex, "learningObjectives"]);
      } else {
        const weekObjectives = window.tgfSafeText
          ? window.tgfSafeText(week.learningObjectives)
          : typeof week.learningObjectives === "string" ? week.learningObjectives.trim() : "";
        weekDetails.append(
          makeTag("p", "", week.description),
          ...(weekObjectives
            ? [makeTag("p", "admin-location-subtitle", `Objectives: ${weekObjectives}`)]
            : []),
        );
      }
      if (Array.isArray(week.days) && week.days.length === 5) {
        const days = makeTag("div", "module-week-days");
        for (const [dayIndex, day] of week.days.entries()) {
          const dayNumber = Number.isInteger(day.dayNumber) ? day.dayNumber : dayIndex + 1;
          const title = window.tgfSafeText ? window.tgfSafeText(day.title) : typeof day.title === "string" ? day.title.trim() : "";
          const objectives = window.tgfSafeText ? window.tgfSafeText(day.learningObjectives) : typeof day.learningObjectives === "string" ? day.learningObjectives.trim() : "";
          const outline = window.tgfSafeText ? window.tgfSafeText(day.contentOutline || day.lessonContent) : typeof (day.contentOutline || day.lessonContent) === "string" ? (day.contentOutline || day.lessonContent).trim() : "";
          const missing = [
            !title || /^Day [1-5]$/i.test(title) ? "a descriptive title" : "",
            !objectives ? "learning objectives" : "",
            !outline ? "a content outline" : "",
          ].filter(Boolean);
          const pageLabel = day.sourcePageStart
            ? day.sourcePageStart === day.sourcePageEnd
              ? `Page ${day.sourcePageStart}`
              : `Pages ${day.sourcePageStart}-${day.sourcePageEnd}`
            : "Source pages to verify";
          const dayCard = makeTag("section", `module-week-day${missing.length ? " is-incomplete" : ""}`);
          if (missing.length) {
            dayCard.append(makeTag(
              "p",
              "course-draft-incomplete",
              `Needs attention: ${missing.join(", ")}.`,
            ));
          }
          if (editable) {
            addDraftField(dayCard, `Day ${dayNumber} title`, day.title,
              ["modules", moduleIndex, "weeks", weekIndex, "days", dayIndex, "title"]);
            addDraftField(dayCard, "Learning objectives", day.learningObjectives,
              ["modules", moduleIndex, "weeks", weekIndex, "days", dayIndex, "learningObjectives"]);
            addDraftField(dayCard, "Content outline", day.contentOutline,
              ["modules", moduleIndex, "weeks", weekIndex, "days", dayIndex, "contentOutline"]);
          } else {
            dayCard.append(
              makeTag("h5", "", `${title || `Day ${dayNumber}`} · ${pageLabel}`),
              ...(objectives ? [makeTag("p", "admin-location-subtitle", `Learning objectives: ${objectives}`)] : []),
              ...(outline ? [makeTag("div", "module-week-day-content", outline)] : []),
            );
          }
          days.append(dayCard);
        }
        weekDetails.append(days);
      } else {
        weekDetails.append(makeTag("div", "module-week-lesson", week.lessonContent));
      }
      moduleDetails.append(weekDetails);
    }
    moduleDetails.append(makeTag("h4", "", "Capstone prompt"));
    if (editable) {
      addDraftField(moduleDetails, "Capstone prompt", module.capstonePrompt,
        ["modules", moduleIndex, "capstonePrompt"]);
    } else {
      moduleDetails.append(makeTag("p", "", module.capstonePrompt));
    }
    preview.append(moduleDetails);
  }
  return preview;
}

function renderAdminCourseUploads() {
  courseSubmissionList.replaceChildren();
  if (!courseSubmissions.length) {
    courseSubmissionList.append(makeTag("p", "admin-empty", "No teacher uploads found."));
    return;
  }
  for (const submission of courseSubmissions) {
    const card = makeTag("article", "admin-user course-submission-card");
    const details = makeTag("div", "admin-user-details");
    details.append(
      makeTag("h3", "", submission.title),
      makeTag("p", "admin-location-subtitle", `${submission.teacherName} · ${submission.programmeTitle}`),
      makeTag("span", submission.reviewStatus === "approved" ? "visibility-badge" : "visibility-badge is-hidden",
        submission.reviewStatus),
    );
    const fileLink = document.createElement("a");
    fileLink.className = "small-action";
    fileLink.href = submission.fileUrl;
    fileLink.target = "_blank";
    fileLink.rel = "noopener noreferrer";
    fileLink.textContent = `Open ${submission.originalFilename}`;
    details.append(fileLink);

    const controls = makeTag("div", "admin-user-controls");
    const remove = makeTag("button", "small-action small-action-danger", "Delete upload");
    remove.type = "button";
    remove.setAttribute("aria-label", `Delete uploaded file ${submission.title}`);
    remove.addEventListener("click", () => void deleteAdminCourseUpload(submission, remove));
    controls.append(remove);
    card.append(details, controls);
    courseSubmissionList.append(card);
  }
}

async function loadAdminCourseUploads() {
  courseReviewListActive = false;
  setMessage(courseSubmissionsMessage, "");
  try {
    courseSubmissions = await requestJson("/api/admin/course-submissions");
    renderAdminCourseUploads();
    setMessage(courseSubmissionsMessage, "");
    return true;
  } catch (error) {
    setMessage(courseSubmissionsMessage, error.message, true);
    courseSubmissionList.replaceChildren(makeTag("p", "admin-empty", "Course uploads are unavailable."));
    return false;
  }
}

async function deleteAdminCourseUpload(submission, button) {
  if (!(await window.tgfDialogs.confirm(
    `Permanently delete "${submission.title}" and its uploaded file? This cannot be undone.`,
  ))) return;
  button.disabled = true;
  try {
    await requestJson(`/api/admin/course-submissions/${encodeURIComponent(submission.id)}`, {
      method: "DELETE",
    });
    const refreshed = await loadAdminCourseUploads();
    setMessage(
      courseSubmissionsMessage,
      refreshed
        ? `${submission.title} and its uploaded file were permanently deleted.`
        : `${submission.title} was deleted, but the uploads list could not be refreshed.`,
      !refreshed,
    );
  } catch (error) {
    setMessage(courseSubmissionsMessage, error.message, true);
    button.disabled = false;
  }
}

function renderCourseSubmissions() {
  courseSubmissionList.replaceChildren();
  if (!courseSubmissions.length) {
    courseSubmissionList.append(makeTag("p", "admin-empty", "No course documents are waiting for curriculum review."));
    return;
  }
  for (const submission of courseSubmissions) {
    const card = makeTag("article", "admin-user course-submission-card");
    const details = makeTag("div", "admin-user-details");
    details.append(
      makeTag("h3", "", submission.title),
      makeTag("p", "admin-location-subtitle",
        `${submission.teacherName} · ${submission.programmeTitle}`),
      makeTag("span", submission.reviewStatus === "approved" ? "visibility-badge" : "visibility-badge is-hidden",
        submission.reviewStatus),
    );
    const fileLink = document.createElement("a");
    fileLink.className = "small-action";
    fileLink.href = submission.fileUrl;
    fileLink.target = "_blank";
    fileLink.rel = "noopener noreferrer";
    fileLink.textContent = `Open ${submission.originalFilename}`;
    details.append(fileLink);
    if (submission.adminFeedback) details.append(makeTag("p", "admin-location-subtitle", submission.adminFeedback));
    if (submission.generationError) details.append(makeTag(
      "p",
      "admin-message is-error",
      "The course draft could not be prepared. Review the source file or try again.",
    ));
    card.append(details);
    if (submission.contentType?.startsWith("video/")) {
      const video = makeTag("video", "course-source-video");
      video.controls = true;
      video.preload = "metadata";
      video.src = submission.fileUrl;
      video.setAttribute("aria-label", submission.title);
      card.append(video);
    } else if (submission.contentType?.startsWith("image/")) {
      const image = makeTag("img", "course-source-image");
      image.src = submission.fileUrl;
      image.alt = submission.title;
      image.loading = "lazy";
      card.append(image);
    }

    if (submission.curriculumDraft) card.append(renderCurriculumDraft(submission.curriculumDraft, true));
    if (["pending", "drafted"].includes(submission.reviewStatus)) {
      const controls = makeTag("div", "admin-user-controls");
      const durationLabel = makeTag("label", "", "Course duration");
      const duration = document.createElement("select");
      duration.setAttribute("aria-label", `Module count for ${submission.title}`);
      addSelectOptions(duration, [
        ["", "Select modules"],
        ...Array.from({ length: 8 }, (_, index) => [String(index + 1), `${index + 1} ${index === 0 ? "module" : "modules"}`]),
      ], String(submission.moduleCount || ""));
      duration.required = true;
      durationLabel.append(duration);
      const generate = makeTag("button", "small-action", submission.reviewStatus === "drafted"
        ? "Regenerate course draft"
        : submission.generationError
          ? "Retry course draft"
          : "Generate course draft");
      generate.type = "button";
      generate.addEventListener("click", () =>
        void generateCourseDraft(submission, duration, generate));
      controls.append(durationLabel, generate);
      if (submission.reviewStatus === "drafted") {
        const saveDraft = makeTag("button", "small-action", "Save draft edits");
        saveDraft.type = "button";
        saveDraft.addEventListener("click", () =>
          void saveCourseDraftEdits(submission, card, saveDraft));
        controls.append(saveDraft);
        const approve = makeTag("button", "small-action", "Approve and publish");
        approve.type = "button";
        approve.addEventListener("click", () =>
          void reviewCourseSubmission(submission, "approve", approve));
        controls.append(approve);
      }
      const reject = makeTag("button", "small-action small-action-danger", "Reject");
      reject.type = "button";
      reject.addEventListener("click", () =>
        void reviewCourseSubmission(submission, "reject", reject));
      controls.append(reject);
      card.append(controls);
    } else if (submission.reviewStatus === "generating") {
      card.append(makeTag(
        "p",
        "admin-message",
        "Your draft is being prepared. Refresh its status to check for updates.",
      ));
      const refreshStatus = makeTag("button", "small-action dashboard-refresh-action", "Refresh status");
      refreshStatus.type = "button";
      refreshStatus.addEventListener("click", () => void loadCourseSubmissions());
      card.append(refreshStatus);
    }
    courseSubmissionList.append(card);
  }
}

async function loadCourseSubmissions() {
  if (courseSubmissionLoadInFlight) return;
  courseReviewListActive = true;
  courseSubmissionLoadInFlight = true;
  try {
    courseSubmissions = await requestJson("/api/admin/course-submissions");
    renderCourseSubmissions();
    const activeJobs = courseSubmissions.filter((submission) => submission.reviewStatus === "generating");
    if (activeJobs.length) {
      courseGenerationInProgress = true;
      activeJobs.forEach((submission) => courseGenerationJobIds.add(submission.id));
      const current = activeJobs[0];
      setMessage(
        courseSubmissionsMessage,
        `Generating your draft... ${current.generationProgress || 0} of ${current.moduleCount} modules complete.`,
      );
    } else {
      if (courseGenerationInProgress) {
        const failed = courseSubmissions.find((submission) =>
          courseGenerationJobIds.has(submission.id) && submission.generationError);
        setMessage(courseSubmissionsMessage, failed
          ? failed.generationError
          : "Draft generated. Review the daily lessons and capstones before approving.");
      } else {
        setMessage(courseSubmissionsMessage, "");
      }
      courseGenerationInProgress = false;
      courseGenerationJobIds.clear();
    }
  } catch (error) {
    setMessage(courseSubmissionsMessage, error.message, true);
    courseSubmissionList.replaceChildren(makeTag("p", "admin-empty", "Course submissions are unavailable."));
  } finally {
    courseSubmissionLoadInFlight = false;
  }
}

async function generateCourseDraft(submission, duration, button) {
  const moduleCount = Number(duration.value);
  if (!Number.isInteger(moduleCount) || moduleCount < 1 || moduleCount > 8) {
    setMessage(courseSubmissionsMessage, "Choose a course duration between 1 and 8 modules.", true);
    duration.focus();
    return;
  }
  button.disabled = true;
  setMessage(courseSubmissionsMessage, "Generating your draft...");
  try {
    await requestJson(`/api/admin/course-submissions/${encodeURIComponent(submission.id)}/generate`, {
      method: "POST",
      body: JSON.stringify({ moduleCount }),
    });
    courseGenerationInProgress = true;
    courseGenerationJobIds.add(submission.id);
    await loadCourseSubmissions();
  } catch (error) {
    setMessage(courseSubmissionsMessage, error.message, true);
    button.disabled = false;
  }
}

async function saveCourseDraftEdits(submission, card, button) {
  const curriculum = JSON.parse(JSON.stringify(submission.curriculumDraft));
  for (const field of card.querySelectorAll("[data-draft-path]")) {
    const path = field.dataset.draftPath.split(".");
    let target = curriculum;
    for (const part of path.slice(0, -1)) target = target[part];
    target[path[path.length - 1]] = field.value;
  }
  button.disabled = true;
  try {
    await requestJson(`/api/admin/course-submissions/${encodeURIComponent(submission.id)}/review`, {
      method: "POST",
      body: JSON.stringify({ action: "save_draft", curriculum }),
    });
    await loadCourseSubmissions();
    setMessage(courseSubmissionsMessage, "Draft edits saved. Review them before approving.");
  } catch (error) {
    setMessage(courseSubmissionsMessage, error.message, true);
    button.disabled = false;
  }
}

async function reviewCourseSubmission(submission, action, button) {
  let feedback = "";
  if (action === "reject") {
    feedback = await window.tgfDialogs.prompt(`Why is "${submission.title}" being rejected?`);
    if (feedback === null) return;
    feedback = feedback.trim();
    if (feedback.length < 5 || feedback.length > 2000) {
      setMessage(courseSubmissionsMessage, "Enter rejection feedback between 5 and 2000 characters.", true);
      return;
    }
  } else if (!(await window.tgfDialogs.confirm(
    `Approve this ${submission.moduleCount}-module curriculum and release its first module to enrolled learners?`,
  ))) {
    return;
  }
  button.disabled = true;
  try {
    await requestJson(`/api/admin/course-submissions/${encodeURIComponent(submission.id)}/review`, {
      method: "POST",
      body: JSON.stringify({ action, feedback }),
    });
    await Promise.all([loadCourseSubmissions(), loadProgrammes()]);
    setMessage(courseSubmissionsMessage, action === "approve"
      ? "Curriculum approved. The first module is now available to enrolled learners."
      : "Course submission rejected. The teacher can review your feedback.");
  } catch (error) {
    setMessage(courseSubmissionsMessage, error.message, true);
    button.disabled = false;
  }
}

function openBoardEditor(member = null) {
  setMessage(boardFormMessage, "");
  boardForm.reset();
  document.querySelector("#board-form-heading").textContent =
    member ? `Edit ${member.fullName}` : "Add a board member";
  document.querySelector("#board-member-id").value = member?.id || "";
  document.querySelector("#board-member-name").value = member?.fullName || "";
  document.querySelector("#board-member-title").value = member?.positionTitle || "";
  addSelectOptions(
    document.querySelector("#board-member-group"),
    hierarchyGroups.map((group) => [group, group]),
    member?.hierarchyGroup || hierarchyGroups[0],
  );
  document.querySelector("#board-member-bio").value = member?.biography || "";
  document.querySelector("#board-member-order").value = String(member?.sortOrder ?? boardMembers.length + 1);
  document.querySelector("#board-member-active").checked = member?.isActive ?? true;
  boardPhotoUrl.value = member?.photoUrl || "";
  boardPhoto.value = "";
  boardPhotoPreview.src = boardPhotoUrl.value;
  boardPhotoPreviewWrap.hidden = !boardPhotoUrl.value;
  boardForm.hidden = false;
  boardForm.scrollIntoView({ behavior: "smooth", block: "start" });
}

async function removeBoardMember(member) {
  if (!(await window.tgfDialogs.confirm(`Delete ${member.fullName}'s public profile?`))) return;
  try {
    await requestJson(`/api/admin/board-members/${encodeURIComponent(member.id)}`, { method: "DELETE" });
    boardMembers = boardMembers.filter((entry) => entry.id !== member.id);
    renderBoardMembers();
    setMessage(boardMessage, `${member.fullName}'s profile was deleted.`);
  } catch (error) {
    setMessage(boardMessage, error.message, true);
  }
}

async function toggleProgramme(programme) {
  try {
    await requestJson(`/api/admin/programmes/${encodeURIComponent(programme.id)}`, {
      method: "PATCH",
      body: JSON.stringify({ ...programme, isActive: !programme.isActive }),
    });
    await loadProgrammes();
    setMessage(courseMessage, `${programme.title} enrollment was updated.`);
  } catch (error) {
    setMessage(courseMessage, error.message, true);
  }
}

async function trashProgramme(programme) {
  const learnerCount = Number(programme.enrollmentCount || 0);
  if (!(await window.tgfDialogs.confirm(
    `Move "${programme.title}" and its generated course content to recoverable trash? ` +
    `Learner history and payment records will be preserved${learnerCount > 0 ? ` for ${learnerCount} learner(s)` : ""}. ` +
    "Learners will lose course access until the course is restored.",
  ))) return;
  try {
    await requestJson(`/api/admin/programmes/${encodeURIComponent(programme.id)}`, {
      method: "DELETE",
    });
    await loadProgrammes();
    await loadAdminTrash();
    setMessage(courseMessage, `${programme.title} was moved to recoverable trash.`);
  } catch (error) {
    setMessage(courseMessage, error.message, true);
  }
}

function createModuleWeeksEditor(module) {
  const form = makeTag("form", "admin-form weekly-plan-editor");
  form.hidden = true;
  form.append(makeTag("h4", "", "Four-week learning plan"));
  const weeks = Array.from({ length: 4 }, (_, index) => {
    const weekNumber = index + 1;
    const savedWeek = module.weeks?.find((week) => week.weekNumber === weekNumber);
    const fieldset = document.createElement("fieldset");
    fieldset.className = "weekly-plan-block";
    const legend = document.createElement("legend");
    legend.textContent = `Week ${weekNumber}`;
    fieldset.append(legend);

    const title = document.createElement("input");
    title.type = "text";
    title.maxLength = 120;
    title.required = true;
    title.value = savedWeek?.title || `Week ${weekNumber}`;
    title.setAttribute("aria-label", `Week ${weekNumber} title`);
    const description = document.createElement("textarea");
    description.maxLength = 2000;
    description.rows = 2;
    description.value = savedWeek?.description || "";
    description.setAttribute("aria-label", `Week ${weekNumber} learning activities`);
    const objectives = document.createElement("textarea");
    objectives.maxLength = 2000;
    objectives.rows = 2;
    objectives.value = savedWeek?.learningObjectives || "";
    objectives.setAttribute("aria-label", `Week ${weekNumber} learning objectives`);
    const releaseDate = document.createElement("input");
    releaseDate.type = "date";
    releaseDate.value = savedWeek?.availableAt ? savedWeek.availableAt.slice(0, 10) : "";
    releaseDate.setAttribute("aria-label", `Week ${weekNumber} release date`);

    for (const [labelText, control] of [
      ["Title", title],
      ["Learning activities", description],
      ["Learning objectives", objectives],
      ["Release date (optional)", releaseDate],
    ]) {
      const label = document.createElement("label");
      label.textContent = labelText;
      label.append(control);
      fieldset.append(label);
    }
    return { fieldset, title, description, objectives, releaseDate };
  });
  form.append(...weeks.map((week) => week.fieldset));
  const message = makeTag("p", "admin-message");
  message.setAttribute("role", "status");
  const save = makeTag("button", "button button-orange", "Save weekly plan");
  save.type = "submit";
  form.append(message, save);
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (!form.reportValidity()) return;
    save.disabled = true;
    try {
      await requestJson(`/api/admin/modules/${encodeURIComponent(module.id)}/weeks`, {
        method: "PUT",
        body: JSON.stringify({
          weeks: weeks.map((week) => ({
            title: week.title.value,
            description: week.description.value,
            learningObjectives: week.objectives.value,
            availableAt: week.releaseDate.value,
          })),
        }),
      });
      await loadProgrammes();
      setMessage(courseMessage, `${module.title} weekly plan saved.`);
    } catch (error) {
      setMessage(message, error.message, true);
    } finally {
      save.disabled = false;
    }
  });
  return form;
}

async function toggleModuleRelease(module) {
  try {
    await requestJson(`/api/admin/modules/${encodeURIComponent(module.id)}`, {
      method: "PATCH",
      body: JSON.stringify({
        title: module.title,
        description: module.description,
        lessonContent: module.lessonContent,
        meetingUrl: module.meetingUrl,
        position: module.position,
        isReleased: !module.isReleased,
      }),
    });
    await loadProgrammes();
    setMessage(courseMessage, `${module.title} is now ${module.isReleased ? "locked" : "released"}.`);
  } catch (error) {
    setMessage(courseMessage, error.message, true);
  }
}

function resetModuleEditor() {
  moduleForm.reset();
  document.querySelector("#module-id").value = "";
  document.querySelector("#module-position").value = "1";
  document.querySelector("#module-programme").disabled = false;
  document.querySelector("#module-form-heading").textContent = "Add a module";
  document.querySelector("#save-module").firstChild.textContent = "Add module ";
  document.querySelector("#cancel-module-edit").hidden = true;
  document.querySelector("#module-released").checked = false;
  addSelectOptions(
    document.querySelector("#module-programme"),
    programmes.map((programme) => [programme.id, programme.title]),
    programmes[0]?.id || "",
  );
}

function openModuleEditor(programme, module) {
  document.querySelector("#module-id").value = module.id;
  document.querySelector("#module-programme").replaceChildren(
    ...programmes.map((item) => {
      const option = document.createElement("option");
      option.value = item.id;
      option.textContent = item.title;
      option.selected = item.id === programme.id;
      return option;
    }),
  );
  document.querySelector("#module-programme").disabled = true;
  document.querySelector("#module-title").value = module.title;
  document.querySelector("#module-description").value = module.description;
  document.querySelector("#module-content").value = module.lessonContent;
  document.querySelector("#module-meeting-url").value = module.meetingUrl;
  document.querySelector("#module-position").value = String(module.position);
  document.querySelector("#module-released").checked = module.isReleased;
  document.querySelector("#module-form-heading").textContent = `Edit ${module.title}`;
  document.querySelector("#save-module").firstChild.textContent = "Save module ";
  document.querySelector("#cancel-module-edit").hidden = false;
  setMessage(moduleFormMessage, "");
  moduleForm.scrollIntoView({ behavior: "smooth", block: "center" });
}

async function loadUsers() {
  try {
    users = await requestJson("/api/admin/users");
    renderUsers();
  } catch (error) {
    setMessage(accountMessage, error.message, true);
  }
}

function renderAdminStudents() {
  studentList.replaceChildren();
  const inClassCount = adminStudents.filter((student) => student.isInClass).length;
  document.querySelector("#student-total-count").textContent = String(adminStudents.length);
  document.querySelector("#student-in-class-count").textContent = String(inClassCount);

  const query = studentSearch.value.trim().toLowerCase();
  const status = studentStatusFilter.value;
  const programme = studentProgrammeFilter.value;
  const filtered = adminStudents.filter((student) => {
    const matchesText = !query || `${student.fullName} ${student.email}`.toLowerCase().includes(query);
    const matchesProgramme = programme === "all" ||
      student.programmeTitles.includes(programme);
    const matchesStatus = status === "all" ||
      (status === "in-class" && student.isInClass) ||
      (status === "active" && !student.isFrozen) ||
      (status === "suspended" && student.isFrozen);
    return matchesText && matchesProgramme && matchesStatus;
  });

  if (!filtered.length) {
    studentList.append(makeTag("p", "admin-empty", adminStudents.length
      ? "No students match these filters."
      : "No student accounts have been registered yet."));
    return;
  }

  for (const student of filtered) {
    const row = makeTag("article", "student-roster-row");
    const identity = makeTag("div", "student-roster-identity");
    const registered = new Intl.DateTimeFormat("en-CM", {
      dateStyle: "medium",
      timeStyle: "short",
    }).format(new Date(student.registeredAt));
    identity.append(
      makeTag("h3", "", student.fullName),
      makeTag("p", "admin-location-subtitle", student.email),
      makeTag("p", "admin-location-subtitle", `Registered ${registered}`),
      makeTag(
        "p",
        "admin-location-subtitle",
        `Programme groups: ${student.programmeTitles.length ? student.programmeTitles.join(" · ") : "Not enrolled"}`,
      ),
    );
    if (student.isFrozen && student.freezeReason) {
      identity.append(makeTag("p", "admin-message is-error", `Suspension reason: ${student.freezeReason}`));
    }

    const statusWrap = makeTag("div", "student-roster-status");
    statusWrap.append(makeTag(
      "span",
      student.isFrozen ? "visibility-badge is-hidden" : "visibility-badge",
      student.isFrozen ? "Suspended" : "Active",
    ));
    statusWrap.append(makeTag(
      "span",
      student.isInClass ? "class-presence-badge is-present" : "class-presence-badge",
      student.isInClass ? `In class now · ${student.activeClassTitle}` : "Not in class",
    ));

    const actions = makeTag("div", "student-roster-actions");
    const modules = makeTag("button", "small-action", "Manage modules");
    modules.type = "button";
    modules.addEventListener("click", () => void openStudentModuleControls(student));
    const suspension = makeTag(
      "button",
      student.isFrozen ? "small-action" : "small-action small-action-danger",
      student.isFrozen ? "Unsuspend" : "Suspend",
    );
    suspension.type = "button";
    suspension.addEventListener("click", () => void toggleStudentSuspension(student, suspension));
    const remove = makeTag("button", "small-action small-action-danger", "Delete account");
    remove.type = "button";
    remove.addEventListener("click", () => void deleteUser(student, studentsMessage));
    actions.append(modules, suspension, remove);
    row.append(identity, statusWrap, actions);
    studentList.append(row);
  }
}

async function loadAdminStudents() {
  try {
    const result = await requestJson("/api/admin/students");
    const changed = result.students.length !== adminStudents.length || result.students.some((student, index) => {
      const current = adminStudents[index];
      return !current || current.id !== student.id || current.fullName !== student.fullName ||
        current.email !== student.email || current.isFrozen !== student.isFrozen ||
        current.registeredAt !== student.registeredAt || current.isInClass !== student.isInClass ||
        current.activeClassTitle !== student.activeClassTitle ||
        JSON.stringify(current.programmeTitles) !== JSON.stringify(student.programmeTitles);
    });
    adminStudents = result.students;
    const selectedProgramme = studentProgrammeFilter.value;
    const programmeNames = [...new Set(adminStudents.flatMap((student) => student.programmeTitles))].sort();
    addSelectOptions(
      studentProgrammeFilter,
      [["all", "All programmes"], ...programmeNames.map((name) => [name, name])],
      programmeNames.includes(selectedProgramme) ? selectedProgramme : "all",
    );
    document.querySelector("#student-recent-count").textContent = String(result.recentRegistrationCount);
    if (changed) renderAdminStudents();
    setMessage(studentsMessage, "");
  } catch (error) {
    setMessage(studentsMessage, error.message, true);
  }
}

async function toggleStudentSuspension(student, button) {
  const freezeReason = student.isFrozen
    ? ""
    : (await window.tgfDialogs.prompt(`Why are you suspending ${student.fullName}?`, ""))?.trim();
  if (!student.isFrozen && !freezeReason) {
    setMessage(studentsMessage, "Enter a reason to suspend this account.", true);
    return;
  }
  button.disabled = true;
  setMessage(studentsMessage, `${student.isFrozen ? "Restoring" : "Suspending"} ${student.fullName}…`);
  try {
    const result = await requestJson(`/api/admin/users/${encodeURIComponent(student.id)}`, {
      method: "PATCH",
      body: JSON.stringify({
        fullName: student.fullName,
        email: student.email,
        role: "learner",
        subsidiary: "tgfvp",
        isFrozen: !student.isFrozen,
        ...(freezeReason ? { freezeReason } : {}),
      }),
    });
    users = users.map((user) => user.id === student.id ? result.user : user);
    adminStudents = adminStudents.map((item) => item.id === student.id
      ? { ...item, isFrozen: result.user.isFrozen, freezeReason: result.user.freezeReason }
      : item);
    renderAdminStudents();
    renderUsers();
    setMessage(studentsMessage, `${student.fullName} is ${result.user.isFrozen ? "suspended" : "active"}.`);
  } catch (error) {
    setMessage(studentsMessage, error.message, true);
    button.disabled = false;
  }
}

async function openStudentModuleControls(student) {
  studentModuleControls.hidden = false;
  studentModuleControls.dataset.studentId = student.id;
  document.querySelector("#student-module-heading").textContent = `Module access · ${student.fullName}`;
  studentModuleList.replaceChildren();
  setMessage(studentModuleMessage, "");
  try {
    const programmes = await requestJson(`/api/admin/students/${encodeURIComponent(student.id)}/modules`);
    const modules = programmes.flatMap((programme) => programme.modules.map((module) => ({
      ...module,
      programmeTitle: programme.title,
    })));
    if (!modules.length) {
      studentModuleList.append(makeTag("p", "admin-empty", "This student has no approved programme modules yet."));
      setMessage(studentModuleMessage, "");
      studentModuleControls.scrollIntoView({ behavior: "smooth", block: "nearest" });
      return;
    }
    for (const module of modules) {
      const row = makeTag("article", "student-module-row");
      const details = makeTag("div", "student-module-details");
      details.append(
        makeTag("h4", "", module.title),
        makeTag("p", "admin-location-subtitle", `${module.programmeTitle} · Module ${module.position}${module.completed ? " · Completed" : ""}`),
      );
      const access = document.createElement("select");
      access.setAttribute("aria-label", `Access for ${module.title}`);
      addSelectOptions(access, [
        ["default", "Default progression"],
        ["unlocked", "Unlock for student"],
        ["blocked", "Block for student"],
      ], module.accessState);
      access.addEventListener("change", () => void saveStudentModuleAccess(student, module, access));
      row.append(details, access);
      studentModuleList.append(row);
    }
    setMessage(studentModuleMessage, "");
    studentModuleControls.scrollIntoView({ behavior: "smooth", block: "nearest" });
  } catch (error) {
    setMessage(studentModuleMessage, error.message, true);
  }
}

async function saveStudentModuleAccess(student, module, select) {
  select.disabled = true;
  try {
    await requestJson(
      `/api/admin/students/${encodeURIComponent(student.id)}/modules/${encodeURIComponent(module.id)}`,
      {
        method: "PATCH",
        body: JSON.stringify({ accessState: select.value }),
      },
    );
    setMessage(studentModuleMessage, `${module.title} access saved for ${student.fullName}.`);
  } catch (error) {
    setMessage(studentModuleMessage, error.message, true);
  } finally {
    select.disabled = false;
  }
}

async function saveUser(
  user,
  role,
  subsidiary,
  isFrozen = user.isFrozen,
  resetPassword = false,
  messageTarget = accountMessage,
  password = null,
  gender = user.gender || "unspecified",
  freezeReason = "",
) {
  setMessage(messageTarget, `Updating ${user.fullName}…`);
  try {
    const result = await requestJson(`/api/admin/users/${encodeURIComponent(user.id)}`, {
      method: "PATCH",
      body: JSON.stringify({
        fullName: user.fullName,
        email: user.email,
        role,
        subsidiary,
        gender,
        isFrozen,
        resetPassword,
        ...(freezeReason ? { freezeReason } : {}),
        ...(password ? { password } : {}),
      }),
    });
    users = users.map((item) => (item.id === user.id ? result.user : item));
    renderUsers();
    if (result.temporaryPassword) {
      showCredential(result.user.fullName, result.temporaryPassword, result.user.email, result.user.role);
      setMessage(messageTarget, "Password reset. The temporary password was shown once.");
    } else if (password) {
      showCredential(result.user.fullName, password, result.user.email, result.user.role, false);
      setMessage(messageTarget, "Password updated and active immediately.");
    } else {
      setMessage(messageTarget, `${result.user.fullName} has been updated.`);
    }
    return true;
  } catch (error) {
    setMessage(messageTarget, error.message, true);
    return false;
  }
}

async function deleteUser(user, messageTarget = accountMessage) {
  if (!(await window.tgfDialogs.confirm(
    `Remove ${user.fullName}'s account access and anonymize their account profile? Linked class, learning, attendance, and payment history will be preserved. This cannot be undone.`,
  ))) return false;
  try {
    await requestJson(`/api/admin/users/${encodeURIComponent(user.id)}`, { method: "DELETE" });
    users = users.filter((item) => item.id !== user.id);
    adminStudents = adminStudents.filter((item) => item.id !== user.id);
    renderUsers();
    renderAdminStudents();
    setMessage(messageTarget, `${user.fullName}'s account has been removed. Linked history was preserved.`);
    return true;
  } catch (error) {
    setMessage(messageTarget, error.message, true);
    return false;
  }
}

async function loadSettings() {
  try {
    const settings = await requestJson("/api/admin/site-settings");
    settingsForm.elements.resumptionDate.value = settings.resumptionDate;
    settingsForm.elements.resumptionLabel.value = settings.resumptionLabel;
    settingsForm.elements.accentColor.value = settings.accentColor;
    flyerImageUrl.value = settings.flyerImageUrl;
    flyerDateField.value = settings.flyerDateText;
    flyerPreviewDate.textContent = settings.flyerDateText;
    flyerPreview.src = settings.flyerImageUrl;
    flyerPreviewWrap.hidden = !settings.flyerImageUrl;
  } catch (error) {
    setMessage(settingsMessage, error.message, true);
  }
}

async function loadFlyerHistory() {
  setMessage(flyerHistoryMessage, "");
  flyerHistoryList.replaceChildren();
  try {
    const history = await requestJson("/api/admin/flyer-history");
    if (!history.length) {
      flyerHistoryList.append(makeTag("p", "admin-empty", "No previous flyer versions have been saved."));
    }
    for (const version of history) {
      const card = makeTag("article", "admin-user");
      const details = makeTag("div", "admin-user-details");
      details.append(
        makeTag("h3", "", version.flyerDateText || "Flyer version"),
        makeTag("p", "admin-location-subtitle", `Saved ${new Intl.DateTimeFormat("en-CM", { dateStyle: "medium", timeStyle: "short" }).format(new Date(version.savedAt))} by ${version.changedBy}`),
      );
      const restore = makeTag("button", "small-action", "Load for restore");
      restore.type = "button";
      restore.addEventListener("click", () => {
        flyerImageUrl.value = version.imageUrl;
        flyerDateField.value = version.flyerDateText;
        flyerPreviewDate.textContent = version.flyerDateText;
        flyerPreview.src = version.imageUrl;
        flyerPreviewWrap.hidden = !version.imageUrl;
        setMessage(settingsMessage, "Previous flyer values loaded. Save website settings to publish them.");
        settingsForm.scrollIntoView({ behavior: "smooth", block: "start" });
      });
      card.append(details, restore);
      flyerHistoryList.append(card);
    }
    setMessage(flyerHistoryMessage, "");
  } catch (error) {
    setMessage(flyerHistoryMessage, error.message, true);
    flyerHistoryList.replaceChildren(makeTag("p", "admin-empty", "Flyer version history is unavailable."));
  }
}

function renderEnrollmentRequests(requests) {
  enrollmentList.replaceChildren();
  enrollmentCount.textContent = String(requests.length);
  enrollmentNavCount.textContent = String(requests.length);
  enrollmentNavCount.hidden = requests.length === 0;
  if (!requests.length) {
    enrollmentList.append(makeTag("p", "admin-empty", "There are no enrollment requests waiting for review."));
    return;
  }
  for (const request of requests) {
    const row = makeTag("article", "admin-user enrollment-request");
    const details = makeTag("div", "admin-user-details");
    details.append(
      makeTag("h3", "", request.fullName),
      makeTag("p", "admin-location-subtitle", `${request.email} · ${request.programmeTitle}`),
      makeTag("p", "admin-location-subtitle", `Requested ${new Intl.DateTimeFormat("en-CM", { dateStyle: "medium" }).format(new Date(request.requestedAt))}`),
      makeTag(
        "p",
        "admin-location-subtitle",
        Number(request.registrationFee) > 0
          ? `Registration fee: XAF ${new Intl.NumberFormat("en-CM").format(request.registrationFee)}`
          : "No registration fee",
      ),
    );
    const actions = makeTag("div", "admin-user-controls");
    if (request.paymentId) {
      appendReceiptViewButton(details, request.paymentId);
    } else {
      details.append(makeTag("p", "admin-location-subtitle", "No receipt submitted."));
    }
    const paymentStatus = makeTag(
      "span",
      request.paymentStatus === "approved" || Number(request.registrationFee) === 0
        ? "visibility-badge"
        : "visibility-badge is-hidden",
      request.paymentStatus
        ? request.paymentStatus === "approved"
          ? "Payment verified"
          : request.paymentStatus === "pending"
            ? "Payment pending"
            : `Payment ${request.paymentStatus}`
        : Number(request.registrationFee) === 0
          ? "Payment not required"
          : "Payment evidence missing",
    );
    actions.append(paymentStatus);
    if (request.paymentId && request.paymentStatus === "pending") {
      const verifyPaymentButton = makeTag("button", "small-action", "Mark payment as verified");
      verifyPaymentButton.type = "button";
      verifyPaymentButton.addEventListener("click", () => void reviewPayment({
        fullName: request.fullName,
        paymentId: request.paymentId,
        enrollmentId: request.id,
      }, "approve", verifyPaymentButton));
      const rejectPaymentButton = makeTag("button", "small-action small-action-danger", "Reject payment");
      rejectPaymentButton.type = "button";
      rejectPaymentButton.addEventListener("click", () => void reviewPayment({
        fullName: request.fullName,
        paymentId: request.paymentId,
        enrollmentId: request.id,
      }, "reject", rejectPaymentButton));
      actions.append(verifyPaymentButton, rejectPaymentButton);
    }
    const approveEnrollmentButton = makeTag("button", "small-action enrollment-approve", "Approve enrollment");
    approveEnrollmentButton.type = "button";
    const canApproveEnrollment = Number(request.registrationFee) === 0 || request.paymentStatus === "approved";
    approveEnrollmentButton.disabled = !canApproveEnrollment;
    const approvalReason = !canApproveEnrollment
      ? request.paymentId
        ? "Verify the payment receipt first."
        : "A receipt must be submitted and verified before enrollment approval."
      : "";
    approveEnrollmentButton.title = approvalReason;
    approveEnrollmentButton.addEventListener("click", () =>
      void reviewEnrollment(request, "approve", approveEnrollmentButton));
    const rejectEnrollmentButton = makeTag("button", "small-action small-action-danger", "Reject enrollment");
    rejectEnrollmentButton.type = "button";
    rejectEnrollmentButton.addEventListener("click", () =>
      void reviewEnrollment(request, "reject", rejectEnrollmentButton));
    const historyButton = makeTag("button", "small-action", "View history");
    historyButton.type = "button";
    const historyPanel = makeTag("div", "enrollment-history");
    historyPanel.hidden = true;
    historyButton.addEventListener("click", () => {
      historyPanel.hidden = !historyPanel.hidden;
      if (!historyPanel.hidden) void loadEnrollmentHistory(request, historyPanel);
    });
    actions.append(approveEnrollmentButton, rejectEnrollmentButton, historyButton);
    if (approvalReason) {
      const reasonNote = makeTag("p", "admin-location-subtitle enrollment-approval-reason", approvalReason);
      reasonNote.id = `enrollment-approval-reason-${request.id}`;
      approveEnrollmentButton.setAttribute("aria-describedby", reasonNote.id);
      actions.append(reasonNote);
    }
    row.append(details, actions, historyPanel);
    enrollmentList.append(row);
  }
}

function currentDoualaDate() {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Africa/Douala",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return `${values.year}-${values.month}-${values.day}`;
}

function formatDoualaPaymentDate(value) {
  if (!value) return "";
  return new Intl.DateTimeFormat("en-CM", {
    dateStyle: "medium",
    timeZone: "Africa/Douala",
  }).format(new Date(`${value}T12:00:00+01:00`));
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

function getPaymentSelectionKey(id, kind) {
  return `${kind}:${id}`;
}

function getPaymentSelectionItems() {
  return [...paymentSelection].map((key) => {
    const [kind, id] = key.split(":");
    for (const record of paymentRecords) {
      const payment = record.payments.find((entry) =>
        entry.id === id && (entry.paymentType === "manual" ? "manual" : "receipt") === kind);
      if (payment) return { id, kind, record, payment };
    }
    return { id, kind, record: null, payment: null };
  });
}

function updatePaymentSelectionUi() {
  const allPayments = paymentRecords.flatMap((record) => record.payments);
  const allKeys = allPayments.map((payment) => getPaymentSelectionKey(
    payment.id,
    payment.paymentType === "manual" ? "manual" : "receipt",
  ));
  paymentSelectionBar.hidden = paymentSelection.size === 0;
  paymentSelectionCount.textContent = `${paymentSelection.size} selected`;
  paymentSelectAll.checked = allKeys.length > 0 && allKeys.every((key) => paymentSelection.has(key));
  paymentSelectAll.indeterminate = !paymentSelectAll.checked &&
    allKeys.some((key) => paymentSelection.has(key));
  for (const checkbox of document.querySelectorAll("[data-payment-selection-key]")) {
    checkbox.checked = paymentSelection.has(checkbox.dataset.paymentSelectionKey);
  }
}

function createPaymentSelectionControl(record, payment) {
  const kind = payment.paymentType === "manual" ? "manual" : "receipt";
  const key = getPaymentSelectionKey(payment.id, kind);
  const label = makeTag("label", "payment-selection-checkbox");
  const checkbox = document.createElement("input");
  checkbox.type = "checkbox";
  checkbox.checked = paymentSelection.has(key);
  checkbox.dataset.paymentSelectionKey = key;
  checkbox.setAttribute("aria-label", `Select ${record.fullName} payment of XAF ${new Intl.NumberFormat("en-CM").format(payment.amount)}`);
  checkbox.addEventListener("change", () => {
    if (checkbox.checked) paymentSelection.add(key);
    else paymentSelection.delete(key);
    updatePaymentSelectionUi();
  });
  label.append(checkbox, document.createTextNode("Select"));
  return label;
}

function createPaymentDeleteButton(record, payment) {
  const remove = makeTag("button", "small-action small-action-danger", "Delete");
  remove.type = "button";
  remove.addEventListener("click", () => {
    const kind = payment.paymentType === "manual" ? "manual" : "receipt";
    void confirmPaymentDeletion([{
      id: payment.id,
      kind,
      record,
      payment,
    }]);
  });
  return remove;
}

async function confirmPaymentDeletion(items) {
  pendingPaymentDeletion = items;
  paymentDeleteItems.replaceChildren();
  for (const item of items) {
    const label = item.record && item.payment
      ? `${item.record.fullName} · ${item.record.programmeTitle} · XAF ${new Intl.NumberFormat("en-CM").format(item.payment.amount)}`
      : `Payment record ${item.id}`;
    paymentDeleteItems.append(makeTag("li", "", label));
  }
  document.querySelector("#payment-delete-count").textContent =
    `${items.length} record${items.length === 1 ? "" : "s"} selected.`;
  if (!paymentDeleteDialog.open) paymentDeleteDialog.showModal();
}

async function deleteSelectedPayments() {
  const confirmButton = document.querySelector("#confirm-delete-payments");
  confirmButton.disabled = true;
  try {
    const result = await requestJson("/api/admin/payments/delete", {
      method: "POST",
      body: JSON.stringify({
        items: pendingPaymentDeletion.map(({ id, kind }) => ({ id, kind })),
      }),
    });
    for (const item of result.items) {
      if (item.status === "deleted") {
        paymentSelection.delete(getPaymentSelectionKey(item.id, item.kind));
      }
    }
    paymentDeleteDialog.close();
    await loadPayments();
    const detail = result.failedCount
      ? `Deleted ${result.deletedCount} payment record${result.deletedCount === 1 ? "" : "s"}; ${result.failedCount} failed and remain selected.`
      : `Deleted ${result.deletedCount} payment record${result.deletedCount === 1 ? "" : "s"}.`;
    setMessage(paymentsMessage, detail, result.failedCount > 0);
    pendingPaymentDeletion = [];
  } catch (error) {
    setMessage(paymentsMessage, error.message, true);
  } finally {
    confirmButton.disabled = false;
  }
}

function renderPaymentManagement() {
  const search = paymentSearch.value.trim().toLowerCase();
  const status = paymentStatusFilter.value;
  const receiptStatus = paymentReceiptStatusFilter.value;
  const receipts = paymentRecords.flatMap((record) =>
    record.payments
      .filter((payment) => payment.paymentType !== "manual")
      .map((payment) => ({ record, payment })),
  ).sort((left, right) =>
    new Date(right.payment.submittedAt).getTime() - new Date(left.payment.submittedAt).getTime(),
  );
  const matchingReceipts = receipts.filter(({ record, payment }) =>
    (receiptStatus === "all" || payment.status === receiptStatus) &&
    `${record.fullName} ${record.email} ${record.programmeTitle} ${payment.originalFilename} ${payment.paymentLabel}`
      .toLowerCase()
      .includes(search),
  );
  paymentReceiptCount.textContent = String(receipts.length);
  paymentReceiptList.replaceChildren();
  if (!matchingReceipts.length) {
    paymentReceiptList.append(makeTag(
      "p",
      "admin-empty",
      receipts.length
        ? "No student receipts match these filters."
        : "No student receipts have been submitted yet. Admin-recorded payments do not include uploaded receipt files.",
    ));
  } else {
    const money = (amount) => `XAF ${new Intl.NumberFormat("en-CM").format(amount)}`;
    for (const { record, payment } of matchingReceipts) {
      const card = makeTag("article", "payment-receipt-card");
      const details = makeTag("div", "payment-receipt-main");
      const date = new Intl.DateTimeFormat("en-CM", {
        dateStyle: "medium",
        timeStyle: "short",
      }).format(new Date(payment.submittedAt));
      const paymentLabel = payment.paymentLabel ||
        (payment.paymentType === "activation" ? "Registration fee" : "Programme installment");
      details.append(
        makeTag("h3", "", record.fullName),
        makeTag("p", "admin-location-subtitle", `${record.email} · ${record.programmeTitle}`),
        makeTag(
          "p",
          "admin-location-subtitle",
          `${paymentLabel} · ${money(payment.amount)} · ${paymentStatusLabel(payment.status)} · ${date}`,
        ),
      );
      const actions = makeTag("div", "admin-user-controls");
      actions.append(createPaymentSelectionControl(record, payment));
      const statusTag = makeTag(
        "span",
        payment.status === "approved" ? "visibility-badge" : "visibility-badge is-hidden",
        paymentStatusLabel(payment.status),
      );
      actions.append(statusTag);
      addPaymentEvidenceLink(details, record, payment, actions);
      if (payment.status === "pending" && viewedPaymentEvidence.has(payment.id)) {
        appendPaymentReviewButtons(actions, record, payment);
      }
      actions.append(createPaymentDeleteButton(record, payment));
      card.append(details, actions);
      paymentReceiptList.append(card);
    }
  }

  const records = paymentRecords.filter((record) =>
    (status === "all" || record.paymentStatus === status) &&
    `${record.fullName} ${record.email} ${record.programmeTitle}`.toLowerCase().includes(search),
  );
  paymentRecordCount.textContent = String(records.length);
  paymentsList.replaceChildren();
  if (!records.length) {
    paymentsList.append(makeTag("p", "admin-empty", paymentRecords.length
      ? "No payment records match these filters."
      : "There are no programme enrollments with payment records yet."));
    return;
  }
  const money = (amount) => `XAF ${new Intl.NumberFormat("en-CM").format(amount)}`;
  for (const record of records) {
    const card = makeTag("article", "payment-management-record");
    const heading = makeTag("div", "payment-record-heading");
    const identity = makeTag("div", "payment-record-identity");
    identity.append(
      makeTag("h3", "", record.fullName),
      makeTag("p", "", record.email),
      makeTag("span", "", `${record.programmeTitle} · Enrollment ${record.enrollmentStatus}`),
    );
    const statusTag = makeTag(
      "span",
      `payment-status-badge is-${record.paymentStatus}`,
      record.paymentStatus === "full"
        ? "Fully paid"
        : record.paymentStatus === "pending"
          ? "Pending verification"
          : "Owing",
    );
    heading.append(identity, statusTag);
    card.append(heading);

    const metrics = makeTag("div", "payment-record-metrics");
    for (const [label, amount] of [
      ["Total fee", record.totalFee],
      ["Paid", record.amountPaid],
      ["Awaiting review", record.amountPending],
      ["Balance due", record.outstandingBalance],
    ]) {
      const metric = makeTag("div", "payment-record-metric");
      metric.append(
        makeTag("span", "", label),
        makeTag("strong", "", money(amount)),
      );
      metrics.append(metric);
    }
    card.append(metrics);
    if (record.totalFee > 0) {
      const progress = document.createElement("progress");
      progress.className = "payment-record-progress";
      progress.max = record.totalFee;
      progress.value = Math.min(record.amountPaid, record.totalFee);
      progress.setAttribute(
        "aria-label",
        `${money(record.amountPaid)} paid of ${money(record.totalFee)}`,
      );
      card.append(progress);
    }

    let paidToAllocate = Math.max(Number(record.amountPaid) || 0, 0);
    const paymentOptions = record.installments.map((installment, index) => {
      const amount = Number(installment.amount);
      const paidToward = Math.min(paidToAllocate, amount);
      paidToAllocate -= paidToward;
      return {
        ...installment,
        sequenceNumber: Number(installment.sequenceNumber) || index + 1,
        amountDue: Math.max(amount - paidToward, 0),
      };
    });
    const nextPayment = paymentOptions.find((installment) => installment.amountDue > 0);
    const hasPendingReceiptForInstallment = (sequenceNumber) =>
      record.payments.some((payment) =>
        payment.paymentType !== "manual" &&
        payment.status === "pending" &&
        Number(payment.installmentSequenceNumber) === sequenceNumber);
    const hasPendingReceiptForNextPayment = Boolean(nextPayment) &&
      hasPendingReceiptForInstallment(nextPayment.sequenceNumber);
    const nextPaymentAvailableDate = nextPayment
      ? getInstallmentAvailableDate(nextPayment)
      : "";
    const nextPaymentWindowNotOpen = Boolean(nextPaymentAvailableDate) &&
      currentDoualaDate() < nextPaymentAvailableDate;
    const detailSections = makeTag("div", "payment-record-details");
    if (record.paymentStatus === "owing" && record.whatsappNumber && nextPayment) {
      const digits = String(record.whatsappNumber).replace(/\D/g, "");
      if (digits) {
        const dueText = nextPayment.windowEndDate
          ? ` The current payment window ends ${formatDoualaPaymentDate(nextPayment.windowEndDate)} (Africa/Douala).`
          : "";
        const message = `Hello ${record.fullName}, this is a reminder about your ${record.programmeTitle} course balance. The outstanding balance is ${money(record.outstandingBalance)}. Your next scheduled payment is ${nextPayment.label} for ${money(nextPayment.amountDue)}.${dueText} Please contact the school if you need help.`;
        const reminder = makeTag("a", "small-action", "Prepare WhatsApp reminder");
        reminder.href = `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
        reminder.target = "_blank";
        reminder.rel = "noopener noreferrer";
        reminder.setAttribute("aria-label", `Prepare a WhatsApp payment reminder for ${record.fullName}`);
        card.append(reminder, makeTag(
          "p",
          "admin-field-hint",
          "Review and send the message in WhatsApp. It is not sent automatically.",
        ));
      }
    }
    if (paymentOptions.length) {
      const schedule = makeTag("div", "payment-schedule");
      schedule.append(makeTag(
        "p",
        "payment-schedule-note",
        `Registration fee included in total: ${money(record.registrationFee)}.`,
      ));
      if (record.paymentInstructions) {
        schedule.append(makeTag("p", "payment-schedule-note", record.paymentInstructions));
      }
      for (const installment of paymentOptions) {
        const windowStart = installment.windowStartDate || "";
        const windowEnd = installment.windowEndDate || "";
        const availableDate = getInstallmentAvailableDate(installment);
        const windowNotOpen = Boolean(availableDate) && currentDoualaDate() < availableDate;
        const windowExpired = Boolean(windowEnd) && currentDoualaDate() > windowEnd;
        const statusText = installment.amountDue === 0
          ? "Paid"
          : hasPendingReceiptForInstallment(installment.sequenceNumber)
            ? "Awaiting verification"
            : installment.sequenceNumber === nextPayment?.sequenceNumber
              ? windowNotOpen
                ? `Opens ${formatDoualaPaymentDate(availableDate)}`
                : windowExpired
                  ? `Overdue · ${money(installment.amountDue)}`
                  : `Next · ${money(installment.amountDue)}`
              : "Due after previous payment";
        const row = makeTag("div", "payment-schedule-row");
        const label = makeTag("div", "payment-schedule-label");
        label.append(
          makeTag("strong", "", installment.label),
          makeTag(
            "small",
            "",
            windowStart && windowEnd
            ? `Window ${formatDoualaPaymentDate(windowStart)} to ${formatDoualaPaymentDate(windowEnd)} (Africa/Douala)`
              : installment.dueAt
                ? `Due ${new Intl.DateTimeFormat("en-CM", {
                    dateStyle: "medium",
                    timeZone: "Africa/Douala",
                  }).format(new Date(installment.dueAt))}`
                : "Date to be confirmed",
          ),
        );
        row.append(
          label,
          makeTag("span", "", money(installment.amount)),
          makeTag("span", `payment-installment-status${installment.amountDue === 0 ? " is-paid" : ""}`, statusText),
        );
        schedule.append(row);
      }
      const scheduleSection = makeTag("details", "payment-record-section");
      scheduleSection.append(
        makeTag("summary", "", "Payment schedule"),
        schedule,
      );
      detailSections.append(scheduleSection);
    }

    const paymentHistory = makeTag("div", "payment-history");
    for (const payment of record.payments) {
      const entry = makeTag("div", "payment-history-entry");
      const date = new Intl.DateTimeFormat("en-CM", {
        dateStyle: "medium",
        timeStyle: "short",
      }).format(new Date(payment.submittedAt));
      const manualPayment = payment.paymentType === "manual";
      const methodLabels = {
        cash: "Cash",
        mobile_money: "Mobile Money",
        bank_transfer: "Bank transfer",
        other: "Other",
      };
      const scheduledPayment = record.installments.find(
        (installment) => installment.sequenceNumber === payment.installmentSequenceNumber,
      );
      const paymentLabel = payment.paymentLabel || (payment.paymentCategory === "registration"
        ? "Registration fee"
        : scheduledPayment?.label ||
          (payment.installmentSequenceNumber ? `Installment ${payment.installmentSequenceNumber}` : "Programme payment"));
      const paymentDetails = makeTag("div", "payment-history-details");
      paymentDetails.append(
        makeTag("strong", "", paymentLabel),
        makeTag(
          "span",
          "",
          `${money(payment.amount)} · ${paymentStatusLabel(payment.status)} · ${date}` +
            (payment.recordedBy ? ` · recorded by ${payment.recordedBy}` : ""),
        ),
      );
      if (!manualPayment && payment.rejectionReason) {
        paymentDetails.append(makeTag("small", "payment-rejection-reason", payment.rejectionReason));
      }
      if (manualPayment) {
        paymentDetails.append(makeTag(
          "small",
          "",
          `Admin-recorded · ${methodLabels[payment.paymentMethod] || "Other"}` +
            (payment.rejectionReason ? ` · Reference: ${payment.rejectionReason}` : ""),
        ));
      }
      entry.append(createPaymentSelectionControl(record, payment), paymentDetails);
      const deleteButton = createPaymentDeleteButton(record, payment);
      entry.append(deleteButton);
      if (!manualPayment) {
        const actions = makeTag("div", "admin-user-controls");
        addPaymentEvidenceLink(entry, record, payment, actions);
        if (payment.status === "pending" && viewedPaymentEvidence.has(payment.id)) {
          appendPaymentReviewButtons(actions, record, payment);
        }
        entry.append(actions);
      }
      paymentHistory.append(entry);
    }
    if (!record.payments.length) {
      paymentHistory.append(makeTag("p", "admin-empty", "No payment activity has been recorded."));
    }
    const historySection = makeTag("details", "payment-record-section");
    historySection.append(
      makeTag("summary", "", `Payment history · ${record.payments.length}`),
      paymentHistory,
    );
    detailSections.append(historySection);

    if (record.enrollmentStatus === "approved" && record.outstandingBalance > 0) {
      const recordSection = makeTag("details", "payment-record-section");
      const recordForm = makeTag("form", "record-payment-form");
      recordSection.append(makeTag("summary", "", "Record a payment"));
      if (paymentOptions.length && nextPayment) {
        const categoryLabel = makeTag("label", "", "Payment received for");
        const categoryInput = document.createElement("select");
        categoryInput.name = "sequenceNumber";
        categoryInput.required = true;
        const amountInput = document.createElement("input");
        amountInput.type = "number";
        amountInput.name = "amount";
        amountInput.readOnly = true;
        amountInput.required = true;
        amountInput.setAttribute("aria-label", "Scheduled amount to record in XAF");
        for (const installment of paymentOptions) {
          const availableDate = getInstallmentAvailableDate(installment);
          const dateWindow = installment.windowStartDate && installment.windowEndDate
            ? ` · ${formatDoualaPaymentDate(installment.windowStartDate)}–${formatDoualaPaymentDate(installment.windowEndDate)} (Africa/Douala)`
            : availableDate
              ? ` · Due ${formatDoualaPaymentDate(availableDate)}`
              : "";
          const option = makeTag(
            "option",
            "",
            `${installment.label} · ${money(installment.amountDue || installment.amount)}` +
              (installment.amountDue === 0 ? " · Paid" : dateWindow),
          );
          option.value = String(installment.sequenceNumber);
          option.dataset.amount = String(installment.amountDue);
          option.dataset.paymentCategory = installment.paymentCategory || "installment";
          option.dataset.windowStartDate = installment.windowStartDate || "";
          option.disabled = installment.amountDue === 0 ||
            installment.sequenceNumber !== nextPayment.sequenceNumber ||
            (Boolean(availableDate) && currentDoualaDate() < availableDate);
          categoryInput.append(option);
        }
        categoryInput.value = String(nextPayment.sequenceNumber);
        categoryLabel.append(categoryInput);
        const amountLabel = makeTag("label", "", "Scheduled amount (XAF)");
        amountInput.value = String(nextPayment.amountDue);
        amountLabel.append(amountInput);
        categoryInput.addEventListener("change", () => {
          const selected = categoryInput.selectedOptions[0];
          amountInput.value = selected?.dataset.amount || "";
        });
        recordForm.append(categoryLabel, amountLabel);
        if (hasPendingReceiptForNextPayment) {
          recordForm.append(makeTag(
            "p",
            "admin-field-hint",
            "A pending receipt for this installment will be declined automatically when you record the manual payment.",
          ));
        } else if (nextPaymentWindowNotOpen) {
          recordForm.append(makeTag(
            "p",
            "admin-field-hint",
            `Scheduled payments open ${formatDoualaPaymentDate(nextPaymentAvailableDate)}. You can still record a payment received in person.`,
          ));
        }
        const methodLabel = makeTag("label", "", "Payment method");
        const methodInput = document.createElement("select");
        methodInput.name = "paymentMethod";
        methodInput.required = true;
        for (const [value, label] of [
          ["cash", "Cash"],
          ["mobile_money", "Mobile Money"],
          ["bank_transfer", "Bank transfer"],
          ["other", "Other"],
        ]) {
          const option = makeTag("option", "", label);
          option.value = value;
          methodInput.append(option);
        }
        methodLabel.append(methodInput);
        const referenceLabel = makeTag("label", "", "Reference or note (optional)");
        const referenceInput = document.createElement("input");
        referenceInput.type = "text";
        referenceInput.name = "reference";
        referenceInput.maxLength = 250;
        referenceLabel.append(referenceInput);
        const submit = makeTag("button", "small-action", "Record payment");
        submit.type = "submit";
        recordForm.append(methodLabel, referenceLabel, submit);
        recordForm.addEventListener("submit", async (event) => {
          event.preventDefault();
          submit.disabled = true;
          try {
            const selected = categoryInput.selectedOptions[0];
            await requestJson(`/api/admin/payments/${encodeURIComponent(record.enrollmentId)}/record`, {
              method: "POST",
              body: JSON.stringify({
                amount: Number(amountInput.value),
                paymentCategory: selected?.dataset.paymentCategory,
                sequenceNumber: Number(categoryInput.value),
                paymentMethod: methodInput.value,
                reference: referenceInput.value.trim(),
              }),
            });
            await loadPayments();
            setMessage(paymentsMessage, `${money(Number(amountInput.value))} recorded for ${record.fullName}.`);
          } catch (error) {
            setMessage(paymentsMessage, error.message, true);
            submit.disabled = false;
          }
        });
      } else {
        recordForm.append(makeTag(
          "p",
          "admin-message is-error",
          "There is no unpaid payment schedule. Save a payment arrangement before recording this balance.",
        ));
      }
      recordSection.append(recordForm);
      detailSections.append(recordSection);
    }
    card.append(detailSections);
    paymentsList.append(card);
  }
  updatePaymentSelectionUi();
}

function addPaymentEvidenceLink(parent, record, payment, actions) {
  const evidence = document.createElement("a");
  evidence.className = "small-action";
  evidence.href = payment.proofUrl;
  evidence.target = "_blank";
  evidence.rel = "noopener noreferrer";
  evidence.textContent = `View receipt · ${payment.originalFilename}`;
  if (payment.status === "pending") {
    evidence.addEventListener("click", () => {
      viewedPaymentEvidence.add(payment.id);
      appendPaymentReviewButtons(actions, record, payment);
    });
  }
  parent.append(evidence);
}

function appendReceiptViewButton(parent, receiptId) {
  const control = makeTag("div", "enrollment-history-receipt");
  const icon = makeTag("span", "receipt-viewer-icon", "FILE");
  icon.setAttribute("aria-hidden", "true");
  const button = makeTag("button", "small-action", "View receipt");
  button.type = "button";
  button.addEventListener("click", () => void openReceiptViewer(receiptId));
  control.append(icon, button);
  parent.append(control);
}

async function openReceiptViewer(receiptId) {
  activeReceiptId = receiptId;
  receiptImageZoom = 1;
  receiptImageRotation = 0;
  receiptViewerTitle.textContent = "Payment receipt";
  if (!receiptViewerDialog.open) receiptViewerDialog.showModal();
  receiptViewerClose.focus();
  await loadReceiptIntoViewer();
}

async function loadReceiptIntoViewer() {
  const requestId = ++receiptViewerRequest;
  const url = `/api/private-files/${encodeURIComponent(activeReceiptId)}`;
  receiptViewerContent.replaceChildren();
  receiptViewerUnavailable.hidden = true;
  receiptViewerNewTab.hidden = true;
  receiptImageTools.hidden = true;
  receiptViewerNewTab.removeAttribute("href");
  try {
    const response = await fetch(url, { credentials: "same-origin", cache: "no-store" });
    if (!response.ok) throw new Error("Receipt unavailable.");
    const file = await response.blob();
    if (requestId !== receiptViewerRequest || !receiptViewerDialog.open) return;
    if (activeReceiptObjectUrl) URL.revokeObjectURL(activeReceiptObjectUrl);
    activeReceiptObjectUrl = URL.createObjectURL(file);
    receiptViewerNewTab.href = url;
    receiptViewerNewTab.hidden = false;
    const contentType = (response.headers.get("content-type") || file.type)
      .split(";")[0]
      .toLowerCase();
    if (contentType.startsWith("image/")) {
      const image = document.createElement("img");
      image.alt = "Payment receipt";
      image.src = activeReceiptObjectUrl;
      image.style.setProperty("--receipt-zoom", String(receiptImageZoom));
      image.style.setProperty("--receipt-rotation", `${receiptImageRotation}deg`);
      receiptViewerContent.append(image);
      receiptImageTools.hidden = false;
    } else if (contentType === "application/pdf") {
      const pdf = document.createElement("iframe");
      pdf.title = "Payment receipt";
      pdf.src = activeReceiptObjectUrl;
      receiptViewerContent.append(pdf);
    } else if (contentType.startsWith("video/")) {
      const video = document.createElement("video");
      video.controls = true;
      video.playsInline = true;
      video.src = activeReceiptObjectUrl;
      video.setAttribute("aria-label", "Payment receipt video");
      receiptViewerContent.append(video);
    } else {
      receiptViewerContent.append(makeTag("p", "admin-intro", "Open this receipt in a new tab to view it."));
    }
  } catch {
    if (requestId !== receiptViewerRequest || !receiptViewerDialog.open) return;
    receiptViewerUnavailable.hidden = false;
  }
}

function paymentStatusLabel(status) {
  if (status === "pending") return "Awaiting review";
  if (status === "rejected") return "Declined";
  return "Approved";
}

function appendPaymentReviewButtons(parent, record, payment) {
  if (parent.dataset.paymentReviewId === payment.id) return;
  parent.dataset.paymentReviewId = payment.id;
  const request = {
    fullName: record.fullName,
    paymentId: payment.id,
    enrollmentId: record.enrollmentId,
  };
  const approve = makeTag("button", "small-action", "Approve payment");
  approve.type = "button";
  approve.addEventListener("click", () => void reviewPayment(request, "approve", approve));
  const decline = makeTag("button", "small-action small-action-danger", "Decline payment");
  decline.type = "button";
  decline.addEventListener("click", () => void reviewPayment(request, "reject", decline));
  parent.append(approve, decline);
}

async function loadPayments() {
  setMessage(paymentsMessage, "");
  paymentsList.replaceChildren();
  try {
    const result = await requestJson("/api/admin/payments");
    paymentRecords = result.items;
    document.querySelector("#payment-full-count").textContent = String(result.summary.fullPayment);
    document.querySelector("#payment-owing-count").textContent = String(result.summary.owing);
    document.querySelector("#payment-pending-count").textContent = String(result.summary.pendingVerification);
    paymentNavCount.textContent = String(result.summary.pendingVerification);
    paymentNavCount.hidden = result.summary.pendingVerification === 0;
    document.querySelector("#payment-outstanding-total").textContent =
      `XAF ${new Intl.NumberFormat("en-CM").format(result.summary.outstandingBalance)}`;
    renderPaymentManagement();
    setMessage(paymentsMessage, "");
  } catch (error) {
    setMessage(paymentsMessage, error.message, true);
    paymentsList.replaceChildren(makeTag("p", "admin-empty", "Payment records could not be loaded."));
  }
}

function resetMobileMoneyForm() {
  mobileMoneyForm.reset();
  mobileMoneyForm.elements.id.value = "";
  mobileMoneyForm.elements.providerChoice.value = "Orange Money";
  mobileMoneyForm.elements.providerName.required = false;
  mobileMoneyForm.elements.providerName.hidden = true;
  mobileMoneyForm.elements.isActive.checked = true;
  mobileMoneyForm.elements.sortOrder.value = "0";
  mobileMoneyForm.hidden = true;
  setMessage(mobileMoneyFormMessage, "");
}

function openMobileMoneyForm(account = null) {
  mobileMoneyForm.reset();
  mobileMoneyForm.hidden = false;
  mobileMoneyForm.elements.id.value = account?.id || "";
  const knownProvider = ["Orange Money", "MTN Mobile Money"].includes(account?.providerName);
  mobileMoneyForm.elements.providerChoice.value = knownProvider
    ? account.providerName
    : account
      ? "custom"
      : "Orange Money";
  mobileMoneyForm.elements.providerName.value = knownProvider ? "" : account?.providerName || "";
  mobileMoneyForm.elements.providerName.hidden = knownProvider || !account;
  mobileMoneyForm.elements.providerName.required = !knownProvider && Boolean(account);
  mobileMoneyForm.elements.accountHolderName.value = account?.accountHolderName || "";
  mobileMoneyForm.elements.phone.value = account?.phone || "";
  mobileMoneyForm.elements.sortOrder.value = String(account?.sortOrder ?? 0);
  mobileMoneyForm.elements.isActive.checked = account?.isActive ?? true;
  setMessage(mobileMoneyFormMessage, "");
  mobileMoneyForm.scrollIntoView({ behavior: "smooth", block: "nearest" });
}

function renderMobileMoneyAccounts() {
  mobileMoneyList.replaceChildren();
  if (!mobileMoneyAccounts.length) {
    mobileMoneyList.append(makeTag("p", "admin-empty", "No mobile money numbers have been added."));
    return;
  }
  for (const account of mobileMoneyAccounts) {
    const row = makeTag("article", "mobile-money-admin-card");
    const details = makeTag("div", "mobile-money-admin-details");
    details.append(
      makeTag("h4", "", account.providerName),
      makeTag("p", "admin-location-subtitle", account.accountHolderName),
      makeTag("p", "admin-location-subtitle", account.phone),
      makeTag("span", account.isActive ? "visibility-badge" : "visibility-badge is-hidden",
        account.isActive ? "Active" : "Inactive"),
    );
    const controls = makeTag("div", "admin-user-controls");
    const edit = makeTag("button", "small-action", "Edit");
    edit.type = "button";
    edit.addEventListener("click", () => openMobileMoneyForm(account));
    const toggle = makeTag("button", "small-action", account.isActive ? "Deactivate" : "Activate");
    toggle.type = "button";
    toggle.addEventListener("click", async () => {
      toggle.disabled = true;
      try {
        await requestJson(`/api/admin/mobile-money/${encodeURIComponent(account.id)}`, {
          method: "PATCH",
          body: JSON.stringify({ ...account, isActive: !account.isActive }),
        });
        await loadMobileMoneyAccounts();
      } catch (error) {
        setMessage(mobileMoneyMessage, error.message, true);
        toggle.disabled = false;
      }
    });
    const remove = makeTag("button", "small-action small-action-danger", "Delete");
    remove.type = "button";
    remove.addEventListener("click", async () => {
      if (!(await window.tgfDialogs.confirm(
        `Delete the ${account.providerName} payment number ending ${account.phone.slice(-4)}? Students will no longer see it.`,
      ))) return;
      remove.disabled = true;
      try {
        await requestJson(`/api/admin/mobile-money/${encodeURIComponent(account.id)}`, {
          method: "DELETE",
        });
        await loadMobileMoneyAccounts();
      } catch (error) {
        setMessage(mobileMoneyMessage, error.message, true);
        remove.disabled = false;
      }
    });
    controls.append(edit, toggle, remove);
    row.append(details, controls);
    mobileMoneyList.append(row);
  }
}

async function loadMobileMoneyAccounts() {
  try {
    const result = await requestJson("/api/admin/mobile-money");
    mobileMoneyAccounts = result.items;
    renderMobileMoneyAccounts();
    setMessage(mobileMoneyMessage, "");
  } catch (error) {
    setMessage(mobileMoneyMessage, error.message, true);
    mobileMoneyList.replaceChildren(makeTag("p", "admin-empty", "Payment numbers could not be loaded."));
  }
}

function formatSalaryPeriod(value) {
  const date = new Date(`${String(value).slice(0, 7)}-01T12:00:00+01:00`);
  return new Intl.DateTimeFormat("en-CM", {
    month: "long",
    year: "numeric",
    timeZone: "Africa/Douala",
  }).format(date);
}

function getTeacherSalaryMonthState(teacherId, period) {
  const payments = salaryPayments.filter((payment) =>
    payment.teacherId === teacherId && String(payment.period).slice(0, 7) === period);
  const disputed = payments.find((payment) =>
    payment.status === "not_received" && !payment.resolvedAt);
  if (disputed) return { category: "disputed", payment: disputed, status: "Not received" };

  const received = payments.find((payment) => payment.status === "received");
  if (received) return { category: "paid", payment: received, status: "Received" };

  const awaiting = payments.find((payment) => payment.status === "awaiting_confirmation");
  if (awaiting) return { category: "paid", payment: awaiting, status: "Awaiting confirmation" };

  const resolved = payments.find((payment) =>
    payment.status === "not_received" && payment.resolvedAt);
  if (resolved) return { category: "paid", payment: resolved, status: "Dispute resolved" };

  return { category: "unpaid", payment: null, status: "No payment recorded" };
}

function saveTeacherSalaryFormDraft(form) {
  const teacherId = form.dataset.teacherId;
  if (!teacherId || form.dataset.paymentSaved === "true") return;
  const value = (name) => form.querySelector(`[name="${name}"]`)?.value || "";
  const draft = {
    amount: value("amount"),
    period: value("period"),
    note: value("note"),
    paymentMethod: value("paymentMethod"),
    paymentReference: value("paymentReference"),
  };
  const isDirty = Boolean(
    draft.amount.trim() ||
    draft.note.trim() ||
    draft.paymentMethod.trim() ||
    draft.paymentReference.trim() ||
    draft.period !== selectedSalaryPeriod
  );
  form.dataset.dirty = String(isDirty);
  if (isDirty) salaryFormDrafts.set(teacherId, draft);
  else salaryFormDrafts.delete(teacherId);
}

function renderTeacherSalaryManagement() {
  const previousForm = salaryDetail.querySelector(".teacher-salary-form");
  let salaryFocus = null;
  if (previousForm) {
    saveTeacherSalaryFormDraft(previousForm);
    const activeElement = document.activeElement;
    if (activeElement instanceof HTMLElement && previousForm.contains(activeElement)) {
      let selectionStart = null;
      let selectionEnd = null;
      if (
        (activeElement instanceof HTMLInputElement && activeElement.type === "text") ||
        activeElement instanceof HTMLTextAreaElement
      ) {
        selectionStart = activeElement.selectionStart;
        selectionEnd = activeElement.selectionEnd;
      }
      salaryFocus = {
        name: activeElement.getAttribute("name"),
        selectionStart,
        selectionEnd,
      };
    }
  }
  salaryTeacherList.replaceChildren();
  if (!salaryTeachers.length) {
    salaryTeacherList.append(makeTag("p", "admin-empty", "No teachers are available."));
    salaryDetail.replaceChildren();
    return;
  }
  if (!salaryTeachers.some((teacher) => teacher.id === selectedSalaryTeacherId)) {
    selectedSalaryTeacherId = salaryTeachers[0].id;
  }
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(selectedSalaryPeriod)) {
    selectedSalaryPeriod = currentDoualaDate().slice(0, 7);
  }
  const periodFilter = makeTag("div", "teacher-salary-period-filter");
  const filterPeriodLabel = makeTag("label", "", "Month / year");
  const periodInput = document.createElement("input");
  periodInput.type = "month";
  periodInput.value = selectedSalaryPeriod;
  periodInput.setAttribute("aria-label", "Filter salary status by month and year");
  filterPeriodLabel.append(periodInput);
  periodFilter.append(
    filterPeriodLabel,
    makeTag("p", "", "Paid means a payment was recorded after sending money outside the app."),
  );
  const groups = makeTag("div", "teacher-salary-groups");
  salaryTeacherList.append(periodFilter, groups);

  const renderGroups = () => {
    groups.replaceChildren();
    const categories = [
      ["paid", "Paid elsewhere"],
      ["unpaid", "Unpaid"],
      ["disputed", "Disputed"],
    ];
    const periodTitle = formatSalaryPeriod(`${selectedSalaryPeriod}-01`);
    const teachersByCategory = new Map(categories.map(([category]) => [category, []]));
    for (const teacher of salaryTeachers) {
      const state = getTeacherSalaryMonthState(teacher.id, selectedSalaryPeriod);
      teachersByCategory.get(state.category).push({ teacher, state });
    }

    for (const [category, title] of categories) {
      const entries = teachersByCategory.get(category);
      const section = makeTag("section", `teacher-salary-group is-${category}`);
      const heading = makeTag("div", "teacher-salary-group-heading");
      heading.append(
        makeTag("h4", "", title),
        makeTag("span", "teacher-salary-group-count", String(entries.length)),
      );
      section.append(heading);
      const list = makeTag("div", "teacher-salary-group-list");
      if (!entries.length) {
        const emptyText = category === "paid"
          ? `No teachers paid for ${periodTitle}.`
          : category === "unpaid"
            ? `No unpaid teachers for ${periodTitle}.`
            : `No disputed payments for ${periodTitle}.`;
        list.append(makeTag("p", "admin-empty", emptyText));
      }
      for (const { teacher, state } of entries) {
        const button = makeTag("button", "teacher-salary-teacher");
        button.type = "button";
        button.classList.toggle("is-selected", teacher.id === selectedSalaryTeacherId);
        button.setAttribute("aria-pressed", String(teacher.id === selectedSalaryTeacherId));
        const paymentSummary = state.payment
          ? `XAF ${new Intl.NumberFormat("en-CM").format(state.payment.amount)} · ${state.status}`
          : `No payment recorded for ${periodTitle}`;
        button.append(
          makeTag("strong", "", teacher.fullName),
          makeTag("span", "", teacher.email),
          makeTag("small", "", `Account: ${teacher.isFrozen ? "Suspended" : teacher.accountStatus || "Unknown"}`),
          makeTag("small", "", paymentSummary),
        );
        button.addEventListener("click", () => {
          selectedSalaryTeacherId = teacher.id;
          renderTeacherSalaryManagement();
        });
        list.append(button);
      }
      section.append(list);
      groups.append(section);
    }
  };
  periodInput.addEventListener("change", () => {
    if (!periodInput.value) {
      periodInput.value = selectedSalaryPeriod;
      return;
    }
    selectedSalaryPeriod = periodInput.value;
    renderGroups();
    const paymentPeriod = salaryDetail.querySelector('input[name="period"]');
    if (paymentPeriod) {
      paymentPeriod.value = selectedSalaryPeriod;
      paymentPeriod.dispatchEvent(new Event("input", { bubbles: true }));
    }
  });
  renderGroups();

  const teacher = salaryTeachers.find((item) => item.id === selectedSalaryTeacherId);
  const history = salaryPayments.filter((payment) => payment.teacherId === selectedSalaryTeacherId);
  salaryDetail.replaceChildren();
  salaryDetail.append(makeTag("h3", "", `${teacher.fullName} · Salary history`));
  const form = makeTag("form", "admin-form teacher-salary-form");
  form.dataset.teacherId = teacher.id;
  const formHeading = makeTag("div", "teacher-salary-form-heading");
  const formTitle = makeTag("div", "teacher-salary-form-title");
  formTitle.append(
    makeTag("p", "micro-label", "Salary payment"),
    makeTag("h4", "", "Record a payment"),
  );
  formHeading.append(formTitle, makeTag("span", "teacher-salary-manual-badge", "Manual transfer"));

  const fields = makeTag("div", "teacher-salary-fields");
  const amountLabel = makeTag("label", "", "Amount (XAF)");
  const amount = document.createElement("input");
  amount.type = "text";
  amount.name = "amount";
  amount.inputMode = "numeric";
  amount.autocomplete = "off";
  amount.placeholder = "Enter amount, e.g. 50,000";
  amount.className = "teacher-salary-amount-input";
  amount.required = true;
  amountLabel.append(amount);
  const formMessage = makeTag("p", "admin-message");
  formMessage.setAttribute("role", "status");
  formMessage.setAttribute("aria-live", "polite");
  amount.addEventListener("invalid", () => {
    setMessage(formMessage, "Enter the salary amount before paying.", true);
  });
  amount.addEventListener("input", () => setMessage(formMessage, ""));
  const amountField = makeTag("div", "teacher-salary-field");
  amountField.append(amountLabel, formMessage);

  const periodLabel = makeTag("label", "", "Pay period / month");
  const period = document.createElement("input");
  period.type = "month";
  period.name = "period";
  period.required = true;
  period.value = selectedSalaryPeriod;
  periodLabel.append(period);
  const periodField = makeTag("div", "teacher-salary-field");
  periodField.append(periodLabel);

  const noteLabel = makeTag("label", "", "Note (optional)");
  const note = document.createElement("textarea");
  note.name = "note";
  note.maxLength = 1000;
  note.rows = 2;
  noteLabel.append(note);
  const noteField = makeTag("div", "teacher-salary-field teacher-salary-field-wide");
  noteField.append(noteLabel);

  const methodLabel = makeTag("label", "", "Payment method");
  const method = document.createElement("input");
  method.name = "paymentMethod";
  method.maxLength = 80;
  method.placeholder = "Mobile Money, cash, bank transfer";
  methodLabel.append(method);
  const methodField = makeTag("div", "teacher-salary-field");
  methodField.append(methodLabel);

  const referenceLabel = makeTag("label", "", "Payment reference (optional)");
  const reference = document.createElement("input");
  reference.name = "paymentReference";
  reference.maxLength = 250;
  reference.placeholder = "Transaction ID or mobile money number";
  referenceLabel.append(reference);
  const referenceField = makeTag("div", "teacher-salary-field");
  referenceField.append(referenceLabel);

  const savedDraft = salaryFormDrafts.get(teacher.id);
  if (savedDraft) {
    amount.value = savedDraft.amount;
    period.value = savedDraft.period || selectedSalaryPeriod;
    note.value = savedDraft.note;
    method.value = savedDraft.paymentMethod;
    reference.value = savedDraft.paymentReference;
  }

  fields.append(amountField, periodField, methodField, referenceField, noteField);

  const submit = makeTag("button", "small-action", "Pay");
  submit.classList.add("teacher-salary-submit");
  submit.type = "submit";
  const formFooter = makeTag("div", "teacher-salary-form-footer");
  formFooter.append(
    makeTag("p", "teacher-salary-transfer-note", "The administrator sends money outside this app. Pay only records the payment for confirmation."),
    submit,
  );
  form.append(formHeading, fields, formFooter);
  saveTeacherSalaryFormDraft(form);
  form.addEventListener("input", () => saveTeacherSalaryFormDraft(form));
  form.addEventListener("change", () => saveTeacherSalaryFormDraft(form));
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    void submitTeacherSalaryPayment({
      teacher,
      amount: amount.value,
      period: period.value,
      note: note.value,
      paymentMethod: method.value,
      paymentReference: reference.value,
      submit,
      formMessage,
      form,
    });
  });
  salaryDetail.append(form);
  if (salaryFocus?.name) {
    const restoredFocus = form.elements.namedItem(salaryFocus.name);
    if (restoredFocus instanceof HTMLElement) {
      restoredFocus.focus({ preventScroll: true });
      if (
        salaryFocus.selectionStart !== null &&
        typeof restoredFocus.setSelectionRange === "function"
      ) {
        restoredFocus.setSelectionRange(salaryFocus.selectionStart, salaryFocus.selectionEnd);
      }
    }
  }

  const historyList = makeTag("div", "teacher-salary-history");
  if (!history.length) {
    historyList.append(makeTag("p", "admin-empty", "No salary payments have been recorded for this teacher."));
  }
  for (const payment of history) {
    const card = makeTag("article", "teacher-salary-payment-card");
    const status = payment.resolvedAt && payment.status === "not_received"
      ? "Dispute resolved"
      : payment.status === "awaiting_confirmation"
        ? "Awaiting confirmation"
        : payment.status === "received"
          ? "Received"
          : "Not received";
    card.append(
      makeTag("h4", "", `XAF ${new Intl.NumberFormat("en-CM").format(payment.amount)} · ${formatSalaryPeriod(payment.period)}`),
      makeTag("p", "", `${status} · Recorded ${new Intl.DateTimeFormat("en-CM", { dateStyle: "medium" }).format(new Date(payment.createdAt))}`),
    );
    if (payment.note) card.append(makeTag("p", "admin-location-subtitle", payment.note));
    if (payment.paymentMethod || payment.paymentReference) {
      card.append(makeTag(
        "p",
        "admin-location-subtitle",
        [payment.paymentMethod, payment.paymentReference].filter(Boolean).join(" · "),
      ));
    }
    if (payment.status === "not_received" && payment.disputeNote) {
      card.append(makeTag("p", "admin-message is-error", `Teacher's note: ${payment.disputeNote}`));
    }
    if (payment.status === "not_received" && !payment.resolvedAt) {
      const resolve = makeTag("button", "small-action", "Mark dispute resolved");
      resolve.type = "button";
      resolve.addEventListener("click", async () => {
        resolve.disabled = true;
        try {
          await requestJson(`/api/admin/teacher-salaries/${encodeURIComponent(payment.id)}/resolve`, {
            method: "PATCH",
            body: JSON.stringify({}),
          });
          await loadTeacherSalaries();
        } catch (error) {
          setMessage(salaryMessage, error.message, true);
          resolve.disabled = false;
        }
      });
      card.append(resolve);
    }
    historyList.append(card);
  }
  salaryDetail.append(makeTag("h4", "", "Payment history"), historyList);
}

async function submitTeacherSalaryPayment(details) {
  const { teacher, amount, period, note, paymentMethod, paymentReference, submit, formMessage, form } = details;
  const matching = salaryPayments.filter((payment) =>
    payment.teacherId === teacher.id && String(payment.period).slice(0, 7) === period);
  const duplicateNotice = matching.length
    ? ` A payment for this teacher and period already exists (${matching.length} record${matching.length === 1 ? "" : "s"}).`
    : "";
  try {
    setMessage(formMessage, "");
    if (!(await window.tgfDialogs.confirm(
      `Record XAF ${amount} for ${teacher.fullName} for ${formatSalaryPeriod(`${period}-01`)}? The payment will await teacher confirmation.${duplicateNotice}`,
    ))) return;
    submit.disabled = true;
    const body = {
      teacherId: teacher.id,
      amount,
      period,
      note,
      paymentMethod,
      paymentReference,
    };
    try {
      await requestJson("/api/admin/teacher-salaries", {
        method: "POST",
        body: JSON.stringify(body),
      });
    } catch (error) {
      if (!error.message.includes("already exists.")) throw error;
      if (!(await window.tgfDialogs.confirm(
        `${error.message} Record another payment anyway?`,
      ))) return;
      await requestJson("/api/admin/teacher-salaries", {
        method: "POST",
        body: JSON.stringify({ ...body, allowDuplicate: true }),
      });
    }
    salaryFormDrafts.delete(teacher.id);
    form.dataset.paymentSaved = "true";
    form.dataset.dirty = "false";
    await loadTeacherSalaries();
    setMessage(salaryMessage, `Salary payment recorded for ${teacher.fullName}.`);
  } catch (error) {
    setMessage(formMessage, error.message, true);
  } finally {
    submit.disabled = false;
  }
}

async function loadTeacherSalaries() {
  try {
    const result = await requestJson("/api/admin/teacher-salaries");
    salaryTeachers = result.teachers;
    salaryPayments = result.payments;
    renderTeacherSalaryManagement();
    setMessage(salaryMessage, "");
  } catch (error) {
    setMessage(salaryMessage, error.message, true);
  }
}

async function loadEnrollmentHistory(request, panel) {
  panel.replaceChildren();
  try {
    const history = await requestJson(`/api/admin/enrollments/${encodeURIComponent(request.id)}/history`);
    panel.replaceChildren();
    if (!history.length) {
      panel.append(makeTag("p", "admin-empty", "No payment or enrollment review history is recorded."));
      return;
    }
    for (const event of history) {
      const occurredAt = new Intl.DateTimeFormat("en-CM", {
        dateStyle: "medium",
        timeStyle: "short",
      }).format(new Date(event.occurredAt));
      const entry = makeTag("article", "enrollment-history-entry");
      entry.append(makeTag(
        "p",
        "admin-location-subtitle",
        `${event.eventType}: ${event.status} · ${occurredAt} · ${event.actorName}`,
      ));
      if (event.reason) {
        entry.append(makeTag("p", "admin-location-subtitle", `Reason: ${event.reason}`));
      }
      if (event.receiptId) {
        const receiptStatus = event.receiptStatus
          ? `Receipt status: ${event.receiptStatus}`
          : "Receipt submitted";
        entry.append(makeTag("p", "admin-location-subtitle", receiptStatus));
        appendReceiptViewButton(entry, event.receiptId);
      } else {
        entry.append(makeTag("p", "admin-location-subtitle", "No receipt submitted."));
      }
      panel.append(entry);
    }
  } catch (error) {
    panel.replaceChildren(makeTag("p", "admin-message is-error", error.message));
  }
}

async function loadEnrollments() {
  try {
    const requests = await requestJson("/api/admin/enrollments");
    renderEnrollmentRequests(requests);
    setMessage(enrollmentMessage, "");
    return true;
  } catch (error) {
    setMessage(enrollmentMessage, error.message, true);
    return false;
  }
}

function renderLearningMaterials() {
  materialsList.replaceChildren();
  materialsCount.textContent = String(learningMaterials.filter((material) =>
    material.reviewStatus === "pending").length);
  if (!learningMaterials.length) {
    materialsList.append(makeTag("p", "admin-empty", "No learning materials have been submitted."));
    return;
  }
  for (const material of learningMaterials) {
    const card = makeTag("article", "material-review-card");
    const header = makeTag("header", "material-review-header");
    const identity = makeTag("div", "material-review-identity");
    identity.append(
      makeTag("p", "micro-label", "Teacher submission"),
      makeTag("h3", "material-review-title", material.title),
    );
    const status = makeTag(
      "span",
      material.reviewStatus === "approved" ? "visibility-badge" : "visibility-badge is-hidden",
      material.reviewStatus,
    );
    header.append(identity, status);

    const submittedAt = new Date(material.submittedAt);
    const submittedLabel = Number.isNaN(submittedAt.getTime())
      ? "Date unavailable"
      : new Intl.DateTimeFormat("en-CM", { dateStyle: "medium", timeStyle: "short" }).format(submittedAt);
    const meta = makeTag("div", "material-review-meta");
    const addMeta = (label, value) => {
      const item = makeTag("div", "material-review-meta-item");
      item.append(makeTag("span", "", label), makeTag("strong", "", value));
      meta.append(item);
    };
    addMeta("Submitted by", material.uploaderName);
    addMeta("Course", material.programmeTitle);
    addMeta("Placement", material.moduleTitle || "Awaiting module assignment");
    addMeta("Received", submittedLabel);

    const filePanel = makeTag("div", "material-review-file");
    const fileInfo = makeTag("div", "material-review-file-info");
    const extension = material.originalFilename.includes(".")
      ? material.originalFilename.split(".").pop().toUpperCase()
      : "FILE";
    fileInfo.append(
      makeTag("span", "material-review-file-type", extension),
      makeTag("strong", "material-review-filename", material.originalFilename),
      makeTag("small", "", "Private file · opens securely in TGF"),
    );
    const fileLink = document.createElement("a");
    fileLink.className = "button button-quiet material-review-file-link";
    fileLink.href = `/api/private-files/${encodeURIComponent(material.id)}`;
    fileLink.target = "_blank";
    fileLink.rel = "noopener noreferrer";
    fileLink.textContent = "View file ↗";
    filePanel.append(fileInfo, fileLink);
    card.append(header, meta, filePanel);
    if (material.description) {
      card.append(makeTag("p", "material-review-description", material.description));
    }
    if (material.adminFeedback) {
      card.append(makeTag("p", "material-review-feedback", material.adminFeedback));
    }

    if (material.reviewStatus === "pending") {
      const form = makeTag("form", "admin-form material-review-form");
      const assignment = {};
      const field = (labelText, control, isWide = false) => {
        const label = makeTag(
          "label",
          `material-review-field${isWide ? " is-wide" : ""}`,
          labelText,
        );
        label.append(control);
        form.append(label);
        return control;
      };
      const aiSupported = /\.(pdf|docx)$/i.test(material.originalFilename);
      const courseModules = modulesByProgramme.get(material.programmeId) || [];
      if (aiSupported) {
        const formHeading = makeTag("div", "material-review-form-heading");
        formHeading.append(
          makeTag("h4", "", "Generate course modules from this document"),
          makeTag("p", "", "Choose 1 to 8 modules. Each module has exactly four ordered weeks, with five study days in every week and a capstone at the end of Week 4. The curriculum stays private until you approve it."),
        );
        form.append(formHeading);

        const moduleCount = document.createElement("select");
        moduleCount.setAttribute("aria-label", `Number of modules for ${material.title}`);
        addSelectOptions(moduleCount, Array.from({ length: 8 }, (_, index) => [
          String(index + 1),
          `${index + 1} ${index === 0 ? "module" : "modules"}`,
        ]), String(material.aiModuleCount || 1));
        field("Number of modules", moduleCount);

        const hasDraft = material.aiPlanStatus === "drafted" &&
          material.aiCurriculumDraft?.modules?.length === material.aiModuleCount;
        if (hasDraft) {
          form.append(renderCurriculumDraft(material.aiCurriculumDraft, true));
        } else if (material.aiPlanStatus === "generating") {
          form.append(makeTag("p", "material-ai-message is-wide", "The platform is arranging the source into modules and four-week plans. This document will stay private until approval."));
        } else if (material.aiPlanStatus === "failed" && material.aiGenerationError) {
          form.append(makeTag("p", "material-ai-message is-wide is-error", "The course draft could not be prepared. Review the source file or try again."));
        }

        const actions = makeTag("div", "admin-user-controls material-review-actions");
        const generate = makeTag("button", "button button-quiet", hasDraft
          ? "Regenerate curriculum"
          : "Generate modules and weeks");
        generate.type = "button";
        generate.disabled = material.aiPlanStatus === "generating";
        generate.addEventListener("click", () =>
          void generateLearningMaterialCurriculum(material, moduleCount, generate));
        actions.append(generate);
        if (hasDraft) {
          const saveDraft = makeTag("button", "small-action", "Save draft edits");
          saveDraft.type = "button";
          saveDraft.addEventListener("click", () =>
            void saveLearningMaterialDraft(material, form, saveDraft));
          actions.append(saveDraft);
          const approve = makeTag("button", "button button-orange", `Approve and publish ${material.aiModuleCount} modules`);
          approve.type = "button";
          approve.addEventListener("click", () =>
            void reviewLearningMaterial(material, "approve", approve));
          actions.append(approve);
        }
        const reject = makeTag("button", "small-action small-action-danger", "Reject");
        reject.type = "button";
        reject.addEventListener("click", () =>
          void reviewLearningMaterial(material, "reject", reject));
        actions.append(reject);
        form.append(actions);
      } else {
        const formHeading = makeTag("div", "material-review-form-heading");
        formHeading.append(
          makeTag("h4", "", "Review and place in the course"),
          makeTag("p", "", courseModules.length
            ? "Choose where this resource belongs before approving it."
            : "Approve the course curriculum first to make module placement available."),
        );
        form.append(formHeading);
        const moduleSelect = document.createElement("select");
        const modulePlaceholder = document.createElement("option");
        modulePlaceholder.value = "";
        modulePlaceholder.textContent = courseModules.length
          ? "Choose a course module"
          : "Generate and approve course modules first";
        modulePlaceholder.disabled = true;
        modulePlaceholder.selected = !material.moduleId;
        moduleSelect.append(modulePlaceholder);
        for (const module of courseModules) {
          const option = document.createElement("option");
          option.value = module.id;
          option.textContent = `Module ${module.position}: ${module.title}`;
          moduleSelect.append(option);
        }
        if (material.moduleId && courseModules.some((module) => module.id === material.moduleId)) {
          moduleSelect.value = material.moduleId;
        }
        moduleSelect.required = true;
        assignment.module = field("Course module", moduleSelect);
        const week = document.createElement("select");
        addSelectOptions(week, [[1, "Week 1"], [2, "Week 2"], [3, "Week 3"], [4, "Week 4"]]);
        assignment.week = field("Weekly block", week);
        assignment.section = field("Section title", Object.assign(document.createElement("input"), {
          type: "text",
          maxLength: 120,
          required: true,
          value: material.title,
        }), true);
        assignment.start = field("Page start (optional)", Object.assign(document.createElement("input"), {
          type: "number",
          min: 1,
          step: 1,
        }));
        assignment.end = field("Page end (optional)", Object.assign(document.createElement("input"), {
          type: "number",
          min: 1,
          step: 1,
        }));
        assignment.objectives = field("Learner objectives (optional)", Object.assign(document.createElement("textarea"), {
          maxLength: 2000,
          rows: 2,
        }), true);
        assignment.category = field("Classification", document.createElement("select"));
        addSelectOptions(assignment.category, [
          ["reading", "Reading"],
          ["notes", "Notes"],
          ["worksheet", "Worksheet"],
          ["reference", "Reference"],
          ["assessment", "Assessment"],
        ]);
        const approve = makeTag("button", "button button-orange", courseModules.length
          ? "Approve and assign"
          : "Modules not ready");
        approve.type = "button";
        approve.disabled = courseModules.length === 0;
        approve.addEventListener("click", () =>
          void reviewLearningMaterial(material, "approve", approve, assignment));
        const reject = makeTag("button", "small-action small-action-danger", "Reject");
        reject.type = "button";
        reject.addEventListener("click", () =>
          void reviewLearningMaterial(material, "reject", reject));
        actions.append(approve, reject);
        form.append(actions);
      }
      card.append(form);
    }
    materialsList.append(card);
  }
}

function renderWeeklyLessonRepairs() {
  lessonRepairList.replaceChildren();
  if (!weeklyLessonRepairs.length) {
    lessonRepairList.append(makeTag(
      "p",
      "admin-empty",
      "No published daily lesson details need repair.",
    ));
    return;
  }
  for (const item of weeklyLessonRepairs) {
    const card = makeTag("article", "admin-user lesson-repair-card");
    const details = makeTag("div", "admin-user-details");
    details.append(
      makeTag("h4", "", item.programmeTitle),
      makeTag("p", "admin-location-subtitle",
        `Module ${item.modulePosition}: ${item.moduleTitle} · Week ${item.weekNumber}`),
      makeTag("p", "admin-location-subtitle",
        `${item.missingDayCount} daily ${item.missingDayCount === 1 ? "entry needs" : "entries need"} attention`),
    );
    if (item.repairStatus === "generating") {
      details.append(makeTag("p", "admin-message", "Preparing a source-based review draft…"));
    } else if (item.repairStatus === "failed") {
      details.append(makeTag("p", "admin-message is-error", "A repair could not be prepared. You can try again."));
    } else if (item.repairStatus === "drafted") {
      details.append(makeTag("p", "admin-message", "Review and edit the daily lessons before applying them."));
    } else {
      details.append(makeTag("p", "admin-message", "Original course material is available for a source-based repair."));
    }
    card.append(details);

    let editor;
    if (item.repairStatus === "drafted" && item.repairDraft) {
      editor = makeTag("form", "lesson-repair-editor admin-form");
      const addField = (parent, labelText, value, path, wide = false) => {
        const label = makeTag("label", wide ? "is-wide" : "", labelText);
        const input = document.createElement("textarea");
        input.value = window.tgfSafeText ? window.tgfSafeText(value) : typeof value === "string" ? value : "";
        input.rows = Math.min(7, Math.max(2, Math.ceil(input.value.length / 90)));
        input.dataset.repairPath = path;
        label.append(input);
        parent.append(label);
      };
      const days = makeTag("div", "lesson-repair-days");
      for (const [index, day] of item.repairDraft.days.entries()) {
        const dayCard = makeTag("section", "module-week-day lesson-repair-day");
        dayCard.append(makeTag("h5", "", `Day ${index + 1}`));
        addField(dayCard, "Lesson title", day.title, `days.${index}.title`);
        addField(dayCard, "Learning objectives", day.learningObjectives, `days.${index}.learningObjectives`);
        addField(dayCard, "Content outline", day.contentOutline, `days.${index}.contentOutline`, true);
        days.append(dayCard);
      }
      editor.append(days);
      card.append(editor);
    }

    const actions = makeTag("div", "admin-user-controls lesson-repair-actions");
    if (item.repairStatus !== "drafted" && item.repairStatus !== "generating") {
      const generate = makeTag("button", "button button-quiet", "Prepare repair for review");
      generate.type = "button";
      generate.addEventListener("click", () =>
        void generateWeeklyLessonRepair(item, generate));
      actions.append(generate);
    }
    if (item.repairStatus === "drafted" && editor) {
      const save = makeTag("button", "small-action", "Save edits");
      save.type = "button";
      save.addEventListener("click", () =>
        void saveWeeklyLessonRepair(item, editor, "save_draft", save));
      const apply = makeTag("button", "button button-orange", "Approve and update this week");
      apply.type = "button";
      apply.addEventListener("click", () =>
        void saveWeeklyLessonRepair(item, editor, "apply", apply));
      actions.append(save, apply);
    }
    card.append(actions);
    lessonRepairList.append(card);
  }
}

async function loadWeeklyLessonRepairs() {
  if (!lessonRepairList) return;
  setMessage(lessonRepairMessage, "Checking published daily lessons…");
  try {
    weeklyLessonRepairs = await requestJson("/api/admin/curriculum-repairs");
    renderWeeklyLessonRepairs();
    const affectedDays = weeklyLessonRepairs.reduce((total, item) =>
      total + Number(item.missingDayCount || 0), 0);
    setMessage(lessonRepairMessage, affectedDays
      ? `${affectedDays} daily lesson entries across ${weeklyLessonRepairs.length} weekly blocks need review.`
      : "");
  } catch (error) {
    setMessage(lessonRepairMessage, error.message, true);
    lessonRepairList.replaceChildren(makeTag(
      "p",
      "admin-empty",
      "Published lesson checks are unavailable.",
    ));
  }
}

async function generateWeeklyLessonRepair(item, button) {
  button.disabled = true;
  button.textContent = "Preparing review draft…";
  setMessage(lessonRepairMessage,
    `Preparing a repair for Module ${item.modulePosition}, Week ${item.weekNumber} of ${item.programmeTitle}…`);
  try {
    await requestJson(`/api/admin/curriculum-repairs/${encodeURIComponent(item.weekId)}/generate`, {
      method: "POST",
    });
    await loadWeeklyLessonRepairs();
    setMessage(lessonRepairMessage, "Repair draft prepared. Review and edit the five daily lessons before applying it.");
  } catch (error) {
    setMessage(lessonRepairMessage, error.message, true);
    button.disabled = false;
    button.textContent = "Try repair again";
  }
}

async function saveWeeklyLessonRepair(item, editor, action, button) {
  const repair = JSON.parse(JSON.stringify(item.repairDraft));
  for (const field of editor.querySelectorAll("[data-repair-path]")) {
    const path = field.dataset.repairPath.split(".");
    let target = repair;
    for (const part of path.slice(0, -1)) target = target[part];
    target[path[path.length - 1]] = field.value;
  }
  if (action === "apply" && !(await window.tgfDialogs.confirm(
    `Apply the reviewed daily lesson details to Module ${item.modulePosition}, Week ${item.weekNumber} of ${item.programmeTitle}? Only this weekly block will change.`,
  ))) return;
  button.disabled = true;
  try {
    await requestJson(`/api/admin/curriculum-repairs/${encodeURIComponent(item.weekId)}/review`, {
      method: "POST",
      body: JSON.stringify({ action, repair }),
    });
    await loadWeeklyLessonRepairs();
    setMessage(lessonRepairMessage, action === "apply"
      ? "Lesson repair approved. This weekly block is now updated for learners."
      : "Lesson repair edits saved. Review them before applying.");
  } catch (error) {
    setMessage(lessonRepairMessage, error.message, true);
    button.disabled = false;
  }
}

async function loadLearningMaterials() {
  setMessage(materialsMessage, "");
  try {
    learningMaterials = await requestJson("/api/admin/materials");
    const pendingProgrammeIds = [...new Set(learningMaterials
      .filter((material) => material.reviewStatus === "pending")
      .map((material) => material.programmeId))];
    await Promise.all(pendingProgrammeIds.map(async (programmeId) => {
      modulesByProgramme.set(
        programmeId,
        await requestJson(`/api/admin/programmes/${encodeURIComponent(programmeId)}/modules`),
      );
    }));
    renderLearningMaterials();
    setMessage(materialsMessage, "");
    await loadWeeklyLessonRepairs();
  } catch (error) {
    setMessage(materialsMessage, error.message, true);
    materialsList.replaceChildren(makeTag("p", "admin-empty", "Learning material submissions are unavailable."));
  }
}

async function generateLearningMaterialCurriculum(material, moduleCountSelect, button) {
  const moduleCount = Number(moduleCountSelect.value);
  if (!Number.isInteger(moduleCount) || moduleCount < 1 || moduleCount > 8) {
    setMessage(materialsMessage, "Choose between 1 and 8 modules before generating the curriculum.", true);
    return;
  }
  button.disabled = true;
  button.textContent = "Arranging modules and weeks…";
  setMessage(materialsMessage, `Arranging "${material.title}" into ${moduleCount} modules with four weeks each…`);
  try {
    await requestJson(`/api/admin/materials/${encodeURIComponent(material.id)}/generate-curriculum`, {
      method: "POST",
      body: JSON.stringify({ moduleCount }),
    });
    await loadLearningMaterials();
    setMessage(materialsMessage, "Curriculum arranged into modules, four weeks per module, and five study days per week. Review it before approving.");
  } catch (error) {
    await loadLearningMaterials();
    setMessage(materialsMessage, error.message, true);
    button.disabled = false;
  }
}

async function saveLearningMaterialDraft(material, editor, button) {
  const curriculum = JSON.parse(JSON.stringify(material.aiCurriculumDraft));
  for (const field of editor.querySelectorAll("[data-draft-path]")) {
    const path = field.dataset.draftPath.split(".");
    let target = curriculum;
    for (const part of path.slice(0, -1)) target = target[part];
    target[path[path.length - 1]] = field.value;
  }
  button.disabled = true;
  try {
    await requestJson(`/api/admin/materials/${encodeURIComponent(material.id)}/review`, {
      method: "POST",
      body: JSON.stringify({ action: "save_draft", curriculum }),
    });
    await loadLearningMaterials();
    setMessage(materialsMessage, "Draft edits saved. Complete all daily titles, objectives and outlines before approval.");
  } catch (error) {
    setMessage(materialsMessage, error.message, true);
    button.disabled = false;
  }
}

async function reviewLearningMaterial(material, action, button, assignment) {
  let feedback = "";
  if (action === "reject") {
    feedback = await window.tgfDialogs.prompt(`Why is "${material.title}" being rejected?`);
    if (feedback === null) return;
    feedback = feedback.trim();
    if (feedback.length < 5) {
      setMessage(materialsMessage, "Enter rejection feedback of at least 5 characters.", true);
      return;
    }
  }
  if (action === "approve" && assignment && !assignment.section.form.reportValidity()) {
    return;
  }
  const publishesCurriculum = action === "approve" &&
    /\.(pdf|docx)$/i.test(material.originalFilename);
  if (publishesCurriculum && !(await window.tgfDialogs.confirm(
    `Approve ${material.aiModuleCount} modules with four weeks and five study days per week, and replace this course's current curriculum? Each module capstone is at the end of Week 4. Students will begin with the first module.`,
  ))) {
    return;
  }
  button.disabled = true;
  try {
    await requestJson(`/api/admin/materials/${encodeURIComponent(material.id)}/review`, {
      method: "POST",
      body: JSON.stringify({
        action,
        feedback,
        ...(action === "approve" && assignment ? {
          assignment: {
            moduleId: assignment.module.value,
            weekNumber: Number(assignment.week.value),
            sectionTitle: assignment.section.value,
            pageStart: assignment.start.value,
            pageEnd: assignment.end.value,
            learningObjectives: assignment.objectives.value,
            category: assignment.category.value,
          },
        } : {}),
      }),
    });
    if (publishesCurriculum) {
      await Promise.all([loadLearningMaterials(), loadProgrammes()]);
      setMessage(materialsMessage, `Curriculum approved. ${material.aiModuleCount} modules with four weeks and five study days per week are now available in the course dashboards.`);
    } else {
      await loadLearningMaterials();
      setMessage(materialsMessage, `Learning material ${action === "approve" ? "approved and assigned" : "rejected"}.`);
    }
  } catch (error) {
    setMessage(materialsMessage, error.message, true);
    button.disabled = false;
  }
}

function formatClassDelivery(liveClass) {
  if (liveClass.deliveryMode === "location") return `TGFVP location · ${liveClass.locationName || "Location unavailable"}`;
  if (liveClass.deliveryMode === "venue") return `Other venue · ${liveClass.venue}`;
  return "Online meeting";
}

function renderAdminTimetables() {
  timetableList.replaceChildren();
  const search = timetableSearch.value.trim().toLowerCase();
  const filtered = adminTimetables.filter((liveClass) => {
    if (timetableStatusFilter.value !== "all" &&
        liveClass.approvalStatus !== timetableStatusFilter.value) return false;
    return !search || [
      liveClass.title,
      liveClass.teacherName,
      liveClass.teacherEmail,
      liveClass.programmeTitle,
      liveClass.moduleTitle,
      liveClass.locationName,
      liveClass.venue,
    ].some((value) => String(value || "").toLowerCase().includes(search));
  });
  if (!filtered.length) {
    timetableList.append(makeTag("p", "admin-empty",
      adminTimetables.length
        ? "No schedules match these filters."
        : "There are no active or reviewable timetable entries."));
    return;
  }
  for (const liveClass of filtered) {
    const row = makeTag("article", "admin-user");
    const details = makeTag("div", "admin-user-details");
    const startsAt = new Intl.DateTimeFormat("en-CM", {
      dateStyle: "medium",
      timeStyle: "short",
    }).format(new Date(liveClass.startsAt));
    details.append(
      makeTag("h3", "", liveClass.title),
      makeTag("p", "admin-location-subtitle", `${liveClass.programmeTitle} · ${liveClass.moduleTitle}`),
      makeTag("p", "admin-location-subtitle", `${liveClass.teacherName} · ${liveClass.teacherEmail}`),
      makeTag("p", "admin-location-subtitle", `${startsAt} · ${formatClassDelivery(liveClass)}`),
    );
    if (liveClass.rejectionReason) {
      details.append(makeTag("p", "admin-message is-error", `Decline reason: ${liveClass.rejectionReason}`));
    }
    const statusLabel = liveClass.isActive === false && liveClass.approvalStatus !== "rejected"
      ? "cancelled"
      : liveClass.approvalStatus;
    const status = makeTag(
      "span",
      statusLabel === "approved" ? "visibility-badge" : "visibility-badge is-hidden",
      statusLabel,
    );
    details.append(status);
    const actions = makeTag("div", "admin-user-controls material-review-actions");
    if (liveClass.approvalStatus === "pending") {
      const approve = makeTag("button", "small-action", "Approve");
      approve.type = "button";
      approve.addEventListener("click", () => void reviewAdminTimetable(liveClass, "approve", approve));
      const reject = makeTag("button", "small-action small-action-danger", "Decline");
      reject.type = "button";
      reject.addEventListener("click", () => void reviewAdminTimetable(liveClass, "reject", reject));
      actions.append(approve, reject);
    }
    const edit = makeTag("button", "small-action", "Edit");
    edit.type = "button";
    edit.addEventListener("click", () => openTimetableEditor(liveClass));
    const remove = makeTag("button", "small-action small-action-danger", "Move to trash");
    remove.type = "button";
    remove.addEventListener("click", () => void trashAdminTimetable(liveClass, remove));
    actions.append(edit, remove);
    row.append(details, actions);
    timetableList.append(row);
  }
}

async function loadAdminTimetables() {
  setMessage(timetableMessage, "");
  try {
    adminTimetables = await requestJson("/api/admin/timetables");
    renderAdminTimetables();
    setMessage(timetableMessage, "");
  } catch (error) {
    setMessage(timetableMessage, error.message, true);
    timetableList.replaceChildren(makeTag("p", "admin-empty", "Timetables are unavailable."));
  }
}

async function reviewAdminTimetable(liveClass, action, button) {
  const reason = action === "reject"
    ? await promptForRejectionReason(`Decline "${liveClass.title}"`)
    : "";
  if (action === "reject" && reason === null) return;
  button.disabled = true;
  try {
    await requestJson(`/api/admin/timetables/${encodeURIComponent(liveClass.id)}/review`, {
      method: "POST",
      body: JSON.stringify({ action, ...(action === "reject" ? { reason } : {}) }),
    });
    await loadAdminTimetables();
    setMessage(timetableMessage, `Timetable ${action === "approve" ? "approved" : "declined"}.`);
  } catch (error) {
    setMessage(timetableMessage, error.message, true);
    button.disabled = false;
  }
}

function syncTimetableEditorFields() {
  const mode = document.querySelector("#timetable-editor-mode").value;
  for (const field of timetableEditorDialog.querySelectorAll("[data-timetable-editor-field]")) {
    field.hidden = field.dataset.timetableEditorField !== mode;
  }
  document.querySelector("#timetable-editor-url").required = mode === "online";
  document.querySelector("#timetable-editor-location").required = mode === "location";
  document.querySelector("#timetable-editor-venue").required = mode === "venue";
}

function openTimetableEditor(liveClass) {
  const moduleSelect = document.querySelector("#timetable-editor-module");
  const moduleOptions = [];
  for (const programme of programmes.filter((item) => item.isActive)) {
    for (const module of modulesByProgramme.get(programme.id) || []) {
      moduleOptions.push([module.id, `${programme.title} · Module ${module.position}: ${module.title}`]);
    }
  }
  addSelectOptions(moduleSelect, moduleOptions, liveClass.moduleId);
  const locationSelect = document.querySelector("#timetable-editor-location");
  const activeLocations = locations.filter((location) => location.isActive);
  addSelectOptions(
    locationSelect,
    activeLocations.map((location) => [location.id, `${location.city} · ${location.region}`]),
    liveClass.locationId || "",
  );
  const start = new Date(liveClass.startsAt);
  start.setMinutes(start.getMinutes() - start.getTimezoneOffset());
  document.querySelector("#timetable-editor-id").value = liveClass.id;
  document.querySelector("#timetable-editor-title").value = liveClass.title;
  document.querySelector("#timetable-editor-start").value = start.toISOString().slice(0, 16);
  document.querySelector("#timetable-editor-mode").value = liveClass.deliveryMode;
  document.querySelector("#timetable-editor-url").value = liveClass.meetingUrl || "";
  document.querySelector("#timetable-editor-venue").value = liveClass.venue || "";
  setMessage(document.querySelector("#timetable-editor-message"), "");
  syncTimetableEditorFields();
  timetableEditorDialog.showModal();
}

async function saveAdminTimetable(event) {
  event.preventDefault();
  if (!timetableEditorForm.reportValidity()) return;
  const button = timetableEditorForm.querySelector('button[type="submit"]');
  button.disabled = true;
  setMessage(document.querySelector("#timetable-editor-message"), "Saving timetable…");
  const mode = document.querySelector("#timetable-editor-mode").value;
  try {
    await requestJson(`/api/admin/timetables/${encodeURIComponent(document.querySelector("#timetable-editor-id").value)}`, {
      method: "PATCH",
      body: JSON.stringify({
        moduleId: document.querySelector("#timetable-editor-module").value,
        title: document.querySelector("#timetable-editor-title").value,
        startsAt: new Date(document.querySelector("#timetable-editor-start").value).toISOString(),
        deliveryMode: mode,
        meetingUrl: mode === "online" ? document.querySelector("#timetable-editor-url").value : "",
        locationId: mode === "location" ? document.querySelector("#timetable-editor-location").value : "",
        venue: mode === "venue" ? document.querySelector("#timetable-editor-venue").value : "",
      }),
    });
    timetableEditorDialog.close();
    await loadAdminTimetables();
    setMessage(timetableMessage, "Timetable saved.");
  } catch (error) {
    setMessage(document.querySelector("#timetable-editor-message"), error.message, true);
  } finally {
    button.disabled = false;
  }
}

async function trashAdminTimetable(liveClass, button) {
  if (!(await window.tgfDialogs.confirm(`Move "${liveClass.title}" to the recoverable trash?`))) return;
  button.disabled = true;
  try {
    await requestJson(`/api/admin/timetables/${encodeURIComponent(liveClass.id)}`, { method: "DELETE" });
    await loadAdminTimetables();
    setMessage(timetableMessage, "Timetable moved to trash.");
  } catch (error) {
    setMessage(timetableMessage, error.message, true);
    button.disabled = false;
  }
}

function renderAdminTeacherProfiles() {
  teacherProfileList.replaceChildren();
  if (!adminTeacherProfiles.length) {
    teacherProfileList.append(makeTag("p", "admin-empty", "There are no active teacher accounts to review."));
    return;
  }
  for (const profile of adminTeacherProfiles) {
    const row = makeTag("article", "admin-user");
    const details = makeTag("div", "admin-user-details");
    if (profile.photoUrl) {
      const photo = document.createElement("img");
      photo.className = "teacher-profile-photo-preview";
      photo.src = profile.photoUrl;
      photo.alt = `${profile.name}'s profile photo`;
      details.append(photo);
    }
    details.append(
      makeTag("h3", "", profile.name),
      makeTag("p", "admin-location-subtitle", `${profile.email} · ${profile.title || "No professional title provided"}`),
      makeTag("p", "admin-location-subtitle", profile.biography || "No biography provided."),
      makeTag("p", "admin-location-subtitle", profile.qualifications || "No qualifications provided."),
      makeTag("p", "admin-location-subtitle", profile.assignedProgrammes.length
        ? `Courses assigned: ${profile.assignedProgrammes.join(", ")}`
        : "No courses assigned yet."),
      makeTag("span", profile.isVisible ? "visibility-badge" : "visibility-badge is-hidden",
        profile.isVisible ? "Visible to learners" : "Hidden from learners"),
    );
    const toggle = makeTag("button", profile.isVisible ? "small-action small-action-danger" : "small-action",
      profile.isVisible ? "Hide profile" : "Publish profile");
    toggle.type = "button";
    toggle.addEventListener("click", () => void setTeacherProfileVisibility(profile, toggle));
    const account = users.find((user) => user.id === profile.id);
    const setPassword = makeTag("button", "small-action", "Reset password");
    setPassword.type = "button";
    setPassword.disabled = !account;
    setPassword.addEventListener("click", () => {
      if (account) openAccountPasswordDialog(account, teacherProfilesMessage);
    });
    row.append(details, toggle, setPassword);
    teacherProfileList.append(row);
  }
}

async function loadAdminTeacherProfiles() {
  setMessage(teacherProfilesMessage, "");
  try {
    adminTeacherProfiles = await requestJson("/api/admin/teacher-profiles");
    renderAdminTeacherProfiles();
    setMessage(teacherProfilesMessage, "");
  } catch (error) {
    setMessage(teacherProfilesMessage, error.message, true);
    teacherProfileList.replaceChildren(makeTag("p", "admin-empty", "Teacher profiles are unavailable."));
  }
}

async function setTeacherProfileVisibility(profile, button) {
  button.disabled = true;
  try {
    await requestJson(`/api/admin/teacher-profiles/${encodeURIComponent(profile.id)}/visibility`, {
      method: "PATCH",
      body: JSON.stringify({ isVisible: !profile.isVisible }),
    });
    await loadAdminTeacherProfiles();
    setMessage(teacherProfilesMessage, `Profile ${profile.isVisible ? "hidden" : "published"}.`);
  } catch (error) {
    setMessage(teacherProfilesMessage, error.message, true);
    button.disabled = false;
  }
}

function renderPendingAccounts() {
  pendingAccountList.replaceChildren();
  pendingAccountCount.textContent = String(pendingAccounts.length);
  pendingAccountNavCount.textContent = String(pendingAccounts.length);
  pendingAccountNavCount.hidden = pendingAccounts.length === 0;
  if (!pendingAccounts.length) {
    pendingAccountList.append(makeTag("p", "admin-empty", "There are no student or teacher registrations waiting for approval."));
    return;
  }
  for (const account of pendingAccounts) {
    const row = makeTag("article", "admin-user pending-account-row");
    const details = makeTag("div", "admin-user-details");
    const registered = new Intl.DateTimeFormat("en-CM", {
      dateStyle: "medium",
      timeStyle: "short",
    }).format(new Date(account.registeredAt));
    details.append(
      makeTag("h3", "", account.fullName),
      makeTag("p", "admin-location-subtitle", account.role === "teacher" ? "Teacher account" : "Student account"),
      makeTag("p", "admin-location-subtitle", account.email),
      makeTag("p", "admin-location-subtitle", `WhatsApp: ${account.whatsappNumber || "Not provided"}`),
      ...(account.role === "teacher" ? [] : [makeTag("p", "admin-location-subtitle", `Course: ${account.courses}`)]),
      makeTag("p", "admin-location-subtitle", `Registered ${registered}`),
    );
    const actions = makeTag("div", "admin-user-controls");
    const approve = makeTag("button", "small-action pending-account-approve", "Approve");
    approve.type = "button";
    approve.addEventListener("click", () => void reviewPendingAccount(account, "approve", approve));
    const reject = makeTag("button", "small-action small-action-danger", "Reject");
    reject.type = "button";
    reject.addEventListener("click", () => openRejectAccount(account));
    actions.append(approve, reject);
    row.append(details, actions);
    pendingAccountList.append(row);
  }
}

async function loadPendingAccounts() {
  try {
    pendingAccounts = await requestJson("/api/admin/pending-accounts");
    renderPendingAccounts();
    setMessage(pendingAccountMessage, "");
  } catch (error) {
    setMessage(pendingAccountMessage, error.message, true);
  }
}

async function reviewPendingAccount(account, action, button) {
  button.disabled = true;
  setMessage(pendingAccountMessage, `${action === "approve" ? "Approving" : "Rejecting"} ${account.fullName}…`);
  try {
    await requestJson(`/api/admin/pending-accounts/${encodeURIComponent(account.id)}/review`, {
      method: "POST",
      body: JSON.stringify({ action, ...(action === "reject" ? { reason: rejectAccountReason.value.trim() } : {}) }),
    });
    await Promise.all([loadPendingAccounts(), loadUsers()]);
    setMessage(pendingAccountMessage, `${account.fullName}'s account was ${action === "approve" ? "approved" : "rejected"}.`);
    return true;
  } catch (error) {
    setMessage(action === "reject" ? rejectAccountMessage : pendingAccountMessage, error.message, true);
    button.disabled = false;
    return false;
  }
}

function openRejectAccount(account) {
  accountBeingRejected = account;
  rejectAccountForm.reset();
  setMessage(rejectAccountMessage, "");
  rejectAccountDialog.showModal();
  rejectAccountReason.focus();
}

function promptForRejectionReason(title) {
  return new Promise((resolve) => {
    finishRejectionReason = (reason) => {
      finishRejectionReason = null;
      resolve(reason);
      rejectionReasonDialog.close();
    };
    document.querySelector("#rejection-reason-title").textContent = title;
    rejectionReasonForm.reset();
    setMessage(rejectionReasonMessage, "");
    rejectionReasonDialog.showModal();
    rejectionReasonText.focus();
  });
}

async function reviewPayment(request, action, button) {
  if (button.dataset.actionRunning === "true") return;
  button.dataset.actionRunning = "true";
  button.disabled = true;
  const statusMessage = document.querySelector("[data-admin-view-panel=payments]").hidden
    ? enrollmentMessage
    : paymentsMessage;
  const reason = action === "reject"
    ? await promptForRejectionReason(`Decline ${request.fullName}'s payment`)
    : "";
  if (action === "reject" && reason === null) {
    button.disabled = false;
    delete button.dataset.actionRunning;
    return;
  }
  if (action === "reject" && reason.trim().length < 5) {
    setMessage(enrollmentMessage, "Enter a rejection reason of at least 5 characters.", true);
    button.disabled = false;
    delete button.dataset.actionRunning;
    return;
  }
  if (action === "approve" && !(await window.tgfDialogs.confirm(
    `Mark ${request.fullName}'s payment as verified?`,
  ))) {
    button.disabled = false;
    delete button.dataset.actionRunning;
    return;
  }
  setButtonLoading(button, true, action === "approve" ? "Verifying payment…" : "Rejecting payment…");
  setMessage(statusMessage, `${action === "approve" ? "Approving" : "Declining"} ${request.fullName}'s payment…`);
  try {
    await requestJson(`/api/admin/payments/${encodeURIComponent(request.paymentId)}/review`, {
      method: "POST",
      body: JSON.stringify({ action, ...(action === "reject" ? { reason: reason.trim() } : {}) }),
    });
    const [enrollmentsRefreshed] = await Promise.all([loadEnrollments(), loadPayments()]);
    setMessage(statusMessage, action === "approve"
      ? enrollmentsRefreshed
        ? `Payment verified for ${request.fullName}. Enrollment can now be approved.`
        : `Payment verified for ${request.fullName}, but the enrollment list could not be refreshed. Refresh to continue.`
      : `${request.fullName}'s payment was declined.`);
  } catch (error) {
    setMessage(statusMessage, error.message, true);
    setButtonLoading(button, false);
  } finally {
    delete button.dataset.actionRunning;
  }
}

async function reviewEnrollment(request, action, button) {
  if (button.dataset.actionRunning === "true") return;
  button.dataset.actionRunning = "true";
  button.disabled = true;
  if (action === "approve" && !(await window.tgfDialogs.confirm(
    `Approve ${request.fullName}'s enrollment in ${request.programmeTitle}?`,
  ))) {
    button.disabled = false;
    delete button.dataset.actionRunning;
    return;
  }
  const reason = action === "reject"
    ? await promptForRejectionReason(`Reject ${request.fullName}'s enrollment`)
    : "";
  if (action === "reject" && reason === null) {
    button.disabled = false;
    delete button.dataset.actionRunning;
    return;
  }
  if (action === "reject" && reason.trim().length < 5) {
    setMessage(enrollmentMessage, "Enter a rejection reason of at least 5 characters.", true);
    button.disabled = false;
    delete button.dataset.actionRunning;
    return;
  }
  setButtonLoading(button, true, action === "approve" ? "Approving enrollment…" : "Rejecting enrollment…");
  setMessage(enrollmentMessage, `${action === "approve" ? "Approving" : "Rejecting"} ${request.fullName}'s enrollment…`);
  try {
    await requestJson(`/api/admin/enrollments/${encodeURIComponent(request.id)}/review`, {
      method: "POST",
      body: JSON.stringify({ action, ...(action === "reject" ? { reason: reason.trim() } : {}) }),
    });
    const [enrollmentsRefreshed] = await Promise.all([loadEnrollments(), loadPayments()]);
    if (!enrollmentsRefreshed) {
      setButtonLoading(button, false);
      setMessage(
        enrollmentMessage,
        `Enrollment was ${action === "approve" ? "approved" : "rejected"} for ${request.fullName}, but the list could not be refreshed. Refresh to confirm.`,
        true,
      );
      return;
    }
    setMessage(enrollmentMessage, action === "approve"
      ? `Enrollment approved for ${request.fullName}.`
      : `${request.fullName}'s enrollment was rejected.`);
  } catch (error) {
    setMessage(enrollmentMessage, error.message, true);
    setButtonLoading(button, false);
  } finally {
    delete button.dataset.actionRunning;
  }
}
function openEditor(location = null) {
  setDashboardView("locations");
  setMessage(formMessage, "");
  locationForm.reset();
  locationIdField.value = location?.id || "";
  cityField.value = location?.city || "";
  regionField.value = location?.region || "";
  addressField.value = location?.address || "";
  descriptionField.value = location?.description || "";
  sortOrderField.value = String(location?.sortOrder ?? locations.length + 1);
  activeField.checked = location?.isActive ?? true;
  imageUrlField.value = location?.imageUrl || "";
  photoField.value = "";
  photoPreview.src = imageUrlField.value;
  photoPreviewWrap.hidden = !imageUrlField.value;
  editorHeading.textContent = location ? `Edit ${location.city}` : "Add a location";
  saveButton.firstChild.textContent = location ? "Save changes " : "Save location ";
  editorPanel.hidden = false;
  adminWorkspace.classList.add("is-editing");
  cityField.focus();
  editorPanel.scrollIntoView({ behavior: "smooth", block: "start" });
}

function closeEditor() {
  editorPanel.hidden = true;
  adminWorkspace.classList.remove("is-editing");
  locationForm.reset();
  imageUrlField.value = "";
  photoPreview.removeAttribute("src");
  photoPreviewWrap.hidden = true;
  setMessage(formMessage, "");
}

async function uploadPhoto(file, folder = "locations") {
  const formData = new FormData();
  formData.set("file", file);
  formData.set("folder", folder);
  const uploaded = await requestJson("/api/admin/media-upload", {
    method: "POST",
    body: formData,
  });
  if (typeof uploaded.imageUrl !== "string" ||
      !uploaded.imageUrl.startsWith("/api/public/media/")) {
    throw new Error("The photo could not be uploaded.");
  }
  return uploaded.imageUrl;
}

async function deleteLocation(location) {
  if (!(await window.tgfDialogs.confirm(`Delete the ${location.city} location? This cannot be undone.`))) return;
  setMessage(dashboardMessage, `Deleting ${location.city}…`);
  try {
    await requestJson(`/api/admin/locations/${encodeURIComponent(location.id)}`, {
      method: "DELETE",
    });
    locations = locations.filter((item) => item.id !== location.id);
    renderLocations();
    setMessage(dashboardMessage, `${location.city} has been deleted.`);
  } catch (error) {
    setMessage(dashboardMessage, error.message, true);
    if (error.message.includes("sign in again")) showLogin();
  }
}

document.querySelector("#new-location").addEventListener("click", () => openEditor());
document.querySelector("#cancel-location").addEventListener("click", closeEditor);
document.querySelector("#cancel-location-form").addEventListener("click", closeEditor);
document.querySelector("#dismiss-credential").addEventListener("click", () => {
  credentialCard.hidden = true;
  credentialPassword.textContent = "";
  credentialEmail.textContent = "";
  credentialLoginLink.removeAttribute("href");
  setMessage(credentialMessage, "");
});
document.querySelector("#copy-credential").addEventListener("click", async (event) => {
  const button = event.currentTarget;
  try {
    await navigator.clipboard.writeText(
      `Email: ${credentialEmail.textContent}\n${credentialIsTemporary ? "Temporary password" : "Password"}: ${credentialPassword.textContent}\nSign in: ${new URL(credentialLoginLink.href, window.location.origin).href}`,
    );
    button.textContent = "Login details copied";
  } catch {
    setMessage(credentialMessage, "Clipboard access is unavailable. Select and copy the login details above.", true);
  }
});

teacherAccountForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!teacherAccountForm.reportValidity()) return;
  const password = teacherAccountForm.elements.password.value;
  if (password !== teacherAccountForm.elements.confirmPassword.value) {
    setMessage(teacherAccountFormMessage, "The passwords do not match.", true);
    teacherAccountForm.elements.confirmPassword.focus();
    return;
  }
  const button = teacherAccountForm.querySelector('button[type="submit"]');
  button.disabled = true;
  setMessage(teacherAccountFormMessage, "");
  try {
    const result = await requestJson("/api/admin/users", {
      method: "POST",
      body: JSON.stringify({
        fullName: teacherAccountForm.elements.fullName.value.trim(),
        email: teacherAccountForm.elements.email.value.trim(),
        gender: teacherAccountForm.elements.gender.value,
        password,
        role: "teacher",
        subsidiary: "tgfvp",
      }),
    });
    users.push(result.user);
    users.sort((left, right) => left.fullName.localeCompare(right.fullName));
    renderUsers();
    teacherAccountForm.reset();
    showCredential(
      result.user.fullName,
      result.temporaryPassword || password,
      result.user.email,
      result.user.role,
      Boolean(result.user.mustChangePassword),
    );
    setMessage(teacherAccountFormMessage, `Teacher account created for ${result.user.fullName}.`);
    await loadAdminTeacherProfiles();
  } catch (error) {
    setMessage(teacherAccountFormMessage, error.message, true);
  } finally {
    button.disabled = false;
  }
});

function openAccountPasswordDialog(user, messageTarget = accountMessage) {
  accountBeingPasswordUpdated = user;
  accountPasswordStatusTarget = messageTarget;
  accountPasswordForm.reset();
  document.querySelector("#account-password-heading").textContent = `Set new password for ${user.fullName}`;
  setMessage(accountPasswordMessage, "");
  accountPasswordDialog.showModal();
  accountPasswordInput.focus();
}

accountPasswordForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!accountPasswordForm.reportValidity() || !accountBeingPasswordUpdated) return;
  if (accountPasswordInput.value !== accountPasswordConfirmation.value) {
    setMessage(accountPasswordMessage, "The passwords do not match.", true);
    accountPasswordConfirmation.focus();
    return;
  }

  saveAccountPasswordButton.disabled = true;
  const user = accountBeingPasswordUpdated;
  const saved = await saveUser(
    user,
    user.role,
    user.subsidiary,
    user.isFrozen,
    false,
    accountPasswordMessage,
    accountPasswordInput.value,
  );
  saveAccountPasswordButton.disabled = false;
  if (saved) {
    accountPasswordDialog.close();
    setMessage(accountPasswordStatusTarget, `Password updated for ${user.fullName}.`);
  }
});

accountPasswordDialog.addEventListener("close", () => {
  accountPasswordForm.reset();
  saveAccountPasswordButton.disabled = false;
  accountBeingPasswordUpdated = null;
});

document.querySelector("#cancel-account-password").addEventListener("click", () => {
  accountPasswordDialog.close();
});

document.querySelector("#generate-temporary-password")?.addEventListener("click", async () => {
  if (!accountBeingPasswordUpdated) return;
  if (!(await window.tgfDialogs.confirm(`Generate a one-time temporary password for ${accountBeingPasswordUpdated.fullName}?`))) return;
  const button = document.querySelector("#generate-temporary-password");
  button.disabled = true;
  setMessage(accountPasswordMessage, "Generating temporary password…");
  try {
    const result = await requestJson(
      `/api/admin/users/${encodeURIComponent(accountBeingPasswordUpdated.id)}/temporary-password`,
      { method: "POST", body: JSON.stringify({ confirm: true }) },
    );
    accountPasswordDialog.close();
    showCredential(
      accountBeingPasswordUpdated.fullName,
      result.temporaryPassword,
      result.email,
      accountBeingPasswordUpdated.role,
      true,
    );
  } catch (error) {
    setMessage(accountPasswordMessage, error.message, true);
  } finally {
    button.disabled = false;
  }
});

document.querySelector("#remove-photo").addEventListener("click", () => {
  imageUrlField.value = "";
  photoField.value = "";
  photoPreview.removeAttribute("src");
  photoPreviewWrap.hidden = true;
});

document.querySelector("#new-board-member").addEventListener("click", () => openBoardEditor());
document.querySelector("#cancel-board-member").addEventListener("click", () => {
  boardForm.hidden = true;
  boardForm.reset();
  boardPhotoUrl.value = "";
  boardPhotoPreviewWrap.hidden = true;
  setMessage(boardFormMessage, "");
});

boardPhoto.addEventListener("change", async () => {
  const file = boardPhoto.files?.[0];
  if (!file) return;
  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type) || file.size > 8 * 1024 * 1024) {
    boardPhoto.value = "";
    setMessage(boardFormMessage, "Choose a JPG, PNG or WebP portrait smaller than 8 MB.", true);
    return;
  }
  const button = document.querySelector("#save-board-member");
  button.disabled = true;
  setMessage(boardFormMessage, "Uploading the profile portrait…");
  try {
    boardPhotoUrl.value = await uploadPhoto(file, "board");
    boardPhotoPreview.src = boardPhotoUrl.value;
    boardPhotoPreviewWrap.hidden = false;
    setMessage(boardFormMessage, "Portrait uploaded. Save the profile to publish it.");
  } catch (error) {
    boardPhoto.value = "";
    setMessage(boardFormMessage, error.message, true);
  } finally {
    button.disabled = false;
  }
});

boardForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!boardForm.reportValidity()) return;
  const button = document.querySelector("#save-board-member");
  const id = document.querySelector("#board-member-id").value;
  button.disabled = true;
  setMessage(boardFormMessage, "Saving profile…");
  try {
    const saved = await requestJson(
      id ? `/api/admin/board-members/${encodeURIComponent(id)}` : "/api/admin/board-members",
      {
        method: id ? "PATCH" : "POST",
        body: JSON.stringify({
          fullName: document.querySelector("#board-member-name").value,
          positionTitle: document.querySelector("#board-member-title").value,
          hierarchyGroup: document.querySelector("#board-member-group").value,
          biography: document.querySelector("#board-member-bio").value,
          photoUrl: boardPhotoUrl.value,
          sortOrder: Number(document.querySelector("#board-member-order").value),
          isActive: document.querySelector("#board-member-active").checked,
        }),
      },
    );
    const existing = boardMembers.findIndex((member) => member.id === saved.id);
    if (existing < 0) boardMembers.push(saved);
    else boardMembers[existing] = saved;
    boardMembers.sort((left, right) => hierarchyGroups.indexOf(left.hierarchyGroup) - hierarchyGroups.indexOf(right.hierarchyGroup) || left.sortOrder - right.sortOrder);
    renderBoardMembers();
    boardForm.hidden = true;
    boardForm.reset();
    setMessage(boardMessage, `${saved.fullName}'s profile was saved.`);
  } catch (error) {
    setMessage(boardFormMessage, error.message, true);
  } finally {
    button.disabled = false;
  }
});

photoField.addEventListener("change", async () => {
  const file = photoField.files?.[0];
  if (!file) return;
  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type) || file.size > 8 * 1024 * 1024) {
    photoField.value = "";
    setMessage(formMessage, "Choose a JPG, PNG or WebP image smaller than 8 MB.", true);
    return;
  }

  const uploadButtonText = saveButton.firstChild.textContent;
  saveButton.disabled = true;
  saveButton.firstChild.textContent = "Uploading photo… ";
  setMessage(formMessage, "Uploading photo…");
  try {
    const imageUrl = await uploadPhoto(file);
    imageUrlField.value = imageUrl;
    photoPreview.src = imageUrl;
    photoPreviewWrap.hidden = false;
    setMessage(formMessage, "Photo uploaded. Save the location to publish it.");
  } catch (error) {
    photoField.value = "";
    setMessage(formMessage, error.message, true);
  } finally {
    saveButton.disabled = false;
    saveButton.firstChild.textContent = uploadButtonText;
  }
});

locationForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!locationForm.reportValidity()) return;

  const id = locationIdField.value;
  const body = {
    city: cityField.value.trim(),
    region: regionField.value.trim(),
    address: addressField.value.trim(),
    description: descriptionField.value.trim(),
    imageUrl: imageUrlField.value,
    isActive: activeField.checked,
    sortOrder: Number(sortOrderField.value),
  };
  const originalLabel = saveButton.firstChild.textContent;
  saveButton.disabled = true;
  saveButton.firstChild.textContent = "Saving… ";
  setMessage(formMessage, "");
  try {
    const saved = await requestJson(
      id ? `/api/admin/locations/${encodeURIComponent(id)}` : "/api/admin/locations",
      { method: id ? "PATCH" : "POST", body: JSON.stringify(body) },
    );
    const existingIndex = locations.findIndex((location) => location.id === saved.id);
    if (existingIndex < 0) locations.push(saved);
    else locations[existingIndex] = saved;
    locations.sort(
      (left, right) => left.sortOrder - right.sortOrder || left.city.localeCompare(right.city),
    );
    renderLocations();
    closeEditor();
    setMessage(dashboardMessage, `${saved.city} has been saved.`);
  } catch (error) {
    setMessage(formMessage, error.message, true);
    if (error.message.includes("sign in again")) showLogin();
  } finally {
    saveButton.disabled = false;
    saveButton.firstChild.textContent = originalLabel;
  }
});

const accountRoleField = document.querySelector("#account-role");
const accountSubsidiaryField = document.querySelector("#account-subsidiary");
addSelectOptions(accountRoleField, roleOptions, "operations");
addSelectOptions(accountSubsidiaryField, subsidiaryOptions, "tgfvp");
accountForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!accountForm.reportValidity()) return;
  const password = accountForm.elements.password.value;
  const confirmPassword = accountForm.elements.confirmPassword.value;
  if ((password || confirmPassword) && password !== confirmPassword) {
    setMessage(accountFormMessage, "The passwords do not match.", true);
    accountForm.elements.confirmPassword.focus();
    return;
  }
  const button = accountForm.querySelector('button[type="submit"]');
  button.disabled = true;
  setMessage(accountFormMessage, "");
  try {
    const result = await requestJson("/api/admin/users", {
      method: "POST",
      body: JSON.stringify({
        fullName: accountForm.elements.fullName.value.trim(),
        email: accountForm.elements.email.value.trim(),
        ...(password ? { password } : {}),
        role: accountForm.elements.role.value,
        subsidiary: accountForm.elements.subsidiary.value,
        gender: accountForm.elements.gender.value,
      }),
    });
    users.push(result.user);
    users.sort((left, right) => left.fullName.localeCompare(right.fullName));
    renderUsers();
    if (result.user.role === "learner") await loadAdminStudents();
    accountForm.reset();
    addSelectOptions(accountRoleField, roleOptions, "operations");
    addSelectOptions(accountSubsidiaryField, subsidiaryOptions, "tgfvp");
    showCredential(
      result.user.fullName,
      result.temporaryPassword || password,
      result.user.email,
      result.user.role,
      Boolean(result.user.mustChangePassword),
    );
    setMessage(accountMessage, `Account created for ${result.user.fullName}.`);
  } catch (error) {
    setMessage(accountFormMessage, error.message, true);
  } finally {
    button.disabled = false;
  }
});

flyerFile.addEventListener("change", async () => {
  const file = flyerFile.files?.[0];
  if (!file) return;
  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type) || file.size > 8 * 1024 * 1024) {
    flyerFile.value = "";
    setMessage(settingsMessage, "Choose a JPG, PNG or WebP image smaller than 8 MB.", true);
    return;
  }
  saveSettingsButton.disabled = true;
  setMessage(settingsMessage, "Uploading the flyer…");
  try {
    flyerImageUrl.value = await uploadPhoto(file, "flyers");
    flyerPreview.src = flyerImageUrl.value;
    flyerPreviewWrap.hidden = false;
    setMessage(settingsMessage, "Flyer uploaded. Save the settings to publish it.");
  } catch (error) {
    flyerFile.value = "";
    setMessage(settingsMessage, error.message, true);
  } finally {
    saveSettingsButton.disabled = false;
  }
});

flyerDateField.addEventListener("input", () => {
  flyerPreviewDate.textContent = flyerDateField.value.toUpperCase();
});

settingsForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!settingsForm.reportValidity()) return;
  saveSettingsButton.disabled = true;
  setMessage(settingsMessage, "Saving website settings…");
  try {
    await requestJson("/api/admin/site-settings", {
      method: "PATCH",
      body: JSON.stringify({
        resumptionDate: settingsForm.elements.resumptionDate.value,
        resumptionLabel: settingsForm.elements.resumptionLabel.value.trim(),
        accentColor: settingsForm.elements.accentColor.value,
        flyerImageUrl: flyerImageUrl.value,
        flyerDateText: flyerDateField.value.trim(),
      }),
    });
    setMessage(settingsMessage, "Website settings saved and published.");
    flyerFile.value = "";
  } catch (error) {
    setMessage(settingsMessage, error.message, true);
  } finally {
    saveSettingsButton.disabled = false;
  }
});

programmeForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!programmeForm.reportValidity()) return;
  const button = programmeForm.querySelector('button[type="submit"]');
  button.disabled = true;
  try {
    await requestJson("/api/admin/programmes", {
      method: "POST",
      body: JSON.stringify({
        title: document.querySelector("#programme-title").value,
        description: document.querySelector("#programme-description").value,
        sortOrder: Number(document.querySelector("#programme-order").value),
        registrationFee: Number(document.querySelector("#programme-registration-fee").value),
        isActive: true,
      }),
    });
    programmeForm.reset();
    document.querySelector("#programme-order").value = "10";
    document.querySelector("#programme-registration-fee").value = "0";
    await loadProgrammes();
    setMessage(courseMessage, "Programme created. Add its modules below.");
  } catch (error) {
    setMessage(courseMessage, error.message, true);
  } finally {
    button.disabled = false;
  }
});

moduleForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!moduleForm.reportValidity()) return;
  const button = moduleForm.querySelector('button[type="submit"]');
  button.disabled = true;
  setMessage(moduleFormMessage, "");
  const moduleId = document.querySelector("#module-id").value;
  try {
    await requestJson(
      moduleId
        ? `/api/admin/modules/${encodeURIComponent(moduleId)}`
        : `/api/admin/programmes/${encodeURIComponent(document.querySelector("#module-programme").value)}/modules`,
      {
        method: moduleId ? "PATCH" : "POST",
        body: JSON.stringify({
          title: document.querySelector("#module-title").value,
          description: document.querySelector("#module-description").value,
          lessonContent: document.querySelector("#module-content").value,
          meetingUrl: document.querySelector("#module-meeting-url").value,
          position: Number(document.querySelector("#module-position").value),
          isReleased: document.querySelector("#module-released").checked,
        }),
      },
    );
    resetModuleEditor();
    await loadProgrammes();
    setMessage(courseMessage, moduleId ? "Module details saved." : "Module added. Manage its release above.");
  } catch (error) {
    setMessage(moduleFormMessage, error.message, true);
  } finally {
    button.disabled = false;
  }
});

document.querySelector("#cancel-module-edit").addEventListener("click", () => {
  resetModuleEditor();
  setMessage(moduleFormMessage, "");
});

document.querySelectorAll("[data-admin-view]").forEach((control) => {
  control.addEventListener("click", () => setDashboardView(control.dataset.adminView));
});

document.querySelector("#refresh-overview").addEventListener("click", () => void loadAdminOverview());
document.querySelector("#refresh-students").addEventListener("click", () => void loadAdminStudents());
document.querySelector("#refresh-pending-accounts").addEventListener("click", () => void loadPendingAccounts());
document.querySelector("#refresh-enrollments").addEventListener("click", () => void loadEnrollments());
document.querySelector("#refresh-materials").addEventListener("click", () => void loadLearningMaterials());
refreshLessonRepairsButton.addEventListener("click", () => void loadWeeklyLessonRepairs());
document.querySelector("#refresh-course-submissions").addEventListener("click", () => {
  if (courseReviewListActive) void loadCourseSubmissions();
  else void loadAdminCourseUploads();
});
document.querySelector("#refresh-payments").addEventListener("click", () => void loadPayments());
document.querySelector("#refresh-teacher-salaries").addEventListener("click", () => void loadTeacherSalaries());
document.querySelector("#add-mobile-money").addEventListener("click", () => {
  openMobileMoneyForm();
  mobileMoneyForm.elements.accountHolderName.focus();
});
document.querySelector("#cancel-mobile-money").addEventListener("click", resetMobileMoneyForm);
mobileMoneyForm.elements.providerChoice.addEventListener("change", () => {
  const isCustom = mobileMoneyForm.elements.providerChoice.value === "custom";
  mobileMoneyForm.elements.providerName.hidden = !isCustom;
  mobileMoneyForm.elements.providerName.required = isCustom;
  if (!isCustom) mobileMoneyForm.elements.providerName.value = "";
});
mobileMoneyForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const providerChoice = mobileMoneyForm.elements.providerChoice.value;
  const providerName = providerChoice === "custom"
    ? mobileMoneyForm.elements.providerName.value.trim()
    : providerChoice;
  const id = mobileMoneyForm.elements.id.value;
  const save = mobileMoneyForm.querySelector('button[type="submit"]');
  save.disabled = true;
  setMessage(mobileMoneyFormMessage, "");
  try {
    await requestJson(id
      ? `/api/admin/mobile-money/${encodeURIComponent(id)}`
      : "/api/admin/mobile-money", {
      method: id ? "PATCH" : "POST",
      body: JSON.stringify({
        providerName,
        accountHolderName: mobileMoneyForm.elements.accountHolderName.value.trim(),
        phone: mobileMoneyForm.elements.phone.value.trim(),
        sortOrder: mobileMoneyForm.elements.sortOrder.value,
        isActive: mobileMoneyForm.elements.isActive.checked,
      }),
    });
    resetMobileMoneyForm();
    await loadMobileMoneyAccounts();
    setMessage(mobileMoneyMessage, "Mobile money number saved.");
  } catch (error) {
    setMessage(mobileMoneyFormMessage, error.message, true);
  } finally {
    save.disabled = false;
  }
});
paymentSelectAll.addEventListener("change", () => {
  if (paymentSelectAll.checked) {
    for (const record of paymentRecords) {
      for (const payment of record.payments) {
        const kind = payment.paymentType === "manual" ? "manual" : "receipt";
        paymentSelection.add(getPaymentSelectionKey(payment.id, kind));
      }
    }
  } else {
    paymentSelection.clear();
  }
  updatePaymentSelectionUi();
});
document.querySelector("#clear-payment-selection").addEventListener("click", () => {
  paymentSelection.clear();
  updatePaymentSelectionUi();
});
document.querySelector("#delete-selected-payments").addEventListener("click", () => {
  if (paymentSelection.size) void confirmPaymentDeletion(getPaymentSelectionItems());
});
paymentDeleteForm.addEventListener("submit", (event) => {
  if (event.submitter?.value !== "confirm") {
    pendingPaymentDeletion = [];
    return;
  }
  event.preventDefault();
  void deleteSelectedPayments();
});
paymentDeleteDialog.addEventListener("close", () => {
  pendingPaymentDeletion = [];
});
document.querySelector("#refresh-timetables").addEventListener("click", () => void loadAdminTimetables());
document.querySelector("#refresh-teacher-profiles").addEventListener("click", () => void loadAdminTeacherProfiles());
document.querySelector("#refresh-attendance").addEventListener("click", () => void loadAdminActivity());
document.querySelector("#refresh-trash").addEventListener("click", () => void loadAdminTrash());
receiptViewerClose.addEventListener("click", () => receiptViewerDialog.close());
receiptViewerRefresh.addEventListener("click", () => void loadReceiptIntoViewer());
receiptViewerDialog.addEventListener("close", () => {
  receiptViewerRequest += 1;
  if (activeReceiptObjectUrl) URL.revokeObjectURL(activeReceiptObjectUrl);
  activeReceiptObjectUrl = "";
  activeReceiptId = "";
  receiptViewerContent.replaceChildren();
  receiptViewerUnavailable.hidden = true;
  receiptViewerNewTab.hidden = true;
  receiptImageTools.hidden = true;
});
receiptZoomOut.addEventListener("click", () => {
  receiptImageZoom = Math.max(0.5, receiptImageZoom - 0.25);
  const image = receiptViewerContent.querySelector("img");
  if (image) image.style.setProperty("--receipt-zoom", String(receiptImageZoom));
});
receiptZoomIn.addEventListener("click", () => {
  receiptImageZoom = Math.min(3, receiptImageZoom + 0.25);
  const image = receiptViewerContent.querySelector("img");
  if (image) image.style.setProperty("--receipt-zoom", String(receiptImageZoom));
});
receiptRotate.addEventListener("click", () => {
  receiptImageRotation = (receiptImageRotation + 90) % 360;
  const image = receiptViewerContent.querySelector("img");
  if (image) image.style.setProperty("--receipt-rotation", `${receiptImageRotation}deg`);
});
emptyTrashButton.addEventListener("click", async () => {
  if (!(await window.tgfDialogs.confirm(
    "Permanently delete every item currently in Trash, including courses, timetables, class recordings, and their related data? This cannot be undone.",
  ))) return;
  emptyTrashButton.disabled = true;
  try {
    const result = await requestJson("/api/admin/trash", { method: "DELETE" });
    document.querySelector('[data-collab-refresh="recordings"]')?.click();
    document.querySelector('[data-collab-refresh="timetable"]')?.click();
    await loadProgrammes();
    await loadAdminTrash();
    setMessage(
      trashMessage,
      result.failedCount
        ? `Permanently deleted ${result.deletedCount} item(s); ${result.failedCount} could not be deleted and remain in Trash.`
        : `Trash emptied. ${result.deletedCount} item(s) permanently deleted.`,
      result.failedCount > 0,
    );
  } catch (error) {
    setMessage(trashMessage, error.message, true);
  } finally {
    emptyTrashButton.disabled = false;
  }
});
attendanceCategoryFilter.addEventListener("change", () => void loadAdminActivity());
attendancePeriodFilter.addEventListener("change", () => void loadAdminActivity());
attendanceStatusFilter.addEventListener("change", () => void loadAdminActivity());
attendanceSearch.addEventListener("input", () => void loadAdminActivity());
timetableStatusFilter.addEventListener("change", renderAdminTimetables);
timetableSearch.addEventListener("input", renderAdminTimetables);
document.querySelector("#timetable-editor-mode").addEventListener("change", syncTimetableEditorFields);
timetableEditorForm.addEventListener("submit", (event) => void saveAdminTimetable(event));
document.querySelector("#cancel-timetable-edit").addEventListener("click", () => timetableEditorDialog.close());
paymentStatusFilter.addEventListener("change", renderPaymentManagement);
paymentReceiptStatusFilter.addEventListener("change", renderPaymentManagement);
paymentSearch.addEventListener("input", renderPaymentManagement);
studentSearch.addEventListener("input", renderAdminStudents);
studentStatusFilter.addEventListener("change", renderAdminStudents);
studentProgrammeFilter.addEventListener("change", renderAdminStudents);
memberSearch.addEventListener("input", renderUsers);
addSelectOptions(memberRoleFilter, [["all", "All roles"], ...roleOptions]);
addSelectOptions(memberSubsidiaryFilter, [["all", "All companies and teams"], ...subsidiaryOptions]);
memberRoleFilter.addEventListener("change", renderUsers);
memberSubsidiaryFilter.addEventListener("change", renderUsers);
document.querySelector("#close-student-modules").addEventListener("click", () => {
  studentModuleControls.hidden = true;
  studentModuleList.replaceChildren();
});
document.querySelector("#cancel-reject-account").addEventListener("click", () => rejectAccountDialog.close());
document.querySelector("#cancel-rejection-reason").addEventListener("click", () => {
  if (finishRejectionReason) finishRejectionReason(null);
});
rejectionReasonTemplate.addEventListener("change", () => {
  rejectionReasonText.value = rejectionReasonTemplate.value === "custom"
    ? ""
    : rejectionReasonTemplate.value;
});
rejectionReasonDialog.addEventListener("cancel", (event) => {
  event.preventDefault();
  if (finishRejectionReason) finishRejectionReason(null);
});
rejectionReasonForm.addEventListener("submit", (event) => {
  event.preventDefault();
  if (!rejectionReasonForm.reportValidity()) return;
  const reason = rejectionReasonText.value.trim();
  if (reason.length < 5) {
    setMessage(rejectionReasonMessage, "Enter a rejection reason of at least 5 characters.", true);
    return;
  }
  if (finishRejectionReason) finishRejectionReason(reason);
});
rejectAccountForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!accountBeingRejected || !rejectAccountForm.reportValidity()) return;
  const button = document.querySelector("#confirm-reject-account");
  button.disabled = true;
  const reviewed = await reviewPendingAccount(accountBeingRejected, "reject", button);
  button.disabled = false;
  if (reviewed) {
    rejectAccountDialog.close();
    accountBeingRejected = null;
  }
});

loginForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const passwordInput = document.querySelector("#admin-password");
  const button = loginForm.querySelector('button[type="submit"]');
  button.disabled = true;
  setMessage(loginMessage, "");
  try {
    await requestJson("/api/admin/login", {
      method: "POST",
      body: JSON.stringify({ password: passwordInput.value }),
    });
    passwordInput.value = "";
    showDashboard();
    await Promise.all([loadLocations(), loadUsers(), loadSettings(), loadBoardMembers(), loadProgrammes(), loadEnrollments(), loadPendingAccounts()]);
  } catch (error) {
    setMessage(loginMessage, error.message, true);
  } finally {
    button.disabled = false;
  }
});

signOutButton.addEventListener("click", async () => {
  signOutButton.disabled = true;
  try {
    await requestJson("/api/admin/logout", { method: "POST", body: JSON.stringify({}) });
    window.dispatchEvent(new Event("tgf-account-signed-out"));
    showLogin();
    closeEditor();
    locationList.replaceChildren();
    userList.replaceChildren();
    enrollmentList.replaceChildren();
    studentList.replaceChildren();
    loginForm.reset();
    document.querySelector("#admin-password").focus();
  } catch (error) {
    setMessage(dashboardMessage, error.message, true);
  } finally {
    signOutButton.disabled = false;
  }
});

async function initializeDashboard() {
  try {
    const result = await requestJson("/api/admin/session");
    if (result.authenticated) {
      showDashboard();
      await Promise.all([loadLocations(), loadUsers(), loadSettings(), loadBoardMembers(), loadProgrammes(), loadEnrollments(), loadPendingAccounts()]);
    } else {
      showLogin();
    }
  } catch (error) {
    showLogin();
    setMessage(loginMessage, error.message, true);
  }
}

void initializeDashboard();
