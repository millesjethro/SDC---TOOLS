(() => {
  const profileSection = "#profile_link > div:nth-of-type(2)";
  const networkRoute = /^\/webform\/([^/]+)\/networks\/([^/]+)\/?$/;
  const results = new Map();
  const controls = new Map();
  let caseId;
  let inFlight = 0;
  let nextSlot = 0;
  let scheduled = false;

  function profileUrl(root, pageUrl) {
    const href = root.querySelector(profileSection + " > a[href]")?.getAttribute("href")?.trim();
    if (!href || href.startsWith("#")) return null;
    try {
      const url = new URL(href, pageUrl);
      return /^https?:$/.test(url.protocol) ? url.href : null;
    } catch {
      return null;
    }
  }

  async function readNetwork(path) {
    inFlight++;
    const result = { url: null };
    results.set(path, result);
    try {
      const response = await fetch(path, {
        credentials: "same-origin",
        signal: AbortSignal.timeout(10000),
      });
      if (response.ok && new URL(response.url).origin === location.origin) {
        const page = new DOMParser().parseFromString(await response.text(), "text/html");
        result.url = profileUrl(page, response.url);
      }
    } catch {
      // A failed read leaves the row without a button.
    } finally {
      inFlight--;
      schedule();
    }
  }

  function removeControl(anchor) {
    const control = controls.get(anchor);
    control.button.remove();
    control.slot.remove();
    controls.delete(anchor);
  }

  function showControl(anchor, second, url) {
    let control = controls.get(anchor);
    if (!control) {
      const slot = document.createElement("span");
      slot.className = "toolbelt-profile-copy-slot";
      slot.setAttribute("aria-hidden", "true");
      const position = "--toolbelt-profile-copy-" + ++nextSlot;
      slot.style.setProperty("anchor-name", position);

      const button = document.createElement("button");
      button.type = "button";
      button.className = "toolbelt-profile-copy";
      button.textContent = "Copy";
      button.setAttribute("aria-label", "Copy profile URL");
      button.style.setProperty("position-anchor", position);
      control = { slot, button, url, feedback: 0 };
      controls.set(anchor, control);

      button.addEventListener("click", async (event) => {
        event.stopPropagation();
        const feedback = ++control.feedback;
        let label;
        try {
          await navigator.clipboard.writeText(control.url);
          label = "Copied";
        } catch {
          label = "Retry";
        }
        if (feedback !== control.feedback) return;
        button.textContent = label;
        button.setAttribute("aria-label", label === "Copied" ? "Profile URL copied" : "Copy failed. Try again.");
        setTimeout(() => {
          if (feedback !== control.feedback) return;
          button.textContent = "Copy";
          button.setAttribute("aria-label", "Copy profile URL");
        }, 1400);
      });
    }
    control.url = url;
    if (second.previousElementSibling !== control.slot) second.before(control.slot);
    if (anchor.nextElementSibling !== control.button) anchor.after(control.button);
  }

  function refresh() {
    scheduled = false;
    const currentCase = /^\/webform\/([^/]+)(?:\/|$)/.exec(location.pathname)?.[1];
    if (currentCase !== caseId) {
      results.clear();
      caseId = currentCase;
    }
    const shown = new Set();
    const currentNetwork = networkRoute.exec(location.pathname);
    const currentPath = currentNetwork && location.pathname.replace(/\/$/, "");
    const hasLiveProfile = currentPath && document.querySelector(profileSection);
    if (hasLiveProfile) {
      results.set(currentPath, { url: profileUrl(document, location.href) });
    }

    if (currentCase) {
      for (const anchor of document.querySelectorAll('[id^="category"] > ul > li > a[href]')) {
        if (!/^category\d+$/.test(anchor.parentElement.parentElement.parentElement.id)) continue;
        const network = anchor.origin === location.origin && networkRoute.exec(anchor.pathname);
        if (!network || network[1] !== currentCase) continue;
        const second = anchor.querySelector(":scope > div > div:nth-of-type(2)");
        if (!second) continue;
        const path = anchor.pathname.replace(/\/$/, "");
        const cached = results.get(path);
        if (cached?.url) {
          showControl(anchor, second, cached.url);
          shown.add(anchor);
        } else if (!cached && inFlight < 4) {
          void readNetwork(path);
        }
      }
    }

    for (const anchor of controls.keys()) {
      if (!shown.has(anchor)) removeControl(anchor);
    }
  }

  function schedule() {
    if (scheduled) return;
    scheduled = true;
    requestAnimationFrame(refresh);
  }

  new MutationObserver(schedule).observe(document.body, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ["href", "id"],
  });
  window.addEventListener("popstate", schedule);
  schedule();
})();
