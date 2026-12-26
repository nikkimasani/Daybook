"use strict";
/* The moving pictures shared by the sky views and the dashboard: a glass you fill by dragging,
   a sleep dial, dot numbers, tick meters, bars, pills, medals, a life wheel and a year of squares. */
const Gx=(()=>{
const F5={0:'01110100011000110001100011000101110',1:'00100011000010000100001000010001110',2:'01110100010000100010001000100011111',3:'11111000100010000010000011000101110',4:'00010001100101010010111110001000010',5:'11111100001111000001000011000101110',6:'00110010001000011110100011000101110',7:'11111000010001000100010000100001000',8:'01110100011000101110100011000101110',9:'01110100011000101111000010001001100'};
/* numbers drawn in dots */
const dots=(s,cls='')=>{s=String(s);let x=0,o='',n=0;for(const ch of s){const g=F5[ch];if(g){for(let i=0;i<35;i++)if(g[i]==='1')o+=`<circle cx="${x+(i%5)*10+5}" cy="${Math.floor(i/5)*10+5}" r="4.1" style="--i:${n++}"/>`;x+=60}else if(ch===':'){for(const y of[25,45])o+=`<circle cx="${x+5}" cy="${y}" r="4.1" style="--i:${n++}"/>`;x+=20}else if(ch===','||ch==='.'){o+=`<circle cx="${x+5}" cy="65" r="4.1" style="--i:${n++}"/>`;x+=20}else x+=30}return`<svg class="dm ${cls}" viewBox="0 0 ${Math.max(10,x-10)} 70" role="img" aria-label="${esc(s)}">${o}</svg>`};
const ticks=(p,n=48,cls='')=>`<svg class="tk ${cls}" viewBox="0 0 ${n*6-3} 22" preserveAspectRatio="none" aria-hidden="true">${Array.from({length:n},(_,i)=>`<rect x="${i*6}" y="0" width="3" height="22" rx="1.2" class="${i<Math.round(p*n)?'on':''}" style="--i:${i}"/>`).join('')}</svg>`;
const segs=(v,n)=>`<div class="sg" aria-hidden="true">${Array.from({length:n},(_,i)=>`<i class="${i<v?'on':''}"></i>`).join('')}</div>`;
const bars=(vals,labs,{max,now=-1,fmt=v=>v||''}={})=>{const m=Math.max(1,max||0,...vals);return`<div class="br">${vals.map((v,i)=>`<div class="${i===now?'xnow':''}"><small>${fmt(v)}</small><b><i style="height:${v?Math.max(6,v/m*100):0}%;--i:${i}"></i></b><span>${labs[i]}</span></div>`).join('')}</div>`};

/* ---- sleep dial: three to eleven hours across half a circle ---- */
const A0=3,A1=11,ZN=[['Poor',3,5.5],['Fair',5.5,7],['Good',7,8.5],['Great',8.5,11]];
const ang=v=>Math.PI*(1-(clamp(v,A0,A1)-A0)/(A1-A0)),pt=(a,r)=>[160+Math.cos(a)*r,166-Math.sin(a)*r];
const dialIn=v=>{const z=v?ZN.find(z=>v<z[2])||ZN[3]:null,N=81;let o='';if(z){const a=ang(z[1]),b=ang(z[2]),[x0,y0]=pt(a,146),[x1,y1]=pt(b,146);o+=`<path class="xwd" d="M160 166L${x0} ${y0}A146 146 0 0 1 ${x1} ${y1}Z"/>`}
 for(let i=0;i<N;i++){const h=A0+(A1-A0)*i/(N-1),a=ang(h),on=z&&h>=z[1]-.01&&h<=z[2]+.01,[x,y]=pt(a,on?120:126),[X,Y]=pt(a,146);o+=`<line class="${on?'on':''}" x1="${x.toFixed(1)}" y1="${y.toFixed(1)}" x2="${X.toFixed(1)}" y2="${Y.toFixed(1)}"/>`}
 ZN.forEach(([l,a,b])=>{const m=ang((a+b)/2),[x,y]=pt(m,158);o+=`<text class="${z?.[0]===l?'on':''}" transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${(90-m*180/Math.PI).toFixed(1)})">${l}</text>`});
 const a=ang(v||A0),[x,y]=pt(a,133),[p,q]=pt(a,88);o+=`<line class="nd" x1="${p}" y1="${q}" x2="${pt(a,122)[0]}" y2="${pt(a,122)[1]}"/><circle class="kn" cx="${x}" cy="${y}" r="11"/>`;
 const s=v?`${Math.floor(v)}:${P(Math.round(v%1*60))}`:'0:00',w=s.length>4?122:102;return o+dots(s).replace('<svg ',`<svg x="${160-w/2}" y="112" width="${w}" height="52" `)};
const dial=v=>`<svg class="gg" viewBox="0 -8 320 182" data-gx="dial" data-v="${v}" role="slider" tabindex="0" aria-label="Hours of sleep" aria-valuemin="3" aria-valuemax="11" aria-valuenow="${v||0}" aria-valuetext="${v?v+' hours':'not set'}">${dialIn(v)}</svg>`;
const zone=v=>v?(ZN.find(z=>v<z[2])||ZN[3])[0]:'';

/* ---- a glass of water ---- */
const st={},live_=[];let raf=0;
const glass=(k,v,max)=>`<canvas class="gl" data-gx="glass" data-k="${k}" data-v="${v}" data-max="${max}" role="slider" tabindex="0" aria-label="Glasses of water" aria-valuemin="0" aria-valuemax="${max}" aria-valuenow="${v}"></canvas>`;
function paint(c,s,dt,T){const w=c.clientWidth,h=c.clientHeight,r=Math.min(2,devicePixelRatio||1);if(!w)return;if(c.width!==Math.round(w*r)){c.width=w*r;c.height=h*r}const x=c.getContext('2d'),dk=!!c.closest('.dk')||!!c.closest('#life');
 const f=(s.to-s.l)*46-s.vl*7.5;s.vl+=f*dt;s.l+=s.vl*dt;s.a=Math.min(1,s.a*Math.exp(-dt*1.5)+Math.abs(s.vl)*dt*3.2);
 x.setTransform(r,0,0,r,0,0);x.clearRect(0,0,w,h);const cx=w/2,yt=h*.07,yb=h*.955,tw=w*.43,bw=w*.315,ry=h*.036,at=y=>bw+(tw-bw)*(yb-y)/(yb-yt),L=clamp(s.l,0,1.02),yi=yb-h*.055,yL=yi-(yi-yt-h*.05)*L;
 const body=(o=0)=>{x.beginPath();x.moveTo(cx-tw+o,yt);x.lineTo(cx-bw+o,yb-h*.05);x.quadraticCurveTo(cx-bw+o+1,yb-o,cx-bw+w*.09,yb-o);x.lineTo(cx+bw-w*.09,yb-o);x.quadraticCurveTo(cx+bw-o-1,yb-o,cx+bw-o,yb-h*.05);x.lineTo(cx+tw-o,yt);x.ellipse(cx,yt,tw-o,ry,0,0,Math.PI,false)};
 let g=x.createLinearGradient(0,yt,0,yb);g.addColorStop(0,dk?'rgba(150,180,255,.34)':'rgba(120,160,225,.24)');g.addColorStop(1,dk?'rgba(120,150,255,.16)':'rgba(120,160,225,.1)');body();x.fillStyle=g;x.fill();
 if(L>.012){x.save();body(w*.035);x.clip();const am=(1.6+s.a*h*.05),wv=(X,p)=>Math.sin(X/w*7+T*3.1+p)*am+Math.sin(X/w*13-T*4.3+p)*am*.45;
  for(const[p,al]of[[2.1,.55],[0,1]]){x.globalAlpha=al;x.beginPath();x.moveTo(0,h);for(let X=0;X<=w;X+=4)x.lineTo(X,yL+wv(X,p)-(p?3:0));x.lineTo(w,h);g=x.createLinearGradient(0,yL,0,yb);g.addColorStop(0,'#d9f5ff');g.addColorStop(.22,'#86d3fb');g.addColorStop(.7,'#4a9af0');g.addColorStop(1,'#3a6fdc');x.fillStyle=g;x.fill()}x.globalAlpha=1;
  x.beginPath();x.ellipse(cx,yL+wv(cx,0)*.4,at(yL)-w*.035,ry*.8,0,0,7);x.fillStyle='rgba(255,255,255,.5)';x.fill();
  if(Math.random()<s.a*.7)s.b.push({x:cx+(Math.random()-.5)*bw*1.5,y:yi,r:1+Math.random()*2.6});s.b=s.b.filter(b=>{b.y-=dt*(50+b.r*24);x.beginPath();x.arc(b.x+Math.sin(T*5+b.r*9)*2,b.y,b.r,0,7);x.fillStyle='rgba(255,255,255,.75)';x.fill();return b.y>yL+5});x.restore()}
 g=x.createLinearGradient(cx-tw,0,cx+tw,0);g.addColorStop(0,'rgba(255,255,255,.75)');g.addColorStop(.1,'rgba(255,255,255,.1)');g.addColorStop(.17,'rgba(255,255,255,.42)');g.addColorStop(.25,'rgba(255,255,255,0)');g.addColorStop(.86,'rgba(255,255,255,0)');g.addColorStop(1,'rgba(255,255,255,.6)');body();x.fillStyle=g;x.fill();
 x.strokeStyle=dk?'rgba(255,255,255,.72)':'rgba(70,110,170,.5)';x.lineWidth=1.6;body();x.stroke();x.beginPath();x.ellipse(cx,yt,tw,ry,0,0,7);x.lineWidth=2.4;x.strokeStyle=dk?'rgba(255,255,255,.92)':'rgba(95,140,200,.75)';x.stroke();x.beginPath();x.ellipse(cx,yb-h*.03,bw-w*.05,ry*.55,0,0,7);x.fillStyle='rgba(255,255,255,.38)';x.fill()}
let lt=0;function loop(t){raf=0;const dt=Math.min(.04,(t-lt)/1000||.016);lt=t;for(let i=live_.length;i--;){const c=live_[i];if(!c.isConnected){live_.splice(i,1);continue}const b=c.getBoundingClientRect();if(b.width&&b.right>0&&b.left<innerWidth&&b.bottom>0&&b.top<innerHeight&&!document.hidden){const s=st[c.dataset.k];if(Scene.still){s.l=s.to;s.vl=s.a=0}paint(c,s,dt,Scene.still?0:t/1000)}}if(live_.length)raf=requestAnimationFrame(loop)}
function mount(root){$$('canvas[data-gx=glass]',root).forEach(c=>{const k=c.dataset.k,to=c.dataset.v/c.dataset.max;st[k]??={l:0,vl:0,a:0,b:[]};st[k].to=Math.min(1,to);if(!live_.includes(c))live_.push(c)});if(live_.length&&!raf)raf=requestAnimationFrame(loop)}

/* ---- dragging: every picture reports its new value the same way ---- */
const say=(e,k,v,end)=>e.dispatchEvent(new CustomEvent('gx',{bubbles:true,detail:{k,v,end}}));
document.addEventListener('pointerdown',e=>{const c=e.target.closest?.('[data-gx]');if(!c||e.button)return;e.preventDefault();e.stopPropagation();c.setPointerCapture?.(e.pointerId);const b=c.getBoundingClientRect(),y0=e.clientY,x0=e.clientX;let mv=false,v=+c.dataset.v;c.dataset.drag=1;
 const at=q=>{if(c.dataset.gx==='glass'){const max=+c.dataset.max,p=clamp((b.bottom-b.height*.1-q.clientY)/(b.height*.76),0,1);v=Math.round(p*max);const s=st[c.dataset.k];s.to=p;s.a=Math.min(1,s.a+.03)}
  else if(c.dataset.gx==='dial'){const k=b.width/320,a=Math.atan2((b.top+174*k)-q.clientY,q.clientX-(b.left+160*k)),t=a<-1.57?Math.PI:a<0?0:a;v=Math.round((A0+(A1-A0)*(1-t/Math.PI))*4)/4;c.innerHTML=dialIn(v)}
  else{const w=wheelAt(c,b,q,mv);if(w)v=w}say(c,c.dataset.gx==='glass'?'water':c.dataset.gx==='dial'?'sleep':'life',v,false)};
 const go=q=>{if(!mv&&Math.hypot(q.clientX-x0,q.clientY-y0)<6)return;mv=true;at(q)};if(c.dataset.gx!=='glass')at(e);
 const up=q=>{c.removeEventListener('pointermove',go);c.removeEventListener('pointerup',up);c.removeEventListener('pointercancel',up);delete c.dataset.drag;c._seg=null;if(c.dataset.gx==='glass'&&!mv)v=Math.min(+c.dataset.v+1,Math.max(+c.dataset.max,20));if(q.type==='pointercancel'&&!mv)return say(c,'none',0,true);say(c,c.dataset.gx==='glass'?'water':c.dataset.gx==='dial'?'sleep':'life',v,true)};
 c.addEventListener('pointermove',go);c.addEventListener('pointerup',up);c.addEventListener('pointercancel',up)},true);
document.addEventListener('keydown',e=>{const c=e.target.closest?.('[data-gx=glass],[data-gx=dial]');if(!c||!/Arrow/.test(e.key))return;e.preventDefault();e.stopPropagation();const u=/Up|Right/.test(e.key)?1:-1,d=c.dataset.gx==='dial';say(c,d?'sleep':'water',d?clamp((+c.dataset.v||7)+u*.25,A0,A1):clamp(+c.dataset.v+u,0,20),true)},true);

/* ---- vitamins ---- */
const PC=[['#ffd27a','#f0913a'],['#ff9f8a','#e2574c'],['#9fd6ff','#3f86e0'],['#a9ecc9','#2fa57c'],['#c9c4ff','#6f68dc'],['#ffffff','#b9c6d8']];
const pill=(n,id='')=>{const[a,b]=PC[n%6],u='p'+n+id,cap=(x,y,r)=>`<g transform="translate(${x} ${y}) rotate(${r})"><rect x="-31" y="-14" width="62" height="28" rx="14" fill="url(#${u}b)"/><path d="M0 -14h17a14 14 0 0 1 0 28H0z" fill="url(#${u}w)"/><rect x="-31" y="-14" width="62" height="28" rx="14" fill="url(#${u}s)"/><rect x="-22" y="-9.500" width="42" height="6" rx="3" fill="#fff" opacity=".72"/></g>`;return`<svg class="pl" viewBox="0 0 110 96" aria-hidden="true"><defs><linearGradient id="${u}b" x1="0" y1="0" x2="0" y2="1"><stop stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient><linearGradient id="${u}w" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#fff"/><stop offset="1" stop-color="${a}"/></linearGradient><linearGradient id="${u}s" x1="0" y1="0" x2="0" y2="1"><stop offset=".55" stop-color="${b}" stop-opacity="0"/><stop offset="1" stop-color="#10204a" stop-opacity=".34"/></linearGradient></defs><ellipse cx="55" cy="84" rx="34" ry="6" fill="#0a142a" opacity=".16"/>${cap(40,34,-38)}${cap(72,38,-38)}${cap(56,60,-38)}</svg>`};

/* ---- medals ---- */
const MD={water:'M12 4c3.600 4.600 5.500 7.300 5.500 10a5.500 5.500 0 0 1-11 0C6.500 11.300 8.400 8.600 12 4z',habit:'M12 3l2.600 5.600 6 .700-4.500 4.100 1.300 6-5.400-3.100-5.400 3.100 1.300-6L3.400 9.300l6-.7z',move:'M13.500 3L6 13.500h5L9.500 21 18 10h-5.200z',sleep:'M19 14.500A8 8 0 0 1 9.500 5 8 8 0 1 0 19 14.500z',read:'M4 6c3-1.200 6-.800 8 1 2-1.800 5-2.200 8-1v12c-3-1.200-6-.800-8 1-2-1.800-5-2.200-8-1z'};
const medal=(k,p)=>`<svg class="xmd ${p>=1?'on':''}" viewBox="0 0 64 64" aria-hidden="true"><defs><radialGradient id="mg${k}" cx=".35" cy=".28" r=".9"><stop stop-color="#fff6d8"/><stop offset=".45" stop-color="#f3c667"/><stop offset="1" stop-color="#b9762a"/></radialGradient></defs><circle class="tr" cx="32" cy="32" r="29"/><circle class="xpr" cx="32" cy="32" r="29" pathLength="100" stroke-dasharray="${clamp(p,0,1)*100} 100"/><circle class="fc" cx="32" cy="32" r="24" ${p>=1?`fill="url(#mg${k})"`:''}/><path transform="translate(17 17) scale(1.25)" d="${MD[k]}"/></svg>`;

/* ---- life wheel ---- */
const LW=['Health','Work','Money','Home','Family','Friends','Rest','Fun','Learning','Growth'];
const arc=(i,r0,r1)=>{const g=.018,a=i/10*6.2832-1.5708+g,b=(i+1)/10*6.2832-1.5708-g,q=(t,r)=>`${(Math.cos(t)*r).toFixed(1)} ${(Math.sin(t)*r).toFixed(1)}`;return`M${q(a,r0)}L${q(a,r1)}A${r1} ${r1} 0 0 1 ${q(b,r1)}L${q(b,r0)}A${r0} ${r0} 0 0 0 ${q(a,r0)}Z`};
const wheelIn=r=>LW.map((l,i)=>{const v=clamp(+r[i]||0,0,5),m=(i+.5)/10*6.2832-1.5708,x=Math.cos(m)*124,y=Math.sin(m)*124;return`<path class="bg" d="${arc(i,26,108)}"/>${v?`<path class="fg" style="--i:${i}" d="${arc(i,26,26+82*v/5)}"/>`:''}<text x="${x.toFixed(1)}" y="${(y+4).toFixed(1)}" text-anchor="${Math.abs(x)<30?'middle':x>0?'start':'end'}">${l}</text>`}).join('')+[1,2,3,4].map(n=>`<circle class="rg" r="${26+82*n/5}"/>`).join('')+`<text class="xsc" y="7" text-anchor="middle">${r.some(Boolean)?Math.round(r.reduce((a,b)=>a+(+b||0),0)/50*100):''}</text>`;
const wheel=r=>`<svg class="wl" viewBox="-190 -140 380 280" data-gx="wheel" role="group" aria-label="Life wheel">${wheelIn(r)}</svg>`;
function wheelAt(c,b,q){const k=b.width/380,x=q.clientX-b.left-190*k,y=q.clientY-b.top-140*k,d=Math.hypot(x,y)/k;if(c._seg==null){if(d>150||d<8)return null;c._seg=Math.floor(((Math.atan2(y,x)+1.5708+6.2832)%6.2832)/6.2832*10)}const v=clamp(Math.ceil((d-26)/82*5),d<30?0:1,5);c._r=c._r&&c.dataset.drag?c._r:[];const r=(doc('reset-'+today().slice(0,4)).r||[]).slice();while(r.length<10)r.push(0);r[c._seg]=v;c.innerHTML=wheelIn(r);return r}

/* ---- a year of squares ---- */
const heat=(y,f)=>{const s=y+'-01-01',o=wkStart(s),t=today();let h='',m='',lm='';for(let w=0;w<54;w++)for(let d=0;d<7;d++){const q=plus(o,w*7+d);if(q.slice(0,4)!==y)continue;if(q.slice(5,7)!==lm&&d===0||q===s){lm=q.slice(5,7);m+=`<text x="${w*13}" y="8">${F(q,{month:'short'})}</text>`}const v=q>t?-1:f(q);h+=`<rect class="${v<0?'fu':'h'+(v===0?0:Math.ceil(v*4))}" x="${w*13}" y="${14+d*13}" width="11" height="11" rx="2.500" style="--i:${w}" data-a="dDay" data-d="${q}"><title>${dwm(q)}</title></rect>`}return`<svg class="hm" viewBox="0 0 700 105">${m}${h}</svg>`};
return{dots,ticks,segs,bars,dial,zone,glass,mount,pill,medal,wheel,heat,LW,PC}
})();
const sleepSay=v=>v>=8?'Full moon. Well rested.':v?'The moon fills at eight hours.':'Turn the dial to fill the moon.';
