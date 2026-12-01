window.addEventListener('message', event => {
  if (event.source !== window || event.origin !== location.origin
      || event.data?.type !== 'gmail-maps-go-hovercard') return
  chrome.runtime.sendMessage(event.data).catch(() => {})
})
