// Game "cmp" · team MA · folder games/math/
// Talks to the shell only through the contract (CONTRACT.md).
import { h, esc, rnd, ri, pick, shuffle, clamp, fmt, money, clock, t, L, curLang, K, tone, SH, COL, shape, keypad, kbd, choices, opts4 } from '../../shared/kit.js';

export default { id: 'cmp', team: 'math',
 tiers: [1, 5, 9, 13, 15, 17, 19], // passport: first level of each of the 7 tiers
cat:'spd',max:20,time:45,up:3,gap:200,
 gen(lv){const tier=Math.ceil(lv/4);
  for(;;){let a,b,A,B;
   if(tier===1){a=ri(1,99);b=ri(1,99);A=String(a);B=String(b)}
   else if(tier===2){const x=[ri(2,30),ri(2,30)],y=[ri(2,30),ri(2,30)];a=x[0]+x[1];b=y[0]+y[1];A=x.join(' + ');B=y.join(' + ')}
   else if(tier===3){const x=[ri(2,12),ri(2,12)],y=[ri(2,12),ri(2,12)];a=x[0]*x[1];b=y[0]*y[1];A=x.join(' × ');B=y.join(' × ')}
   else if(tier===4){const x=[ri(1,8),ri(2,9)],y=[ri(1,8),ri(2,9)];if(x[0]>=x[1]||y[0]>=y[1])continue;a=x[0]/x[1];b=y[0]/y[1];A=`<span class="fr"><i>${x[0]}</i><i>${x[1]}</i></span>`;B=`<span class="fr"><i>${y[0]}</i><i>${y[1]}</i></span>`}
   else{const P=[10,20,25,30,40,50,75],x=[pick(P),ri(2,20)*10],y=[pick(P),ri(2,20)*10];a=x[0]*x[1];b=y[0]*y[1];A=`${x[0]}% · ${x[1]}`;B=`${y[0]}% · ${y[1]}`}
   if(Math.abs(a-b)<1e-9)continue;return {A,B,left:a>b}}},
 play(c,lv){const q=this.gen(lv),row=h('div','duel');
  const mk=(html,isL)=>{const b=h('button','dside',html);b.onclick=()=>c.done(isL===q.left,{quiet:true});return b};
  row.append(mk(q.A,true),mk(q.B,false));c.stage.append(row);
  c.key(e=>{if(e.key==='ArrowLeft'){c.done(q.left,{quiet:true});return true}if(e.key==='ArrowRight'){c.done(!q.left,{quiet:true});return true}})}};
