import { initializeApp } from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js';
import { getAuth, GoogleAuthProvider, onAuthStateChanged, signInWithPopup, signOut } from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js';
import { getFirestore, collection, doc, getDocsFromServer, getDocFromServer, runTransaction } from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js';
import { mergeVerb } from './study-merge.js?v=completed-cards-v1';

const app = initializeApp({"apiKey":"AIzaSyCwQTnACzGbnnqfDt0ysxxC9a-wuCO5iww","authDomain":"verbo-1bfbe.firebaseapp.com","projectId":"verbo-1bfbe","appId":"1:390306791123:web:a68f08db7d4ac3d755de26"});
const auth = getAuth(app);
const db = getFirestore(app);
const storage = Verbo.syncStorage;
const signIn = document.getElementById('verbo-google-signin');
const signOutButton = document.getElementById('verbo-google-signout');
const status = document.getElementById('verbo-google-status') || document.getElementById('verbo-cloud-status');
const importButton = document.getElementById('verbo-cloud-import');
const profileKey = 'verbo:google-profile:v1';
const migrationKey = 'verbo:cloud-imported:v1';
let signingIn = false;
let running = null;
let requested = false;

function setStatus(message) {
  if (!status) return;
  status.textContent = message;
  status.hidden = !message;
}

function remember(user) {
  const name = user.displayName?.trim().slice(0, 80) || 'Профиль Google';
  localStorage.setItem(profileKey, JSON.stringify({ name, uid: user.uid }));
  storage.activate(user.uid);
  const label = document.querySelector('[data-verbo-nickname]');
  if (label) label.textContent = name;
}

const verbs = uid => collection(db, 'verboUsers', uid, 'study');
const settingsDoc = uid => doc(db, 'verboUsers', uid, 'settings', 'current');
const refreshKey = uid => 'verbo:cloud-refreshed:' + uid;

function pending(uid) {
  const prefix = storage.dirtyPrefix(uid);
  return Object.keys(localStorage).filter(key => key.startsWith(prefix)).map(key => ({
    key, kind: key.slice(prefix.length), raw: localStorage.getItem(key)
  })).filter(item => item.raw);
}

async function pushItem(uid, item) {
  const payload = JSON.parse(item.raw);
  const isSettings = item.kind === 'settings';
  const word = isSettings ? null : decodeURIComponent(item.kind.slice(5));
  const ref = isSettings ? settingsDoc(uid) : doc(verbs(uid), word);
  const field = isSettings ? 'profile' : 'cards';
  const merged = await runTransaction(db, async tx => {
    const existing = (await tx.get(ref)).data()?.[field] || {};
    const next = isSettings ? { ...existing, ...payload } : mergeVerb(existing, payload);
    tx.set(ref, { [field]: next });
    return next;
  });

  const current = localStorage.getItem(item.key);
  if (current === item.raw) localStorage.removeItem(item.key);
  if (isSettings) {
    storage.storeSettings(uid, { ...storage.settings(uid), ...merged,
      ...JSON.parse(localStorage.getItem(item.key) || '{}') });
  } else {
    const local = storage.progress(uid);
    storage.storeProgress(uid, { ...local, [word]: mergeVerb(merged, local[word]) });
  }
}

async function pull(uid) {
  const [remote, prefs] = await Promise.all([
    getDocsFromServer(verbs(uid)), getDocFromServer(settingsDoc(uid))
  ]);
  if (auth.currentUser?.uid !== uid) return false;
  const prev = storage.progress(uid);
  const prevSettings = storage.settings(uid);
  const next = { ...prev };
  const settings = { ...prevSettings, ...prefs.data()?.profile,
    ...JSON.parse(localStorage.getItem(storage.dirtyPrefix(uid) + 'settings') || '{}') };
  const completed = [];
  remote.forEach(item => {
    const remoteCards = item.data().cards;
    const cards = mergeVerb(remoteCards, next[item.id]);
    next[item.id] = cards;
    if (Object.entries(remoteCards).some(([id, card]) => !card.unlocked && cards[id]?.unlocked)) {
      completed.push([item.id, cards]);
    }
  });
  storage.storeProgress(uid, next);
  storage.storeSettings(uid, settings);
  completed.forEach(([word, cards]) => storage.queue(uid, 'verb:' + encodeURIComponent(word), cards));
  localStorage.setItem(refreshKey(uid), String(Date.now()));
  return JSON.stringify(prev) !== JSON.stringify(next) || JSON.stringify(prevSettings) !== JSON.stringify(settings);
}

async function flush(uid) {
  const queue = pending(uid);
  for (let i = 0; i < queue.length && auth.currentUser?.uid === uid; i += 6) {
    await Promise.all(queue.slice(i, i + 6).map(item => pushItem(uid, item)));
  }
}

function schedule() {
  const uid = auth.currentUser?.uid;
  if (!uid || signingIn || storage.activeAccount() !== uid) return;
  requested = true;
  if (running) return;
  running = (async () => {
    while (requested && auth.currentUser?.uid === uid && !signingIn) {
      requested = false;
      if (Date.now() - Number(localStorage.getItem(refreshKey(uid))) > 60000) {
        await pull(uid);
      }
      await flush(uid);
    }
    setStatus('Прогресс синхронизирован с Firebase.');
  })().catch(() => {
    setStatus('Синхронизация недоступна. Прогресс сохранён в этом браузере.');
  }).finally(() => { running = null; });
}

