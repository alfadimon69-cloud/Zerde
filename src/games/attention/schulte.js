// Game "schulte" · team AT · folder games/attention/
// Talks to the shell only through the contract (CONTRACT.md).
import { h, esc, rnd, ri, pick, shuffle, clamp, fmt, money, clock, t, L, curLang, K, tone, SH, COL, shape, keypad, kbd, choices, opts4 } from '../../shared/kit.js';

export default { id: 'schulte', team: 'attention',
 tiers: [1, 4, 7, 10, 13, 17, 19], // passport: first level of each of the 7 tiers
cat:'att',max:20,rounds:3,
 play(c,lv){const n=lv<=3?3:lv<=9?4:5,N=n*n,mix=lv>=17,par=N*(Math.max(.8,1.9-lv*.06)+(mix?.6:0))*K();
  let nums=shuffle([...Array(N)].map((_,i)=>i+1)),want=1;const t0=performance.now();
  const grid=h('div','grid');grid.style.setProperty('--n',n);const clk=h('p','clock');
  const draw=()=>{grid.innerHTML='';nums.forEach(v=>{const b=h('button','cell num'+(v<want?' done':''),String(v));b.onclick=()=>tap(v,b);grid.append(b)})};
  const tap=(v,b)=>{if(!c.live())return;
   if(v===want){want++;if(mix&&want<=N){nums=shuffle(nums);draw()}else b.classList.add('done');
    if(want>N){const s=(performance.now()-t0)/1000;c.done(s<=par,{show:t('timeIs',{s:s.toFixed(1),p:Math.round(par)}),wait:1600})}}
   else{b.classList.remove('shake');void b.offsetWidth;b.classList.add('shake')}};
  c.stage.append(clk,grid);draw();c.msg(t('find1'));
  const upd=()=>{clk.textContent=`${((performance.now()-t0)/1000).toFixed(1)} / ${Math.round(par)} ${t('sec')}`};upd();c.every(100,upd)}};
