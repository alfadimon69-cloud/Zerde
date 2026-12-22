// Game "pairs" · team ME · folder games/memory/
// Talks to the shell only through the contract (CONTRACT.md).
import { h, esc, rnd, ri, pick, shuffle, clamp, fmt, money, clock, t, L, curLang, K, tone, SH, COL, shape, keypad, kbd, choices, opts4 } from '../../shared/kit.js';

export default { id: 'pairs', team: 'memory',
 tiers: [1, 3, 5, 7, 9, 11, 13], // passport: first level of each of the 7 tiers
cat:'mem',max:16,rounds:4,
 play(c,lv){const np=Math.min(10,2+Math.ceil(lv/2));
  const syms=shuffle(SH.map((s,i)=>[s,COL[i%COL.length]])).slice(0,np),deck=shuffle([...syms,...syms]);
  const cols=np<=3?3:np<=6?4:5,grid=h('div','grid');grid.style.setProperty('--n',cols);
  let open=[],found=0,miss=0,lock=true;const allow=np+Math.floor(np/2);
  const cards=deck.map((sy,i)=>{const b=h('button','pc','<span class="face">'+shape(sy[0],sy[1])+'</span>');b.onclick=()=>flip(i);grid.append(b);return b});
  c.stage.append(grid);
  const flip=i=>{const b=cards[i];if(lock||b.classList.contains('up')||!c.live())return;b.classList.add('up');open.push(i);
   if(open.length===2){const[a,z]=open;open=[];
    if(deck[a][0]===deck[z][0]){cards[a].classList.add('got');cards[z].classList.add('got');found++;if(found===np)c.done(miss<=allow,{show:t('misses',{n:miss}),wait:1300})}
    else{miss++;lock=true;c.msg(t('misses',{n:miss}));c.after(750,()=>{cards[a].classList.remove('up');cards[z].classList.remove('up');lock=false})}}};
  const prev=Math.max(0,2600-lv*170)*K();
  if(prev){cards.forEach(b=>b.classList.add('up'));c.msg(t('remember'));c.after(prev,()=>{cards.forEach(b=>b.classList.remove('up'));lock=false;c.msg(t('findPairs'))})}else{lock=false;c.msg(t('findPairs'))}}};
