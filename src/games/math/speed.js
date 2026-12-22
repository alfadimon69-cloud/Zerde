// Game "speed" · team MA · folder games/math/
// Talks to the shell only through the contract (CONTRACT.md).
import { h, esc, rnd, ri, pick, shuffle, clamp, fmt, money, clock, t, L, curLang, K, tone, SH, COL, shape, keypad, kbd, choices, opts4 } from '../../shared/kit.js';

export default { id: 'speed', team: 'math',
 tiers: [1, 5, 9, 13, 17, 21, 23], // passport: first level of each of the 7 tiers
 placement: { start: 5, rounds: 6 }, // mini-task for the placement test (AC-4)
cat:'math',max:24,time:45,up:3,gap:250,
 gen(lv){let a,b,o;const tier=Math.ceil(lv/4);
  if(tier===1){o=pick(['+','+','−']);a=ri(1,9);b=ri(1,9)}
  else if(tier===2){o=pick(['+','−']);a=ri(5,20);b=ri(2,12)}
  else if(tier===3){o='×';a=ri(2,9);b=ri(2,9)}
  else if(tier===4){o=pick(['+','−','×']);if(o==='×'){a=ri(3,12);b=ri(3,9)}else{a=ri(15,99);b=ri(11,59)}}
  else if(tier===5){o=pick(['×','÷','+','−']);if(o==='÷'){b=ri(3,12);a=b*ri(3,12)}else if(o==='×'){a=ri(11,19);b=ri(3,9)}else{a=ri(100,499);b=ri(25,199)}}
  else{o=pick(['×','÷']);if(o==='÷'){b=ri(6,19);a=b*ri(6,19)}else{a=ri(12,39);b=ri(4,12)}}
  if(o==='−'&&b>a)[a,b]=[b,a];
  return {q:`${a} ${o} ${b}`,ans:o==='+'?a+b:o==='−'?a-b:o==='×'?a*b:a/b}},
 play(c,lv){const q=this.gen(lv),A=String(q.ans);c.stage.append(h('div','bignum',q.q+' ='));
  const kp=keypad({max:A.length+1,change:v=>{if(v===A)c.done(true,{quiet:true});else if(v.length>=A.length)c.done(false,{show:t('answer',{a:A}),wait:800})},submit:v=>c.done(v===A,{show:v===A?null:t('answer',{a:A}),wait:800})});
  c.stage.append(kp.disp,kp.pad);c.key(kbd(kp))}};
