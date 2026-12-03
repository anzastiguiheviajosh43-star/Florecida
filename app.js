{
const TAU=Math.PI*2,$=id=>document.getElementById(id);
const cv=$('gl');
const gl=cv.getContext('webgl',{antialias:true,alpha:false});
if(!gl){$('err').style.display='grid';throw new Error('no webgl');}

/* ================= utilidades ================= */
let seed=1;
const rand=()=>{seed^=seed<<13;seed^=seed>>>17;seed^=seed<<5;return (seed>>>0)/4294967296;};
const rr=(a,b)=>a+rand()*(b-a);
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
const lerp=(a,b,t)=>a+(b-a)*t;
const sstep=(a,b,x)=>{x=clamp((x-a)/(b-a));return x*x*(3-2*x);};
const mix=(a,b,t)=>[lerp(a[0],b[0],t),lerp(a[1],b[1],t),lerp(a[2],b[2],t)];
const scale=(c,s)=>[Math.min(1,c[0]*s),Math.min(1,c[1]*s),Math.min(1,c[2]*s)];
const add=(a,b,k=1)=>[a[0]+b[0]*k,a[1]+b[1]*k,a[2]+b[2]*k];
const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]];
const mul=(a,k)=>[a[0]*k,a[1]*k,a[2]*k];
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const nrm=v=>{const l=Math.hypot(v[0],v[1],v[2])||1;return [v[0]/l,v[1]/l,v[2]/l];};
const crs=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const perp=A=>{const e1=nrm(crs(Math.abs(A[1])<.9?[0,1,0]:[1,0,0],A));return[e1,crs(A,e1)];};
const jit=(p,j)=>[p[0]+rr(-j,j),p[1]+rr(-j,j),p[2]+rr(-j,j)];
const bez=(a,b,c,t)=>{const m=1-t;return[0,1,2].map(q=>m*m*a[q]+2*m*t*b[q]+t*t*c[q]);};
const SUN=nrm([-0.4,0.6,0.7]);
const lit=(n,amb=0.34,k=0.82)=>amb+k*Math.max(0,dot(n,SUN));
const hex=c=>'#'+c.map(x=>Math.round(clamp(x)*255).toString(16).padStart(2,'0')).join('');
const Q=innerWidth<700?0.6:1;
const n=x=>Math.max(1,Math.round(x*Q));
const ROOT=[.05,-2.75,-.3];
let ROLE='';try{ROLE=localStorage.getItem('ramo-role')||'';}catch(e){}
const KEY=()=>ROLE==='xime'?'ramo-recv':'ramo-v3';
document.body.classList.toggle('r-xime',ROLE==='xime');document.body.classList.toggle('r-frito',ROLE!=='xime');

/* ================= buffers de construcción ================= */
let PTS,HAIR,SAMP;
const put=(arr,p,c,d=[0,0,0],s=rand(),k=0)=>arr.push(p[0],p[1],p[2],c[0],c[1],c[2],d[0],d[1],d[2],s,k);
const line=(a,b,c)=>{const s=rand();put(HAIR,a,c,[0,0,0],s,0);put(HAIR,b,c,[0,0,0],s,0);};
const hair=(p,d,c0,c1)=>{const s=rand();put(HAIR,p,c0,d,s,0);put(HAIR,p,c1,d,s,1);};
function basis(origin,axis){
  const Z=nrm(axis);let X=crs([0,1,0],Z);if(Math.hypot(...X)<1e-3)X=[1,0,0];X=nrm(X);const Y=crs(Z,X);
  return{p:v=>[origin[0]+X[0]*v[0]+Y[0]*v[1]+Z[0]*v[2],origin[1]+X[1]*v[0]+Y[1]*v[1]+Z[1]*v[2],origin[2]+X[2]*v[0]+Y[2]*v[1]+Z[2]*v[2]],
         d:v=>[X[0]*v[0]+Y[0]*v[1]+Z[0]*v[2],X[1]*v[0]+Y[1]*v[1]+Z[1]*v[2],X[2]*v[0]+Y[2]*v[1]+Z[2]*v[2]]};
}

/* lámina con punta (sépalos, pétalos finos, hojas) */
function blade(o){
  const D=nrm(o.dir);let S=nrm(o.side||crs(D,[0,0,1]));S=nrm(sub(S,mul(D,dot(S,D))));const N=crs(D,S);
  const w=u=>o.W*Math.pow(Math.sin(Math.PI*Math.pow(clamp(u),o.p||.6)),.8);
  const at=(u,v)=>{const ww=w(u),off=(o.curl||0)*u*u*o.len+(o.cup||0)*v*v*ww;return[0,1,2].map(m=>o.base[m]+D[m]*u*o.len+S[m]*v*ww+N[m]*off);};
  for(let i=0;i<o.count;i++){
    const u=Math.pow(rand(),.9),v=rr(-1,1),p=at(u,v);
    let nn=nrm(crs(sub(at(u+.004,v),p),sub(at(u,v+.004),p)));const front=nn[2]>0;if(!front)nn=mul(nn,-1);
    put(PTS,p,scale(o.color(u,v,front),lit(nn)*rr(.85,1.15)*(rand()<.03?1.5:1)));
    if(i%16===0)SAMP.push(p);
  }
  for(let i=0;i<(o.hairs||0);i++){const u=rr(.05,1),v=rand()<.5?-1:1,p=at(u,v);
    hair(p,mul(nrm(add(sub(at(u+.03,v*1.2),p),[rr(-.4,.4),rr(-.4,.4),rr(-.4,.4)],.05)),o.len*rr(.03,.07)),o.hairC||[1,1,1],o.hairT||[1,1,1]);}
}

/* pétalo curvo (lirio, tulipán, iris, astromelia, hojas) */
function petal(o){
  const N=100,R=[],Z=[],A=[];let r=.035*o.L,z=0;
  for(let i=0;i<=N;i++){const u=i/N,a=o.a0+o.a1*u+o.a2*u*u*u;R.push(r);Z.push(z);A.push(a);r+=Math.sin(a)*o.L/N;z+=Math.cos(a)*o.L/N;}
  const ca=Math.cos(o.az),sa=Math.sin(o.az);
  const width=u=>o.W*Math.pow(Math.sin(Math.PI*Math.pow(u,o.wp||.75)),.7);
  const at=(u,v)=>{
    u=clamp(u);const f=u*N,i=Math.min(N-1,f|0),t=f-i;
    const r=lerp(R[i],R[i+1],t),z=lerp(Z[i],Z[i+1],t),a=lerp(A[i],A[i+1],t),w=width(u);
    const wave=o.ruf*Math.sin(u*o.fq+o.ph+v*1.5)*v*v*v*v*sstep(.1,.55,u);
    const off=w*(o.cup*v*v+wave-.07*Math.exp(-v*v/.015));
    const tw=o.tw*u,c=Math.cos(tw),s=Math.sin(tw);
    const side=v*w*c-off*s,out=v*w*s+off*c;
    const rad=r-Math.cos(a)*out,zz=z+Math.sin(a)*out,tang=side+o.bend*u*u*o.L;
    return[ca*rad-sa*tang,sa*rad+ca*tang,zz];
  };
  const inner=u=>{const a=A[Math.round(clamp(u)*N)];return[-Math.cos(a)*ca,-Math.cos(a)*sa,Math.sin(a)];};
  return{at,width,inner};
}
function petalPoints(B,o,kind,count,hairs,P){
  const S=petal(o),spots=[];
  const ns=kind==='lily'?120:o.spotOn?26:0;
  for(let i=0;i<ns;i++)spots.push([.08+.55*Math.pow(rand(),1.3),rr(-.7,.7),rr(.004,.012)*o.L]);
  for(let i=0;i<count;i++){
    const u=Math.pow(rand(),.85),v=rr(-1,1),av=Math.abs(v);
    const p=S.at(u,v),pu=S.at(u+.004,v),pv=S.at(u,v+.004);
    let nl=nrm(crs(sub(pu,p),sub(pv,p)));if(dot(nl,S.inner(u))<0)nl=mul(nl,-1);
    let wn=B.d(nl);const front=wn[2]>0;if(!front)wn=mul(wn,-1);
    let c;
    if(kind==='leaf'){
      c=mix(o.dark||[.08,.24,.07],o.light||[.32,.54,.18],.2+.55*rand()*u);
      if(av<.05)c=mix(c,[.55,.7,.3],.55);
    }else if(front||kind==='tulip'){
      c=mix(P.base,P.edge,sstep(.5,1,av)*.85);
      if(av<.1&&u>.2)c=mix(c,P.rib,.4*(1-av/.1));
      c=mix(c,P.tip,sstep(.82,1,u)*.55);
      c=mix(c,P.throat,(1-sstep(.1,.45,u))*(1-sstep(.06,.28+.2*(1-u),av))*(P.throatK??1));
      if(P.spotK&&ns){const w=S.width(u),st=kind==='lily'?.5:.12;for(const s of spots){const du=(u-s[0])*o.L,dv=(v-s[1])*w;if(du*du*st+dv*dv<s[2]*s[2]){c=mix(c,P.spot,P.spotK);break;}}}
      if(!front)c=mix(c,P.back,.35);
    }else{
      c=mix(P.back,P.backRib,(1-sstep(0,.3,av))*.7);
      c=mix(c,P.edge,sstep(.8,1,av)*.6);
    }
    let sh=lit(wn)*(.55+.45*sstep(0,.3,u))*rr(.84,1.14);
    if(rand()<.035)sh*=1.55;
    const wp=B.p(p);put(PTS,wp,scale(c,sh));
    if(i%14===0)SAMP.push(wp);
  }
  for(let i=0;i<hairs;i++){
    const throat=kind!=='leaf'&&rand()<.25;
    const u=throat?rr(.08,.4):.06+.94*Math.pow(rand(),.8);
    const v=throat?rr(-.25,.25):(rand()<.5?-1:1);
    const p=S.at(u,v);
    let d=throat?S.inner(u):nrm(sub(S.at(Math.min(1.02,u+.03*rr(-1,2)),v*1.3),p));
    d=nrm([d[0]+rr(-.45,.45),d[1]+rr(-.45,.45),d[2]+rr(-.45,.45)]);
    const len=o.L*(throat?rr(.012,.03):rr(.025,.075))*(rand()<.08?2.1:1)*(kind==='leaf'?.6:1);
    const base=kind==='leaf'?[.42,.58,.3]:throat?mix(P.throat,P.base,.3):mix(P.edge,P.base,.15);
    hair(B.p(p),mul(B.d(d),len),base,kind==='leaf'?[.7,.8,.55]:P.tip);
  }
}
function stamens(B,L,P,k=1){
  const a0=rr(0,TAU);
  for(let i=0;i<7;i++){
    const pist=i===6,a=pist?rr(0,TAU):a0+i*TAU/6+rr(-.25,.25),ca=Math.cos(a),sa=Math.sin(a);
    const len=L*(pist?.8:rr(.55,.7)),spread=pist?.1:rr(.28,.42);
    const at=t=>[ca*spread*len*t*t,sa*spread*len*t*t,len*t*(1-.12*t)];
    for(let q=0;q<n(420*k);q++){const t=rand(),c=pist?mix([.62,.74,.38],P.fil,.3):mix(P.fil,[.97,.82,.25],t*.6);put(PTS,B.p(jit(at(t),.007*L)),scale(c,rr(.7,1.15)));}
    const tip=at(1),ax=nrm(sub(tip,at(.96))),side=pist?nrm(crs(ax,[ca,sa,0])):nrm([-sa,ca,0]),up=nrm(crs(side,ax));
    for(let q=0;q<n((pist?170:360)*k);q++){
      if(pist){const lobe=(q%3)*TAU/3,th=rr(0,TAU),ph=rr(0,Math.PI),rad=.016*L;
        const cen=add(tip,add(mul(side,Math.cos(lobe)),mul(up,Math.sin(lobe))),.014*L);
        put(PTS,B.p([0,1,2].map(m=>cen[m]+rad*(Math.sin(ph)*Math.cos(th)*side[m]+Math.sin(ph)*Math.sin(th)*up[m]+Math.cos(ph)*ax[m]))),scale([.42,.52,.22],rr(.8,1.2)));
      }else{const s=rr(-1,1),th=rr(0,TAU),rad=.019*L*Math.sqrt(1-s*s);
        put(PTS,B.p([0,1,2].map(m=>tip[m]+side[m]*s*.075*L+(up[m]*Math.cos(th)+ax[m]*Math.sin(th))*rad)),mix(P.pollen,[.9,.5,.15],rand()*.7));}
    }
  }
}