function canImportLocalProgress(uid) {
  const imported = localStorage.getItem(migrationKey);
  if (imported && imported !== uid) return false;
  const account = storage.progress(uid);
  return Object.entries(storage.progress('')).some(([word, cards]) => Verbo.entry(word) &&
    Object.entries(cards).some(([id, card]) => {
      const saved = account[word]?.[id];
      return !saved || (card.unlocked && !saved.unlocked) || (card.solved && !saved.solved)
        || card.rows?.some((row, index) => row?.correct && !saved.rows?.[index]?.correct);
    }));
}

function importLocalProgress(uid, confirmImport = true) {
  if (!canImportLocalProgress(uid)) return false;
  if (confirmImport && !window.confirm('Добавить учебный прогресс из этого браузера в этот Google-аккаунт Verbo?')) return false;
  const guest = storage.progress('');
  const personal = { ...storage.progress(uid) };
  for (const [word, cards] of Object.entries(guest)) {
    if (!Verbo.entry(word)) continue;
    personal[word] = mergeVerb(personal[word], cards);
    storage.queue(uid, 'verb:' + encodeURIComponent(word), personal[word]);
  }
  storage.storeProgress(uid, personal);
  const existing = storage.settings(uid);
  const added = Object.fromEntries(Object.entries(storage.settings('')).filter(([name]) => !(name in existing)));
  if (Object.keys(added).length) {
    storage.storeSettings(uid, { ...added, ...existing });
    storage.queue(uid, 'settings', added);
  }
  localStorage.setItem(migrationKey, uid);
  return true;
}

if (importButton) {
  importButton.addEventListener('click', async () => {
    const uid = auth.currentUser?.uid;
    if (!uid) return;
    importButton.disabled = true;
    signingIn = true;
    try {
      await running;
      if (!importLocalProgress(uid, false)) return;
      setStatus('Переношу карточки в твой Google-аккаунт…');
      await flush(uid);
      location.reload();
    } catch {
      setStatus('Карточки восстановлены в этом браузере. Отправлю их в Firebase, когда подключение восстановится.');
    } finally {
      signingIn = false;
      importButton.disabled = false;
      importButton.hidden = !canImportLocalProgress(uid);
      schedule();
    }
  });
}

if (signIn) {
  signIn.closest('section').hidden = false;
  signIn.disabled = false;
  signIn.addEventListener('click', async () => {
    signingIn = true;
    signIn.disabled = true;
    let user;
    try {
      const provider = new GoogleAuthProvider();
      provider.setCustomParameters({ prompt: 'select_account' });
      ({ user } = await signInWithPopup(auth, provider));
      remember(user);
      importLocalProgress(user.uid);
      setStatus('Загружаю учебный прогресс…');
      try {
        await pull(user.uid);
        await flush(user.uid);
      } catch {
        sessionStorage.setItem('verbo:cloud-pending-notice', '1');
      }
      location.assign(Verbo.link('home'));
    } catch {
      setStatus(user ? 'Не удалось сохранить сеанс в браузере.' : 'Вход через Google не завершён. Попробуйте ещё раз.');
    } finally {
      signingIn = false;
      signIn.disabled = false;
    }
  });
}

if (signOutButton) {
  const profile = window.VerboRememberedProfile?.profile();
  const local = window.VerboRememberedProfile?.local();
  if (profile?.name) {
    const label = document.querySelector('[data-verbo-nickname]');
    if (label) label.textContent = profile.name;
  }
  if (profile?.name || local || storage.activeAccount()) signOutButton.hidden = false;
  const migrationLink = document.getElementById('verbo-cloud-signin');
  if (migrationLink && (profile?.name || local) && !storage.activeAccount()) {
    migrationLink.href = Verbo.link('auth') + '?sync=google';
    migrationLink.hidden = false;
  }
  signOutButton.addEventListener('click', async () => {
    try {
      if (auth.currentUser) await signOut(auth);
      storage.activate('');
      window.VerboRememberedProfile?.clear();
      location.replace(Verbo.link('landing'));
    } catch {
      setStatus('Выход не завершён. Попробуйте снова.');
    }
  });
}

onAuthStateChanged(auth, async user => {
  if (signingIn || signIn) return;
  if (!user && storage.activeAccount()) {
    storage.activate('');
    window.VerboRememberedProfile?.clear();
    location.replace(Verbo.link('landing'));
    return;
  }
  if (!user) {
    // A remembered Google profile without a live Firebase session means sync is silently off
    // (for example on another computer). Send the user to sign-in once per tab session.
    let staleUid = '';
    try { staleUid = JSON.parse(localStorage.getItem(profileKey) || 'null')?.uid || ''; } catch { /* ignore */ }
    if (staleUid && !sessionStorage.getItem('verbo:sync-signin-prompted')) {
      sessionStorage.setItem('verbo:sync-signin-prompted', '1');
      location.replace(Verbo.link('auth') + '?sync=google');
    }
    return;
  }
  const old = storage.activeAccount();
  remember(user);
  if (importButton) importButton.hidden = !canImportLocalProgress(user.uid);
  if (old !== user.uid) {
    try { await pull(user.uid); } catch { /* The account cache remains available. */ }
    location.reload();
    return;
  }
  if (sessionStorage.getItem('verbo:cloud-pending-notice')) {
    sessionStorage.removeItem('verbo:cloud-pending-notice');
    setStatus('Не удалось загрузить прогресс из Firebase. Повторю синхронизацию.');
  }
  schedule();
});

window.addEventListener('verbo-cloud-change', schedule);
window.addEventListener('online', schedule);
window.addEventListener('focus', schedule);
window.setInterval(schedule, 30000);
