window.Verbo = (() => {
  const catalog = window.VerboCatalog;
  const tenseIds = ['present', 'passe', 'imparfait', 'futur', 'conditionnel', 'subjonctif'];
  const names = ['Présent', 'Passé composé', 'Imparfait', 'Futur simple', 'Conditionnel', 'Subjonctif'];
  const groupNames = ['I', 'II', 'III'];
  const key = 'verbo:progress:v1';
  const settingsKey = 'verbo:settings:v1';
  const allCatalog = [...catalog, ...(window.VerboLegacyCatalog||[])];
  const index = new Map(allCatalog.map(verb => [verb.word, verb]));
  const normalizedWord = word => word?.trim().toLowerCase().normalize('NFC').replace(/'/g, '’');
  const entry = word => index.get(normalizedWord(word));
  const read = (storageKey, fallback) => {
    try { return JSON.parse(localStorage.getItem(storageKey)) || fallback; }
    catch { return fallback; }
  };
  let memory = read(key, {});
  let preferences = read(settingsKey, {});
  const progress = () => read(key, memory);
  const settings = () => read(settingsKey, preferences);
  function write(storageKey, data) {
    try { localStorage.setItem(storageKey, JSON.stringify(data)); }
    catch { /* The current page remains usable with in-memory progress. */ }
  }
  function setSetting(name, value) {
    preferences = { ...settings(), [name]: value };
    write(settingsKey, preferences);
  }
  function day(date = new Date()) {
    return [date.getFullYear(), date.getMonth() + 1, date.getDate()].map((part, i) => String(part).padStart(i ? 2 : 4, '0')).join('-');
  }
  function previousDay(offset) {
    const date = new Date();
    date.setDate(date.getDate() - offset);
    return day(date);
  }
  function record(word, tenseId, correct, checkedRows) {
    const data = progress();
    const verb = data[word] || {};
    const today = day();
    const card = verb[tenseId] || { first: today, unlocked: false, attempts: 0 };
    let rows = card.rows;
    let hadErrors = card.hadErrors ?? (card.attempts > 0 && !card.solved);
    if (checkedRows) {
      rows = checkedRows.map((row, index) => {
        const previous = card.rows?.[index];
        if (previous?.correct || !row) return previous ?? null;
        return { ...row, day: today };
      });
      hadErrors ||= checkedRows.some(row => row && !row.correct);
      correct = rows.every(row => row?.correct);
    } else {
      hadErrors ||= !correct;
    }
    const result = {
      ...card,
      ...(rows ? { rows } : {}),
      hadErrors,
      unlocked: card.unlocked || (correct && !hadErrors && !card.solved),
      attempts: card.attempts + 1,
      solved: Boolean(card.solved || correct),
      solvedOn: card.solvedOn || (correct ? today : null),
      last: today,
      days: [...new Set([...(card.days || []), today])],
    };
    memory = { ...data, [word]: { ...verb, [tenseId]: result } };
    write(key, memory);
    return result;
  }
  function restoreForms(forms, card, today = day()) {
    return forms.map((form, index) => {
      const saved = card?.rows?.[index];
      if (saved?.correct) return { ...form, value: saved.value, review: saved };
      if (card?.solved) return { ...form, value: form.answer, review: { correct: true } };
      if (saved?.day === today) return { ...form, value: saved.value, review: saved };
      return { ...form, value: '', review: null };
    });
  }
  function expireErrors(forms, today = day()) {
    let changed = false;
    forms.forEach(form => {
      if (form.review && !form.review.correct && form.review.day !== today) {
        form.value = '';
        form.review = null;
        changed = true;
      }
    });
    return changed;
  }
  function reviewWords() {
    const today = day();
    return Object.entries(progress()).filter(([word, verb]) => entry(word) &&
      Object.values(verb).some(card => !card.solved && card.rows?.some(row => row && !row.correct && row.day < today))
    ).map(([word]) => word);
  }
  const cards = word => progress()[word] || {};
  function status(word) {
    const results = Object.values(cards(word));
    const solved = results.filter(card => card.solved).length;
    const open = results.filter(card => card.unlocked).length;
    return { solved, open, state: solved === 6 ? 'done' : results.length ? 'progress' : 'ahead' };
  }
  function todaysVerb() {
    const data = progress();
    const order = ['être', 'avoir', 'parler', 'aller', 'faire', 'finir', ...catalog.map(verb => verb.word)];
    const targetLevel = settings().level || 'C1';
    const levels = ['A1', 'A2', 'B1', 'B2', 'C1'];
    const withinTarget = order.filter(word => levels.indexOf(entry(word).level) <= levels.indexOf(targetLevel));
    const active = settings().daily;
    if (active?.day === day() && entry(active.word)) return active.word;
    return withinTarget.find(word => !data[word]) || withinTarget.find(word => status(word).solved < 6) || withinTarget[0];
  }
  function startDaily(word) {
    if (word === todaysVerb() && settings().daily?.day !== day()) setSetting('daily', { day: day(), word });
  }
  const requestedWord = () => entry(new URLSearchParams(location.search).get('verb'))?.word;
  function link(page, word) {
    const path = window.VerboRoutes[page][Number(window.VerboMobile)];
    return './' + path + (word ? '?verb=' + encodeURIComponent(word) : '');
  }
  function archive() {
    return Object.entries(progress()).filter(([word]) => entry(word)).map(([word, results]) => {
      const date = Object.values(results).map(card => card.last).sort().at(-1);
      return { id: word, verb: word, translation: entry(word).translation, group: entry(word).group,
        date: date.slice(5).split('-').reverse().join('.'), last: date,
        unlocked: tenseIds.map(id => Boolean(results[id]?.unlocked)) };
    }).sort((a, b) => b.last.localeCompare(a.last));
  }
  function streak() {
    const records = Object.values(progress()).flatMap(verb => Object.values(verb));
    const days = new Set(records.flatMap(result => [result.first, result.last, ...(result.days || [])]));
    let offset = days.has(day()) ? 0 : 1;
    const start = offset;
    while (days.has(previousDay(offset))) offset++;
    return offset - start;
  }
  function stats(period, mobile) {
    const records = Object.entries(progress()).flatMap(([word, verb]) =>
      Object.values(verb).map(card => ({ ...card, word })));
    const size = Number(period);
    const start = previousDay(size - 1);
    const firstChecks = records.filter(card => card.first >= start);
    const words = new Set(firstChecks.map(card => card.word)).size;
    const opened = firstChecks.filter(card => card.unlocked).length;
    const bucketSize = size === 30 ? 5 : size === 14 ? 2 : 1;
    const days = [];
    for (let offset = size - 1; offset >= 0; offset -= bucketSize) {
      const from = previousDay(offset);
      const to = previousDay(Math.max(0, offset - bucketSize + 1));
      const attempts = firstChecks.filter(card => card.first >= from && card.first <= to);
      days.push({ label: mobile ? from.slice(-2) : from.slice(5).split('-').reverse().join('.'),
        words: new Set(attempts.map(card => card.word)).size, cards: attempts.filter(card => card.unlocked).length });
    }
    return { words, cards: opened, possible: firstChecks.length,
      accuracy: firstChecks.length ? Math.round(100 * opened / firstChecks.length) + '%' : '—', days };
  }
  function roadmapCards(template) {
    const today = todaysVerb();
    const words = [...new Set([today, ...archive().map(item => item.verb), ...template.map(item => item.verb)])].slice(0, 12);
    return words.map((word, i) => {
      const result = status(word);
      const data = entry(word);
      const art = template.find(item => item.verb === word) || template[i % template.length];
      const label = word === today ? 'СЕГОДНЯ' : result.state === 'done' ? 'ВЫУЧЕН' : result.state === 'progress' ? 'В ПРОЦЕССЕ' : 'В ОЧЕРЕДИ';
      return { ...art, verb: word, alt: 'Иллюстрация глагола ' + word, completed: result.state === 'done',
        meta: label + ' · ' + result.solved + '/6', sub: data.level + ' · ' + data.group + ' группа',
        href: link('lesson', word) };
    });
  }
  return { archive, cards, catalog, allCatalog, day, entry, groupNames, link, names, record, requestedWord, roadmapCards, restoreForms, expireErrors, reviewWords,
    setSetting, settings, startDaily, stats, status, streak, todaysVerb, tenseIds };
})();
