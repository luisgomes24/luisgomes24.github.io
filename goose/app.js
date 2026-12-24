{
// The honk comes at a random moment between these two, in seconds
const SCRAMBLE=[6,15];
// Extra seconds after a Swap, to read the new question
const READ=3;
const CARDS=[
 ['target','Target','Assault Goose','#cf2a31','Egg holder only',12,'Hand the egg to any other player.'],
 ['steal','Steal','Sneaky Goose','#6b46a8','Anyone but the egg holder',10,'Take the egg from its holder.'],
 ['swap','Swap','Switcharo Goose','#13788f','Anyone',8,'Tap Swap in the app. A new question appears and the hidden timer restarts. Clues stay in play.'],
 ['clue','Clue','Gooselings','#2c7a2b','Egg holder only',10,'Leave it on the table. After the honk, whoever answers gets one wrong option removed. Only two Clues count.'],
 ['deflect','Deflect','Guardian Goose','#4d5a66','Anyone',6,'Cancel the last goose card, even another Deflect. To cancel a Swap, tap Deflect in the app.']];
const PILES={2:[8,4,2],3:[10,6,4],4:[10,6,4],5:[12,8,6]};
const E='M30 4C45 4 55 28 55 44S44 70 30 70 5 60 5 44 15 4 30 4z';
const egg=(x,y,s,b)=>`<g transform="translate(${x} ${y}) scale(${s})"><path d="${E}" fill="#f7f1e1" stroke="#221504" stroke-width="3.5"/><path d="M50 32c6 24-8 36-24 34 12-4 22-14 24-34z" fill="#d6c9a8"/>${b?'<path d="M18 9l6 10-3 8 8 8 0 12 6-13 6-6-1-9 5-7C38 2 22 0 18 9z" fill="#8a6847" stroke="#221504" stroke-width="2.5" stroke-linejoin="round"/><path d="M6 72c0-6 12-4 16-12 3-6 12-5 15 1 3 7 17 4 17 11 0 6-48 6-48 0z" fill="#f2b431" stroke="#221504" stroke-width="3"/>':''}</g>`;
const eggs=(n,b)=>`<svg viewBox="0 0 120 84" aria-hidden="true">${n>1?egg(n>2?8:14,20,.75,b):''}${n>2?egg(68,20,.75,b):''}${egg(n==2?46:30,3,1,b)}</svg>`;
const $=i=>document.getElementById(i),copy=x=>JSON.parse(JSON.stringify(x));
const store={get(k){try{return JSON.parse(localStorage.getItem(k))}catch{return null}},set(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch{}}};
const shuf=a=>{for(let i=a.length;i-->1;){const j=Math.random()*(i+1)|0;[a[i],a[j]]=[a[j],a[i]]}return a};

/* ---- game ---- */
let used=(store.get('goose-used')||[]).filter(i=>BANK[i]),S,back=[],end=0,tick=0,ac,lock,sound=store.get('goose-sound')!==false;
function draw(){const all=BANK.map((_,i)=>i);let c=all.filter(i=>!used.includes(i));if(!c.length){used=used.slice(-10);c=all.filter(i=>!used.includes(i))}
  const q=c[Math.random()*c.length|0];used.push(q);store.set('goose-used',used);return{stage:'ask',q,order:shuf([0,1,2,3]),gone:[],sel:null,old:null}}
function tone(f,t,d,v,type){if(!ac||!sound)return;const o=ac.createOscillator(),g=ac.createGain(),n=ac.currentTime+t;o.type=type;o.frequency.setValueAtTime(f,n);o.frequency.exponentialRampToValueAtTime(f*.72,n+d);g.gain.setValueAtTime(v,n);g.gain.exponentialRampToValueAtTime(.001,n+d);o.connect(g).connect(ac.destination);o.start(n);o.stop(n+d)}
const honk=()=>{for(const t of[0,.32]){tone(440,t,.26,.35,'sawtooth');tone(335,t,.26,.3,'square')}try{navigator.vibrate?.([200,100,300])}catch{}};
const awake=async()=>{try{if(!lock||lock.released)lock=await navigator.wakeLock.request('screen')}catch{}};
const say=(b,t)=>{const x=document.createElement('b');x.textContent=b;$('say').replaceChildren(...(b?[x]:[]),t)};
function render(){const q=BANK[S.q],T=S.stage,d=T=='done',win=d&&S.sel===0;$('play').className='view '+T;$('q').textContent=q[2];
  $('mood').src=`img/${T=='honk'?'target':T=='run'?'swap':d?(win?'clue':'deflect'):'steal'}.webp`;
  if(T=='honk')say('Honk!','Egg holder, answer now.');else if(T=='run')say('Play cards!',q[1]);else if(d)say(win?'Wise goose!':'Cracked!',win?'Keep the egg, or break one in another nest.':'Flip one of your whole eggs to red. None? Take this one broken.');else say(q[1],'Read it all aloud, then start.');
  $('opts').replaceChildren(...S.order.map((o,k)=>{const b=document.createElement('button'),g=S.gone.includes(o),l=document.createElement('b'),t=document.createElement('span'),e=document.createElement('em');
    l.textContent='ABCD'[k];t.textContent=q[3+o];e.textContent=d&&!o?'Correct':d&&o==S.sel?'Chosen':'';b.append(l,t,e);
    b.className=d&&!o?'ok':d&&o==S.sel?'no':g?'gone':'';b.disabled=g||T!='honk';
    b.onclick=step(()=>{S.sel=o;S.stage='done';setTimeout(()=>$('go').focus({preventScroll:true}))});return b}));
  const r=T=='run';$('bi').src=`img/${r?'deflect':'clue'}.webp`;$('bt').textContent=r?'Deflect':'Clue';$('bs').textContent=r?'Undo the swap':S.gone.length>1?'Two used, no more':'Tap once per Clue on the table';$('b').disabled=r?!S.old:S.gone.length>1;
  $('snd').textContent=sound?'Sound on':'Sound off';$('undo').disabled=!back.length;$('go').textContent=d?'Next question':'Start the scramble';store.set('goose-q2',{S,back})}
const step=f=>()=>{back.push(copy(S));f();render()};
const arm=x=>{end=Date.now()+1e3*(x+SCRAMBLE[0]+Math.random()*(SCRAMBLE[1]-SCRAMBLE[0]));tick=0};
$('go').onclick=()=>{
  if(S.stage=='done'){S=draw();back=[];render();scrollTo(0,0)}
  else step(()=>{try{ac=ac||new(window.AudioContext||window.webkitAudioContext)();ac.resume()}catch{}awake();S.stage='run';arm(0)})()};
setInterval(()=>{if(S?.stage!='run')return;if(Date.now()>=end){S.stage='honk';back=[];honk();$('flash').classList.add('on');setTimeout(()=>$('flash').classList.remove('on'),1300);render()}else if(++tick%5==0)tone(900,0,.04,.08,'square')},100);
$('a').onclick=()=>{const o={q:S.q,order:S.order};S={...draw(),stage:'run',old:o};arm(READ);render()};
$('b').onclick=()=>{if(S.stage=='run'){const o={q:S.q,order:S.order};Object.assign(S,S.old,{old:o});arm(READ);render()}
  else step(()=>{const w=[1,2,3].filter(o=>!S.gone.includes(o));S.gone.push(w[Math.random()*w.length|0])})()};
$('undo').onclick=()=>{S=back.pop();render()};$('snd').onclick=()=>{sound=!sound;store.set('goose-sound',sound);render()};

/* ---- cards ---- */
$('deck').innerHTML=CARDS.map(([k,n,g,c,w,x,t])=>`<article class="gc" style="--c:${c}"><div><div><h2>${n}</h2><small>${w}</small></div><div class="art"><img src="img/${k}.webp" alt=""></div><strong>${g}</strong><p>${t}</p><small style="margin-top:auto">${x} in the deck</small></div></article>`).join('');
$('dots').innerHTML=CARDS.map((c,i)=>`<button aria-label="${c[1]}" aria-current="${!i}"><i></i></button>`).join('');
const kids=[...$('deck').children],dots=[...$('dots').children],goTo=i=>{const c=kids[i],d=$('deck');d.scrollTo({left:c.offsetLeft-d.offsetLeft-(d.clientWidth-c.offsetWidth)/2,behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'auto':'smooth'})};
let at=0;dots.forEach((b,i)=>b.onclick=()=>goTo(i));
$('deck').addEventListener('scroll',()=>{const d=$('deck'),m=d.scrollLeft+d.clientWidth/2;let n=0,best=1e9;kids.forEach((c,i)=>{const x=Math.abs(c.offsetLeft-d.offsetLeft+c.offsetWidth/2-m);if(x<best){best=x;n=i}});if(n!=at){at=n;dots.forEach((b,i)=>b.setAttribute('aria-current',i==n))}},{passive:true});
$('deck').addEventListener('keydown',e=>{const s={ArrowRight:1,ArrowLeft:-1}[e.key];if(s){e.preventDefault();goTo(Math.max(0,Math.min(kids.length-1,at+s)))}});
const red=[0,0,0],eggCards=()=>{$('eggs').innerHTML=[1,2,3].map((n,i)=>{const r=red[i],v=r?'−'+Math.min(n,2):'+'+n;return`<button class="${r?'r':''}" aria-label="${v} egg card, tap to flip"><span>${eggs(r?Math.min(n,2):n,r)}${v}</span>${[12,8,6][i]} cards</button>`}).join('');[...$('eggs').children].forEach((b,i)=>b.onclick=()=>{red[i]^=1;eggCards();$('eggs').children[i].focus()})};eggCards();

/* ---- instructions ---- */
let players=4;const pile=()=>{$('who').innerHTML=[2,3,4,5].map(n=>`<button aria-pressed="${n==players}" aria-label="${n} players">${n}</button>`).join('');[...$('who').children].forEach((b,i)=>b.onclick=()=>{players=i+2;pile();$('who').children[i].focus()});
  const p=PILES[players];$('pile').innerHTML=p.map((n,i)=>`<div><b>${n}</b>of +${i+1}</div>`).join('')+`<div><b>${p[0]+p[1]+p[2]}</b>rounds</div>`};pile();

/* ---- menu and views ---- */
$('rays').innerHTML=Array.from({length:12},(_,i)=>`<path transform="rotate(${i*30} 200 380)" d="M200 380L120-700h160z"/>`).join('');
function route(){const v=['play','cards','rules'].includes(location.hash.slice(1))?location.hash.slice(1):'menu';
  for(const x of['menu','play','cards','rules'])$(x).hidden=x!=v;
  if(v!='play'&&S.stage=='run'){S.stage='ask';back=[];render()}
  if(v=='play')awake();scrollTo(0,0)}
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&!$('play').hidden)awake()});
const hot=window.claude?.hot;hot?.snapshot?.(()=>({S,back}));
const start=d=>{const o=d?.S?.stage?d:store.get('goose-q2'),s=o?.S;if(s&&['ask','run','honk','done'].includes(s.stage)&&s.gone&&BANK[s.q]){S=s;back=o.back||[];if(s.stage=='run'){S.stage='ask';back=[]}}else S=draw();render();route();addEventListener('hashchange',route)};
hot?.ready?hot.ready(start):start(hot?.data);
}
