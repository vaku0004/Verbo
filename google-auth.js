(() => {
  const profileKey = 'verbo:google-profile:v1';
  const signIn = document.getElementById('verbo-google-signin');
  const signOut = document.getElementById('verbo-google-signout');

  if (signOut) {
    try {
      const profile = JSON.parse(localStorage.getItem(profileKey) || 'null');
      const local = window.VerboRememberedProfile?.local();
      if (typeof profile?.name === 'string' && profile.name) {
        const label=document.querySelector('[data-verbo-nickname]');
        if(label) label.textContent=profile.name;
      } else if (!local) return;
      signOut.hidden = false;
      signOut.addEventListener('click', () => {
        window.VerboRememberedProfile?.clear();
        localStorage.removeItem(profileKey);
        location.replace(Verbo.link('landing'));
      });
    } catch { /* Storage unavailable. */ }
    return;
  }

  const clientId = window.VerboGoogleClientId;
  if (!signIn || typeof clientId !== 'string' || !/^[a-z\d-]+\.apps\.googleusercontent\.com$/i.test(clientId)) return;
  const status = document.getElementById('verbo-google-status');
  signIn.closest('section').hidden = false;
  signIn.disabled = true;

  function showStatus(message) {
    status.textContent = message;
    status.hidden = !message;
  }

  function finish(message) {
    signIn.disabled = false;
    showStatus(message);
  }

  async function complete(response) {
    if (!response.access_token) {
      finish('Вход через Google не завершён. Попробуйте ещё раз.');
      return;
    }
    try {
      const info = await fetch('https://openidconnect.googleapis.com/v1/userinfo', {
        headers: { Authorization: 'Bearer ' + response.access_token },
        credentials: 'omit',
        cache: 'no-store',
        signal: AbortSignal.timeout(10000)
      });
      if (!info.ok) throw Error('Google profile unavailable');
      const account = await info.json();
      if (typeof account.sub !== 'string' || !account.sub) throw Error('Missing Google account identifier');
      const name = (typeof account.name === 'string' ? account.name.trim().slice(0, 80) : '') || 'Профиль Google';
      localStorage.setItem(profileKey, JSON.stringify({ name }));
      location.assign(Verbo.link('home'));
    } catch {
      finish('Не удалось сохранить профиль Google. Попробуйте ещё раз или выберите локальный профиль.');
    }
  }

  const googleScript = document.createElement('script');
  googleScript.src = 'https://accounts.google.com/gsi/client';
  googleScript.async = true;
  googleScript.addEventListener('load', () => {
    const oauth = window.google?.accounts?.oauth2;
    if (!oauth) {
      showStatus('Google временно недоступен.');
      return;
    }
    const client = oauth.initTokenClient({
      client_id: clientId,
      scope: 'openid profile',
      include_granted_scopes: false,
      callback: complete,
      error_callback: () => finish('Окно входа закрыто или заблокировано. Попробуйте ещё раз.')
    });
    signIn.disabled = false;
    signIn.addEventListener('click', () => {
      showStatus('');
      signIn.disabled = true;
      try { client.requestAccessToken({ prompt: 'select_account' }); }
      catch { finish('Не удалось открыть окно Google. Попробуйте ещё раз.'); }
    });
  }, { once: true });
  googleScript.addEventListener('error', () => showStatus('Не удалось загрузить вход через Google.'), { once: true });
  document.head.append(googleScript);
})();