/* ================= paletas ================= */
const P6=(base,edge,eye,o={})=>Object.assign({base,edge,rib:mix(base,eye,.35),throat:eye,spot:eye,spotK:0,back:mix(base,[.9,.9,.8],.25),backRib:[.6,.7,.38],tip:mix(edge,[1,1,1],.4),fil:[.85,.85,.5],pollen:[.55,.25,.08]},o);
const C={
 lily:[
  ['Stargazer',{base:[.84,.09,.30],edge:[1,.86,.91],rib:[.5,.02,.16],throat:[.92,.86,.3],spot:[.40,0,.12],spotK:.88,back:[.82,.44,.57],backRib:[.62,.70,.36],tip:[1,.9,.94],fil:[.82,.86,.45],pollen:[.62,.22,.06]}],
  ['Blanco',{base:[.93,.92,.88],edge:[1,1,1],rib:[.80,.86,.62],throat:[.66,.82,.34],spot:[.88,.84,.76],spotK:0,back:[.84,.87,.78],backRib:[.58,.72,.40],tip:[1,1,1],fil:[.74,.84,.5],pollen:[.85,.42,.1]}],
  ['Tigre',{base:[1,.42,.06],edge:[1,.66,.25],rib:[.85,.25,.02],throat:[1,.78,.25],spot:[.13,.03,.02],spotK:.9,back:[.92,.48,.18],backRib:[.74,.62,.25],tip:[1,.85,.6],fil:[.95,.55,.2],pollen:[.35,.1,.05]}],
  ['Lavanda',{base:[.55,.38,.92],edge:[.95,.9,1],rib:[.32,.16,.62],throat:[.95,.9,.5],spot:[.25,.08,.45],spotK:.7,back:[.66,.58,.86],backRib:[.55,.68,.45],tip:[.96,.93,1],fil:[.8,.85,.6],pollen:[.55,.3,.12]}],
  ['Rosa',{base:[1,.6,.72],edge:[1,.93,.95],rib:[.85,.35,.5],throat:[.95,.9,.55],spot:[.75,.2,.4],spotK:.45,back:[.95,.72,.8],backRib:[.7,.78,.5],tip:[1,.95,.97],fil:[.85,.88,.55],pollen:[.6,.25,.08]}],
  ['Amarillo',{base:[1,.8,.12],edge:[1,.95,.6],rib:[.95,.58,.05],throat:[1,.68,.12],spot:[.55,.2,.02],spotK:.6,back:[.95,.8,.35],backRib:[.7,.75,.3],tip:[1,.97,.8],fil:[.9,.85,.4],pollen:[.6,.25,.05]}]],
 bird:[['Clásica',{sep:[1,.5,.05],tong:[.12,.25,.9],sp:[.45,.12,.35]}],['Dorada',{sep:[1,.8,.12],tong:[.15,.32,.92],sp:[.35,.4,.2]}],
  ['Blanca',{sep:[.96,.96,.93],tong:[.34,.24,.72],sp:[.22,.2,.28]}],['Roja',{sep:[1,.25,.08],tong:[.22,.14,.7],sp:[.5,.08,.2]}]],
 tube:[['Blanco',{p:[.97,.96,.9],o:[.9,.88,.8],bud:[.85,.9,.7]}],['Rosado',{p:[1,.86,.9],o:[.95,.68,.78],bud:[.92,.6,.72]}],['Marfil',{p:[.95,.97,.86],o:[.84,.92,.68],bud:[.68,.85,.5]}]],
 lace:[['Blanco',{f:[.97,.97,.95],c:[.35,.05,.2]}],['Rosa',{f:[1,.84,.9],c:[.5,.1,.3]}],['Chocolate',{f:[.55,.16,.24],c:[.25,.03,.08]}],['Lila',{f:[.86,.8,.98],c:[.4,.15,.45]}]],
 lav:[['Lavanda',{a:[.6,.46,.92],b:[.34,.22,.64]}],['Violeta',{a:[.48,.27,.8],b:[.22,.08,.45]}],['Rosa',{a:[.98,.6,.82],b:[.72,.3,.56]}],['Blanca',{a:[.96,.95,.99],b:[.72,.7,.84]}]],
 orch:[['Blanca',{pet:[1,1,1],ctr:[.88,.3,.55],lip:[.9,.2,.45]}],['Magenta',{pet:[.9,.2,.62],ctr:[.6,.05,.4],lip:[.55,.02,.3]}],['Rosa',{pet:[1,.76,.86],ctr:[.9,.4,.6],lip:[.85,.2,.45]}],
  ['Morada',{pet:[.62,.38,.88],ctr:[.4,.15,.6],lip:[.35,.08,.45]}],['Amarilla',{pet:[1,.88,.35],ctr:[.9,.45,.2],lip:[.85,.25,.15]}]],
 calla:[['Blanco',{sp:[.98,.97,.93]}],['Amarillo',{sp:[1,.83,.18]}],['Noche',{sp:[.32,.07,.24]}],['Durazno',{sp:[1,.66,.5]}],['Rosa',{sp:[.98,.52,.68]}]],
 tulip:[['Rojo',P6([.86,.08,.1],[1,.35,.3],[.25,.2,.05])],['Rosa',P6([1,.5,.68],[1,.84,.9],[.95,.9,.6])],['Amarillo',P6([1,.8,.1],[1,.95,.5],[.95,.6,.1])],
  ['Morado',P6([.45,.15,.58],[.68,.38,.8],[.2,.05,.25])],['Blanco',P6([.95,.95,.9],[1,1,1],[.85,.92,.6])],['Naranja',P6([1,.45,.1],[1,.82,.22],[.6,.3,.05])]],
 hyd:[['Azul',{a:[.32,.52,.95],b:[.58,.78,1]}],['Lila',{a:[.68,.52,.95],b:[.86,.76,1]}],['Rosa',{a:[1,.52,.74],b:[1,.8,.9]}],['Blanca',{a:[.93,.97,.88],b:[.76,.9,.66]}],['Mezcla',{a:[.38,.45,.95],b:[.9,.45,.85]}]],
 iris:[['Violeta',P6([.5,.3,.9],[.76,.62,1],[1,.82,.2])],['Azul',P6([.25,.4,.92],[.6,.74,1],[1,.86,.3])],['Blanco',P6([.95,.95,1],[1,1,1],[1,.85,.25])],
  ['Morado',P6([.34,.08,.48],[.55,.22,.7],[1,.72,.15])],['Amarillo',P6([1,.85,.15],[1,.95,.55],[.85,.45,.05])]],
 astro:[['Rosa',P6([1,.45,.65],[1,.8,.88],[1,.85,.3],{spot:[.35,.05,.15],spotK:.85})],['Naranja',P6([1,.5,.12],[1,.76,.35],[1,.88,.25],{spot:[.3,.08,.02],spotK:.85})],
  ['Morada',P6([.6,.36,.86],[.86,.76,1],[1,.88,.35],{spot:[.25,.05,.3],spotK:.85})],['Blanca',P6([.97,.95,.95],[1,1,1],[1,.85,.3],{spot:[.4,.2,.2],spotK:.8})],
  ['Amarilla',P6([1,.85,.15],[1,.95,.6],[1,.6,.1],{spot:[.35,.12,.02],spotK:.85})],['Roja',P6([.86,.1,.15],[1,.4,.4],[1,.8,.2],{spot:[.25,.02,.05],spotK:.85})]],
};
const mainCol={lily:p=>p.base,bird:p=>p.sep,tube:p=>p.p,lace:p=>p.f,lav:p=>p.a,orch:p=>p.pet,calla:p=>p.sp,tulip:p=>p.base,hyd:p=>p.a,iris:p=>p.base,astro:p=>p.base};

