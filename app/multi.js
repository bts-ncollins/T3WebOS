'use strict';

// Automatic slots favour requests, then live work, then recent results. Keep
// returning threads in place even if their relative activity has changed.
function arrangePanes(open, fixed, previous, now) {
  const byId = new Map(open.map((t) => [t.id, t]));
  const next = fixed.map((id) => byId.get(id));
  const reserved = new Set(next.filter(Boolean).map((t) => t.id));
  const { active, recent } = dashboardData(
    open.filter((t) => !isSettled(t) && !reserved.has(t.id)),
    now,
    hours,
  );
  const free = next.length - reserved.size;
  const pool = new Map([...active, ...recent].slice(0, free).map((t) => [t.id, t]));
  next.forEach((thread, i) => {
    if (!thread && pool.has(previous[i])) {
      next[i] = pool.get(previous[i]);
      pool.delete(previous[i]);
    }
  });
  const remaining = pool.values();
  return next.map((t) => t || remaining.next().value);
}

const multi = (() => {
  const get = (id) => document.getElementById(id);
  const board = get('multi'),
    editor = get('lineup'),
    rail = get('paneTabs'),
    options = get('paneOptions');
  const setup = get('multiKey');
  const storage = 'multiView';
  let saved;
  try {
    saved = JSON.parse(localStorage.getItem(storage));
  } catch {}
  let size = [2, 3, 4].includes(saved?.size) ? saved.size : 4;
  const fixed = Array.from({ length: 4 }, (_, i) => {
    const id = saved?.fixed?.[i];
    return typeof id === 'string' && saved.fixed.indexOf(id) === i ? id : null;
  });
  let cursor = 0,
    panes = [],
    timer,
    editing = 0,
    returnTo = 'duty';
  const cards = new Map();
  function save() {
    localStorage.setItem(storage, JSON.stringify({ size, fixed }));
    draw();
  }

  function labelFor(item, connection, streaming, work) {
    if (!item) return '';
    if (connection !== 'Live') return connection;
    if (needsInput(item)) return 'Needs input';
    if (streaming) return 'Writing';
    if (work) return work;
    if (item.status === 'queued') return 'Queued';
    if (stateOf(item)) return 'Running';
    if (isSettled(item)) return 'Settled';
    return (
      { completed: 'Done', failed: 'Failed', interrupted: 'Interrupted', cancelled: 'Cancelled' }[
        item.status
      ] || 'Idle'
    );
  }

  function makeCard(t) {
    const dom = element('button', '', 'multiCard');
    const top = element('span', '', 'multiHead');
    const number = element('span', '', 'multiNumber'),
      project = element('span', '', 'multiProject');
    const mode = element('span', '', 'multiMode'),
      signal = element('span', '', 'multiSignal');
    for (let i = 0; i < 5; i++) signal.append(element('span', ''));
    const status = element('span', '', 'multiState');
    top.append(number, project, mode, signal, status);
    const title = element('span', '', 'multiTitle'),
      text = element('span', '', 'multiText');
    dom.append(top, title, text);
    let connection = 'Connecting',
      last = [],
      work = '',
      loaded = false,
      paint,
      painted;
    const card = { dom, thread: t };
    function render() {
      paint = undefined;
      const item = card.thread;
      const waiting = item && needsInput(item),
        streaming = last.at(-1)?.streaming;
      dom.classList.toggle('attention', !!waiting);
      dom.classList.toggle('transmitting', !!streaming && connection === 'Live');
      status.textContent = labelFor(item, connection, streaming, work);
      if (!item || last === painted) return;
      painted = last;
      const lines = last.slice(-4).map((row) => {
        const line = element('span', '', row.role === 'user' ? 'multiUser' : 'multiAgent');
        const body = element('span', row.text.slice(-2500).trimEnd());
        body.dir = 'auto';
        line.append(element('span', row.role === 'user' ? 'You' : 'Agent'), body);
        return line;
      });
      text.replaceChildren(...lines);
      if (!last.length) text.textContent = loaded ? 'No messages yet' : 'Connecting…';
    }
    function schedule() {
      paint ??= requestAnimationFrame(render);
    }
    card.update = (thread, index) => {
      card.thread = thread;
      const slot = String(index + 1).padStart(2, '0');
      number.textContent = slot;
      dom.dataset.slot = index;
      dom.setAttribute('aria-pressed', String(index === cursor));
      project.textContent = thread ? projects.get(thread.projectId) || 'No project' : 'Open pane';
      mode.textContent = thread && thread.id === fixed[index] ? 'Fixed' : 'Auto';
      title.textContent = thread ? thread.title || 'Untitled' : 'Choose a thread';
      if (!thread) text.textContent = 'Waiting for activity   ·   OK to assign';
      dom.onclick = () => {
        cursor = index;
        activate();
      };
      schedule();
    };
    const stop =
      t &&
      subscribeConversation(
        t.id,
        (rows, activity) => {
          loaded = true;
          last = rows;
          work = activity;
          schedule();
        },
        (state) => {
          connection = state;
          schedule();
        },
      );
    card.stop = () => {
      cancelAnimationFrame(paint);
      stop?.();
      dom.remove();
    };
    return card;
  }

  function suspend() {
    clearTimeout(timer);
    for (const card of cards.values()) card.stop();
    cards.clear();
  }
  function setVisible(visible) {
    get('multiTab').setAttribute('aria-pressed', String(visible));
    if (board.hidden === !visible) return;
    board.hidden = !visible;
    if (!visible) suspend();
  }
  function show(open) {
    if (document.hidden) return;
    clearTimeout(timer);
    const now = Date.now();
    panes = arrangePanes(
      open,
      fixed.slice(0, size),
      panes.map((t) => t?.id),
      now,
    );
    board.dataset.size = size;
    const keys = panes.map((t, i) => t?.id ?? i);
    for (const [id, card] of cards) {
      if (keys.includes(id)) continue;
      card.stop();
      cards.delete(id);
    }
    let expiry = Infinity;
    panes.forEach((thread, i) => {
      const id = keys[i];
      if (!cards.has(id)) cards.set(id, makeCard(thread));
      const card = cards.get(id);
      card.update(thread, i);
      if (board.children[i] !== card.dom) board.insertBefore(card.dom, board.children[i] || null);
      if (thread && !stateOf(thread) && thread.id !== fixed[i])
        expiry = Math.min(expiry, Date.parse(thread.latestRunCompletedAt) + hours * 3600000);
    });
    if (Number.isFinite(expiry)) timer = setTimeout(draw, Math.max(1, expiry - now + 1));
    const waiting = open.filter(needsInput).length;
    get('activity').textContent = size + ' panes   ·   ' + waiting + ' awaiting input';
    screenKeys(['Arrows', 'Pane'], ['OK', panes[cursor] ? 'Focus' : 'Choose'],
      (size === 2 || cursor < 2) && ['↑', 'Choose'], ['Back', 'Return']);
    if (!peek.open && !actions.open && !picker.open && !editor.open)
      board.children[cursor]?.focus({ preventScroll: true });
  }
  function activate() {
    const t = panes[cursor];
    if (t) openPeek(t.id, 'focus');
    else configure();
  }
  function enter() {
    if (view !== 'multi') returnTo = view;
    changeView('multi');
  }
  function key(event) {
    const k = event.keyCode;
    if ([48, 77].includes(k)) {
      event.preventDefault();
      if (!event.repeat) dashboard && view === 'multi' ? configure() : enter();
      return true;
    }
    if (!dashboard || view !== 'multi') return false;
    if (![13, 27, 461, 37, 38, 39, 40].includes(k)) return false;
    event.preventDefault();
    if (event.repeat) return true;
    if (k === 27 || k === 461) changeView(returnTo);
    else if (k === 13) activate();
    else if (k === 38 && (size === 2 || cursor < 2)) configure();
    else {
      if (size === 3) {
        if (k === 37) cursor = 0;
        if (k === 39 && cursor === 0) cursor = 1;
        if (k === 40) cursor = 2;
        if (k === 38) cursor = 1;
      } else {
        if (k === 37) cursor -= cursor % 2;
        if (k === 39) cursor += 1 - (cursor % 2);
        if (size === 4 && k === 40) cursor = 2 + (cursor % 2);
        if (k === 38) cursor %= 2;
      }
      show(threads.filter((t) => !t.archivedAt && !t.deletedAt));
    }
    return true;
  }

  // The picker is a local preference. No T3 pins, messages or titles are written.
  function pick(index) {
    editing = index;
    for (const [i, b] of [...rail.children].entries()) b.setAttribute('aria-pressed', String(i === index));
    get('paneLabel').textContent = 'Pane ' + (index + 1) + ' of ' + size;
    const map = get('paneMap');
    map.dataset.size = size;
    map.replaceChildren(
      ...Array.from({ length: size }, (_, i) => {
        const cell = element('span', String(i + 1), i === index ? 'target' : '');
        cell.dataset.slot = i;
        return cell;
      }),
    );
    options.replaceChildren();
    const add = (id, label, description, tag, state = '') => {
      const row = element('button', label, 'choice');
      if (tag) {
        const badge = element('span', tag, 'paneTag');
        badge.dataset.state = state;
        row.prepend(badge);
      }
      row.append(element('span', description, 'choiceDescription'));
      row.setAttribute('aria-pressed', String(fixed[index] === id));
      row.onclick = () => {
        const old = fixed.indexOf(id);
        if (id && old >= 0 && old !== index) fixed[old] = fixed[index];
        fixed[index] = id;
        cursor = index;
        save();
        menu();
      };
      options.append(row);
    };
    add(null, 'Follow activity', 'Requests, live work, then recent results', 'Auto');
    const available = threads
      .filter((t) => !t.archivedAt && !t.deletedAt)
      .sort((a, b) => rank(a) - rank(b) || Date.parse(b.updatedAt) - Date.parse(a.updatedAt));
    for (const t of available) {
      const n = fixed.indexOf(t.id);
      const state = stateOf(t);
      const tag =
        n >= 0 && n < size
          ? 'Pane ' + (n + 1)
          : state === 'waiting'
            ? 'Needs input'
            : state
              ? 'Live'
              : isSettled(t)
                ? 'Settled'
                : '';
      add(
        t.id,
        t.title || 'Untitled',
        projects.get(t.projectId) || 'No project',
        tag,
        state,
      );
    }
    options.scrollTop = 0;
  }
  function moveTo(el) {
    if (!el) return;
    el.focus({ preventScroll: true });
    el.scrollIntoView({ block: 'nearest' });
  }
  function enterOptions() {
    moveTo(options.querySelector('[aria-pressed=true]') || options.firstChild);
  }
  function menu() {
    get('paneCount').textContent = 'Layout    ‹   ' + size + ' panes   ›';
    rail.replaceChildren();
    for (let i = 0; i < size; i++) {
      const button = element('button', fixed[i] && panes[i]?.id === fixed[i] ? 'Fixed' : 'Auto');
      button.dataset.slot = i;
      button.prepend(element('span', '0' + (i + 1), 'multiNumber'));
      button.append(element('span', panes[i]?.title || 'Waiting for activity'));
      button.onclick = () => {
        pick(i);
        enterOptions();
      };
      rail.append(button);
    }
    pick(editing);
    moveTo(rail.children[editing]);
  }
  function resize(delta) {
    size = 2 + ((size - 2 + delta + 3) % 3);
    cursor = Math.min(cursor, size - 1);
    editing = Math.min(editing, size - 1);
    save();
    menu();
    moveTo(get('paneCount'));
  }
  function configure() {
    editing = cursor;
    editor.showModal();
    menu();
  }
  function done() {
    editor.close();
    options.replaceChildren();
    draw();
  }
  function editKey(e) {
    const k = e.keyCode,
      el = document.activeElement;
    e.preventDefault();
    if (e.repeat && ![38, 40].includes(k)) return;
    if ([27, 461, 48, 77].includes(k)) return done();
    if (k === 13) return el.click();
    if (options.contains(el)) {
      if (k === 37) moveTo(rail.children[editing]);
      if (k === 38 || k === 40) moveTo(k === 38 ? el.previousElementSibling : el.nextElementSibling);
      return;
    }
    if (el === get('paneCount') && (k === 37 || k === 39)) return resize(k === 37 ? -1 : 1);
    if (k === 39 && rail.contains(el)) return enterOptions();
    if (k === 38 || k === 40) {
      const buttons = [...get('lineupRail').querySelectorAll('button')];
      const next = buttons[buttons.indexOf(el) + (k === 38 ? -1 : 1)];
      if (next && rail.contains(next)) pick([...rail.children].indexOf(next));
      moveTo(next);
    }
  }
  editor.oncancel = (e) => {
    e.preventDefault();
    done();
  };
  editor.addEventListener('focusin', ({ target }) => {
    const done = ['Back / 0', 'Done'];
    if (options.contains(target))
      keyGuide('paneKeys', ['↑ ↓', 'Browse'], ['OK', 'Assign'], ['←', 'Panes'], done);
    else if (rail.contains(target))
      keyGuide('paneKeys', ['↑ ↓', 'Pane'], ['OK / →', 'Choose thread'], done);
    else if (target === get('paneCount'))
      keyGuide('paneKeys', ['← →', 'Change layout'], ['OK', 'Cycle'], ['↓', 'Panes'], done);
    else keyGuide('paneKeys', ['↑ ↓', 'Move'], ['OK', target.textContent.trim()], done);
  });
  setup.onclick = () => dashboard && view === 'multi' ? configure() : enter();
  get('lineupDone').onclick = done;
  get('paneCount').onclick = () => resize(1);
  get('autoPanes').onclick = () => {
    fixed.fill(null);
    save();
    menu();
  };
  get('multiTab').onclick = enter;
  return {
    setVisible,
    draw: show,
    suspend,
    enter,
    key,
    editKey,
    get editing() {
      return editor.open;
    },
    get threadId() {
      return panes[cursor]?.id;
    },
  };
})();
