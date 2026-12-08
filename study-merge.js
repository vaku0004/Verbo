const earlier = (a, b) => [a, b].filter(Boolean).sort()[0];
const later = (a, b) => [a, b].filter(Boolean).sort().at(-1);

function mergeRow(saved, local) {
  if (!saved || !local) return local || saved || null;
  if (saved.correct !== local.correct) return local.correct ? local : saved;
  const savedTime = saved.retryAt || Date.parse(saved.day) || 0;
  const localTime = local.retryAt || Date.parse(local.day) || 0;
  return localTime > savedTime ? local : saved;
}

function mergeCard(saved, local) {
  if (!saved || !local) {
    const card = local || saved;
    if (!card || !card.solved || card.unlocked) return card;
    const { retry, ...completed } = card;
    return { ...completed, unlocked: true };
  }
  const a = saved.updatedAt || Date.parse(saved.last) || 0;
  const b = local.updatedAt || Date.parse(local.last) || 0;
  const latest = b > a ? local : saved;
  const unlocked = Boolean(saved.unlocked || local.unlocked);
  const solved = Boolean(saved.solved || local.solved || unlocked);
  const card = { ...latest, unlocked: solved, solved,
    attempts: Math.max(saved.attempts || 0, local.attempts || 0),
    days: [...new Set([...(saved.days || []), ...(local.days || [])])].sort() };
  const dates = { first: earlier(saved.first, local.first), last: later(saved.last, local.last),
    solvedOn: earlier(saved.solvedOn, local.solvedOn) };
  for (const [key, value] of Object.entries(dates)) if (value) card[key] = value;
  const length = Math.max(saved.rows?.length || 0, local.rows?.length || 0);
  if (length) card.rows = Array.from({ length }, (_, i) => mergeRow(saved.rows?.[i], local.rows?.[i]));
  if (card.rows?.length === 6 && card.rows.every(row => row?.correct)) {
    card.solved = true;
    card.hadErrors = Boolean(saved.hadErrors || local.hadErrors);
    card.unlocked = true;
  }
  if (card.unlocked) delete card.retry;
  return card;
}

export function mergeVerb(saved = {}, local = {}) {
  const result = {};
  for (const id of new Set([...Object.keys(saved), ...Object.keys(local)])) result[id] = mergeCard(saved[id], local[id]);
  return result;
}
