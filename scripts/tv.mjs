// Run with the localhost port printed by ares-inspect for this app.
import {execFileSync} from 'node:child_process';
const port = Number(process.argv[2]);
if (!Number.isInteger(port) || port < 1 || port > 65535) throw Error('Invalid inspector port');
const origin = 'http://localhost:' + port;
const targets = await (await fetch(origin + '/json/list')).json();
const target = targets.find(t => t.url === 'file:///media/developer/apps/usr/palm/applications/com.example.t3webos/index.html');
if (!target) throw Error('T3WebOS is not open');
const ws = new WebSocket('ws://localhost:' + port + '/devtools/page/' + target.id);
const timeout = setTimeout(() => process.exit(1), 20000);
ws.onopen = () => {
  let expression = `({state:document.querySelector('output').textContent, threads:threads.length,
    pins:threads.filter(t=>t.pinnedAt).length, messages:rows.length,
    paired:!!token, interactive:typeof canOperate==='function' && canOperate(), shellState, threadState, selected:!!selected,
    error:document.querySelector("#error").textContent,visibility:document.visibilityState})`;
  if (['pair','pair-interactive'].includes(process.argv[3])) {
    const extra = process.argv[3] === 'pair-interactive' ? ' --scope orchestration:operate' : '';
    const result = execFileSync('cmd.exe', ['/d','/c','t3.cmd auth pairing create --scope orchestration:read'+extra+' --ttl 2m --label LG-C4 --json'], {encoding:'utf8'});
    const {credential} = JSON.parse(result);
    if (!credential) throw Error('No pairing credential');
    expression = `if(!token && !document.hidden){document.querySelector("input").value=${JSON.stringify(credential)};form.requestSubmit()};token?"Already paired":document.hidden?"Open the app first":"Submitted"`;
  }
  ws.send(JSON.stringify({id:1,method:'Runtime.evaluate',params:{expression,awaitPromise:false,returnByValue:true}}));
};
ws.onmessage = event => {
  const {result} = JSON.parse(event.data);
  if (!result) return;
  if (result.exceptionDetails) { console.error('App diagnostic failed'); process.exitCode = 1; }
  else console.log(result.result.value);
  clearTimeout(timeout);
  ws.close(); setTimeout(() => process.exit(), 200);
};
