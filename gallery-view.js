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

  function artworkCard(item) {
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
    const title = element('h3', item.verb, 'font-display text-headline-md');
    title.dataset.designTextToken = 'headline-md';
    const tense = element('span', item.tense, 'font-label text-label-sm');
    tense.dataset.designTextToken = 'label-sm';
    footer.append(status, title, tense);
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

  function galleryGroups(sorted, byArtist) {
    const groups = [];
    for (const item of sorted) {
      const key = byArtist ? artistOf(item) : item.level;
      const group = groups.at(-1);
      if (group && group.key === key) group.items.push(item);
      else groups.push({ key, items: [item] });
    }
    return groups;
  }

  function artistHeading(artist) {
    const heading = element('div', '', 'verbo-gallery-level');
    heading.appendChild(element('h2', artist || 'Автор не указан', 'font-display text-headline-lg'));
    return heading;
  }

  function renderGroups(sorted, byArtist) {
    let rowIndex = 0;
    for (const group of galleryGroups(sorted, byArtist)) {
      grid.appendChild(byArtist ? artistHeading(group.key) : levelHeading(group.items[0]));
      const cards = group.items.map(artworkCard);
      if (view === 'grid') {
        for (const card of cards) grid.appendChild(card);
        continue;
      }

      let index = 0;
      while (index < cards.length) {
        const target = rowIndex % 2 === 0 ? 3 : 2;
        const row = cards.slice(index, index + target);
        const scene = element('div', '', 'verbo-gallery-scene');
        scene.dataset.count = String(row.length);
        scene.append(...row);
        grid.appendChild(scene);
        index += row.length;
        rowIndex++;
      }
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
    grid.dataset.order = byArtist ? 'artist' : 'level';
    renderGroups(sorted, byArtist);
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
