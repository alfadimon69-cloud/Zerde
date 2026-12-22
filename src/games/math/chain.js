// Game "chain" · team MA · folder games/math/
// Talks to the shell only through the contract (CONTRACT.md).
import { h, esc, rnd, ri, pick, shuffle, clamp, fmt, money, clock, t, L, curLang, K, tone, SH, COL, shape, keypad, kbd, choices, opts4 } from '../../shared/kit.js';

export default { id: 'chain', team: 'math',
 tiers: [1, 4, 6, 9, 13, 17, 21], // passport: first level of each of the 7 tiers
cat:'math',max:24,rounds:6,
 gen(lv){const steps=2+Math.ceil(lv/3),am=lv<6?9:lv<13?19:39;let v=ri(2,lv<6?9:lv<13?20:50);const start=v,ops=[];
  for(let k=0;k<steps;k++){const cs=[['+',ri(1,am)]];if(v>2)cs.push(['−',ri(1,Math.min(v-1,am))]);
   if(lv>=6&&v<=(lv<13?30:60))cs.push(['×',ri(2,lv<13?3:5)]);
   if(lv>=6){const ds=[2,3,4,5].filter(d=>d<=(lv<13?3:5)&&v%d===0);if(ds.length)cs.push(['÷',pick(ds)])}
   const[o,x]=pick(cs);v=o==='+'?v+x:o==='−'?v-x:o==='×'?v*x:v/x;ops.push(o+x)}
  return {start,ops,ans:v}},
 play(c,lv){const q=this.gen(lv),big=h('div','bignum',String(q.start));c.stage.append(big);c.msg(t('startWith'));
  const sp=Math.max(900,2100-lv*50)*K();let i=0;
  c.after(sp,function f(){if(i<q.ops.length){big.textContent=q.ops[i];big.classList.remove('pop');void big.offsetWidth;big.classList.add('pop');c.msg(t('stepOf',{i:i+1,n:q.ops.length}));i++;c.after(sp,f)}
   else{big.textContent='= ?';c.msg(t('result'));const kp=keypad({max:5,submit:v=>{const ok=+v===q.ans;c.done(ok,ok?{}:{show:t('answer',{a:q.ans})})}});c.stage.append(kp.disp,kp.pad);c.key(kbd(kp))}})}};
