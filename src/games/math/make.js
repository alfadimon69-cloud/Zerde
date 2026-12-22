// Game "make" · team MA · folder games/math/
// Talks to the shell only through the contract (CONTRACT.md).
import { h, esc, rnd, ri, pick, shuffle, clamp, fmt, money, clock, t, L, curLang, K, tone, SH, COL, shape, keypad, kbd, choices, opts4 } from '../../shared/kit.js';

export default { id: 'make', team: 'math',
 tiers: [1, 4, 6, 10, 13, 15, 18], // passport: first level of each of the 7 tiers
cat:'math',max:20,rounds:5,
 opsFor:lv=>lv<=3?['+','−']:lv<=9?['+','−','×']:['+','−','×','÷'],
 gen(lv){const cnt=lv<=5?3:lv<=14?4:5,ops=this.opsFor(lv);
  for(let k=0;k<500;k++){const nums=[...Array(cnt)].map(()=>ri(1,lv<=9?9:12));let pool=nums.map(v=>({v}));const steps=[];
   while(pool.length>1){pool=shuffle(pool);const A=pool.pop(),B=pool.pop();
    const ok=ops.filter(o=>o==='+'||(o==='−'&&A.v>B.v)||(o==='×'&&A.v>1&&B.v>1&&A.v*B.v<=150)||(o==='÷'&&B.v>1&&A.v%B.v===0));
    const o=pick(ok),v=o==='+'?A.v+B.v:o==='−'?A.v-B.v:o==='×'?A.v*B.v:A.v/B.v;steps.push(`${A.v} ${o} ${B.v} = ${v}`);pool.push({v})}
   const target=pool[0].v;if(target<2||target>200||nums.includes(target))continue;return {nums,target,steps}}
  return {nums:[2,3,4],target:14,steps:['3 × 4 = 12','12 + 2 = 14']}},
 play(c,lv){const q=this.gen(lv),opList=this.opsFor(lv);
  const tiles=h('div','tiles'),opsBar=h('div','ops'),tools=h('div','tools');
  c.stage.append(h('div','target',`<span>${esc(t('goal'))}</span><b>${q.target}</b>`),tiles,opsBar,tools);
  let st=q.nums.map((v,i)=>({v,id:i})),hist=[],sel=null,op=null,uid=100;
  const draw=()=>{tiles.innerHTML='';st.forEach(x=>{const b=h('button','tile'+(sel===x.id?' sel':''),String(x.v));b.onclick=()=>tap(x.id);tiles.append(b)});[...opsBar.children].forEach(b=>b.classList.toggle('sel',b.dataset.o===op))};
  opList.forEach(o=>{const b=h('button','opb',o);b.dataset.o=o;b.onclick=()=>{if(sel!=null){op=o;draw()}};opsBar.append(b)});
  const tap=id=>{if(!c.live())return;
   if(sel==null||op==null||id===sel){sel=sel===id?null:id;op=null;draw();return}
   const A=st.find(x=>x.id===sel),B=st.find(x=>x.id===id);
   const v=op==='+'?A.v+B.v:op==='−'?A.v-B.v:op==='×'?A.v*B.v:(B.v&&A.v%B.v===0?A.v/B.v:NaN);
   if(!Number.isFinite(v)||v<0){c.msg(t('cantDo'),'bad');tiles.classList.remove('shake');void tiles.offsetWidth;tiles.classList.add('shake');return}
   hist.push(st);const nw={v,id:uid++};st=st.filter(x=>x!==A&&x!==B).concat(nw);sel=st.length>1?nw.id:null;op=null;draw();c.msg('');
   if(st.length===1){if(v===q.target)c.done(true,{wait:900});else c.msg(t('notTarget'),'bad')}};
  const bu=h('button','ghost',t('undo'));bu.onclick=()=>{if(hist.length){st=hist.pop();sel=null;op=null;draw();c.msg('')}};
  const br=h('button','ghost',t('reset'));br.onclick=()=>{if(hist.length){st=hist[0];hist=[];sel=null;op=null;draw();c.msg('')}};
  const bg=h('button','ghost',t('giveUp'));bg.onclick=()=>c.done(false,{show:q.steps.join(';  '),wait:3500});
  tools.append(bu,br,bg);draw();c.msg(t('makeHint'))}};
