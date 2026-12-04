(() => {
  const records = new Map();
  let visible = true, scheduled = false;
  const cls = 'maps-exact-review-date';
  const styleId = 'maps-exact-review-date-style';
  const normalize = s => String(s || '').replace(/\s+/g,' ').trim().toLowerCase();
  const dateFormat = new Intl.DateTimeFormat('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
  const format = timestamp => dateFormat.format(timestamp / 1000);

  function ensureStyles() {
    if (document.getElementById(styleId)) return;
    const style = document.createElement('style');
    style.id = styleId;
    style.textContent = `
      .${cls} {
        display: inline-flex;
        align-items: center;
        gap: 8px;
        margin-left: 8px;
        vertical-align: middle;
        white-space: nowrap;
      }
      .${cls}__dot {
        font-size: 14px;
        line-height: 1;
        opacity: .65;
      }
      .${cls}__pill {
        position: relative;
        display: inline-flex;
        align-items: center;
        min-height: 24px;
        padding: 4px 10px;
        border-radius: 999px;
        border: 1px solid rgba(255,255,255,.30);
        background: linear-gradient(180deg, rgba(255,255,255,.34), rgba(255,255,255,.14));
        box-shadow:
          inset 0 1px 0 rgba(255,255,255,.38),
          inset 0 -1px 0 rgba(255,255,255,.08),
          0 8px 18px rgba(0,0,0,.12),
          0 2px 4px rgba(0,0,0,.08);
        backdrop-filter: blur(10px) saturate(140%);
        -webkit-backdrop-filter: blur(10px) saturate(140%);
        color: inherit;
        font: inherit;
        font-size: 12px;
        font-weight: 600;
        letter-spacing: .1px;
        overflow: hidden;
        white-space: pre-line;
      }
      .${cls}__pill::before {
        content: '';
        position: absolute;
        left: 1px;
        right: 1px;
        top: 1px;
        height: 48%;
        border-radius: 999px;
        background: linear-gradient(180deg, rgba(255,255,255,.55), rgba(255,255,255,0));
        pointer-events: none;
      }
    `;
    document.documentElement.appendChild(style);
  }

  function match(header) {
    const candidates = [...records.values()];
    const card = header.closest('[data-review-id], [data-reviewid], .jftiEf');
    const id = card?.getAttribute('data-review-id') || card?.getAttribute('data-reviewid');
    if (id && records.has(id)) return records.get(id);
    let scope = card || header;
    for (let i = 0; scope && i < 5; i++, scope = scope.parentElement) {
      if (scope.querySelectorAll('div.DU9Pgb').length > 1) break;
      const links = [...scope.querySelectorAll('a[href*="/maps/contrib/"]')];
      const byContributor = candidates.filter(r => links.some(a => a.href.includes('/maps/contrib/' + r.contributor)));
      const byName = candidates.filter(r => normalize(scope.textContent).includes(normalize(r.author)));
      const possible = byContributor.length ? byContributor : byName;
      if (possible.length === 1) return possible[0];
      if (possible.length > 1) {
        const exact = possible.filter(r => r.text && normalize(scope.textContent).includes(normalize(r.text)));
        if (exact.length === 1) return exact[0];
      }
      if (card) break;
    }
    return null;
  }

  function createLabel() {
    const label = document.createElement('span');
    label.className = cls;
    label.innerHTML = `<span class="${cls}__dot">•</span><span class="${cls}__pill"></span>`;
    return label;
  }

  function render() {
    scheduled = false;
    ensureStyles();
    for (const header of document.querySelectorAll('div.DU9Pgb')) {
      let label = header.querySelector(`:scope > .${cls}`);
      const review = visible ? match(header) : null;
      if (!review) {
        label?.remove();
        continue;
      }
      if (!label) {
        label = createLabel();
        header.appendChild(label);
      }
      const dates = [`Created: ${format(review.timestamp)}`];
      if (review.editedAt) dates.push(`Edited: ${format(review.editedAt)}`);
      if (review.responseAt) dates.push(`Response: ${format(review.responseAt)}`);
      const text = dates.join('\n');
      const pill = label.querySelector(`.${cls}__pill`);
      if (pill.textContent !== text) pill.textContent = text;
      label.title = text;
    }
    document.querySelectorAll('.' + cls).forEach(el => {
      if (!el.parentElement?.matches('div.DU9Pgb')) el.remove();
    });
  }

  function schedule() {
    if (!scheduled) {
      scheduled = true;
      requestAnimationFrame(render);
    }
  }

  window.addEventListener('message', event => {
    if (event.source !== window || event.origin !== location.origin || event.data?.type !== 'MAPS_REVIEW_DATE_RESPONSE' || typeof event.data.body !== 'string') return;
    try {
      for (const r of parseMapsReviewDates(event.data.body)) records.set(r.id, r);
      schedule();
    } catch {}
  });

  chrome.storage.local.get({toolbeltMapsReviewDates:true}, v => {
    visible = v.toolbeltMapsReviewDates !== false;
    schedule();
  });

  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === 'local' && changes.toolbeltMapsReviewDates) {
      visible = changes.toolbeltMapsReviewDates.newValue !== false;
      schedule();
    }
  });

  new MutationObserver(schedule).observe(document, {childList:true, subtree:true, characterData:true});
})();
