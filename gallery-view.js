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
    const varySizes = grid.dataset.cardLayout === 'desktop' && columns === 3;
    const columnState = Array.from({ length: columns }, () => ({ bottom: 0 }));
    let previousTop = 0;
    let previousColumn = -1;

    const entries = [...grid.children].map(element => {
      const card = element.matches('article');
      const image = card && element.querySelector('[data-verbo-art-frame] img');
      return {
        element,
        card,
        artwork: image && (image.currentSrc || image.src),
        span: card ? Math.min(element.hasAttribute('data-masonry-wide') ? 2 : 1, columns) : columns
      };
    });
    for (const { element } of entries) element.removeAttribute('data-masonry-compact');
    for (const entry of entries) entry.height = Math.ceil(entry.element.getBoundingClientRect().height);

    if (varySizes) {
      const cards = entries.filter(entry => entry.card);
      // Measure both widths in batches so text wrapping is included without a reflow per card.
      for (const { element } of cards) element.dataset.masonryCompact = '';
      for (const entry of cards) entry.compactHeight = Math.ceil(entry.element.getBoundingClientRect().height);
    }

    for (const { element, card, artwork, span, height, compactHeight } of entries) {
      let placement;
      for (let start = 0; start <= columns - span; start++) {
        const occupied = columnState.slice(start, start + span);
        const earliest = start <= previousColumn ? previousTop + 1 : previousTop;
        const top = Math.max(earliest, ...occupied.map(column => column.bottom));
        const repeatsPainting = varySizes && Boolean(artwork) && occupied.some(column => column.artwork === artwork && column.artworkRun >= 2);
        if (!placement || (placement.repeatsPainting && !repeatsPainting) ||
            (placement.repeatsPainting === repeatsPainting && top < placement.top)) {
          placement = { start, top, occupied, repeatsPainting };
        }
      }

      const { start, top, occupied } = placement;
      const compact = varySizes && card && occupied.some(column => column.size === span && column.sizeRun >= 2);
      const size = compact ? -span : span;
      const bottom = top + (compact ? compactHeight : height) + gap;
      element.toggleAttribute('data-masonry-compact', compact);
      element.style.setProperty('--gallery-card-top', top + 'px');
      element.style.setProperty('--gallery-card-column', start);
      for (const column of occupied) {
        column.bottom = bottom;
        column.sizeRun = card && column.size === size ? column.sizeRun + 1 : 1;
        column.size = card ? size : null;
        column.artworkRun = artwork && column.artwork === artwork ? column.artworkRun + 1 : 1;
        column.artwork = artwork;
      }
      previousTop = top;
      previousColumn = start;
    }
    grid.style.height = Math.max(...columnState.map(column => column.bottom)) - gap + 'px';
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
