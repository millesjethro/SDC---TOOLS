chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (sender.tab?.id == null) return;

  if (message?.type === "gmail-maps-read-heading") {
    if (sender.origin !== "https://mail.google.com" || sender.frameId !== 0
      || typeof message.id !== "string" || !/^\d{21}$/.test(message.id)) return;
    readMapsHeading(message.id, sender.tab.windowId)
      .then((heading) => sendResponse({ heading }))
      .catch(() => sendResponse({ heading: "" }));
    return true;
  }

  if (message?.type !== "gmail-maps-go-hovercard"
    || !["https://mail.google.com", "https://contacts.google.com"].includes(sender.origin)
    || (message.id !== null && (typeof message.id !== "string" || !/^\d{21}$/.test(message.id)))
    || typeof message.email !== "string" || !/^[^\s@]+@[^\s@]+$/.test(message.email)) return;
  chrome.tabs.sendMessage(sender.tab.id, message, { frameId: 0 }).catch(() => {});
});

async function readMapsHeading(id, windowId) {
  const url = "https://www.google.com/maps/contrib/" + id + "/reviews";
  const tab = await chrome.tabs.create({ url, active: false, windowId });
  try {
    for (let attempt = 0; attempt < 16; attempt++) {
      await new Promise((resolve) => setTimeout(resolve, 500));
      try {
        const [injection] = await chrome.scripting.executeScript({
          target: { tabId: tab.id },
          injectImmediately: true,
          args: [id],
          func: (id) => {
            if (location.origin !== "https://www.google.com"
              || !location.pathname.startsWith("/maps/contrib/" + id + "/")) return "";
            const heading = document.querySelector('div[aria-label="Your contributions"] > div:nth-of-type(1) > div');
            return heading?.innerText?.trim().slice(0, 400) || "";
          },
        });
        if (injection?.result) return injection.result;
      } catch {
        // The page may still be loading or require sign-in.
      }
    }
    return "";
  } finally {
    await chrome.tabs.remove(tab.id).catch(() => {});
  }
}
