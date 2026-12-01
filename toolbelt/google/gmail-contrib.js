(() => {
  const lifetime = 120_000;
  let card = null;
  let expiration;
  let scheduled = false;
  let checking = false;
  const host = document.createElement("div");
  host.style.cssText = "display:grid;place-items:center;flex:none;min-height:56px;";
  const root = host.attachShadow({ mode: "closed" });
  root.innerHTML = '<style>'
    + 'button{display:grid;place-items:center;width:40px;height:40px;'
    + 'box-sizing:border-box;padding:0;border:0;border-radius:50%;'
    + 'background:#fff0a3;color:#745800;cursor:pointer}'
    + 'button:hover:not(:disabled){background:#ffd93d}'
    + 'button:focus-visible{outline:2px solid #745800;outline-offset:2px}'
    + 'button:disabled{background:transparent;color:#68727d;cursor:default}'
    + 'button[data-state="yellow"]{box-shadow:0 0 9px #e4af22}'
    + 'button[data-state="green"]{background:#dcfce7;color:#166534;box-shadow:0 0 9px #34a853}'
    + 'button[data-state="red"]{background:#fde8e7;color:#a22120;box-shadow:0 0 9px #ea4335}'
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

  function refresh() {
    placeButton();
    const state = ready() ? card.state : "";
    button.dataset.state = state;
    button.disabled = !state || state === "red";
    const label = {
      green: "Maps profile name found for ",
      yellow: "Maps contributor ID found for ",
      red: "No Maps contributor ID found for ",
    }[state];
    button.title = label ? label + card.email : "Hover over a Gmail contact first";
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
    if (!ready() || !card.id) return;
    window.open("https://www.google.com/maps/contrib/" + card.id + "/reviews", "_blank", "noopener,noreferrer");
  });

  async function checkProfileName() {
    if (checking || !ready() || !card.id || card.checked) return;
    const current = card;
    checking = true;
    current.checked = true;
    try {
      const result = await chrome.runtime.sendMessage({ type: "gmail-maps-check-name", id: current.id });
      if (card === current && result?.hasName) current.state = "green";
    } catch {
      // Keep the ID available when the Maps page cannot be checked.
    } finally {
      checking = false;
      schedule();
      void checkProfileName();
    }
  }

  chrome.runtime.onMessage.addListener((message) => {
    if (message?.type !== "gmail-maps-go-hovercard") return;
    const id = typeof message.id === "string" && /^\d{21}$/.test(message.id) ? message.id : null;
    if (!id && message.id !== null) return;
    if (!ready() || card.email !== message.email || card.id !== id) {
      card = { id, email: message.email, state: id ? "yellow" : "red" };
    }
    card.expires = Date.now() + lifetime;
    clearTimeout(expiration);
    expiration = setTimeout(schedule, lifetime);
    schedule();
    void checkProfileName();
  });
  new MutationObserver(schedule).observe(document.body, { childList: true, subtree: true, attributes: true,
    attributeFilter: ["class", "aria-label", "data-tooltip", "title"] });
  schedule();
})();
