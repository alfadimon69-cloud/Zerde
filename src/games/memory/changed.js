// Game "changed" · team ME · folder games/memory/
// Talks to the shell only through the contract (CONTRACT.md).
import { h, esc, rnd, ri, pick, shuffle, clamp, fmt, money, clock, t, L, curLang, K, tone, SH, COL, shape, keypad, kbd, choices, opts4 } from '../../shared/kit.js';

export default { id: 'changed', team: 'memory',
 tiers: [1, 4, 7, 10, 13, 16, 19], // passport: first level of each of the 7 tiers
cat:'mem',max:20,rounds:8,
 play(c,lv){const n=Math.min(14,2+Math.ceil(lv/1.6)),cols=n<=4?3:n<=9?4:5,rows=Math.ceil((n+(lv>6?2:1))/cols);
  const slots=shuffle([...Array(cols*rows).keys()]).slice(0,n),items=slots.map(()=>[pick(SH),pick(COL)]);
  const grid=h('div','grid');grid.style.setProperty('--n',cols);
  const bs=[...Array(cols*rows)].map(()=>{const b=h('button','cell');b.disabled=true;grid.append(b);return b});
  const draw=arr=>slots.forEach((s,i)=>bs[s].innerHTML=shape(arr[i][0],arr[i][1]));
  draw(items);c.stage.append(grid);c.msg(t('remember'));
  const j=ri(0,n-1),ch=items.map(x=>x.slice());
  if(rnd()<.5)ch[j][1]=pick(COL.filter(x=>x!==items[j][1]));else ch[j][0]=pick(SH.filter(x=>x!==items[j][0]));
  c.after(Math.max(1500,3600-lv*100)*K(),()=>{bs.forEach(b=>b.innerHTML='');c.msg('…');
   c.after(600,()=>{draw(ch);c.msg(t('whatChanged'));
    slots.forEach((s,i)=>{bs[s].disabled=false;bs[s].onclick=()=>{if(!c.live())return;bs[slots[j]].classList.add('right');if(i!==j)bs[s].classList.add('miss');c.done(i===j,{wait:1200})}})})})}};
