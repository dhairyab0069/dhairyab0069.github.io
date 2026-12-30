// "More" shelves under the Projects grid and the Research list: the rest of the work, in
// sections that start closed. A closed section shows its title, a count and the titles inside,
// so the page stays short; opening one shows small key cards (title, when, one line, tags,
// links). Rendered from the `more` arrays in data/projects.json and data/research.json.

import { play } from './sound.js';

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const keyCard = (c) => `<article class="more-card">
  <h4 class="more-title">${esc(c.title)}</h4>
  ${c.when ? `<p class="more-when">${esc(c.when)}</p>` : ''}
  <p class="more-line">${esc(c.line)}</p>
  ${c.tags?.length ? `<div class="chips">${c.tags.map((t) => `<span class="chip">${esc(t)}</span>`).join('')}</div>` : ''}
  ${c.links?.length ? `<div class="more-links">${c.links.map((l) => `<a href="${esc(l.href)}" target="_blank" rel="noopener">${esc(l.label)} ↗</a>`).join('')}</div>` : ''}
</article>`;

const section = (s) => `<details class="more-sec">
  <summary>
    <span class="more-sec-h">${esc(s.title)}</span><span class="more-count">${s.items.length}</span>
    <span class="more-peek">${s.items.map((c) => esc(c.title)).join(' · ')}</span>
  </summary>
  ${s.note ? `<p class="more-note">${esc(s.note)}</p>` : ''}
  <div class="more-grid">${s.items.map(keyCard).join('')}</div>
</details>`;

export function renderMore(sections, heading) {
  if (!sections?.length) return '';
  const n = sections.reduce((a, s) => a + s.items.length, 0);
  return `<h3 class="more-head">${esc(heading)} <span>${n} more, in ${sections.length} sections</span></h3>${sections.map(section).join('')}`;
}

async function fill(url, anchor, heading) {
  if (!anchor) return;
  try {
    const res = await fetch(url, { cache: 'no-cache' });
    if (!res.ok) return;
    const html = renderMore((await res.json()).more, heading);
    if (!html) return;
    const box = document.createElement('section');
    box.className = 'more-shelf';
    box.setAttribute('aria-label', heading);
    box.innerHTML = html;
    anchor.after(box);
    box.querySelectorAll('details').forEach((d) => d.addEventListener('toggle', () => play?.(d.open ? 'open' : 'close')));
  } catch { /* the shelf is optional */ }
}

export function initMore() {
  fill('./data/projects.json', document.getElementById('projects-empty'), 'More projects');
  fill('./data/research.json', document.getElementById('research-list'), 'More research');
}
