(() => {
  const grid = document.getElementById('gallery-grid');
  const select = document.getElementById('gallery-order');
  const buttons = [...document.querySelectorAll('[data-gallery-view]')];
  const collator = new Intl.Collator('fr', { sensitivity: 'base', numeric: true });
  const artistOrders = ['artist-asc', 'artist-desc'];
  const initial = Verbo.settings();
  let view = ['hierarchy', 'masonry'].includes(initial.galleryView) ? 'masonry' : 'grid';
  let order = artistOrders.includes(initial.galleryOrder) ? initial.galleryOrder : 'level';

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
  const wideCardInterval = grid.dataset.cardLayout === 'desktop' ? 6 : 4;
  const masonryObserver = new ResizeObserver(positionMasonry);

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
    return collator.compare(artistA, artistB) * (order === 'artist-desc' ? -1 : 1) || byLevel(a, b);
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

  function positionMasonry() {
    const style = getComputedStyle(grid);
    const columns = Number(style.getPropertyValue('--verbo-card-columns'));
    const gap = parseFloat(style.columnGap);
    const bottoms = Array(columns).fill(0);
    let previousTop = 0;
    let previousColumn = -1;

    const cards = [...grid.children].map(element => ({
      element,
      height: Math.ceil(element.getBoundingClientRect().height),
      span: element.matches('article') ? Math.min(element.hasAttribute('data-masonry-wide') ? 2 : 1, columns) : columns
    }));

    for (const { element, height, span } of cards) {
      let top = Infinity;
      let column = 0;
      for (let start = 0; start <= columns - span; start++) {
        const earliest = start <= previousColumn ? previousTop + 1 : previousTop;
        const available = Math.max(earliest, ...bottoms.slice(start, start + span));
        if (available < top) {
          top = available;
          column = start;
        }
      }

      element.style.setProperty('--gallery-card-top', top + 'px');
      element.style.setProperty('--gallery-card-column', column);
      bottoms.fill(top + height + gap, column, column + span);
      previousTop = top;
      previousColumn = column;
    }
    grid.style.height = Math.max(0, ...bottoms) - gap + 'px';
  }

  function render() {
    masonryObserver.disconnect();
    grid.style.removeProperty('height');
    grid.replaceChildren();
    grid.dataset.layout = view;
    buttons.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.galleryView === view)));
    select.value = order;
    select.disabled = !artworkReady || !items.length;
    if (!items.length) {
      grid.textContent = 'Пока нет открытых картин. Выполните упражнение, чтобы пополнить коллекцию.';
      return;
    }
    const byArtist = artworkReady && artistOrders.includes(order);
    const sorted = [...items].sort(byArtist ? byArtistOrder : byLevel);
    let level = '';
    let cardIndex = 0;
    for (const item of sorted) {
      if (!byArtist && item.level !== level) {
        level = item.level;
        cardIndex = 0;
        grid.appendChild(levelHeading(item));
      }
      const card = artworkCard(item, byArtist);
      if (view === 'masonry' && cardIndex % wideCardInterval === 0) card.dataset.masonryWide = '';
      grid.appendChild(card);
      cardIndex++;
    }
    if (view === 'masonry') {
      positionMasonry();
      for (const child of grid.children) masonryObserver.observe(child);
    }
  }

  buttons.forEach(button => button.addEventListener('click', () => {
    if (view === button.dataset.galleryView) return;
    view = button.dataset.galleryView;
    Verbo.setSetting('galleryView', view);
    render();
  }));
  select.addEventListener('change', () => {
    order = select.value;
    Verbo.setSetting('galleryOrder', order);
    render();
  });
  render();
  if (!artworkReady) window.VerboDecorateGallery(items, () => {
    artworkReady = true;
    render();
  });
})();
