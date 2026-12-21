// Replaces client.js in a temporary copy. No network or live credentials.
const token = 'fixture';
let allowed = true;
const canOperate = () => allowed;
const sent = [];
const stamp = (n) => new Date(Date.now() - 60000 * n).toISOString();
localStorage.setItem('lastRecap',JSON.stringify({from:Date.now()-7200000,until:Date.now(),count:3,
  stories:['Needs input','Agent returned','Completed'].map((kind,i)=>({id:'t'+i,kind,time:Date.now()-(3-i)*1200000,priority:i}))}));
const demo = {
  projects: ['Nightjar', 'Studio', 'Field notes', 'Archive'].map((title, i) => ({ id: 'p' + i, title })),
  threads: [
    'Prepare the winter release',
    'Colour studies for the gallery',
    'Map the coastal path',
    'Tune the audio preview',
    'Restore the photo index',
    'Check the tide tables',
  ].map((title, i) => ({
    id: 't' + i,
    title,
    projectId: 'p' + [0, 1, 2, 1, 3, 2][i],
    modelSelection: { instanceId: 'provider', model: 'demo', options: [{id:'effort', value:'high'}] },
    runtimeMode: 'approval-required',
    interactionMode: 'default',
    status: i < 3 ? 'running' : 'completed',
    activeRunId: i < 3 ? 'run' + i : null,
    latestRunStartedAt: stamp(12 + i * 2),
    latestRunCompletedAt: i < 3 ? null : stamp(i * 2),
    updatedAt: stamp(i),
    pendingRuntimeRequest: i === 0 ? { id: 'approval', kind: 'command' } : null,
  })),
};
const approve = {
  id: 'approval',
  kind: 'command',
  status: 'pending',
  responseCapability: { type: 'live', supportsFeedback: true },
};
const promptItem = {
  id: 'a',
  type: 'approval_request',
  requestId: 'approval',
  requestKind: 'command',
  prompt: 'npm run test:visual -- --theme winter',
  reason: 'Compare the new snow and roof lights against the saved reference frames.',
};
const question = {
  id: 'b',
  type: 'user_input_request',
  requestId: 'question',
  questions: [
    {
      id: 'q',
      header: 'Art direction',
      question: 'Which sky should we use over the rooftops?',
      allowCustomAnswer: false,
      options: [
        { label: 'Blue hour', value: 'blue', description: 'Violet snow, deep blue sky and warm windows.' },
        {
          label: 'First light',
          value: 'dawn',
          description: 'Peach clouds with long shadows across the alley.',
        },
      ],
    },
  ],
};
const ask = { ...approve, id: 'question', kind: 'user_input' };
let requests = [approve],
  items = [promptItem],
  plans = [],
  queue = [];
