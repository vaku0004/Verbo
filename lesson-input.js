(() => {
  const frenchLetters = 'à â æ ç é è ê ë î ï ô œ ù û ü ÿ'.split(' ');
  const retryFormat = new Intl.DateTimeFormat('ru', {
    day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit'
  });
  let accentDialog;
  let accentTarget;

  function showAccents(input) {
    if (input.readOnly || !input.isConnected || accentDialog?.open) return;
    if (!accentDialog) {
      accentDialog = document.createElement('dialog');
      accentDialog.className = 'verbo-accent-dialog';
      accentDialog.setAttribute('aria-labelledby', 'verbo-accent-title');
      accentDialog.innerHTML = '<h2 id="verbo-accent-title">Французские буквы</h2>';
      const letters = document.createElement('div');
      letters.className = 'verbo-accent-letters';
      frenchLetters.forEach(letter => {
        const button = document.createElement('button');
        button.type = 'button';
        button.textContent = letter;
        button.addEventListener('click', () => {
          const { field, start, end } = accentTarget;
          accentDialog.close();
          if (!field.isConnected || field.readOnly) return;
          field.focus({ preventScroll: true });
          field.setRangeText(letter, start, end, 'end');
          field.dispatchEvent(new Event('input', { bubbles: true }));
        });
        letters.appendChild(button);
      });
      const close = document.createElement('button');
      close.type = 'button';
      close.className = 'verbo-accent-close';
      close.textContent = 'Закрыть';
      close.addEventListener('click', () => accentDialog.close());
      accentDialog.append(letters, close);
      document.body.appendChild(accentDialog);
    }
    accentTarget = { field: input, start: input.selectionStart, end: input.selectionEnd };
    accentDialog.showModal();
  }

  function accentTrigger(input) {
    const trigger = document.createElement('button');
    trigger.type = 'button';
    trigger.textContent = 'é';
    trigger.className = 'verbo-accent-trigger';
    trigger.setAttribute('aria-label', 'Вставить французскую букву · ' + input.getAttribute('aria-label'));
    trigger.setAttribute('aria-haspopup', 'dialog');
    trigger.addEventListener('click', () => showAccents(input));

    let timer;
    let origin;
    function cancelPress() {
      clearTimeout(timer);
      timer = undefined;
    }
    input.addEventListener('pointerdown', event => {
      if (!event.isPrimary || event.button !== 0) return;
      cancelPress();
      origin = { x: event.clientX, y: event.clientY };
      timer = setTimeout(() => {
        timer = undefined;
        showAccents(input);
      }, 500);
    });
    input.addEventListener('pointermove', event => {
      if (timer !== undefined && Math.hypot(event.clientX - origin.x, event.clientY - origin.y) > 10) cancelPress();
    });
    ['pointerup', 'pointercancel', 'pointerleave', 'blur'].forEach(type => input.addEventListener(type, cancelPress));
    input.addEventListener('contextmenu', event => {
      if (accentDialog?.open || (timer !== undefined && event.pointerType === 'touch')) event.preventDefault();
    });
    input.addEventListener('keydown', event => {
      if (event.altKey && event.key === 'ArrowDown') {
        event.preventDefault();
        showAccents(input);
      }
    });
    return trigger;
  }

  function renderFormRow(item, tense, index) {
    const row = document.createElement('div');
    row.setAttribute('data-component-id', 'input-field-text');
    row.setAttribute('data-component-type', 'input-field');
    row.setAttribute('data-component-variant', 'text');
    const isRight = item.review?.correct === true;
    const isWrong = item.review?.correct === false;

    row.className = 'verbo-form-row flex items-center gap-gutter-xs border-b pb-gutter-xs '
      + (isWrong ? 'border-light-error' : isRight ? 'border-success' : 'border-light-outline-variant focus-within:border-light-primary');

    const pronoun = document.createElement('span');
    pronoun.className = 'verbo-form-pronoun font-label text-label-sm shrink-0 '
      + (isWrong ? 'text-light-error' : 'text-light-on-surface-variant');
    pronoun.textContent = item.pronoun;

    const input = document.createElement('input');
    input.id = 'verbo-form-' + tense.id + '-' + index;
    input.type = 'text';
    input.value = item.value;
    input.placeholder = '…';
    input.setAttribute('aria-label', tense.name + ' · ' + item.pronoun);
    input.readOnly = isRight || isWrong;
    input.autocomplete = 'off';
    input.spellcheck = false;
    input.className = 'w-full min-w-0 bg-transparent border-0 p-0 font-body text-body-md focus:ring-0 '
      + (isWrong ? 'text-light-error' : isRight ? 'text-success font-semibold' : 'text-light-on-surface placeholder:text-light-on-surface-variant');

    input.addEventListener('input', () => {
      if (!input.readOnly) item.value = input.value;
    });

    row.append(pronoun, input);
    if (!input.readOnly) row.appendChild(accentTrigger(input));
    if (isWrong) input.setAttribute('aria-invalid', 'true');
    return row;
  }

  function withRetryTooltip(button, tense) {
    const now = Date.now();
    const deadlines = new Map();
    tense.forms.forEach(({ pronoun, review }) => {
      const retryAt = Verbo.rowRetryAt(review);
      if (retryAt <= now) return;
      const minute = Math.ceil(retryAt / 60000) * 60000;
      if (!deadlines.has(minute)) deadlines.set(minute, []);
      deadlines.get(minute).push(pronoun);
    });
    if (!deadlines.size) return button;

    const wrapper = document.createElement('div');
    wrapper.className = 'verbo-check-retry';
    const tooltip = document.createElement('div');
    tooltip.id = 'verbo-retry-' + tense.id;
    tooltip.className = 'verbo-retry-tooltip';
    tooltip.setAttribute('role', 'tooltip');
    const status = document.createElement('div');
    status.textContent = button.disabled ? 'Попытка пока закрыта' : 'Некоторые строки пока закрыты';
    tooltip.appendChild(status);

    [...deadlines].sort(([a], [b]) => a - b).forEach(([minute, pronouns]) => {
      const line = document.createElement('div');
      const time = document.createElement('time');
      time.dateTime = new Date(minute).toISOString();
      time.textContent = retryFormat.format(minute);
      const caption = deadlines.size === 1 ? 'Повтор с ' : pronouns.join(', ') + ' · ';
      line.append(caption, time);
      tooltip.appendChild(line);
    });

    const target = button.disabled ? wrapper : button;
    if (button.disabled) {
      wrapper.tabIndex = 0;
      wrapper.setAttribute('role', 'group');
      wrapper.setAttribute('aria-label', button.textContent);
      wrapper.addEventListener('click', () => wrapper.focus());
    }
    target.setAttribute('aria-describedby', tooltip.id);
    wrapper.append(button, tooltip);
    return wrapper;
  }

  function watchCooldowns(getTenses, render, renderReviewLinks) {
    let timer;
    function update() {
      clearTimeout(timer);
      const now = Date.now();
      let changed = false;
      let nextRetry = Infinity;
      getTenses().forEach(({ forms }) => {
        changed = Verbo.expireErrors(forms, now) || changed;
        forms.forEach(form => {
          const deadline = Verbo.rowRetryAt(form.review);
          if (deadline > now) nextRetry = Math.min(nextRetry, deadline);
        });
      });
      if (Number.isFinite(nextRetry)) timer = setTimeout(refresh, Math.max(0, nextRetry - Date.now()));
      return changed;
    }
    function refresh() {
      if (!update()) {
        renderReviewLinks();
        return;
      }
      const field = accentDialog?.open ? accentTarget.field : document.activeElement;
      const focused = field?.id.startsWith('verbo-form-') ? field : null;
      const selection = focused && [focused.selectionStart, focused.selectionEnd];
      if (accentDialog?.open) accentDialog.close();
      render();
      const replacement = focused && document.getElementById(focused.id);
      if (replacement) {
        replacement.focus({ preventScroll: true });
        replacement.setSelectionRange(...selection);
      }
    }
    window.addEventListener('focus', refresh);
    window.addEventListener('pageshow', refresh);
    return update;
  }

  window.VerboLessonInput = { renderFormRow, watchCooldowns, withRetryTooltip };
})();
