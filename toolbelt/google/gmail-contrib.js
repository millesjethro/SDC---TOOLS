(() => {
  const lifetime = 120_000;
  let card = null;
  let expiration;
  let scheduled = false;
  let hovering = false;
  let hadToField = false;
  const host = document.createElement("div");
  host.style.cssText = "display:grid;place-items:center;flex:none;min-height:56px;";
  const root = host.attachShadow({ mode: "closed" });
  root.innerHTML = '<style>'
    + 'button{display:grid;place-items:center;width:40px;height:40px;'
    + 'box-sizing:border-box;padding:0;border:0;border-radius:50%;'
    + 'background:transparent;color:#68727d;cursor:pointer}'
    + 'button:focus-visible{outline:2px solid #166534;outline-offset:2px}'
    + 'button:disabled{background:transparent;color:#68727d;cursor:default}'
    + 'button[data-state="green"]{background:#dcfce7;color:#166534;box-shadow:0 0 9px #34a853}'
    + 'button[data-state="red"]{background:#fde8e7;color:#a22120;box-shadow:0 0 9px #ea4335}'
    + 'button[data-state="green"]:hover{background:#bbf7d0}'
    + '#maps-heading{position:fixed;inset:auto;margin:0;max-width:min(240px,65vw);'
    + 'padding:10px 12px;border:1px solid #d5dce3;border-radius:8px;background:#fff;color:#202124;'
    + 'box-shadow:0 4px 16px #20212429;font:500 13px/1.4 system-ui;'
    + 'white-space:pre-line;overflow-wrap:anywhere;pointer-events:none}'
    + '</style><button aria-describedby="maps-heading" type="button" aria-label="Search Contrib" disabled>'
    + '<svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="currentColor">'
    + '<path d="M12 2a7 7 0 0 0-7 7c0 5 7 13 7 13s7-8 7-13a7 7 0 0 0-7-7Zm0 10a3 3 0 1 1 0-6 3 3 0 0 1 0 6Z"/></svg></button><div id="maps-heading" role="tooltip" popover="manual"></div>';
  const button = root.querySelector("button");
  const preview = root.getElementById("maps-heading");

  const panelSelector = ".brC-bsf-aT5-aOt";
  const contactsSelector = '[aria-label="Contacts" i], [data-tooltip="Contacts" i], [title="Contacts" i]';

  function placeButton() {
    const panels = [...document.querySelectorAll(panelSelector)];
    for (const panel of panels) {
      const contacts = panel.matches(contactsSelector) ? panel : panel.querySelector(contactsSelector);
      if (!contacts) continue;

      let slot = contacts;
      while (slot !== panel && slot.parentElement !== panel) slot = slot.parentElement;
      if (slot.nextElementSibling !== host) slot.after(host);
      return;
    }

    if (panels.length === 1) {
      const [panel] = panels;
      if (panel.matches('button, [role="button"], [role="tab"]')) {
        if (panel.nextElementSibling !== host) panel.after(host);
      } else if (panel.lastElementChild !== host) {
        panel.append(host);
      }
    } else {
      host.remove();
    }
  }

  function ready() {
    return card && card.expires > Date.now();
  }

  function syncToField() {
    const field = document.getElementById(":tt");
    const closed = hadToField && !field;
    hadToField = !!field;

    if (!closed && !field) return true;
    if (field) {
      const scope = field.closest(".aH9, tr") || field.parentElement || field;
      const value = field.value ?? field.textContent;
      const hasRecipient = scope.querySelector("[email], [data-hovercard-id], [data-email], [data-recipient-email]");
      if (value?.trim() || hasRecipient) return true;
    }

    card = null;
    hovering = false;
    clearTimeout(expiration);
    return false;
  }

  function refresh() {
    syncToField();
    placeButton();
    const state = ready() ? card.state : "";
    button.dataset.state = state;
    button.disabled = !state || state === "red";
    button.title = state === "red" ? "No Maps contributor ID found for " + card.email
      : state ? "" : "Hover over a Gmail contact first";
    renderPreview();
  }

  function renderPreview() {
    if (!hovering || !ready() || !card.id || !host.isConnected) {
      if (preview.matches(":popover-open")) preview.hidePopover();
      return;
    }

    preview.textContent = card.heading || (card.checked ? "Maps heading unavailable" : "Loading Maps heading…");
    if (!preview.matches(":popover-open")) preview.showPopover();
    const rect = button.getBoundingClientRect();
    preview.style.left = Math.max(8, rect.left - preview.offsetWidth - 8) + "px";
    preview.style.top = Math.max(8, Math.min(innerHeight - preview.offsetHeight - 8,
      rect.top + (rect.height - preview.offsetHeight) / 2)) + "px";
  }

  function schedule() {
    if (scheduled) return;
    scheduled = true;
    requestAnimationFrame(() => {
      scheduled = false;
      refresh();
    });
  }

  button.addEventListener("click", (event) => {
    event.stopPropagation();
    if (!syncToField() || !ready() || !card.id) return;
    window.open("https://www.google.com/maps/contrib/" + card.id + "/reviews", "_blank", "noopener,noreferrer");
  });

  async function loadHeading() {
    if (!hovering || !ready() || !card.id || card.loading || card.checked) return;
    const current = card;
    current.loading = true;
    try {
      const result = await chrome.runtime.sendMessage({ type: "gmail-maps-read-heading", id: current.id });
      current.heading = result?.heading || "";
    } catch {
      current.heading = "";
    } finally {
      current.checked = true;
      current.loading = false;
      schedule();
    }
  }

  function showPreview() {
    hovering = true;
    renderPreview();
    void loadHeading();
  }

  function hidePreview() {
    hovering = false;
    renderPreview();
  }

  button.addEventListener("pointerenter", showPreview);
  button.addEventListener("pointerleave", hidePreview);
  button.addEventListener("focus", showPreview);
  button.addEventListener("blur", hidePreview);
  window.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && hovering) hidePreview();
  });

  chrome.runtime.onMessage.addListener((message) => {
    if (message?.type !== "gmail-maps-go-hovercard") return;
    if (!syncToField()) {
      schedule();
      return;
    }
    const id = typeof message.id === "string" && /^\d{21}$/.test(message.id) ? message.id : null;
    if (!id && message.id !== null) return;
    if (!ready() || card.email !== message.email || card.id !== id) {
      card = { id, email: message.email, state: id ? "green" : "red" };
    }
    card.expires = Date.now() + lifetime;
    clearTimeout(expiration);
    expiration = setTimeout(schedule, lifetime);
    schedule();
    void loadHeading();
  });
  document.addEventListener("input", (event) => {
    if (event.target.id === ":tt" || event.target.closest('[id=":tt"]')) schedule();
  }, true);
  new MutationObserver(schedule).observe(document.body, {
    childList: true, subtree: true, attributes: true, characterData: true,
    attributeFilter: ["class", "aria-label", "data-tooltip", "title", "email",
      "data-hovercard-id", "data-email", "data-recipient-email", "value"],
  });
  schedule();
})();
