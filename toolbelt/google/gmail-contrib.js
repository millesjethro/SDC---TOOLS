(() => {
  const lifetime = 120_000;
  let card = null;
  let expiration;
  let scheduled = false;
  const button = document.createElement("button");
  button.type = "button";
  button.textContent = "Search Contrib";
  button.style.cssText = "margin-inline-start:8px;border:0;border-radius:16px;"
    + "padding:6px 12px;background:#ffd93d;color:#1b1d21;font:600 13px Arial,sans-serif;"
    + "white-space:nowrap;";

  function ready() {
    return card && card.expires > Date.now();
  }

  function refresh() {
    const target = document.querySelector("#\\:ml > td:nth-of-type(1)");
    if (!target) {
      button.remove();
      return;
    }
    if (target.lastChild !== button) target.append(button);
    button.disabled = !ready();
    button.style.opacity = ready() ? "1" : ".55";
    button.style.cursor = ready() ? "pointer" : "default";
    button.title = ready() ? "Open Maps contributions for " + card.email : "Hover over a Gmail contact first";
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
    if (!ready()) return;
    window.open("https://www.google.com/maps/contrib/" + card.id + "/reviews", "_blank", "noopener,noreferrer");
  });

  chrome.runtime.onMessage.addListener((message) => {
    if (message?.type !== "gmail-maps-go-hovercard" || !/^\d{21}$/.test(message.id)) return;
    card = { id: message.id, email: message.email, expires: Date.now() + lifetime };
    clearTimeout(expiration);
    expiration = setTimeout(schedule, lifetime);
    schedule();
  });
  new MutationObserver(schedule).observe(document.body, { childList: true, subtree: true });
  schedule();
})();
