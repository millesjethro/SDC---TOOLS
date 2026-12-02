(() => {
  const lifetime = 180_000;
  const minimumGrayTime = 1000;
  let latestStartedAt = 0;
  let pendingLookup = null;
  let resultTimer;
  let card = null;
  let expiration;
  let scheduled = false;
  const host = document.createElement("div");
  host.style.cssText = "display:grid;place-items:center;flex:none;width:40px;min-height:56px;"
    + "margin-inline:auto;pointer-events:none;";
  const root = host.attachShadow({ mode: "closed" });
  root.innerHTML = '<style>'
    + 'button{display:grid;place-items:center;width:40px;height:40px;'
    + 'box-sizing:border-box;padding:0;border:0;border-radius:50%;'
    + 'background:transparent;color:#68727d;cursor:pointer}'
    + 'button:not(:disabled){pointer-events:auto}'
    + 'button:focus-visible{outline:2px solid #166534;outline-offset:2px}'
    + 'button:disabled{background:transparent;color:#68727d;cursor:default}'
    + 'button[data-state="green"]{background:#dcfce7;color:#166534;box-shadow:0 0 9px #34a853}'
    + 'button[data-state="red"]{background:#fde8e7;color:#a22120;box-shadow:0 0 9px #ea4335}'
    + 'button[data-state="green"]:hover{background:#bbf7d0}'
    + '</style><button type="button" aria-label="Search Contrib" disabled>'
    + '<svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="currentColor">'
    + '<path d="M12 2a7 7 0 0 0-7 7c0 5 7 13 7 13s7-8 7-13a7 7 0 0 0-7-7Zm0 10a3 3 0 1 1 0-6 3 3 0 0 1 0 6Z"/></svg></button>';
  const button = root.querySelector("button");

  const exactPanelSelector = "body > div:nth-of-type(7) > div:nth-of-type(3) > div"
    + " > div:nth-of-type(2) > div:nth-of-type(3) > div > div:nth-of-type(2) > div > div > div";
  const panelSelector = ".brC-bsf-aT5-aOt";
  const contactsSelector = '[aria-label="Contacts" i], [data-tooltip="Contacts" i], [title="Contacts" i]';

  function removeLegacyGoButtons() {
    const buttons = document.querySelectorAll(
      'button[title="Open Maps contributions"], button[title="Wait for the hovercard of a single recipient"]'
    );
    for (const legacy of buttons) {
      if (legacy.style.position === "fixed" && legacy.textContent.trim() === "Go") legacy.remove();
    }
  }

  function placeButton() {
    let panel = document.querySelector(exactPanelSelector);
    if (!panel) {
      const panels = [...document.querySelectorAll(panelSelector)];
      panel = panels.find((candidate) => candidate.querySelector(contactsSelector));
      if (!panel) {
        const contact = panels.find((candidate) => candidate.matches(contactsSelector));
        panel = contact?.parentElement;
      }
      if (!panel && panels.length === 1) {
        const [candidate] = panels;
        panel = candidate.matches('button, [role="button"], [role="tab"]') ? candidate.parentElement : candidate;
      }
    }

    if (!panel) {
      host.remove();
    } else if (panel.lastElementChild !== host) {
      panel.append(host);
    }
  }

  function ready() {
    return card && card.expires > Date.now();
  }

  function refresh() {
    removeLegacyGoButtons();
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
    if (!ready() || !card.id) return;
    window.open("https://www.google.com/maps/contrib/" + card.id + "/reviews", "_blank", "noopener,noreferrer");
  });

  chrome.runtime.onMessage.addListener((message) => {
    if (message?.type === "gmail-maps-go-start") {
      if (message.startedAt < latestStartedAt) return;
      latestStartedAt = message.startedAt;
      clearTimeout(resultTimer);
      clearTimeout(expiration);
      card = null;
      pendingLookup = {
        requestId: message.requestId,
        showAfter: performance.now() + minimumGrayTime,
        expires: Date.now() + lifetime,
      };
      expiration = setTimeout(() => {
        clearTimeout(resultTimer);
        pendingLookup = null;
        card = null;
        schedule();
      }, lifetime);
      schedule();
      return;
    }

    if (message?.type !== "gmail-maps-go-hovercard" || !pendingLookup
      || message.requestId !== pendingLookup.requestId) return;
    const lookup = pendingLookup;
    const { id, email } = message;
    clearTimeout(resultTimer);
    resultTimer = setTimeout(() => {
      if (pendingLookup !== lookup || Date.now() >= lookup.expires) return;
      pendingLookup = null;
      card = { id, email, state: id ? "green" : "red", expires: lookup.expires };
      schedule();
    }, Math.max(0, lookup.showAfter - performance.now()));
  });
  new MutationObserver(schedule).observe(document.body, {
    childList: true, subtree: true, attributes: true,
    attributeFilter: ["class", "aria-label", "data-tooltip", "title"],
  });
  schedule();
})();