function projection(t) {
  return {
    thread: t,
    subagents: t.subagents || [],
    providerTurns:t.history?.map((r,i)=>({id:'turn'+i,runAttemptId:'a'+i,startedAt:r.startedAt,turnTokenUsage:{usageStatus:'complete',inputTokens:400+i,outputTokens:215}})),
    attempts:t.history?.map((r,i)=>({id:'a'+i,runId:r.id})),
    runs: t.history || [...(t.activeRunId ? [{ id: t.activeRunId, status: 'running', ordinal: 1 }] : []), ...queue],
    runtimeRequests: t.id === 't0' ? requests : [],
    visibleTurnItems: items.map((item) => ({ item })),
    plans,
    messages: [
      {
        id: 'u',
        role: 'user',
        text: 'Can we make the winter scene feel cosier without losing the dark sky?',
        createdAt: stamp(8),
      },
      {
        id: 'a',
        role: 'assistant',
        text: 'I added a string of gold lights across the rooftops and softened the snow around the windows.',
        createdAt: stamp(4),
      },
      {
        id: 'b',
        role: 'assistant',
        text: 'The cats still stand out against the darker sky. I’m checking the last few frames before packaging the winter release.',
        createdAt: stamp(1),
        streaming: true,
      },
      ...queue.map((q) => ({
        id: q.userMessageId,
        text: 'Try the moonlit version',
        role: 'user',
        createdAt: stamp(0),
      })),
    ],
  };
}
const streams = new Map();
let opened = 0;
function watch(id, snap, update, status) {
  if (id) {
    check(!streams.has(id), 'duplicate subscription');
    streams.set(id, update);
    opened++;
  }
  const timer = setTimeout(() => {
    if (!id) snap(demo);
    else if (id === 'child') {
      snap({ projection: { messages: [
        {id:'task', threadId:id, role:'user', text:'Check the winter scene on the smallest screen.', createdAt:stamp(1)},
        {id:'agent-row', threadId:id, role:'assistant', streaming:true,
          text:'The snow stays behind the thread labels. I’m checking whether the scarves are still visible when the cats jump onto the wall.', createdAt:stamp(0)},
      ] } });
    }
    else {
      const p = projection(demo.threads.find((t) => t.id === id));
      const texts = {
        t0: [
          'How does the alley look at night?',
          'The warmer windows stand out against the snow. The winter scene is ready for a visual check.',
        ],
        t1: [
          'Try a warmer palette in the gallery.',
          'I’ve moved the highlights towards apricot and kept the shadows cool. I’m checking the contrast of the captions now.',
        ],
        t2: [
          'Which path takes us past the lighthouse?',
          'The lower trail turns inland at the cove. I’m tracing the upper path along the cliffs to see where it rejoins the coast.',
        ],
        t3: [
          'Can we lose the click at the start?',
          'Fixed. The preview fades in over the first 20 ms and the loop now plays cleanly. All six audio checks passed.',
        ],
      }[id];
      if (texts && view === 'multi')
        p.messages = texts.map((text, i) => ({
          id: 'm' + i,
          role: i ? 'assistant' : 'user',
          text,
          createdAt: stamp(3 - i),
          streaming: i === 1 && ['t1', 't2'].includes(id),
        }));
      snap({ projection: p });
    }
    status('Live');
  }, 5);
  return () => {
    clearTimeout(timer);
    streams.delete(id);
  };
}
async function api(path) {
  const t = demo.threads.find((t) => path.includes('/' + t.id + '/'));
  return structuredClone({ projection: projection(t) });
}
let catalog = [{slug:'demo'}, {slug:'fast', name:'Quick'}];
async function operate(command, method) {
  if (method === 'server.getConfig') return {providers: [
    {instanceId:'provider', enabled:true, installed:true, displayName:'Demo',
      models:catalog},
    {instanceId:'other', enabled:true, installed:true, models:[{slug:'wrong-provider'}]},
  ]};
  if (method === 'threadHandoff.options')
    return { options: [{ label: 'Local', environmentId: 'dev', projectId: 'p0' }] };
  if (method === 'workflows.get')
    return {
      run: { status: 'waiting', title: 'Ship' },
      questions: [
        {
          runId: 'flow',
          name: 'Release',
          request: { choices: ['Publish'], choiceDetails: [{ value: 'Publish', requireReason: true }] },
        },
      ],
    };
  sent.push({ command, method });
}
const key = (keyCode) => document.dispatchEvent(new KeyboardEvent('keydown', { keyCode, cancelable: true }));
const tick = () => new Promise((resolve) => setTimeout(resolve, 30));
const check = (value, label) => {
  if (!value) throw Error(label);
};
const clickAction = (name) => {
  const el = [...document.querySelectorAll('#actContent button')].find((b) => b.textContent.startsWith(name));
  check(el && !el.disabled, 'button ' + name);
  el.click();
};
function queued() {
  queue = [{ id: 'later', ordinal: 2, userMessageId: 'm', queuePosition: 1, status: 'queued' }];
}
async function screenshot(name) {
  const mode =
    {
      gallery: 'duty',
      dashboard: 'duty',
      approval: 'race',
      questions: 'cats',
      message: 'water',
      agent: 'cats',
      models: 'duty',
      'team-radio': 'race',
      'cat-alley': 'cats',
      'cat-alley-christmas': 'cats',
      focus: 'water',
      follow: 'water',
      threads: 'duty',
      lineup: 'multi',
      theme: 'cats',
      'theme-light': 'duty',
      'lineup-light': 'multi',
      'multi-light': 'multi',
    }[name] || name;
  if(name==='observatory'){
    for(const [i,t] of demo.threads.entries()){
      t.providerInstanceId='sample';
      t.history=Array.from({length:9+i},(_,j)=>{
        const at=15+((i*23+j*j*15+i*j*5)%1300);
        return {id:t.id+'-'+j,status:i===3&&j===0?'failed':'completed',startedAt:stamp(at),completedAt:stamp(at-10),
          providerInstanceId:'sample',modelSelection:{model:['Juniper','Thistle','Heather'][i%3]}};
      });
      t.subagents=[{id:t.id+'-agent',startedAt:stamp(80),completedAt:i?stamp(35):null,status:i?'completed':'running'}];
    }
  }
  if (name === 'cat-alley-christmas') {
    christmas = true;
    previewAppearance();
  }
  if (name === 'focus') {
    palette = 1;
    previewAppearance();
  }
  if (name === 'questions') {
    requests = [ask];
    items = [question];
  }
  if (name === 'message') queued();
  if (name === 'agent') demo.threads[0].subagents = [
    {id:'worker',childThreadId:'child',title:'Winter scene review',status:'running'},
  ];
  if (name === 'models') {
    demo.threads[0].modelSelection.model = 'demo-standard';
    catalog = ['Fast','Standard','Deep','Compact'].map(name => ({name, slug:'demo-' + name.toLowerCase()}));
  }
  if (name.endsWith('-light')) {
    light = true;
    previewAppearance();
  }
  sceneId = dutyId = 't0';
  changeView(mode);
  if (name === 'gallery') key(404);
  if (name === 'threads') switchView(false, 't0');
  if (['team-radio', 'focus', 'follow'].includes(name)) {
    openPeek('t0');
    if (name !== 'team-radio') setReaderMode(name);
  }
  await tick();
  if (name === 'lineup') key(48);
  if (name === 'theme' || name === 'theme-light') {
    key(405);
    key(39);
    if (name === 'theme') key(404);
  }
  if (name === 'lineup-light') {
    key(48);
    key(38);
    key(37);
    key(40);
    key(40);
    key(39);
  }
  if (name === 'multi-light') {
    key(48);
    key(38);
    key(37);
    key(461);
  }
  if (['approval', 'questions', 'message', 'agent', 'models'].includes(name)) {
    key(406);
    await tick();
    if (name === 'agent' || name === 'models') {
      const tab = name === 'agent' ? 'runs' : 'thread';
      $('#actTabs [data-tab=' + tab + ']').click();
      key(13);
    }
    if (name === 'questions') {
      key(39);
      key(13);
    }
    if (name === 'message') {
      key(40);
      key(39);
      $('#actContent textarea').value = 'Keep the lights warm and make the first snowfall a little slower.';
      key(40);
    }
  }
  document.title = 'Sample ' + name;
}
function checkGuide(selector, ...expected) {
  const visible = [...document.querySelectorAll('.guide')].filter(
    el => el.offsetWidth && getComputedStyle(el).visibility === 'visible',
  );
  const bar = $(selector);
  check(visible.length === 1 && visible[0] === bar, 'only ' + selector + ' should be visible');
  check(bar.scrollWidth <= bar.clientWidth && bar.scrollHeight <= bar.clientHeight, selector + ' fits');
  const text = bar.innerText;
  for (const label of expected) check(text.includes(label), selector + ' missing ' + label);
}
async function exercise() {
  for (const v of views) {
    sceneId = dutyId = 't0';
    changeView(v);
    for (const mode of ['dashboard', 'peek', 'focus', 'follow']) {
      if (mode === 'peek') openPeek('t0');
      if (mode === 'focus' || mode === 'follow') setReaderMode(mode);
      if (mode === 'dashboard') checkGuide('footer', '0', 'Multi-view', 'Red', 'Green', 'Yellow', 'Blue');
      else checkGuide('#peekKeys', 'Back', 'Red', 'Green', 'Yellow', 'Blue', mode === 'focus' ? 'Follow' : 'Focus');
      key(406);
      await tick();
      checkGuide('#actKeys', 'Menu', 'Open', 'Close', 'Refresh');
      check(actions.open && $('#actTitle').textContent === demo.threads[0].title, v + ' ' + mode + ' target');
      check(
        $('#actions').scrollHeight <= $('#actions').clientHeight &&
          $('#actions').scrollWidth <= $('#actions').clientWidth,
        v + ' fits',
      );
      key(461);
      check(
        !actions.open && (mode === 'dashboard' ? !peek.open : peek.open && peek.dataset.mode === mode),
        v + ' restore',
      );
    }
    closePeek();
  }
  switchView(false, 't0');
  checkGuide('footer', 'Read', 'Project', 'Dashboard', 'Multi-view');
  key(37);
  checkGuide('footer', 'Collapse', 'Threads');
  key(39);
  key(13);
  checkGuide('footer', 'Scroll', 'Latest', 'List');
  check($('#redKey').hidden && !$('#greenKey').hidden, 'no unavailable shortcuts while reading');
  key(461);
  const targetThread = demo.threads[0];
  const setSettlement = (settled) => {
    targetThread.settledOverride = settled ? 'settled' : 'active';
    targetThread.settledAt = settled ? stamp(0) : null;
    draw();
  };
  key(406);
  await tick();
  clickAction('Allow once');
  setSettlement(true);
  await tick();
  check(!sent.length && !$('#actContent').textContent.includes('Confirm'), 'settling cancels open approval');
  check(
    !$('#actTabs .badge') && !$('#actContent').textContent.includes(promptItem.prompt),
    'no settled requests',
  );
  check(
    [...document.querySelectorAll('.act')].every((el) => !el.textContent.includes('1')),
    'all action badges clear',
  );
  check($('#phase').textContent !== 'Needs input', 'reader clears attention');
  setSettlement(false);
  await tick();
  check($('#actContent').textContent.includes(promptItem.prompt), 'pending approval returns on unsettle');
  $('#actTabs [data-tab=inbox]').click();
  check(document.activeElement.dataset.threadId === 't0', 'pending thread focused');
  setSettlement(true);
  check(
    !$('#actContent .gold[data-thread-id]') && document.activeElement.dataset.threadId === 't0',
    'inbox keeps focus without highlighting settled thread',
  );
  key(13);
  await tick();
  check($('#actions').dataset.page === 'write', 'settled thread opens without a request prompt');
  $('#actContent textarea').value = 'Keep this draft';
  setSettlement(false);
  check($('#actContent textarea').value === 'Keep this draft', 'unsettling preserves message draft');
  $('#actTabs [data-tab=review]').click();
  await tick();
  check($('#actContent').textContent.includes(promptItem.prompt), 'review refreshes after settling changes');
  setSettlement(true);
  await tick();
  $('#actTabs [data-tab=thread]').click();
  check($('#actContent').textContent.includes('Unsettle'), 'unsettle remains available');
  key(461);
  setSettlement(false);
  $('.act').click();
  await tick();
  check(actions.open && $('#actions').dataset.page === 'review', 'list opens review');
  key(39);
  check(document.activeElement.tagName === 'TEXTAREA', 'focus feedback');
  checkGuide('#actKeys', 'Next at end', 'Back', 'Menu');
  document.activeElement.value = 'Use the offline suite';
  key(40);
  key(40);
  key(40);
  key(13);
  check(!sent.length && document.activeElement.textContent.includes('Go back'), 'safe review focus');
  checkGuide('#actKeys', 'Review', 'Go back');
  key(461);
  check($('#actContent textarea').value === 'Use the offline suite', 'draft retained');
  clickAction('Decline');
  key(40);
  checkGuide('#actKeys', 'Confirm', 'Go back');
  key(13);
  key(13);
  await tick();
  check(
    sent.length === 1 &&
      sent[0].command.feedback === 'Use the offline suite' &&
      sent[0].command.threadId === 't0',
    'one response',
  );
  key(406);
  await tick();
  clickAction('Allow once');
  requests = [];
  clickAction('Confirm');
  await tick();
  check(sent.length === 1 && $('#actContent').textContent.includes('changed'), 'stale decision blocked');
  requests = [ask];
  items = [question];
  key(406);
  await tick();
  clickAction('Send answers');
  check($('#actStatus').textContent.includes('Give one'), 'required answer');
  checkGuide('#actKeys', 'Menu', 'Back');
  clickAction('Blue hour');
  clickAction('Send answers');
  clickAction('Confirm');
  await tick();
  check(sent.at(-1).command.answers.q === 'blue', 'question value');
  demo.threads[0].pendingRuntimeRequest = null;
  requests = [];
  items = [];
  queued();
  key(406);
  await tick();
  const draft = $('#actContent textarea');
  draft.focus();
  draft.value = 'Please add tests';
  key(65);
  key(84);
  check(!picker.open && draft.isConnected, 'editing suppresses shortcuts');
  clickAction('Steer');
  clickAction('Confirm');
  await tick();
  check(sent.at(-1).command.dispatchMode.targetRunId === 'run0', 'steer run');
  key(406);
  await tick();
  key(40);
  clickAction('Remove from queue');
  clickAction('Confirm');
  await tick();
  check(sent.at(-1).command.runId === 'later', 'queue cancel');
  for (const kind of ['file-read', 'file-change', 'mcp-elicitation', 'permission']) {
    requests = [{ ...approve, kind }];
    items = [{ ...promptItem, requestKind: kind, options: [{ label: 'Once', decision: 'accept' }] }];
    key(406);
    await tick();
    check(!$('#actContent').textContent.includes('session'), 'no invented scope');
    clickAction('Once');
    clickAction('Confirm');
    await tick();
    check(sent.at(-1).command.decision === 'accept', kind + ' accepted');
  }
  requests = [
    { ...approve, responseCapability: { type: 'not_resumable', reason: 'Provider has disconnected' } },
  ];
  key(406);
  await tick();
  check(
    $('#actContent').textContent.includes('Provider has disconnected') &&
      !$('#actContent').textContent.includes('Once'),
    'expired',
  );
  requests = [];
  items = [
    { id: 's', type: 'secret_request', label: 'PIN', secretStatus: 'pending', reason: 'Authentication' },
    { id: 'f', type: 'feedback_request', feedbackStatus: 'pending', preview: { subject: 'Report' } },
    { id: 'h', type: 'handoff_request', handoffStatus: 'pending', environmentId: 'dev' },
  ];
  key(406);
  await tick();
  check(
    !$('#actContent textarea') && $('#actContent').textContent.includes('Accept handoff'),
    'special cards',
  );
  clickAction('Decline request');
  clickAction('Confirm');
  await tick();
  check(
    sent.at(-1).method === 'secrets.answerRequest' && sent.at(-1).command.answer.type === 'decline',
    'private input',
  );
  items = [];
  queue = [];
  const t = demo.threads[0];
  t.workflowRun = { runId: 'flow' };
  key(406);
  await tick();
  clickAction('Publish');
  check($('#actStatus').textContent.includes('reason'), 'workflow requires reason');
  $('#actContent textarea').value = 'Passed review';
  clickAction('Publish');
  clickAction('Confirm');
  await tick();
  check(
    sent.at(-1).method === 'workflows.answer' && sent.at(-1).command.reason === 'Passed review',
    'workflow answer',
  );
  delete t.workflowRun;
  t.activeRunId = null;
  t.hasActionableProposedPlan = true;
  t.interactionMode = 'plan';
  plans = [{ id: 'winter', kind: 'proposed_plan', status: 'active', markdown: 'Step\n'.repeat(45) }];
  key(406);
  await tick();
  key(39);
  key(40);
  check($('#actContent').scrollTop > 0, 'long plan can scroll');
  clickAction('Implement plan');
  clickAction('Confirm');
  await tick();
  check(
    sent.at(-2).command.interactionMode === 'default' &&
      sent.at(-1).command.sourcePlanRef.planId === 'winter',
    'plan reference',
  );
  plans = [];
  t.hasActionableProposedPlan = false;
  key(406);
  await tick();
  $('#actTabs [data-tab=create]').click();
  const fields = $('#actContent').querySelectorAll('textarea');
  fields[0].value = 'Demo title';
  fields[1].value = 'Hello';
  clickAction('Nightjar');
  clickAction('Confirm');
  await tick();
  check(
    sent.at(-1).command.initialMessage.text === 'Hello' &&
      sent.at(-1).command.runtimeMode === 'approval-required',
    'new thread',
  );
  key(27);
  queue = [];
  const beforeModel = sent.length;
  t.activeRunId = 'r';
  key(406);
  await tick();
  $('#actTabs [data-tab=thread]').click();
  clickAction('Change model');
  await tick();
  check(!$('#actContent').textContent.includes('wrong-provider'), 'no provider switching');
  clickAction('Quick');
  check($('#actContent').textContent.includes('run is active'), 'model review warns about active run');
  t.modelSelection.model = 'changed-elsewhere';
  clickAction('Confirm');
  await tick();
  check(sent.length === beforeModel, 'stale model not overwritten');
  t.activeRunId = null;
  key(406);
  await tick();
  $('#actTabs [data-tab=thread]').click();
  clickAction('Change model');
  await tick();
  clickAction('Quick');
  clickAction('Confirm');
  await tick();
  const changed = sent.at(-1).command;
  check(changed.type === 'thread.model-selection.set' && changed.threadId === t.id &&
    changed.modelSelection.instanceId === 'provider' && changed.modelSelection.model === 'fast' &&
    !changed.modelSelection.options.length, 'change only the selected model');
  catalog = Array.from({length:809}, (_,n) => ({slug:'vendor/model-' + String(n).padStart(3,'0')}));
  key(406);
  await tick();
  $('#actTabs [data-tab=thread]').click();
  key(13);
  await tick();
  check(document.activeElement.textContent.includes('…') && $('#actContent button').parentElement.children.length <= 12,
    'large catalogue opens on a bounded range');
  key(13);
  key(13);
  check(document.activeElement.textContent === 'vendor/model-000', 'range navigation reaches model');
  key(38);
  key(13);
  check(document.activeElement.textContent.includes('…'), 'range back');
  key(27);
  allowed = false;
  key(406);
  await tick();
  checkGuide('#actKeys', 'Open', 'Close');
  check(
    [...document.querySelectorAll('#actContent button')].every((b) => b.disabled),
    'read-only lock',
  );
  $('#actTabs [data-tab=thread]').click();
  check(!$('#actContent').textContent.includes('Change model'), 'model read only');
  if (document.activeElement.tagName === 'TEXTAREA') key(27);
  key(27);
  t.subagents = [
    {id:'worker', childThreadId:'child', status:'running', title:'Worker'},
    {id:'hidden', status:'completed', title:'Summary only', result:'Report complete'},
  ];
  key(406);
  await tick();
  $('#actTabs [data-tab=runs]').click();
  clickAction('Read  ·  Worker');
  await tick();
  checkGuide('#actKeys', 'Latest', 'Agents');
  check(streams.has('child') && selected === t.id, 'read child outside shell without leaving parent');
  streams.get('child')({sequence:2, event:{type:'message.updated',payload:{
    id:'agent-row',role:'assistant',threadId:'child',text:'Updated child <strong>',createdAt:stamp(0),
  }}});
  await tick();
  await tick();
  check($('#actContent').textContent.includes('Updated child <strong>') && !$('#actContent strong'), 'child live text');
  const block = [...document.querySelectorAll('.agentText')].find(el => el.textContent.includes('Updated child'));
  streams.get('child')({sequence:3, event:{type:'message.updated',payload:{
    id:'agent-row',role:'assistant',threadId:'child',text:'Final child reply',createdAt:stamp(0),
  }}});
  await tick();
  await tick();
  check(block.isConnected && block.textContent === 'Final child reply', 'child revisions preserve message nodes');
  key(461);
  check(!streams.has('child') && document.activeElement.textContent.includes('Worker'), 'back releases child');
  clickAction('Summary');
  check($('#actContent').textContent.includes('Report complete') && !streams.has('child'), 'unlinked summary');
  key(37);
  clickAction('Read  ·  Worker');
  $('#actTabs [data-tab=thread]').click();
  check(!streams.has('child'), 'leaving runs stops child subscription');
  if (document.activeElement.tagName === 'TEXTAREA') key(27);
  key(27);
  check(!actions.open, 'back to list');
  t.pendingBackgroundTasks=[{kind:'subagent',taskId:'worker',childThreadId:'child',description:'Worker'}];
  sceneId=t.id;
  changeView('cats');
  check(visibleJobs.find(j=>j.id===t.id).kittens.length===1,'linked kitten');
  key(49);
  await tick();
  await tick();
  check(actions.open && streams.has('child'),'kitten opens conversation');
  key(461);key(461);
  check(!streams.has('child') && memory('spots').size && memory('coats').has(t.id),'release kitten and keep memories');
  document.body.textContent = 'PASS all actions';
}
async function exerciseMulti() {
  changeView('cats');
  key(48);
  await tick();
  check(view === 'multi' && streams.size === 4 && multi.threadId === 't0', '0 opens four panes');
  checkGuide('footer', 'Pane', 'Focus', 'Choose', 'Back');
  const first = multi.threadId;
  key(39);
  const second = multi.threadId;
  check(first !== second, 'horizontal selection');
  key(406);
  await tick();
  check($('#actTitle').textContent === demo.threads.find((t) => t.id === second).title, 'Actions target');
  key(461);
  const calls = opened;
  key(13);
  check(
    peek.open && peek.dataset.mode === 'focus' && selected === second && calls === opened,
    'Focus reuses stream',
  );
  checkGuide('#peekKeys', 'Multi-view', 'Follow');
  key(39);
  checkGuide('#peekKeys', 'OK / →', 'Focus', 'Stop');
  key(13);
  check(peek.dataset.mode === 'focus', 'Follow returns to Focus on the grid');
  streams.get(second)({
    sequence: 9,
    event: {
      type: 'message.updated',
      payload: { id: 'm1', role: 'assistant', text: 'Only in the second pane', createdAt: stamp(0) },
    },
  });
  check(rows.at(-1).text === 'Only in the second pane', 'live message in reader');
  key(461);
  check(!peek.open && streams.size === 4 && multi.threadId === second, 'Focus returns to pane');
  key(38);
  check(multi.editing && $('#lineup').scrollHeight <= $('#lineup').clientHeight, 'chooser fits');
  check($('#paneMap .target').textContent === '2' && $('#paneMap').children.length === 4, 'active pane map');
  check($('#paneOptions').scrollWidth <= $('#paneOptions').clientWidth, 'vertical scrolling only');
  check($('#paneKeys').textContent.includes('Choose thread'), 'pane shortcuts');
  checkGuide('#paneKeys', 'Pane', 'OK / →', 'Back / 0');
  key(39);
  check($('#paneKeys').textContent.includes('Assign'), 'thread shortcuts');
  key(40);
  key(13);
  check(multi.threadId === first, 'assign specific thread');
  key(38);
  key(38);
  key(13);
  check(streams.size === 2, 'two streams');
  check($('#paneMap').children.length === 2 && $('#paneKeys').textContent.includes('layout'), 'two-pane map');
  key(13);
  check(streams.size === 3, 'three streams');
  check($('#paneMap').children.length === 3, 'three-pane map');
  key(461);
  Object.defineProperty(document, 'hidden', { value: true, configurable: true });
  document.dispatchEvent(new Event('visibilitychange'));
  check(!streams.size, 'hidden app releases all panes');
  delete document.hidden;
  document.dispatchEvent(new Event('visibilitychange'));
  await tick();
  check(streams.size === 3 && multi.threadId === first, 'resume restores fixed slot');
  key(40);
  check($('#multi .multiCard[aria-pressed=true]').dataset.slot === '2', 'three pane navigation');
  key(405);
  key(40);
  key(13);
  check(document.documentElement.dataset.mode === 'light', 'light mode');
  const transfer = multi.threadId,
    beforeTransfer = opened;
  key(403);
  check(
    !dashboard && streams.size === 1 && selected === transfer && opened === beforeTransfer,
    'Threads inherits selected stream',
  );
  key(403);
  check(
    streams.size === 3 && JSON.parse(localStorage.getItem('multiView')).fixed[1] === first,
    'saved lineup',
  );
  key(404);cards.children[0].click();
  check(view === 'duty' && !streams.size, 'no leaked subscriptions');
  const active = { id: 'a', status: 'running', updatedAt: stamp(1) };
  const waiting = { id: 'b', status: 'waiting', pendingRuntimeRequest: { id: 'q' } };
  const settled = { id: 'c', settledOverride: 'settled', pendingRuntimeRequest: { id: 'old' } };
  const recent = { id: 'd', status: 'completed', latestRunCompletedAt: stamp(3) };
  const sample = [active, waiting, settled, recent];
  const ids = (fixed, prev = []) =>
    arrangePanes(sample, fixed, prev, Date.now())
      .map((t) => t?.id)
      .join('');
  check(ids([null, null]) === 'ba', 'auto selects pending and running');
  check(ids([null, null], ['a', 'b']) === 'ab', 'stable after reorder');
  check(ids(['c', null, null]) === 'cba', 'manual settled slot only');
  check(ids(['missing', null, null, null]) === 'bad', 'missing slot falls back to auto without duplicates');
  threads = [];
  key(48);
  check(!multi.threadId && !streams.size, 'empty board');
  checkGuide('footer', 'Choose');
  check(!$('#keys').textContent.includes('Focus'), 'empty pane has no reader shortcut');
  key(13);
  check(multi.editing, 'empty slot opens chooser');
  key(461);
  key(461);
  check(view === 'duty', 'Back returns');
  document.body.textContent = 'PASS all actions';
}
window.addEventListener("load",()=>setTimeout(async () => {
  try {
    await document.fonts.ready;
    if (location.hash === '#exercise-multi') await exerciseMulti();
    else if (location.hash) await screenshot(location.hash.slice(1));
    else await exercise();
  } catch (error) {
    document.body.textContent = 'FAIL ' + error.message + ' ' + error.stack;
  }
}, 100));
