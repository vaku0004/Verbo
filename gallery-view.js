(() => {
  const grid = document.getElementById('gallery-grid');
  const select = document.getElementById('gallery-order');
  const buttons = [...document.querySelectorAll('[data-gallery-view]')];
  const collator = new Intl.Collator('fr', { sensitivity: 'base', numeric: true });
  const artistOrders = ['artist-asc', 'artist-desc'];
  const initial = Verbo.settings();
  let view = initial.galleryView === 'hierarchy' ? 'hierarchy' : 'grid';
  let order = artistOrders.includes(initial.galleryOrder) ? initial.galleryOrder : 'level';
  const expansion = new Map();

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
    const title = element(view === 'hierarchy' ? 'h3' : 'h2', item.verb, 'font-display text-headline-md');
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

  function groups(sorted, keyOf) {
    const result = new Map();
    for (const item of sorted) {
      const key = keyOf(item);
      if (!result.has(key)) result.set(key, []);
      result.get(key).push(item);
    }
    return result;
  }

  function section(key, label, count, open) {
    const details = element('details', '', 'verbo-gallery-branch');
    details.open = expansion.get(key) ?? open;
    const summary = element('summary', '', 'font-label text-label-lg');
    summary.append(element('span', label), element('span', String(count), 'verbo-gallery-group-count font-mono text-mono-sm'));
    details.appendChild(summary);
    details.addEventListener('toggle', () => { if (details.isConnected) expansion.set(key, details.open); });
    return details;
  }

  function renderHierarchy(sorted, byArtist) {
    const top = groups(sorted, item => byArtist ? artistOf(item) : item.level);
    let firstGroup = true;
    for (const [key, entries] of top) {
      const name = byArtist ? key || 'Автор не указан' : key + ' · ' + levelName(entries[0]);
      const groupKey = (byArtist ? 'artist:' : 'level:') + key;
      const branch = section(groupKey, name, entries.length, firstGroup);
      const branchContent = element('div', '', 'verbo-gallery-branch-content');
      let firstVerb = true;
      for (const [verb, cards] of groups(entries, item => item.verb)) {
        const sub = section(groupKey + '|verb:' + verb, verb, cards.length, firstGroup && firstVerb);
        const body = element('div', '', 'verbo-gallery-branch-content verbo-card-grid grid items-stretch');
        cards.forEach(item => body.appendChild(artworkCard(item, false)));
        sub.appendChild(body);
        branchContent.appendChild(sub);
        firstVerb = false;
      }
      branch.appendChild(branchContent);
      grid.appendChild(branch);
      firstGroup = false;
    }
  }

  function render() {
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
    if (view === 'hierarchy') {
      renderHierarchy(sorted, byArtist);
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
