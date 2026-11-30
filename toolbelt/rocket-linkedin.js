(() => {
  const host = document.createElement("div");
  const root = host.attachShadow({ mode: "closed" });
  const style = document.createElement("style");
  style.textContent = [
    ":host { all: initial; position: fixed; inset: auto auto 20px 20px; z-index: 2147483646; }",
    "button { display: block; border: 0; border-radius: 8px; padding: 10px 14px; cursor: pointer;",
    "  background: #ffd93d; color: #1b1d21; font: 700 13px system-ui, sans-serif;",
    "  box-shadow: 0 4px 12px rgb(0 0 0 / 22%); }",
    "button:hover { background: #ffe676; }",
    "button:focus-visible { outline: 2px solid #1b1d21; outline-offset: -4px; }",
    "button:disabled { cursor: wait; opacity: .8; }",
    "p { margin: 8px 0 0; padding: 8px 12px; border-radius: 6px; background: #232629;",
    "  color: #eceeef; font: 13px system-ui, sans-serif; }",
    "p:empty { display: none; }",
  ].join("\n");

  const button = document.createElement("button");
  button.type = "button";
  button.textContent = "Search Profiles";
  const status = document.createElement("p");
  status.setAttribute("role", "status");
  root.append(style, button, status);

  function syncButton() {
    const onProfile = /^\/in\/[^/]+/.test(location.pathname);
    if (onProfile && !host.isConnected) {
      document.body.append(host);
    } else if (!onProfile && host.isConnected) {
      host.remove();
      status.textContent = "";
    }
  }

  button.addEventListener("click", async () => {
    if (!/^\/in\/[^/]+/.test(location.pathname)) return;
    button.disabled = true;
    status.textContent = "";
    try {
      const response = await chrome.runtime.sendMessage({ action: "rocketSearchLinkedIn", pageUrl: location.href });
      if (!response?.ok) throw new Error(response?.error || "Could not open profile search.");
      status.textContent = response.warning || "";
    } catch (error) {
      status.textContent = error.message || "Could not open profile search.";
    } finally {
      button.disabled = false;
    }
  });

  new MutationObserver(syncButton).observe(document.body, { childList: true, subtree: true });
  window.addEventListener("popstate", syncButton);
  syncButton();
})();