/* ================= especies ================= */
const STEM=[.22,.42,.13];
function bLily(f,K){
  const c=[f.x,f.y,f.z],ax=nrm([f.x*.65,(f.y+.6)*.3,.75]),B=basis(c,ax),a0=rr(0,TAU),cnt=n(10500),L=1.1;
  for(let k=0;k<2;k++)for(let i=0;i<3;i++){
    const inner=k===1;
    petalPoints(B,{L:L*rr(.9,1.06),W:L*(inner?rr(.2,.235):rr(.15,.18)),az:a0+i*TAU/3+(k?TAU/6:0)+rr(-.12,.12),a0:rr(.6,.85),a1:rr(.95,1.25),a2:rr(1.3,2.2),
      tw:rr(-1,1),bend:rr(-.16,.16),cup:rr(.22,.4),ruf:rr(.15,.3),fq:rr(16,26),ph:rr(0,TAU)},'lily',k?cnt:Math.round(cnt*.8),n(520),K);
  }
  stamens(B,L,K);
  const at=[{p:sub(c,mul(ax,.05)),ax}];
  if(rand()<.5){ // botón
    const sd=f.x>0?1:-1,bc=add(c,[sd*.42,.5,-.3]),ba=nrm([sd*.35,1,.1]),BB=basis(bc,ba),blush=mix(K.base,K.edge,.55),Lb=rr(.45,.62);
    for(let i=0;i<n(5000);i++){
      const s=rand(),th=rr(0,TAU),rib=Math.cos(3*th),rad=.16*Lb*Math.pow(Math.sin(Math.PI*Math.pow(s,.7)),.85)*(1+.1*rib);
      const p=BB.p([rad*Math.cos(th),rad*Math.sin(th),s*Lb]);let nn=BB.d(nrm([Math.cos(th),Math.sin(th),.25-s*.5]));if(nn[2]<0)nn=mul(nn,-1);
      let col=mix([.26,.46,.14],[.78,.84,.36],sstep(.05,.5,s));col=mix(col,blush,sstep(.45,1,s)*.6);if(rib<-.75)col=mix(col,[.28,.4,.12],.55);
      put(PTS,p,scale(col,lit(nn,.3,.8)*rr(.85,1.15)));if(i%14===0)SAMP.push(p);
      if(i%24===0)hair(p,mul(BB.d(nrm([Math.cos(th)+rr(-.4,.4),Math.sin(th)+rr(-.4,.4),rr(-.3,.5)])),Lb*rr(.02,.05)),[.85,.86,.5],[1,1,.85]);
    }
    at.push({p:bc,ax:ba,r:.02});
  }
  return at;
}
function bBird(f,K){
  const c=[f.x,f.y,f.z],sgn=f.x>=0?1:-1,H=nrm([sgn,rr(.05,.3),rr(.25,.45)]),U=nrm(sub([0,1,0],mul(H,dot([0,1,0],H)))),S=crs(H,U);
  const Ls=rr(.8,.95),J=sub(c,mul(H,.36));
  for(let i=0;i<n(7000);i++){
    const s=rand(),th=rr(0,TAU),r=.09*Math.pow(Math.sin(Math.PI*Math.pow(s,.42)),.9);
    const p=add(add(add(J,H,s*Ls),U,.05*Math.sin(Math.PI*s)-.03*s*s),add(mul(S,Math.cos(th)*r*.62),mul(U,Math.sin(th)*r)));
    const nn=nrm(add(mul(S,Math.cos(th)),mul(U,Math.sin(th))));
    let col=mix([.2,.42,.18],K.sp,sstep(-.3,.6,Math.sin(th))*.9);
    col=mix(col,[.75,.2,.25],sstep(.6,1,s)*.5*sstep(0,1,Math.sin(th)+.3));
    put(PTS,p,scale(col,lit(nn[2]<0?mul(nn,-1):nn,.3,.85)*rr(.85,1.15)));if(i%16===0)SAMP.push(p);
  }
  const E=add(add(J,H,.3*Ls),U,.06),fan=[-.35,.15,.6,.95];
  for(let k=0;k<4;k++)blade({base:E,dir:nrm(add(add(U,H,fan[k]),S,rr(-.2,.2))),len:rr(.55,.66)*(k===3?.85:1),W:.065,p:.5,curl:rr(-.04,.06),cup:.3,count:n(1900),hairs:n(40),hairC:K.sep,hairT:[1,.95,.8],
    color:(u,v,fr)=>{let col=mix(mix(K.sep,[1,1,.9],.15),K.sep,sstep(0,.4,u));if(!fr)col=mix(col,[.8,.6,.3],.25);return mix(col,[1,.95,.85],sstep(.8,1,Math.abs(v))*.4);}});
  for(let k=0;k<2;k++)blade({base:add(E,H,.02),dir:nrm(add(add(U,H,.35+k*.35),S,rr(-.1,.1))),len:rr(.46,.54),W:.038,p:.4,curl:.05,cup:.6,count:n(1300),
    color:(u,v)=>mix(mix(K.tong,[.05,.08,.35],sstep(.4,1,Math.abs(v))*.5),[.75,.85,1],sstep(.9,1,u)*.4)});
  return[{p:J,ax:[0,1,0],r:.032,col:[.28,.45,.2],leaf:'paddle'}];
}
function bTube(f,K){
  const at=[],cnt=1+(rand()<.6?1:0);
  for(let j=0;j<cnt;j++){
    const base=[f.x+j*rr(-.25,.25),f.y-.45-j*.15,f.z],A=nrm([f.x*.3+rr(-.15,.15),1,rr(0,.2)]);
    const Ls=rr(1,1.2),[e1,e2]=perp(A),K2=16,ph0=rr(0,TAU);
    for(let i=0;i<n(900);i++)put(PTS,jit(add(base,A,rand()*Ls),.006),scale([.3,.5,.18],rr(.7,1.1)));
    for(let k=0;k<K2;k++){
      const t=.12+.88*k/(K2-1),open=t<.62,sz=1.4*(1-.45*t),phi=ph0+k*2.4,R=add(mul(e1,Math.cos(phi)),mul(e2,Math.sin(phi)));
      const P0=add(base,A,t*Ls),d=nrm(add(mul(R,open?.85:.45),A,open?.55:.9)),[f1,f2]=perp(d);
      if(open){
        const tl=.085*sz;
        for(let i=0;i<n(90);i++){const s=rand();put(PTS,jit(add(P0,d,s*tl),.007*sz),scale(mix(K.o,[.6,.75,.4],(1-s)*.4),rr(.75,1.1)));}
        const M=add(P0,d,tl),ps=rr(0,TAU);
        for(let q=0;q<6;q++){const a=ps+q*TAU/6,rd=add(mul(f1,Math.cos(a)),mul(f2,Math.sin(a)));
          blade({base:M,dir:nrm(add(mul(rd,.9),d,.35)),side:crs(d,rd),len:.048*sz,W:.02*sz,p:1,cup:-.4,curl:-.15,count:n(85),color:(u,v,fr)=>mix(fr?K.p:K.o,K.o,(1-u)*.3)});}
        for(let i=0;i<n(12);i++)put(PTS,jit(add(M,d,.006),.004),[.9,.85,.5]);
      }else{
        const bl=.06*sz;
        for(let i=0;i<n(110);i++){const s=rand(),r=.014*sz*Math.sin(Math.PI*Math.pow(s,.6)),th=rr(0,TAU);
          put(PTS,add(add(P0,d,s*bl),add(mul(f1,Math.cos(th)*r),mul(f2,Math.sin(th)*r))),scale(mix([.4,.6,.25],K.bud,sstep(.2,1,s)),rr(.75,1.15)));}
      }
      SAMP.push(P0);
    }
    at.push({p:base,ax:A,r:.018,col:[.3,.5,.18]});
  }
  return at;
}
function bLace(f,K){
  const C0=[f.x,f.y,f.z],A=nrm([f.x*.45,.85,.5]),[e1,e2]=perp(A),R=26,O=sub(C0,mul(A,.14)),rayC=[.5,.62,.35];
  for(let i=0;i<R;i++){
    const rho=Math.sqrt((i+.5)/R),phi=i*2.39996+rr(-.1,.1);
    const Ui=add(add(C0,add(mul(e1,Math.cos(phi)),mul(e2,Math.sin(phi))),rho*.42),A,.06*(1-rho*rho));
    line(O,Ui,rayC);
    for(let j=0;j<18;j++){
      const r=Math.sqrt(rand())*.06,a=rr(0,TAU),fp=add(add(Ui,add(mul(e1,Math.cos(a)),mul(e2,Math.sin(a))),r),A,.016*(1-r/.06)+.007);
      if(j%2===0)line(sub(Ui,mul(A,.018)),fp,mix(rayC,K.f,.3));
      for(let q=0;q<n(7);q++)put(PTS,jit(fp,.0055),scale(K.f,rr(.7,1.15)*lit(A,.55,.5)));
      if(j%6===0)SAMP.push(fp);
    }
  }
  for(let q=0;q<n(40);q++)put(PTS,jit(add(C0,A,.06),.012),scale(K.c,rr(.7,1.2)));
  for(let i=0;i<7;i++){const a=i*TAU/7,d=nrm(add(add(mul(e1,Math.cos(a)),mul(e2,Math.sin(a))),A,-.5));line(O,add(O,d,.12),[.45,.58,.3]);}
  return[{p:O,ax:A,r:.018,col:[.35,.52,.25]}];
}
function bLav(f,K){
  const at=[],cnt=3+(rand()*3|0);
  for(let j=0;j<cnt;j++){
    const top=[f.x+rr(-.22,.22),f.y+rr(-.15,.3),f.z+rr(-.15,.15)],A=nrm([top[0]*.25+rr(-.15,.15),1,rr(-.05,.15)]);
    const Ls=rr(.62,.85),S0=sub(top,mul(A,Ls)),[e1,e2]=perp(A),W=12;
    for(let k=0;k<W;k++){
      const t=Math.pow(k/(W-1),.8),r=.038*(1-.45*t),per=k===W-1?3:6;
      for(let q=0;q<per;q++){
        const a=q*TAU/per+k*.5,ctr=add(add(S0,A,t*Ls),add(mul(e1,Math.cos(a)),mul(e2,Math.sin(a))),r);
        for(let z=0;z<n(22);z++){const s=rand();put(PTS,jit(add(ctr,A,s*.022),.011),scale(mix(K.b,K.a,s*.9+rr(0,.2)),rr(.7,1.2)));}
        if(rand()<.3)hair(ctr,mul(nrm(add(mul(e1,Math.cos(a)),mul(e2,Math.sin(a)))),.025),K.a,[1,1,1]);
      }
      SAMP.push(add(S0,A,t*Ls));
    }
    at.push({p:S0,ax:A,r:.011,col:[.38,.5,.32],noleaf:true});
  }
  return at;
}
function bOrch(f,K){
  const sgn=f.x>=0?1:-1,B0=[f.x-sgn*.15,f.y-.45,f.z],P1=[f.x-sgn*.08,f.y+.28,f.z+.05],P2=[f.x+sgn*.62,f.y+.04,f.z+.15];
  for(let i=0;i<n(1800);i++){const t=rand(),c=bez(B0,P1,P2,t),th=rr(0,TAU);put(PTS,[c[0]+Math.cos(th)*.011,c[1]+rr(-.008,.008),c[2]+Math.sin(th)*.011],scale([.3,.42,.2],rr(.7,1.1)));}
  const ts=[.36,.5,.63,.75,.86];
  ts.forEach((t,i)=>{
    const sz=1.15-.08*i,arc=bez(B0,P1,P2,t),fc=add(arc,[0,-.07,.05]);line(arc,fc,[.35,.45,.22]);
    const F=nrm([sgn*.12+rr(-.12,.12),rr(-.05,.12),1]);let U=nrm(sub([rr(-.15,.15),1,0],mul(F,dot([0,1,0],F))));const Rt=crs(U,F);
    const dirA=a=>add(mul(Rt,Math.cos(a)),mul(U,Math.sin(a)));
    [90,213,327].forEach(a=>blade({base:fc,dir:nrm(add(dirA(a*Math.PI/180),F,.15)),side:crs(F,dirA(a*Math.PI/180)),len:.15*sz,W:.052*sz,p:.9,cup:-.25,count:n(420),
      color:(u,v,fr)=>{let c=mix(K.pet,K.ctr,(1-sstep(0,.35,u))*.5);return fr?c:mix(c,[.85,.85,.8],.3);}}));
    [18,162].forEach(a=>blade({base:fc,dir:nrm(add(dirA(a*Math.PI/180),F,.1)),side:crs(F,dirA(a*Math.PI/180)),len:.145*sz,W:.1*sz,p:1.1,cup:-.18,count:n(720),
      color:(u,v)=>{let c=mix(K.pet,K.ctr,(1-sstep(0,.45,u))*.75);if(u<.6&&Math.abs(Math.sin(v*14))<.18)c=mix(c,K.ctr,.35);return c;}}));
    blade({base:add(fc,F,.02),dir:nrm(add(dirA(-Math.PI/2),F,.4)),side:Rt,len:.085*sz,W:.055*sz,p:.8,cup:.7,count:n(300),color:u=>mix([1,.85,.25],K.lip,sstep(.15,.45,u))});
    for(let q=0;q<n(40);q++)put(PTS,jit(add(add(fc,F,.035),U,.015),.008),[1,.95,.8]);
  });
  [.94,1].forEach((t,i)=>{const bc=add(bez(B0,P1,P2,t),[0,-.03,.03]);for(let q=0;q<n(160);q++){const th=rr(0,TAU),ph=Math.acos(rr(-1,1)),r=.03-.008*i;
    put(PTS,add(bc,[r*Math.sin(ph)*Math.cos(th)*1.2,r*Math.cos(ph),r*Math.sin(ph)*Math.sin(th)]),scale(mix([.55,.7,.4],K.pet,.4),rr(.7,1.15)));}});
  return[{p:B0,ax:nrm(sub(P1,B0)),r:.016,col:[.3,.42,.2]}];
}
function bCalla(f,K){
  const c=[f.x,f.y,f.z],ax=nrm([f.x*.3,.6,1]),B=basis(c,ax),L=.62;
  let tf=0,best=-9;for(let i=0;i<36;i++){const th=i/36*TAU,d=B.d([Math.cos(th),Math.sin(th),0]);const s=d[2]-d[1]*.4;if(s>best){best=s;tf=th;}}
  for(let i=0;i<n(9000);i++){
    let th,h,back,hm,ok=false;
    for(let g=0;g<6&&!ok;g++){th=rr(-Math.PI,Math.PI);back=(1-Math.cos(th-tf))/2;hm=.58+.7*Math.pow(back,2);h=rand()*hm;ok=!(h>.9&&back<(h-.9)/.36);}
    const r=L*(.03+.2*Math.pow(clamp(h),2.2))+L*.11*sstep(hm-.2,hm,h);
    const p=B.p([r*Math.cos(th),r*Math.sin(th),h*L]),nn0=B.d(nrm([Math.cos(th),Math.sin(th),-.35]));const nn=nn0[2]<0?mul(nn0,-1):nn0;
    let col=mix([.36,.56,.24],K.sp,sstep(.04,.32,h));col=mix(col,mix(K.sp,[1,1,1],.35),sstep(hm-.1,hm,h)*.6);
    put(PTS,p,scale(col,lit(nn,.55,.6)*rr(.88,1.12)));if(i%16===0)SAMP.push(p);
  }
  for(let i=0;i<n(650);i++){const s=rand()*.55,th=rr(0,TAU);put(PTS,B.p([Math.cos(th)*.018,Math.sin(th)*.018,(.05+s)*L]),scale([1,.84,.25],rr(.7,1.2)));}
  return[{p:c,ax,r:.024,col:[.3,.5,.2]}];
}
function bTulip(f,K){
  const c=[f.x,f.y,f.z],ax=nrm([f.x*.3,1,.3]),B=basis(c,ax),a0=rr(0,TAU),L=.4;
  for(let k=0;k<2;k++)for(let i=0;i<3;i++)
    petalPoints(B,{L:L*rr(.95,1.05),W:L*(k?.5:.46),wp:1.1,az:a0+i*TAU/3+(k?TAU/6:0),a0:rr(.3,.4),a1:rr(.05,.2),a2:rr(-.7,-.5),tw:rr(-.2,.2),bend:rr(-.05,.05),cup:rr(.45,.6),ruf:.03,fq:10,ph:rr(0,TAU)},'tulip',n(2700),n(18),K);
  return[{p:c,ax,r:.024,col:[.32,.5,.22],leaf:'broad'}];
}
function bHyd(f,K){
  const c=[f.x,f.y,f.z],ax=nrm([f.x*.4,.7,.6]),R=.3,N=170;let made=0;
  for(let i=0;i<N*2&&made<N;i++){
    const y=1-2*(i+.5)/(N*2),r=Math.sqrt(1-y*y),phi=i*2.39996,nv=[r*Math.cos(phi),y,r*Math.sin(phi)];
    const v=nrm([nv[0],nv[1],nv[2]]),w=nrm(add(mul(v,1),[0,0,0]));if(dot(w,ax)<-.3)continue;made++;
    const bp=add(c,w,R*rr(.97,1.04)),[t1,t2]=perp(w),a0=rr(0,TAU),mx=.5+.5*Math.sin(bp[0]*9+bp[1]*7)*Math.cos(bp[2]*8),col=mix(K.a,K.b,mx);
    for(let q=0;q<4;q++){const a=a0+q*TAU/4,d=nrm(add(add(mul(t1,Math.cos(a)),mul(t2,Math.sin(a))),w,.25));
      blade({base:bp,dir:d,side:crs(w,d),len:.05,W:.036,p:1,cup:-.3,count:n(28),color:(u)=>mix(col,[1,1,1],(1-u)*.25)});}
    for(let q=0;q<n(4);q++)put(PTS,jit(add(bp,w,.006),.004),mix(col,[.3,.3,.5],.5));
  }
  return[{p:sub(c,mul(ax,.26)),ax,r:.026,col:[.3,.48,.22]}];
}
function bIris(f,K){
  const c=[f.x,f.y,f.z],ax=nrm([f.x*.4,1,.5]),B=basis(c,ax),a0=rr(0,TAU);
  const arms=Object.assign({},K,{base:mix(K.base,K.edge,.6),throat:K.edge,throatK:0});
  for(let i=0;i<3;i++){
    petalPoints(B,{L:.34,W:.12,az:a0+i*TAU/3,a0:.06,a1:.32,a2:-.28,tw:rr(-.4,.4),bend:0,cup:.35,ruf:.35,fq:14,ph:rr(0,TAU)},'iris',n(2400),n(30),Object.assign({},K,{throatK:0}));
    petalPoints(B,{L:.44,W:.15,az:a0+i*TAU/3+TAU/6,a0:1,a1:1.05,a2:.7,tw:rr(-.3,.3),bend:rr(-.05,.05),cup:.25,ruf:.3,fq:12,ph:rr(0,TAU)},'iris',n(3000),n(60),K);
    petalPoints(B,{L:.2,W:.045,az:a0+i*TAU/3+TAU/6,a0:.75,a1:.3,a2:0,tw:0,bend:0,cup:.5,ruf:.1,fq:8,ph:0},'iris',n(500),0,arms);
  }
  return[{p:c,ax,r:.022,col:[.3,.48,.22]}];
}
function bAstro(f,K){
  const c=[f.x,f.y,f.z],base=sub(c,[0,.17,.02]),k=4+(rand()*2|0);
  for(let j=0;j<k;j++){
    const a=j===0?0:(j-1)/(k-1)*TAU+rr(-.3,.3),rad=j===0?0:rr(.15,.2),off=[Math.cos(a)*rad,Math.sin(a)*rad*.7+.04,.05],fc=add(c,off);
    line(base,fc,[.36,.5,.24]);
    const B=basis(fc,nrm(add(mul(off,2.4),[0,.55,1]))),pa=rr(0,TAU);
    for(let q=0;q<6;q++){const inner=q%2===1;
      petalPoints(B,{L:.21,W:inner?.068:.08,az:pa+q*TAU/6,a0:rr(.5,.6),a1:rr(.4,.5),a2:rr(.2,.4),tw:rr(-.3,.3),bend:rr(-.05,.05),cup:.3,ruf:.08,fq:10,ph:rr(0,TAU),spotOn:inner&&q!==5},'astro',n(620),n(8),K);}
    stamens(B,.17,K,.22);
  }
  return[{p:base,ax:[0,1,.2],r:.02,col:[.32,.48,.22]}];
}

