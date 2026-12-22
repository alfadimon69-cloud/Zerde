// Game "pct" · team MA · folder games/math/
// Talks to the shell only through the contract (CONTRACT.md).
import { h, esc, rnd, ri, pick, shuffle, clamp, fmt, money, clock, t, L, curLang, K, tone, SH, COL, shape, keypad, kbd, choices, opts4 } from '../../shared/kit.js';

export default { id: 'pct', team: 'math',
 tiers: [1, 3, 6, 9, 12, 15, 18], // passport: first level of each of the 7 tiers
cat:'math',max:20,rounds:8,
 gen(lv){const P=lv<5?[10,20,25,50]:lv<11?[10,20,25,50,5,15,30,40,75]:[5,15,30,40,75,12,35,45,8,60];
  const types=['a'];if(lv>=3)types.push('b');if(lv>=6)types.push('c');if(lv>=9)types.push('d');if(lv>=12)types.push('e');if(lv>=15)types.push('f');
  const Q=f=>({ru:f('ru',v=>money(v,'ru')),kz:f('kz',v=>money(v,'kz')),en:f('en',v=>money(v,'en'))});
  for(let k=0;k<400;k++){const ty=rnd()<.5?types[types.length-1]:pick(types),p=pick(P),x=ri(3,lv<8?60:200)*100;let q,ans,cands,unit='m';
   if(ty==='a'){ans=x*p/100;unit='';q=Q(l=>({ru:`Сколько будет ${p}% от ${fmt(x,l)}?`,kz:`${fmt(x,l)} санының ${p} пайызы қанша?`,en:`What is ${p}% of ${fmt(x,l)}?`})[l]);cands=[x*p/10,ans*2,ans/2,ans+x/10,x-ans]}
   else if(ty==='b'){ans=x-x*p/100;q=Q((l,M)=>({ru:`Товар стоит ${M(x)}, скидка ${p}%. Сколько заплатите?`,kz:`Тауар бағасы ${M(x)}, жеңілдік ${p}%. Қанша төлейсіз?`,en:`An item costs ${M(x)} with ${p}% off. How much do you pay?`})[l]);cands=[x*p/100,x-p*10,ans+x/10,ans-x/20,x-x*p/50]}
   else if(ty==='c'){const p=pick([5,10,15,20]);ans=x+x*p/100;q=Q((l,M)=>({ru:`Счёт в кафе — ${M(x)}, чаевые ${p}%. Сколько всего?`,kz:`Кафедегі шот — ${M(x)}, шайпұл ${p}%. Барлығы қанша?`,en:`The café bill is ${M(x)}, plus a ${p}% tip. What’s the total?`})[l]);cands=[x*p/100,x+p*10,ans+x/20,ans-x/10,x+x*p/50]}
   else if(ty==='d'){const y=x+x*p/100;ans=p;unit='%';q=Q((l,M)=>({ru:`Было ${M(x)}, стало ${M(y)}. На сколько процентов подорожало?`,kz:`Бағасы ${M(x)} еді, ${M(y)} болды. Неше пайызға қымбаттады?`,en:`The price went from ${M(x)} to ${M(y)}. By what percent did it rise?`})[l]);cands=[(y-x)/y*100,p+5,p-5,p*2,p/2,p+10]}
   else if(ty==='e'){if(p>=60)continue;const y=x*(100-p)/100;if(!Number.isInteger(y))continue;ans=x;q=Q((l,M)=>({ru:`После скидки ${p}% вещь стоит ${M(y)}. Какой была цена?`,kz:`${p}% жеңілдіктен кейін зат ${M(y)} тұрады. Бастапқы бағасы қандай еді?`,en:`After a ${p}% discount an item costs ${M(y)}. What was the original price?`})[l]);cands=[y+y*p/100,y+p*100,x+x/10,x-x/10,y*2]}
   else{const p2=pick([5,10,20]),y1=x*(100-p)/100,y=y1*(100-p2)/100;if(!Number.isInteger(y1)||!Number.isInteger(y))continue;ans=y;q=Q((l,M)=>({ru:`Товар за ${M(x)}: скидка ${p}%, потом ещё ${p2}% на кассе. Итоговая цена?`,kz:`Тауар ${M(x)}: алдымен ${p}%, сосын кассада тағы ${p2}% жеңілдік. Соңғы бағасы қанша?`,en:`An item for ${M(x)}: ${p}% off, then another ${p2}% off at the till. Final price?`})[l]);cands=[x*(100-p-p2)/100,y1,y-x/20,y+x/20,x-x*p/100]}
   if(!Number.isInteger(ans)||ans<=0)continue;
   const o=shuffle(opts4(ans,cands,unit==='%'?5:Math.max(10,Math.round(ans/100)*10)));
   return {q,opts:o.map(v=>unit==='%'?v+'%':unit==='m'?money(v):fmt(v)),ans:o.indexOf(ans)}}
  return {q:{ru:'Сколько будет 10% от 500?',kz:'500 санының 10 пайызы қанша?',en:'What is 10% of 500?'},opts:['50','5','100','25'],ans:0}},
 play(c,lv){const q=this.gen(lv);c.stage.append(h('p','qtext',esc(L(q.q))),choices(c,q.opts,q.ans))}};
