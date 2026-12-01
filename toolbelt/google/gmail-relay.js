chrome.runtime.onMessage.addListener((message, sender) => {
  if (sender.tab?.id == null) return;

  if (message?.type !== "gmail-maps-go-hovercard"
    || !["https://mail.google.com", "https://contacts.google.com"].includes(sender.origin)
    || (message.id !== null && (typeof message.id !== "string" || !/^\d{21}$/.test(message.id)))
    || typeof message.email !== "string" || !/^[^\s@]+@[^\s@]+$/.test(message.email)) return;
  chrome.tabs.sendMessage(sender.tab.id, message, { frameId: 0 }).catch(() => {});
});
