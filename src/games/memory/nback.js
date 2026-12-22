// Game "nback" · team ME · folder games/memory/
// Talks to the shell only through the contract (CONTRACT.md).
import { h, esc, rnd, ri, pick, shuffle, clamp, fmt, money, clock, t, L, curLang, K, tone, SH, COL, shape, keypad, kbd, choices, opts4 } from '../../shared/kit.js';

export default { id: 'nback', team: 'memory',
 tiers: [1, 5, 8, 12, 15, 18, 21], // passport: first level of each of the 7 tiers
cat:'mem',max:21,rounds:3,
 play(c,lv){const N=lv<=7?1:lv<=14?2:3,step=(2500-((lv-1)%7)*150)*K(),len=14+N,seq=[];
  for(let i=0;i<len;i++){if(i>=N&&rnd()<.33)seq.push(seq[i-N]);else{let x;do x=ri(0,8);while(i>=N&&x===seq[i-N]);seq.push(x)}}
  const grid=h('div','grid');grid.style.setProperty('--n',3);grid.style.width='min(100%,300px)';
  const bs=[...Array(9)].map(()=>{const b=h('div','cell');grid.append(b);return b});
  const btn=h('button','big wide',t('match'));
  c.stage.append(h('p','nbinfo',t('nInfo',{n:N})),grid,btn);
  let i=-1,pressed=false,good=0;
  const press=()=>{if(i<N||pressed||!c.live())return;pressed=true;btn.classList.add(seq[i]===seq[i-N]?'okb':'badb')};
  btn.onclick=press;c.key(e=>{if(e.key===' '||e.key==='Enter'){press();return true}});
  c.msg(t('nGo'));
  c.after(900,function stepF(){if(i>=N&&(seq[i]===seq[i-N])===pressed)good++;i++;pressed=false;btn.classList.remove('okb','badb');
   if(i>=len){const acc=good/(len-N);c.done(acc>=.8,{show:t('accuracyIs',{p:Math.round(acc*100)}),wait:1600});return}
   const b=bs[seq[i]];b.classList.add('on');c.after(600,()=>b.classList.remove('on'));c.msg(t('stepOf',{i:i+1,n:len}));c.after(step,stepF)})}};
