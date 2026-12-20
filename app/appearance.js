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

// The same block of Cityscape in all four palettes, using each theme's real
// ground, focus and running colours. Keep these separate from the live canvas.
function paintPalette(button) {
  const sample = button.querySelector('canvas');
  const ctx = sample.getContext('2d');
  const style = getComputedStyle(button);
  const accent = style.getPropertyValue('--accent');
  const live = style.getPropertyValue('--live');
  const sky = style.getPropertyValue('--sampleSky');
  const block = (x,y,w,h,color) => {
    ctx.fillStyle = color;
    ctx.fillRect(x,y,w,h);
  };
  block(0,0,96,48,sky);
  for (const [x,y] of [[8,8],[21,13],[38,6],[54,19],[63,9],[90,20]]) {
    block(x,y,1,3,live);
    block(x-1,y+1,3,1,live);
  }
  for (let y=-6; y<=6; y++) {
    const r = Math.round(Math.sqrt(36-y*y));
    block(76-r,13+y,r*2+1,1,accent);
    if (!light) block(80-r,10+y,r*2+1,1,sky);
  }
  const shade = style.getPropertyValue('--selected');
  for (const [i,h] of [16,24,12,30,20,11,16,22].entries()) {
    const x = i*12, top = 48-h;
    block(x,top,11,h,shade);
    block(x+3,top-2,5,2,shade);
    if (i===3) {
      block(x+5,top-7,1,5,accent);
      block(x+4,top-8,3,2,live);
    }
    for (let y=top+3; y<47; y+=5) {
      for (let k=0; k<2; k++) {
        if ((i+y+k)%3) block(x+2+k*5,y,2,2,(i+k)%3 ? accent : live);
      }
    }
  }
}
for (const button of palettes) {
  const sample = document.createElement('canvas');
  sample.width = 96;
  sample.height = 48;
  sample.setAttribute('aria-hidden','true');
  button.prepend(sample);
}

function previewAppearance() {
  root.dataset.theme = palettes[palette].dataset.theme;
  root.dataset.mode = light ? 'light' : 'dark';
  root.dataset.alley = christmas ? 'christmas' : 'classic';
  seasonButton.setAttribute('aria-pressed',String(christmas));
  seasonButton.textContent = christmas ? 'Green   Christmas' : 'Green   Classic';
  if (picker.open && !seasonButton.hidden) renderer?.paint(0);
  palettes.forEach((button,i) => button.setAttribute('aria-pressed',String(i === palette)));
  modeButton.textContent = light ? '↑ ↓   Light' : '↑ ↓   OLED black';
  modeButton.setAttribute('aria-label', light ? 'Switch to OLED black' : 'Switch to light mode');
  document.getElementById('themeChoice').textContent = palettes[palette].textContent + (light ? ' · Light' : ' · OLED black');
  if (picker.open) palettes.forEach(paintPalette);
}

function openPicker() {
  original = {palette,light,christmas};
  seasonButton.hidden = !dashboard || view !== 'cats';
  keyGuide('themeKeys', ['← →', 'Theme'], ['↑ ↓', 'Mode'], !seasonButton.hidden && ['Green', 'Season'],
    ['OK', 'Save'], ['Back', 'Cancel']);
  document.getElementById('themeContext').textContent = 'Preview   /   ' +
    (document.querySelector('header [aria-pressed=true]')?.textContent || 'Threads');
  picker.showModal();
  palettes.forEach(paintPalette);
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
