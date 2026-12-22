// Game "anag" · team CT · folder games/words/
// Talks to the shell only through the contract (CONTRACT.md).
import { h, esc, rnd, ri, pick, shuffle, clamp, fmt, money, clock, t, L, curLang, K, tone, SH, COL, shape, keypad, kbd, choices, opts4 } from '../../shared/kit.js';

const WL={ru:'снег луна окно поле море рыба река сова утро хлеб мост звук волк игра книга птица город школа слово зебра лампа ручка берег сахар пламя облако машина солнце дорога звезда остров письмо улыбка музыка яблоко память природа картина учитель телефон пингвин капуста черника задание решение страница мышление внимание праздник черепаха карандаш',
kz:'бала өзен ауыл есік мұра ойын кітап орман жылқы сабақ ғалам теңіз балық құлын қалам оқушы көлік сурет мектеп достар жұлдыз қасқыр бүркіт терезе дәптер әуежай жаңбыр шекара кәмпит мұғалім ойыншық домбыра балапан сағыныш қарлығаш тәуелсіз бәйтерек кітапхана дастархан қызғалдақ',
en:'frog milk desk fish jump king duck book cake hand bulb film gift hawk zinc apple house chair piano robot candy plant music light tiger water brain train rabbit pencil window rocket bridge market guitar monkey puzzle jungle butter spider picture balloon dolphin library rainbow pyramid blanket chicken compass diamond problem elephant mountain umbrella computer notebook question sandwich painting'};
const WORDS={};for(const k in WL){const by={},all=new Set(WL[k].split(' '));all.forEach(w=>(by[w.length]=by[w.length]||[]).push(w));WORDS[k]={by,all}}

export default { id: 'anag', team: 'words',
 tiers: [1, 4, 6, 8, 11, 13, 17], // passport: first level of each of the 7 tiers
cat:'wrd',max:20,rounds:8,
 play(c,lv){const W=WORDS[curLang()],want=lv<=3?4:lv<=7?5:lv<=12?6:lv<=16?7:8;
  const len=Object.keys(W.by).map(Number).sort((a,b)=>Math.abs(a-want)-Math.abs(b-want)||a-b)[0],word=pick(W.by[len]),letters=[...word];
  let mix;do mix=shuffle(letters);while(mix.join('')===word);
  let used=[],tries=2;const slots=h('div','slots'),pool=h('div','tiles letters'),tools=h('div','tools');
  const draw=()=>{slots.innerHTML=letters.map((_,i)=>`<span class="slot">${used[i]!=null?esc(mix[used[i]]):''}</span>`).join('');pool.innerHTML='';
   mix.forEach((ch,i)=>{const b=h('button','tile'+(used.includes(i)?' gone':''),esc(ch));b.disabled=used.includes(i);b.onclick=()=>add(i);pool.append(b)})};
  const add=i=>{if(!c.live()||used.includes(i)||used.length>=letters.length)return;used.push(i);draw();
   if(used.length===letters.length){const g=used.map(j=>mix[j]).join('');
    if(g===word||W.all.has(g))c.done(true);
    else{tries--;if(tries<=0)c.done(false,{show:t('answer',{a:word.toUpperCase()}),wait:1700});else{c.msg(t('tryAgain'),'bad');slots.classList.add('shake');c.after(550,()=>{used=[];draw();slots.classList.remove('shake')})}}}};
  const bd=h('button','ghost',t('erase'));bd.onclick=()=>{used.pop();draw()};
  const bs=h('button','ghost',t('skip'));bs.onclick=()=>c.done(false,{show:t('answer',{a:word.toUpperCase()}),wait:1700});
  tools.append(bd,bs);c.stage.append(slots,pool,tools);draw();c.msg(t('makeWord'));
  c.key(e=>{if(e.key==='Backspace'){used.pop();draw();return true}const k=e.key.toLowerCase(),i=mix.findIndex((ch,j)=>ch===k&&!used.includes(j));if(i>=0){add(i);return true}})}};