const T={
 lily:{name:'Lirio',b:bLily,z:[0,.35],xm:.8,mean:'Lirio · amor que florece'},
 bird:{name:'Ave del paraíso',b:bBird,z:[-.05,.25],xm:.85,mean:'Ave del paraíso · alegría y libertad'},
 tube:{name:'Nardo',b:bTube,z:[-.45,-.1],xm:1.15,mean:'Nardo · dulzura que perfuma'},
 lace:{name:'Encaje de la reina',b:bLace,z:[-.25,.2],xm:1.1,mean:'Encaje de la reina · refugio'},
 lav:{name:'Lavanda',b:bLav,z:[-.45,-.1],xm:1.15,mean:'Lavanda · devoción y calma'},
 orch:{name:'Orquídea',b:bOrch,z:[.05,.3],xm:.7,mean:'Orquídea · belleza delicada'},
 calla:{name:'Alcatraz',b:bCalla,z:[-.1,.25],xm:1,mean:'Alcatraz · belleza magnífica'},
 tulip:{name:'Tulipán',b:bTulip,z:[-.05,.3],xm:1.1,mean:'Tulipán · amor perfecto'},
 hyd:{name:'Hortensia',b:bHyd,z:[-.15,.2],xm:1,mean:'Hortensia · gratitud sincera'},
 iris:{name:'Iris',b:bIris,z:[-.05,.25],xm:1,mean:'Iris · mensajera de esperanza'},
 astro:{name:'Astromelia',b:bAstro,z:[-.05,.3],xm:1.05,mean:'Astromelia · amistad y devoción'},
};
const TYPES=Object.keys(T);

