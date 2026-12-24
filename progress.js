window.Verbo = (() => {
  const catalog = window.VerboCatalog;
  const tenseIds = ['present', 'passe', 'imparfait', 'futur', 'conditionnel', 'subjonctif'];
  const names = ['Présent', 'Passé composé', 'Imparfait', 'Futur simple', 'Conditionnel', 'Subjonctif'];
  const groupNames = ['I', 'II', 'III'];
  const levels = ['A1', 'A2', 'B1', 'B2', 'C1'];
  const unlockPercent = 80;
  const retryDelay = 24 * 60 * 60 * 1000;
  const groupOrder = level => level === 'A1' ? ['III', 'I', 'II'] : groupNames;
  const curriculum = levels.flatMap(level => groupOrder(level).flatMap(group =>
    catalog.filter(verb => verb.level === level && verb.group === group)));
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
  const accountKey = 'verbo:firebase-account:v1';
  const activeAccount = () => read(accountKey, '');
  const scoped = (storageKey, uid = activeAccount()) => uid ? storageKey + ':' + uid : storageKey;
  const cache = new Map();
  function stored(storageKey) { return read(storageKey, cache.get(storageKey) || {}); }
  const migrated = new Set();
  const progress = () => progressFor(activeAccount());
  const settings = () => stored(scoped(settingsKey));
  function write(storageKey, data) {
    cache.set(storageKey, data);
    try { localStorage.setItem(storageKey, JSON.stringify(data)); }
    catch { /* The current page remains usable with in-memory progress. */ }
  }
  const dirtyPrefix = uid => 'verbo:cloud-outbox:v1:' + uid + ':';
  function queue(uid, kind, data) {
    if (!uid) return;
    write(dirtyPrefix(uid) + kind, data);
    window.dispatchEvent(new Event('verbo-cloud-change'));
  }
  function progressFor(uid) {
    const storageKey = scoped(key, uid);
    const data = stored(storageKey);
    if (migrated.has(storageKey)) return data;
    migrated.add(storageKey);

    const updates = [];
    for (const [word, cards] of Object.entries(data)) {
      let updated = cards;
      for (const [id, card] of Object.entries(cards)) {
        if (!card.solved || card.unlocked) continue;
        if (updated === cards) updated = { ...cards };
        const { retry, ...saved } = card;
        updated[id] = { ...saved, unlocked: true };
      }
      if (updated !== cards) updates.push([word, updated]);
    }
    if (!updates.length) return data;

    const upgraded = { ...data, ...Object.fromEntries(updates) };
    write(storageKey, upgraded);
    updates.forEach(([word, cards]) => queue(uid, 'verb:' + encodeURIComponent(word), cards));
    return upgraded;
  }
  function setSetting(name, value) {
    const previous = settings();
    if (Object.is(previous[name], value)) return;
    const updated = { ...previous, [name]: value };
    const uid = activeAccount();
    write(scoped(settingsKey), updated);
    queue(uid, 'settings', { ...stored(dirtyPrefix(uid) + 'settings'), [name]: value });
  }
  function saveVerb(word, cards) {
    const uid = activeAccount();
    write(scoped(key), { ...progress(), [word]: cards });
    queue(uid, 'verb:' + encodeURIComponent(word), cards);
  }
  const syncStorage = {
    activeAccount,
    activate: uid => write(accountKey, uid || ''),
    progress: progressFor,
    settings: uid => stored(scoped(settingsKey, uid)),
    storeProgress: (uid, data) => write(scoped(key, uid), data),
    storeSettings: (uid, data) => write(scoped(settingsKey, uid), data),
    queue,
    dirtyPrefix
  };
  function day(date = new Date()) {
    return [date.getFullYear(), date.getMonth() + 1, date.getDate()].map((part, i) => String(part).padStart(i ? 2 : 4, '0')).join('-');
  }
  function previousDay(offset) {
    const date = new Date();
    date.setDate(date.getDate() - offset);
    return day(date);
  }
  function rowRetryAt(row) {
    if (row?.correct !== false) return 0;
    if (Number.isFinite(row.retryAt)) return row.retryAt;

    // Older errors only stored a calendar date.
    const nextDay = new Date(row.day + 'T00:00:00');
    nextDay.setDate(nextDay.getDate() + 1);
    return nextDay.getTime() || 0;
  }
  function record(word, tenseId, correct, checkedRows) {
    const data = progress();
    const verb = data[word] || {};
    const today = day();
    const card = verb[tenseId] || { first: today, unlocked: false, attempts: 0 };
    if (!canPractice(word) || card.solved) return card;
    let rows = card.rows;
    let hadErrors = card.hadErrors ?? (card.attempts > 0 && !card.solved);
    if (checkedRows) {
      const now = Date.now();
      const accepted = checkedRows.map((row, index) => {
        const previous = card.rows?.[index];
        return row && !previous?.correct && rowRetryAt(previous) <= now ? row : null;
      });
      if (!accepted.some(Boolean)) return card;

      rows = accepted.map((row, index) => {
        if (!row) return card.rows?.[index] ?? null;
        return { ...row, day: today, ...(row.correct ? {} : { retryAt: now + retryDelay }) };
      });
      hadErrors ||= accepted.some(row => row && !row.correct);
      correct = rows.every(row => row?.correct);
    } else {
      hadErrors ||= !correct;
    }
    const result = {
      ...card,
      ...(rows ? { rows } : {}),
      hadErrors,
      unlocked: Boolean(card.unlocked || correct),
      attempts: card.attempts + 1,
      solved: Boolean(card.solved || correct),
      solvedOn: card.solvedOn || (correct ? today : null),
      last: today,
      updatedAt: Date.now(),
      days: [...new Set([...(card.days || []), today])],
    };
    saveVerb(word, { ...verb, [tenseId]: result });
    return result;
  }
  function restoreForms(forms, card, now = Date.now()) {
    return forms.map((form, index) => {
      const saved = card?.rows?.[index];
      if (saved?.correct) return { ...form, value: saved.value, review: saved };
      if (card?.solved) return { ...form, value: form.answer, review: { correct: true } };
      if (rowRetryAt(saved) > now) return { ...form, value: saved.value, review: saved };
      return { ...form, value: '', review: null };
    });
  }
  function expireErrors(forms, now = Date.now()) {
    let changed = false;
    forms.forEach(form => {
      if (form.review?.correct === false && rowRetryAt(form.review) <= now) {
        form.value = '';
        form.review = null;
        changed = true;
      }
    });
    return changed;
  }
  function reviewWords() {
    const now = Date.now();
    return Object.entries(progress()).filter(([word, verb]) => entry(word) &&
      Object.values(verb).some(card => {
        return !card.solved && card.rows?.some(row => row?.correct === false && rowRetryAt(row) <= now);
      })
    ).map(([word]) => word);
  }
  const cards = word => progress()[word] || {};
  function status(word) {
    const results = Object.values(cards(word));
    const solved = results.filter(card => card.solved).length;
    const open = results.filter(card => card.unlocked).length;
    return { solved, open, state: solved === 6 ? 'done' : results.length ? 'progress' : 'ahead' };
  }
  function levelProgress(level, data = progress()) {
    const words = curriculum.filter(verb => verb.level === level);
    const total = words.length * tenseIds.length;
    const open = words.reduce((count, verb) =>
      count + tenseIds.filter(id => data[verb.word]?.[id]?.unlocked).length, 0);
    return { open, total, required: Math.ceil(total * unlockPercent / 100),
      percent: total ? Math.floor(100 * open / total) : 0 };
  }
  function unlockedLevels() {
    const data = progress();
    const firstLocked = levels.findIndex(level => {
      const result = levelProgress(level, data);
      return result.open < result.required;
    });
    return firstLocked === -1 ? levels : levels.slice(0, firstLocked + 1);
  }
  // Cards (verb x tense) opened inside one group of one level.
  function groupProgress(level, group, data = progress()) {
    const words = curriculum.filter(verb => verb.level === level && verb.group === group);
    const total = words.length * tenseIds.length;
    const open = words.reduce((count, verb) =>
      count + tenseIds.filter(id => data[verb.word]?.[id]?.unlocked).length, 0);
    return { open, total, required: Math.ceil(total * unlockPercent / 100),
      percent: total ? Math.floor(100 * open / total) : 0 };
  }
  // Inside the level being worked on, the next group opens only after 80% of the previous group's cards.
  // Levels that are already passed keep all their groups open.
  function unlockedGroups(level, data = progress()) {
    const order = groupOrder(level);
    if (unlockedLevels().at(-1) !== level && unlockedLevels().includes(level)) return order;
    if (!unlockedLevels().includes(level)) return [];
    const firstLocked = order.findIndex(group => {
      const result = groupProgress(level, group, data);
      return result.total && result.open < result.required;
    });
    return firstLocked === -1 ? order : order.slice(0, firstLocked + 1);
  }
  function previousGroup(level, group) {
    const order = groupOrder(level);
    return order[order.indexOf(group) - 1];
  }
  function canPractice(word) {
    const verb = entry(word);
    if (!verb || !unlockedLevels().includes(verb.level)) return false;
    // A word that already has progress stays reachable even if its group is still closed.
    return unlockedGroups(verb.level).includes(verb.group) || Boolean(progress()[verb.word]);
  }
  function practiceVerbs() {
    const data = progress();
    const groups = Object.fromEntries(levels.map(level => [level, unlockedGroups(level, data)]));
    return curriculum.filter(verb => groups[verb.level]?.includes(verb.group) || data[verb.word]);
  }
  function suggestVerb(words, data) {
    return words.find(verb => tenseIds.some(id => !data[verb.word]?.[id]?.solved))
      || words.find(verb => tenseIds.some(id => !data[verb.word]?.[id]?.unlocked))
      || words[0];
  }
  function nextVerb(level) {
    const words = practiceVerbs().filter(verb => !level || verb.level === level);
    return suggestVerb(words, progress())?.word;
  }
  function todaysVerb() {
    const data = progress();
    const target = Math.max(0, levels.indexOf(settings().level || 'C1'));
    const words = practiceVerbs().filter(verb => levels.indexOf(verb.level) <= target);
    const suggested = suggestVerb(words, data);
    const active = settings().daily;
    const pinned = active?.day === day() && words.find(verb => verb.word === active.word);
    if (pinned && pinned.level === suggested.level && pinned.group === suggested.group
      && tenseIds.some(id => !data[pinned.word]?.[id]?.solved)) return pinned.word;
    return suggested.word;
  }
  function startDaily(word) {
    const active = settings().daily;
    if (word === todaysVerb() && (active?.day !== day() || active.word !== word)) setSetting('daily', { day: day(), word });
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
    const { level, group } = entry(today);
    const groupWords = curriculum.filter(verb => verb.level === level && verb.group === group).map(verb => verb.word);
    const current = groupWords.indexOf(today);
    const words = [...groupWords.slice(current), ...groupWords.slice(0, current)].slice(0, 12);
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
  return { archive, cards, catalog, allCatalog, day, entry, groupNames, link, names, record, requestedWord, roadmapCards, restoreForms, expireErrors, rowRetryAt, reviewWords,
    setSetting, settings, startDaily, stats, status, streak, todaysVerb, tenseIds,
    levels, unlockPercent, groupOrder, levelProgress, groupProgress, unlockedGroups, previousGroup, unlockedLevels, canPractice, practiceVerbs, nextVerb, syncStorage };
})();
