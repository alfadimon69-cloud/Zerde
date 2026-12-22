// Game "sw" · team AT · folder games/attention/
// Talks to the shell only through the contract (CONTRACT.md).
import { h, esc, rnd, ri, pick, shuffle, clamp, fmt, money, clock, t, L, curLang, K, tone, SH, COL, shape, keypad, kbd, choices, opts4 } from '../../shared/kit.js';

export default { id: 'sw', team: 'attention',
 tiers: [1, 4, 7, 10, 13, 16, 19], // passport: first level of each of the 7 tiers
 placement: { start: 5, rounds: 8 }, // mini-task for the placement test (AC-4)
cat:'att',max:20,time:45,up:3,gap:250,isNew:1,
 reset(){this.last=null},
 gen(lv){const pS=Math.min(.6,.2+lv*.025),rule=this.last==null?ri(0,1):(rnd()<pS?1-this.last:this.last);let n;do n=ri(1,9);while(n===5);this.last=rule;return {rule,n,right:rule===0?n%2===0:n>5}},
 play(c,lv){const q=this.gen(lv),col=q.rule?'#2f6bff':'#f07c12';
  const fr=h('div','swf',String(q.n));fr.style.borderColor=col;
  const cue=h('div','cue',esc(t(q.rule?'swSize':'swParity')));cue.style.background=col;cue.style.color='#fff';
  const row=h('div','duel');
  const mk=(isR)=>{const b=h('button','dside swb',`<span class="${q.rule===0?'on':''}">${esc(t(isR?'swEven':'swOdd'))}</span><span class="${q.rule===1?'on':''}">${esc(t(isR?'swMore':'swLess'))}</span>`);b.onclick=()=>c.done(isR===q.right,{quiet:true});return b};
  row.append(mk(false),mk(true));c.stage.append(cue,fr,row);
  c.key(e=>{if(e.key==='ArrowLeft'){c.done(!q.right,{quiet:true});return true}if(e.key==='ArrowRight'){c.done(q.right,{quiet:true});return true}});
  c.after(Math.max(1200,3500-lv*110)*K(),()=>c.done(false,{show:t('tooSlow'),wait:600}))}};
