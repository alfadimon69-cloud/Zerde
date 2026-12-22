// Game "seq" · team LG · folder games/logic/
// Talks to the shell only through the contract (CONTRACT.md).
import { h, esc, rnd, ri, pick, shuffle, clamp, fmt, money, clock, t, L, curLang, K, tone, SH, COL, shape, keypad, kbd, choices, opts4 } from '../../shared/kit.js';

export default { id: 'seq', team: 'logic',
 tiers: [1, 3, 5, 7, 9, 13, 17], // passport: first level of each of the 7 tiers
 placement: { start: 5, rounds: 6 }, // mini-task for the placement test (AC-4)
cat:'log',max:20,rounds:8,
 gen(lv){const TY=[['ar',1],['ar2',3],['geo',5],['alt',7],['inc',9],['sq',11],['fib',13],['lin',15],['mix',17]];
  const av=TY.filter(x=>x[1]<=lv).map(x=>x[0]),ty=rnd()<.5?av[av.length-1]:pick(av);let s=[];
  if(ty==='ar'){const a=ri(1,20),d=ri(2,6);for(let i=0;i<6;i++)s.push(a+i*d)}
  else if(ty==='ar2'){const a=ri(50,99),d=ri(3,9);for(let i=0;i<6;i++)s.push(a-i*d)}
  else if(ty==='geo'){const a=ri(1,5),r=ri(2,3);for(let i=0;i<6;i++)s.push(a*r**i)}
  else if(ty==='alt'){const a=ri(1,10),b=ri(30,50),d1=ri(2,5),d2=ri(1,4);s=[a,b,a+d1,b-d2,a+2*d1,b-2*d2]}
  else if(ty==='inc'){let v=ri(1,10);const d=ri(1,3);for(let i=0;i<6;i++){s.push(v);v+=d+i}}
  else if(ty==='sq'){const k=ri(1,6),off=pick([0,0,1,-1]);for(let i=0;i<6;i++)s.push((k+i)**2+off);if(s[0]<1)s=s.map(x=>x+1)}
  else if(ty==='fib'){const a=ri(1,5),b=ri(a,8);s=[a,b];while(s.length<6)s.push(s[s.length-1]+s[s.length-2])}
  else if(ty==='lin'){const c0=pick([1,-1,2,3]);let v=ri(c0<0?3:1,5);for(let i=0;i<6;i++){s.push(v);v=v*2+c0}}
  else{const p=ri(2,6);let v=ri(1,6);for(let i=0;i<6;i++){s.push(v);v=i%2?v*2:v+p}}
  const ans=s.pop(),d=s[4]-s[3];
  const o=shuffle(opts4(ans,[ans+1,ans-1,ans+d,ans-d,s[4]+d,ans+2,ans-2,ans*2],1));
  return {shown:s,opts:o.map(String),ans:o.indexOf(ans)}},
 play(c,lv){const q=this.gen(lv);c.stage.append(h('div','seqrow',q.shown.map(v=>`<span>${v}</span>`).join('')+'<span class="qm">?</span>'),choices(c,q.opts,q.ans))}};
