(() => {
  const grid = document.getElementById('gallery-grid');
  const sortButtons = [...document.querySelectorAll('[data-gallery-order]')];
  const buttons = [...document.querySelectorAll('[data-gallery-view]')];
  const collator = new Intl.Collator('fr', { sensitivity: 'base', numeric: true });
  const initial = Verbo.settings();
  let view = ['hierarchy', 'masonry'].includes(initial.galleryView) ? 'masonry' : 'grid';
  let order = ['artist-asc', 'artist-desc'].includes(initial.galleryOrder) ? 'artist-asc' : 'level';

  const { activeAccount, progress } = Verbo.syncStorage;
  const recorded = progress(activeAccount());
  const items = Verbo.allCatalog.flatMap(({ word: verb, level }, verbIndex) => {
    const cards = recorded[verb] || {};
    const unlocked = Verbo.tenseIds.filter(id => cards[id]?.unlocked);
    if (unlocked.length === Verbo.tenseIds.length) unlocked.push('bonus');
    return unlocked.map(tenseId => {
      const index = [...Verbo.tenseIds, 'bonus'].indexOf(tenseId);
      const bonus = tenseId === 'bonus';
      return { verb, level, verbIndex, index, tenseId, bonus, unlocked: true,
        tense: bonus ? 'Бонусная картина' : Verbo.names[index], image: window.VerboArt[index % 6] };
    });
  });
  let artworkReady = !items.length;


  document.querySelectorAll('[data-verbo-art-count]').forEach(label => {
    label.textContent = items.length + ' ОТКРЫТО';
  });

  function element(tag, text, className) {
    const el = document.createElement(tag);
    if (text) el.textContent = text;
    if (className) el.className = className;
    return el;
  }

  function artworkCard(item, byArtist) {
    const card = element('article', '', 'relative overflow-hidden flex flex-col justify-end verbo-arch-card verbo-art-card bg-light-primary-container text-light-on-primary verbo-sized-card');
    card.dataset.componentId = 'card-action';
    card.dataset.componentType = 'card';
    card.dataset.componentVariant = 'action';
    const img = element('img', '', 'absolute inset-0 w-full h-full object-cover');
    img.src = item.image;
    img.alt = item.verb + ' — ' + item.tense;
    const footer = element('div', '', 'relative z-10 p-gutter-md verbo-art-footer bg-light-primary-container flex flex-col gap-gutter-xs');
    const status = element('span', item.bonus ? 'БОНУС · ОТКРЫТО' : item.level + ' · ОТКРЫТО', 'font-mono text-mono-sm');
    status.dataset.designTextToken = 'mono-sm';
    const title = element('h2', item.verb, 'font-display text-headline-md');
    title.dataset.designTextToken = 'headline-md';
    const tense = element('span', item.tense, 'font-label text-label-sm');
    tense.dataset.designTextToken = 'label-sm';
    footer.append(status, title, tense);
    if (byArtist) {
      const name = element('span', artistOf(item) || 'Автор не указан', 'font-label text-label-sm');
      name.dataset.designTextToken = 'label-sm';
      footer.appendChild(name);
    }
    card.append(img, footer);
    window.VerboApplyPoster(card, item);
    if (view === 'masonry') {
      img.loading = 'lazy';
      const frame = img.parentElement;
      const fit = () => {
        if (img.naturalWidth && img.naturalHeight) {
          frame.style.aspectRatio = img.naturalWidth + ' / ' + img.naturalHeight;
        }
      };
      img.addEventListener('load', fit);
      if (img.complete) fit();
    }
    return card;
  }

  const artistOf = item => item.poster?.artist?.trim() || '';
  const levelName = item => window.VerboMuseumFor(item.verb)?.movement || item.level;
  function byLevel(a, b) {
    return collator.compare(a.level, b.level) || a.verbIndex - b.verbIndex || a.index - b.index;
  }
  function byArtistOrder(a, b) {
    const artistA = artistOf(a);
    const artistB = artistOf(b);
    if (!artistA || !artistB) return Number(!artistA) - Number(!artistB) || byLevel(a, b);
    return collator.compare(artistA, artistB) || byLevel(a, b);
  }

  function levelHeading(item) {
    const heading = element('div', '', 'verbo-gallery-level');
    const verbs = Verbo.catalog.filter(verb => verb.level === item.level);
    const completed = verbs.filter(({ word }) => Verbo.tenseIds.every(id => recorded[word]?.[id]?.unlocked)).length;
    heading.append(element('h2', levelName(item), 'font-display text-headline-lg'),
      element('p', 'Уровень ' + item.level, 'font-label text-label-sm'),
      element('p', completed + ' / ' + verbs.length + ' глаголов полностью открыто', 'font-label text-label-sm'));
    return heading;
  }

  function renderScenes(sorted, byArtist) {
    let index = 0;
    let rowIndex = 0;
    let level = '';
    while (index < sorted.length) {
      const first = sorted[index];
      if (!byArtist && first.level !== level) {
        level = first.level;
        grid.appendChild(levelHeading(first));
      }
      const target = rowIndex % 2 === 0 ? 3 : 2;
      const row = [];
      while (index < sorted.length && row.length < target &&
             (byArtist || sorted[index].level === level)) {
        row.push(sorted[index++]);
      }
      const scene = element('div', '', 'verbo-gallery-scene');
      scene.dataset.count = String(row.length);
      scene.append(...row.map(item => artworkCard(item, byArtist)));
      grid.appendChild(scene);
      rowIndex++;
    }
  }

  function render() {
    grid.replaceChildren();
    grid.dataset.layout = view;
    buttons.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.galleryView === view)));
    for (const button of sortButtons) {
      button.setAttribute('aria-pressed', String(button.dataset.galleryOrder === order));
      button.disabled = button.dataset.galleryOrder === 'artist-asc' && (!artworkReady || !items.length);
    }
    if (!items.length) {
      grid.textContent = 'Пока нет открытых картин. Выполните упражнение, чтобы пополнить коллекцию.';
      return;
    }
    const byArtist = artworkReady && order === 'artist-asc';
    const sorted = [...items].sort(byArtist ? byArtistOrder : byLevel);
    if (view === 'masonry') {
      renderScenes(sorted, byArtist);
      return;
    }
    let level = '';
    for (const item of sorted) {
      if (!byArtist && item.level !== level) {
        level = item.level;
        grid.appendChild(levelHeading(item));
      }
      grid.appendChild(artworkCard(item, byArtist));
    }
  }

  buttons.forEach(button => button.addEventListener('click', () => {
    if (view === button.dataset.galleryView) return;
    view = button.dataset.galleryView;

    Verbo.setSetting('galleryView', view);
    render();
  }));
  sortButtons.forEach(button => button.addEventListener('click', () => {
    if (order === button.dataset.galleryOrder) return;
    order = button.dataset.galleryOrder;
    Verbo.setSetting('galleryOrder', order);
    render();
  }));
  render();
  if (!artworkReady) window.VerboDecorateGallery(items, () => {
    artworkReady = true;
    render();
  });
})();
