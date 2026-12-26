"use strict";
/* The living backdrop: one sky, one sea, one light. Everything you do moves it. */
const Scene=(()=>{
let c=document.getElementById('sea');const gl=c.getContext('webgl',{antialias:false,alpha:false,powerPreference:'high-performance'});
const hx=h=>[1,3,5].map(i=>(parseInt(h.slice(i,i+2),16)/255)**2.2);
const N=['sx','sy','sr','glow','moon','phase','stars','cloud','rain','level','mount','hz','wind','warm'],V=['a','b','c','s','w'];
let cur=null,tgt=null,pulse=0,slosh=0,T=0,last=0,run=true,sc=1,slow=0,prog,U={},cb=[],bad=!gl;
const FS=`precision highp float;uniform vec2 R;uniform float T,sx,sy,sr,glow,moon,phase,stars,cloud,rain,level,mount,hz,wind,warm,pulse,slosh;uniform vec3 a,b,c,s,w;
float h1(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*f*(f*(f*6.-15.)+10.);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y);}
float fb(vec2 p){float v=0.,k=.5;for(int i=0;i<5;i++){v+=k*n2(p);p=mat2(1.6,1.2,-1.2,1.6)*p+3.1;k*=.5;}return v;}
float fb3(vec2 p){float v=0.,k=.5;for(int i=0;i<3;i++){v+=k*n2(p);p=mat2(1.6,1.2,-1.2,1.6)*p+3.1;k*=.5;}return v;}
vec3 sky(vec2 p,float hq){float e=max(0.,p.y-hz),y=clamp(e/(.72),0.,1.);
 vec3 k=mix(c,b,smoothstep(0.,.42,y));k=mix(k,a,smoothstep(.22,1.,y));
 vec2 S=vec2(sx,sy);float d=length(p-S);
 k+=s*(.55*exp(-d*5.5/glow)+.11*exp(-d*2.1/glow))*(1.+pulse*.9)*(1.-.9*moon);
 if(stars>.01&&hq>.5){vec2 g=p*46.;vec2 id=floor(g);float r=h1(id);vec2 q=fract(g)-.5-.35*vec2(h1(id+7.)-.5,h1(id+3.)-.5);float tw=.6+.4*sin(T*(1.+r*3.)+r*40.);k+=stars*step(.86,r)*smoothstep(.09*fract(r*17.)+.03,0.,length(q))*tw*smoothstep(.02,.3,e);}
 float disc=smoothstep(sr,sr-.006,d)*step(.5,hq);
 if(moon>.01){vec2 q=(p-S)/sr;float z=sqrt(max(0.,1.-dot(q,q)));float t=mix(-1.,1.,phase);float lit=smoothstep(-.16,.16,q.x*.98+t*sqrt(max(0.,1.-q.y*q.y))+.02);float cr=fb(q*2.3+4.)*.55+fb(q*6.+1.)*.25;vec3 mc=vec3(.98,.94,.84)*(1.12-cr*.75)*(.55+.45*z);vec3 mm=mix(k*.9+.012,mc,lit);k+=vec3(.5,.62,.85)*(.2*exp(-max(0.,d-sr)*9.)+.03*exp(-d*2.2))*moon*(.25+.75*phase);k=mix(k,mm,disc*moon);}
 vec3 sun=mix(s*vec3(1.28,1.1,.84),s*1.75,smoothstep(sr,sr*.45,d));k=mix(k,sun,disc*(1.-moon));
 if(cloud>.01){float dd=1./(e+.16);vec2 q=vec2((p.x)*dd*.62,dd*.95)+vec2(T*.012*wind,0.);float m=fb(q*1.15+vec2(fb3(q*1.4+T*.01)*1.1,0.));float m2=hq>.5?fb3((q+(S-p)*.22)*1.15+vec2(.5,0.)):m;float cv=smoothstep(.62-cloud*.34,.95-cloud*.26,m);
  vec3 lite=mix(c*1.12+.05,s*1.1,.35*exp(-d*2.2)),dk=mix(b,a,.45)*(.95-.35*cloud);vec3 cc=mix(lite,dk,smoothstep(.25,.8,m2));cc+=s*.5*exp(-d*4.)*(1.-cv);k=mix(k,cc,cv*(.35+.6*cloud)*smoothstep(0.,.1,e)*(1.-disc*(1.-moon)*.6));}
 if(mount>.01){for(int i=0;i<4;i++){float f=float(i);float x=p.x*(1.1+f*.55)+f*7.3;float pk=(.36-.075*f)*exp(-pow(abs(p.x-(.0+.35*sin(f*2.4)))*(2.3-f*.2),1.25));float r=pk+(.16-.026*f)*fb(vec2(x*1.7,f*3.))+.035*n2(vec2(x*9.,f))+.012*n2(vec2(x*31.,f));float yy=hz-.1+r*1.25*mount;float m=smoothstep(yy+.003,yy-.003,p.y);float depth=1.-f/4.;vec3 mc=mix(mix(a,vec3(.03,.05,.1),.55),c,depth*.62);float side=fb3(vec2(p.x*9.+p.y*7.,p.y*15.-p.x*4.+f))+.25*(n2(p*70.)-.5);float sn=smoothstep(.2,.3,(p.y-hz)/mount*.75+.1*fb3(p*24.)-.05+.05*side)*step(f,.5);mc=mix(mc,mix(b*.8+.1,s*1.05,smoothstep(.35,.65,side)),sn*.72);mc+=s*.18*smoothstep(.02,0.,yy-p.y)*exp(-abs(p.x-sx)*3.);mc=mix(mc,c,.55*smoothstep(.12,0.,p.y-hz)*depth);k=mix(k,mc,m*smoothstep(0.,.3,mount));}}
 return k;}
void main(){vec2 p=(gl_FragCoord.xy-.5*R)/R.y;vec2 P=p;float L=-9.;
 if(level>.001){float A=.006+slosh*.045;L=-.5+level+A*sin(p.x*7.+T*1.7)+A*.6*sin(p.x*13.-T*2.3)+.003*sin(p.x*41.+T*3.);if(p.y<L){float q=(L-p.y);p.x+=.014*sin(p.y*30.+T*1.6)*smoothstep(0.,.1,q);}}
 vec3 k;
 if(p.y>hz)k=sky(p,1.);
 else{float dy=hz-p.y,d=1./(dy+.012);vec2 q=vec2(p.x*d,d*1.4)*(1.6+dy*3.4);float t=T*(.35+.25*wind);
  float e=.02;vec2 u=q*vec2(2.2,1.3);float n=fb3(u+vec2(t,t*.6))+.6*fb3(u*2.6-vec2(t*1.3,0.));float nx=fb3(u+vec2(e+t,t*.6))+.6*fb3((u+vec2(e,0.))*2.6-vec2(t*1.3,0.));float ny=fb3(u+vec2(t,e+t*.6))+.6*fb3((u+vec2(0.,e))*2.6-vec2(t*1.3,0.));vec2 g=vec2(nx-n,ny-n)/e;float amp=.05*(.5+wind*.35)*smoothstep(0.,.3,dy)+.006;
  vec2 r=vec2(p.x+g.x*amp*.9,2.*hz-p.y+abs(g.y)*amp*1.5);r.y=max(r.y,hz+.002);vec3 rf=sky(r,0.);float F=mix(.92,.3,smoothstep(0.,.55,dy));k=mix(w,rf,F);
  float col=exp(-pow((p.x-sx+g.x*.05)/(.045+dy*.34),2.));float gz=pow(clamp(n*1.02+.06*g.y,0.,1.),7.);k+=s*col*(gz*3.*(1.-.93*smoothstep(.03,.34,dy))+.05*smoothstep(.4,.0,dy))*(1.+pulse)*smoothstep(.0,.03,dy)*(1.-.55*moon*(1.-phase))*smoothstep(hz-sr*1.6,hz+sr,sy);
  k=mix(k,c,.55*exp(-dy*34.));k=mix(k,w*.6,.92*smoothstep(-.02,.27,dy));}
 if(level>.001&&P.y<L){float q=L-P.y;vec3 deep=vec3(.004,.07,.17),sh=vec3(.05,.42,.55);vec3 uw=mix(sh,deep,smoothstep(0.,.85,q));float ang=(P.x-sx*.5)/(1.35-P.y*.2);float ray=fb3(vec2(ang*9.+T*.12,T*.17))*fb3(vec2(ang*21.-T*.1,2.));uw+=vec3(.35,.75,.8)*pow(ray*1.9,2.)*exp(-q*2.3)*.75;float ca=pow(1.-abs(sin(fb(P*vec2(9.,16.)+T*.25)*9.)),5.);uw+=vec3(.4,.8,.8)*ca*.22*exp(-q*5.);k=mix(k,uw,.985);
  for(int i=0;i<9;i++){float f=float(i);float yy=fract(h1(vec2(f,2.))+T*(.04+.04*h1(vec2(f,5.))));vec2 bp=vec2((h1(vec2(f,9.))-.5)*R.x/R.y+.012*sin(T*2.+f),-.5+yy*level);float br=.003+.007*h1(vec2(f,4.));float bd=length(P-bp);k+=vec3(.5,.8,.85)*(smoothstep(br,br*.8,bd)-smoothstep(br*.85,br*.4,bd)*.8)*.5;}
  k+=vec3(.75,.95,1.)*exp(-q*150.)*.8;}
 else if(level>.001)k+=vec3(.6,.85,.95)*exp(-(P.y-L)*260.)*.35;
 if(rain>.01){vec2 q=P*vec2(120.,1.7);q.x+=P.y*9.;float cid=floor(q.x);float o=h1(vec2(cid,1.));float y=fract(q.y+T*(2.6+o)+o*9.);k+=rain*.11*smoothstep(.0,.03,y)*smoothstep(.2,.03,y)*step(.5,o)*smoothstep(.5,.2,abs(fract(q.x)-.5));}
 k*=1.-.32*dot(P*vec2(.75,1.),P*vec2(.75,1.));k=pow(k,vec3(1.1))*.94;k=k/(1.+k*.2);k=max(vec3(0.),mix(vec3(dot(k,vec3(.3,.59,.11))),k,1.2));k=pow(max(k,0.),vec3(1./2.2));k+=(h1(gl_FragCoord.xy+fract(T))-.5)*.016;gl_FragColor=vec4(k,1.);}`;
if(gl){const sh=(t,s)=>{const o=gl.createShader(t);gl.shaderSource(o,s);gl.compileShader(o);if(!gl.getShaderParameter(o,gl.COMPILE_STATUS)){console.error(gl.getShaderInfoLog(o));bad=true};return o};prog=gl.createProgram();gl.attachShader(prog,sh(gl.VERTEX_SHADER,'attribute vec2 q;void main(){gl_Position=vec4(q,0,1);}'));gl.attachShader(prog,sh(gl.FRAGMENT_SHADER,FS));gl.linkProgram(prog);gl.useProgram(prog);gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);const l=gl.getAttribLocation(prog,'q');gl.enableVertexAttribArray(l);gl.vertexAttribPointer(l,2,gl.FLOAT,false,0,0);for(const n of['R','T','pulse','slosh',...N,...V])U[n]=gl.getUniformLocation(prog,n)}
const size=()=>{const q=Math.min(1.35,(devicePixelRatio||1)*.7)*sc,W=innerWidth,H=innerHeight,k=Math.min(1,Math.sqrt(900000/(W*H*q*q)));const w=Math.round(W*q*k),h=Math.round(H*q*k);if(c.width!==w||c.height!==h){c.width=w;c.height=h;gl?.viewport(0,0,w,h)}};
const lin=o=>{const r={...o};V.forEach(k=>r[k]=typeof o[k]==='string'?hx(o[k]):o[k]);return r};
const mix=(x,y,t)=>{const r={};N.forEach(k=>r[k]=x[k]+(y[k]-x[k])*t);V.forEach(k=>r[k]=x[k].map((v,i)=>v+(y[k][i]-v)*t));return r};
/* plain painted version for devices without the live one */
let f2;const flat=()=>{if(!f2){const n=document.createElement('canvas');n.id='sea';c.replaceWith(n);c=n;f2=c.getContext('2d')}const W=c.width=innerWidth,H=c.height=innerHeight,q=k=>'rgb('+cur[k].map(v=>Math.round(255*Math.min(1,v)**.4545)).join()+')',hy=H*(.5-cur.hz),x=W/2+cur.sx*H,y=H*(.5-cur.sy);let g=f2.createLinearGradient(0,0,0,hy);g.addColorStop(0,q('a'));g.addColorStop(.6,q('b'));g.addColorStop(1,q('c'));f2.fillStyle=g;f2.fillRect(0,0,W,hy);f2.fillStyle=q('s');f2.beginPath();f2.arc(x,y,cur.sr*H,0,7);f2.fill();g=f2.createLinearGradient(0,hy,0,H);g.addColorStop(0,q('c'));g.addColorStop(.35,q('w'));g.addColorStop(1,q('w'));f2.fillStyle=g;f2.fillRect(0,hy,W,H);if(cur.level>.01){f2.fillStyle='#0a6b8ae8';f2.fillRect(0,H*(1-cur.level),W,H)}};
const still=matchMedia('(prefers-reduced-motion:reduce)').matches;
function frame(t){requestAnimationFrame(frame);if(!run||!tgt||document.hidden)return;const dt=Math.min(.06,(t-last)/1000||.016);last=t;if(dt>.034&&++slow>40&&sc>.5){sc*=.82;slow=0;size()}else if(dt<.02&&slow>0)slow-=.5;T+=still?0:dt;cur=cur?mix(cur,tgt,still?1:1-Math.exp(-dt*3.4)):tgt;pulse*=Math.exp(-dt*1.9);slosh*=Math.exp(-dt*1.1);cb.forEach(f=>f(dt,T,cur));if(bad){flat();post.forEach(f=>f(c));return}gl.uniform2f(U.R,c.width,c.height);gl.uniform1f(U.T,T);gl.uniform1f(U.pulse,pulse);gl.uniform1f(U.slosh,slosh);N.forEach(k=>gl.uniform1f(U[k],cur[k]));V.forEach(k=>gl.uniform3fv(U[k],cur[k]));gl.drawArrays(gl.TRIANGLES,0,3);post.forEach(f=>f(c))}
const post=[];size();addEventListener('resize',size);requestAnimationFrame(frame);
return{lin,mix,aim(o){tgt=o},jump(o){cur=tgt=o},flare(v=1){pulse=Math.min(1.6,pulse+v)},slosh(v=1){slosh=Math.min(1.4,slosh+v)},on(f){cb.push(f)},after(f){post.push(f)},run(v){run=v},sun(){const q=cur||tgt;return[innerWidth/2+q.sx*innerHeight,innerHeight*(.5-q.sy)]},get cur(){return cur},still}
})();
