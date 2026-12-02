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
  let nextPosition = 0;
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

  const resizeObserver = new ResizeObserver(schedule);

  function detachCheck(control) {
    if (!control.check) return;
    control.check.classList.remove("toolbelt-profile-copy-anchor");
    control.check.style.removeProperty("--toolbelt-profile-position");
    resizeObserver.unobserve(control.check);
    resizeObserver.unobserve(control.status);
  }

  function removeControl(anchor) {
    const control = controls.get(anchor);
    detachCheck(control);
    resizeObserver.unobserve(anchor);
    control.button.remove();
    controls.delete(anchor);
  }

  function setCopyFeedback(button, state, label) {
    button.querySelector("path").setAttribute("d", feedbackIcons[state]);
    button.setAttribute("aria-label", label);
    button.title = label;
  }

  function showControl(anchor, check, url) {
    let control = controls.get(anchor);
    if (!control) {
      const position = "--toolbelt-profile-copy-" + ++nextPosition;
      const button = document.createElement("button");
      button.type = "button";
      button.className = "toolbelt-profile-copy";
      button.innerHTML = '<svg viewBox="0 0 16 16" width="12" height="12" aria-hidden="true">'
        + '<path fill="none" stroke="currentColor" stroke-width="1.35" stroke-linecap="round" stroke-linejoin="round"/></svg>';
      setCopyFeedback(button, "idle", "Copy profile URL");
      button.style.setProperty("position-anchor", position);
      control = { position, button, url, feedback: 0 };
      controls.set(anchor, control);
      resizeObserver.observe(anchor);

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
    if (control.check !== check) {
      detachCheck(control);
      control.check = check;
      control.status = check.parentElement;
      check.classList.add("toolbelt-profile-copy-anchor");
      check.style.setProperty("--toolbelt-profile-position", control.position);
      resizeObserver.observe(check);
      resizeObserver.observe(control.status);
    }
    if (anchor.nextElementSibling !== control.button) anchor.after(control.button);

    const nextStatus = check.nextElementSibling;
    const rightEdge = (nextStatus || anchor).getBoundingClientRect();
    const rightLimit = nextStatus ? rightEdge.left : rightEdge.right;
    const space = rightLimit - check.getBoundingClientRect().right;
    control.button.dataset.side = space >= control.button.offsetWidth ? "right" : "left";
  }

  function refresh() {
    scheduled = false;
    const currentCase = /^\/webform\/([^/]+)(?:\/|$)/.exec(location.pathname)?.[1];
    if (currentCase !== caseId) {
      results.clear();
      caseId = currentCase;
    }
    const shown = new Set();
    const urlCounts = new Map();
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
        const check = anchor.querySelector(":scope > div > div:nth-of-type(2) > div:nth-of-type(1)");
        if (!check) continue;
        const path = anchor.pathname.replace(/\/$/, "");
        const cached = results.get(path);
        if (cached?.url) {
          showControl(anchor, check, cached.url);
          shown.add(anchor);
          urlCounts.set(cached.url, (urlCounts.get(cached.url) ?? 0) + 1);
        } else if (!cached && inFlight < 4) {
          void readNetwork(path);
        }
      }
    }

    for (const [anchor, control] of controls) {
      if (!shown.has(anchor)) {
        removeControl(anchor);
        continue;
      }

      const duplicate = urlCounts.get(control.url) > 1;
      control.button.toggleAttribute("data-duplicate", duplicate);
      if (duplicate) {
        control.button.setAttribute("aria-description", "This profile URL also appears in another row.");
      } else {
        control.button.removeAttribute("aria-description");
      }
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
