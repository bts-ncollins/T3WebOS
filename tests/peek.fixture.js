// Stand-in for client.js, used only in the temporary browser test directory.
const token = 'demo';
const stamp = (minutes) => new Date(Date.now() - minutes * 60000).toISOString();
const sample = {
  projects: [
    { id: 1, title: 'App' },
    { id: 2, title: 'Tools' },
  ],
  threads: ['running', 'running', 'running', 'completed'].map((status, i) => ({
    id: 't' + i,
    projectId: (i % 2) + 1,
    title: 'Thread ' + i,
    status,
    pendingRuntimeRequest: i === 0,
    latestRunStartedAt: stamp(10 - i),
    latestRunCompletedAt: status === 'completed' ? stamp(1) : null,
    updatedAt: stamp(i),
  })),
};
let subscriptions = 0,
  stops = 0,
  liveUpdate;
function watch(id, snap, update, status) {
  if (id) {
    subscriptions++;
    liveUpdate = update;
  }
  const timer = setTimeout(() => {
    if (!id) snap(sample);
    else
      snap({
        snapshotSequence: 1,
        projection: {
          messages: [
            ...['u', 'a', 'b', 'c'].map((id, i) => ({
              id,
              role: i % 2 ? 'assistant' : 'user',
              text: 'Message ' + id,
              createdAt: stamp(3 - i),
              streaming: i === 3,
            })),
          ],
        },
      });
    status('Live');
  }, 10);
  return () => {
    clearTimeout(timer);
    if (id) stops++;
  };
}
function key(keyCode) {
  document.dispatchEvent(new KeyboardEvent('keydown', { keyCode }));
}