/* ================= GL ================= */
const VS=`attribute vec3 aP,aC,aD;attribute vec2 aE;
uniform mat3 uR;uniform float uT,uF,uAsp,uSz,uA,uBias,uLen,uPulse,uGrow,uScl,uTilt,uHi;uniform vec3 uHit,uPiv,uOff;
varying vec4 vC;
vec3 drift(vec3 p,float t){return vec3(sin(p.y*1.8+t*.5)+.55*sin(p.z*3.0+p.x*1.2+t*.36),
  sin(p.x*2.1+t*.46+1.7)+.55*sin(p.z*2.6-t*.4+p.y*.9),sin(p.x*2.8+p.y*1.2+t*.42)+.55*sin(p.y*2.4-t*.5));}
void main(){
  float s=aE.x,k=aE.y;
  if(k<1.5&&s>uGrow*1.25-.12){gl_Position=vec4(2.,2.,2.,1.);gl_PointSize=0.;vC=vec4(0.);return;}
  vec3 p=aP-uPiv;float c=cos(uTilt),sn=sin(uTilt);p=vec3(c*p.x-sn*p.y,sn*p.x+c*p.y,p.z)*uScl+uPiv+uOff;
  vec3 d=aD;d=vec3(c*d.x-sn*d.y,sn*d.x+c*d.y,d.z)*uScl;
  if(k>1.5){p.y=mod(p.y+3.0+uT*(.05+.09*s),6.0)-3.0;p.x+=.18*sin(uT*.3+s*31.0);}
  p+=.04*drift(p,uT)+.011*drift(p*3.6+4.0,uT*1.8);
  p+=.0035*vec3(sin(uT*2.3+s*90.0),cos(uT*2.9+s*70.0),sin(uT*1.7+s*50.0));
  float dh=distance(p,uHit);p+=normalize(p-uHit+vec3(1e-4))*uPulse*.22*exp(-dh*dh*4.0)*(.6+.8*s);
  if(k>.5&&k<1.5){vec3 h=d*uLen*(.7+.5*sin(uT*1.4+s*40.0));h+=length(d)*.4*vec3(sin(uT*2.1+s*61.0),cos(uT*1.7+s*47.0),sin(uT*1.3+s*29.0));p+=h;}
  vec3 q=uR*p;float w=6.0-q.z;
  gl_Position=vec4(q.x*uF/uAsp,(q.y+.35)*uF,(-q.z*.15-uBias)*w,w);
  gl_PointSize=uSz*(k>1.5?1.6:1.0)*6.0/w;
  float a=uA*(k>.5&&k<1.5?.55:1.0);
  if(k>1.5)a*=.35+.65*(.5+.5*sin(uT*1.5+s*80.0));
  vC=vec4(min(aC*uHi,1.0),a);}`;
const FS=`precision mediump float;varying vec4 vC;void main(){gl_FragColor=vC;}`;
function sh(t,src){const s=gl.createShader(t);gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(s));return s;}
const prog=gl.createProgram();gl.attachShader(prog,sh(gl.VERTEX_SHADER,VS));gl.attachShader(prog,sh(gl.FRAGMENT_SHADER,FS));gl.linkProgram(prog);gl.useProgram(prog);
const L={},U={};
for(const k of['aP','aC','aD','aE'])L[k]=gl.getAttribLocation(prog,k);
for(const k of['uR','uT','uF','uAsp','uSz','uA','uBias','uLen','uPulse','uHit','uGrow','uScl','uTilt','uHi','uPiv','uOff'])U[k]=gl.getUniformLocation(prog,k);
function upload(arr,old){if(old)gl.deleteBuffer(old.b);const b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(arr),gl.STATIC_DRAW);return{b,n:arr.length/11};}
function bind(o){gl.bindBuffer(gl.ARRAY_BUFFER,o.b);
  [['aP',3,0],['aC',3,12],['aD',3,24],['aE',2,36]].forEach(([k,sz,off])=>{gl.enableVertexAttribArray(L[k]);gl.vertexAttribPointer(L[k],sz,gl.FLOAT,false,44,off);});}

/* ================= estado del ramo ================= */
const DEF={to:'Xime',msg:'Un ramo que no se marchita, para la persona que hace florecer mis días.',from:'Frito'};
let R={flowers:[],to:DEF.to,msg:DEF.msg,from:DEF.from,mood:'Mixto'};
let ENV={},grow=0,selected=null;
const rint=()=>(Math.random()*4294967295>>>0)||1;

const tfP=(f,p)=>{const d=sub(p,[f.x,f.y,f.z]),c=Math.cos(f.r),s=Math.sin(f.r);return add([f.x+(f.dx||0),f.y+(f.dy||0),f.z],[(c*d[0]-s*d[1])*f.s,(s*d[0]+c*d[1])*f.s,d[2]*f.s]);};
const tfD=(f,d)=>{const c=Math.cos(f.r),s=Math.sin(f.r);return nrm([c*d[0]-s*d[1],s*d[0]+c*d[1],d[2]]);};

function buildHead(f){
  PTS=[];HAIR=[];SAMP=[];seed=f.seed;
  const at=T[f.t].b(f,C[f.t][f.c%C[f.t].length][1]);
  f._g&&(gl.deleteBuffer(f._g.pts.b),gl.deleteBuffer(f._g.hair.b));
  f._g={pts:upload(PTS),hair:upload(HAIR),at,samp:SAMP};
  buildStem(f);
}
function buildStem(f){
  PTS=[];HAIR=[];SAMP=[];seed=(f.seed*7+13)>>>0||5;
  for(const a of f._g.at){
    const top=tfP(f,a.p),ax=tfD(f,a.ax),ctrl=[top[0]-ax[0]*.55,top[1]-ax[1]*.55-.35,top[2]-ax[2]*.55],rad=a.r||.03,col=a.col||STEM;
    const cnt=n(rad>.02?3400:1500);
    for(let i=0;i<cnt;i++){const t=rand(),c=bez(top,ctrl,ROOT,t),th=rr(0,TAU),nn=[Math.cos(th),0,Math.sin(th)];
      put(PTS,[c[0]+nn[0]*rad,c[1],c[2]+nn[2]*rad],scale(col,lit(nn,.25,.75)*rr(.8,1.15)));if(i%50===0)SAMP.push(c);}
    if(a.noleaf||rand()>.62&&!a.leaf)continue;
    const o=bez(top,ctrl,ROOT,rr(.3,.55)),sd=o[0]>=0?1:-1;
    if(a.leaf==='paddle')blade({base:o,dir:nrm([sd*.45,1,.15]),len:1,W:.17,p:1,curl:-.05,cup:-.35,count:n(6000),
      color:(u,v)=>{let c=mix([.1,.3,.1],[.3,.52,.2],.3+.5*rand());if(Math.abs(v)<.05)c=mix(c,[.6,.75,.4],.6);return c;}});
    else if(a.leaf==='broad')blade({base:o,dir:nrm([sd*.5,1,.25]),len:rr(.55,.7),W:.12,p:.7,curl:.1,cup:-.5,count:n(3500),
      color:(u,v)=>mix([.2,.4,.22],[.45,.62,.4],.3+.4*rand()+.2*(1-Math.abs(v)))});
    else petalPoints(basis(o,[sd*rr(.3,.8),rr(.6,.9),rr(.2,.4)]),{L:rr(.6,.85),W:.1,az:rr(0,TAU),a0:rr(.9,1.3),a1:rr(.2,.6),a2:rr(0,.5),tw:rr(-.5,.5),bend:rr(-.1,.1),cup:-.45,ruf:.05,fq:9,ph:rr(0,TAU)},'leaf',n(4200),n(80),C.lily[0][1]);
  }
  f._s&&(gl.deleteBuffer(f._s.pts.b),gl.deleteBuffer(f._s.hair.b));
  f._s={pts:upload(PTS),hair:upload(HAIR),samp:SAMP};
}
function moodCol(){const cs=R.flowers.map(f=>mainCol[f.t](C[f.t][f.c%C[f.t].length][1]));if(!cs.length)return[1,.85,.9];
  return cs.reduce((a,c)=>add(a,c,1/cs.length),[0,0,0]);}
function buildEnv(){
  PTS=[];HAIR=[];seed=4242;
  const mc=moodCol(),rib=mix(mc,[1,1,1],.35);
  for(let i=0;i<n(3000);i++){const th=rr(0,TAU),y=rr(-2.25,-2.05),r=.16+.02*Math.sin(th*3),nn=[Math.cos(th),0,Math.sin(th)];
    put(PTS,[ROOT[0]+nn[0]*r,y,ROOT[2]+nn[2]*r],scale(rib,lit(nn,.3,.8)*rr(.85,1.1)));}
  for(let j=0;j<2;j++)for(let i=0;i<n(900);i++){const t=rand(),sd=j?1:-1;put(PTS,jit([ROOT[0]+sd*(.1+t*.35),-2.15-t*.45+.12*Math.sin(t*5),ROOT[2]+.18],.025*(1-t*.5)),scale(rib,rr(.6,1.05)));}
  const all=[];for(const f of R.flowers){for(const p of f._g.samp)all.push(tfP(f,p));for(const p of f._s.samp)all.push(p);}
  const WEB=[],MOTE=[],bins=new Map(),bh=.024,thread=mix(mc,[1,1,1],.6);
  all.forEach((p,i)=>{const k=Math.floor(p[1]/bh);if(!bins.has(k))bins.set(k,[]);bins.get(k).push(i);});
  let made=0,guard=0;
  while(all.length&&made<n(5000)&&guard++<150000){
    const a=all[rand()*all.length|0],row=bins.get(Math.floor(a[1]/bh)+(rand()*3|0)-1);if(!row)continue;
    const b=all[row[rand()*row.length|0]],dx=Math.abs(a[0]-b[0]);if(dx<.25||dx>1.3)continue;
    const z=Math.min(a[2],b[2])-rr(.2,.5),col=scale(thread,rr(.35,.95));put(WEB,[a[0],a[1],z],col);put(WEB,[b[0],b[1],z],col);made++;
  }
  for(let i=0;i<n(700);i++)put(MOTE,[rr(-2.4,2.4),rr(-3,3),rr(-1.2,1.4)],scale(mix(mc,[1,1,1],.4),rr(.5,1)),[0,0,0],rand(),2);
  ENV={pts:upload(PTS,ENV.pts),web:upload(WEB,ENV.web),mote:upload(MOTE,ENV.mote)};
  const d=$('dot'),h=hex(mc);d.style.background=h;d.style.color=h;
}

