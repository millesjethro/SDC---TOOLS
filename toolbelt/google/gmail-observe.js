(() => {
  function isHovercard(url) {
    try {
      const parsed = new URL(url, location.href)
      return parsed.origin === 'https://contacts.google.com'
        && parsed.pathname.endsWith('/SocialPeopleHovercardUi/data/batchexecute')
        && parsed.searchParams.get('rpcids')?.split(',').includes('wiDBGd')
    } catch {
      return false
    }
  }

  function inspect(body) {
    for (const line of body.split('\n')) {
      if (!line.trimStart().startsWith('[[')) continue
      try {
        for (const [kind, rpc, data] of JSON.parse(line)) {
          if (kind !== 'wrb.fr' || rpc !== 'wiDBGd') continue
          const [, fields] = JSON.parse(data)
          const id = fields?.[2]
          const actions = fields?.[7]?.[2]
          const recipients = new Set()
          for (const action of Array.isArray(actions) ? actions : []) {
            const email = action?.[0]?.[1]
            if (typeof email === 'string' && /^[^\s@]+@[^\s@]+$/.test(email)) {
              recipients.add(email.toLowerCase())
            }
          }
          if (recipients.size === 1) {
            window.postMessage({ type: 'gmail-maps-go-hovercard', email: [...recipients][0], id: typeof id === 'string' && /^\d{21}$/.test(id) && id === fields[3] ? id : null }, location.origin)
          }
        }
      } catch {
        // Ignore incomplete chunks and unrelated response records.
      }
    }
  }

  const fetch = window.fetch
  window.fetch = function (...args) {
    const pending = Reflect.apply(fetch, this, args)
    pending.then(response => {
      if (response.ok && isHovercard(response.url)) {
        return response.clone().text().then(inspect)
      }
    }).catch(() => {})
    return pending
  }

  const send = XMLHttpRequest.prototype.send
  XMLHttpRequest.prototype.send = function (...args) {
    this.addEventListener('load', () => {
      if (this.status >= 200 && this.status < 300 && isHovercard(this.responseURL)
          && (!this.responseType || this.responseType === 'text')) {
        inspect(this.responseText)
      }
    }, { once: true })
    return Reflect.apply(send, this, args)
  }
})()
