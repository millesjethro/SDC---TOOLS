chrome.runtime.onMessage.addListener((message, sender) => {
  if (message?.type !== 'gmail-maps-go-hovercard' || sender.tab?.id == null
      || !['https://mail.google.com', 'https://contacts.google.com'].includes(sender.origin)
      || typeof message.id !== 'string' || !/^\d{21}$/.test(message.id)
      || typeof message.email !== 'string' || !/^[^\s@]+@[^\s@]+$/.test(message.email)) return
  chrome.tabs.sendMessage(sender.tab.id, message, { frameId: 0 }).catch(() => {})
})
