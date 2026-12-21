'use strict';
const catalogue = {
  duty: ['On duty', 'Live crew and recent results'],
  city: ['Cityscape', 'A skyline for each project'],
  water: ['Deep Water', 'Drift with the jellyfish'],
  race: ['Monaco', 'Follow the field on Team Radio'],
  cats: ['Cat Alley', 'Meet the neighbourhood cats'],
  bulletin: ['The Evening Bulletin', 'Your day in projects and decisions'],
  recap: ['While You Were Away', 'Replay the latest highlights'],
  observatory: ['The Observatory', 'See when work peaked and why'],
  airport: ['Air Traffic Control', 'Watch departures and landings'],
};
const editions = {};
let currentEdition, galleryIndex;
const gallery = document.getElementById('gallery');
const cards = document.getElementById('cards');
document.getElementById('dashboards').onclick = openGallery;
gallery.oncancel = (e) => {
  e.preventDefault();
  gallery.close();
};
function openGallery() {
  if (gallery.open) return;
  const last = view === 'multi' ? localStorage.getItem('lastScene') : view;
  galleryIndex = Math.max(0, views.indexOf(last));
  cards.replaceChildren(
    ...views.map((name, i) => {
      const [title, subtitle] = catalogue[name];
      const card = element('button', '');
      const thumb = element('div', '');
      thumb.style.backgroundImage =
        'url(previews/' + (name === 'cats' && christmas ? 'winter' : name) + '.png)';
      if (dashboard && view === name) thumb.append(element('span', 'Current'));
      card.append(
        thumb,
        element('strong', title),
        element(
          'small',
          name === 'cats' ? (christmas ? 'Christmas' : 'Classic') + ' · ' + subtitle : subtitle,
        ),
      );
      card.onclick = () => selectDashboard(name);
      card.onfocus = () => {
        galleryIndex = i;
      };
      return card;
    }),
  );
  keyGuide('galleryKeys', ['Arrows', 'Browse'], ['OK', 'Open'], ['Back', 'Cancel', () => gallery.close()]);
  const index = galleryIndex;
  gallery.showModal();
  cards.children[index].focus();
}
function galleryKey(k, repeat) {
  if ([461, 27, 404].includes(k)) {
    if (!repeat) gallery.close();
    return;
  }
  if (k === 13) {
    if (!repeat) cards.children[galleryIndex].click();
    return;
  }
  const next = galleryIndex + ({ 37: -1, 39: 1, 38: -3, 40: 3 }[k] || 0);
  cards.children[Math.min(views.length - 1, Math.max(0, next))].focus();
}
function selectDashboard(name) {
  gallery.close();
  if (peek.open && peek.dataset.mode === 'follow') {
    sceneId = dutyId = selected;
    target = threads.find((t) => t.id === selected);
    const grid = view === 'multi';
    changeView(name);
    if (grid && peek.open) setReaderMode('follow');
  } else {
    if (peek.open) closePeek();
    changeView(name);
  }
}
