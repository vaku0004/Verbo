/* Shared behavior that augments the exported Stitch screens. */
(() => {
  const view = new URLSearchParams(location.search).get('view');
  if (view) {
    document.querySelectorAll('a[href]').forEach(link => {
      const url = new URL(link.href, location.href);
      if (url.origin !== location.origin || !url.pathname.endsWith('.html')) return;
      url.searchParams.set('view', view);
      link.href = url.href;
    });
  }

  const route = Object.entries(window.VerboRoutes).find(([, paths]) =>
    paths.some(path => location.pathname.endsWith('/' + path)))?.[0];
  if (route === 'archive') {
    const count = Verbo.archive().flatMap(item => item.unlocked).filter(Boolean).length;
    document.querySelectorAll('[data-verbo-archives]').forEach(el => { el.textContent = count + ' ОТКРЫТО'; });
  }
  document.querySelectorAll('[data-verbo-streak]').forEach(el => {
    el.textContent = 'Серия: ' + Verbo.streak();
  });

  if (route === 'home' || route === 'lesson') {
    const rules = document.createElement('p');
    rules.className = 'max-w-lg px-gutter-md font-body text-body-md text-light-on-surface-variant';
    rules.textContent = 'Первая верная проверка карточки открывает иллюстрацию. После ошибки можно повторить карточку и засчитать её в прогресс.';
    if (route === 'lesson') document.querySelector('#tense-grid')?.before(rules);
    if (route === 'home' && window.VerboMobile) document.querySelector('[data-verbo-today-summary]')?.after(rules);
  }

  const recent = document.querySelector('[data-verbo-recent]');
  if (recent) {
    const sample = recent.firstElementChild;
    const history = Verbo.archive().slice(0, 5);
    recent.replaceChildren(...history.map(item => {
      const row = sample.cloneNode(true);
      const labels = row.querySelectorAll('span');
      const count = item.unlocked.filter(Boolean).length;
      labels[0].textContent = item.date;
      labels[1].textContent = item.verb + ' · ' + Verbo.entry(item.verb).level;
      labels[2]?.remove();
      const result = document.createElement('span');
      result.className = 'font-label text-label-sm text-light-on-surface-variant';
      result.textContent = count + '/6 иллюстраций';
      row.append(result);
      return row;
    }));
    if (!history.length) {
      const empty = document.createElement('p');
      empty.className = 'py-gutter-md font-body text-body-md';
      empty.textContent = 'Здесь появятся результаты первых тренировок.';
      recent.append(empty);
    }
  }
  document.querySelectorAll('[data-verbo-lesson-date]').forEach(el => {
    el.textContent = Verbo.day().slice(5).split('-').reverse().join('.');
  });

  if (route === 'profile') {
    const name = document.querySelector('[data-verbo-nickname]');
    if (name) name.textContent = Verbo.settings().nickname || 'Локальный профиль';
    const reminder = document.querySelector('[data-i18n="prefReminderTitle"]')?.parentElement?.parentElement;
    if (reminder) reminder.hidden = true;
    const translation = document.querySelector('[data-i18n="prefTranslationTitle"]')?.parentElement?.parentElement?.querySelector('button');
    if (translation) {
      const enabled = Boolean(Verbo.settings().showTranslation);
      if ((translation.getAttribute('aria-checked') === 'true') !== enabled) translation.click();
      translation.addEventListener('click', () => Verbo.setSetting('showTranslation', translation.getAttribute('aria-checked') === 'true'));
    }
    const level = Verbo.settings().level || 'C1';
    document.querySelector('.lvl-pill[data-lvl="' + level + '"]')?.click();
    const lang = Verbo.settings().profileLanguage;
    if (lang) document.querySelector('.lang-option[data-lang="' + lang + '"]')?.click();
  }

  if (route === 'landing') {
    document.querySelectorAll('a[href^="Auth"]').forEach(link => {
      const label = link.querySelector('[data-design-text-token]');
      if (label) label.textContent = 'Мой профиль';
    });
  }

  document.addEventListener('error', event => {
    const img = event.target;
    if (img instanceof HTMLImageElement && !img.dataset.failed) {
      img.dataset.failed = 'true';
      img.removeAttribute('src');
      img.setAttribute('aria-hidden', 'true');
      img.style.visibility = 'hidden';
    }
  }, true);
})();
