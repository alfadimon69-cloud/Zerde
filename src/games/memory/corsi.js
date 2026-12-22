// Game "corsi" · team ME · folder games/memory/
// Talks to the shell only through the contract (CONTRACT.md).
import { h, esc, rnd, ri, pick, shuffle, clamp, fmt, money, clock, t, L, curLang, K, tone, SH, COL, shape, keypad, kbd, choices, opts4 } from '../../shared/kit.js';

export default { id: 'corsi', team: 'memory',
 tiers: [1, 4, 6, 9, 13, 16, 19], // passport: first level of each of the 7 tiers
cat:'mem',max:20,rounds:8,
 play(c,lv){const n=lv<=5?3:lv<=12?4:5,len=2+Math.ceil(lv/2),sp=Math.max(380,780-lv*20)*K(),cells=n*n,seq=[];
  while(seq.length<len){const x=ri(0,cells-1);if(!seq.includes(x))seq.push(x)}
  const grid=h('div','grid');grid.style.setProperty('--n',n);
  const bs=[...Array(cells)].map(()=>{const b=h('button','cell');b.disabled=true;grid.append(b);return b});
  c.stage.append(grid);c.msg(t('remember'));
  const flash=(b,cls,ms)=>{b.classList.add(cls);setTimeout(()=>b.classList.remove(cls),ms)};
  let i=0,k=0;
  c.after(700,function show(){if(i<seq.length){flash(bs[seq[i]],'on',sp*.7);i++;c.after(sp,show)}else{c.msg(t('repeat'));bs.forEach(b=>b.disabled=false)}});
  bs.forEach((b,idx)=>b.onclick=()=>{if(!c.live())return;
   if(idx===seq[k]){flash(b,'on',220);k++;if(k===seq.length){bs.forEach(x=>x.disabled=true);c.done(true)}}
   else{b.classList.add('miss');bs.forEach(x=>x.disabled=true);seq.slice(k).forEach((s,j)=>setTimeout(()=>flash(bs[s],'hint',500),300+j*300));c.done(false,{show:t('wrong'),wait:1300+(seq.length-k)*300})}})}};