/* ---- composición aleatoria ---- */
function randomFlowers(){
  seed=rint();
  const types=TYPES.slice().sort(()=>rand()-.5).slice(0,2+(rand()*4|0));
  const cap={lily:3,bird:2,orch:2,calla:3,tulip:4,hyd:2,iris:3,astro:3,tube:3,lace:3,lav:3},used={};
  const N=6+(rand()*5|0),out=[];
  for(let i=0;i<N;i++){
    let t=i<types.length?types[i]:types[rand()*types.length|0];
    if((used[t]||0)>=cap[t])t=types.find(x=>(used[x]||0)<cap[x])||'lace';
    used[t]=(used[t]||0)+1;
    const big=['lily','bird','orch','hyd'].includes(t)?.95:.6;let pos;
    for(let g=0;g<80;g++){
      const xm=T[t].xm,x=i===0?rr(-.25,.25):rr(-xm,xm),yT=1.75-.75*Math.abs(x);
      const y=i===0?rr(-.1,.4):['tube','lav'].includes(t)?rr(-.2,yT):rr(-1.05,yT-.2);
      pos={x,y};if(out.every(o=>Math.hypot(o.x-x,o.y-y)>Math.max(big,o._big)*.9))break;
    }
    out.push({t,c:0,x:pos.x,y:pos.y,z:rr(...T[t].z),s:1,r:0,seed:rint(),note:'',_big:big});
  }
  out.forEach(o=>delete o._big);
  return out;
}
const MOODS=[['Atardecer',25,.5],['Romance',335,.5],['Provenza',270,.4],['Mar',220,.4],['Trópico',48,.6],['Luna',-1,0],['Mixto',null,0]];
function hsv(c){const mx=Math.max(...c),mn=Math.min(...c),d=mx-mn;let h=0;if(d){if(mx===c[0])h=((c[1]-c[2])/d+6)%6;else if(mx===c[1])h=(c[2]-c[0])/d+2;else h=(c[0]-c[1])/d+4;}return[h*60,mx?d/mx:0];}
function recolor(list){
  const m=MOODS[Math.random()*MOODS.length|0];
  for(const f of list){
    const opts=C[f.t].map(([nm,p],i)=>{const[h,s]=hsv(mainCol[f.t](p));let w;
      if(m[1]===null)w=1;else if(m[1]<0)w=Math.pow(1-s,3)+.03;else{const dh=Math.min(Math.abs(h-m[1]),360-Math.abs(h-m[1]));w=Math.exp(-((dh/45)**2))*(s>.25?1:.3)+.04;}
      return[i,w];});
    const tot=opts.reduce((a,o)=>a+o[1],0);let r=Math.random()*tot;f.c=opts.find(o=>(r-=o[1])<=0)?.[0]??0;
  }
  return m[0];
}

/* ---- guardar / cargar ---- */
const clean=()=>({to:R.to,msg:R.msg,from:R.from,mood:R.mood,flowers:R.flowers.map(f=>({t:f.t,c:f.c,x:+f.x.toFixed(3),y:+f.y.toFixed(3),z:+f.z.toFixed(3),s:+f.s.toFixed(2),r:+f.r.toFixed(2),seed:f.seed,note:f.note||''}))});
function save(){try{localStorage.setItem(KEY(),JSON.stringify(clean()));}catch(e){}}
function load(obj){
  for(const f of R.flowers){[f._g,f._s].forEach(g=>g&&(gl.deleteBuffer(g.pts.b),gl.deleteBuffer(g.hair.b)));}
  R={to:obj.to??DEF.to,msg:obj.msg??DEF.msg,from:obj.from??DEF.from,mood:obj.mood||'Mixto',flowers:(obj.flowers||[]).filter(f=>T[f.t]).map(f=>({t:f.t,c:f.c|0,x:+f.x||0,y:+f.y||0,z:+f.z||0,s:+f.s||1,r:+f.r||0,seed:f.seed>>>0||rint(),note:String(f.note||'')}))};
  R.flowers.forEach(buildHead);buildEnv();refreshText();grow=0;cardSeen=false;
}
function refreshText(){$('ttl').textContent=R.to?'Para '+R.to:'Ramo de puntos';$('mood').textContent=R.mood||'Colores';$('sendBtn').textContent='Enviar';$('sendBtn').setAttribute('aria-label','Enviar a '+(R.to||'ella'));}

/* ================= vista e interacción ================= */
let DPR=1;
function resize(){DPR=Math.min(devicePixelRatio||1,2);cv.width=innerWidth*DPR;cv.height=innerHeight*DPR;gl.viewport(0,0,cv.width,cv.height);}
addEventListener('resize',resize);resize();
const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
let paused=false,t=0,last=performance.now(),editing=false,RM=[1,0,0,0,1,0,0,0,1];
const view={yaw:0,pitch:0,ty:0,tp:0,sway:1};
const Fsc=()=>Math.min(2.05,6*(cv.width/cv.height)/1.75);
function project(p){const q=[RM[0]*p[0]+RM[3]*p[1]+RM[6]*p[2],RM[1]*p[0]+RM[4]*p[1]+RM[7]*p[2],RM[2]*p[0]+RM[5]*p[1]+RM[8]*p[2]],w=6-q[2],asp=innerWidth/innerHeight,F=Fsc();
  return{x:(q[0]*F/asp/w+1)/2*innerWidth,y:(1-(q[1]+.35)*F/w)/2*innerHeight,w};}
function unproject(sx,sy,z){const asp=innerWidth/innerHeight,F=Fsc(),w=6-z;return[(sx/innerWidth*2-1)*asp*w/F,(1-sy/innerHeight*2)*w/F-.35];}
function pick(sx,sy){let best=null,bd=1e9;
  for(const f of R.flowers){const p=project([f.x+(f.dx||0),f.y+(f.dy||0),f.z]),rad=.42*f.s*Fsc()/p.w*innerHeight/2,d=Math.hypot(p.x-sx,p.y-sy);if(d<rad&&d-rad*.2*f.z<bd){bd=d;best=f;}}
  return best;}

let drag=null,pulse=0,hit=[0,0,99],cardSeen=false,addType='lily',addColor=0;
cv.addEventListener('pointerdown',e=>{
  cv.setPointerCapture(e.pointerId);hideBub();$('sheet').classList.add('hide');
  const f=editing?pick(e.clientX,e.clientY):null;
  if(f){select(f);drag={x:e.clientX,y:e.clientY,f,moved:0};}
  else drag={x:e.clientX,y:e.clientY,y0:view.ty,p0:view.tp,moved:0};
});
cv.addEventListener('pointermove',e=>{
  if(!drag){if(!editing&&e.pointerType==='mouse'){view.ty=(e.clientX/innerWidth*2-1)*.3;view.tp=(e.clientY/innerHeight*2-1)*.16;}return;}
  const dx=e.clientX-drag.x,dy=e.clientY-drag.y;drag.moved=Math.max(drag.moved,Math.hypot(dx,dy));
  if(drag.f){if(drag.moved<4)return;const f=drag.f,a=unproject(drag.x,drag.y,f.z),b=unproject(e.clientX,e.clientY,f.z);
    f.dx=clamp(f.x+b[0]-a[0],-1.4,1.4)-f.x;f.dy=clamp(f.y+b[1]-a[1],-1.6,2.3)-f.y;buildStem(f);}
  else if(!editing){view.ty=clamp(drag.y0+dx/innerWidth*2.4,-1,1);view.tp=clamp(drag.p0+dy/innerHeight*1.4,-.5,.5);}
});
cv.addEventListener('pointerup',e=>{
  const d=drag;drag=null;if(!d)return;
  if(d.f){const f=d.f;if(f.dx||f.dy){f.x+=f.dx||0;f.y+=f.dy||0;f.dx=f.dy=0;buildHead(f);buildEnv();save();}return;}
  if(d.moved>=8)return;
  if(editing){
    if(selected){select(null);return;}
    const z=lerp(...T[addType].z,.5),[x,y]=unproject(e.clientX,e.clientY,z);
    const f={t:addType,c:addColor,x:clamp(x,-1.4,1.4),y:clamp(y,-1.6,2.3),z,s:1,r:0,seed:rint(),note:''};
    R.flowers.push(f);buildHead(f);buildEnv();select(f);save();hit=[f.x,f.y,f.z];pulse=.6;
  }else{
    const f=pick(e.clientX,e.clientY);
    if(f){hit=[f.x,f.y,f.z+.2];pulse=1;showBub(f);}
    else{const[x,y]=unproject(e.clientX,e.clientY,.3);hit=[x,y,.3];pulse=1;}
  }
});

/* ---- burbuja de nota ---- */
let bubF=null,bubT=0;
function showBub(f){const b=$('bub');b.innerHTML='';const h=document.createElement('b');h.textContent=T[f.t].name;b.append(h,document.createTextNode(f.note||T[f.t].mean.split(' · ')[1]));
  b.classList.remove('hide');bubF=f;bubT=4;placeBub();}
function placeBub(){if(!bubF)return;const p=project([bubF.x,bubF.y+.25*bubF.s,bubF.z]),b=$('bub');b.style.left=clamp(p.x,120,innerWidth-120)+'px';b.style.top=Math.max(90,p.y)+'px';}
function hideBub(){bubF=null;$('bub').classList.add('hide');}

/* ---- tarjeta ---- */
function openCard(){$('cTo').textContent=R.to?'Para '+R.to:'';$('cMsg').textContent=R.msg;$('cFrom').textContent=R.from?'— '+R.from:'';$('card').classList.remove('hide');cardSeen=true;$('envBtn').classList.add('hide');}
$('envBtn').onclick=openCard;$('cClose').onclick=()=>$('card').classList.add('hide');
$('card').addEventListener('click',e=>{if(e.target.id==='card')$('card').classList.add('hide');});

/* ---- diálogo ---- */
let dlgSave=null;
function dialog(title,fields,onSave){
  $('dlgT').textContent=title;const body=$('dlgBody');body.innerHTML='';
  fields.forEach(([id,label,val,area])=>{const l=document.createElement('label');l.textContent=label;const i=document.createElement(area?'textarea':'input');i.id='f_'+id;i.value=val;if(!area)i.maxLength=60;else i.maxLength=600;l.append(i);body.append(l);});
  dlgSave=onSave;$('dlg').classList.remove('hide');setTimeout(()=>body.querySelector('input,textarea')?.focus(),50);
}
$('dlgForm').addEventListener('submit',e=>{e.preventDefault();const v={};$('dlgBody').querySelectorAll('input,textarea').forEach(i=>v[i.id.slice(2)]=i.value);$('dlg').classList.add('hide');dlgSave&&dlgSave(v);});
$('dlgNo').onclick=()=>$('dlg').classList.add('hide');
function toast(m){const t=$('toast');t.textContent=m;t.classList.remove('hide');clearTimeout(toast.h);toast.h=setTimeout(()=>t.classList.add('hide'),1800);}

