// Game "loci" · team ME · folder games/memory/
// Talks to the shell only through the contract (CONTRACT.md).
import { h, esc, rnd, ri, pick, shuffle, clamp, fmt, money, clock, t, L, curLang, K, tone, SH, COL, shape, keypad, kbd, choices, opts4 } from '../../shared/kit.js';

export default { id: 'loci', team: 'memory',
 tiers: [1, 4, 6, 9, 12, 15, 17], // passport: first level of each of the 7 tiers
cat:'mem',max:18,rounds:3,isNew:1,
 ROUTE:{ru:['Входная дверь','Коврик','Вешалка','Зеркало','Кухонный стол','Холодильник','Плита','Окно','Диван','Телевизор','Ванна','Кровать'],kz:['Кіреберіс есік','Кілемше','Киім ілгіш','Айна','Ас үй үстелі','Тоңазытқыш','Плита','Терезе','Диван','Теледидар','Ванна','Төсек'],en:['Front door','Doormat','Coat hook','Mirror','Kitchen table','Fridge','Stove','Window','Sofa','TV','Bathtub','Bed']},
 ITEMS:{ru:'арбуз велосипед гитара зонт слон торт ракета утюг пингвин барабан кактус корона шляпа якорь мяч часы ножницы банан фонарь самолёт кит скрипка лопата жираф подушка ключ ведро свеча тыква верблюд',kz:'қарбыз велосипед гитара қолшатыр піл торт зымыран үтік пингвин барабан кактус тәж қалпақ зәкір доп сағат қайшы банан фонарь ұшақ кит скрипка күрек керік жастық кілт шелек шырақ асқабақ түйе',en:'watermelon bicycle guitar umbrella elephant cake rocket iron penguin drum cactus crown hat anchor ball clock scissors banana lantern plane whale violin shovel giraffe pillow key bucket candle pumpkin camel'},
 gen(lv,lesson){const n=lesson===2?5:lesson===3?10:Math.min(12,3+Math.ceil(lv/2)),extra=lesson?0:lv>=12?4:lv>=6?2:0;
  const idx=shuffle([...Array(30).keys()]).slice(0,n+extra);return {n,items:idx.slice(0,n),extra:idx.slice(n),tip:lesson===2||(!lesson&&lv<=3)}},
 play(c,lv){const R=this.ROUTE[curLang()]||this.ROUTE.ru,W=(this.ITEMS[curLang()]||this.ITEMS.ru).split(' ');
  if(c.lesson===1)return this.route(c,R);
  const q=this.gen(lv,c.lesson),per=Math.max(2500,6000-lv*150)*K();let i=0;
  const card=h('div','loc'),bar=h('div','pbar lbar','<i></i>'),nx=h('button','big wide',esc(t('lociNext')));
  c.stage.append(card,bar,nx);c.msg(t('remember'));
  let tm=null;const show=()=>{if(i>=q.n){card.remove();bar.remove();nx.remove();return recall()}
   card.innerHTML=`<small>${esc(t('lociPlace',{i:i+1,n:q.n}))}</small><b>${esc(R[i])}</b><span class="arrow">↓</span><em>${esc(W[q.items[i]])}</em>${q.tip?`<p>${esc(t('lociTip'))}</p>`:''}`;
   card.classList.remove('pop');void card.offsetWidth;card.classList.add('pop');
   const bi=bar.firstChild;bi.style.transition='none';bi.style.width='0';void bi.offsetWidth;bi.style.transition=`width ${per}ms linear`;bi.style.width='100%';
   if(tm)clearTimeout(tm);i++;tm=c.after(per,show)};
  nx.onclick=()=>{if(c.live())show()};c.key(e=>{if(e.key===' '||e.key==='Enter'||e.key==='ArrowRight'){show();return true}});show();
  const recall=()=>{const pool=shuffle([...q.items,...q.extra]);let k=0,got=0;
   const head=h('div','loc small'),opts=h('div','opts');c.stage.append(head,opts);
   const step=()=>{if(k>=q.n){const acc=got/q.n;return c.done(acc>=.8,{show:t('lociScore',{n:got,m:q.n}),wait:1700,acc})}
    head.innerHTML=`<small>${esc(t('lociPlace',{i:k+1,n:q.n}))}</small><b>${esc(R[k])}</b>`;c.msg(t('lociRecall'));opts.innerHTML='';
    pool.forEach(it=>{const b=h('button','choice ochip',esc(W[it]));b.onclick=()=>{if(!c.live()||opts.dataset.lock)return;opts.dataset.lock=1;
      const ok=it===q.items[k];if(ok){got++;b.classList.add('right')}else{b.classList.add('wrongc');[...opts.children][pool.indexOf(q.items[k])].classList.add('right')}
      tone(ok);k++;c.after(ok?350:1100,()=>{delete opts.dataset.lock;step()})};opts.append(b)})};
   step()}},
 route(c,R){const n=8,places=R.slice(0,n);const list=h('ol','rlist',places.map(p=>`<li>${esc(p)}</li>`).join('')),go=h('button','big wide',esc(t('lociRouteGo')));
  c.stage.append(h('p','qtext',esc(t('lociRoute'))),list,go);c.msg(t('remember'));
  go.onclick=()=>{if(!c.live())return;c.stage.innerHTML='';c.msg(t('lociOrder'));let k=0,err=0;const tiles=h('div','opts');
   shuffle(places.map((p,i)=>i)).forEach(i=>{const b=h('button','choice ochip',esc(places[i]));b.onclick=()=>{if(!c.live()||b.disabled)return;
     if(i===k){b.disabled=true;b.classList.add('right');k++;tone(true);if(k===n)c.done(err<=1,{show:t('lociScore',{n:n-err,m:n}),wait:1500,acc:(n-err)/n})}
     else{err++;b.classList.remove('shake');void b.offsetWidth;b.classList.add('shake');tone(false)}};tiles.append(b)});
   c.stage.append(tiles)}}};
