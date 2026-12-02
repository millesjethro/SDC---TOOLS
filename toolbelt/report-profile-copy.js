(() => {
  const profileSection = "#profile_link > div:nth-of-type(2)";
  const networkRoute = /^\/webform\/([^/]+)\/networks\/([^/]+)\/?$/;
  const feedbackIcons = {
    idle: "M6 5V3h7v8h-2 M3 6h7v7H3z",
    copied: "m3.5 8 3 3 6-6",
    retry: "M8 4v5 M8 12h.01",
  };
  const results = new Map();
  const controls = new Map();
  let caseId;
  let inFlight = 0;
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
    controls.get(anchor).action.remove();
    controls.delete(anchor);
  }

  function setCopyFeedback(button, state, label) {
    button.querySelector("path").setAttribute("d", feedbackIcons[state]);
    button.setAttribute("aria-label", label);
    button.title = label;
  }

  function showControl(anchor, url) {
    let control = controls.get(anchor);
    if (!control) {
      const action = document.createElement("div");
      action.className = "toolbelt-profile-copy-action";
      const button = document.createElement("button");
      button.type = "button";
      button.className = "toolbelt-profile-copy";
      button.innerHTML = '<svg viewBox="0 0 16 16" width="12" height="12" aria-hidden="true">'
        + '<path fill="none" stroke="currentColor" stroke-width="1.35" stroke-linecap="round" stroke-linejoin="round"/></svg>';
      setCopyFeedback(button, "idle", "Copy profile URL");
      action.append(button);
      control = { action, url, feedback: 0 };
      controls.set(anchor, control);

      button.addEventListener("click", async (event) => {
        event.stopPropagation();
        const feedback = ++control.feedback;
        let copied = false;
        try {
          await navigator.clipboard.writeText(control.url);
          copied = true;
        } catch {
          // Show the retry state if clipboard access fails.
        }
        if (feedback !== control.feedback) return;
        setCopyFeedback(button, copied ? "copied" : "retry", copied ? "Profile URL copied" : "Copy failed. Try again.");
        setTimeout(() => {
          if (feedback !== control.feedback) return;
          setCopyFeedback(button, "idle", "Copy profile URL");
        }, 1400);
      });
    }
    control.url = url;
    const row = anchor.parentElement;
    if (row.lastElementChild !== control.action) row.append(control.action);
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
        const path = anchor.pathname.replace(/\/$/, "");
        const cached = results.get(path);
        if (cached?.url) {
          showControl(anchor, cached.url);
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
