'use strict';

function openDashboards() { openGallery(); }
// Direction hints change with focus. The four colour keys stay in remote order.
function keyGuide(id, ...entries) {
  const bar = document.getElementById(id);
  bar.replaceChildren(...entries.filter(Boolean).map(([key, label, click]) => {
    const item = document.createElement(click ? 'button' : 'span');
    const cap = document.createElement('kbd');
    cap.textContent = key;
    cap.dataset.key = key;
    item.append(cap, ' ' + label);
    if (click) item.onclick = click;
    return item;
  }));
}

for (const cap of document.querySelectorAll('.guide kbd')) cap.dataset.key = cap.textContent;
keyGuide('pairKeys', ['OK', 'Edit pairing code'], ['Enter', 'Connect']);

function screenKeys(...entries) {
  keyGuide('keys', ...entries);
  const grid = dashboard && view === 'multi';
  $('#multiKey span').textContent = grid ? 'Choose' : 'Multi-view';
  $('#appearance span').textContent = dashboard && view === 'cats' ? 'Theme & season' : 'Theme';
  $('#redKey').hidden = reading && !dashboard;
  $('#redKey span').textContent = dashboard ? 'Threads' : 'Dashboard';
  $('#greenKey').hidden = false;
  $('#greenKey span').textContent = 'Dashboards';
}

document.getElementById('redKey').onclick = () => dashboard ? $('#browse').click() : switchView(true);
document.getElementById('greenKey').onclick = openDashboards;
document.getElementById('readerGreen').onclick = openDashboards;
document.getElementById('readerTheme').onclick = () => openPicker();
