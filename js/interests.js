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
  Cooking: [
    ["Birria Tacos", 'birria-tacos', ["Missvain", 'CC BY 4.0', 'https://commons.wikimedia.org/wiki/File:Quesabirria_at_Taqueria_La_Hacienda,_Sonoma,_California_-_Sarah_Stierch.jpg']],
    ["Mutton Ghee Roast", 'ghee-roast', ["Hasna e", 'CC BY-SA 4.0', 'https://commons.wikimedia.org/wiki/File:Chicken_ghee_roast.jpg']],
    ["Malabar Paratha", 'malabar-paratha', ["Vis M", 'CC BY-SA 4.0', 'https://commons.wikimedia.org/wiki/File:Kerala_Porotta_05.jpg']],
    ["Penne alla Vodka", 'penne-vodka', ["Joseph O'Connell", 'CC BY-SA 2.0', 'https://commons.wikimedia.org/wiki/File:PenneAllaVodka.jpg']],
    ["Kung Pao Chicken", 'kung-pao', ["Steven G. Johnson", 'CC BY-SA 3.0', 'https://commons.wikimedia.org/wiki/File:Kung-pao-shanghai.jpg']],
  ],
  Wrestling: [
    ["John Cena", 'john-cena', ["Gage Skidmore", 'CC BY-SA 3.0', 'https://commons.wikimedia.org/wiki/File:John_Cena_by_Gage_Skidmore.jpg']],
    ["Kenny Omega", 'kenny-omega', ["All Elite Wrestling", 'CC BY-SA 4.0', 'https://commons.wikimedia.org/wiki/File:All_Elite_Wrestling_Executive_Vice_President_-_Kenny_Omega_(headshot).jpg']],
    ["Roman Reigns", 'roman-reigns', ["Diego Serrano", 'CC BY 2.0', 'https://commons.wikimedia.org/wiki/File:Roman_Reigns_RR25_(1)_(headshot).jpg']],
    ["Cody Rhodes", 'cody-rhodes', ["Sgt. Gianna Elle Sulger", 'Public domain', 'https://commons.wikimedia.org/wiki/File:Cody_Rhodes_Fort_Bragg_Army_250_Birthday_Celebration_(headshot).jpg']],
    ["Will Ospreay", 'will-ospreay', ["JJ Williams", 'CC BY 3.0', 'https://commons.wikimedia.org/wiki/File:Will_Ospreay,_AEW_Revolution_2024_(cropped).jpg']],
  ],
};
const TOP5_LABEL = { Anime: 'anime', Gaming: 'games', Cooking: 'dishes to cook', Wrestling: 'wrestlers' };

// Photos reused under a free license are credited by name; covers belong to their publishers.
function credit(list) {
  const photos = list.filter(x => x[2]);
  if (!photos.length) return list.some(x => x[1]) ? 'Cover art belongs to its publishers.' : '';
  return 'Photos from Wikimedia Commons: ' + photos.map(([, , [who, lic, url]]) =>
    `<a href="${url}" target="_blank" rel="noopener">${who}</a> (${lic})`).join(', ') + '.';
}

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
        + list.map(([title, img]) => `<li${img ? '' : ' class="no-img"'}>${img
          ? `<img src="./assets/hobbies/${img}.jpg" alt="" width="160" loading="lazy" decoding="async">`
          : ''}<span>${title}</span></li>`).join('')
        + '</ol><small class="top5-credit">' + credit(list) + '</small>';
    });
    tag.addEventListener('animationend', () => tag.classList.remove('pop'));
  });
}
