(() => {
  const DAYS = [
    ["Monday", 1],
    ["Tuesday", 2],
    ["Wednesday", 3],
    ["Thursday", 4],
    ["Friday", 5],
    ["Saturday", 6],
    ["Sunday", 7],
  ];
  const CHAT_API = "/api/collaboration/chat";
  const MAX_CHAT_FILES = 5;
  const MAX_CHAT_FILE_BYTES = 25 * 1024 * 1024;
  const MAX_CHAT_TOTAL_BYTES = 100 * 1024 * 1024;
  let notificationLoadRevision = 0;
  let collaborationEventSource = null;
  const state = {
    account: null,
    teacherCourseRevision: 0,
    selectedConversationId: "",
    selectedPeriod: "this-week",
    recording: null,
    attendanceRequestInFlight: false,
    attendanceWeeks: null,
    attendanceLoadFailed: false,
    countdownTimer: 0,
    serverNow: 0,
    serverClockStarted: 0,
    liveGroups: [],
    deletedLiveGroups: [],
  };
  const dashboardThemeStorageKey = "tgf-dashboard-theme";

  function bootstrapDashboardTheme() {
    const page = document.querySelector(".classroom-page");
    if (!page) return;
    let savedTheme = "light";
    try {
      savedTheme = window.localStorage.getItem(dashboardThemeStorageKey) || "light";
    } catch {
      savedTheme = "light";
    }

    function renderDeletedLiveGroups(form, deletedGroups) {
      const list = form.querySelector("[data-live-group-trash]");
      if (!list) return;
      list.replaceChildren();
      if (!deletedGroups.length) {
        list.append(element("p", "admin-empty", "No deleted groups."));
        return;
      }
      for (const group of deletedGroups) {
        const row = element("article", "live-group-trash-item");
        const copy = element("div", "live-group-trash-copy");
        copy.append(
          element("strong", "", group.name),
          element("small", "", `${group.memberCount} saved learner${group.memberCount === 1 ? "" : "s"}`),
        );
        const restore = element("button", "small-action", "Restore");
        restore.type = "button";
        restore.addEventListener("click", async () => {
          restore.disabled = true;
          try {
            await request(`/api/collaboration/live-groups/${encodeURIComponent(group.id)}/restore`, {
              method: "POST",
              body: JSON.stringify({}),
            });
            await loadLiveGroupEditor(form, group.id);
            setStatus(form.querySelector("[data-go-live-status]"), "Group restored.");
          } catch (error) {
            setStatus(form.querySelector("[data-go-live-status]"), error.message, true);
            restore.disabled = false;
          }
        });
        const purge = element("button", "small-action small-action-danger", "Delete permanently");
        purge.type = "button";
        purge.addEventListener("click", async () => {
          if (!(await window.tgfDialogs.confirm(
            `Permanently delete "${group.name}" and its saved member list? Past class history will be kept.`,
          ))) return;
          purge.disabled = true;
          try {
            await request(`/api/collaboration/live-groups/${encodeURIComponent(group.id)}/permanent`, {
              method: "DELETE",
              body: JSON.stringify({}),
            });
            await loadLiveGroupEditor(form);
            setStatus(form.querySelector("[data-go-live-status]"), "Group and saved members permanently deleted. Past class history was kept.");
          } catch (error) {
            setStatus(form.querySelector("[data-go-live-status]"), error.message, true);
            purge.disabled = false;
          }
        });
        row.append(copy, restore, purge);
        list.append(row);
      }
    }
    if (!["light", "dark"].includes(savedTheme)) savedTheme = "light";
    page.classList.toggle("is-dark", savedTheme === "dark");
    document.body.classList.toggle("is-dark", savedTheme === "dark");
    document.documentElement.style.colorScheme = savedTheme;
  }

  bootstrapDashboardTheme();

  function element(tag, className = "", text = "") {
    const item = document.createElement(tag);
    if (className) item.className = className;
    if (text) item.textContent = text;
    return item;
  }

  function formatRecordingDuration(totalSeconds) {
    const seconds = Math.max(0, Math.floor(Number(totalSeconds) || 0));
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    const remainder = seconds % 60;
    const pad = (value) => String(value).padStart(2, "0");
    return hours > 0
      ? `${pad(hours)}:${pad(minutes)}:${pad(remainder)}`
      : `${pad(minutes)}:${pad(remainder)}`;
  }

  function updateLiveGroupControls(form) {
    const course = form.querySelector("[data-go-live-course]");
    const group = form.querySelector("[data-go-live-group]");
    const name = form.querySelector("[data-live-group-name]");
    const members = form.querySelector("[data-live-group-members]");
    const save = form.querySelector("[data-live-group-save]");
    const submit = form.querySelector("[data-go-live-submit]");
    const addMembers = form.querySelector("[data-live-group-add-members]");
    const deleteGroup = form.querySelector("[data-live-group-delete]");
    if (!course || !group || !name || !members || !save || !submit) return;
    const selectedMembers = members.querySelectorAll("input[type=checkbox]:checked").length;
    const availableMembers = members.querySelectorAll("input[type=checkbox]").length;
    const savedGroup = state.liveGroups.find((item) => item.id === group.value);
    const selectedIds = Array.from(
      members.querySelectorAll("input[type=checkbox]:checked"),
      (input) => input.value,
    ).sort();
    const savedIds = [...(savedGroup?.memberIds || [])].sort();
    const groupHasUnsavedChanges = !savedGroup ||
      name.value.trim() !== savedGroup.name ||
      selectedIds.length !== savedIds.length ||
      selectedIds.some((id, index) => id !== savedIds[index]);
    save.disabled = !course.value || name.value.trim().length < 2 || selectedMembers === 0;
    submit.disabled = !course.value || !savedGroup || groupHasUnsavedChanges ||
      savedGroup.memberIds.length === 0;
    if (addMembers) addMembers.disabled = !course.value || availableMembers === 0;
    if (deleteGroup) deleteGroup.disabled = !savedGroup;
  }

  function renderLiveGroupMembers(form, students, selectedIds = []) {
    const members = form.querySelector("[data-live-group-members]");
    if (!members) return;
    members.replaceChildren();
    if (!students.length) {
      members.append(element("p", "admin-empty", "No active, approved learners are enrolled in this course."));
      return;
    }
    const selected = new Set(selectedIds);
    for (const student of students) {
      const label = element("label", "live-group-member");
      const checkbox = document.createElement("input");
      checkbox.type = "checkbox";
      checkbox.value = student.id;
      checkbox.checked = selected.has(student.id);
      checkbox.addEventListener("change", () => updateLiveGroupControls(form));
      const copy = element("span", "live-group-member-copy");
      copy.append(
        element("strong", "", student.fullName),
        element("small", "", student.email),
      );
      label.append(checkbox, copy);
      members.append(label);
    }
  }

  async function loadLiveGroupEditor(form, selectedGroupId = "new") {
    const course = form.querySelector("[data-go-live-course]");
    const groupSelect = form.querySelector("[data-go-live-group]");
    const name = form.querySelector("[data-live-group-name]");
    const members = form.querySelector("[data-live-group-members]");
    const save = form.querySelector("[data-live-group-save]");
    const editor = form.querySelector("[data-live-group-editor]");
    const summary = form.querySelector("[data-go-live-group-summary]");
    const status = form.querySelector("[data-go-live-status]");
    const undoButton = form.querySelector("[data-go-live-undo]");
    const requestedProgrammeId = course?.value || "";
    if (!course || !groupSelect || !name || !members || !save) return false;
    groupSelect.replaceChildren();
    const placeholder = element("option", "", "Choose a group");
    placeholder.value = "";
    placeholder.disabled = true;
    placeholder.selected = true;
    groupSelect.append(placeholder);
    state.liveGroups = [];
    state.deletedLiveGroups = [];
    if (!course.value) {
      groupSelect.disabled = false;
      if (editor) editor.open = false;
      name.value = "";
      if (summary) summary.textContent = "Select a course and saved group to start.";
      renderLiveGroupMembers(form, []);
      members.replaceChildren(element("p", "admin-empty", "Choose a course to load eligible students."));
      setStatus(status, "");
      updateLiveGroupControls(form);
      return true;
    }
    try {
      groupSelect.disabled = false;
      const result = await request(`/api/collaboration/live-groups?programmeId=${encodeURIComponent(requestedProgrammeId)}`);
      if (course.value !== requestedProgrammeId) return false;
      state.liveGroups = result.groups || [];
      state.deletedLiveGroups = result.deletedGroups || [];
      const createOption = element("option", "", "Create a new group");
      createOption.value = "new";
      groupSelect.append(createOption);
      for (const group of state.liveGroups) {
        const option = element("option", "", group.name);
        option.value = group.id;
        groupSelect.append(option);
      }
      const selectedGroup = state.liveGroups.find((group) => group.id === selectedGroupId);
      groupSelect.value = selectedGroup
        ? selectedGroup.id
        : state.liveGroups.length ? "" : "new";
      if (editor) editor.open = groupSelect.value === "new";
      name.value = selectedGroup ? selectedGroup.name : "";
      if (summary) {
        summary.textContent = selectedGroup
          ? selectedGroup.memberIds.length
            ? `${selectedGroup.memberIds.length} eligible learner${selectedGroup.memberIds.length === 1 ? "" : "s"} saved; only these learners will be invited.`
            : "This group has no currently eligible learners. Add members before going live."
          : state.liveGroups.length
            ? "Choose a saved group to go live, or create one below."
            : "No groups saved for this course yet. Create one below to continue.";
      }
      renderLiveGroupMembers(form, result.students || [], selectedGroup?.memberIds || []);
      renderDeletedLiveGroups(form, state.deletedLiveGroups);
      if (undoButton) undoButton.hidden = true;
      setStatus(status, "");
      updateLiveGroupControls(form);
      return true;
    } catch (error) {
      groupSelect.disabled = true;
      if (editor) editor.open = false;
      name.value = "";
      if (summary) summary.textContent = "Group information could not be loaded.";
      renderLiveGroupMembers(form, []);
      members.replaceChildren(element("p", "admin-empty", "Eligible students could not be loaded."));
      save.disabled = true;
      setStatus(status, error.message, true);
      return false;
    }
  }

  async function loadGoLiveCourses() {
    const form = document.querySelector("[data-collab-go-live]");
    const select = form?.querySelector("[data-go-live-course]");
    const submit = form?.querySelector("[data-go-live-submit]");
    if (!form || !select || !submit) return;
    try {
      const programmes = await request("/api/teacher/programmes");
      select.replaceChildren();
      const placeholder = element("option", "", programmes.length ? "Choose a course" : "No assigned courses");
      placeholder.value = "";
      placeholder.disabled = true;
      placeholder.selected = true;
      select.append(placeholder);
      for (const programme of programmes) {
        const option = element("option", "", programme.title);
        option.value = programme.id;
        select.append(option);
      }
      const selectedProgrammeId = window.tgfTeacherCourseId || "";
      if (programmes.some((programme) => programme.id === selectedProgrammeId)) {
        select.value = selectedProgrammeId;
      }
      select.disabled = programmes.length === 0;
      submit.disabled = true;
      setStatus(form.querySelector("[data-go-live-status]"), "");
      await loadLiveGroupEditor(form);
    } catch (error) {
      submit.disabled = true;
      setStatus(form.querySelector("[data-go-live-status]"), error.message, true);
    }
  }

  function initializeGoLiveForm() {
    const form = document.querySelector("[data-collab-go-live]");
    if (!form || form.dataset.initialized) return;
    form.dataset.initialized = "true";
    const course = form.querySelector("[data-go-live-course]");
    const group = form.querySelector("[data-go-live-group]");
    const name = form.querySelector("[data-live-group-name]");
    const save = form.querySelector("[data-live-group-save]");
    const members = form.querySelector("[data-live-group-members]");
    const addMembers = form.querySelector("[data-live-group-add-members]");
    const deleteGroup = form.querySelector("[data-live-group-delete]");
    const undoButton = form.querySelector("[data-go-live-undo]");
    const summary = form.querySelector("[data-go-live-group-summary]");
    course?.addEventListener("change", () => {
      publishTeacherProgrammeSelection(course.value);
      void loadLiveGroupEditor(form);
    });
    group?.addEventListener("change", () => {
      const selected = state.liveGroups.find((item) => item.id === group.value);
      const groupEditor = form.querySelector("[data-live-group-editor]");
      if (groupEditor) groupEditor.open = group.value === "new";
      name.value = selected ? selected.name : "";
      if (summary) {
        summary.textContent = selected
          ? selected.memberIds.length
            ? `${selected.memberIds.length} eligible learner${selected.memberIds.length === 1 ? "" : "s"} saved; only these learners will be invited.`
            : "This group has no currently eligible learners. Add members before going live."
          : group.value === "new" ? "Choose active, approved learners for this new group." : "Select a saved group to start.";
      }
      const membersEditor = form.querySelector("[data-live-group-members]");
      if (membersEditor) {
        const studentIds = Array.from(membersEditor.querySelectorAll("input[type=checkbox]"), (input) => input.value);
        const selectedIds = new Set(selected?.memberIds || []);
        membersEditor.querySelectorAll("input[type=checkbox]").forEach((input) => {
          input.checked = selectedIds.has(input.value);
        });
        if (!studentIds.length) renderLiveGroupMembers(form, []);
      }
      updateLiveGroupControls(form);
    });
    addMembers?.addEventListener("click", () => {
      const editor = form.querySelector("[data-live-group-editor]");
      if (editor) editor.open = true;
      const firstMember = members.querySelector("input[type=checkbox]");
      if (firstMember) firstMember.focus();
      else members.scrollIntoView({ behavior: "smooth", block: "nearest" });
    });
    name?.addEventListener("input", () => updateLiveGroupControls(form));
    members?.addEventListener("change", () => updateLiveGroupControls(form));
    save?.addEventListener("click", async () => {
      const selectedMembers = Array.from(
        members.querySelectorAll("input[type=checkbox]:checked"),
        (input) => input.value,
      );
      const existingGroupId = group.value && group.value !== "new" ? group.value : "";
      save.disabled = true;
      setStatus(form.querySelector("[data-go-live-status]"), "Saving the student group…");
      try {
        const result = await request("/api/collaboration/live-groups", {
          method: "POST",
          body: JSON.stringify({
            programmeId: course.value,
            groupId: existingGroupId || null,
            name: name.value.trim(),
            memberIds: selectedMembers,
          }),
        });
        const loaded = await loadLiveGroupEditor(form, result.groupId);
        if (loaded) {
          setStatus(form.querySelector("[data-go-live-status]"), `Group saved with ${selectedMembers.length} student${selectedMembers.length === 1 ? "" : "s"}.`);
        }
      } catch (error) {
        setStatus(form.querySelector("[data-go-live-status]"), error.message, true);
      } finally {
        updateLiveGroupControls(form);
      }
    });
    deleteGroup?.addEventListener("click", async () => {
      const selected = state.liveGroups.find((item) => item.id === group.value);
      if (!selected) return;
      const confirmed = await window.tgfDialogs.confirm(
        `Move "${selected.name}" to Deleted groups? Past class records will be kept.`,
      );
      if (!confirmed) return;
      let upcomingAction;
      if (selected.upcomingSessionCount > 0) {
        const cancelUpcoming = await window.tgfDialogs.confirm(
          `${selected.upcomingSessionCount} upcoming class${selected.upcomingSessionCount === 1 ? "" : "es"} use this group. ` +
          "Choose OK to cancel them and notify invitees. Choose Cancel to keep them and detach the group.",
        );
        upcomingAction = cancelUpcoming ? "cancel" : "detach";
      }
      deleteGroup.disabled = true;
      try {
        const result = await request(`/api/collaboration/live-groups/${encodeURIComponent(selected.id)}`, {
          method: "DELETE",
          body: JSON.stringify(upcomingAction ? { upcomingAction } : {}),
        });
        await loadLiveGroupEditor(form);
        setStatus(form.querySelector("[data-go-live-status]"), result.message || "Group moved to deleted groups.");
        if (undoButton) {
          undoButton.hidden = false;
          undoButton.dataset.groupId = selected.id;
        }
      } catch (error) {
        setStatus(form.querySelector("[data-go-live-status]"), error.message, true);
        updateLiveGroupControls(form);
      }
    });
    undoButton?.addEventListener("click", async () => {
      const groupId = undoButton.dataset.groupId || "";
      if (!groupId) return;
      undoButton.disabled = true;
      try {
        await request(`/api/collaboration/live-groups/${encodeURIComponent(groupId)}/restore`, {
          method: "POST",
          body: JSON.stringify({}),
        });
        await loadLiveGroupEditor(form, groupId);
        setStatus(form.querySelector("[data-go-live-status]"), "Group restored.");
      } catch (error) {
        setStatus(form.querySelector("[data-go-live-status]"), error.message, true);
        undoButton.disabled = false;
      }
    });
    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      if (!form.reportValidity()) return;
      const submit = form.querySelector("[data-go-live-submit]");
      submit.disabled = true;
      setStatus(form.querySelector("[data-go-live-status]"), "Opening your camera, starting the recording, and inviting the selected group…");
      try {
        const result = await request("/api/collaboration/live-sessions", {
          method: "POST",
          body: JSON.stringify({ groupId: group.value }),
        });
        setStatus(
          form.querySelector("[data-go-live-status]"),
          `${result.invitedCount} student${result.invitedCount === 1 ? "" : "s"} invited. Opening the live room…`,
        );
        window.location.assign(`/live-class?sessionId=${encodeURIComponent(result.sessionId)}`);
      } catch (error) {
        setStatus(form.querySelector("[data-go-live-status]"), error.message, true);
        updateLiveGroupControls(form);
      }
    });
  }

  function applyDashboardTheme(theme) {
    const toggle = document.querySelector("#dashboard-theme-toggle");
    const page = document.querySelector(".classroom-page");
    if (!toggle || !page || !["light", "dark"].includes(theme)) return;
    const isDark = theme === "dark";
    page.classList.toggle("is-dark", isDark);
    document.body.classList.toggle("is-dark", isDark);
    document.documentElement.style.colorScheme = theme;
    try {
      window.localStorage.setItem(dashboardThemeStorageKey, theme);
    } catch {
      // The server preference remains the fallback when storage is unavailable.
    }
    toggle.setAttribute("aria-pressed", String(isDark));
    toggle.setAttribute("aria-label", `Switch to ${isDark ? "light" : "dark"} mode`);
    toggle.title = `Switch to ${isDark ? "light" : "dark"} mode`;
  }

  async function loadDashboardPreferences() {
    const toggle = document.querySelector("#dashboard-theme-toggle");
    if (!toggle || !document.querySelector(".classroom-page") || !state.account ||
        !/^[0-9a-f-]{36}$/i.test(state.account.id || "")) return;
    try {
      const result = await request("/api/collaboration/preferences");
      applyDashboardTheme(result.theme);
    } catch {
      // The local preference remains active until the user saves a change.
    } finally {
      toggle.hidden = false;
    }
  }

  function initializeDashboardPreferences() {
    const toggle = document.querySelector("#dashboard-theme-toggle");
    if (!toggle) return;
    if (!document.querySelector(".classroom-page")) {
      toggle.hidden = true;
      return;
    }
    if (toggle.dataset.directInitialized === "true") return;
    if (toggle.dataset.initialized) return;
    toggle.dataset.initialized = "true";
    toggle.addEventListener("click", async () => {
      if (!state.account) return;
      const page = document.querySelector(".classroom-page");
      if (!page) return;
      const currentTheme = page.classList.contains("is-dark") ? "dark" : "light";
      const nextTheme = currentTheme === "dark" ? "light" : "dark";
      const status = document.querySelector("[data-user-theme-status]");
      toggle.disabled = true;
      applyDashboardTheme(nextTheme);
      try {
        const result = await request("/api/collaboration/preferences", {
          method: "PUT",
          body: JSON.stringify({ theme: nextTheme }),
        });
        applyDashboardTheme(result.theme);
        setStatus(status, "");
      } catch (error) {
        applyDashboardTheme(currentTheme);
        setStatus(status, error.message, true);
      } finally {
        toggle.disabled = false;
      }
    });
  }

  function setStatus(target, text, isError = false) {
    if (!target) return;
    target.textContent = text;
    target.classList.toggle("is-error", isError);
  }

  async function request(url, options = {}) {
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
      throw new Error("The server returned an unreadable response.");
    }
    if (!response.ok) throw new Error(result.error || "The request could not be completed.");
    return result;
  }

  function withSelectedTeacherProgramme(url) {
    if (state.account?.role !== "teacher") return url;
    const programmeId = document.querySelector("#teacher-course-switcher")?.value || "";
    if (!programmeId) return url;
    const separator = url.includes("?") ? "&" : "?";
    return `${url}${separator}programmeId=${encodeURIComponent(programmeId)}`;
  }

  function syncTeacherProgrammeSelects(programmeId) {
    document.querySelectorAll("[data-go-live-course], [data-collab-course]").forEach((select) => {
      if (select.value === programmeId ||
          !Array.from(select.options).some((option) => option.value === programmeId)) return;
      select.value = programmeId;
      select.dispatchEvent(new Event("change", { bubbles: true }));
    });
  }

  function publishTeacherProgrammeSelection(programmeId) {
    window.dispatchEvent(new CustomEvent("tgf:teacher-course-local-change", {
      detail: { programmeId },
    }));
  }

  function clearTeacherCoursePanels() {
    document.querySelectorAll([
      "[data-collab-live-sessions]",
      "[data-collab-live-overview]",
      "[data-collab-timetable]",
      "[data-collab-teacher-classes]",
      "[data-collab-weekly-attendance]",
      "[data-collab-live-classes]",
      "[data-collab-recordings]",
    ].join(",")).forEach((panel) => panel.replaceChildren());
  }

  function formatDate(value, options = { dateStyle: "medium", timeStyle: "short" }) {
    const date = new Date(value);
    return Number.isNaN(date.getTime())
      ? "Date unavailable"
      : new Intl.DateTimeFormat("en-CM", options).format(date);
  }

  function formatBoardMeetingTime(value) {
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return "Time unavailable";
    return `${new Intl.DateTimeFormat(undefined, {
      timeZone: "Africa/Douala",
      dateStyle: "medium",
      timeStyle: "short",
    }).format(date)} Cameroon time (WAT)`;
  }

  function toCameroonDateTimeLocal(value) {
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return "";
    const parts = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Africa/Douala",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    }).formatToParts(date);
    const values = Object.fromEntries(parts.map(({ type, value: part }) => [type, part]));
    return `${values.year}-${values.month}-${values.day}T${values.hour}:${values.minute}`;
  }

  function setEmpty(target, message) {
    target.replaceChildren(element("p", "admin-empty", message));
  }

  function makeButton(text, callback, className = "small-action") {
    const button = element("button", className, text);
    button.type = "button";
    button.addEventListener("click", callback);
    return button;
  }

  function showAdminInbox() {
    const details = document.querySelector(".collaboration-support-details");
    if (details) details.open = true;
    const center = document.querySelector('[data-message-center="user"]');
    if (center && center.id === "student-messages") {
      window.location.hash = "#student-messages";
      details?.scrollIntoView({ behavior: "smooth", block: "center" });
    } else {
      const support = document.querySelector("#teacher-messages");
      window.location.hash = "#teacher-peer-messages";
      support?.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  }

  function renderFilePreview(list, files) {
    list.replaceChildren();
    for (const file of files) {
      const item = element("span", "collaboration-file-chip", `${file.name} · ${(file.size / (1024 * 1024)).toFixed(1)} MB`);
      list.append(item);
    }

    function validateChatFiles(files) {
      if (files.length > MAX_CHAT_FILES) return `Attach no more than ${MAX_CHAT_FILES} files.`;
      if (files.some((file) => file.size > MAX_CHAT_FILE_BYTES)) return "Each file must be 25 MB or smaller.";
      if (files.reduce((total, file) => total + file.size, 0) > MAX_CHAT_TOTAL_BYTES) {
        return "The combined attachment size must be 100 MB or smaller.";
      }
      return "";
    }
  }

  function renderChatMessage(message) {
    const item = element("article", message.isOwn ? "collaboration-chat-message is-own" : "collaboration-chat-message");
    const meta = element("div", "collaboration-message-meta");
    meta.append(
      element("strong", "", message.senderName || "Participant"),
      element("time", "", formatDate(message.createdAt)),
    );
    item.append(meta);
    if (message.body) item.append(element("p", "collaboration-message-body", message.body));
    for (const file of message.attachments || []) {
      const link = element("a", "collaboration-attachment-link", `${file.fileName} · ${(file.fileSize / (1024 * 1024)).toFixed(1)} MB`);
      link.href = file.url;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      if (file.contentType.startsWith("image/")) {
        const image = element("img", "collaboration-image-preview");
        image.src = file.url;
        image.alt = file.fileName;
        image.loading = "lazy";
        item.append(image);
      } else if (file.contentType.startsWith("video/")) {
        const video = element("video", "collaboration-media-preview");
        video.src = file.url;
        video.controls = true;
        video.preload = "metadata";
        item.append(video);
      } else if (file.contentType.startsWith("audio/")) {
        const audio = element("audio", "collaboration-media-preview");
        audio.src = file.url;
        audio.controls = true;
        audio.preload = "metadata";
        item.append(audio);
      }
      item.append(link);
    }
    if (message.readStatus) item.append(element("span", "collaboration-read-status", message.readStatus));
    return item;
  }

  async function loadConversation(id, root) {
    const thread = root.querySelector("[data-collab-thread]");
    const heading = root.querySelector("[data-collab-chat-heading]");
    const form = root.querySelector("[data-collab-form]");
    state.selectedConversationId = id;
    try {
      const result = await request(`${CHAT_API}/conversations/${encodeURIComponent(id)}`);
      const conversation = result.conversation;
      heading.replaceChildren(element("strong", "", conversation.partnerName));
      heading.append(element("span", "", conversation.programmeTitle));
      thread.replaceChildren();
      if (!result.messages.length) setEmpty(thread, "No messages yet. Send a message to start the conversation.");
      else thread.append(...result.messages.map(renderChatMessage));
      thread.scrollTop = thread.scrollHeight;
      form.dataset.conversationId = id;
      form.querySelector("[data-collab-body]").disabled = false;
      form.querySelector("[data-collab-files]").disabled = false;
      form.querySelector("[data-collab-record]").disabled = false;
      form.querySelector("[data-collab-send]").disabled = false;
    } catch (error) {
      setStatus(root.querySelector("[data-collab-status]"), error.message, true);
    }
  }

  async function openConversation(contact, root) {
    try {
      const result = await request(`${CHAT_API}/conversations`, {
        method: "POST",
        body: JSON.stringify({
          kind: contact.kind,
          userId: contact.userId,
          programmeId: contact.programmeId,
        }),
      });
      await loadConversation(result.conversationId, root);
      await loadChatContacts(root);
    } catch (error) {
      setStatus(root.querySelector("[data-collab-status]"), error.message, true);
    }
  }

  async function loadChatContacts(root) {
    const list = root.querySelector("[data-collab-contacts]");
    if (!list) return;
    const search = root.querySelector("[data-collab-search]").value.trim();
    try {
      const [contactResult, conversationsResult] = await Promise.all([
        request(`${CHAT_API}/contacts?search=${encodeURIComponent(search)}`),
        request(`${CHAT_API}/conversations`),
      ]);
      list.replaceChildren();
      const admin = makeButton("Message Admin", showAdminInbox, "collaboration-contact");
      admin.setAttribute("aria-label", "Open private administrator support");
      list.append(admin);
      for (const conversation of conversationsResult.conversations) {
        const contact = makeButton(
          `${conversation.partnerName} · ${conversation.programmeTitle}${conversation.unreadCount ? ` · ${conversation.unreadCount} new` : ""}`,
          () => void loadConversation(conversation.id, root),
          "collaboration-contact",
        );
        if (conversation.id === state.selectedConversationId) contact.classList.add("is-selected");
        list.append(contact);
      }
      for (const person of contactResult.contacts) {
        const contact = makeButton(person.label, () => void openConversation(person, root), "collaboration-contact");
        contact.append(element("small", "", person.name));
        list.append(contact);
      }
      if (!contactResult.contacts.length && !conversationsResult.conversations.length) {
        list.append(element("p", "admin-empty", "No course contacts are available yet."));
      }
    } catch (error) {
      setEmpty(list, error.message);
    }
  }

  function setupVoiceRecorder(root) {
    const button = root.querySelector("[data-collab-record]");
    if (!button) return;
    button.addEventListener("click", async () => {
      const form = root.querySelector("[data-collab-form]");
      if (state.recording) {
        state.recording.stop();
        return;
      }
      if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
        setStatus(root.querySelector("[data-collab-status]"), "Voice recording is not supported by this browser.", true);
        return;
      }
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        const recorder = new MediaRecorder(stream);
        const chunks = [];
        recorder.addEventListener("dataavailable", (event) => {
          if (event.data.size) chunks.push(event.data);
        });
        recorder.addEventListener("stop", () => {
          stream.getTracks().forEach((track) => track.stop());
          state.recording = null;
          button.textContent = "Record voice note";
          const blob = new Blob(chunks, { type: recorder.mimeType || "audio/webm" });
          if (!blob.size) return;
          const extension = blob.type.includes("ogg") ? "ogg" : "webm";
          const file = new File([blob], `voice-note.${extension}`, { type: blob.type });
          const input = form.querySelector("[data-collab-files]");
          const transfer = new DataTransfer();
          for (const pending of input.files) transfer.items.add(pending);
          transfer.items.add(file);
          const validationError = validateChatFiles([...transfer.files]);
          if (validationError) {
            setStatus(root.querySelector("[data-collab-status]"), validationError, true);
            return;
          }
          input.files = transfer.files;
          renderFilePreview(form.querySelector("[data-collab-file-list]"), [...input.files]);
        });
        recorder.start();
        state.recording = recorder;
        button.textContent = "Stop recording";
        setStatus(root.querySelector("[data-collab-status]"), "Recording voice note…");
      } catch {
        setStatus(root.querySelector("[data-collab-status]"), "Allow microphone access to record a voice note.", true);
      }
    });
  }

  function initializeChat(root) {
    const search = root.querySelector("[data-collab-search]");
    const files = root.querySelector("[data-collab-files]");
    const form = root.querySelector("[data-collab-form]");
    const adminButton = root.querySelector("[data-collab-admin-contact]");
    if (!search || !files || !form) return;
    let searchTimer = 0;
    search.addEventListener("input", () => {
      window.clearTimeout(searchTimer);
      searchTimer = window.setTimeout(() => void loadChatContacts(root), 200);
    });
    files.addEventListener("change", () => {
      const selected = [...files.files];
      const validationError = validateChatFiles(selected);
      if (validationError) {
        files.value = "";
        form.querySelector("[data-collab-file-list]").replaceChildren();
        setStatus(root.querySelector("[data-collab-status]"), validationError, true);
        return;
      }
      renderFilePreview(form.querySelector("[data-collab-file-list]"), selected);
    });
    adminButton?.addEventListener("click", showAdminInbox);
    setupVoiceRecorder(root);
    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      const conversationId = form.dataset.conversationId;
      const body = form.querySelector("[data-collab-body]");
      const send = form.querySelector("[data-collab-send]");
      if (!conversationId) {
        setStatus(root.querySelector("[data-collab-status]"), "Choose a course contact first.", true);
        return;
      }
      const data = new FormData();
      data.append("body", body.value);
      for (const file of files.files) data.append("attachments", file);
      send.disabled = true;
      setStatus(root.querySelector("[data-collab-status]"), "Sending…");
      try {
        const result = await request(`${CHAT_API}/conversations/${encodeURIComponent(conversationId)}/messages`, {
          method: "POST",
          body: data,
        });
        body.value = "";
        files.value = "";
        form.querySelector("[data-collab-file-list]").replaceChildren();
        setStatus(root.querySelector("[data-collab-status]"), result.warning || "Message sent.");
        await loadConversation(conversationId, root);
        await loadChatContacts(root);
      } catch (error) {
        setStatus(root.querySelector("[data-collab-status]"), error.message, true);
      } finally {
        send.disabled = false;
      }
    });
    void loadChatContacts(root);
  }

  function addWeekdayRow(container, weekday) {
    const line = element("div", "collaboration-time-slot");
    const start = document.createElement("input");
    start.type = "time";
    start.setAttribute("aria-label", `${weekday} start time`);
    const end = document.createElement("input");
    end.type = "time";
    end.setAttribute("aria-label", `${weekday} end time`);
    const remove = makeButton("Remove", () => line.remove(), "small-action small-action-danger");
    line.append(start, element("span", "", "to"), end, remove);
    container.append(line);
  }

  function initializeWeekdayEditor(root) {
    const editor = root.querySelector("[data-collab-weekday-editor]");
    if (!editor || editor.dataset.initialized) return;
    editor.dataset.initialized = "true";
    for (const [label, weekday] of DAYS) {
      const day = element("fieldset", "collaboration-weekday");
      day.dataset.weekday = String(weekday);
      const legend = element("legend", "", label);
      const slots = element("div", "collaboration-day-slots");
      const add = makeButton("Add time", () => addWeekdayRow(slots, label), "small-action");
      day.append(legend, slots, add);
      editor.append(day);
    }
    editor.querySelectorAll("fieldset").forEach((day) => {
      addWeekdayRow(day.querySelector(".collaboration-day-slots"), DAYS.find((entry) => entry[1] === Number(day.dataset.weekday))[0]);
    });
  }

  function renderTimetableSlots(slots) {
    const grouped = new Map(DAYS.map(([day, number]) => [number, { day, intervals: [] }]));
    for (const slot of slots || []) {
      grouped.get(Number(slot.weekday))?.intervals.push(`${slot.startsAt}–${slot.endsAt}`);
    }
    const wrapper = element("div", "collaboration-weekday-summary");
    for (const day of grouped.values()) {
      if (!day.intervals.length) continue;
      wrapper.append(element("p", "", `${day.day}: ${day.intervals.join(", ")}`));
    }
    return wrapper;
  }

  function populateWeekdayEditor(root, slots) {
    for (const day of root.querySelectorAll("[data-weekday]")) {
      const weekday = Number(day.dataset.weekday);
      const label = DAYS.find((entry) => entry[1] === weekday)?.[0];
      const container = day.querySelector(".collaboration-day-slots");
      container.replaceChildren();
      const daySlots = slots.filter((slot) => Number(slot.weekday) === weekday);
      for (const slot of daySlots.length ? daySlots : [{ startsAt: "", endsAt: "" }]) {
        addWeekdayRow(container, label);
        const [start, end] = container.lastElementChild.querySelectorAll("input");
        start.value = slot.startsAt;
        end.value = slot.endsAt;
      }
    }
  }

  function initializeAdminTimetableEditor() {
    const dialog = document.querySelector("#admin-weekly-timetable-editor-dialog");
    const form = document.querySelector("#admin-weekly-timetable-editor-form");
    if (!dialog || !form || form.dataset.initialized) return;
    form.dataset.initialized = "true";
    initializeWeekdayEditor(dialog);
    document.querySelector("#cancel-admin-weekly-timetable-edit").addEventListener("click", () => dialog.close());
    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      if (!form.reportValidity()) return;
      const slots = [];
      for (const day of dialog.querySelectorAll("[data-weekday]")) {
        for (const row of day.querySelectorAll(".collaboration-time-slot")) {
          const [start, end] = row.querySelectorAll("input");
          if (!start.value && !end.value) continue;
          if (!start.value || !end.value) {
            setStatus(form.querySelector("#admin-weekly-timetable-editor-message"), "Complete both times for each interval.", true);
            return;
          }
          slots.push({
            weekday: Number(day.dataset.weekday),
            startsAt: start.value,
            endsAt: end.value,
          });
        }
      }
      const timetableId = form.querySelector("#admin-weekly-timetable-editor-id").value;
      const submit = form.querySelector('button[type="submit"]');
      submit.disabled = true;
      setStatus(form.querySelector("#admin-weekly-timetable-editor-message"), "Saving timetable…");
      try {
        const result = await request(`/api/collaboration/timetable/${encodeURIComponent(timetableId)}`, {
          method: "PUT",
          body: JSON.stringify({
            timezone: form.querySelector("#admin-weekly-timetable-timezone").value,
            slots,
          }),
        });
        dialog.close();
        setStatus(
          document.querySelector("[data-collab-admin-timetable-status]"),
          result.warning || `Weekly timetable for ${result.programmeTitle} updated.`,
        );
        await loadTimetables();
      } catch (error) {
        setStatus(form.querySelector("#admin-weekly-timetable-editor-message"), error.message, true);
      } finally {
        submit.disabled = false;
      }
    });
  }

  function openAdminTimetableEditor(timetable) {
    const dialog = document.querySelector("#admin-weekly-timetable-editor-dialog");
    const form = document.querySelector("#admin-weekly-timetable-editor-form");
    initializeAdminTimetableEditor();
    form.querySelector("#admin-weekly-timetable-editor-id").value = timetable.id;
    form.querySelector("#admin-weekly-timetable-timezone").value = timetable.timezone;
    populateWeekdayEditor(dialog, timetable.slots || []);
    setStatus(form.querySelector("#admin-weekly-timetable-editor-message"), "");
    dialog.showModal();
  }

  async function loadTeacherProgrammes(root) {
    const select = root.querySelector("[data-collab-course]");
    if (!select) return;
    try {
      const programmes = await request("/api/teacher/programmes");
      select.replaceChildren();
      const placeholder = element("option", "", programmes.length ? "Choose a course" : "No assigned courses");
      placeholder.value = "";
      placeholder.disabled = true;
      placeholder.selected = true;
      select.append(placeholder);
      for (const programme of programmes) {
        const option = element("option", "", programme.title);
        option.value = programme.id;
        select.append(option);
      }
      const selectedProgrammeId = window.tgfTeacherCourseId || "";
      if (programmes.some((programme) => programme.id === selectedProgrammeId)) {
        select.value = selectedProgrammeId;
      }
      root.querySelector("[data-collab-timetable-form] button[type=submit]").disabled =
        programmes.length === 0;
    } catch (error) {
      setStatus(root.querySelector("[data-collab-timetable-status]"), error.message, true);
    }
  }

  async function loadTimetables() {
    const teacherList = document.querySelector("[data-collab-tutor-timetable] [data-collab-timetable]");
    const adminList = document.querySelector("[data-collab-admin-timetables]");
    if (!teacherList && !adminList) return;
    const courseRevision = state.teacherCourseRevision;
    try {
      const result = await request(withSelectedTeacherProgramme("/api/collaboration/timetable"));
      if (state.account?.role === "teacher" &&
          courseRevision !== state.teacherCourseRevision) return;
      if (teacherList) {
        teacherList.replaceChildren();
        const own = result.timetables.filter((entry) => entry.teacherId === state.account?.id);
        if (!own.length) setEmpty(teacherList, "You have not submitted a weekly timetable.");
        for (const timetable of own) {
          const card = element("article", "collaboration-schedule-card");
          card.append(
            element("span", `visibility-badge${timetable.status === "approved" ? "" : " is-hidden"}`, timetable.status),
            element("h3", "", timetable.programmeTitle),
            element("p", "admin-location-subtitle", `Time zone: ${timetable.timezone}`),
            renderTimetableSlots(timetable.slots),
          );
          if (timetable.rejectionReason) card.append(element("p", "admin-message is-error", `Reason: ${timetable.rejectionReason}`));
          teacherList.append(card);
        }
      }
      if (adminList) {
        adminList.replaceChildren();
        if (!result.timetables.length) setEmpty(adminList, "No weekly timetables have been submitted.");
        for (const timetable of result.timetables) {
          const card = element("article", "collaboration-schedule-card");
          card.append(
            element("div", "admin-panel-heading", ""),
            element("span", `visibility-badge${timetable.status === "approved" ? "" : " is-hidden"}`, timetable.status),
            element("h3", "", `${timetable.programmeTitle} · ${timetable.teacherName}`),
            element("p", "admin-location-subtitle", `Submitted ${formatDate(timetable.submittedAt)} · ${timetable.timezone}`),
            renderTimetableSlots(timetable.slots),
          );
          if (timetable.rejectionReason) card.append(element("p", "admin-message is-error", `Previous reason: ${timetable.rejectionReason}`));
          const actions = element("div", "course-actions");
          if (timetable.status === "pending" || timetable.status === "approved") {
            actions.append(makeButton("Edit schedule", () => openAdminTimetableEditor(timetable), "button button-quiet"));
          }
          if (timetable.status === "pending") {
            const approve = makeButton("Approve", () => void reviewTimetable(timetable, "approve"), "button button-orange");
            const reject = makeButton("Decline", () => void reviewTimetable(timetable, "reject"), "button button-quiet");
            actions.append(approve, reject);
          }
          const remove = makeButton(
            "Move to trash",
            () => void trashTimetable(timetable),
            "button button-quiet",
          );
          actions.append(remove);
          card.append(actions);
          adminList.append(card);
        }
      }
    } catch (error) {
      setStatus(document.querySelector("[data-collab-admin-timetable-status]"), error.message, true);
      if (state.account?.role === "teacher" &&
          courseRevision !== state.teacherCourseRevision) return;
      if (teacherList) setEmpty(teacherList, error.message);
      if (adminList) setEmpty(adminList, error.message);
    }
  }

  async function reviewTimetable(timetable, action) {
    let reason = "";
    if (action === "reject") {
      const answer = await window.tgfDialogs.prompt(
        `Why are you declining the ${timetable.programmeTitle} timetable? (Optional)`,
      );
      if (answer === null) return;
      reason = answer.trim();
    }
    try {
      const result = await request(`/api/collaboration/timetable/${encodeURIComponent(timetable.id)}/review`, {
        method: "POST",
        body: JSON.stringify({ action, reason }),
      });
      setStatus(
        document.querySelector("[data-collab-admin-timetable-status]"),
        result.warning || `Timetable ${action === "approve" ? "approved" : "declined"}.`,
      );
      await loadTimetables();
    } catch (error) {
      setStatus(document.querySelector("[data-collab-admin-timetable-status]"), error.message, true);
    }
  }

  async function trashTimetable(timetable) {
    if (!(await window.tgfDialogs.confirm(
      `Move the weekly timetable for "${timetable.programmeTitle}" to recoverable trash?`,
    ))) return;
    try {
      await request(`/api/collaboration/timetable/${encodeURIComponent(timetable.id)}`, {
        method: "DELETE",
      });
      setStatus(
        document.querySelector("[data-collab-admin-timetable-status]"),
        `${timetable.programmeTitle} timetable moved to trash.`,
      );
      await loadTimetables();
    } catch (error) {
      setStatus(document.querySelector("[data-collab-admin-timetable-status]"), error.message, true);
    }
  }

  function initializeTimetableForm(root) {
    const form = root.querySelector("[data-collab-timetable-form]");
    if (!form || form.dataset.initialized) return;
    form.dataset.initialized = "true";
    initializeWeekdayEditor(root);
    void loadTeacherProgrammes(root);
    form.querySelector("[data-collab-course]")?.addEventListener("change", (event) => {
      publishTeacherProgrammeSelection(event.currentTarget.value);
    });
    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      if (!form.reportValidity()) return;
      const slots = [];
      for (const day of root.querySelectorAll("[data-weekday]")) {
        for (const row of day.querySelectorAll(".collaboration-time-slot")) {
          const [start, end] = row.querySelectorAll("input");
          if (!start.value && !end.value) continue;
          if (!start.value || !end.value) {
            setStatus(form.querySelector("[data-collab-timetable-status]"), "Complete both times for each interval.", true);
            return;
          }
          slots.push({
            weekday: Number(day.dataset.weekday),
            startsAt: start.value,
            endsAt: end.value,
          });
        }
      }
      const submit = form.querySelector('button[type="submit"]');
      submit.disabled = true;
      setStatus(form.querySelector("[data-collab-timetable-status]"), "Submitting timetable…");
      try {
        const result = await request("/api/collaboration/timetable", {
          method: "POST",
          body: JSON.stringify({ programmeId: form.querySelector("[data-collab-course]").value, slots, timezone: "Africa/Douala" }),
        });
        setStatus(
          form.querySelector("[data-collab-timetable-status]"),
          result.warning || "Submitted. Your timetable is pending administrator approval.",
        );
        await loadTimetables();
      } catch (error) {
        setStatus(form.querySelector("[data-collab-timetable-status]"), error.message, true);
      } finally {
        submit.disabled = false;
      }
    });
  }

  function occurrenceMatchesPeriod(item) {
    const date = new Date(`${item.classDate}T12:00:00`);
    const now = new Date();
    const startOfWeek = new Date(now);
    const day = (startOfWeek.getDay() + 6) % 7;
    startOfWeek.setDate(startOfWeek.getDate() - day);
    startOfWeek.setHours(0, 0, 0, 0);
    const endOfWeek = new Date(startOfWeek);
    endOfWeek.setDate(endOfWeek.getDate() + 7);
    const nextWeekEnd = new Date(endOfWeek);
    nextWeekEnd.setDate(nextWeekEnd.getDate() + 7);
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    const startNextMonth = new Date(now.getFullYear(), now.getMonth() + 1, 1);
    const startMonthAfter = new Date(now.getFullYear(), now.getMonth() + 2, 1);
    const limits = {
      "this-week": [startOfWeek, endOfWeek],
      "next-week": [endOfWeek, nextWeekEnd],
      "this-month": [startOfMonth, startNextMonth],
      "next-month": [startNextMonth, startMonthAfter],
    };
    const [start, end] = limits[state.selectedPeriod];
    return date >= start && date < end;
  }

  function getServerNow() {
    if (!state.serverNow) return 0;
    return state.serverNow + (performance.now() - state.serverClockStarted);
  }

  function syncServerClock(serverNow) {
    const timestamp = Date.parse(serverNow);
    if (!Number.isFinite(timestamp)) return;
    state.serverNow = timestamp;
    state.serverClockStarted = performance.now();
    if (!state.countdownTimer) {
      state.countdownTimer = window.setInterval(updateLiveClassCountdowns, 1000);
    }
  }

  function formatCountdown(milliseconds) {
    const seconds = Math.max(0, Math.ceil(milliseconds / 1000));
    const hours = String(Math.floor(seconds / 3600)).padStart(2, "0");
    const minutes = String(Math.floor((seconds % 3600) / 60)).padStart(2, "0");
    const remainder = String(seconds % 60).padStart(2, "0");
    return `${hours}:${minutes}:${remainder}`;
  }

  function updateLiveClassCountdowns() {
    const now = getServerNow();
    if (!now) return;
    for (const countdown of document.querySelectorAll("[data-live-countdown]")) {
      const start = Date.parse(countdown.dataset.startsAt);
      const end = Date.parse(countdown.dataset.endsAt);
      const button = countdown.parentElement.querySelector("[data-live-join]");
      if (!Number.isFinite(start) || !Number.isFinite(end)) continue;
      const isEnded = countdown.dataset.sessionStatus === "ended" || now > end;
      const joinAvailable = state.account?.role !== "administrator" &&
        !isEnded && now >= start - 15 * 60 * 1000 && now <= end;
      if (button) {
        button.hidden = false;
        button.disabled = !joinAvailable;
        button.textContent = isEnded ? "Class ended"
          : joinAvailable ? "Join live class" : "Join opens 15 minutes before class";
      }
      if (isEnded) {
        countdown.textContent = "Class ended";
      } else if (now < start) {
        countdown.textContent = `Starts in ${formatCountdown(start - now)}`;
      } else if (countdown.dataset.sessionStatus === "live") {
        countdown.textContent = "Live now";
      } else {
        countdown.textContent = "Waiting for teacher to start";
      }
    }
  }

  function renderOccurrence(item, includeJoin = true) {
    const card = element("article", includeJoin
      ? "collaboration-schedule-card live-class-card"
      : "collaboration-schedule-card");
    const status = item.attendanceStatus === "present" ? "Present"
      : item.attendanceStatus === "absent" ? "Absent" : "Upcoming";
    if (!includeJoin) {
      card.append(
        element("h3", "", item.programmeTitle),
        element("p", "admin-location-subtitle", `${formatDate(item.startsAt)} · ${formatDate(item.endsAt, { timeStyle: "short" })}`),
        element("p", "admin-location-subtitle", `Tutor: ${item.teacherName} · ${status}`),
      );
    } else {
      const start = new Date(item.startsAt);
      const dateCard = element("div", "live-class-date-card");
      dateCard.append(
        element("span", "", new Intl.DateTimeFormat("en-CM", { weekday: "short" }).format(start)),
        element("strong", "", new Intl.DateTimeFormat("en-CM", { day: "2-digit" }).format(start)),
        element("small", "", new Intl.DateTimeFormat("en-CM", { month: "short" }).format(start)),
      );
      const details = element("div", "live-class-details");
      const heading = element("div", "live-class-card-heading");
      const classState = item.endedAt ? "Completed" : item.startedAt ? "Live now" : status;
      heading.append(
        element("span", `live-class-status${item.startedAt && !item.endedAt ? " is-live" : ""}`, classState),
        element("span", "live-class-timezone", item.timezone || ""),
      );
      details.append(
        heading,
        element("h3", "", item.programmeTitle),
        element("p", "live-class-time", `${formatDate(item.startsAt, { hour: "numeric", minute: "2-digit" })} – ${formatDate(item.endsAt, { hour: "numeric", minute: "2-digit" })}`),
        element("p", "live-class-tutor", `Tutor · ${item.teacherName}`),
      );
      const countdownPanel = element("div", "live-class-countdown-panel");
      countdownPanel.append(element("span", "live-class-countdown-label", "Class countdown"));
      const countdown = element("p", "live-class-countdown");
      countdown.dataset.liveCountdown = "";
      countdown.dataset.startsAt = item.startsAt;
      countdown.dataset.endsAt = item.endsAt;
      countdown.dataset.sessionStatus = item.sessionStatus || "scheduled";
      countdownPanel.append(countdown);
      if (state.account?.role !== "administrator") {
        const button = makeButton("Join live class", () => {
          window.location.href = `/live-class?slotId=${encodeURIComponent(item.slotId)}&date=${encodeURIComponent(item.classDate)}`;
        }, "button button-orange live-class-join");
        button.dataset.liveJoin = "";
        button.disabled = true;
        button.textContent = "Join opens 15 minutes before class";
        countdownPanel.append(button);
      }
      card.append(dateCard, details, countdownPanel);
    }
    if (item.attendanceSeconds > 0) {
      card.append(element("p", "admin-location-subtitle", `Time in class: ${Math.floor(item.attendanceSeconds / 60)} minutes`));
    }
    return card;
  }

  function renderLiveSession(item) {
    const card = element("article", "collaboration-schedule-card live-class-card live-session-card");
    const isEnded = Boolean(item.endedAt);
    const isLive = Boolean(item.startedAt);
    const heading = element("div", "live-class-card-heading");
    heading.append(
      element("span", `live-class-status${isLive && !isEnded ? " is-live" : ""}`,
        isEnded ? "Class ended" : isLive ? "Live now" : "Waiting for tutor"),
      element("span", "live-class-timezone", item.groupName || "Invited group"),
    );
    card.append(
      heading,
      element("h3", "", item.programmeTitle),
      element("p", "live-class-tutor", state.account?.role === "teacher"
        ? `${item.invitedCount} student${item.invitedCount === 1 ? "" : "s"} invited`
        : `Tutor · ${item.teacherName}`),
      element("p", "admin-location-subtitle", isEnded
        ? "Your tutor has ended this class."
        : isLive
          ? "Your tutor has started this class."
          : "The waiting room is open. Your class will begin when the tutor starts the lesson."),
    );
    if (!isEnded) {
      card.append(makeButton(
        state.account?.role === "teacher"
          ? (isLive ? "Rejoin live class" : "Open live class")
          : (isLive ? "Rejoin live class" : "Join live class"),
        () => {
          window.location.href = `/live-class?sessionId=${encodeURIComponent(item.sessionId)}`;
        },
        "button button-orange live-class-join",
      ));
    }
    return card;
  }

  async function loadLiveSessions() {
    const lists = document.querySelectorAll("[data-collab-live-sessions]");
    if (!lists.length) return;
    const courseRevision = state.teacherCourseRevision;
    try {
      const result = await request(withSelectedTeacherProgramme("/api/collaboration/live-sessions"));
      if (state.account?.role === "teacher" &&
          courseRevision !== state.teacherCourseRevision) return;
      updateStudentLiveClassCount(
        "invitationLiveCount",
        result.sessions?.filter((session) => !session.endedAt).length || 0,
      );
      for (const list of lists) {
        list.classList.add("live-class-grid");
        list.replaceChildren();
        if (!result.sessions?.length) setEmpty(list, "No live class invitations are waiting.");
        else list.append(...result.sessions.map((session) => renderLiveSession(session)));
      }
    } catch (error) {
      if (state.account?.role === "teacher" &&
          courseRevision !== state.teacherCourseRevision) return;
      lists.forEach((list) => setEmpty(list, error.message));
    }
  }

  function updateStudentLiveClassCount(source, count) {
    const counter = document.querySelector("#student-live-count");
    if (!counter) return;
    counter.dataset[source] = String(count);
    counter.textContent = String(
      Number(counter.dataset.courseLiveCount || 0) +
      Number(counter.dataset.timetableLiveCount || 0) +
      Number(counter.dataset.invitationLiveCount || 0),
    );
  }

  async function loadSchedule() {
    const timetable = document.querySelector("#student-timetable [data-collab-timetable]");
    const liveClassLists = document.querySelectorAll(
      "[data-collab-live-classes], [data-collab-live-overview], [data-collab-teacher-classes]",
    );
    const attendance = document.querySelector("[data-collab-attendance]");
    const summary = document.querySelector("[data-collab-attendance-summary]");
    const weeklyAttendanceLists = document.querySelectorAll("[data-collab-weekly-attendance]");
    if (!timetable && !attendance && !liveClassLists.length && !weeklyAttendanceLists.length) return;
    const courseRevision = state.teacherCourseRevision;
    try {
      const [result, timetableResult] = await Promise.all([
        request(withSelectedTeacherProgramme("/api/collaboration/schedule")),
        timetable
          ? request(withSelectedTeacherProgramme("/api/collaboration/timetable"))
          : Promise.resolve({ timetables: [] }),
      ]);
      if (state.account?.role === "teacher" &&
          courseRevision !== state.teacherCourseRevision) return;
      if ((summary || weeklyAttendanceLists.length) && !state.attendanceRequestInFlight) {
        state.attendanceRequestInFlight = true;
        try {
          const attendanceResult = await request(withSelectedTeacherProgramme("/api/collaboration/attendance"));
          if (state.account?.role !== "teacher" ||
              courseRevision === state.teacherCourseRevision) {
            state.attendanceWeeks = attendanceResult.weeks;
            state.attendanceLoadFailed = false;
          }
        } catch {
          if (state.account?.role !== "teacher" ||
              courseRevision === state.teacherCourseRevision) {
            state.attendanceLoadFailed = true;
            if (state.attendanceWeeks === null) state.attendanceWeeks = [];
          }
        } finally {
          state.attendanceRequestInFlight = false;
          if (state.account?.role === "teacher" &&
              courseRevision !== state.teacherCourseRevision) void loadSchedule();
        }
      }
      if (state.account?.role === "teacher" &&
          courseRevision !== state.teacherCourseRevision) return;
      syncServerClock(result.serverNow);
      const upcoming = result.occurrences.filter((item) => item.attendanceStatus === "upcoming");
      updateStudentLiveClassCount("timetableLiveCount", upcoming.length);
      for (const list of liveClassLists) {
        list.classList.add("live-class-grid");
        list.replaceChildren();
        const isOverview = list.hasAttribute("data-collab-live-overview");
        const isTeacherOverview = list.hasAttribute("data-collab-teacher-overview");
        const occurrences = isTeacherOverview
          ? upcoming.slice(0, 1)
          : isOverview
            ? upcoming.slice(0, 3)
            : upcoming;
        if (!occurrences.length) {
          setEmpty(list, isOverview
            ? "No upcoming events are scheduled yet."
            : "No upcoming live classes are scheduled.");
        } else list.append(...occurrences.map((item) => renderOccurrence(item)));
      }
      updateLiveClassCountdowns();
      if (timetable) {
        timetable.replaceChildren(renderStudentWeek(timetableResult.timetables));
      }
      if (attendance && summary) {
        renderWeeklyAttendance(summary, state.attendanceWeeks || [], false, state.attendanceLoadFailed);
        attendance.replaceChildren();
        const filtered = result.occurrences.filter(occurrenceMatchesPeriod);
        if (!filtered.length) setEmpty(attendance, "No classes fall within this period.");
        else attendance.append(...filtered.map((item) => renderOccurrence(item, false)));
      }
      weeklyAttendanceLists.forEach((list) =>
        renderWeeklyAttendance(list, state.attendanceWeeks || [], true, state.attendanceLoadFailed));
    } catch (error) {
      if (state.account?.role === "teacher" &&
          courseRevision !== state.teacherCourseRevision) return;
      if (timetable) setEmpty(timetable, error.message);
      liveClassLists.forEach((list) => setEmpty(list, error.message));
      if (attendance) setEmpty(attendance, error.message);
      weeklyAttendanceLists.forEach((list) => setEmpty(list, error.message));
    }
  }

  function renderWeeklyAttendance(list, weeks, includeStudent, temporarilyUnavailable = false) {
    list.replaceChildren();
    if (!weeks.length) {
      setEmpty(list, temporarilyUnavailable
        ? "Attendance is temporarily unavailable."
        : "Attendance will appear after a class has started.");
      return;
    }
    for (const week of weeks) {
      const entry = element("article", "collaboration-weekday-entry");
      entry.append(
        element("strong", "", `${week.programmeTitle} · Week of ${formatDate(week.weekStart)}`),
        element("span", "", `${Math.round(week.attendancePercent)}%`),
        element("p", "admin-location-subtitle",
          `${week.classesAttended} of ${week.classesHeld} classes attended${includeStudent ? ` · ${week.studentName}` : ""}`),
      );
      list.append(entry);
    }
  }

  function renderStudentWeek(timetables) {
    const grid = element("div", "collaboration-weekday-grid");
    grid.setAttribute("role", "region");
    grid.setAttribute("aria-label", "Weekly timetable from Monday to Sunday");
    for (const [dayName, weekday] of DAYS) {
      const column = element("section", "collaboration-weekday-column");
      column.append(element("h3", "", dayName));
      const daySlots = timetables.flatMap((schedule) =>
        (schedule.slots || [])
          .filter((slot) => Number(slot.weekday) === weekday)
          .map((slot) => ({ schedule, slot })),
      ).sort((left, right) => left.slot.startsAt.localeCompare(right.slot.startsAt));
      if (!daySlots.length) {
        column.append(element("p", "admin-location-subtitle", "No scheduled classes."));
      } else {
        for (const { schedule, slot } of daySlots) {
          const card = element("article", "collaboration-weekday-entry");
          card.append(
            element("h4", "", schedule.programmeTitle),
            element("p", "", `${slot.startsAt}–${slot.endsAt} · ${schedule.timezone}`),
            element("p", "admin-location-subtitle", `Tutor: ${schedule.teacherName}`),
          );
          column.append(card);
        }
      }
      grid.append(column);
    }
    return grid;
  }

  function createRecordingVideo(url, label) {
    const video = element("video", "collaboration-recording-video");
    const playbackMessage = element("p", "admin-message is-error");
    const retryButton = element("button", "small-action", "Retry playback");
    let checkingPlayback = false;
    video.src = url;
    video.controls = true;
    video.preload = "none";
    retryButton.type = "button";
    retryButton.hidden = true;
    video.setAttribute("aria-label", label);
    playbackMessage.hidden = true;
    playbackMessage.setAttribute("role", "status");
    video.addEventListener("loadedmetadata", () => {
      playbackMessage.hidden = true;
      retryButton.hidden = true;
    });
    retryButton.addEventListener("click", () => {
      retryButton.hidden = true;
      playbackMessage.hidden = false;
      playbackMessage.textContent = "Retrying video playback…";
      video.load();
    });
    video.addEventListener("error", async () => {
      if (checkingPlayback) return;
      checkingPlayback = true;
      playbackMessage.hidden = false;
      playbackMessage.textContent = "Playback is unavailable. Checking the recording status…";
      try {
        const response = await fetch(url, {
          credentials: "same-origin",
          cache: "no-store",
          headers: { Range: "bytes=0-0" },
        });
        if (response.ok) {
          await response.body?.cancel();
          playbackMessage.textContent = "This video could not be decoded. Try a current browser.";
          retryButton.hidden = false;
          return;
        }
        const contentType = response.headers.get("content-type") || "";
        let message = `Video playback is unavailable (HTTP ${response.status}).`;
        if (contentType.includes("application/json")) {
          const result = await response.json();
          if (result.code === "VIDEO_UNAVAILABLE") {
            message = "Video unavailable. Try again later.";
          } else if (typeof result.error === "string") {
            message = result.error;
          }
        }
        playbackMessage.textContent = message;
        retryButton.hidden = response.status === 404;
      } catch {
        playbackMessage.textContent = "Video playback is temporarily unavailable. Try again later.";
        retryButton.hidden = false;
      } finally {
        checkingPlayback = false;
      }
    });
    return { video, playbackMessage, retryButton };
  }

  function addAdminTrashButton(card, item, label) {
    const deleteButton = element("button", "small-action small-action-danger", label);
    deleteButton.type = "button";
    deleteButton.addEventListener("click", async () => {
      if (deleteButton.disabled) return;
      if (!(await window.tgfDialogs.confirm(
        "Move this class recording to Trash? It will be permanently deleted after 30 days unless restored.",
      ))) return;
      deleteButton.disabled = true;
      setRecordingCardNotice(card, "");
      try {
        const result = await request(`/api/collaboration/recordings/${encodeURIComponent(item.sessionId)}`, {
          method: "DELETE",
          body: JSON.stringify({}),
        });
        await loadRecordings();
        showRecordingNotice(result.message || "Entry moved to Trash.");
      } catch (error) {
        setRecordingCardNotice(
          card,
          error instanceof Error
            ? error.message
            : "We couldn't move this entry to Trash right now. Please try again or contact the admin.",
        );
        deleteButton.disabled = false;
      }
    });
    card.append(deleteButton);
  }

  function setRecordingCardNotice(card, message) {
    let notice = card.querySelector("[data-recording-card-notice]");
    if (!message) {
      notice?.remove();
      return;
    }
    if (!notice) {
      notice = element("p", "admin-message is-error");
      notice.dataset.recordingCardNotice = "";
      notice.setAttribute("role", "alert");
      card.append(notice);
    }
    notice.textContent = message;
  }

  function renderRecording(item, canDismiss = false) {
    const card = element("article", "collaboration-recording-card");
    card.append(
      element("h3", "", item.title || `${item.programmeTitle} · ${item.classDate}`),
      element("p", "admin-location-subtitle", `Tutor: ${item.teacherName}`),
    );
    if (item.durationSeconds > 0) {
      card.append(element("p", "admin-location-subtitle", `Recording duration: ${formatRecordingDuration(item.durationSeconds)}`));
    }
    if (state.account?.role === "administrator" && item.uploadMetrics) {
      const metrics = item.uploadMetrics;
      const seconds = (value) => `${(Number(value || 0) / 1000).toFixed(1)} s`;
      card.append(element(
        "p",
        "admin-location-subtitle",
        `Upload diagnostics: ${(Number(metrics.totalBytes) / (1024 * 1024)).toFixed(2)} MiB · ${metrics.rangeCount} ranges · sign ${seconds(metrics.signDurationMs)} · upload ${seconds(metrics.uploadDurationMs)} · finalize ${seconds(metrics.finalizeDurationMs)} · ready ${seconds(metrics.readyDurationMs)}`,
      ));
      if (metrics.notificationStatus === "failed" && item.recordingStatus === "ready") {
        const retryNotifications = element("button", "small-action", "Retry notifications");
        retryNotifications.type = "button";
        retryNotifications.addEventListener("click", async () => {
          retryNotifications.disabled = true;
          try {
            await request(
              `/api/collaboration/admin/recordings/${encodeURIComponent(item.sessionId)}/retry-notifications`,
              { method: "POST", body: JSON.stringify({}) },
            );
            await loadRecordings();
          } catch (error) {
            setRecordingCardNotice(card, error.message);
            retryNotifications.disabled = false;
          }
        });
        card.append(retryNotifications);
      }
    }
    const hasPlayback = Boolean(item.recordingParts?.length || item.playbackUrl);
    if (item.legacyUnavailable) {
      card.append(element(
        "p",
        "admin-location-subtitle",
        "This recording is unavailable because its original storage is no longer accessible.",
      ));
    }
    if (item.recordingStatus === "ready" && hasPlayback) {
      if (item.recordingParts?.length) {
        for (const part of item.recordingParts) {
          if (item.recordingParts.length > 1) {
            card.append(element("p", "admin-location-subtitle", part.title || `Part ${part.partNumber}`));
          }
          const player = createRecordingVideo(
            part.playbackUrl,
            `${item.programmeTitle} class recording from ${item.classDate}, part ${part.partNumber}`,
          );
          card.append(player.video, player.playbackMessage, player.retryButton);
        }
      } else {
        const player = createRecordingVideo(
          item.playbackUrl,
          `${item.programmeTitle} class recording from ${item.classDate}`,
        );
        card.append(player.video, player.playbackMessage, player.retryButton);
      }
      if (canDismiss && state.account?.role === "administrator") {
        addAdminTrashButton(card, item, "Move video to Trash");
      }
    } else {
      const statusText = {
        pending: "Processing",
        recording: "Recording in progress",
        uploading: "Upload pending",
        failed: state.account?.role === "administrator" ? "Upload failed" : "Upload failed - Retry",
        ready: state.account?.role === "teacher" ? "Recording unavailable - Retry" : "Recording unavailable",
      }[item.recordingStatus] || item.recordingStatus;
      const visibleStatusText = item.legacyUnavailable ? "Legacy recording - unavailable" : statusText;
      card.append(element("span", `visibility-badge${item.recordingStatus === "failed" ? " is-hidden" : ""}`, visibleStatusText));
      if (item.recordingError) card.append(element("p", "admin-message is-error", item.recordingError));
      if (item.recordingStatus === "ready" && !hasPlayback) {
        card.append(element("p", "admin-location-subtitle", "The recording has no playable file yet."));
      } else if (["uploading", "failed"].includes(item.recordingStatus)) {
        card.append(element(
          "p",
          "admin-location-subtitle",
          item.recordingStatus === "failed"
            ? state.account?.role === "administrator"
              ? "The teacher can retry from the device used to record the class."
              : "Retry checks this device for saved work and checks whether the recording was already completed."
            : "The upload is pending or still processing.",
        ));
      }
      if (state.account?.role === "teacher" &&
            (["uploading", "failed"].includes(item.recordingStatus) ||
             (item.recordingStatus === "ready" && !hasPlayback))) {
        const retryStatus = element("p", "admin-message");
        retryStatus.dataset.recordingRetryStatus = item.sessionId;
        retryStatus.setAttribute("role", "status");
        retryStatus.hidden = true;
        const retryButton = element("button", "small-action", "Retry upload");
        retryButton.type = "button";
        retryButton.addEventListener("click", async () => {
          retryButton.disabled = true;
          retryStatus.hidden = false;
          retryStatus.textContent = "Checking this device for a saved recording and whether the upload already finished…";
          try {
            if (!("serviceWorker" in navigator)) {
              throw new Error("Retry isn't available in this browser right now. Please try again later.");
            }
            const registration = await navigator.serviceWorker.register("/live-class-recording-sw.js", { scope: "/" });
            await registration.update();
            const worker = registration.installing || registration.waiting ||
              registration.active || navigator.serviceWorker.controller;
            if (!worker) throw new Error("Recording retry isn't ready. Refresh the page and try again.");
            if (worker.state !== "activated") {
              await new Promise((resolve, reject) => {
                const onStateChange = () => {
                  if (worker.state === "activated") {
                    worker.removeEventListener("statechange", onStateChange);
                    resolve();
                  } else if (worker.state === "redundant") {
                    worker.removeEventListener("statechange", onStateChange);
                    reject(new Error("Recording retry couldn't start. Refresh the page and try again."));
                  }
                };
                worker.addEventListener("statechange", onStateChange);
                onStateChange();
              });
            }
            worker.postMessage({ type: "retry-recording", sessionId: item.sessionId });
          } catch (error) {
            retryStatus.textContent = error instanceof Error ? error.message : "Recording retry didn't work. Please try again.";
            retryButton.disabled = false;
          }
        });
        card.append(retryStatus, retryButton);
      }
      if (item.recordingStatus === "failed") {
        if (canDismiss && state.account?.role === "administrator") {
          addAdminTrashButton(card, item, "Move failed entry to Trash");
        }
      } else if (canDismiss && state.account?.role === "administrator" &&
                 item.recordingStatus === "ready" && !hasPlayback) {
        addAdminTrashButton(card, item, "Move unavailable entry to Trash");
      }
    }
    if ((state.account?.role === "administrator" || state.account?.role === "teacher") &&
        item.recordingStatus === "ready") {
      const renameButton = element("button", "small-action", "Rename");
      renameButton.type = "button";
      renameButton.addEventListener("click", async () => {
        const title = await window.tgfDialogs.prompt("Recording title", item.title || "");
        if (title === null) return;
        renameButton.disabled = true;
        try {
          await request(`/api/collaboration/recordings/${encodeURIComponent(item.sessionId)}/title`, {
            method: "PATCH",
            body: JSON.stringify({ title }),
          });
          await loadRecordings();
          showRecordingNotice("Recording title updated.");
        } catch (error) {
          setRecordingCardNotice(card, error.message);
          renameButton.disabled = false;
        }
      });
      card.append(renameButton);
    }
    if (state.account?.role === "teacher") {
      const deleteButton = element("button", "small-action small-action-danger", "Delete recording");
      deleteButton.type = "button";
      deleteButton.addEventListener("click", async () => {
        if (deleteButton.disabled) return;
        if (!(await window.tgfDialogs.confirm("Delete this recording? An admin can restore it from Trash."))) return;
        deleteButton.disabled = true;
        setRecordingCardNotice(card, "");
        try {
          const result = await request(`/api/collaboration/recordings/${encodeURIComponent(item.sessionId)}`, {
            method: "DELETE",
            body: JSON.stringify({}),
          });
          await loadRecordings();
          showRecordingNotice(result.message || "Recording deleted.");
        } catch {
          setRecordingCardNotice(
            card,
            "We couldn't delete this recording right now. Please try again or contact the admin.",
          );
          deleteButton.disabled = false;
        }
      });
      card.append(deleteButton);
    }
    return card;
  }

  async function loadRecordings() {
    const lists = [
      ...document.querySelectorAll("[data-collab-recordings], [data-collab-admin-recordings]"),
    ];
    if (!lists.length) return;
    const courseRevision = state.teacherCourseRevision;
    try {
      const result = await request(
        withSelectedTeacherProgramme("/api/collaboration/recordings"),
        { cache: "no-store" },
      );
      if (state.account?.role === "teacher" &&
          courseRevision !== state.teacherCourseRevision) return;
      for (const list of lists) {
        list.replaceChildren();
        let recordings = result.recordings;
        if (list.hasAttribute("data-collab-admin-recordings")) {
          const courses = new Map();
          for (const item of recordings) {
            if (!courses.has(item.programmeId)) courses.set(item.programmeId, []);
            courses.get(item.programmeId).push(item);
          }
          if (!courses.size) {
            setEmpty(list, "No class recordings are available yet.");
            continue;
          }
          const cleanupButton = element(
            "button",
            "small-action small-action-danger",
            "Delete all failed, legacy, and missing-video entries",
          );
          cleanupButton.type = "button";
          cleanupButton.addEventListener("click", async () => {
            cleanupButton.disabled = true;
            try {
              const preview = await request("/api/collaboration/admin/recording-cleanup-preview");
              const sessionIds = Array.isArray(preview.cleanupCandidateSessionIds)
                ? preview.cleanupCandidateSessionIds
                : [];
              if (!sessionIds.length) {
                showRecordingNotice("No failed, legacy, or missing-video entries are eligible for cleanup.");
                return;
              }
              if (!(await window.tgfDialogs.confirm(
                `Permanently remove ${sessionIds.length} failed, legacy, or missing-video entries? ` +
                "Any stored files must be verified and deleted; class history and attendance will be kept.",
              ))) return;
              const result = await request("/api/collaboration/admin/recording-cleanup", {
                method: "POST",
                body: JSON.stringify({ sessionIds }),
              });
              await loadRecordings();
              showRecordingNotice(
                `Removed ${result.deletedCount} entries; ${result.skippedCount} skipped and ${result.failedCount} failed.`,
                result.failedCount > 0,
              );
            } catch (error) {
              showRecordingNotice(error.message, true);
            } finally {
              cleanupButton.disabled = false;
            }
          });
          list.append(cleanupButton);
          for (const [courseId, items] of courses) {
            const group = element("details", "collaboration-recording-group");
            const heading = element("summary", "", `${items[0].programmeTitle} · ${items.length} classes`);
            group.append(heading);
            for (const item of items) group.append(renderRecording(item, true));
            list.append(group);
          }
          continue;
        }
        if (!recordings.length) setEmpty(list, "No class recordings are available yet.");
        else list.append(...recordings.map((item) =>
          renderRecording(item, state.account?.role === "teacher"),
        ));
      }
    } catch (error) {
      if (state.account?.role === "teacher" &&
          courseRevision !== state.teacherCourseRevision) return;
      lists.forEach((list) => setEmpty(list, error.message));
    }
  }

  function showRecordingNotice(message, isError = false) {
    const list = document.querySelector("[data-collab-admin-recordings]");
    if (!list) return;
    list.querySelectorAll("[data-recording-notice]").forEach((notice) => notice.remove());
    const notice = element("p", `admin-message${isError ? " is-error" : ""}`, message);
    notice.setAttribute("role", isError ? "alert" : "status");
    notice.dataset.recordingNotice = "";
    list.prepend(notice);
  }

  function notificationContainer() {
    let container = document.querySelector("[data-collab-notification-center]");
    if (container) return container;
    const sidebar = document.querySelector(
      "#student-dashboard .student-sidebar, #teacher-dashboard .student-sidebar, #dashboard-panel .admin-sidebar",
    );
    if (!sidebar) return null;
    container = element("section", "collaboration-notification-center");
    container.dataset.collabNotificationCenter = "";
    const count = element("span", "collaboration-notification-count", "0");
    count.dataset.collabNotificationCount = "";
    count.hidden = true;
    const trigger = element("button", "collaboration-notification-trigger");
    trigger.type = "button";
    trigger.setAttribute("aria-expanded", "false");
    trigger.setAttribute("aria-controls", "collaboration-notification-panel");
    trigger.setAttribute("aria-label", "Notifications");
    trigger.dataset.collabNotificationTrigger = "";
    const icon = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    icon.setAttribute("viewBox", "0 0 24 24");
    icon.setAttribute("aria-hidden", "true");
    const bell = document.createElementNS("http://www.w3.org/2000/svg", "path");
    bell.setAttribute("d", "M18 9a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9m-8 12a2 2 0 0 0 4 0");
    icon.append(bell);
    trigger.append(icon, element("span", "", "Notifications"), count);
    const panel = element("div", "collaboration-notification-panel");
    panel.id = "collaboration-notification-panel";
    panel.hidden = true;
    const header = element("div", "collaboration-notification-heading");
    header.append(
      element("h2", "", "Notifications"),
      makeButton("Close", () => {
        panel.hidden = true;
        trigger.setAttribute("aria-expanded", "false");
      }, "small-action"),
    );
    const liveStatus = element("p", "admin-field-hint");
    liveStatus.dataset.collabLiveStatus = "";
    const list = element("div", "collaboration-notification-list");
    list.dataset.collabNotificationList = "";
    panel.append(header, liveStatus, list);
    trigger.addEventListener("click", () => {
      const opening = panel.hidden;
      panel.hidden = !opening;
      trigger.setAttribute("aria-expanded", String(opening));
      if (opening) void loadNotifications();
    });
    container.append(trigger, panel);
    sidebar.prepend(container);
    return container;
  }

  async function loadNotifications() {
    const container = notificationContainer();
    if (!container) return;
    const list = container.querySelector("[data-collab-notification-list]");
    const requestRevision = ++notificationLoadRevision;
    try {
      const result = await request("/api/collaboration/notifications");
      if (requestRevision !== notificationLoadRevision) return;
      const count = container.querySelector("[data-collab-notification-count]");
      const unreadCount = Number(result.unreadCount) || 0;
      count.textContent = unreadCount > 99 ? "99+" : String(unreadCount);
      count.hidden = unreadCount === 0;
      container.querySelector("[data-collab-notification-trigger]").setAttribute(
        "aria-label",
        unreadCount ? `Notifications, ${unreadCount} unread` : "Notifications",
      );
      list.replaceChildren();
      if (!result.notifications.length) setEmpty(list, "You are up to date.");
      for (const notification of result.notifications) {
        const card = element("article", "collaboration-notification is-unread");
        card.append(
          element("strong", "", notification.title),
          element("p", "", notification.body),
          element("time", "", formatDate(notification.createdAt)),
        );
        const liveSessionId = typeof notification.data?.liveSessionId === "string"
          ? notification.data.liveSessionId
          : "";
        const recordingSessionId = typeof notification.data?.sessionId === "string"
          ? notification.data.sessionId
          : "";
        if (notification.type === "recording-ready" && recordingSessionId) {
          const watch = element("a", "small-action", "Watch recording");
          watch.href = `/api/collaboration/sessions/${encodeURIComponent(recordingSessionId)}/video`;
          card.append(watch);
        } else if (liveSessionId && notification.data?.boardMeeting === true &&
            notification.data?.meetingCancelled !== true) {
          const join = element("a", "small-action board-meeting-join", "Open Board meeting");
          join.href = `/live-class?sessionId=${encodeURIComponent(liveSessionId)}`;
          card.append(join);
        } else if (liveSessionId && notification.data?.meetingCancelled !== true) {
          const join = element("a", "small-action", "Join live class");
          join.href = `/live-class?sessionId=${encodeURIComponent(liveSessionId)}`;
          card.append(join);
        }
        card.append(makeButton("Mark read", async () => {
          try {
            await request(`/api/collaboration/notifications/${encodeURIComponent(notification.id)}/read`, {
              method: "POST",
              body: JSON.stringify({}),
            });
            notificationLoadRevision += 1;
            card.remove();
            await loadNotifications();
          } catch (error) {
            card.append(element("p", "admin-message is-error", error.message));
          }
        }, "small-action"));
        list.append(card);
      }
    } catch (error) {
      setEmpty(list, error.message);
    }
  }

  let boardMeetingTeachers = [];
  let boardMeetingTeachersLoaded = false;
  let boardMeetingServerOffsetMs = 0;
  let boardMeetingCountdownTimer = 0;
  let teacherBoardRefreshTimer = 0;
  let boardMeetingSelectedIds = new Set();
  let boardMeetingCardsById = new Map();

  async function clearDeletedBoardMeetingLocalRecording(sessionId) {
    if (!("serviceWorker" in navigator)) return;
    const registration = await navigator.serviceWorker.getRegistration();
    const worker = navigator.serviceWorker.controller || registration?.active;
    if (!worker) return;
    worker.postMessage({
      type: "clear-recording",
      sessionId,
    });
  }

  function updateBoardMeetingSelectionToolbar(list) {
    if (!list) return;
    const toolbar = list.querySelector("[data-board-meeting-selection-toolbar]");
    if (!toolbar) return;
    const count = boardMeetingSelectedIds.size;
    toolbar.hidden = count === 0;
    const countLabel = toolbar.querySelector("[data-board-meeting-selected-count]");
    if (countLabel) countLabel.textContent = `${count} selected`;
    const selectAll = list.querySelector("[data-board-meeting-select-all]");
    if (selectAll) {
      const selectable = [...list.querySelectorAll("[data-board-meeting-card][data-board-meeting-id]")]
        .filter((card) => card.dataset.boardMeetingStatus !== "live");
      selectAll.checked = selectable.length > 0 &&
        selectable.every((card) => boardMeetingSelectedIds.has(card.dataset.boardMeetingId));
    }
  }

  function clearBoardMeetingSelection(list) {
    boardMeetingSelectedIds = new Set();
    boardMeetingCardsById.forEach((card) => {
      card.classList.remove("is-selected");
      const checkbox = card.querySelector("[data-board-meeting-checkbox]");
      if (checkbox) checkbox.checked = false;
    });
    updateBoardMeetingSelectionToolbar(list);
  }

  function renderBoardMeetingTeachers(target, selectedIds = []) {
    if (!target) return;
    target.replaceChildren();
    const selected = new Set(selectedIds);
    if (!boardMeetingTeachers.length) {
      target.append(element("p", "admin-empty", "No active approved teachers are available."));
      return;
    }
    for (const teacher of boardMeetingTeachers) {
      const label = element("label", "board-meeting-teacher");
      label.dataset.teacherName = teacher.name.toLowerCase();
      const checkbox = document.createElement("input");
      checkbox.type = "checkbox";
      checkbox.name = "inviteeIds";
      checkbox.value = teacher.id;
      checkbox.checked = selected.has(teacher.id);
      const name = element("span", "", teacher.name);
      label.append(checkbox, name);
      target.append(label);
    }
  }

  function filterBoardMeetingTeachers(container, searchText) {
    const query = searchText.trim().toLowerCase();
    for (const label of container.querySelectorAll(".board-meeting-teacher")) {
      label.hidden = query !== "" && !label.dataset.teacherName.includes(query);
    }
  }

  function startBoardMeetingCountdown() {
    if (boardMeetingCountdownTimer) return;
    const update = () => {
      if (document.visibilityState === "hidden") return;
      const now = Date.now() + boardMeetingServerOffsetMs;
      for (const button of document.querySelectorAll("[data-board-meeting-open-at]")) {
        const opensAt = Date.parse(button.dataset.boardMeetingOpenAt);
        if (!Number.isFinite(opensAt)) continue;
        const remaining = opensAt - now;
        if (remaining <= 0) {
          const link = element("a", "small-action board-meeting-join", "Join meeting");
          link.href = `/live-class?sessionId=${encodeURIComponent(button.dataset.sessionId)}`;
          button.replaceWith(link);
          continue;
        }
        const minutes = Math.max(1, Math.ceil(remaining / 60_000));
        const hours = Math.floor(minutes / 60);
        const remainder = minutes % 60;
        button.textContent = hours
          ? `Join opens in ${hours}h ${remainder}m`
          : `Join opens in ${minutes} min`;
      }
    };
    boardMeetingCountdownTimer = window.setInterval(update, 30_000);
    document.addEventListener("visibilitychange", update);
    update();
  }

  function startTeacherBoardRefresh() {
    if (teacherBoardRefreshTimer || state.account?.role !== "teacher" ||
        !document.querySelector("[data-collab-teacher-board-meetings]")) return;
    teacherBoardRefreshTimer = window.setInterval(() => {
      if (document.visibilityState !== "visible") return;
      void loadBoardMeetings();
      void loadNotifications();
    }, 45_000);
  }

  function setBoardMeetingCardStatus(card, message, isError = false) {
    let status = card.querySelector("[data-board-meeting-status]");
    if (!status) {
      status = element("p", "admin-message");
      status.dataset.boardMeetingStatus = "";
      status.setAttribute("role", "status");
      status.setAttribute("aria-live", "polite");
      card.append(status);
    }
    setStatus(status, message, isError);
  }

  async function loadBoardMeetingTeachers() {
    if (state.account?.role !== "administrator" || boardMeetingTeachersLoaded) return;
    const result = await request("/api/collaboration/board-meeting-teachers", { cache: "no-store" });
    boardMeetingTeachers = Array.isArray(result.teachers) ? result.teachers : [];
    boardMeetingTeachersLoaded = true;
    renderBoardMeetingTeachers(document.querySelector("[data-board-meeting-teachers]"));
  }

  function renderBoardMeetingCard(meeting, administrator) {
    const card = element("article", "board-meeting-card");
    card.dataset.boardMeetingCard = "";
    card.dataset.boardMeetingId = meeting.sessionId;
    card.dataset.boardMeetingStatus = meeting.classStatus;
    boardMeetingCardsById.set(meeting.sessionId, card);
    const canManage = administrator && meeting.canManage;
    const heading = element("div", "board-meeting-card-heading");
    const title = element("h3", "", meeting.title);
    const status = element("span", "visibility-badge", meeting.classStatus === "live"
      ? "Live"
      : meeting.classStatus === "ended"
        ? "Ended"
        : meeting.classStatus === "cancelled" ? "Cancelled" : "Scheduled");
    if (administrator) {
      const selection = element("label", "board-meeting-card-select");
      const checkbox = document.createElement("input");
      checkbox.type = "checkbox";
      checkbox.dataset.boardMeetingCheckbox = "";
      checkbox.checked = boardMeetingSelectedIds.has(meeting.sessionId);
      checkbox.disabled = meeting.classStatus === "live";
      checkbox.title = meeting.classStatus === "live"
        ? "Live meetings must be ended before deletion"
        : `Select ${meeting.title}`;
      selection.append(checkbox, document.createTextNode("Select"));
      checkbox.addEventListener("change", () => {
        if (checkbox.checked) boardMeetingSelectedIds.add(meeting.sessionId);
        else boardMeetingSelectedIds.delete(meeting.sessionId);
        card.classList.toggle("is-selected", checkbox.checked);
        updateBoardMeetingSelectionToolbar(card.closest("[data-collab-admin-board-meetings]"));
      });
      card.classList.toggle("is-selected", checkbox.checked);
      heading.append(title, selection, status);
    } else {
      heading.append(title, status);
    }
    const timeLabel = meeting.scheduledAt
      ? formatBoardMeetingTime(meeting.scheduledAt)
      : meeting.classDate;
    card.append(heading, element("p", "admin-location-subtitle", `Hosted by ${meeting.hostName} · ${timeLabel}`));

    if ((!administrator || canManage) &&
        (meeting.classStatus === "scheduled" || meeting.classStatus === "live")) {
      if (meeting.joinAvailable) {
        const join = element("a", "small-action board-meeting-join",
          canManage && meeting.classStatus === "scheduled" ? "Open meeting" : "Join meeting");
        join.href = `/live-class?sessionId=${encodeURIComponent(meeting.sessionId)}`;
        card.append(join);
      } else {
        const join = element("button", "small-action board-meeting-join", "Join opens soon");
        join.type = "button";
        join.disabled = true;
        join.dataset.boardMeetingOpenAt = meeting.joinOpensAt || "";
        join.dataset.sessionId = meeting.sessionId;
        card.append(join);
      }
    }
    if (canManage && meeting.classStatus !== "ended" && meeting.classStatus !== "cancelled") {
      const cancel = element("button", "small-action small-action-danger", "Cancel meeting");
      cancel.type = "button";
      cancel.addEventListener("click", async () => {
        if (!(await window.tgfDialogs.confirm("Cancel this Board meeting for all invited teachers?"))) return;
        cancel.disabled = true;
        try {
          await request(`/api/collaboration/sessions/${encodeURIComponent(meeting.sessionId)}/cancel`, {
            method: "POST",
            body: JSON.stringify({}),
          });
          await loadBoardMeetings();
        } catch (error) {
          setBoardMeetingCardStatus(card, error.message, true);
          cancel.disabled = false;
        }
      });
      card.append(cancel);
    }
    if (administrator) {
      const deleteMeeting = element("button", "small-action small-action-danger", "Delete");
      deleteMeeting.type = "button";
      deleteMeeting.addEventListener("click", async () => {
        if (meeting.classStatus === "live") {
          setBoardMeetingCardStatus(card, "This meeting is still live. End the meeting before permanently deleting it.", true);
          return;
        }
        const recordingNotice = meeting.recordingStatus === "uploading"
          ? " Its recording is currently uploading."
          : meeting.recordingStatus === "failed - retry"
            ? " Its recording upload failed and may be retryable."
            : "";
        if (!(await window.tgfDialogs.confirm(
          `Permanently delete "${meeting.title}" from ${meeting.classDate}? This cannot be undone.${recordingNotice}`,
        ))) return;
        deleteMeeting.disabled = true;
        try {
          const result = await request(`/api/admin/board-meetings/${encodeURIComponent(meeting.sessionId)}`, {
            method: "DELETE",
            body: JSON.stringify({}),
          });
          await clearDeletedBoardMeetingLocalRecording(meeting.sessionId);
          boardMeetingSelectedIds.delete(meeting.sessionId);
          boardMeetingCardsById.delete(meeting.sessionId);
          card.remove();
          const list = document.querySelector("[data-collab-admin-board-meetings]");
          updateBoardMeetingSelectionToolbar(list);
          setBoardMeetingCardStatus(list, result.message || "Deleted 1 meeting.");
        } catch (error) {
          setBoardMeetingCardStatus(card, error.message, true);
          deleteMeeting.disabled = false;
        }
      });
      card.append(deleteMeeting);
    }

    const invitees = element("p", "admin-location-subtitle",
      meeting.invitees.length
        ? `Invited: ${meeting.invitees.map((invitee) => invitee.name).join(", ")}`
        : "No teachers are currently invited.");
    card.append(invitees);
    const attendance = element("details", "board-meeting-attendance");
    const attendanceSummary = element("summary", "",
      `Attendance · ${meeting.attendees.length} joined · ${meeting.invitees.length} invited`);
    attendance.append(attendanceSummary);
    const joinedIds = new Set(meeting.attendees.map((attendee) => attendee.id));
    if (!meeting.attendees.length && !meeting.invitees.length) {
      attendance.append(element("p", "admin-empty", "No attendance has been recorded yet."));
    } else {
      const attendeeList = element("ul", "board-meeting-attendee-list");
      for (const attendee of meeting.attendees) {
        const label = attendee.isPresent ? "Present now" : formatRecordingDuration(attendee.attendanceSeconds);
        attendeeList.append(element("li", "", `${attendee.name} · ${label}`));
      }
      for (const invitee of meeting.invitees) {
        if (joinedIds.has(invitee.id)) continue;
        const label = meeting.classStatus === "ended" || meeting.classStatus === "cancelled"
          ? "Did not attend"
          : "Not joined yet";
        attendeeList.append(element("li", "", `${invitee.name} · ${label}`));
      }
      attendance.append(attendeeList);
    }
    card.append(attendance);

    if (meeting.recordingStatus === "ready" &&
        (administrator || meeting.recordingShared)) {
      const recordingActions = element("div", "board-meeting-actions");
      const watch = element("a", "small-action", "Watch recording");
      watch.href = meeting.playbackUrl || `/api/collaboration/sessions/${encodeURIComponent(meeting.sessionId)}/video`;
      watch.target = "_blank";
      watch.rel = "noopener noreferrer";
      recordingActions.append(watch);
      if (administrator) {
        const rename = element("button", "small-action", "Rename recording");
        rename.type = "button";
        rename.addEventListener("click", async () => {
          const nextTitle = await window.tgfDialogs.prompt("Recording title", meeting.recordingTitle || meeting.title);
          if (nextTitle === null) return;
          rename.disabled = true;
          try {
            await request(`/api/collaboration/recordings/${encodeURIComponent(meeting.sessionId)}/title`, {
              method: "PATCH",
              body: JSON.stringify({ title: nextTitle }),
            });
            await loadBoardMeetings();
          } catch (error) {
            setBoardMeetingCardStatus(card, error.message, true);
            rename.disabled = false;
          }
        });
        const moveToTrash = element("button", "small-action small-action-danger", "Move recording to Trash");
        moveToTrash.type = "button";
        moveToTrash.addEventListener("click", async () => {
          if (!(await window.tgfDialogs.confirm("Move this recording to Trash? An administrator can restore it within 30 days."))) return;
          moveToTrash.disabled = true;
          try {
            await request(`/api/collaboration/recordings/${encodeURIComponent(meeting.sessionId)}`, {
              method: "DELETE",
              body: JSON.stringify({}),
            });
            await loadBoardMeetings();
          } catch (error) {
            setBoardMeetingCardStatus(card, error.message, true);
            moveToTrash.disabled = false;
          }
        });
        recordingActions.append(rename, moveToTrash);
      }
      card.append(recordingActions);
    } else if (meeting.recordingStatus === "ready") {
      card.append(element("p", "admin-location-subtitle", "Recording ready and shared with meeting invitees."));
    } else if (meeting.classStatus === "ended") {
      card.append(element("p", "admin-location-subtitle", `Recording status: ${meeting.recordingStatus}`));
    }

    if (canManage && meeting.classStatus === "scheduled") {
      const editDetails = element("details", "board-meeting-edit");
      editDetails.append(element("summary", "", "Edit title, time or invitees"));
      const editForm = element("form", "board-meeting-edit-form");
      const titleLabel = element("label", "", "Meeting title");
      const titleInput = document.createElement("input");
      titleInput.name = "title";
      titleInput.maxLength = 120;
      titleInput.required = true;
      titleInput.value = meeting.title;
      titleLabel.append(titleInput);
      const timeLabel = element("label", "", "Date and time (Cameroon time)");
      const timeInput = document.createElement("input");
      timeInput.name = "scheduledAt";
      timeInput.type = "datetime-local";
      timeInput.required = true;
      timeInput.value = toCameroonDateTimeLocal(meeting.scheduledAt);
      timeLabel.append(timeInput);
      const durationLabel = element("label", "", "Duration in minutes (maximum 480)");
      const durationInput = document.createElement("input");
      durationInput.name = "durationMinutes";
      durationInput.type = "number";
      durationInput.min = "1";
      durationInput.max = "480";
      durationInput.value = String(meeting.durationMinutes || 60);
      durationInput.required = true;
      durationLabel.append(durationInput);
      const teacherList = element("div", "board-meeting-teacher-list");
      renderBoardMeetingTeachers(teacherList, meeting.invitees.map((invitee) => invitee.id));
      const save = element("button", "small-action", "Save changes and notify teachers");
      save.type = "submit";
      editForm.append(
        titleLabel,
        timeLabel,
        durationLabel,
        element("p", "admin-location-subtitle", "Select the teachers who should remain invited."),
        teacherList,
        save,
      );
      editForm.addEventListener("submit", async (event) => {
        event.preventDefault();
        const inviteeIds = Array.from(
          teacherList.querySelectorAll("input:checked"),
          (input) => input.value,
        );
        if (!inviteeIds.length) {
          setBoardMeetingCardStatus(card, "Select at least one invited teacher.", true);
          return;
        }
        save.disabled = true;
        try {
          await request(`/api/collaboration/board-meetings/${encodeURIComponent(meeting.sessionId)}`, {
            method: "PUT",
            body: JSON.stringify({
              title: titleInput.value,
              scheduledAt: timeInput.value,
              durationMinutes: durationInput.value,
              inviteeIds,
            }),
          });
          await loadBoardMeetings();
        } catch (error) {
          setBoardMeetingCardStatus(card, error.message, true);
          save.disabled = false;
        }
      });
      editDetails.append(editForm);
      card.append(editDetails);
    }

    if (canManage && meeting.classStatus === "scheduled") {
      const inviteDetails = element("details", "board-meeting-invitations");
      inviteDetails.append(element("summary", "", "Invite additional teachers"));
      const teacherList = element("div", "board-meeting-teacher-list");
      const currentIds = meeting.invitees.map((invitee) => invitee.id);
      renderBoardMeetingTeachers(teacherList, currentIds);
      for (const input of teacherList.querySelectorAll("input")) {
        if (currentIds.includes(input.value)) input.disabled = true;
      }
      const addInvitees = element("button", "small-action", "Send invitations");
      addInvitees.type = "button";
      addInvitees.addEventListener("click", async () => {
        const inviteeIds = Array.from(
          teacherList.querySelectorAll("input:checked:not(:disabled)"),
          (input) => input.value,
        );
        if (!inviteeIds.length) {
          setBoardMeetingCardStatus(card, "Choose at least one new teacher.", true);
          return;
        }
        addInvitees.disabled = true;
        try {
          const result = await request(
            `/api/collaboration/board-meetings/${encodeURIComponent(meeting.sessionId)}/invitations`,
            { method: "POST", body: JSON.stringify({ inviteeIds }) },
          );
          await loadBoardMeetings();
          setBoardMeetingCardStatus(card, result.message || "Invitations sent.");
        } catch (error) {
          setBoardMeetingCardStatus(card, error.message, true);
          addInvitees.disabled = false;
        }
      });
      inviteDetails.append(teacherList, addInvitees);
      card.append(inviteDetails);
    }
    const message = element("p", "admin-message");
    message.dataset.boardMeetingStatus = "";
    message.setAttribute("role", "status");
    card.append(message);
    return card;
  }

  async function deleteSelectedBoardMeetings(list) {
    if (!list || !boardMeetingSelectedIds.size) return;
    const selected = [...boardMeetingCardsById.entries()]
      .filter(([id]) => boardMeetingSelectedIds.has(id))
      .map(([, card]) => ({
        id: card.dataset.boardMeetingId,
        title: card.querySelector("h3")?.textContent || "Board meeting",
        date: card.querySelector(".admin-location-subtitle")?.textContent || "",
        status: card.dataset.boardMeetingStatus,
      }))
      .filter((meeting) => meeting.status !== "live");
    if (!selected.length) {
      setBoardMeetingCardStatus(list, "Live meetings cannot be deleted. End the meeting first.", true);
      return;
    }
    const details = selected.map((meeting) => `"${meeting.title}" (${meeting.date})`).join("; ");
    const uploadingCount = selected.filter((meeting) =>
      meeting.status === "ended" &&
      [...boardMeetingCardsById.values()].some((card) =>
        card.dataset.boardMeetingId === meeting.id &&
        card.textContent.includes("Recording status: uploading"))
    ).length;
    const warning = uploadingCount
      ? ` ${uploadingCount} meeting${uploadingCount === 1 ? "" : "s"} has a recording currently uploading.`
      : "";
    if (!(await window.tgfDialogs.confirm(
      `Permanently delete ${selected.length} meeting${selected.length === 1 ? "" : "s"}: ${details}. ` +
      `This cannot be undone.${warning}`,
    ))) return;
    if (selected.length > 10) {
      const confirmation = await window.tgfDialogs.prompt(
        `To permanently delete ${selected.length} meetings, type DELETE.`,
      );
      if (confirmation !== "DELETE") {
        setBoardMeetingCardStatus(list, "Deletion cancelled. Type DELETE to confirm more than 10 meetings.", true);
        return;
      }
    }

    const toolbar = list.querySelector("[data-board-meeting-selection-toolbar]");
    const deleteButton = toolbar?.querySelector("[data-board-meeting-delete-selected]");
    if (deleteButton) deleteButton.disabled = true;
    try {
      const result = await request("/api/admin/board-meetings/bulk-delete", {
        method: "POST",
        body: JSON.stringify({ ids: selected.map((meeting) => meeting.id) }),
      });
      const failedIds = new Set(
        (Array.isArray(result.results) ? result.results : [])
          .filter((item) => item.deleted !== true)
          .map((item) => item.sessionId),
      );
      for (const item of result.results || []) {
        if (!item.deleted) {
          const card = boardMeetingCardsById.get(item.sessionId);
          if (card) setBoardMeetingCardStatus(card, item.reason || "The meeting could not be deleted.", true);
          continue;
        }
        await clearDeletedBoardMeetingLocalRecording(item.sessionId);
        boardMeetingSelectedIds.delete(item.sessionId);
        const card = boardMeetingCardsById.get(item.sessionId);
        card?.remove();
        boardMeetingCardsById.delete(item.sessionId);
      }
      for (const id of [...boardMeetingSelectedIds]) {
        if (!failedIds.has(id)) boardMeetingSelectedIds.delete(id);
      }
      const failureCount = failedIds.size;
      const summary = result.message || `Deleted ${result.deletedCount || 0} meetings.`;
      setBoardMeetingCardStatus(
        list,
        failureCount ? `${summary} ${failureCount} failed; see each selected meeting for its reason.` : summary,
        failureCount > 0,
      );
      updateBoardMeetingSelectionToolbar(list);
    } catch (error) {
      setBoardMeetingCardStatus(list, error.message, true);
    } finally {
      if (deleteButton) deleteButton.disabled = false;
    }
  }

  async function loadBoardMeetings() {
    const lists = [
      ...document.querySelectorAll("[data-collab-admin-board-meetings], [data-collab-teacher-board-meetings]"),
    ];
    const createForm = document.querySelector("[data-board-meeting-create]");
    if (!lists.length && !createForm) return;
    for (const list of lists) list.replaceChildren(element("p", "admin-empty", "Loading meetings…"));
    try {
      await loadBoardMeetingTeachers();
      const result = await request("/api/collaboration/board-meetings", { cache: "no-store" });
      const meetings = Array.isArray(result.meetings) ? result.meetings : [];
      const currentMeetingIds = new Set(meetings.map((meeting) => meeting.sessionId));
      boardMeetingSelectedIds = new Set(
        [...boardMeetingSelectedIds].filter((id) => currentMeetingIds.has(id)),
      );
      const serverNow = Date.parse(result.serverNow || meetings[0]?.serverNow);
      if (Number.isFinite(serverNow)) {
        boardMeetingServerOffsetMs = serverNow - Date.now();
      }
      startBoardMeetingCountdown();
      boardMeetingCardsById = new Map();
      for (const list of lists) {
        list.replaceChildren();
        const administrator = list.hasAttribute("data-collab-admin-board-meetings");
        if (!meetings.length) {
          list.append(element("p", "admin-empty", "No Board meetings have been scheduled."));
          continue;
        }
        if (administrator) {
          const selectAllLabel = element("label", "board-meeting-select-all");
          const selectAll = document.createElement("input");
          selectAll.type = "checkbox";
          selectAll.dataset.boardMeetingSelectAll = "";
          selectAllLabel.append(selectAll, document.createTextNode("Select all"));
          const toolbar = element("div", "board-meeting-selection-toolbar");
          toolbar.dataset.boardMeetingSelectionToolbar = "";
          toolbar.hidden = true;
          const count = element("strong", "", "0 selected");
          count.dataset.boardMeetingSelectedCount = "";
          const clear = element("button", "small-action", "Clear selection");
          clear.type = "button";
          clear.addEventListener("click", () => clearBoardMeetingSelection(list));
          const removeSelected = element("button", "small-action small-action-danger", "Delete selected");
          removeSelected.type = "button";
          removeSelected.dataset.boardMeetingDeleteSelected = "";
          removeSelected.addEventListener("click", () => void deleteSelectedBoardMeetings(list));
          toolbar.append(count, clear, removeSelected);
          list.append(toolbar);
          selectAll.addEventListener("change", () => {
            for (const card of list.querySelectorAll("[data-board-meeting-card]")) {
              if (card.dataset.boardMeetingStatus === "live") continue;
              const checkbox = card.querySelector("[data-board-meeting-checkbox]");
              if (!checkbox) continue;
              checkbox.checked = selectAll.checked;
              checkbox.dispatchEvent(new Event("change"));
            }
          });
          const topSelect = element("div", "board-meeting-list-toolbar");
          topSelect.append(selectAllLabel);
          list.append(topSelect);
        }
        for (const meeting of meetings) list.append(renderBoardMeetingCard(meeting, administrator));
        if (administrator) updateBoardMeetingSelectionToolbar(list);
      }
    } catch (error) {
      for (const list of lists) {
        list.replaceChildren(element("p", "admin-message is-error", error.message));
        const retry = element("button", "small-action", "Retry");
        retry.type = "button";
        retry.addEventListener("click", () => void loadBoardMeetings());
        list.append(retry);
      }
    }
  }

  function initializeBoardMeetingForm() {
    const form = document.querySelector("[data-board-meeting-create]");
    if (!form || form.dataset.initialized) return;
    form.dataset.initialized = "true";
    const teacherList = form.querySelector("[data-board-meeting-teachers]");
    const selectedIds = () => Array.from(
      teacherList.querySelectorAll("input:checked"),
      (input) => input.value,
    );
    const stepTeachers = form.querySelector('[data-board-meeting-step="teachers"]');
    const stepDetails = form.querySelector('[data-board-meeting-step="details"]');
    const status = form.querySelector("[data-board-meeting-create-status]");
    const showStep = (step) => {
      stepTeachers.hidden = step !== "teachers";
      stepDetails.hidden = step !== "details";
    };
    showStep("teachers");
    const updateSelectedSummary = () => {
      const ids = new Set(selectedIds());
      const names = boardMeetingTeachers.filter((teacher) => ids.has(teacher.id)).map((teacher) => teacher.name);
      const summary = form.querySelector("[data-board-meeting-selected-summary]");
      summary.textContent = names.length
        ? `Inviting ${names.length}: ${names.join(", ")}`
        : "No teachers selected.";
    };
    const search = form.querySelector("[data-board-meeting-teacher-search]");
    search.addEventListener("input", () => filterBoardMeetingTeachers(teacherList, search.value));
    teacherList.addEventListener("change", updateSelectedSummary);
    form.querySelector("[data-board-meeting-select-all]").addEventListener("click", () => {
      for (const label of teacherList.querySelectorAll(".board-meeting-teacher:not([hidden])")) {
        label.querySelector("input").checked = true;
      }
      updateSelectedSummary();
    });
    form.querySelector("[data-board-meeting-clear-selection]").addEventListener("click", () => {
      for (const checkbox of teacherList.querySelectorAll("input")) checkbox.checked = false;
      updateSelectedSummary();
    });
    form.querySelector("[data-board-meeting-continue]").addEventListener("click", () => {
      if (!selectedIds().length) {
        setStatus(status, "Choose at least one teacher to invite.", true);
        return;
      }
      updateSelectedSummary();
      setStatus(status, "");
      showStep("details");
      form.querySelector('[name="title"]').focus();
    });
    form.querySelector("[data-board-meeting-back]").addEventListener("click", () => {
      showStep("teachers");
      form.querySelector("[data-board-meeting-continue]").focus();
    });
    const scheduleFields = form.querySelector("[data-board-meeting-schedule-fields]");
    const scheduleInput = form.querySelector('[name="scheduledAt"]');
    const submitButton = form.querySelector("[data-board-meeting-submit]");
    for (const radio of form.querySelectorAll('[name="meetingMode"]')) {
      radio.addEventListener("change", () => {
        const isScheduled = form.querySelector('[name="meetingMode"]:checked').value === "schedule";
        scheduleFields.hidden = !isScheduled;
        scheduleInput.required = isScheduled;
        submitButton.textContent = isScheduled ? "Schedule meeting" : "Start now";
      });
    }
    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      const button = submitButton;
      const inviteeIds = selectedIds();
      if (!inviteeIds.length) {
        setStatus(status, "Choose at least one teacher to invite.", true);
        return;
      }
      const mode = form.querySelector('[name="meetingMode"]:checked').value;
      if (mode === "schedule" && !scheduleInput.value) {
        setStatus(status, "Choose a future meeting date and time in Cameroon time.", true);
        scheduleInput.focus();
        return;
      }
      button.disabled = true;
      setStatus(status, mode === "schedule" ? "Scheduling meeting…" : "Starting meeting…");
      try {
        const title = form.querySelector('[name="title"]').value.trim();
        const result = await request("/api/collaboration/board-meetings", {
          method: "POST",
          body: JSON.stringify({
            title,
            inviteeIds,
            mode,
            ...(mode === "schedule" ? {
              scheduledAt: scheduleInput.value,
              durationMinutes: form.querySelector('[name="durationMinutes"]').value,
            } : {}),
          }),
        });
        if (mode === "startNow") {
          window.location.href = `/live-class?sessionId=${encodeURIComponent(result.sessionId)}`;
          return;
        }
        form.reset();
        search.value = "";
        filterBoardMeetingTeachers(teacherList, "");
        scheduleFields.hidden = true;
        scheduleInput.required = false;
        submitButton.textContent = "Start now";
        showStep("teachers");
        setStatus(status, "Meeting scheduled and invitations sent.");
        await loadBoardMeetings();
      } catch (error) {
        setStatus(status, error.message, true);
      } finally {
        button.disabled = false;
      }
    });
  }

  function refreshAll() {
    void loadTimetables();
    void loadSchedule();
    void loadLiveSessions();
    void loadRecordings();
    initializeBoardMeetingForm();
    void loadBoardMeetings();
    startTeacherBoardRefresh();
    void loadNotifications();
    document.querySelectorAll("[data-collaboration-root]").forEach((root) => void loadChatContacts(root));
  }

  function startCollaborationEventStream() {
    collaborationEventSource?.close();
    collaborationEventSource = new EventSource("/api/collaboration/events");
    collaborationEventSource.addEventListener("message", (event) => {
      try {
        const detail = JSON.parse(event.data);
        window.dispatchEvent(new CustomEvent("tgf:collaboration-event", { detail }));
        if (detail.type === "notification") void loadNotifications();
      } catch {
        setStatus(
          document.querySelector("[data-collab-admin-timetable-status]"),
          "A live update could not be read. Other dashboard data will continue to work.",
          true,
        );
      }
    });
  }

  const idleRefreshThreshold = 5 * 60 * 1000;
  let hiddenSince = 0;

  function refreshAfterLongAbsence() {
    if (document.visibilityState === "hidden") {
      if (!hiddenSince) hiddenSince = Date.now();
      return;
    }
    if (!hiddenSince) return;
    const awayDuration = Date.now() - hiddenSince;
    hiddenSince = 0;
    if (awayDuration < idleRefreshThreshold) return;
    window.dispatchEvent(new Event("tgf:refresh-after-idle"));
    if (state.account) refreshAll();
  }

  async function activate(account) {
    if (!account || !account.id && account.role !== "administrator") return;
    state.account = account;
    initializeDashboardPreferences();
    void loadDashboardPreferences();
    document.querySelectorAll("[data-collaboration-root]").forEach((root) => initializeChat(root));
    const teacherRoot = document.querySelector("[data-collab-tutor-timetable]");
    if (teacherRoot) initializeTimetableForm(teacherRoot);
    if (account.role === "teacher") {
      initializeGoLiveForm();
      void loadGoLiveCourses();
    }
    refreshAll();
    startCollaborationEventStream();
  }

  function initialize() {
    window.addEventListener("tgf-open-learner-conversation", (event) => {
      if (state.account?.role !== "teacher") return;
      const detail = event.detail || {};
      const learnerId = String(detail.learnerId || "");
      const programmeId = String(detail.programmeId || "");
      if (!learnerId || !programmeId) return;
      const root = document.querySelector('[data-collaboration-role="teacher"][data-collaboration-root]');
      if (!root) return;
      void openConversation({
        kind: "tutor",
        userId: learnerId,
        programmeId,
        label: "Open conversation",
        name: "",
      }, root);
      window.location.hash = "#teacher-peer-messages";
    });
    window.addEventListener("tgf-admin-board-meetings-open", () => {
      void loadBoardMeetings();
    });
    window.addEventListener("tgf:teacher-course-change", (event) => {
      if (state.account?.role !== "teacher") return;
      state.teacherCourseRevision += 1;
      state.attendanceWeeks = null;
      state.attendanceLoadFailed = false;
      const programmeId = event.detail?.programmeId || "";
      clearTeacherCoursePanels();
      document.querySelectorAll(
        "[data-collab-tutor-timetable] [data-weekday] input",
      ).forEach((input) => { input.value = ""; });
      syncTeacherProgrammeSelects(programmeId);
      void loadTimetables();
      void loadSchedule();
      void loadLiveSessions();
      void loadRecordings();
    });
    window.addEventListener("tgf:teacher-course-assignments-change", () => {
      if (state.account?.role !== "teacher") return;
      state.teacherCourseRevision += 1;
      state.attendanceWeeks = null;
      state.attendanceLoadFailed = false;
      clearTeacherCoursePanels();
      const timetableRoots = document.querySelectorAll("[data-collab-tutor-timetable]");
      void Promise.all([
        loadGoLiveCourses(),
        ...Array.from(timetableRoots, (root) => loadTeacherProgrammes(root)),
      ]).then(() => {
        void loadTimetables();
        void loadSchedule();
        void loadLiveSessions();
        void loadRecordings();
      });
    });
    navigator.serviceWorker?.addEventListener("message", (event) => {
      const message = event.data;
      if (typeof message?.sessionId !== "string" ||
          !["recording-uploading", "recording-progress", "recording-processing",
            "recording-uploaded", "recording-upload-failed"].includes(message.type)) return;
      const statuses = Array.from(document.querySelectorAll("[data-recording-retry-status]"))
        .filter((status) => status.dataset.recordingRetryStatus === message.sessionId);
      for (const status of statuses) {
        const card = status.closest(".collaboration-recording-card");
        const retryButton = card?.querySelector("button.small-action:not(.small-action-danger)");
        if (message.type === "recording-uploading") {
          status.textContent = "Upload started.";
          if (retryButton) retryButton.disabled = true;
        } else if (message.type === "recording-progress") {
          status.textContent = `Uploading ${Math.max(0, Math.min(100, Number(message.progress) || 0))}%.`;
          if (retryButton) retryButton.disabled = true;
        } else if (message.type === "recording-processing") {
          status.textContent = "Upload complete. Verifying the stored recording…";
          if (retryButton) retryButton.disabled = true;
        } else if (message.type === "recording-upload-failed") {
          status.textContent = "Retry didn't work. Your recording is still saved here; try again when the connection is stable.";
          if (retryButton) retryButton.disabled = false;
        } else {
          status.textContent = "Upload confirmed.";
          if (retryButton) retryButton.disabled = true;
          void loadRecordings();
        }
        status.hidden = false;
      }
    });
    document.querySelectorAll("[data-collab-refresh]").forEach((button) => {
      button.addEventListener("click", () => {
        const type = button.dataset.collabRefresh;
        if (type === "timetable" || type === "schedule") {
          void loadTimetables();
          void loadSchedule();
        } else if (type === "recordings") {
          void loadRecordings();
        } else if (type === "board-meetings") {
          void loadBoardMeetings();
        } else {
          document.querySelectorAll("[data-collaboration-root]").forEach((root) => void loadChatContacts(root));
        }
      });
    });
    document.querySelectorAll("[data-attendance-period]").forEach((button) => {
      button.addEventListener("click", () => {
        state.selectedPeriod = button.dataset.attendancePeriod;
        document.querySelectorAll("[data-attendance-period]").forEach((item) => item.classList.toggle("is-selected", item === button));
        void loadSchedule();
      });
    });
    document.querySelectorAll("#admin-sidebar-nav [data-admin-view]").forEach((button) => {
      button.addEventListener("click", () => {
        if (button.dataset.adminView === "weekly-timetables") void loadTimetables();
        if (button.dataset.adminView === "general-classes") void loadRecordings();
        if (button.dataset.adminView === "board-meetings") void loadBoardMeetings();
      });
    });
    window.addEventListener("tgf-account-authenticated", () => {
      if (document.querySelector("#dashboard-panel") && !document.querySelector("#dashboard-panel").hidden) {
        void request("/api/admin/session").then((result) => {
          if (result.authenticated) return activate({ role: "administrator" });
        }).catch((error) => {
          setStatus(document.querySelector("[data-collab-admin-timetable-status]"), error.message, true);
        });
        return;
      }
      void request("/api/dashboard/session").then((result) => {
        if (result?.id && ["learner", "teacher"].includes(result.role)) return activate(result);
      }).catch((error) => {
        document.querySelectorAll("[data-collab-status]").forEach((target) => setStatus(target, error.message, true));
      });
    });
    window.addEventListener("tgf-account-signed-out", () => {
      collaborationEventSource?.close();
      collaborationEventSource = null;
      state.account = null;
      state.attendanceWeeks = null;
      state.attendanceLoadFailed = false;
      hiddenSince = 0;
      setStatus(document.querySelector("[data-user-theme-status]"), "");
      window.clearInterval(state.countdownTimer);
      state.countdownTimer = 0;
      state.serverNow = 0;
    });
    window.addEventListener("focus", refreshAfterLongAbsence);
    document.addEventListener("visibilitychange", refreshAfterLongAbsence);
    if (document.querySelector("#dashboard-panel") && !document.querySelector("#dashboard-panel").hidden) {
      void request("/api/admin/session").then((result) => {
        if (result.authenticated) return activate({ role: "administrator" });
      }).catch((error) => {
        setStatus(document.querySelector("[data-collab-admin-timetable-status]"), error.message, true);
      });
    } else if (
      (document.querySelector("#student-dashboard") && !document.querySelector("#student-dashboard").hidden) ||
      (document.querySelector("#teacher-dashboard") && !document.querySelector("#teacher-dashboard").hidden)
    ) {
      void request("/api/dashboard/session").then((result) => {
        if (result?.id && ["learner", "teacher"].includes(result.role)) return activate(result);
      }).catch((error) => {
        document.querySelectorAll("[data-collab-status]").forEach((target) => setStatus(target, error.message, true));
      });
    }
  }

  initialize();
})();
