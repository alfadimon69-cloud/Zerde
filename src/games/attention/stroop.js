// Game "stroop" · team AT · folder games/attention/
// Talks to the shell only through the contract (CONTRACT.md).
import { h, esc, rnd, ri, pick, shuffle, clamp, fmt, money, clock, t, L, curLang, K, tone, SH, COL, shape, keypad, kbd, choices, opts4 } from '../../shared/kit.js';

export default { id: 'stroop', team: 'attention',
 tiers: [1, 4, 6, 8, 12, 14, 17], // passport: first level of each of the 7 tiers
cat:'att',max:20,time:45,up:3,gap:220,
 C:[['#e0303a',{ru:'красный',kz:'қызыл',en:'red'}],['#2f6bff',{ru:'синий',kz:'көк',en:'blue'}],['#1f9d4c',{ru:'зелёный',kz:'жасыл',en:'green'}],['#e5a800',{ru:'жёлтый',kz:'сары',en:'yellow'}],['#8a4dff',{ru:'фиолетовый',kz:'күлгін',en:'purple'}],['#ff7a1a',{ru:'оранжевый',kz:'қызғылт сары',en:'orange'}]],
 play(c,lv){const set=this.C.slice(0,lv<8?4:lv<14?5:6),word=pick(set),cong=rnd()<Math.max(.1,.45-lv*.03),ink=cong?word:pick(set.filter(x=>x!==word));
  const flip=lv>=12&&rnd()<.35,ans=flip?word:ink,order=lv>=6?shuffle(set):set;
  const w=h('div','sword',esc(L(word[1])));w.style.color=ink[0];
  const box=h('div','swatches');box.style.gridTemplateColumns=`repeat(${set.length===4?2:3},minmax(0,1fr))`;order.forEach(x=>{const b=h('button','sw');b.style.background=x[0];b.setAttribute('aria-label',L(x[1]));b.onclick=()=>c.done(x===ans,{quiet:true});box.append(b)});
  c.stage.append(h('div','cue'+(flip?' flip':''),flip?t('byWord'):t('byInk')),w,box);
  c.key(e=>{const i=+e.key-1;if(i>=0&&i<order.length){c.done(order[i]===ans,{quiet:true});return true}})}};
