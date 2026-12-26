{
// The honk comes at a random moment between these two, in seconds
const SCRAMBLE=[6,15];
// Seconds to read each new question, then seconds to answer, which start once the honk screen (ms) is gone
const READ=15,ANSWER=15,FLASH=1300;
const CARDS=[['target','Target','Assault Goose','#cf2a31',12],['steal','Steal','Sneaky Goose','#6b46a8',10],['swap','Swap','Switcharo Goose','#13788f',8],['clue','Clue','Gooselings','#2c7a2b',10],['deflect','Deflect','Guardian Goose','#4d5a66',6]];
const PILES={2:[8,4,2],3:[10,6,4],4:[10,6,4],5:[12,8,6]};
const E='M30 4C45 4 55 28 55 44S44 70 30 70 5 60 5 44 15 4 30 4z';
const egg=(x,y,s,b)=>`<g transform="translate(${x} ${y}) scale(${s})"><path d="${E}" fill="#f7f1e1" stroke="#221504" stroke-width="3.5"/><path d="M50 32c6 24-8 36-24 34 12-4 22-14 24-34z" fill="#d6c9a8"/>${b?'<path d="M18 9l6 10-3 8 8 8 0 12 6-13 6-6-1-9 5-7C38 2 22 0 18 9z" fill="#8a6847" stroke="#221504" stroke-width="2.5" stroke-linejoin="round"/><path d="M6 72c0-6 12-4 16-12 3-6 12-5 15 1 3 7 17 4 17 11 0 6-48 6-48 0z" fill="#f2b431" stroke="#221504" stroke-width="3"/>':''}</g>`;
const eggs=(n,b)=>`<svg viewBox="0 0 120 84" aria-hidden="true">${n>1?egg(n>2?8:14,20,.75,b):''}${n>2?egg(68,20,.75,b):''}${egg(n==2?46:30,3,1,b)}</svg>`;
const $=i=>document.getElementById(i),copy=x=>JSON.parse(JSON.stringify(x));
const store={get(k){try{return JSON.parse(localStorage.getItem(k))}catch{return null}},set(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch{}}};
const shuf=a=>{for(let i=a.length;i-->1;){const j=Math.random()*(i+1)|0;[a[i],a[j]]=[a[j],a[i]]}return a};

/* ---- language ---- */
let lang=store.get('goose-lang');if(lang!='en'&&lang!='pt')lang=/^pt/i.test(navigator.language||'')?'pt':'en';
let L=lang=='pt'?PT:EN;const words=[...document.querySelectorAll('[data-t]')].map(e=>[e,e.innerHTML]);

/* ---- questions ----
   Built-in questions work offline. English also tops up from the Open Trivia Database
   (opentdb.com, CC BY-SA 4.0): 50 per call, one call per 5 seconds, kept on this device. */
const bank=()=>lang=='pt'?BANK_PT:BANK.map(q=>q.slice(1));
const CATS=[9,10,17,20,21,22,23,25,27];
const hash=s=>{let h=0;for(const c of s)h=h*31+c.charCodeAt(0)|0;return h};
let web=store.get('goose-web')||[],seen=store.get('goose-seen')||[],busy=false;
async function topUp(){
  if(lang!='en'||busy||web.length>=100)return;busy=true;
  try{for(let n=0;n<3&&web.length<150;n++){
    if(n)await new Promise(r=>setTimeout(r,5500));
    const r=await fetch(`https://opentdb.com/api.php?amount=50&type=multiple&encode=url3986&category=${CATS[Math.random()*CATS.length|0]}`),d=await r.json();
    if(d.response_code)continue;
    for(const x of d.results){const u=decodeURIComponent,q=[u(x.category).split(': ').pop(),u(x.question),u(x.correct_answer),...x.incorrect_answers.map(u)];
      if(q.length==6&&q[1].length<=150&&Math.max(...q.slice(2).map(a=>a.length))<=45&&!seen.includes(hash(q[1]))&&!web.some(w=>w[1]==q[1]))web.push(q)}
    store.set('goose-web',web)}}catch{}
  busy=false}
let S,back=[],end=0,tick=0,ac,lock,sound=store.get('goose-sound')!==false;
function draw(){const B=bank();let c=B.filter(q=>!seen.includes(hash(q[1])));if(lang=='en')c=c.concat(web);
  if(!c.length){const h=B.map(q=>hash(q[1])),keep=new Set(seen.filter(x=>h.includes(x)).slice(-15));seen=seen.filter(x=>!h.includes(x)||keep.has(x));c=B.filter(q=>!keep.has(hash(q[1])))}
  const q=c[Math.random()*c.length|0];seen=seen.concat(hash(q[1])).slice(-4000);store.set('goose-seen',seen);
  if(web.includes(q)){web=web.filter(x=>x!=q);store.set('goose-web',web)}topUp();
  return{stage:'ask',lang,q,order:shuf([0,1,2,3]),gone:[],sel:null}}
function tone(f,t,d,v,type){if(!ac||!sound)return;const o=ac.createOscillator(),g=ac.createGain(),n=ac.currentTime+t;o.type=type;o.frequency.setValueAtTime(f,n);o.frequency.exponentialRampToValueAtTime(f*.72,n+d);g.gain.setValueAtTime(v,n);g.gain.exponentialRampToValueAtTime(.001,n+d);o.connect(g).connect(ac.destination);o.start(n);o.stop(n+d)}
const honk=()=>{for(const t of[0,.32]){tone(440,t,.26,.35,'sawtooth');tone(335,t,.26,.3,'square')}try{navigator.vibrate?.([200,100,300])}catch{}};
/* ---- reading aloud ----
   Uses the free voices of the phone itself. A new question is read out with its options, one short piece at a time because some browsers cut long ones. */
const synth=window.speechSynthesis;let voiceOn=store.get('goose-voice')!==false,talk=null;
const voices=()=>{try{return synth?.getVoices()||[]}catch{return[]}};
const tag=v=>v.lang.replace('_','-').toLowerCase();
const voice=()=>{const own=voices().filter(v=>tag(v).startsWith(lang)),best=lang=='pt'?['pt-pt']:['en-gb','en-us'];return best.map(b=>own.find(v=>tag(v)==b)).find(Boolean)||own[0]};
const canTalk=()=>!!synth&&(!voices().length||!!voice()); // an empty list can just mean the voices are still loading
const hush=()=>{talk=null;try{synth?.cancel()}catch{}};
function readAloud(){hush();if(!voiceOn||!canTalk())return;const v=voice(),me=talk={on:false};
  me.parts=[S.q[1],...S.order.map((o,k)=>'ABCD'[k]+': '+S.q[2+o]+'.')].map((t,i,a)=>{const u=new SpeechSynthesisUtterance(t);u.lang=v?.lang.replace('_','-')||(lang=='pt'?'pt-PT':'en-GB');if(v)u.voice=v;
    u.onstart=()=>me.on=true;u.onerror=()=>me.on=false;if(i==a.length-1)u.onend=()=>me.on=false;return u});
  try{me.parts.forEach(u=>synth.speak(u))}catch{talk=null}}
const awake=async()=>{try{if(!lock||lock.released)lock=await navigator.wakeLock.request('screen')}catch{}};
const say=(b,t)=>{const x=document.createElement('b');x.textContent=b;$('say').replaceChildren(...(b?[x]:[]),t)};
function render(){const q=S.q,M=L.mood,T=S.stage,d=T=='done',late=d&&S.sel===-1,win=d&&S.sel===0;$('play').className='view '+T;$('q').textContent=T=='ask'?(!canTalk()?L.noVoiceHint:voiceOn?L.ready:L.readyQuiet):q[1];$('q').classList.toggle('long',T!='ask'&&q[1].length>75);
  $('mood').src=`img/${T=='run'?'target':d?(win?'clue':'deflect'):'steal'}.svg`;
  if(T=='ask')say(...M.ask);else if(T=='run')say(...M.run);else if(T=='answer')say(...M.answer);else if(d)say(...(win?M.win:late?M.late:M.lose));else say(q[0],M.read);
  $('opts').replaceChildren(...S.order.map((o,k)=>{const b=document.createElement('button'),g=S.gone.includes(o),l=document.createElement('b'),t=document.createElement('span'),e=document.createElement('em');
    l.textContent='ABCD'[k];t.textContent=q[2+o];e.textContent=d&&!o?L.correct:d&&o==S.sel?L.chosen:'';b.append(l,t,e);
    b.className=d&&!o?'ok':d&&o==S.sel?'no':g?'gone':'';b.disabled=g||T!='answer';
    b.onclick=step(()=>{back[back.length-1].left=end-Date.now();S.sel=o;S.stage='done';setTimeout(()=>$('go').focus({preventScroll:true}))});return b}));
  $('bs').textContent=S.gone.length>1?L.clueMax:L.clueTap;$('b').disabled=S.gone.length>1;
  $('snd').textContent=sound?L.soundOn:L.soundOff;$('undo').disabled=!back.length;$('tl').hidden=T!='done'&&!(T=='ask'&&!back.length);$('go').textContent=d?L.next:T=='read'?L.skip:L.go;$('vo').textContent=!canTalk()?L.noVoice:voiceOn?L.voiceOn:L.voiceOff;$('vo').disabled=!canTalk();$('vo').setAttribute('aria-pressed',voiceOn&&canTalk());store.set('goose-q3',{S,back})}
const early=()=>S.stage=='answer'&&end-Date.now()>ANSWER*1e3; // ignore taps meant for the screen before the honk
const step=f=>()=>{if(early())return;back.push(copy(S));f();render()};
const arm=()=>{end=Date.now()+1e3*(SCRAMBLE[0]+Math.random()*(SCRAMBLE[1]-SCRAMBLE[0]));tick=0};
const clock=ms=>{end=Date.now()+ms;tick=0;count()};
const count=()=>{const r=S.stage=='read',all=r?READ:ANSWER,s=Math.min(all,Math.max(0,(end-Date.now())/1e3)),e=$('sec');e.textContent=Math.ceil(s);e.style.setProperty('--p',s/all);e.classList.toggle('hurry',!r&&s<=5)};
// Every new question gets time to be read. S.then says what follows: 'run' (hidden timer) or 'answer' (Swap after the honk)
const read=()=>{S.stage='read';clock(READ*1e3);readAloud()};
const readDone=()=>{hush();S.stage=S.then;if(S.stage=='run')arm();else clock(ANSWER*1e3);render()};
// Leaving the question pauses the answer clock
const pause=()=>{if(S.stage=='read'){hush();S.left=1}else if(S.stage=='run'){S.stage='ask';back=[]}else if(S.stage=='answer'&&!S.left)S.left=Math.max(1e3,end-Date.now())};
const resume=()=>{if(S.stage=='read'&&S.left){delete S.left;read()}else if(S.stage=='answer'&&S.left){clock(S.left);delete S.left}};
$('go').onclick=()=>{
  // The button to skip the reading appears where "Next question" was, so ignore a double tap
  if(S.stage=='read'){if(end-Date.now()<READ*1e3-800)readDone();return}
  try{ac=ac||new(window.AudioContext||window.webkitAudioContext)();ac.resume()}catch{}awake();
  if(S.stage=='done')S=draw();back=[];S.then='run';read();render();scrollTo(0,0)};
$('vo').onclick=()=>{voiceOn=!voiceOn;store.set('goose-voice',voiceOn);if(S.stage=='read')voiceOn?readAloud():hush();render()};
try{synth?.addEventListener('voiceschanged',()=>render())}catch{}
setInterval(()=>{
  // Never cut the voice off, but don't wait for a stuck one either
  if(S?.stage=='read'){if(S.left)return;count();if(Date.now()>=end&&!(talk?.on&&Date.now()<end+3e4))readDone();return}
  if(S?.stage=='answer'){if(S.left)return;count();
    if(Date.now()>=end){S.stage='done';S.sel=-1;back=[];tone(180,0,.5,.3,'square');render()}else if(++tick%10==0&&end-Date.now()<5e3)tone(900,0,.04,.08,'square');return}
  if(S?.stage!='run')return;if(Date.now()>=end){S.stage='answer';back=[];clock(FLASH+ANSWER*1e3);honk();$('flash').classList.add('on');setTimeout(()=>$('flash').classList.remove('on'),FLASH);render()}else if(++tick%5==0)tone(900,0,.04,.08,'square')},100);
// A Swap changes the question at once. After the time to read it, the timer that was running starts again: the hidden one before the honk, the answer clock after it.
$('a').onclick=step(()=>{const T=S.stage;if(T=='answer')back[back.length-1].left=Math.max(1e3,end-Date.now());S={...draw(),then:T};read()});
$('b').onclick=step(()=>{const w=[1,2,3].filter(o=>!S.gone.includes(o));S.gone.push(w[Math.random()*w.length|0])});
$('undo').onclick=()=>{hush();S=back.pop();if(S.stage=='run')arm();else resume();render()};$('snd').onclick=()=>{sound=!sound;store.set('goose-sound',sound);render()};

/* ---- tie-break ---- */
let T1=null,shown=false,usedB=store.get('goose-bonus')||[];
function drawB(){let c=BONUS.filter(b=>!usedB.includes(b[3]));if(!c.length){usedB=usedB.slice(-5);c=BONUS.filter(b=>!usedB.includes(b[3]))}
  T1=c[Math.random()*c.length|0];usedB.push(T1[3]);store.set('goose-bonus',usedB);shown=false}
function tie(){const pt=lang=='pt',[n,ue,up,qe,qp]=T1,u=pt?up:ue,x=document.createElement('b'),y=document.createElement('span'),z=document.createElement('small');$('tq').textContent=pt?qp:qe;
  x.textContent=u?String(n).replace(/\B(?=(\d{3})+$)/g,pt?' ':','):n;y.textContent=u||'';z.textContent=L.same;$('ta').replaceChildren(...(shown?[x,y,z]:[]));$('ta').hidden=!shown;$('tgo').textContent=shown?L.more:L.reveal}
$('tgo').onclick=()=>{if(shown)drawB();else shown=true;tie()};

/* ---- cards ---- */
const deck=()=>{$('deck').innerHTML=CARDS.map(([k,n,g,c,x],i)=>{const[w,t]=L.cardText[i];return`<article class="gc" style="--c:${c}"><div><div><h2>${n}</h2><small>${w}</small></div><div class="art"><img src="img/${k}.svg" alt=""></div><strong>${g}</strong><p>${t}</p><small style="margin-top:auto">${L.deck(x)}</small></div></article>`}).join('')};deck();
$('dots').innerHTML=CARDS.map((c,i)=>`<button aria-label="${c[1]}" aria-current="${!i}"><i></i></button>`).join('');
const dots=[...$('dots').children],goTo=i=>{const d=$('deck'),c=d.children[i];d.scrollTo({left:c.offsetLeft-d.offsetLeft-(d.clientWidth-c.offsetWidth)/2,behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'auto':'smooth'})};
let at=0;dots.forEach((b,i)=>b.onclick=()=>goTo(i));
$('deck').addEventListener('scroll',()=>{const d=$('deck'),m=d.scrollLeft+d.clientWidth/2;let n=0,best=1e9;[...d.children].forEach((c,i)=>{const x=Math.abs(c.offsetLeft-d.offsetLeft+c.offsetWidth/2-m);if(x<best){best=x;n=i}});if(n!=at){at=n;dots.forEach((b,i)=>b.setAttribute('aria-current',i==n))}},{passive:true});
$('deck').addEventListener('keydown',e=>{const s={ArrowRight:1,ArrowLeft:-1}[e.key];if(s){e.preventDefault();goTo(Math.max(0,Math.min(dots.length-1,at+s)))}});
const red=[0,0,0],eggCards=()=>{$('eggs').innerHTML=[1,2,3].map((n,i)=>{const r=red[i],v=r?'−'+Math.min(n,2):'+'+n;return`<button class="${r?'r':''}" aria-label="${L.flip(v)}"><span>${eggs(r?Math.min(n,2):n,r)}${v}</span>${L.cards([12,8,6][i])}</button>`}).join('');[...$('eggs').children].forEach((b,i)=>b.onclick=()=>{red[i]^=1;eggCards();$('eggs').children[i].focus()})};eggCards();

/* ---- instructions ---- */
let players=4;const pile=()=>{$('who').innerHTML=[2,3,4,5].map(n=>`<button aria-pressed="${n==players}" aria-label="${L.players(n)}">${n}</button>`).join('');[...$('who').children].forEach((b,i)=>b.onclick=()=>{players=i+2;pile();$('who').children[i].focus()});
  const p=PILES[players];$('pile').innerHTML=p.map((n,i)=>`<div><b>${n}</b>${L.of(i+1)}</div>`).join('')+`<div><b>${p[0]+p[1]+p[2]}</b>${L.rounds}</div>`};pile();

/* ---- language switch ---- */
function speak(){L=lang=='pt'?PT:EN;document.documentElement.lang=lang=='pt'?'pt-PT':'en';
  for(const[e,en]of words)e.innerHTML=lang=='pt'?PT.html[e.dataset.t]:en;
  document.querySelectorAll('[data-l]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.l==lang));
  $('credit').innerHTML=lang=='pt'?`${BANK_PT.length} perguntas em português.`:`${BANK.length} built-in questions, plus more from the <a href="https://opentdb.com">Open Trivia Database</a> (<a href="https://creativecommons.org/licenses/by-sa/4.0/">CC BY-SA 4.0</a>) when you are online.`;
  deck();eggCards();pile();dots.forEach((b,i)=>b.setAttribute('aria-current',i==0));at=0;$('deck').scrollLeft=0}
document.querySelectorAll('[data-l]').forEach(b=>b.onclick=()=>{if(b.dataset.l==lang)return;lang=b.dataset.l;store.set('goose-lang',lang);hush();speak();S=draw();back=[];render()});

/* ---- menu and views ---- */
$('rays').innerHTML=Array.from({length:12},(_,i)=>`<path transform="rotate(${i*30})" d="M0 0L-178-2400h356z"/>`).join('');
// The rays spread from the goose, wherever the screen size puts it
function aim(){const h=$('hero').getBoundingClientRect(),m=$('aim').parentNode.getScreenCTM();if(!h.height||!m)return;const p=new DOMPoint(h.x+h.width/2,h.y+h.height*.55).matrixTransform(m.inverse());$('aim').setAttribute('transform',`translate(${p.x} ${p.y})`)}
addEventListener('resize',aim);document.fonts?.ready.then(aim);
function route(){const v=['play','cards','rules','tie'].includes(location.hash.slice(1))?location.hash.slice(1):'menu';
  for(const x of['menu','play','cards','rules','tie'])$(x).hidden=x!=v;
  if(v!='play'){pause();render()}else resume();
  if(v=='menu')aim();if(v=='play')awake();if(v=='tie'){if(!T1)drawB();tie()}scrollTo(0,0)}
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&!$('play').hidden)awake()});
const hot=window.claude?.hot;hot?.snapshot?.(()=>({S,back}));
const start=d=>{const o=d?.S?.stage?d:store.get('goose-q3'),s=o?.S;if(s&&['ask','read','run','answer','done'].includes(s.stage)&&s.gone&&s.lang==lang&&s.q?.length==6){S=s;back=o.back||[];if(s.stage=='answer')s.left=ANSWER*1e3;pause()}else S=draw();speak();render();route();topUp();addEventListener('hashchange',route)};
hot?.ready?hot.ready(start):start(hot?.data);
}
