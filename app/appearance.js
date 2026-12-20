'use strict';

const picker = document.getElementById('picker');
const palettes = Array.from(picker.querySelectorAll('[data-theme]'));
const modeButton = document.getElementById('mode');
const seasonButton = document.getElementById('season');
const appearanceButton = document.getElementById('appearance');
const root = document.documentElement;
const saved = localStorage.getItem('appearance')?.split('/') || [];
let palette = Math.max(0, palettes.findIndex(b => b.dataset.theme === saved[0]));
let light = saved[1] === 'light';
let christmas = saved[2] === 'christmas';
let original;

function previewAppearance() {
  root.dataset.theme = palettes[palette].dataset.theme;
  root.dataset.mode = light ? 'light' : 'dark';
  root.dataset.alley = christmas ? 'christmas' : 'classic';
  seasonButton.setAttribute('aria-pressed',String(christmas));
  seasonButton.textContent = christmas ? 'Green · Christmas on' : 'Green · Christmas off';
  if (picker.open && !seasonButton.hidden) renderer?.paint(0);
  palettes.forEach((button,i) => button.setAttribute('aria-pressed',String(i === palette)));
  modeButton.textContent = light ? '↑ ↓   Light' : '↑ ↓   OLED black';
  modeButton.setAttribute('aria-label', light ? 'Switch to OLED black' : 'Switch to light mode');

}

function openPicker() {
  original = {palette,light,christmas};
  seasonButton.hidden = !dashboard || view !== 'cats';
  picker.showModal();
  palettes[palette].focus();
}

function finishAppearance(save) {
  if (save) localStorage.setItem('appearance',[root.dataset.theme,root.dataset.mode,root.dataset.alley].join('/'));
  else {
    ({palette,light,christmas} = original);
    previewAppearance();
  }
  picker.close();
  if (!dashboard) {
    if (reading) messages.focus();
    else draw();
  }
}

function appearanceKey(key) {
  if (!picker.open) return openPicker();
  if (key === 13) return finishAppearance(true);
  if ([27,461,405,84].includes(key)) return finishAppearance(false);
  if ([37,39].includes(key)) palette = (palette + (key===37 ? -1 : 1) + palettes.length) % palettes.length;
  if ([38,40].includes(key)) light = !light;
  if (key === 404 && !seasonButton.hidden) christmas = !christmas;
  previewAppearance();
  palettes[palette].focus();
}

appearanceButton.onclick = openPicker;
palettes.forEach((button,index) => {
  button.onclick = () => { palette = index; previewAppearance(); };
});
modeButton.onclick = () => { light = !light; previewAppearance(); };
seasonButton.onclick = () => appearanceKey(404);
document.getElementById('apply').onclick = () => finishAppearance(true);
document.getElementById('cancel').onclick = () => finishAppearance(false);
picker.oncancel = event => { event.preventDefault(); finishAppearance(false); };
previewAppearance();
