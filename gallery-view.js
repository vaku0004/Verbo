(() => {
  const grid = document.getElementById('gallery-grid');
  const buttons = [...document.querySelectorAll('[data-gallery-view]')];
  const collator = new Intl.Collator('fr', { sensitivity: 'base', numeric: true });
  const initial = Verbo.settings();
  let view = ['hierarchy', 'masonry'].includes(initial.galleryView) ? 'masonry' : 'grid';
  // Optional: sort all paintings by year (oldest first). Off by default, so the gallery keeps its level order.
  let byYear = initial.gallerySort === 'year';
  const sortButton = document.querySelector('[data-gallery-sort="year"]');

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
    const painting = item.poster;
    const fallbackTitle = item.verb + ' — ' + item.tense;
    const title = element('h3', painting?.title?.trim() || fallbackTitle, 'font-display text-headline-md');
    title.dataset.designTextToken = 'headline-md';
    footer.appendChild(title);
    const year = String(painting?.year ?? '').trim().replace(/^(\d{4})-\d{2}-\d{2}$/, '$1');
    const details = [painting?.artist?.trim(), year].filter(Boolean);
    if (details.length) {
      const credit = element('span', details.join(' · '), 'font-label text-label-sm');
      credit.dataset.designTextToken = 'label-sm';
      footer.appendChild(credit);
      img.addEventListener('error', () => credit.remove(), { once: true });
    }
    if (painting) img.addEventListener('error', () => {
      title.textContent = fallbackTitle;
      img.alt = fallbackTitle;
    }, { once: true });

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

  const levelName = item => window.VerboMuseumFor(item.verb)?.movement || item.level;
  function byLevel(a, b) {
    return collator.compare(a.level, b.level) || a.verbIndex - b.verbIndex || a.index - b.index;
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

  const yearOf = item => {
    const match = String(item.poster?.year ?? '').match(/\d{4}/);
    return match ? Number(match[0]) : Infinity;
  };
  const sortKey = item => byYear ? (Number.isFinite(yearOf(item)) ? Math.floor(yearOf(item) / 10) * 10 : 'none') : item.level;
  function yearHeading(item) {
    const decade = sortKey(item);
    const heading = element('div', '', 'verbo-gallery-level');
    heading.append(element('h2', decade === 'none' ? 'Без даты' : decade + '-е', 'font-display text-headline-lg'));
    return heading;
  }

  function galleryGroups(sorted) {
    const groups = [];
    for (const item of sorted) {
      const key = sortKey(item);
      const group = groups.at(-1);
      if (group && group.key === key) group.items.push(item);
      else groups.push({ key, items: [item] });
    }
    return groups;
  }

  function renderGroups(sorted) {
    let rowIndex = 0;
    for (const group of galleryGroups(sorted)) {
      grid.appendChild(byYear ? yearHeading(group.items[0]) : levelHeading(group.items[0]));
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
    if (!items.length) {
      grid.textContent = 'Пока нет открытых картин. Выполните упражнение, чтобы пополнить коллекцию.';
      return;
    }
    if (sortButton) sortButton.setAttribute('aria-pressed', String(byYear));
    renderGroups([...items].sort(byYear
      ? (a, b) => (yearOf(a) - yearOf(b) || 0) || byLevel(a, b)
      : byLevel));
  }

  buttons.forEach(button => button.addEventListener('click', () => {
    if (view === button.dataset.galleryView) return;
    view = button.dataset.galleryView;

    Verbo.setSetting('galleryView', view);
    render();
  }));
  sortButton?.addEventListener('click', () => {
    byYear = !byYear;
    Verbo.setSetting('gallerySort', byYear ? 'year' : 'level');
    render();
  });
  render();
  if (items.length) window.VerboDecorateGallery(items, render);
})();
