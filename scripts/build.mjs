import { existsSync, cpSync, copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { isIPv4 } from 'node:net';
import { fileURLToPath } from 'node:url';

process.chdir(fileURLToPath(new URL('..', import.meta.url)));
const address = readFileSync('server.local.txt', 'utf8').trim();
const [ip, port] = address.split(':');
if (!isIPv4(ip) || !/^[1-9][0-9]{0,4}$/.test(port) || Number(port) > 65535 || address !== ip + ':' + port) {
  throw new Error('Expected the T3 server IPv4 address and port in server.local.txt');
}

mkdirSync('dist/app', { recursive: true });
cpSync('app/previews', 'dist/app/previews', { recursive: true });
for (const name of [
  'appinfo.json',
  'main.js',
  'gallery.js',
  'gallery.css',
  'airport.js',
  'observatory.js',
  'observatory.css',
  'history.js',
  'recap.js',
  'bulletin.js',
  'bulletin.css',
  'remote.js',
  'remote.css',
  'multi.js',
  'multi.css',
  'actions.js',
  'interactions.js',
  'modals.css',
  'actions.css',
  'conversation.js',
  'peek.js',
  'appearance.js',
  'skyline.js',
  'water.js',
  'cats.js',
  'alley.png',
  'alley-christmas.png',
  'Nunito.ttf',
  'Nunito-OFL.txt',
  'monaco.js',
  'scenes.js',
  'CIRCUIT-LICENSE.txt',
  'dashboard.js',
  'styles.css',
  'icon.png',
  'largeIcon.png',
]) {
  copyFileSync('app/' + name, 'dist/app/' + name);
}
const climate = existsSync('.env.weather') ? JSON.parse(readFileSync('.env.weather', 'utf8')) : null;
const prices = existsSync('.env.rates') ? JSON.parse(readFileSync('.env.rates', 'utf8')) : {};
const viewer = existsSync('.env.name') ? readFileSync('.env.name', 'utf8').trim() : '';
if (
  climate &&
  (!Number.isFinite(climate.latitude) ||
    !Number.isFinite(climate.longitude) ||
    typeof climate.timezone !== 'string')
)
  throw Error('Expected numeric latitude and longitude and a time zone');
let clips = false;
if (process.platform === 'win32') {
  try {
    execFileSync('pwsh.exe', ['-NoProfile', '-File', 'scripts/narrate.ps1'], {
      env: { ...process.env, T3WEBOS_VIEWER: viewer },
      windowsHide: true,
      timeout: 45000,
    });
    clips = true;
  } catch {
    console.warn('Offline narration unavailable. Using TV voices where supported.');
  }
}
writeFileSync(
  'dist/app/settings.js',
  'const tvSettings = ' + JSON.stringify({ climate, prices, viewer, clips }) + ';',
);
for (const name of ['index.html', 'client.js']) {
  const source = readFileSync('app/' + name, 'utf8');
  writeFileSync('dist/app/' + name, source.replaceAll('localhost:3773', address));
}
