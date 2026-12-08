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
  let sceneIndex = 0;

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
      img.loading = 'eager';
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

  function sceneArtwork(scene, items, byArtist) {
    const cards = items.map(item => artworkCard(item, byArtist));
    const images = cards.map(card => card.querySelector('img'));
    const preferred = cards.length === 3 ? 1 : 0;

    function arrange(featured) {
      const sides = cards.filter((_, index) => index !== featured);
      cards[featured].dataset.galleryPlace = 'featured';
      if (sides[0]) sides[0].dataset.galleryPlace = cards.length === 2 ? 'right' : 'left';
      if (sides[1]) sides[1].dataset.galleryPlace = 'right';
    }

    function chooseLandscape() {
      if (!images.every(image => image.complete)) return;
      const ratios = images.map(image => image.naturalHeight ? image.naturalWidth / image.naturalHeight : 0);
      const landscape = ratios.reduce((best, ratio, index) => ratio > Math.max(1, ratios[best] || 0) ? index : best, preferred);
      arrange(landscape);
    }

    scene.dataset.count = String(cards.length);
    arrange(preferred);
    for (const image of images) {
      image.addEventListener('load', chooseLandscape);
      image.addEventListener('error', chooseLandscape);
    }
    scene.replaceChildren(...cards);
    chooseLandscape();
  }

  function renderScenes(sorted, byArtist) {
    const scenes = [];
    for (const item of sorted) {
      const last = scenes.at(-1);
      if (!last || last.length === 3 || (!byArtist && last[0].level !== item.level)) scenes.push([item]);
      else last.push(item);
    }

    const heading = element('div');
    const scene = element('div', '', 'verbo-gallery-scene');
    const controls = element('div', '', 'verbo-gallery-scene-controls');
    controls.setAttribute('role', 'group');
    controls.setAttribute('aria-label', 'Переключение картин');
    const position = element('span');
    position.setAttribute('role', 'status');
    const previous = element('button', '←');
    previous.type = 'button';
    previous.setAttribute('aria-label', 'Предыдущая группа картин');
    const next = element('button', '→');
    next.type = 'button';
    next.setAttribute('aria-label', 'Следующая группа картин');
    controls.append(previous, position, next);

    function showScene() {
      const items = scenes[sceneIndex];
      if (!byArtist) heading.replaceChildren(levelHeading(items[0]));
      sceneArtwork(scene, items, byArtist);
      position.textContent = (sceneIndex + 1) + ' / ' + scenes.length;
    }

    previous.addEventListener('click', () => {
      sceneIndex = (sceneIndex + scenes.length - 1) % scenes.length;
      showScene();
    });
    next.addEventListener('click', () => {
      sceneIndex = (sceneIndex + 1) % scenes.length;
      showScene();
    });

    sceneIndex = Math.min(sceneIndex, scenes.length - 1);
    if (!byArtist) grid.appendChild(heading);
    grid.appendChild(scene);
    if (scenes.length > 1) grid.appendChild(controls);
    showScene();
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
    sceneIndex = 0;
    Verbo.setSetting('galleryView', view);
    render();
  }));
  select.addEventListener('change', () => {
    order = select.value;
    sceneIndex = 0;
    Verbo.setSetting('galleryOrder', order);
    render();
  });
  render();
  if (!artworkReady) window.VerboDecorateGallery(items, () => {
    artworkReady = true;
    render();
  });
})();
