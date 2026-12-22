// Shared game controls: number keypad, answer choices (teams PL and DS)
import { h, esc } from './util.js';
import { shuffle } from './rng.js';
import { t } from './i18n.js';

export function keypad(o){let v='';const disp=h('div','kdisp',' '),padEl=h('div','keypad');
  const upd=()=>{disp.textContent=v||' ';o.change&&o.change(v)};
  const press=k=>{if(k==='del')v=v.slice(0,-1);else if(k==='ok'){if(v)o.submit(v);return}else if(v.length<(o.max||12))v+=k;else return;upd();if(o.auto&&v.length>=o.max)o.submit(v)};
  ['1','2','3','4','5','6','7','8','9','del','0','ok'].forEach(k=>{const b=h('button','key'+(k==='ok'?' kok':''),k==='del'?'⌫':k==='ok'?'OK':k);if(k==='del')b.setAttribute('aria-label',t('erase'));b.onclick=()=>press(k);padEl.append(b)});
  return {disp,pad:padEl,press}}
export const kbd=kp=>e=>{if(/^\d$/.test(e.key)){kp.press(e.key);return true}if(e.key==='Backspace'){kp.press('del');return true}if(e.key==='Enter'){kp.press('ok');return true}};
export function choices(c,opts,ans){const box=h('div','choices');let used=false;
  const go=i=>{if(used||!c.live())return;used=true;box.children[ans].classList.add('right');if(i!==ans)box.children[i].classList.add('wrongc');c.done(i===ans,i===ans?{}:{show:t('answer',{a:opts[ans]})})};
  opts.forEach((x,i)=>{const b=h('button','choice',esc(x));b.onclick=()=>go(i);box.append(b)});
  c.key(e=>{const n=+e.key;if(n>=1&&n<=opts.length){go(n-1);return true}});return box}
export const opts4=(ans,cands,step=1)=>{const o=[ans];for(const v of shuffle(cands)){const r=Math.round(v);if(r>0&&!o.includes(r)&&o.length<4)o.push(r)}let s=1;while(o.length<4){const r=ans+(s%2?1:-1)*Math.ceil(s/2)*step;if(r>0&&!o.includes(r))o.push(r);s++}return o};
