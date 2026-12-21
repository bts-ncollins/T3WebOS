'use strict';

const actions = (() => {
  const get = (id) => document.getElementById(id);
  const dialog = get('actions'),
    tabs = get('actTabs'),
    content = get('actContent'),
    status = get('actStatus');
  const triggers = document.querySelectorAll('.act');
  let reader;
  let state,
    threadId,
    loadedSignal,
    shellSettled,
    refreshRequests,
    inboxSignal,
    page,
    revision = 0,
    busy = false,
    undo,
    waiting = 0;
  const current = () => threads.find((t) => t.id === threadId && !t.deletedAt && !t.archivedAt);
  const signalFor = (t) =>
    JSON.stringify([
      isSettled(t),
      t.activeRunId,
      t.modelSelection,
      t.pendingRuntimeRequest?.id,
      t.hasActionableProposedPlan,
      t.pendingGuestMessageCount,
    ]);
  const writable = () => typeof canOperate === 'function' && canOperate();
  const count = () =>
    state
      ? state.requests.length +
        state.special.length +
        state.guests.length +
        Number(!!state.plan) +
        (state.workflow?.questions.length || 0)
      : 0;
  const labels = {
    review: 'Requests',
    write: 'Message',
    runs: 'Run & queue',
    thread: 'Thread',
    inbox: 'All threads',
    create: 'New thread',
    session: 'TV session',
  };
  const symbols = { review: '?', write: '↗', runs: '▷', thread: '☆', inbox: '≡', create: '＋', session: '◉' };
  const available = () =>
    threads
      .filter((t) => !t.deletedAt && !t.archivedAt)
      .sort((a, b) => rank(a) - rank(b) || Date.parse(b.updatedAt) - Date.parse(a.updatedAt));

  function element(tag, text, style = '', parent = content) {
    const el = document.createElement(tag);
    el.className = style;
    el.textContent = text;
    parent.append(el);
    return el;
  }
  const note = (text, style) => element('div', text, style);
  const heading = (text, tone = 'ice') => note(text, 'actHeading ' + tone);
  function button(text, fn, style = '', parent = content) {
    const el = element('button', text, style, parent);
    el.onclick = () => {
      if (busy) return;
      try {
        fn(el);
      } catch (error) {
        status.textContent = error.message;
      }
    };
    return el;
  }
  function field(label, value = '', rows = 2) {
    const el = element('textarea', '', '');
    el.rows = rows;
    el.placeholder = label;
    el.setAttribute('aria-label', label);
    el.value = value;
    el.autocomplete = 'off';
    return el;
  }
  function focus(el) {
    if (!el) return;
    el.focus({ preventScroll: true });
    el.scrollIntoView({ block: 'nearest' });
  }
  function hint() {
    status.textContent = writable() ? '' : 'Read only   ·   Open TV session to change access';
  }
  // Keep navigation visible even when a warning or validation error takes the status line.
  function actionKeys() {
    const el = document.activeElement;
    const keys = (...items) => keyGuide('actKeys', ...items);
    if (busy) return keys();
    if (reader) return keys(['↑ ↓', 'Scroll'], ['OK', 'Latest'], ['← / Back', 'Agents'], ['Blue', 'Refresh']);
    const close = ['Back', 'Close'];
    const refresh = ['Blue', 'Refresh'];
    if (el.tagName === 'TEXTAREA')
      return keys(['↑', 'Prev at start'], ['↓', 'Next at end'], ['Back', 'Menu'], ['Blue', 'Reset']);
    const select = el.tagName === 'BUTTON' && ['OK', 'Select'];
    if (undo) {
      const decision = el === content ? null : ['OK', el === content.lastElementChild ? 'Confirm' : 'Cancel'];
      return keys(['↑ ↓', 'Review'], decision, ['← / Back', 'Go back'], ['Blue', 'Reset']);
    }
    if (tabs.contains(el))
      return keys(['↑ ↓', 'Menu'], ['OK / →', 'Open'], ['← / Back', 'Close'], refresh);
    if (el === get('actClose')) return keys(['↑', 'Menu'], ['OK / Back', 'Close']);
    keys(['↑ ↓', el === content ? 'Scroll' : 'Move'], select, activeTab() && ['←', 'Menu'], close, refresh);
  }
  dialog.addEventListener('focusin', actionKeys);
  function context(t) {
    get('actContext').textContent = t
      ? (projects.get(t.projectId) || 'No project') + '   /   ' + (t.runtimeMode || 'T3 Code')
      : 'T3 CODE   /   ' + (writable() ? 'INTERACTIVE' : 'READ ONLY');
    get('actTitle').textContent = t ? t.title || 'Untitled' : labels[page];
  }
  function setBadge(name, value) {
    const tab = tabs.querySelector('[data-tab="' + name + '"]');
    if (!tab) return;
    const badge = tab.querySelector('.badge');
    if (!value) badge?.remove();
    else if (badge) badge.textContent = value;
    else element('span', value, 'badge', tab);
  }
  function menu() {
    tabs.replaceChildren();
    for (const name of Object.keys(labels)) {
      if (!state && !['inbox', 'create', 'session'].includes(name)) continue;
      const badge =
        name === 'review' ? count() : name === 'inbox' ? waiting : name === 'runs' ? state.queue.length : 0;
      const tab = button(
        '',
        () => {
          if (name !== page || undo || reader || !content.children.length) show(name);
          enterContent();
        },
        '',
        tabs,
      );
      tab.dataset.tab = name;
      element('span', symbols[name], '', tab);
      element('span', labels[name], '', tab);
      setBadge(name, badge);
    }
  }
  const activeTab = () => tabs.querySelector('[aria-pressed=true]');
  const first = () => content.querySelector('button:not(:disabled),textarea');
  function enterContent() {
    const el = first();
    if (!el || el.getBoundingClientRect().top > content.getBoundingClientRect().bottom)
      content.focus({ preventScroll: true });
    else focus(el);
  }
  function show(name) {
    stopReader();
    // Refresh on navigation so a change elsewhere doesn't erase a message draft.
    if ((name === 'review' || name === 'thread') && refreshRequests) return load(threadId, name);
    revision++;
    page = name;
    undo = null;
    dialog.dataset.page = name;
    for (const tab of tabs.children) tab.setAttribute('aria-pressed', String(tab.dataset.tab === name));
    context(['session', 'create', 'inbox'].includes(name) ? null : state.thread);
    content.replaceChildren();
    hint();
    ({ review, write, runs, thread, inbox, create, session })[page]();
    content.scrollTop = 0;
    activeTab()?.focus({ preventScroll: true });
  }

  async function load(id, preferred, kitten) {
    stopReader();
    const turn = ++revision;
    threadId = id;
    refreshRequests = false;
    page = null;
    state = undo = null;
    menu();
    const t = current();
    if (!t) return show('inbox');
    loadedSignal = signalFor(t);
    shellSettled = isSettled(t);
    context(t);
    content.replaceChildren();
    note('Checking thread…');
    status.textContent = '';
    get('actClose').focus();
    try {
      const data = await getInteractionState(t);
      if (turn !== revision) return;
      // The live feed may have changed while the detailed request was in flight.
      const latest = current();
      if (!latest) return show('inbox');
      if (isSettled(latest) !== shellSettled) return load(id, preferred);
      state = data;
      if (kitten && !state.conversations.some(a=>a.childThreadId===kitten.childThreadId))
        state.conversations.unshift(kitten);
      menu();
      show(preferred || (!state.settled && (count() || needsInput(latest)) ? 'review' : 'write'));
      if (kitten) [...content.querySelectorAll('button')].find(b=>b.dataset.child===kitten.childThreadId)?.click();
    } catch {
      if (turn !== revision) return;
      content.replaceChildren();
      note('Could not load this thread. Check the connection or choose another thread.');
      focus(button('Retry', () => load(id)));
    }
  }

  function open() {
    if (dialog.open) return;
    dialog.showModal();
    load(selected || (view === 'multi' ? multi.threadId : view === 'city' ? target?.id : view === 'duty' ? dutyId : sceneId));
  }
  function close() {
    if (busy) return;
    stopReader();
    revision++;
    undo = state = null;
    content.replaceChildren();
    dialog.close();
    draw();
  }
  function back() {
    if (busy) return;
    if (reader) return stopReader(true);
    if (undo) undo();
    else close();
  }

  // Retain the actual form, including selection and unsent text, during review.
  function confirmAction(title, detail, send) {
    const saved = [...content.children],
      scroll = content.scrollTop,
      previous = document.activeElement;
    undo = () => {
      undo = null;
      content.replaceChildren(...saved);
      content.scrollTop = scroll;
      hint();
      focus(previous);
    };
    content.replaceChildren();
    status.textContent = '';
    heading('Check before sending', 'gold');
    note(title, 'actQuestion');
    note(detail, 'actDetail');
    const cancel = button('←   Go back', () => undo());
    button(
      'Confirm   ·   ' + title,
      async () => {
        busy = true;
        actionKeys();
        dialog.setAttribute('aria-busy', 'true');
        status.textContent = 'Waiting for T3…';
        try {
          await send();
          undo = null;
          content.replaceChildren();
          heading('✓   Accepted by T3', 'mint');
          note(title, 'actQuestion');
          focus(button('Return to screen', close, 'mint'));
          button('Refresh actions', () => load(threadId));
          status.textContent = '';
        } catch (error) {
          undo = null;
          content.replaceChildren();
          heading('Check thread', 'gold');
          note(error.message);
          focus(button('Refresh actions', () => load(threadId)));
          status.textContent = 'Nothing will be retried automatically.';
        } finally {
          // A receipt (including an uncertain outcome) invalidates the old action list.
          tabs.replaceChildren();
          state = page = null;
          busy = false;
          actionKeys();
          dialog.removeAttribute('aria-busy');
          if (document.hidden) close();
        }
      },
      'gold',
    );
    content.scrollTop = 0;
    if (cancel.getBoundingClientRect().bottom > content.getBoundingClientRect().bottom)
      content.focus({ preventScroll: true });
    else focus(cancel);
  }
  function action(label, make, style = '') {
    const el = button(
      label,
      () => {
        const { detail, command, method, before } = make();
        const id = threadId,
          version = actionVersion(state);
        confirmAction(label, detail, async () => {
          const t = current();
          if (
            !t ||
            version !== actionVersion(await getInteractionState(t)) ||
            !current() ||
            (page === 'review' && isSettled(current()))
          )
            throw Error('This thread changed. Review the latest state before sending.');
          if (before) {
            await operate({ ...before, threadId: id, commandId: actionId() });
          }
          try {
            const payload = method
              ? method.startsWith('workflows.')
                ? command
                : { threadId: id, ...command }
              : { ...command, threadId: id, commandId: actionId() };
            await operate(payload, method);
          } catch (error) {
            if (before) throw Error('Plan mode was turned off. Check whether implementation started.');
            throw error;
          }
        });
      },
      style,
    );
    el.disabled = !writable();
    return el;
  }
  const simple = (label, command, detail, style, method) =>
    action(label, () => ({ command, detail, method }), style);

  const waitingIds = () =>
    JSON.stringify(
      threads
        .filter((t) => !t.deletedAt && !t.archivedAt && needsInput(t))
        .map((t) => t.id)
        .sort(),
    );
  function inbox() {
    inboxSignal = waitingIds();
    heading('Needs input   ·   ' + waiting, 'gold');
    let other = false;
    for (const t of available()) {
      if (!other && !needsInput(t)) {
        heading('Other threads');
        other = true;
      }
      const row = button(
        (projects.get(t.projectId) || 'No project') + '    /    ' + (t.title || 'Untitled'),
        () => load(t.id),
        needsInput(t) ? 'gold' : '',
      );
      row.dataset.threadId = t.id;
    }
    if (!content.children[1]) note('No open threads');
  }
  function session() {
    heading(writable() ? 'Interactive access' : 'Read-only access');
    note(
      'To switch access, forget this session and pair again from the T3 computer. Use pair for viewing or pair-interactive to enable actions.',
    );
    note(
      'Anyone using this TV can use the paired permissions. Forgetting the TV removes local access. Revoke old sessions in T3 settings.',
      'actDetail',
    );
    button(
      'Forget this TV session',
      () => {
        if (confirm('Remove the saved session and return to pairing?')) disconnect();
      },
      'rose',
    );
  }

  function write() {
    const { active } = state;
    heading(active ? 'Send while working' : 'Send a message', 'mint');
    const input = field('Write to this thread…', '', 4);
    const send = (title, mode, description, style) =>
      action(
        title,
        () => {
          const text = input.value.trim();
          if (!text) throw Error('Write a message first.');
          return { detail: description + '\n\n' + text, command: dispatchMessage(text, mode, active) };
        },
        style,
      );
    if (active) {
      send('Queue for later', 'queue_after_active', 'Send after the active run.', 'mint');
      send('Steer now', 'steer_active', 'Guide the current run without stopping it.', 'ice');
      send(
        'Interrupt & restart',
        'restart_active',
        'Interrupt the current run and start again with this message.',
        'rose',
      );
    } else send('Send now', 'start_immediately', 'Start a new run.', 'mint');
  }

  function review() {
    if (state.settled) {
      note('This thread is settled. Unsettle it under Thread to see pending requests.');
      return;
    }
    if (!count())
      note(
        current() && needsInput(current())
          ? 'Request details unavailable. Refresh or check T3 on your computer.'
          : 'No pending requests. Open Message to send a follow-up.',
      );
    for (const req of state.requests) {
      const item = req.item,
        cap = req.responseCapability;
      if (!item || !['live', 'message'].includes(cap?.type)) {
        heading(approvalKinds.get(req.kind) || 'Provider request', 'gold');
        note(cap?.reason || 'Open T3 on your computer to handle this request.');
      } else if (req.kind === 'user_input' && item.type === 'user_input_request' && item.questions?.length)
        questions(req);
      else if (
        approvalKinds.has(req.kind) &&
        item.type === 'approval_request' &&
        item.requestKind === req.kind &&
        cap.type === 'live'
      )
        approval(req);
      else note('Open T3 on your computer to check this request.');
    }
    if (state.plan) plan();
    for (const g of state.guests) {
      heading('Guest message', 'lilac');
      const detail = g.text + '\n' + (g.attachments || []).map((a) => a.name).join('\n');
      note(detail, 'actDetail');
      simple(
        'Send to agent',
        dispatchMessage('', state.active ? 'queue_after_active' : 'start_immediately', state.active, {
          guestMessageId: g.id,
        }),
        detail,
        'mint',
      );
      simple('Dismiss', { type: 'thread.guest-message.dismiss', guestMessageId: g.id }, detail);
    }
    for (const item of state.special) special(item);
    for (const q of state.workflow?.questions || []) workflowQuestion(q);
    button('Refresh requests', () => load(threadId, 'review'));
  }
  function approval({ id, item, kind, responseCapability }) {
    heading((item.appName ? item.appName + '   /   ' : '') + approvalKinds.get(kind), 'gold');
    const hooks = item.pushHooks;
    const detail = [
      item.prompt,
      item.reason,
      hooks &&
        [
          'Branch  ' + hooks.branch,
          ...hooks.files,
          ...hooks.commands.map((c) => c.name + '   ' + c.command),
        ].join('\n'),
      item.fullAccessOverride && 'Full access override · ' + item.fullAccessOverride,
    ]
      .filter(Boolean)
      .join('\n\n');
    if (!detail) {
      note('No details supplied. Review on your computer.');
      return;
    }
    note(detail, 'actDetail');
    const feedback = responseCapability.supportsFeedback
      ? field('Optional feedback when declining', '', 1)
      : null;
    const options =
      item.options ??
      ['accept', 'acceptForSession', 'decline', 'cancel'].map((decision) => ({
        decision,
        label: decisions[decision],
      }));
    for (const { decision, label, warning, scope } of options) {
      if (!Object.hasOwn(decisions, decision)) continue;
      if (warning) note(warning, 'actWarn');
      if (scope === 'project' && decision === 'acceptAlways') {
        note(label + ' · Change project permissions on your computer.');
        continue;
      }
      const caption = label === decisions[decision] ? label : label + '  ·  ' + decisions[decision];
      action(
        caption,
        () => {
          const text = decision === 'decline' && feedback?.value.trim();
          return {
            detail: [detail, warning, text].filter(Boolean).join('\n\n'),
            command: {
              type: 'runtime-request.respond',
              requestId: id,
              decision,
              ...(text ? { feedback: text } : {}),
            },
          };
        },
        decision === 'accept'
          ? 'mint'
          : decision === 'decline'
            ? 'rose'
            : decision.startsWith('accept')
              ? 'gold'
              : '',
      );
    }
  }
  function questions({ id, item, responseCapability }) {
    const fields = item.questions.map((q, index) => {
      heading(index + 1 + ' / ' + item.questions.length + '     ' + q.header, 'ice');
      note(q.question, 'actQuestion');
      if (q.multiSelect || q.required === false)
        note(
          (q.multiSelect ? 'Choose several' : 'Choose one') +
            (q.required === false ? '   ·   Optional' : '') +
            (q.minSelections ? '   ·   Minimum ' + q.minSelections : ''),
          'actHint',
        );
      const picks = new Set(),
        choices = [];
      let custom;
      const paint = () => choices.forEach(([o, el]) => el.setAttribute('aria-pressed', String(picks.has(o))));
      for (const o of q.options) {
        if (q.initialAnswer !== undefined && q.initialAnswer === (o.value ?? o.label)) picks.add(o);
        const el = button(
          o.label,
          () => {
            if (picks.has(o)) picks.delete(o);
            else {
              if (!q.multiSelect) {
                picks.clear();
                if (custom) custom.value = '';
              }
              picks.add(o);
            }
            paint();
            hint();
          },
          'choice',
        );
        if (o.description) element('div', o.description, 'choiceDescription', el);
        if (o.preview) element('div', o.preview, 'choiceDescription', el);
        choices.push([o, el]);
      }
      paint();
      if (!q.options.length || q.allowCustomAnswer !== false) {
        custom = field(
          q.options.length ? 'Or type your own answer' : 'Type your answer',
          picks.size ? '' : q.initialAnswer || '',
          1,
        );
        custom.oninput = () => {
          if (!q.multiSelect && custom.value.trim()) {
            picks.clear();
            paint();
          }
        };
      }
      return { question: q, picks, custom };
    });
    action(
      'Send answers',
      () => {
        const { answers, summary } = answerQuestions(fields);
        if (!Object.keys(answers).length) throw Error('Give an answer or dismiss this request.');
        return {
          detail: summary,
          command: { type: 'runtime-request.respond', requestId: id, answers, ...author },
        };
      },
      'ice',
    );
    const asyncQuestion = responseCapability.type === 'message';
    simple(
      asyncQuestion ? 'Dismiss' : 'Cancel question',
      asyncQuestion
        ? { type: 'thread.user-input.dismiss', requestId: id }
        : { type: 'runtime-request.respond', requestId: id, decision: 'cancel' },
      'Close without an answer.\n' + item.questions.map((q) => q.question).join('\n'),
    );
  }

  function plan() {
    const { plan: p, active, thread } = state;
    heading('Proposed plan', 'lilac');
    if (!p.markdown) {
      note('Review the full plan on your computer.');
      return;
    }
    note(p.markdown, 'actDetail');
    if (!active)
      action(
        'Implement plan',
        () => ({
          detail: 'Start implementation in this thread and leave plan mode.\n\n' + p.markdown,
          before:
            thread.interactionMode === 'plan'
              ? { type: 'thread.interaction-mode.set', interactionMode: 'default' }
              : undefined,
          command: dispatchMessage('Implement this plan.\n\n' + p.markdown, 'start_immediately', null, {
            sourcePlanRef: { threadId, planId: p.id },
          }),
        }),
        'lilac',
      );
    const input = field('What would you change?');
    action('Ask for changes', () => {
      const text = input.value.trim();
      if (!text) throw Error('Describe your changes first.');
      return {
        detail: text,
        command: dispatchMessage(text, active ? 'queue_after_active' : 'start_immediately', active),
      };
    });
  }

  function special(item) {
    const turnItemId = item.id;
    if (item.type === 'feedback_request') {
      const p = item.preview;
      heading('Agent feedback', 'lilac');
      const report = [
        p.subject,
        p.expected,
        p.actual,
        p.workaround,
        p.trace && JSON.stringify(p.trace, null, 2),
      ]
        .filter(Boolean)
        .join('\n\n');
      note(report, 'actDetail');
      simple(
        'Share report',
        { turnItemId, answer: 'send', includeConversation: false },
        'Send feedback without the conversation.\n' + report,
        'lilac',
        'agentFeedback.answerRequest',
      );
      simple(
        'Decline report',
        { turnItemId, answer: 'decline' },
        p.subject,
        '',
        'agentFeedback.answerRequest',
      );
    } else if (item.type === 'handoff_request') {
      heading('Move to another environment', 'lilac');
      const detail = [item.label, item.environmentId, item.projectId, item.continuationPrompt]
        .filter(Boolean)
        .join('\n');
      note(detail, 'actDetail');
      let found = false;
      for (const dest of state.destinations || []) {
        if (item.environmentId && item.environmentId !== dest.environmentId) continue;
        const choices = dest.projectSelectionRequired
          ? dest.projectChoices || []
          : [{ id: dest.projectId || item.projectId }];
        for (const project of choices) {
          if (item.projectId && item.projectId !== project.id) continue;
          const label = [dest.label, project.title].filter(Boolean).join(' / ');
          simple(
            'Accept handoff · ' + label,
            { turnItemId, environmentId: dest.environmentId, projectId: project.id },
            [label, project.workspaceRoot, detail].filter(Boolean).join('\n'),
            'lilac',
            'threadHandoff.start',
          );
          found = true;
        }
      }
      if (!found) note('Choose a destination on your computer.');
      simple('Decline handoff', { turnItemId }, detail, '', 'threadHandoff.cancel');
    } else if (item.type === 'secret_request') {
      heading('Private input   /   ' + item.label, 'gold');
      note(item.reason);
      note(
        'Enter credentials privately on the T3 computer. This TV uses an unencrypted connection.',
        'actDetail',
      );
      simple(
        'Decline request',
        { turnItemId, answer: { type: 'decline' } },
        item.label,
        '',
        'secrets.answerRequest',
      );
    } else {
      heading('Link a machine', 'gold');
      note([item.label, item.reason, item.requestedAccess].filter(Boolean).join('\n'), 'actDetail');
      note(
        'Review the device and approve or decline in T3 on your computer. TV pairing does not grant access management.',
      );
    }
  }

  function workflowQuestion({ runId, name, request }) {
    heading('Workflow   /   ' + state.workflow.title, 'lilac');
    const title = request?.title || name;
    note(title, 'actQuestion');
    if (request?.data?.body) note(request.data.body, 'actDetail');
    const choices = Array.isArray(request?.choices)
      ? request.choices.filter((v) => typeof v === 'string')
      : [];
    if (!choices.length) {
      note('Review this workflow in T3 on your computer.');
      return;
    }
    const reason = field('Reason for this choice', '', 1);
    for (const choice of choices) {
      const detail =
        Array.isArray(request.choiceDetails) && request.choiceDetails.find((d) => d.value === choice);
      if (detail?.description) note(detail.description);
      action(
        choice,
        () => {
          const text = reason.value.trim();
          if (detail?.requireReason && !text) throw Error('This choice needs a reason.');
          return {
            detail: [title, choice, text].filter(Boolean).join('\n'),
            method: 'workflows.answer',
            command: { runId, name, choice, ...(text ? { reason: text } : {}) },
          };
        },
        'lilac',
      );
    }
  }

  function stopReader(restore = false) {
    if (!reader) return;
    const { stop, saved, scroll, previous, frame } = reader;
    reader = null;
    stop?.();
    clearTimeout(frame);
    if (restore) {
      context(state.thread);
      content.replaceChildren(...saved);
      content.scrollTop = scroll;
      hint();
      focus(previous);
    }
  }

  function readAgent(agent, previous) {
    const session = reader = { previous, saved: [...content.children], scroll: content.scrollTop };
    content.replaceChildren();
    get('actContext').textContent = 'Agent   /   ' + state.thread.title;
    get('actTitle').textContent = agent.title || agent.driver || 'Sub-agent';
    status.textContent = '';
    content.focus({ preventScroll: true });
    actionKeys();
    const id = agent.childThreadId;
    if (!id || id === threadId || agent.remoteChild) {
      heading('Task summary', 'gold');
      note(agent.remoteChild ? 'Open the remote environment in T3 to read this agent.' :
        'T3 has not linked a conversation to this agent.');
      if (agent.prompt) note(agent.prompt, 'actDetail');
      if (typeof agent.result === 'string') note(agent.result, 'actDetail');
      return;
    }
    const placeholder = note('Loading agent conversation…');
    const activityLine = note('', 'actHint');
    let blocks = [];
    session.stop = subscribeConversation(id, (rows, activity) => {
      session.rows = rows;
      session.activity = activity;
      session.frame ??= setTimeout(() => {
        session.frame = null;
        if (reader !== session) return;
        const follow = content.scrollTop + content.clientHeight >= content.scrollHeight - 5;
        const top = content.scrollTop;
        // Most frames only revise the last message. Leave the other text in
        // place so reading older replies doesn't rebuild the whole document.
        if (blocks.length !== session.rows.length ||
            blocks.some((block, i) => block.id !== session.rows[i].id)) {
          content.replaceChildren(placeholder);
          blocks = session.rows.map(row => ({
            id: row.id,
            label: heading('', row.role === 'user' ? 'lilac' : 'mint'),
            body: note('', 'agentText'),
          }));
          content.append(activityLine);
        }
        placeholder.hidden = !!blocks.length;
        if (!blocks.length) placeholder.textContent = 'No agent messages yet.';
        session.rows.forEach((row, i) => {
          const block = blocks[i];
          if (block.message === row) return;
          block.message = row;
          block.label.textContent = row.role === 'user' ? 'Task' : row.streaming ? 'Agent · writing' : 'Agent';
          block.body.textContent = row.text;
        });
        activityLine.hidden = !session.activity;
        if (activityLine.textContent !== session.activity) activityLine.textContent = session.activity || '';
        content.scrollTop = follow ? content.scrollHeight : top;
      }, 40);
    }, connection => {
      if (reader !== session) return;
      status.textContent = /403|404/.test(connection) ? 'Agent conversation unavailable. Check access in T3.' :
        'Read only   ·   ' + connection;
    });
  }

  function runs() {
    const { active, agents, queue, latest } = state;
    if (state.conversations.length) {
      heading('Agent conversations', 'lilac');
      for (const agent of state.conversations) {
        const linked = agent.childThreadId && agent.childThreadId !== threadId && !agent.remoteChild;
        const name = agent.title || agent.driver || 'Sub-agent';
        button((linked ? 'Read' : 'Summary') + '  ·  ' + name + '  ·  ' + agent.status,
          el => readAgent(agent, el), 'ice').dataset.child = agent.childThreadId || '';
      }
    }
    heading(active ? 'Live   /   ' + active.status : 'No active run', 'mint');
    if (active) {
      simple(
        'Interrupt run',
        { type: 'run.interrupt', runId: active.id },
        'Stop the current run. Queued messages may start.',
        'rose',
      );
      if (queue.length)
        simple(
          'Interrupt & hold queue',
          { type: 'run.interrupt', runId: active.id, holdQueue: true },
          'Stop the current run and hold queued messages.',
        );
      if (current()?.latestRunStopRequested)
        simple(
          'Force stop',
          { runId: active.id },
          'Release the unresponsive run. Unsaved work could be lost.',
          'rose',
          'orchestration.forceStopThread',
        );
    } else if (latest && ['failed', 'interrupted'].includes(latest.status)) {
      if (latest.workspacePreparation && !latest.startedAt && latest.status === 'failed')
        simple(
          'Retry preparation',
          { type: 'prepared-run.retry', runId: latest.id },
          'Retry workspace preparation.',
        );
      else
        simple(
          'Continue run',
          dispatchMessage('Continue', 'start_immediately', null, { manualContinuationOfRunId: latest.id }),
          'Continue the last ' + latest.status + ' run.',
          'mint',
        );
    }
    for (const a of agents) {
      if (a.workflow)
        simple(
          'Stop workflow  ·  ' + (a.workflow.name || a.title || a.driver),
          { subagentId: a.id },
          a.title || a.prompt,
          'rose',
          'orchestration.stopWorkflow',
        );
      else
        simple(
          'Stop agent  ·  ' + (a.title || a.driver),
          { type: 'subagent.stop', runId: a.runId, subagentId: a.id },
          a.prompt || a.title,
          'rose',
        );
    }
    if (active || queue.length || current()?.pendingBackgroundTasks?.length)
      simple(
        'Stop thread & delegated work',
        { type: 'thread.stop', stopDelegatedTasks: true },
        'Stop work across this thread, including delegated tasks. This can cancel pending work.',
        'rose',
      );
    if (state.workflowUnavailable) note('Check workflow status in T3 on your computer.');
    if (state.workflow && ['waiting', 'paused', 'running'].includes(state.workflow.status)) {
      const { runId, title, status } = state.workflow;
      heading('Workflow   /   ' + title, 'lilac');
      if (status === 'paused') simple('Resume workflow', { runId }, title, 'mint', 'workflows.resume');
      simple(
        'Cancel workflow',
        { runId },
        'Cancel the whole workflow, including other steps.\n' + title,
        'rose',
        'workflows.cancel',
      );
    }
    heading('Queue   /   ' + queue.length);
    if (queue.some((q) => q.queueHeld))
      simple('Resume queue', { type: 'queue.resume' }, 'Release the held queue.', 'ice');
    for (const [i, q] of queue.entries()) {
      const runId = q.id,
        text = q.message?.text;
      note(i + 1 + '   ·   ' + (q.queueHeld ? 'Held' : 'Queued'), 'actHint');
      const summary =
        [text, ...(q.message?.attachments || []).map((a) => a.name)].filter(Boolean).join('\n') ||
        'Queued item ' + (i + 1);
      note(summary, 'actDetail');
      if (text && !q.message.textOmitted) {
        const input = field('Edit queued message', text);
        action('Save edit', () => {
          const next = input.value.trim();
          if (!next) throw Error('Enter a message first.');
          return { detail: next, command: { type: 'queued-run.edit', runId, text: next } };
        });
      }
      if (active)
        simple(
          'Steer with this',
          { type: 'queued-message.promote-to-steer', queuedRunId: runId, targetRunId: active.id },
          summary,
          'ice',
        );
      else simple('Start now', { type: 'queued-run.start', runId }, summary, 'mint');
      if (i) simple('Move up', { type: 'queued-run.reorder', runId, beforeRunId: queue[i - 1].id }, summary);
      if (i < queue.length - 1)
        simple(
          'Move down',
          { type: 'queued-run.reorder', runId, beforeRunId: queue[i + 2]?.id ?? null },
          summary,
        );
      simple('Remove from queue', { type: 'queued-run.cancel', runId }, summary, 'rose');
    }
  }

  async function listModels(trigger, selection) {
    const turn = revision;
    if (trigger.getAttribute('aria-busy') === 'true') return;
    trigger.setAttribute('aria-busy', 'true');
    status.textContent = 'Loading models…';
    try {
      const { providers } = await operate({}, 'server.getConfig');
      if (revision !== turn || !trigger.isConnected || busy) return;
      const instanceId = selection.instanceId;
      const provider = providers.find(p => p.instanceId === instanceId && p.enabled && p.installed);
      const models = provider?.models.filter(m => m.slug && m.slug !== selection.model);
      if (!models?.length) {
        status.textContent = 'No other models available for this provider. Check T3 on your computer.';
        return;
      }
      status.textContent = '';
      const list = document.createElement('div');
      const providerName = provider.displayName || provider.driver;
      const warning = state.active
        ? 'A run is active. The provider may apply this now or at the next turn.'
        : 'Future messages in this thread will use the new model.';
      function addModel(model) {
        const choice = simple(model.name || model.slug, {
          type: 'thread.model-selection.set',
          modelSelection: { instanceId, model: model.slug, options: [] },
        }, providerName + '\n' + selection.model + ' → ' + model.slug + '\n' +
          warning + ' Model options will reset to defaults.', 'choice');
        if (model.name && model.name !== model.slug) element('div', model.slug, 'choiceDescription', choice);
        list.append(choice);
      }
      // A provider can list hundreds of models. Keep each remote traversal
      // short and create controls only for the range currently being viewed.
      function renderRange(items, parent, move = true) {
        list.replaceChildren();
        if (parent) button('Wider range', parent, 'lilac', list);
        if (items.length <= 16) items.forEach(addModel);
        else {
          const step = Math.ceil(items.length / 12);
          for (let i = 0; i < items.length; i += step) {
            const group = items.slice(i, i + step);
            const label = group[0].slug + '   …   ' + group.at(-1).slug;
            button(label, () => renderRange(group, () => renderRange(items, parent)), 'ice', list);
          }
        }
        if (move) focus(list.children[parent ? 1 : 0]);
      }
      renderRange(models.sort((a,b) => a.slug.localeCompare(b.slug)), null, false);
      const focused = document.activeElement === trigger;
      trigger.replaceWith(list);
      if (focused) focus(list.firstChild);
    } catch {
      if (revision === turn && trigger.isConnected)
        status.textContent = 'Could not load models. Select Change model to retry.';
    } finally {
      trigger.removeAttribute('aria-busy');
    }
  }

  function thread() {
    const t = state.thread;
    const selection = t.modelSelection;
    if (selection?.model) {
      heading('Current model', 'mint');
      note(selection.model, 'actQuestion');
      if (writable() && selection.instanceId)
        button('Change model', trigger => listModels(trigger, selection), 'mint');
      else note('Model selection unavailable for this session.', 'actHint');
    }
    heading('Organise', 'lilac');
    const toggle = (on, yes, no, extra = {}) =>
      simple(on ? no : yes, { type: 'thread.' + (on ? no : yes).toLowerCase(), ...extra }, t.title);
    toggle(t.pinnedAt, 'Pin', 'Unpin');
    toggle(
      state.settled,
      'Settle',
      'Unsettle',
      state.settled ? { reason: 'user' } : { expectedLatestRunId: state.latest?.id },
    );
    if (t.snoozedUntil) simple('Unsnooze', { type: 'thread.unsnooze', reason: 'user' }, t.title);
    else
      action('Snooze for 1 hour', () => ({
        detail: t.title,
        command: { type: 'thread.snooze', snoozedUntil: new Date(Date.now() + 3600000).toISOString() },
      }));
    const title = field('Thread title', t.title, 1);
    action('Rename', () => {
      if (!title.value.trim()) throw Error('Enter a title first.');
      return {
        detail: title.value.trim(),
        command: { type: 'thread.metadata.update', title: title.value.trim() },
      };
    });
    heading('Interaction mode');
    const next = t.interactionMode === 'plan' ? 'default' : 'plan';
    simple(
      'Switch to ' + next + ' mode',
      { type: 'thread.interaction-mode.set', interactionMode: next },
      'Apply to future messages in this thread.',
      'ice',
    );
    simple(
      'Archive thread',
      { type: 'thread.archive' },
      'Remove this thread from the TV. Reopen from your computer.',
      'rose',
    );
  }

  function create() {
    heading('Start in a project', 'mint');
    const title = field('New thread title', '', 1);
    const input = field('First message', '', 3);
    for (const [projectId, name] of projects) {
      const modelSelection =
        projectModels.get(projectId) ||
        available().find((t) => t.projectId === projectId && t.modelSelection)?.modelSelection;
      if (!modelSelection) continue;
      const label = name + '   /   ' + modelSelection.model;
      const el = button(
        label,
        () => {
          const text = input.value.trim(),
            subject = title.value.trim();
          if (!text || !subject) throw Error('Enter a title and first message.');
          const id = actionId();
          confirmAction(
            'Start thread',
            label + '\nProject root   ·   Approval required\n\n' + subject + '\n' + text,
            async () => {
              await operate({
                type: 'thread.create',
                commandId: actionId(),
                threadId: id,
                ...author,
                projectId,
                title: subject,
                modelSelection,
                runtimeMode: 'approval-required',
                interactionMode: 'default',
                branch: null,
                worktreePath: null,
                initialMessage: { messageId: actionId(), text, attachments: [] },
              });
              threadId = id;
            },
          );
        },
        'mint',
      );
      el.disabled = !writable();
    }
    if (!first() || !content.querySelector('button')) note('Configure a project model in T3 first.');
  }

  function update(n) {
    waiting = n;
    for (const el of triggers)
      el.querySelector('span').textContent = 'Actions' + (n ? ' ' + n : '');
    if (!dialog.open || busy) return;
    setBadge('inbox', n);
    if (page === 'inbox' && inboxSignal !== waitingIds()) {
      const id = document.activeElement.dataset.threadId;
      content.replaceChildren();
      inbox();
      if (id) focus([...content.children].find((row) => row.dataset.threadId === id) || activeTab());
    }
    if (!state) return;
    const t = current();
    if (!t || isSettled(t) !== shellSettled) {
      if (page === 'review') return load(threadId, 'review');
      refreshRequests = true;
      setBadge('review', 0);
    }
    if (undo || reader) return;
    if (!t || loadedSignal !== signalFor(t))
      status.textContent = 'Thread changed   ·   Press Blue to refresh';
  }
  for (const el of triggers) {
    el.onclick = open;
    el.setAttribute('aria-haspopup', 'dialog');
  }
  get('actClose').onclick = back;
  dialog.oncancel = (e) => {
    e.preventDefault();
    back();
  };
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && dialog.open) close();
  });

  function key(event) {
    const k = event.keyCode,
      el = document.activeElement;
    if (!dialog.open) {
      if (k !== 406 && k !== 65) return false;
      event.preventDefault();
      if (!event.repeat) open();
      return true;
    }
    if (el.tagName === 'TEXTAREA' && ![461, 27, 406].includes(k) && !(k === 13 && event.ctrlKey)) {
      if (!((k === 38 && el.selectionStart === 0) || (k === 40 && el.selectionEnd === el.value.length)))
        return true;
    }
    event.preventDefault();
    if (busy || (event.repeat && ![38, 40].includes(k))) return true;
    if (reader) {
      if ([461, 27, 37].includes(k)) back();
      else if (k === 13) content.scrollTop = content.scrollHeight;
      else if (k === 38 || k === 40) content.scrollTop += (k === 38 ? -1 : 1) * content.clientHeight * 0.65;
      else if (k === 406) load(threadId, 'runs');
      return true;
    }
    if (k === 461 || k === 27) {
      if (el.tagName === 'TEXTAREA') focus(activeTab());
      else back();
    } else if (k === 406) load(threadId);
    else if (k === 13 && el.tagName === 'BUTTON') el.click();
    else if (k === 37) {
      if (undo) undo();
      else if (content.contains(el)) focus(activeTab());
      else close();
    } else if (k === 39 && !content.contains(el)) enterContent();
    else if (k === 38 || k === 40 || k === 9) {
      const dir = k === 38 || event.shiftKey ? -1 : 1;
      if (tabs.contains(el) || el === get('actClose')) {
        const list = [...tabs.children, get('actClose')];
        if (undo) return true;
        const next = list[list.indexOf(el) + dir];
        if (next?.dataset.tab) show(next.dataset.tab);
        else focus(next);
      } else {
        const list = [...content.querySelectorAll('button:not(:disabled),textarea')];
        const next = list[list.indexOf(el) + dir];
        const box = content.getBoundingClientRect(),
          dest = next?.getBoundingClientRect();
        if (
          (dir > 0 &&
            (!dest || dest.top > box.bottom) &&
            content.scrollTop + content.clientHeight < content.scrollHeight - 1) ||
          (dir < 0 && (!dest || dest.bottom < box.top) && content.scrollTop > 0)
        )
          content.scrollTop += dir * content.clientHeight * 0.65;
        else if (next) focus(next);
        else if (dir < 0 && !undo) focus(activeTab());
      }
    }
    return true;
  }
  return {
    kitten(parent,agent) {
      if(dialog.open)return;
      dialog.showModal();
      load(parent,'runs',agent);
    },
    get open() {
      return dialog.open;
    },
    key,
    update,
  };
})();
