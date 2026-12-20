'use strict';
// The six lots line up with the remote targets below the skyline.
const canvas = document.querySelector('#city canvas');
const ctx = canvas.getContext('2d');
function rect(x,y,w,h,color) {
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x),Math.round(y),w,h);
}

function dusk() {
  let seed = 95;
  const random = n => (seed = seed * 16807 % 2147483647) % n;
  const sky = ctx.createLinearGradient(0,0,0,145);
  const lightSky = document.documentElement.dataset.mode === 'light';
  for (const [stop,color] of lightSky ? [[0,'#edf5ff'],[.45,'#78b5df'],[1,'#ffbe83']] : [[0,'#000'],[.27,'#1b2346'],[.57,'#54477a'],[.83,'#c06877'],[1,'#ffaf67']])
    sky.addColorStop(stop,color);
  rect(0,0,480,165,sky);
  for (let i=0;i<96;i++) {
    const x=random(480), y=16+random(88);
    rect(x,y,1,1,i%4 ? '#8686a9' : '#f3d8bd');
    if (i%15===0) { rect(x-1,y,3,1,'#edd9b7'); rect(x,y-1,1,3,'#edd9b7'); }
  }
  for (let y=-10;y<=10;y++) {
    const r=Math.round(Math.sqrt(100-y*y));
    const cut=Math.round(Math.sqrt(Math.max(0,100-(y+4)**2)));
    rect(370-r,33+y,Math.min(r*2+1,7+r-cut),1,'#ffdf99');
  }
  for (let i=0;i<21;i++) {
    const x=random(480), y=73+random(55);
    rect(x,y,random(37)+8,1,'#ffb39155');
    rect(x+6,y-2,random(15)+3,2,'#ffb39133');
  }
  for (let layer=0;layer<2;layer++) {
    const shade=layer ? '#27243f' : '#483953';
    for(let x=0;x<480;) {
      const w=4+random(13), h=12+random(36)-layer*11;
      rect(x,165-h,w,h,shade);
      rect(x+2,161-h,2,4,shade);
      for(let y=168-h;y<164;y+=4) for(let k=x+1;k<x+w-1;k+=3)
        if (!random(4)) rect(k,y,1,1,'#d8968266');
      x+=w+random(3);
    }
  }
}

function skyline(lots, focus, target) {
  dusk();
  lots.forEach(([,items], index) => {
    const x = 33 + index*74;
    const rows = Math.ceil(items.length / 6);
    const roof = 139 - Math.min(rows,12)*7;
    const front = index === focus;
    const edge = front ? getComputedStyle(document.documentElement).getPropertyValue('--night').trim() : '#686389';
    rect(x+3,roof-6,14,6,'#13172a');
    rect(x+7,roof-14,1,9,'#161b2e');
    rect(x+7,roof-15,1,1,'#ff9385');
    rect(x+35,roof-4,6,4,'#101527');
    rect(x,roof,44,165-roof,front ? '#1f2539' : '#14172b');
    rect(x+41,roof,3,165-roof,'#0b1021');
    rect(x-1,roof,46,2,edge);
    if(front) {
      rect(x,roof,1,165-roof,edge);
      rect(x+43,roof,1,165-roof,edge);
      // A tiny rooftop robot points out the project controlled by the D-pad.
      const y=roof-14;
      rect(x+24,y-3,1,4,edge); rect(x+23,y-4,3,2,edge);
      rect(x+18,y,13,9,edge); rect(x+20,y+2,9,5,'#201d31');
      for(const offset of [21,26]) {
        rect(x+offset,y+3,2,blink?1:3,'#a7ffe6');
        rect(x+offset,y+9,2,3,edge);
      }
      rect(x+16,y+4,2,4,edge); rect(x+31,y+2,2,5,edge);
    }
    const start = Math.floor(Math.max(0,items.indexOf(target))/72)*72;
    items.slice(start,start+72).forEach((t,i)=>{
      const wx=x+4+i%6*6, wy=roof+6+Math.floor(i/6)*7;
      if(t===target) rect(wx-1,wy-1,6,6,'#fff4d8');
      rect(wx,wy,4,4,stateOf(t)==='waiting' ? '#ffb638' : stateOf(t)==='running' ? '#55efae' : '#565d80');
      rect(wx,wy+2,4,1,'#17193166');
    });
    rect(x+17,154,10,11,'#080b17');
    rect(x+18,154,8,1,edge);
    rect(x+21,155,1,10,'#393850');
  });
}


