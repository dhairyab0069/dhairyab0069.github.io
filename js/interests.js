// Interest and hobby tags on the about panel. An interest tag shows which
// project it shows up in, with a button that opens that entry on the
// journey panel; a hobby tag lights up and shows my top 5 for it.

import { openEntry, entryTitle } from './journey.js';

const SUMMARY = {
  aclab: 'video-language model benchmarking (MotionBlind).',
  cactilab: 'agentic code generation with LLM orchestration.',
  escalion: 'a Rust game engine built from scratch.',
};

// Top 5 per hobby, shown under the hobby tags when one is pressed.
const TOP5 = {
  Anime: [
    ['One Piece', 'one-piece'], ['Hunter x Hunter', 'hunter-x-hunter'],
    ['JoJo’s Bizarre Adventure Part 3: Stardust Crusaders', 'stardust-crusaders'],
    ['Attack on Titan', 'attack-on-titan'], ['Naruto', 'naruto'],
  ],
  Gaming: [
    ['Paper Mario', 'paper-mario'], ['Hollow Knight: Silksong', 'silksong'], ['Super Metroid', 'super-metroid'],
    ['God of War Ragnarök', 'gow-ragnarok'], ['Pokémon Omega Ruby', 'omega-ruby'],
  ],
  Cooking: [],
  Wrestling: [],
};
const TOP5_LABEL = { Anime: 'anime', Gaming: 'games', Cooking: 'dishes to cook', Wrestling: 'wrestlers' };

export function initInterests() {
  const note = document.getElementById('interest-note');
  const interests = document.querySelectorAll('.about-tag[data-related]');

  interests.forEach(tag => tag.addEventListener('click', () => {
    const on = tag.getAttribute('aria-pressed') !== 'true';
    interests.forEach(t => t.setAttribute('aria-pressed', String(on && t === tag)));
    if (!on) {
      note.textContent = 'Pick an interest to see where it shows up in my work.';
      return;
    }
    const key = tag.dataset.related;
    note.innerHTML = `<strong>${tag.textContent}</strong> → ${entryTitle(key)}: ${tag.dataset.detail || SUMMARY[key]}<br>`
      + `<button type="button" class="run-btn" data-open-project="${key}">Open in Journey →</button>`;
  }));

  note.addEventListener('click', e => {
    const btn = e.target.closest('[data-open-project]');
    if (!btn) return;
    location.hash = 'journey';
    // showPanel scrolls to the top; then open the entry and bring it into view.
    setTimeout(() => openEntry(btn.dataset.openProject), 350);
  });

  const hobbyNote = document.getElementById('hobby-note');
  const hobbies = document.querySelectorAll('.about-tag.hobby');
  hobbies.forEach(tag => {
    tag.addEventListener('click', () => {
      const on = tag.getAttribute('aria-pressed') !== 'true';
      hobbies.forEach(t => t.setAttribute('aria-pressed', String(on && t === tag)));
      tag.classList.remove('pop');
      void tag.offsetWidth; // restart the animation on repeat clicks
      tag.classList.add('pop');
      const name = tag.textContent.trim();
      const list = TOP5[name];
      if (!on || !list || !list.length) { hobbyNote.textContent = ''; return; }
      hobbyNote.innerHTML = `<strong>My top 5 ${TOP5_LABEL[name]}</strong><ol class="top5">`
        + list.map(([title, img]) => `<li>${img
          ? `<img src="./assets/hobbies/${img}.jpg" alt="" width="160" loading="lazy" decoding="async">`
          : ''}<span>${title}</span></li>`).join('')
        + '</ol><small class="top5-credit">Cover art belongs to its publishers.</small>';
    });
    tag.addEventListener('animationend', () => tag.classList.remove('pop'));
  });
}
