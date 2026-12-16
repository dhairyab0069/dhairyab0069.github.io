// Research: selected research work, rendered from data/research.json.
// The static list in index.html stays in place if the fetch fails.

const DATA_URL = './data/research.json';
const list = document.getElementById('research-list');

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

function renderCard(r, i) {
  const meta = [r.where, r.when].filter(Boolean).map(esc).join(' · ');
  const badges = [
    r.status && `<span class="rs-status rs-status--${esc(r.status.tone)}">${esc(r.status.label)}</span>`,
    r.role && `<span class="pub-badge">${esc(r.role)}</span>`,
  ].filter(Boolean).join('');
  const stats = (r.stats || [])
    .map(([v, l]) => `<div class="rs-stat"><b>${esc(v)}</b><span>${esc(l)}</span></div>`).join('');
  const tags = (r.tags || []).map(t => `<span class="chip">${esc(t)}</span>`).join('');
  const links = Object.entries(r.links || {})
    .map(([label, href]) => `<a class="run-btn" href="${esc(href)}" target="_blank" rel="noopener">${esc(label)} ↗</a>`).join('');
  return `<article class="rs-card${r.status?.tone === 'building' && !r.stats?.length ? ' rs-card--quiet' : ''}" id="research-${esc(r.id)}" style="--rs-hue:${Number(r.hue) || 200}">
    <span class="rs-num" aria-hidden="true">${String(i + 1).padStart(2, '0')}</span>
    <div class="pub-badges">${badges}</div>
    <h3 class="rs-title">${esc(r.title)}</h3>
    ${r.subtitle ? `<p class="rs-sub">${esc(r.subtitle)}</p>` : ''}
    <p class="pub-meta">${meta}</p>
    <p class="pub-summary">${esc(r.summary)}</p>
    ${stats ? `<div class="rs-stats">${stats}</div>` : ''}
    ${tags ? `<div class="chips">${tags}</div>` : ''}
    ${links ? `<div class="pub-actions">${links}</div>` : ''}
  </article>`;
}

export async function initResearch() {
  if (!list) return;
  try {
    const res = await fetch(DATA_URL, { cache: 'no-cache' });
    if (!res.ok) throw new Error(res.status);
    const items = (await res.json()).research || [];
    if (items.length) list.innerHTML = items.map(renderCard).join('');
  } catch {
    // keep the static fallback markup in index.html
  }
}
