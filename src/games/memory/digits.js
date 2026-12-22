// Game "digits" · team ME · folder games/memory/
// Talks to the shell only through the contract (CONTRACT.md).
import { h, esc, rnd, ri, pick, shuffle, clamp, fmt, money, clock, t, L, curLang, K, tone, SH, COL, shape, keypad, kbd, choices, opts4 } from '../../shared/kit.js';

export default { id: 'digits', team: 'memory',
 tiers: [1, 4, 8, 11, 15, 19, 22], // passport: first level of each of the 7 tiers
 placement: { start: 4, rounds: 5 }, // mini-task for the placement test (AC-4)
cat:'mem',max:24,rounds:8,
 play(c,lv){const len=2+Math.ceil(lv/2);let s=String(ri(1,9));while(s.length<len)s+=ri(0,9);
  const rev=lv>=8&&rnd()<.4,want=rev?[...s].reverse().join(''):s;
  const big=h('div','bignum',s.replace(/(\d{3})(?=\d)/g,'$1 '));c.stage.append(big);c.msg(t('remember'));
  c.after(Math.max(len*320,900+len*420-lv*15)*K(),()=>{big.remove();c.msg(rev?t('reverse'):t('typeIt'),rev?'bad':'');
   const kp=keypad({max:len,auto:true,submit:v=>c.done(v===want,v===want?{}:{show:t('answer',{a:want})})});
   c.stage.append(kp.disp,kp.pad);c.key(kbd(kp))})}};