const check = (ok, label) => {
  if (!ok) throw new Error(label);
};
const flush = () => {
  if (pendingPaint !== undefined) {
    cancelAnimationFrame(pendingPaint);
    renderMessages();
  }
};
const wait = () => new Promise((resolve) => setTimeout(resolve, 50));
setTimeout(async () => {
  try {
    const fonts = await document.fonts.load('400 24px Nunito');
    check(fonts.length && fonts[0].status === 'loaded', 'local rounded font');
    check(getComputedStyle(messages).fontFamily.startsWith('Nunito'), 'reader typeface');
    key(405);
    check(seasonButton.hidden, 'season only in Cat Alley');
    const swatches = document.getElementById('palettes');
    check(picker.offsetHeight < innerHeight / 2, 'keep the live preview visible');
    check(swatches.querySelectorAll('canvas').length === 4, 'skyline for each palette');
    const selectedTheme = root.dataset.theme;
    key(39);
    key(40);
    check(root.dataset.mode === 'light' && root.dataset.theme !== selectedTheme, 'preview theme and mode');
    check(document.activeElement === swatches.querySelector('[aria-pressed=true]'), 'selected palette focus');
    check([...swatches.children].every(b => b.scrollHeight <= b.clientHeight), 'labels fit');
    key(405);
    check(root.dataset.mode === 'dark' && root.dataset.theme === selectedTheme, 'cancel theme and mode');
    for (const v of views) {
      if (v === 'race') sceneId = 't0';
      changeView(v);
      key(v === 'duty' ? 40 : 39);
      if (v === 'race' || v === 'water') {
        renderer.paint(0);
        const box = surface.getBoundingClientRect();
        let hit;
        for (let y = 0; !hit && y < 100; y++)
          for (let x = 0; x < 100; x++)
            if (renderer.hit(x / 100, y / 100) === sceneId) {
              hit = { clientX: box.left + box.width * x / 100, clientY: box.top + box.height * y / 100 };
              break;
            }
        check(hit, v + ' has a pointer target');
        surface.dispatchEvent(new MouseEvent('click', hit));
      } else key(13);
      await wait();
      flush();
      check(
        peek.open && dashboard && peek.contains(messages) && messages.children.length === 4,
        v + ' opened',
      );
      check(subscriptions - stops === 1, v + ' watch');
      check(peek.scrollWidth <= peek.clientWidth && peek.scrollHeight <= peek.clientHeight, v + ' overflow');
      check(peek.classList.contains('transmitting'), v + ' signal');
      const id = selected;
      const last = messages.lastElementChild;
      const update = (n, txt) =>
        liveUpdate({
          kind: 'event',
          sequence: n,
          event: {
            type: 'message.updated',
            payload: {
              id: 'c',
              threadId: id,
              role: 'assistant',
              createdAt: stamp(0),
              text: txt,
              streaming: true,
            },
          },
        });
      update(2, 'Message details\n'.repeat(75));
      flush();
      check(atBottom() && last === messages.lastElementChild, v + ' live append');
      panel.dispatchEvent(new WheelEvent('wheel', {deltaY: -120, cancelable: true}));
      check(!following && !atBottom(), 'wheel over reader pauses following');
      key(13);
      key(38);
      const offset = messages.scrollTop;
      update(3, 'Message details\n'.repeat(100));
      flush();
      check(!atBottom() && offset === messages.scrollTop && !latest.hidden, v + ' pause');
      key(13);
      check(atBottom() && latest.hidden, v + ' resume');
      if (v === 'race') {
        check(
          $('#channel').textContent === 'Team Radio' &&
            $('#carNumber').textContent === '02' &&
            peek.style.getPropertyValue('--car') === carColors[1],
          'team',
        );
        const t = threads.find((t) => t.id === id);
        t.pendingRuntimeRequest = true;
        draw();
        check(peek.style.getPropertyValue('--car') === pitColor && selected === id, 'pit');
        t.pendingRuntimeRequest = false;
        t.status = 'completed';
        t.latestRunCompletedAt = stamp(0);
        draw();
        check(peek.open && selected === id && !$('#carNumber').textContent, 'finish');
      }
      const calls = subscriptions;
      key(39);
      check(peek.dataset.mode === 'focus' && peek.open && atBottom(), v + ' focus');
      check(
        peek.scrollWidth <= peek.clientWidth && peek.scrollHeight <= peek.clientHeight,
        v + ' focus overflow',
      );
      key(38);
      const position = messages.scrollTop;
      update(4, 'Message details\n'.repeat(110));
      flush();
      check(messages.scrollTop === position && !latest.hidden, v + ' focus pause');
      key(37);
      check(peek.open && peek.dataset.mode === 'peek' && !atBottom(), v + ' collapse');
      key(39);
      key(39);
      check(peek.dataset.mode === 'follow' && peek.open && !panel.clientHeight, v + ' captions');
      update(5, 'line\n'.repeat(180) + 'The latest words <img>');
      flush();
      const caption = $('#captionText');
      check(
        caption.textContent.endsWith('The latest words <img>') && !caption.children.length,
        v + ' plain text',
      );
      check(
        caption.scrollTop > 0 && caption.scrollHeight - caption.clientHeight - caption.scrollTop <= 1,
        v + ' tail',
      );
      check(
        peek.scrollWidth <= peek.clientWidth && peek.scrollHeight <= peek.clientHeight,
        v + ' follow overflow',
      );
      key(404);
      check(
        view !== v && selected === id && subscriptions === calls && peek.dataset.mode === 'follow',
        v + ' pin',
      );
      for (let n = 1; n < views.length; n++) key(404);
      key(13);
      check(peek.dataset.mode === 'peek' && selected === id && atBottom(), v + ' reopen');
      key(13);
      key(403);
      check(
        !dashboard &&
          reading &&
          !peek.open &&
          selected === id &&
          subscriptions === calls &&
          last === messages.lastElementChild &&
          atBottom(),
        v + ' transfer',
      );
      key(37);
      key(403);
      check(dashboard && !selected && subscriptions === stops, v + ' exit');
      key(13);
      await wait();
      flush();
      key(461);
      check(!peek.open && dashboard && subscriptions === stops, v + ' back');
    }
    changeView('duty');
    $('#log button').click();
    await wait();
    flush();
    check(peek.open && $('#recent').clientWidth > 0 && $('#now').clientWidth === 0, 'finished click');
    peek.dispatchEvent(new MouseEvent('click', { clientX: 1 }));
    check(!peek.open, 'outside');
    key(13);
    key(39);
    key(39);
    key(461);
    check(
      !peek.open && !selected && stops === subscriptions && !document.body.classList.contains('subtitles'),
      'stop follow',
    );
    key(13);
    await wait();
    flush();
    threads = threads.filter((t) => t.id !== selected);
    draw();
    check(!peek.open && subscriptions === stops, 'removed');
    // Cat Alley has its own fixed 30-minute window, even with On duty set to a day.
    hours = 24;
    const activeCat = { id: 'a', status: 'running', latestRunStartedAt: stamp(10) };
    const waitingCat = { id: 'b', status: 'running', pendingRuntimeRequest: true };
    const recentCat = { id: 'c', status: 'completed', latestRunCompletedAt: stamp(29) };
    threads = [
      activeCat,
      waitingCat,
      recentCat,
      { id: 'old', status: 'completed', latestRunCompletedAt: stamp(31) },
      { id: 'idle', status: 'idle' },
      { id: 'closed', status: 'running', archivedAt: stamp(1) },
    ];
    changeView('cats');
    const currentCat = sceneId;
    const alley = renderer;
    key(405);
    check(!seasonButton.hidden && !christmas, 'classic by default');
    check($('#themeKeys').textContent.includes('Season'), 'Green switches season here');
    check($('#themeKeys').scrollWidth <= $('#themeKeys').clientWidth, 'season shortcuts fit');
    key(404);
    check(
      christmas && getComputedStyle(surface).backgroundImage.includes('alley-christmas.png'),
      'winter preview',
    );
    check(picker.scrollWidth <= picker.clientWidth, 'season menu fits');
    key(461);
    check(!christmas && getComputedStyle(surface).backgroundImage.includes('alley.png'), 'restore classic');
    key(405);
    seasonButton.click();
    key(13);
    check(localStorage.getItem('appearance').endsWith('/christmas'), 'save Christmas');
    check(sceneId === currentCat && renderer === alley, 'keep the same cat and animation');
    key(405);
    key(404);
    key(13);
    check(!christmas && localStorage.getItem('appearance').endsWith('/classic'), 'save classic');
    check(visibleJobs.length === 3 && visibleJobs.map((j) => j.id).join('') === 'bac', 'alley filter');
    check(visibleJobs[0].cat.name === 'Aristotle' && visibleJobs[1].cat.name === 'Primrose', 'named cats');
    check(renderer.hit(257 / 1600, 270 / 720) === 'b', 'cat pointer');
    renderer.update(visibleJobs, false);
    for (let i = 0; i < 55; i++) renderer.paint(0.1);
    check(renderer.hit(257 / 1600, 270 / 720) !== 'b', 'left the wall');
    activeCat.status = 'completed';
    activeCat.latestRunCompletedAt = stamp(0);
    draw();
    check(!visibleJobs[1].state && visibleJobs[1].cat.name === 'Primrose', 'nap');
    activeCat.status = 'running';
    recentCat.latestRunCompletedAt = stamp(31);
    draw();
    check(
      visibleJobs.length === 2 &&
        visibleJobs[1].state === 'running' &&
        visibleJobs[1].cat.name === 'Primrose',
      'wake and expire',
    );
    threads.push(...Array.from({ length: 5 }, (_, i) => ({ id: 'other' + i, status: 'running' })));
    draw();
    check(visibleJobs.length === 6, 'full street');
    key(40);
    check(visibleJobs.length === 1 && visibleJobs[0].number === '07', 'next street');
    key(38);
    check(visibleJobs[0].cat.name === 'Aristotle', 'return to street');
    threads = [];
    draw();
    check(!visibleJobs.length && !sceneId, 'empty alley');
    document.body.textContent = 'PASS all dashboards';
  } catch (e) {
    document.body.textContent = 'FAIL ' + e.message;
  }
}, 100);
