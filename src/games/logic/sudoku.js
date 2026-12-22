// Game "sudoku" · team LG · folder games/logic/
// Talks to the shell only through the contract (CONTRACT.md).
import { h, esc, rnd, ri, pick, shuffle, clamp, fmt, money, clock, t, L, curLang, K, tone, SH, COL, shape, keypad, kbd, choices, opts4 } from '../../shared/kit.js';

export function countSol(p,n,bh,bw,lim=2){let cnt=0;const a=p.map(r=>r.slice());
  const okv=(r,c,v)=>{for(let i=0;i<n;i++)if(a[r][i]===v||a[i][c]===v)return false;const r0=r-r%bh,c0=c-c%bw;for(let i=0;i<bh;i++)for(let j=0;j<bw;j++)if(a[r0+i][c0+j]===v)return false;return true};
  const rec=()=>{for(let r=0;r<n;r++)for(let c=0;c<n;c++)if(!a[r][c]){for(let v=1;v<=n;v++)if(okv(r,c,v)){a[r][c]=v;rec();a[r][c]=0;if(cnt>=lim)return}return}cnt++};
  rec();return cnt}

export default { id: 'sudoku', team: 'logic',
 tiers: [1, 3, 5, 7, 9, 12, 15], // passport: first level of each of the 7 tiers
cat:'log',max:16,rounds:2,dailyLv:12,
 gen(lv,daily){const bh=2,bw=lv>8?3:2,n=bh*bw;
  const base=[...Array(n)].map((_,r)=>[...Array(n)].map((_,c)=>(bw*(r%bh)+Math.floor(r/bh)+c)%n));
  const perm=shuffle([...Array(n).keys()]);
  const rows=shuffle([...Array(n/bh).keys()]).flatMap(b=>shuffle([...Array(bh).keys()]).map(i=>b*bh+i));
  const cols=shuffle([...Array(n/bw).keys()]).flatMap(s=>shuffle([...Array(bw).keys()]).map(i=>s*bw+i));
  const sol=rows.map(r=>cols.map(c=>perm[base[r][c]]+1));
  const holes=daily?18:n===6?Math.min(22,14+(lv-9)):Math.min(10,5+Math.ceil(lv/2));
  const puz=sol.map(r=>r.slice());let removed=0;
  for(const idx of shuffle([...Array(n*n).keys()])){if(removed>=holes)break;const r=Math.floor(idx/n),c=idx%n,keep=puz[r][c];puz[r][c]=0;if(countSol(puz,n,bh,bw)===1)removed++;else puz[r][c]=keep}
  return {n,bh,bw,sol,puz}},
 play(c,lv){const{n,bh,bw,sol,puz}=this.gen(lv,c.daily),a=puz.map(r=>r.slice());let sel=null;
  const grid=h('div','sdk');grid.style.setProperty('--n',n);const cells=[];
  for(let r=0;r<n;r++)for(let col=0;col<n;col++){const b=h('button',[(col+1)%bw===0&&col<n-1?'br':'',(r+1)%bh===0&&r<n-1?'bb':''].join(' ').trim());if(puz[r][col])b.disabled=true;b.onclick=()=>{sel=[r,col];draw()};grid.append(b);cells.push(b)}
  const conflicts=()=>{const bad=new Set();for(let r=0;r<n;r++)for(let col=0;col<n;col++){const v=a[r][col];if(!v)continue;
    for(let i=0;i<n;i++){if(i!==col&&a[r][i]===v)bad.add(r*n+col);if(i!==r&&a[i][col]===v)bad.add(r*n+col)}
    const r0=r-r%bh,c0=col-col%bw;for(let i=0;i<bh;i++)for(let j=0;j<bw;j++){const rr=r0+i,cc=c0+j;if((rr!==r||cc!==col)&&a[rr][cc]===v)bad.add(r*n+col)}}return bad};
  const draw=()=>{const bad=conflicts();cells.forEach((b,i)=>{const r=Math.floor(i/n),col=i%n;b.textContent=a[r][col]||'';b.classList.toggle('us',!puz[r][col]&&!!a[r][col]);b.classList.toggle('sl',!!sel&&sel[0]===r&&sel[1]===col);b.classList.toggle('cf',bad.has(i)&&!puz[r][col])});return bad};
  const put=v=>{if(!sel||!c.live())return;a[sel[0]][sel[1]]=v;const bad=draw();if(a.every(r=>r.every(x=>x))){if(!bad.size)c.done(true,{wait:1000});else c.msg(t('dupes'),'bad')}else c.msg('')};
  const np=h('div','npad');for(let v=1;v<=n;v++){const b=h('button','',String(v));b.onclick=()=>put(v);np.append(b)}
  const er=h('button','','⌫');er.setAttribute('aria-label',t('erase'));er.onclick=()=>put(0);np.append(er);
  const tools=h('div','tools'),gv=h('button','ghost',t('giveUp'));gv.onclick=()=>{if(!c.live())return;for(let r=0;r<n;r++)for(let col=0;col<n;col++)a[r][col]=sol[r][col];sel=null;draw();c.done(false,{show:t('solutionShown'),wait:2400})};tools.append(gv);
  c.stage.append(grid,np,tools);
  outer:for(let r=0;r<n;r++)for(let col=0;col<n;col++)if(!puz[r][col]){sel=[r,col];break outer}
  draw();c.msg(t('sdkHint'));
  c.key(e=>{if(/^[1-9]$/.test(e.key)&&+e.key<=n){put(+e.key);return true}if(e.key==='Backspace'||e.key==='Delete'){put(0);return true}
   const d={ArrowUp:[-1,0],ArrowDown:[1,0],ArrowLeft:[0,-1],ArrowRight:[0,1]}[e.key];if(d&&sel){let[r,col]=sel;for(let s=0;s<n*n;s++){r=(r+d[0]+n)%n;col=(col+d[1]+n)%n;if(!puz[r][col])break}sel=[r,col];draw();return true}})}};
