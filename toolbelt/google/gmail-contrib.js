(() => {
  const lifetime = 120_000;
  const minimumGrayTime = 1000;
  let latestStartedAt = 0;
  let pendingLookup = null;
  let resultTimer;
  let card = null;
  let expiration;
  let scheduled = false;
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
    + '</style><button type="button" aria-label="Search Contrib" disabled>'
    + '<svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="currentColor">'
    + '<path d="M12 2a7 7 0 0 0-7 7c0 5 7 13 7 13s7-8 7-13a7 7 0 0 0-7-7Zm0 10a3 3 0 1 1 0-6 3 3 0 0 1 0 6Z"/></svg></button>';
  const button = root.querySelector("button");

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
    pendingLookup = null;
    clearTimeout(resultTimer);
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
      : state ? "Maps contributor ID found for " + card.email
        : pendingLookup ? "Looking up Maps contributor ID…" : "Hover over a Gmail contact first";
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

  chrome.runtime.onMessage.addListener((message) => {
    if (message?.type === "gmail-maps-go-start") {
      if (message.startedAt < latestStartedAt) return;
      latestStartedAt = message.startedAt;
      if (!syncToField()) {
        schedule();
        return;
      }
      clearTimeout(resultTimer);
      clearTimeout(expiration);
      card = null;
      pendingLookup = { requestId: message.requestId, showAfter: performance.now() + minimumGrayTime };
      schedule();
      return;
    }

    if (message?.type !== "gmail-maps-go-hovercard" || !pendingLookup
      || message.requestId !== pendingLookup.requestId) return;
    if (!syncToField()) {
      schedule();
      return;
    }
    const lookup = pendingLookup;
    const { id, email } = message;
    clearTimeout(resultTimer);
    resultTimer = setTimeout(() => {
      if (pendingLookup !== lookup || !syncToField()) return;
      pendingLookup = null;
      card = { id, email, state: id ? "green" : "red", expires: Date.now() + lifetime };
      expiration = setTimeout(schedule, lifetime);
      schedule();
    }, Math.max(0, lookup.showAfter - performance.now()));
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
