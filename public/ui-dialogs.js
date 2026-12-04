(() => {
  let dialogQueue = Promise.resolve();
  let dialogSequence = 0;

  function showDialog(mode, message, defaultValue = "") {
    return new Promise((resolve) => {
      const previousFocus = document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
      const dialog = document.createElement("dialog");
      const form = document.createElement("form");
      const title = document.createElement("h2");
      const actions = document.createElement("div");
      const cancel = document.createElement("button");
      const submit = document.createElement("button");
      let response = null;
      let settled = false;

      dialog.className = "system-dialog";
      dialog.dataset.theme = document.querySelector(".admin-page.is-dark") ? "dark" : "light";
      dialog.setAttribute("aria-labelledby", `system-dialog-title-${++dialogSequence}`);

      form.className = "system-dialog-form";
      title.className = "system-dialog-title";
      title.id = dialog.getAttribute("aria-labelledby");
      title.textContent = message;
      form.append(title);

      if (mode === "prompt") {
        const label = document.createElement("label");
        label.className = "system-dialog-field";
        label.append(document.createTextNode("Your response"));
        response = document.createElement("textarea");
        response.className = "system-dialog-input";
        response.setAttribute("aria-label", "Your response");
        response.value = defaultValue;
        response.rows = 4;
        label.append(response);
        form.append(label);
      }

      actions.className = "system-dialog-actions";
      cancel.className = "system-dialog-button system-dialog-cancel";
      cancel.type = "button";
      cancel.textContent = "Cancel";
      submit.className = "system-dialog-button system-dialog-submit";
      submit.type = "submit";
      submit.textContent = mode === "prompt" ? "Submit" : "Continue";
      actions.append(cancel, submit);
      form.append(actions);
      dialog.append(form);

      const finish = (accepted) => {
        if (settled) return;
        settled = true;
        const result = mode === "prompt"
          ? accepted ? response.value : null
          : accepted;
        dialog.close();
        dialog.remove();
        if (previousFocus?.isConnected) previousFocus.focus();
        resolve(result);
      };

      form.addEventListener("submit", (event) => {
        event.preventDefault();
        finish(true);
      });
      cancel.addEventListener("click", () => finish(false));
      dialog.addEventListener("cancel", (event) => {
        event.preventDefault();
        finish(false);
      });
      dialog.addEventListener("click", (event) => {
        if (event.target === dialog) finish(false);
      });

      document.body.append(dialog);
      dialog.showModal();
      (response || submit).focus();
    });
  }

  function enqueueDialog(mode, message, defaultValue) {
    const result = dialogQueue.then(() => showDialog(mode, message, defaultValue));
    dialogQueue = result.then(() => undefined, () => undefined);
    return result;
  }

  window.tgfDialogs = Object.freeze({
    confirm: (message) => enqueueDialog("confirm", message),
    prompt: (message, defaultValue = "") => enqueueDialog("prompt", message, defaultValue),
  });
})();