/* ---- barra de vista ---- */
$('newBtn').onclick=()=>{const fl=randomFlowers(),m=recolor(fl);load({to:R.to,msg:R.msg,from:R.from,mood:m,flowers:fl});save();};
$('colBtn').onclick=()=>{R.mood=recolor(R.flowers);R.flowers.forEach(buildHead);buildEnv();refreshText();save();};
$('moreBtn').onclick=()=>{const s=$('sheet');s.classList.toggle('hide');$('moreBtn').setAttribute('aria-expanded',!s.classList.contains('hide'));};
$('msgBtn').onclick=()=>{$('sheet').classList.add('hide');dialog('Tu mensaje',[['to','Para',R.to],['msg','Mensaje',R.msg,1],['from','De',R.from]],v=>{R.to=v.to.trim();R.msg=v.msg.trim();R.from=v.from.trim();refreshText();save();openCard();});};
$('pauseBtn').onclick=()=>{paused=!paused;$('pauseBtn').textContent=paused?'Seguir movimiento':'Pausar movimiento';$('sheet').classList.add('hide');};
$('copyBtn').onclick=async()=>{$('sheet').classList.add('hide');const code='RAMO:'+btoa(unescape(encodeURIComponent(JSON.stringify(clean()))));
  try{await navigator.clipboard.writeText(code);toast('Código copiado');}catch(e){dialog('Copia este código',[['code','Código del ramo',code,1]],()=>{});}};
$('pasteBtn').onclick=()=>{$('sheet').classList.add('hide');dialog('Abrir un código',[['code','Pega aquí el código del ramo','',1]],v=>{
  try{const s=v.code.trim().replace(/^RAMO:/,'');load(JSON.parse(decodeURIComponent(escape(atob(s)))));save();toast('Ramo abierto');}catch(e){toast('Ese código no se pudo leer');}});};
$('clearBtn').onclick=()=>{$('sheet').classList.add('hide');load({to:R.to,msg:R.msg,from:R.from,flowers:[]});save();setEdit(true);};

/* ---- modo acomodar ---- */
function setEdit(on){
  editing=on;select(null);hideBub();
  ['viewBar','envBtn','sendBtn'].forEach(id=>$(id).classList.toggle('hide',on||(id==='envBtn'&&cardSeen)));
  ['tray','doneBtn'].forEach(id=>$(id).classList.toggle('hide',!on));
  $('sheet').classList.add('hide');
  $('hint').textContent=on?'Toca para poner · arrastra para mover':'Arrastra para girar · toca una flor';
  cv.style.cursor=on?'crosshair':'grab';
  if(on){view.ty=0;view.tp=0;renderTypes();renderSw();}else save();
}
$('editBtn').onclick=()=>setEdit(true);$('doneBtn').onclick=()=>setEdit(false);
function renderTypes(){const r=$('types');r.innerHTML='';
  TYPES.forEach(k=>{const b=document.createElement('button');b.type='button';b.className='chip';const cur=selected?selected.t:addType;b.setAttribute('aria-pressed',k===cur);
    const d=document.createElement('span');d.className='dot';const c=hex(mainCol[k](C[k][(k===cur?(selected?selected.c:addColor):0)%C[k].length][1]));d.style.background=c;d.style.color=c;
    b.append(d,document.createTextNode(T[k].name));b.onclick=()=>{if(selected)select(null);addType=k;addColor=0;renderTypes();renderSw();};r.append(b);});}
function renderSw(){const r=$('swatches');r.innerHTML='';const k=selected?selected.t:addType,cur=selected?selected.c:addColor;
  C[k].forEach(([nm,p],i)=>{const b=document.createElement('button');b.type='button';b.className='sw';b.style.background=hex(mainCol[k](p));b.setAttribute('aria-label',nm);b.title=nm;b.setAttribute('aria-pressed',i===cur);
    b.onclick=()=>{if(selected){selected.c=i;buildHead(selected);buildEnv();save();}else addColor=i;renderSw();renderTypes();};r.append(b);});}
function select(f){
  selected=f;$('tools').classList.toggle('hide',!f);
  $('tip').textContent=f?T[f.t].name+' · arrástrala o cambia su color':R.flowers.length?'Elige una flor y toca un espacio para ponerla':'Tu ramo está vacío · elige una flor y toca para ponerla';
  if(editing){renderTypes();renderSw();}
}
const edit=fn=>()=>{if(!selected)return;fn(selected);buildStem(selected);buildEnv();save();};
$('tSmall').onclick=edit(f=>f.s=clamp(f.s-.1,.5,1.6));$('tBig').onclick=edit(f=>f.s=clamp(f.s+.1,.5,1.6));
$('tL').onclick=edit(f=>f.r=clamp(f.r+.12,-.8,.8));$('tR').onclick=edit(f=>f.r=clamp(f.r-.12,-.8,.8));
$('tFront').onclick=()=>{if(!selected)return;selected.z=clamp(selected.z+.25,-.6,.7);buildHead(selected);buildEnv();save();};
$('tDel').onclick=()=>{const f=selected;if(!f)return;[f._g,f._s].forEach(g=>{gl.deleteBuffer(g.pts.b);gl.deleteBuffer(g.hair.b);});R.flowers=R.flowers.filter(x=>x!==f);select(null);buildEnv();save();};
$('tNote').onclick=()=>{const f=selected;if(!f)return;dialog('Nota en '+T[f.t].name.toLowerCase(),[['note','Lo que dirá al tocarla (si la dejas vacía, sale su significado)',f.note,1]],v=>{f.note=v.note.trim();save();});};
addEventListener('keydown',e=>{if(e.target.matches('input,textarea'))return;
  if(e.key===' '&&!editing){paused=!paused;e.preventDefault();}
  if(editing&&selected&&(e.key==='Delete'||e.key==='Backspace'))$('tDel').click();
  if(e.key==='Escape'){$('dlg').classList.add('hide');$('card').classList.add('hide');}});

/* ================= arranque ================= */
let shotCb=null;
let saved=null;try{saved=JSON.parse(localStorage.getItem(KEY())||'null');}catch(e){}
if(saved&&saved.flowers)load(saved);
else{
  const pre=[['lily',0,-.05,.25,.2],['orch',2,-.7,.85,.15],['bird',0,.8,-.35,.1],['calla',0,.55,.95,-.05],['tulip',1,-.75,-.45,.1],['hyd',1,.2,-.95,0],
    ['iris',0,-.35,1.35,-.1],['astro',0,.85,.45,.15],['lav',0,-1.05,.6,-.3],['tube',0,.95,1.3,-.35],['lace',0,-.95,-1.05,-.1]];
  load({...DEF,mood:'Mixto',flowers:pre.map(([t,c,x,y,z])=>({t,c,x,y,z,s:1,r:0,seed:rint(),note:''}))});save();
}

function loop(now){
  const dt=Math.min(.05,(now-last)/1000);last=now;
  if(!paused&&!reduce)t+=dt;
  grow=Math.min(1,grow+dt/(reduce?.01:2.6));
  if(grow>=1&&!cardSeen&&!editing)$('envBtn').classList.remove('hide');
  pulse*=Math.pow(.18,dt);
  if(bubF){bubT-=dt;placeBub();if(bubT<=0)hideBub();}
  view.sway+=((editing?0:1)-view.sway)*.05;
  view.yaw+=(view.ty-view.yaw)*.08;view.pitch+=(view.tp-view.pitch)*.08;
  const ay=Math.sin(t*.22)*.1*view.sway+view.yaw,ax=Math.sin(t*.16+1)*.04*view.sway+view.pitch;
  const cy=Math.cos(ay),sy=Math.sin(ay),cx=Math.cos(ax),sx=Math.sin(ax);
  RM=[cy,sx*sy,-cx*sy,0,cx,sx,sy,-sx*cy,cx*cy];
  gl.clearColor(0,0,0,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
  gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);
  gl.uniformMatrix3fv(U.uR,false,RM);
  gl.uniform1f(U.uT,t);gl.uniform1f(U.uAsp,cv.width/cv.height);gl.uniform1f(U.uF,Fsc());
  gl.uniform1f(U.uSz,Math.max(1.6,Math.min(cv.height,cv.width*1.2)/900*2.5));
  gl.uniform1f(U.uLen,1+.45*Math.sin(t*.55));gl.uniform1f(U.uPulse,pulse);gl.uniform3fv(U.uHit,hit);gl.uniform1f(U.uGrow,grow);
  const ident=()=>{gl.uniform3fv(U.uPiv,[0,0,0]);gl.uniform3fv(U.uOff,[0,0,0]);gl.uniform1f(U.uScl,1);gl.uniform1f(U.uTilt,0);gl.uniform1f(U.uHi,1);};
  const fu=f=>{gl.uniform3fv(U.uPiv,[f.x,f.y,f.z]);gl.uniform3fv(U.uOff,[f.dx||0,f.dy||0,0]);gl.uniform1f(U.uScl,f.s);gl.uniform1f(U.uTilt,f.r);
    gl.uniform1f(U.uHi,f===selected?1.25+.2*Math.sin(now/180):1);};
  gl.disable(gl.BLEND);gl.depthMask(true);gl.uniform1f(U.uA,1);gl.uniform1f(U.uBias,0);
  ident();bind(ENV.pts);gl.drawArrays(gl.POINTS,0,ENV.pts.n);
  for(const f of R.flowers){bind(f._s.pts);gl.drawArrays(gl.POINTS,0,f._s.pts.n);}
  for(const f of R.flowers){fu(f);bind(f._g.pts);gl.drawArrays(gl.POINTS,0,f._g.pts.n);}
  gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(false);
  ident();gl.uniform1f(U.uA,.15);bind(ENV.web);gl.drawArrays(gl.LINES,0,ENV.web.n);
  gl.uniform1f(U.uA,.7);gl.uniform1f(U.uBias,.004);
  for(const f of R.flowers)if(f._s.hair.n){bind(f._s.hair);gl.drawArrays(gl.LINES,0,f._s.hair.n);}
  for(const f of R.flowers)if(f._g.hair.n){fu(f);bind(f._g.hair);gl.drawArrays(gl.LINES,0,f._g.hair.n);}
  ident();gl.blendFunc(gl.SRC_ALPHA,gl.ONE);gl.uniform1f(U.uA,.8);gl.uniform1f(U.uBias,0);bind(ENV.mote);gl.drawArrays(gl.POINTS,0,ENV.mote.n);
  if(shotCb){const cb=shotCb;shotCb=null;cb();}
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);

