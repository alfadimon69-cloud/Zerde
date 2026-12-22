// Game "ufov" · team AT · folder games/attention/
// Talks to the shell only through the contract (CONTRACT.md).
import { h, esc, rnd, ri, pick, shuffle, clamp, fmt, money, clock, t, L, curLang, K, tone, SH, COL, shape, keypad, kbd, choices, opts4 } from '../../shared/kit.js';

export default { id: 'ufov', team: 'attention',
 tiers: [1, 4, 6, 9, 13, 15, 18], // passport: first level of each of the 7 tiers
cat:'spd',max:20,rounds:10,isNew:1,
 dur:lv=>Math.max(17,Math.round(400*Math.pow(.85,lv-1))),
 gen(lv){const ring=lv>=13?2:1;return {ctr:ri(0,1),tgt:ri(0,ring*8-1),ring,dis:lv>=14?2:lv>=6?1:0,ms:Math.round(this.dur(lv)*K())}},
 VEH:['<path d="M-26 6v-7l9-3 8-9h19l10 9 10 3v7z"/><circle cx="-14" cy="8" r="6"/><circle cx="15" cy="8" r="6"/>','<path d="M-28 8v-24h30v24zM4-8h12l10 8v8H4z"/><circle cx="-16" cy="10" r="6"/><circle cx="16" cy="10" r="6"/>'],
 pos(i){const inner=i>=8,k=i%8,a=(k*45+(inner?22.5:0)-90)*Math.PI/180,r=inner?72:122;return [150+r*Math.cos(a),150+r*Math.sin(a)]},
 play(c,lv){const q=this.gen(lv),n=q.ring*8,P=[...Array(n)].map((_,i)=>this.pos(i));
  const box=h('div','uf'),veh=i=>`<g transform="translate(150 150)" fill="currentColor">${this.VEH[i]}</g>`;
  const star=(x,y,col)=>`<path transform="translate(${x-15} ${y-15}) scale(.3)" d="M50 6l12 28 30 3-23 20 7 30-26-16-26 16 7-30-23-20 30-3z" fill="${col}"/>`;
  const dist=(x,y)=>q.dis===1?`<rect x="${x-12}" y="${y-12}" width="24" height="24" rx="4" fill="#8f91ad"/>`:`<path transform="translate(${x-15} ${y-15}) scale(.3)" d="M50 10 92 86H8z" fill="#8f91ad"/>`;
  const svg=inner=>`<svg viewBox="0 0 300 300" aria-hidden="true"><circle cx="150" cy="150" r="146" fill="var(--card)"/>${inner}</svg>`;
  const fix=svg('<path d="M150 138v24M138 150h24" stroke="currentColor" stroke-width="4" stroke-linecap="round"/>');
  let stim=veh(q.ctr)+P.map((p,i)=>i===q.tgt?star(p[0],p[1],'#e0306f'):q.dis?dist(p[0],p[1]):'').join('');
  let mask='';for(let i=0;i<160;i++){const x=ri(10,290),y=ri(10,290),a=rnd()*Math.PI,l=ri(10,26);mask+=`<path d="M${x} ${y}l${(Math.cos(a)*l).toFixed(1)} ${(Math.sin(a)*l).toFixed(1)}" stroke="${pick(['#8f91ad','#e0306f','currentColor'])}" stroke-width="4" stroke-linecap="round"/>`}
  box.innerHTML=fix;c.stage.append(box);c.msg(t('ufFix'));
  // AT-3: frame-accurate display. Measure the frame interval during fixation, put the stimulus on screen on a frame
  // boundary, keep it for a whole number of frames (at least 1 — the screen's limit) and report the measured time.
  const fr=[];let sampling=true,shownMs=q.ms;
  const samp=ts=>{fr.push(ts);if(sampling&&c.live())requestAnimationFrame(samp)};requestAnimationFrame(samp);
  c.after(800,()=>{sampling=false;const d=fr.slice(1).map((x,i)=>x-fr[i]).sort((a,b)=>a-b),fm=d.length?d[d.length>>1]:1000/60,frames=Math.max(1,Math.round(q.ms/fm));
   requestAnimationFrame(t0=>{if(!c.live())return;box.innerHTML=svg(stim);let k=0;
    const tick=ts=>{if(!c.live())return;if(++k>=frames){box.innerHTML=svg(mask);shownMs=Math.round(ts-t0);c.after(450,ask1)}else requestAnimationFrame(tick)};requestAnimationFrame(tick)})});
  let a1=null;
  const ask1=()=>{box.remove();c.msg(t('ufWhich'));const row=h('div','duel');
   [0,1].forEach(i=>{const b=h('button','dside uveh',`<svg viewBox="-35 -25 70 45" aria-hidden="true"><g fill="currentColor">${this.VEH[i]}</g></svg><span>${esc(t(i?'truck':'car'))}</span>`);b.onclick=()=>{if(a1!=null||!c.live())return;a1=i;b.classList.add('sel');c.after(150,()=>{row.remove();ask2()})};row.append(b)});
   c.stage.append(row);c.key(e=>{if(e.key==='1'||e.key==='2'){row.children[+e.key-1].click();return true}})};
  const ask2=()=>{c.msg(t('ufWhere'));c.key(()=>{});const f=h('div','uf');
   f.innerHTML=svg('<path d="M150 138v24M138 150h24" stroke="currentColor" stroke-width="4" stroke-linecap="round" opacity=".4"/>'+P.map((p,i)=>`<circle class="ufp" data-i="${i}" cx="${p[0]}" cy="${p[1]}" r="${q.ring>1?17:21}"/>`).join(''));
   c.stage.append(f);let done=false;
   f.querySelectorAll('.ufp').forEach(el=>el.addEventListener('click',()=>{if(done||!c.live())return;done=true;const i=+el.dataset.i;
    const tg=f.querySelector(`.ufp[data-i="${q.tgt}"]`);tg.classList.add('ok');if(i!==q.tgt)el.classList.add('no');
    const ok=a1===q.ctr&&i===q.tgt;c.done(ok,{show:(ok?t('correct'):t('wrong'))+' · '+t('ufShow',{ms:shownMs}),wait:1300})}))}}};