let lots = [], focusLot = -1, offset = 0, target, blink = false, idleTimer;
const city = document.getElementById('city');

function paintCity() {
  if (!city.hidden) skyline(lots.slice(offset,offset+6),focusLot-offset,target);
}

function wakeCity() {
  clearTimeout(idleTimer);
  document.body.classList.remove('ambient');
  if (!city.hidden) idleTimer = setTimeout(() => {
    if (!city.hidden && !picker.open && !peek.open) document.body.classList.add('ambient');
  },30000);
}
for (const event of ['keydown','pointermove','pointerdown','wheel']) {
  document.addEventListener(event,wakeCity,true);
}
picker.addEventListener('close',wakeCity);
new MutationObserver(paintCity).observe(document.documentElement,{
  attributes:true,attributeFilter:['data-mode','data-theme']
});

function showCity(open,running,waiting) {
  lots = [...groupThreads(open)];
  target = open.find(t=>t.id===target?.id) || open[0];
  focusLot = lots.findIndex(([,items])=>items.includes(target));
  offset = Math.max(0,Math.floor(focusLot/6)*6);
  const items = lots[focusLot]?.[1] || [];
  const name = t => projects.get(t.projectId) || 'No project';
  $('#where').textContent = target ? name(target)+'  /  '+(items.indexOf(target)+1)+' of '+items.length : '';
  $('#subject').textContent = target ? target.title || 'Untitled' : 'No open threads';
  $('#detail').textContent = target ? ({waiting:'Needs input',running:'Running'})[stateOf(target)] || 'Idle' : '';
  $('#totals').replaceChildren();
  for (const [num,label,style] of [[running,'Running','running'],[waiting,'Need input','waiting'],[open.length,'Open','']]) {
    const metric = element('span','');
    metric.append(element('strong',num,style),label);
    $('#totals').append(metric);
  }
  $('#districts').replaceChildren(...lots.slice(offset,offset+6).map(([,items],i)=>{
    const button = element('button',name(items[0]));
    button.setAttribute('aria-current',String(i+offset===focusLot));
    button.onclick = () => pickLot(i+offset);
    return button;
  }));
  $('#activity').textContent = lots.length ? 'Project '+(focusLot+1)+' of '+lots.length : '';
  screenKeys(lots.length > 1 && ['← →', 'Project'], items.length > 1 && ['↑ ↓', 'Thread'],
    target && ['OK', 'Peek']);
  paintCity();
}

function pickLot(index) {
  if (!lots[index]) return;
  if (index===focusLot) return openPeek(target.id);
  target = lots[index][1][0];
  draw();
}

function cityKey(key) {
  if (!target) return;
  if (key===13) return openPeek(target.id);
  if (key===37 || key===39) {
    if (lots.length>1) pickLot((focusLot+(key===37?-1:1)+lots.length)%lots.length);
  } else {
    const items = lots[focusLot][1];
    target = items[(items.indexOf(target)+(key===38?-1:1)+items.length)%items.length];
    draw();
  }
}
canvas.onclick = event => {
  const x = (event.clientX-canvas.getBoundingClientRect().left)*480/canvas.clientWidth;
  if (x>=18 && x<462) pickLot(offset+Math.floor((x-18)/74));
};
setInterval(()=>{
  if (city.hidden || document.hidden || !target || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  blink = true;
  paintCity();
  setTimeout(()=>{blink=false; paintCity();},170);
},6200);

function tickCityClock() {
  const now = new Date();
  document.getElementById('airship').textContent = now.toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit'});
  setTimeout(tickCityClock,60000-now.getSeconds()*1000-now.getMilliseconds());
}
tickCityClock();