/* ================= foto del ramo (para historial y widget) ================= */
function shot(){return new Promise(res=>{
  const sel=selected;selected=null;grow=1;pulse=0;hideBub();
  shotCb=()=>{
    const F=Fsc(),k=cv.height/innerHeight;
    const yTop=(1-(2.35+.35)*F/6)/2*innerHeight,yBot=(1-(-2.6+.35)*F/6)/2*innerHeight,h=yBot-yTop,w=h*.75,x0=innerWidth/2-w/2;
    const mk=(W,H,q)=>{const c=document.createElement('canvas');c.width=W;c.height=H;const g=c.getContext('2d');g.fillStyle='#000';g.fillRect(0,0,W,H);
      const sc=H/(h*k);g.drawImage(cv,0,0,cv.width,cv.height,-x0*k*sc,-yTop*k*sc,cv.width*sc,cv.height*sc);return c.toDataURL('image/jpeg',q);};
    const out={big:mk(600,800,.8),small:mk(180,240,.7)};selected=sel;res(out);
  };
});}

/* ================= nube: Firebase + avisos ================= */
const CFG=window.FIREBASE_CONFIG,PUSH_URL=window.PUSH_URL,PUSH_KEY=window.PUSH_PUBLIC,PUSH_TOK=window.PUSH_TOKEN;
let db=null,uid=null,latestUnsub=null;
const isIOS=/iPhone|iPad|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
const standalone=()=>(window.matchMedia&&matchMedia('(display-mode: standalone)').matches)||navigator.standalone===true;
const pushOK=()=>!!PUSH_URL&&'serviceWorker' in navigator&&'PushManager' in window&&'Notification' in window;
const unb64u=s=>{s=s.replace(/-/g,'+').replace(/_/g,'/');while(s.length%4)s+='=';const b=atob(s),u=new Uint8Array(b.length);for(let i=0;i<b.length;i++)u[i]=b.charCodeAt(i);return u;};
const fecha=ms=>new Date(ms).toLocaleDateString('es-MX',{day:'numeric',month:'short'})+' · '+new Date(ms).toLocaleTimeString('es-MX',{hour:'numeric',minute:'2-digit'});

if('serviceWorker' in navigator&&location.protocol.startsWith('http'))navigator.serviceWorker.register('sw.js').catch(()=>{});

if(CFG&&window.firebase){
  try{
    firebase.initializeApp(CFG);
    firebase.auth().onAuthStateChanged(u=>{if(!u)return;uid=u.uid;db=firebase.firestore();cloudReady();});
    firebase.auth().signInAnonymously().catch(()=>{});
  }catch(e){console.error(e);}
}

function cloudReady(){
  pushTouch();
  if(latestUnsub)latestUnsub();
  latestUnsub=db.doc('ramo_xime/latest').onSnapshot(snap=>{
    if(!snap.exists)return;const d=snap.data()||{};
    if(ROLE==='xime'){
      let seen=0;try{seen=+(localStorage.getItem('ramo-seen')||0);}catch(e){}
      let mine=null;try{mine=JSON.parse(localStorage.getItem('ramo-recv')||'null');}catch(e){}
      if((d.created||0)>seen||!mine){
        try{const obj=JSON.parse(d.__j);load(obj);save();localStorage.setItem('ramo-seen',String(d.created||0));
          if((d.created||0)>seen&&seen)toast('Te llegó un ramo nuevo');}catch(e){}
      }
    }else{
      let ls=0;try{ls=+(localStorage.getItem('ramo-lovedSeen')||0);}catch(e){}
      if((d.lovedAt||0)>ls){try{localStorage.setItem('ramo-lovedSeen',String(d.lovedAt));}catch(e){}if(ls)toast('A '+(R.to||'ella')+' le encantó tu ramo');}
    }
  },()=>{});
}

/* ---- avisos ---- */
async function pushSave(sub){if(!db||!uid||!sub)return;await db.doc('ramo_push/'+uid).set({role:ROLE||'frito',sub:JSON.stringify(sub),at:Date.now()});}
function pushPaint(){
  const b=$('pushBtn'),nt=$('pushNote');
  const who=ROLE==='xime'?'cuando Frito te mande un ramo':'cuando a '+(R.to||'ella')+' le encante tu ramo';
  if(!PUSH_URL){b.classList.add('hide');nt.textContent='';return;}
  if(isIOS&&!standalone()){b.classList.add('hide');nt.textContent='Para recibir avisos, abre Florecida desde el ícono de tu pantalla de inicio (Safari → Compartir → Agregar a pantalla de inicio).';return;}
  if(!pushOK()){b.classList.add('hide');nt.textContent='Este cel no permite avisos de apps web (en iPhone se necesita iOS 16.4 o más nuevo).';return;}
  const p=Notification.permission,on=p==='granted'&&localStorage.getItem('ramo-push')==='on';
  b.classList.toggle('hide',on);
  nt.textContent=p==='denied'?'Bloqueaste los avisos. Actívalos en Ajustes → Notificaciones → Florecida.':on?'Avisos activados: te llega una notificación '+who+'.':'Te avisamos '+who+', aunque tengas la app cerrada.';
}
async function pushEnable(){
  try{
    const p=await Notification.requestPermission();if(p!=='granted'){pushPaint();return;}
    const reg=await navigator.serviceWorker.ready;let sub=await reg.pushManager.getSubscription();
    if(!sub)sub=await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:unb64u(PUSH_KEY)});
    await pushSave(sub);localStorage.setItem('ramo-push','on');toast('Avisos activados');
  }catch(e){console.error(e);toast('No se pudieron activar los avisos');}
  pushPaint();
}
async function pushTouch(){
  pushPaint();if(!pushOK()||Notification.permission!=='granted')return;
  try{const reg=await navigator.serviceWorker.ready,sub=await reg.pushManager.getSubscription();if(sub){await pushSave(sub);localStorage.setItem('ramo-push','on');}else localStorage.removeItem('ramo-push');}catch(e){}
  pushPaint();
}
async function notify(role,msg){
  if(!PUSH_URL||!db)return;
  try{
    const qs=await db.collection('ramo_push').get(),subs=[],ids=[],old=Date.now()-90*86400000;
    qs.docs.forEach(d=>{const v=d.data()||{};if(d.id===uid||v.role!==role||(v.at||0)<old)return;try{subs.push(JSON.parse(v.sub));ids.push(d.id);}catch(e){}});
    if(!subs.length)return false;
    const r=await fetch(PUSH_URL,{method:'POST',headers:{'Content-Type':'text/plain'},body:JSON.stringify(Object.assign({token:PUSH_TOK,subs,url:'./'},msg))});
    const j=await r.json().catch(()=>({}));
    (j.status||[]).forEach((st,i)=>{if(st===404||st===410)db.doc('ramo_push/'+ids[i]).delete().catch(()=>{});});
    return true;
  }catch(e){return false;}
}
$('pushBtn').onclick=()=>{$('sheet').classList.add('hide');pushEnable();};

/* ---- enviar ramo (Frito) ---- */
let sending=false;
$('sendBtn').onclick=async()=>{
  if(sending)return;
  if(!R.flowers.length){toast('Pon al menos una flor');return;}
  if(!db){toast('Sin conexión: conéctate a internet para enviar');return;}
  sending=true;const b=$('sendBtn'),lbl=b.textContent;b.textContent='Enviando…';
  try{
    const data=clean(),created=Date.now();data.sentAt=created;
    const img=await shot(),j=JSON.stringify(data);
    await db.doc('ramo_xime/latest').set({__j:j,created,img:img.big});
    await db.collection('ramo_hist').add({__j:j,created,img:img.small});
    const ok=await notify('xime',{title:'Frito te mandó un ramo',body:(R.msg||'Ábrelo para verlo').slice(0,120),tag:'ramo-'+created});
    toast(ok?'Ramo enviado · le llegó aviso':'Ramo enviado');hit=[0,0,0];pulse=1.2;
  }catch(e){console.error(e);toast('No se pudo enviar, intenta otra vez');}
  b.textContent=lbl;sending=false;
};

/* ---- me encantó (Xime) ---- */
$('loveBtn').onclick=async()=>{
  hit=[0,0,.3];pulse=1.6;
  let last=0;try{last=+(localStorage.getItem('ramo-love')||0);}catch(e){}
  if(Date.now()-last<10*60000){toast('Frito ya sabe que te encantó');return;}
  if(!db){toast('Sin conexión por ahora');return;}
  try{localStorage.setItem('ramo-love',String(Date.now()));
    await db.doc('ramo_xime/latest').set({lovedAt:Date.now()},{merge:true});
    await notify('frito',{title:'A Xime le encantó tu ramo',body:'Abrió tu ramo y le dio “me encantó”.',tag:'love'});
    toast('Le avisamos a Frito');
  }catch(e){toast('No se pudo avisar, intenta otra vez');}
};

/* ---- historial ---- */
async function openHist(){
  $('sheet').classList.add('hide');
  $('histT').textContent=ROLE==='xime'?'Tus ramos':'Ramos enviados';
  const g=$('histGrid');g.innerHTML='<p class="empty">Cargando…</p>';$('hist').classList.remove('hide');
  if(!db){g.innerHTML='<p class="empty">Necesitas internet para ver los ramos anteriores.</p>';return;}
  try{
    const qs=await db.collection('ramo_hist').orderBy('created','desc').limit(40).get();
    g.innerHTML='';
    if(qs.empty){g.innerHTML='<p class="empty">Todavía no hay ramos enviados.</p>';return;}
    qs.docs.forEach(d=>{const v=d.data()||{},b=document.createElement('button');b.type='button';
      const im=document.createElement('img');im.alt='';if(typeof v.img==='string'&&v.img.startsWith('data:image/'))im.src=v.img;
      b.append(im,document.createTextNode(fecha(v.created||0)));
      b.onclick=()=>{try{load(JSON.parse(v.__j));if(ROLE!=='xime')save();$('hist').classList.add('hide');}catch(e){toast('No se pudo abrir');}};
      g.append(b);});
  }catch(e){g.innerHTML='<p class="empty">No se pudieron cargar. Revisa tu internet.</p>';}
}
$('histBtn').onclick=openHist;$('histBtn2').onclick=openHist;$('histClose').onclick=()=>$('hist').classList.add('hide');
if(ROLE==='xime')$('histBtn').textContent='Tus ramos';

/* ---- quién eres ---- */
function askRole(){$('role').classList.remove('hide');}
$('role').querySelectorAll('[data-role]').forEach(b=>b.onclick=()=>{
  const r=b.dataset.role;try{localStorage.setItem('ramo-role',r);}catch(e){}
  if(r!==ROLE){location.reload();}else $('role').classList.add('hide');
});
$('roleBtn').onclick=()=>{$('sheet').classList.add('hide');askRole();};
if(!ROLE)askRole();
if(ROLE==='xime')$('hint').textContent='Toca una flor · arrastra para girar';
pushPaint();

}
