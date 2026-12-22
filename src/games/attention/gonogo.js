// Game "gonogo" · team AT · folder games/attention/
// Talks to the shell only through the contract (CONTRACT.md).
import { h, esc, rnd, ri, pick, shuffle, clamp, fmt, money, clock, t, L, curLang, K, tone, SH, COL, shape, keypad, kbd, choices, opts4 } from '../../shared/kit.js';

export default { id: 'gonogo', team: 'attention',
 tiers: [1, 5, 8, 12, 15, 18, 20], // passport: first level of each of the 7 tiers
cat:'att',max:20,time:40,up:3,gap:200,
 play(c,lv){const dis=lv<5?[['square','#e0303a'],['triangle','#2f6bff']]:lv<12?[['square','#1f9d4c'],['circle','#e0303a'],['triangle','#2f6bff']]:[['circle','#e0303a'],['circle','#0a9b9b'],['ring','#1f9d4c'],['hex','#1f9d4c']];
  const go=rnd()<.65,s=go?['circle','#1f9d4c']:pick(dis),dur=Math.max(450,1150-lv*35)*K();
  const p=h('button','gopad',shape(s[0],s[1]));p.setAttribute('aria-label',t('match'));c.stage.append(p);let hit=false;
  const tap=()=>{if(hit||!c.live())return;hit=true;c.done(go,{quiet:true,show:go?null:t('noTap'),wait:500})};
  p.onclick=tap;c.key(e=>{if(e.key===' '||e.key==='Enter'){tap();return true}});
  c.after(dur,()=>c.done(!go,{quiet:true,show:go?t('tooSlow'):null,wait:go?500:null}))}};
