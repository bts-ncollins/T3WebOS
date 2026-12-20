import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { isIPv4 } from 'node:net';
import { fileURLToPath } from 'node:url';

process.chdir(fileURLToPath(new URL('..', import.meta.url)));
const address = readFileSync('server.local.txt', 'utf8').trim();
const [ip, port] = address.split(':');
if (!isIPv4(ip) || !/^[1-9][0-9]{0,4}$/.test(port) || Number(port) > 65535 ||
    address !== ip + ':' + port) {
  throw new Error('Expected the T3 server IPv4 address and port in server.local.txt');
}

mkdirSync('dist/app', { recursive: true });
for (const name of ['appinfo.json', 'main.js', 'remote.js', 'remote.css', 'multi.js', 'multi.css', 'actions.js', 'interactions.js', 'modals.css', 'actions.css', 'conversation.js', 'peek.js', 'appearance.js', 'skyline.js', 'water.js', 'cats.js', 'alley.png', 'alley-christmas.png', 'Nunito.ttf', 'Nunito-OFL.txt', 'monaco.js', 'scenes.js', 'CIRCUIT-LICENSE.txt', 'dashboard.js', 'styles.css', 'icon.png', 'largeIcon.png']) {
  copyFileSync('app/' + name, 'dist/app/' + name);
}
for (const name of ['index.html', 'client.js']) {
  const source = readFileSync('app/' + name, 'utf8');
  writeFileSync('dist/app/' + name, source.replaceAll('localhost:3773', address));
}
