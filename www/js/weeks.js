/* ProVia - weeks.js */
"use strict";
/* ================= Graphiques + Pager mois ================= */
/* Pager horizontal persistant : 3 panneaux (mois précédent / actif / suivant) restent montés
   dans #monthTrack. Le mois suivant est construit et rempli hors écran avant le glissement,
   puis la piste translate3d() glisse (boutons, clavier, swipe). Aucun remplacement innerHTML
   du calendrier actif, aucune frame vide, aucune reconstruction pendant le geste. */
const viewport=$("monthViewport");
const track=document.createElement("div");track.id="monthTrack";viewport.appendChild(track);
let activePane=null,trans=null,drag=null,cancelAnim=null;
const panes=new Map();
const EASE="cubic-bezier(.22,1,.36,1)";let TRANS_MS=520;
const mkey=(y,m)=>y+"-"+m;
const paneW=()=>viewport.clientWidth||1;
function scale(){let M=Math.ceil(S.goal);const step=M<=8?1:Math.ceil(M/6);M=step*Math.ceil(M/step);return{M,step,n:M/step}}
function positionTabInd(p){
  const b=p.tabBtns&&p.tabBtns[p.cw],ind=p.tabInd;
  if(!b||!ind||!b.offsetWidth)return;
  ind.style.width=b.offsetWidth+"px";
  ind.style.setProperty("--tx",b.offsetLeft+"px");
}
function setTabs(p,i){
  if(p.tabBtns)p.tabBtns.forEach((b,j)=>b.classList.toggle("on",j===i));
  positionTabInd(p);
  if(p.tabs&&p.tabInd)dragSeg(p.tabs);
}
/* Effet de carte à l'index fractionnaire du défilement horizontal : la carte sortante
   glisse, rétrécit et s'efface légèrement ; l'entrante prend sa place. Transform + opacity uniquement. */
function updateWeekCards(p){
  if(!p||!p.el.isConnected)return;
  const w=p.weeksEl,cards=p.weekCards;
  if(!w||!cards||!cards.length||!w.clientWidth)return;
  const reduce=prefersReduced();
  const frac=Math.max(0,Math.min(cards.length-1,w.scrollLeft/(w.clientWidth+12)));
  for(let j=0;j<cards.length;j++){
    const c=cards[j],d=j-frac,ad=Math.abs(d);
    if(reduce||ad<0.0015||ad>=0.999){
      if(c._wkAnim){c._wkAnim=false;c.style.transform="";c.style.opacity=""}
      continue;
    }
    const t=Math.min(1,ad);
    const s=1-t*.055,o=1-t*.35,tx=Math.max(-1,Math.min(1,d))*18;
    if(!c._wkAnim)c._wkAnim=true;
    c.style.transform="translate3d("+tx.toFixed(2)+"px,0,0) scale("+s.toFixed(4)+")";
    c.style.opacity=o.toFixed(3);
  }
}
function showWeek(p,i){
  if(p.cw===i&&p.suppressScrollUntil&&Date.now()<p.suppressScrollUntil)return;
  p.cw=i;setTabs(p,i);p.suppressScrollUntil=Date.now()+950;
  animWeek(p,i);
  const x=i*(p.weeksEl.clientWidth+12);
  try{p.weeksEl.scrollTo({left:x,behavior:prefersReduced()?"auto":"smooth"})}catch(e){p.weeksEl.scrollLeft=x}
  requestAnimationFrame(()=>updateWeekCards(p));
}
function animWeek(p,i){
  const cols=p.dayBars.slice(i*7,i*7+7);
  cols.forEach((c,j)=>{const e=c.querySelector("i");e.style.transitionDelay=(j*90)+"ms";c.classList.add("rst")});
  void p.weeksEl.offsetWidth; // un seul reflow avant de lancer les transitions transform (GPU)
  requestAnimationFrame(()=>{
    cols.forEach(c=>c.classList.remove("rst"));
    updatePane(p);
    setTimeout(()=>cols.forEach(c=>{const e=c.querySelector("i");e.style.transitionDelay="0ms"}),1700);
  });
}
function buildPaneDOM(y,m){
  const el=document.createElement("div");el.className="month-pane";
  el.innerHTML=`
    <div class="card mstats">
      <div class="stats">
        <div><strong class="s1">-</strong><span>Jour du mois</span></div>
        <div><strong class="s2">-</strong><span>Jours restants</span></div>
        <div><strong class="s3">-</strong><span>Moyenne / jour</span></div>
      </div>
    </div>
    <div class="nav">
      <button class="mprev" type="button" aria-label="Mois précédent">${svg("left",20)}</button>
      <span class="mname"></span>
      <button class="mnext" type="button" aria-label="Mois suivant">${svg("right",20)}</button>
    </div>
    <div class="today-wrap"><button class="today" type="button">Revenir à aujourd'hui</button></div>
    <div class="tabs"></div>
    <div class="weeks"></div>
    <div class="bilan"></div>
    <div class="foot">Tout est enregistré sur cet appareil. Le chrono continue même app fermée et se coupe automatiquement à minuit.<br>Glisse horizontalement pour changer de mois.</div>`;
  const p={el,y,m,cw:0,weeks:[],dayBars:[],wkBars:[],notes:[],weekCards:[],tabBtns:[],tabInd:null,SC:null,MAXMS:1,animT:0,suppressScrollUntil:0,
    s1:el.querySelector(".s1"),s2:el.querySelector(".s2"),s3:el.querySelector(".s3"),
    mname:el.querySelector(".mname"),today:el.querySelector(".today"),tabs:el.querySelector(".tabs"),
    weeksEl:el.querySelector(".weeks"),bilan:el.querySelector(".bilan")};
  el.querySelector(".mprev").onclick=()=>navigate(-1);
  el.querySelector(".mnext").onclick=()=>navigate(1);
  p.today.onclick=goToday;
  p.weeksEl.addEventListener("scroll",()=>{
    const w=p.weeksEl;if(!w.clientWidth||!p.el.isConnected)return;
    updateWeekCards(p);
    if(p.suppressScrollUntil&&Date.now()<p.suppressScrollUntil)return;
    const i=Math.round(w.scrollLeft/(w.clientWidth+12));
    if(i!==p.cw&&i>=0&&i<p.weeks.length){p.cw=i;setTabs(p,i);animWeek(p,i)}
  },{passive:true});
  buildPane(p);
  if(window.IntersectionObserver&&!prefersReduced()){ // le bilan du mois s'anime quand il apparaît
    p.bilan.classList.add("wait");
    new IntersectionObserver(([e])=>{
      if(e.intersectionRatio>=.35){p.wkBars.forEach(c=>{const i=c.querySelector("i");i.style.transitionDelay=i.dataset.d*3+"ms"});p.bilan.classList.remove("wait")}
      else if(!e.isIntersecting)p.bilan.classList.add("wait");
    },{threshold:[0,.35]}).observe(p.bilan);
  }
  return p;
}
function getPane(y,m){
  const k=mkey(y,m);let p=panes.get(k);
  if(p)return p;
  p=buildPaneDOM(y,m);
  panes.set(k,p);
  updatePane(p);
  return p;
}
function buildPane(p){
  const y=p.y,m=p.m,SC=scale();p.SC=SC;p.MAXMS=SC.M*36e5;
  p.mname.textContent=MONTHS[m]+" "+y;
  const last=new Date(y,m+1,0).getDate(),off=(new Date(y,m,1).getDay()+6)%7;
  const weeks=[];let w=[];for(let i=0;i<off;i++)w.push(null);
  for(let d=1;d<=last;d++){w.push(d);if(w.length===7){weeks.push(w);w=[]}}
  if(w.length){while(w.length<7)w.push(null);weeks.push(w)}
  p.weeks=weeks;
  const axis=Array.from({length:SC.n},(_,k)=>`<span>${SC.step*(k+1)} h</span>`).join("");
  const gl=`<u class="gl" style="bottom:${Math.min(100,GOAL/p.MAXMS*100)}%"></u>`;
  const col=lbl=>`<div class="col"><div class="val"></div><div class="plot">${gl}<i></i></div><div class="day">${lbl}</div></div>`;
  // L'enveloppe .week-slot porte le snap (géométrie stable) ; seule la carte intérieure est transformée/atténuée.
  p.weeksEl.innerHTML=weeks.map((wk,i)=>`<div class="week-slot"><div class="card week-card"><b>Semaine ${i+1}</b> <span class="wk-sub">${wk.filter(Boolean)[0]}–${wk.filter(Boolean).slice(-1)[0]} ${MONTHS[m].slice(0,4).toLowerCase()}.</span><div class="grid" style="--n:${SC.n}"><div class="axis">${axis}</div>${wk.map((d,j)=>col(DAYS[j]+(d?" "+d:""))).join("")}</div><div class="note"></div></div></div>`).join("");
  p.weekCards=[...p.weeksEl.querySelectorAll(".week-card")];
  p.bilan.innerHTML=`<div class="card"><b>Bilan du mois</b><div class="grid" style="--n:${SC.n}"><div class="axis">${axis}</div>${weeks.map((_,i)=>col("S"+(i+1))).join("")}${col("<b class='mx'>Mois</b>")}</div></div>`;
  p.dayBars=[...p.weeksEl.querySelectorAll(".col")];
  p.wkBars=[...p.bilan.querySelectorAll(".col")];
  p.notes=[...p.weeksEl.querySelectorAll(".note")];
  p.wkBars[weeks.length].querySelector("i").style.background="var(--ink)";
  p.dayBars.forEach((c,i)=>{c.querySelector("i").dataset.d=(i%7)*30});
  p.wkBars.forEach((c,i)=>{c.querySelector("i").dataset.d=i*30});
  const n0=new Date();
  p.cw=(n0.getFullYear()===y&&n0.getMonth()===m)?Math.max(0,weeks.findIndex(wk=>wk.includes(n0.getDate()))):0;
  p.tabs.innerHTML=weeks.map((_,i)=>`<button type="button">S${i+1}</button>`).join("")+'<span class="wk-ind" aria-hidden="true"></span>';
  p.tabBtns=[...p.tabs.querySelectorAll("button")];
  p.tabInd=p.tabs.querySelector(".wk-ind");
  p.tabBtns.forEach((b,i)=>b.onclick=()=>showWeek(p,i));
  setTabs(p,p.cw);
}
function setBar(col,ms,cls,txt,p){
  if(!col._i){col._i=col.querySelector("i");col._v=col.querySelector(".val")}
  const i=col._i,v=col._v;
  const h=Math.round(Math.min(100,ms/p.MAXMS*100)*100)/100;
  if(i._h!==h){i._h=h;i.style.setProperty("--h",(h/100).toFixed(4))}
  if(i._c!==cls){i._c=cls;i.className=cls}
  if(v._t!==txt){v._t=txt;v.textContent=txt}
}
function updatePane(p){
  if(!p)return;
  const now=Date.now(),nd=new Date(now),y=p.y,m=p.m;
  const last=new Date(y,m+1,0).getDate();
  const cur=nd.getFullYear()===y&&nd.getMonth()===m;
  const past=new Date(y,m,last,23,59,59).getTime()<now;
  const tdy=cur?nd.getDate():(past?last:0);
  const GOALv=GOAL;let total=0,tot=[],cnt=[];
  p.weeks.forEach((wk,i)=>{tot[i]=0;cnt[i]=0});
  let idx=0;
  p.weeks.forEach((wk,i)=>wk.forEach((d,j)=>{
    const col=p.dayBars[idx++];col.classList.remove("now","fut");
    if(!col._i){col._i=col.querySelector("i");col._v=col.querySelector(".val")}
    if(!d){
      // Jour d'un mois voisin : affiché en transparence, hors des totaux du mois.
      const other=new Date(y,m,i*7+j+1-(new Date(y,m,1).getDay()+6)%7),v=other.getTime()<=now?dayTotal(key(other),now):0;
      col.querySelector(".day").textContent=DAYS[j]+" "+other.getDate();
      setBar(col,v,"",v?hrs(v).toFixed(1).replace(".",","):"",p);
      col._i.style.opacity=v?"":"0";col.style.opacity=".5";return
    }
    if(col._i.style.opacity)col._i.style.opacity="";
    const ms=dayTotal(key(new Date(y,m,d)),now);
    if(d<=tdy){tot[i]+=ms;cnt[i]++;total+=ms}
    if(d>tdy){col.classList.add("fut");setBar(col,p.MAXMS*.06,"fut","",p)}
    else if(!ms&&!(cur&&d===tdy)&&S.firstUse&&key(new Date(y,m,d))>=S.firstUse){setBar(col,p.MAXMS*.07,"zero","0",p)}
    else{if(cur&&d===tdy)col.classList.add("now");setBar(col,ms,ms>=GOALv?"full":"",ms?hrs(ms).toFixed(1).replace(".",","):"",p)}
  }));
  const notes=p.notes;
  p.weeks.forEach((wk,i)=>{
    const left=wk.filter(d=>d&&d>tdy).length,n=wk.filter(Boolean).length;
    const a=cnt[i]?tot[i]/cnt[i]:0;
    setBar(p.wkBars[i],a,a>=GOALv?"full":"",cnt[i]?hrs(a).toFixed(1).replace(".",","):"",p);
    const txt=left===n?"Semaine à venir · "+left+" jours":left?"Encore "+left+" jour"+(left>1?"s":"")+" cette semaine":"Semaine terminée";
    if(notes[i]._t!==txt){notes[i]._t=txt;notes[i].textContent=txt}
  });
  const mavg=tdy?total/tdy:0;
  const mcol=p.wkBars[p.weeks.length];
  setBar(mcol,mavg,mavg>=GOALv?"full":"",tdy?hrs(mavg).toFixed(1).replace(".",","):"",p);
  const mbg=mavg>=GOALv?"":"var(--ink)";
  if(mcol._i._bg!==mbg){mcol._i._bg=mbg;mcol._i.style.background=mbg}
  const rem=last-tdy;
  p.s1.textContent=tdy?tdy+" / "+last:"-";
  p.s2.textContent=(cur||tdy===0)?rem:0;
  p.s3.textContent=tdy?hh(mavg,1):"-";
  const td=cur?"none":"inline-block";
  if(p.today.style.display!==td)p.today.style.display=td;
  // ajuste la hauteur du viewport une fois la mise en page stabilisée (jamais pendant une transition)
  if(p===activePane&&!trans&&!drag){
    const h=p.el.offsetHeight||0;
    if(h&&Math.abs((viewport._h||0)-h)>0.5){viewport._h=h;viewport.style.height=h+"px"}
  }
}
function syncWeekScroll(p){
  if(!p||!p.el.isConnected)return;
  const w=p.weeksEl;if(!w.clientWidth)return;
  const x=p.cw*(w.clientWidth+12);
  if(Math.abs(w.scrollLeft-x)>1)w.scrollLeft=x;
  positionTabInd(p);
  updateWeekCards(p);
}
/* Anime les barres du panneau uniquement via transform scaleY (GPU), avec le même décalage visuel. */
function animateBars(p){
  if(!p||!p.el.isConnected)return;
  const all=[...p.dayBars,...p.wkBars];
  all.forEach(c=>{const i=c._i||(c._i=c.querySelector("i"));i.style.transitionDelay=(i.dataset.d||0)+"ms";c.classList.add("rst")});
  void p.el.offsetWidth;
  clearTimeout(p.animT);
  requestAnimationFrame(()=>{
    if(!p.el.isConnected)return;
    all.forEach(c=>c.classList.remove("rst"));
    updatePane(p);
    p.animT=setTimeout(()=>{all.forEach(c=>{const i=c._i||(c._i=c.querySelector("i"));i.style.transitionDelay="0ms"})},2300);
  });
}
function updateAll(){
  const nd=new Date();
  $("datelbl").textContent=nd.getDate()+" "+MONTHS[nd.getMonth()].toLowerCase()+" "+nd.getFullYear();
  updateGreeting();
  if(activePane)updatePane(activePane);
}
/* ---- Piste de mois : centrage, voisinage (précédent / actif / suivant) et transitions ---- */
function centerTrack(){
  const idx=activePane?[...track.children].indexOf(activePane.el):0;
  track.style.transition="none";
  track.style.transform=`translate3d(${-Math.max(0,idx)*paneW()}px,0,0)`;
}
function setViewportHeight(h){
  if(h==null)h=activePane?activePane.el.offsetHeight:0;
  if(h&&Math.abs((viewport._h||0)-h)>0.5){viewport._h=h;viewport.style.height=h+"px"}
}
function sizeForTrans(a,b){
  viewport._h=Math.max(a.el.offsetHeight,b.el.offsetHeight);
  viewport.style.height=viewport._h+"px";
}
/* Garantit que la piste contient exactement [mois précédent, mois actif, mois suivant], déjà remplis. */
function ensureSlots(cur){
  const pm=new Date(cur.y,cur.m-1,1),nm=new Date(cur.y,cur.m+1,1);
  const prev=getPane(pm.getFullYear(),pm.getMonth());
  const next=getPane(nm.getFullYear(),nm.getMonth());
  const keep=new Set([mkey(prev.y,prev.m),mkey(cur.y,cur.m),mkey(next.y,next.m)]);
  for(const [k,p] of panes){if(!keep.has(k)){p.el.remove();panes.delete(k)}}
  const order=[prev.el,cur.el,next.el];
  order.forEach((el,i)=>{
    const at=track.children[i];
    if(at!==el)track.insertBefore(el,at||null);
  });
  while(track.children.length>3)track.lastElementChild.remove();
  syncWeekScroll(prev);syncWeekScroll(cur);syncWeekScroll(next);
  return{prev,next};
}
function jumpToPane(p,animate){
  activePane=p;
  ensureSlots(p);
  centerTrack();
  setViewportHeight();
  syncWeekScroll(p);
  updatePane(p);
  if(animate)animateBars(p);
}
/* Transition animée entre deux mois : la piste translate3d glisse, les deux panneaux restent montés.
   activePane reste le mois commité (visible au centre) jusqu'à la fin ; trans ne décrit que le
   mouvement visuel sortant -> entrant. La cible est toujours le voisin demandé, jamais l'opposé. */
function navigate(dir,target){
  if(drag)cancelDrag(true);
  stopCancelAnim();
  if(trans)finishTrans();
  const a=activePane;if(!a)return;
  let ty,tm;
  if(target){ty=target.y;tm=target.m}
  else{const nd=new Date(a.y,a.m+dir,1);ty=nd.getFullYear();tm=nd.getMonth()}
  if(ty===a.y&&tm===a.m)return;
  const diff=(ty-a.y)*12+(tm-a.m);
  dir=diff>0?1:-1;
  if(Math.abs(diff)!==1||prefersReduced()){jumpToPane(getPane(ty,tm),!prefersReduced());return}
  const slots=ensureSlots(a);
  const inc=dir>0?slots.next:slots.prev;
  centerTrack();               // état de départ : piste à -W (panneau actif centré)
  animateBars(inc);            // barres du mois entrant prêtes (transform GPU uniquement)
  startTrans(a,inc,dir,TRANS_MS);
}
/* Piste = [précédent (0..W), actif (W..2W), suivant (2W..3W)], actif centré à translate(-W).
   Pour amener le suivant (dir=+1) au centre : -2W ; le précédent (dir=-1) : 0.
   to = -W - dir*W. L'ancien -W + dir*W visait le voisin opposé (retour visuel en arrière). */
function startTrans(a,inc,dir,duration){
  const W=paneW(),to=-W-dir*W;
  sizeForTrans(a,inc);
  void track.offsetWidth;      // fige la position de départ avant de lancer la transition
  track.style.transition=`transform ${duration}ms ${EASE}`;
  const t={out:a,inc,dir,width:W,to};
  t.onEnd=e=>{
    if(trans!==t||e.target!==track)return;
    if(e.propertyName!=="transform"&&e.propertyName!=="-webkit-transform")return;
    finishTrans();
  };
  track.addEventListener("transitionend",t.onEnd);
  t.timer=setTimeout(()=>{if(trans===t)finishTrans()},duration+140);
  trans=t;
  requestAnimationFrame(()=>{if(trans===t)track.style.transform=`translate3d(${to}px,0,0)`});
}
function dropTrans(t){
  if(!t)return;
  clearTimeout(t.timer);
  if(t.onEnd)track.removeEventListener("transitionend",t.onEnd);
}
function finishTrans(){
  if(!trans)return;const t=trans;trans=null;dropTrans(t);
  const inc=t.inc;
  activePane=inc;              // commit uniquement une fois l'animation terminée (ou remplacée)
  track.style.transition="none"; // recentrage hors transition : aucun glissement parasite
  ensureSlots(inc);            // recycle l'ancien panneau, prépare le nouveau voisin hors écran
  centerTrack();               // inc est déjà au centre : le recentrage est invisible
  syncWeekScroll(inc);
  setViewportHeight();
  updatePane(inc);
}
function goToday(){
  const a=activePane,n=new Date(),ty=n.getFullYear(),tm=n.getMonth();
  const diff=(ty-a.y)*12+(tm-a.m);
  if(!diff)return;
  TRANS_MS=prefersReduced()?520:950;
  window.scrollTo({top:0,behavior:prefersReduced()?"auto":"smooth"});
  navigate(diff>0?1:-1,{y:ty,m:tm});
  setTimeout(()=>{TRANS_MS=520;const p=activePane;if(p&&p.y===ty&&p.m===tm)animWeek(p,p.cw)},1000);
}
function rebuildActive(){
  if(drag)cancelDrag(true);
  if(trans)finishTrans();
  const a=activePane;if(!a)return;
  const y=a.y,m=a.m;
  for(const p of panes.values())p.el.remove();
  panes.clear();
  const p=getPane(y,m);
  jumpToPane(p,false);
  animateBars(p);
  updateAll();
}
/* ---- Glissement tactile (swipe) entre les mois : la piste suit le doigt, voisins déjà prêts ---- */
function startDragVisual(d,dir,inc){
  const a=activePane;
  stopCancelAnim();
  d.dir=dir;d.inc=inc;d.width=paneW();d.dx=0;
  centerTrack();
  sizeForTrans(a,inc);
  viewport.classList.add("dragging");
}
function moveDragVisual(d,dx){
  d.dx=Math.max(-d.width,Math.min(d.width,dx));
  track.style.transform=`translate3d(${-d.width+d.dx}px,0,0)`;
}
function stopCancelAnim(){
  if(!cancelAnim)return;
  clearTimeout(cancelAnim.timer);
  cancelAnim=null;
}
function cancelDrag(immediate){
  stopCancelAnim();
  if(!drag)return;const d=drag;drag=null;
  viewport.classList.remove("dragging");
  if(immediate||!d.inc||prefersReduced()){
    track.style.transition="none";
    centerTrack();
    setViewportHeight();
    return;
  }
  const W=paneW();
  const c={};
  cancelAnim=c;
  track.style.transition=`transform .32s ${EASE}`;
  void track.offsetWidth;
  requestAnimationFrame(()=>{if(cancelAnim===c&&!drag&&!trans)track.style.transform=`translate3d(${-W}px,0,0)`});
  c.timer=setTimeout(()=>{
    if(cancelAnim!==c||drag||trans)return;
    cancelAnim=null;
    track.style.transition="none";
    centerTrack();
    setViewportHeight();
  },340);
}
function completeDrag(){
  const d=drag;if(!d)return;drag=null;
  stopCancelAnim();
  viewport.classList.remove("dragging");
  const a=activePane,inc=d.inc,dir=d.dir;
  if(prefersReduced()){
    track.style.transition="none";activePane=inc;ensureSlots(inc);centerTrack();syncWeekScroll(inc);setViewportHeight();updatePane(inc);return;
  }
  animateBars(inc);
  startTrans(a,inc,dir,360);
}
function dragRelease(){
  if(!drag)return;
  if(drag.mode!=="h"){drag=null;return}
  const d=drag,dt=performance.now()-d.startT,v=Math.abs(d.dx)/Math.max(1,dt);
  if(Math.abs(d.dx)>d.width*0.2||(v>0.4&&Math.abs(d.dx)>30))completeDrag();
  else cancelDrag(false);
}
viewport.addEventListener("touchstart",e=>{
  if(e.touches.length!==1||trans)return;
  const t=e.touches[0];
  const wk=e.target.closest?e.target.closest(".weeks"):null;
  drag={startX:t.clientX,startY:t.clientY,mode:null,fromWeeks:wk,startT:performance.now(),inc:null,dx:0,mouse:false};
},{passive:true});
viewport.addEventListener("touchmove",e=>{
  if(!drag||drag.mouse||e.touches.length!==1)return;
  const t=e.touches[0],dx=t.clientX-drag.startX,dy=t.clientY-drag.startY;
  if(drag.mode===null){
    if(Math.abs(dx)<8&&Math.abs(dy)<8)return;
    if(Math.abs(dy)>=Math.abs(dx)*0.9){drag.mode="v";return}
    if(drag.fromWeeks){
      const w=drag.fromWeeks,atStart=w.scrollLeft<=0,atEnd=w.scrollLeft>=w.scrollWidth-w.clientWidth-1;
      if(!((dx>0&&atStart)||(dx<0&&atEnd))){drag.mode="native";return}
    }
    if(trans){drag.mode="no";return}
    const dir=dx<0?1:-1,nd=new Date(activePane.y,activePane.m+dir,1);
    const slots=ensureSlots(activePane);
    startDragVisual(drag,dir,dir>0?slots.next:slots.prev);
    drag.mode="h";
  }
  if(drag.mode!=="h")return;
  if(e.cancelable)e.preventDefault();
  moveDragVisual(drag,dx);
},{passive:false});
viewport.addEventListener("touchend",dragRelease);
viewport.addEventListener("touchcancel",()=>{if(drag&&drag.mode==="h")cancelDrag(false);else drag=null});
/* ---- Glissement souris (desktop) ---- */
viewport.addEventListener("mousedown",e=>{
  if(e.button!==0||trans||drag)return;
  if(e.target.closest("button,input,a,.weeks"))return;
  drag={startX:e.clientX,startY:e.clientY,mode:null,fromWeeks:null,startT:performance.now(),inc:null,dx:0,mouse:true};
  e.preventDefault();
});
window.addEventListener("mousemove",e=>{
  if(!drag||!drag.mouse)return;
  const dx=e.clientX-drag.startX,dy=e.clientY-drag.startY;
  if(drag.mode===null){
    if(Math.abs(dx)<8)return;
    if(Math.abs(dy)>Math.abs(dx)||trans)return;
    const dir=dx<0?1:-1,nd=new Date(activePane.y,activePane.m+dir,1);
    const slots=ensureSlots(activePane);
    startDragVisual(drag,dir,dir>0?slots.next:slots.prev);
    drag.mode="h";
  }
  if(drag.mode==="h")moveDragVisual(drag,dx);
});
window.addEventListener("mouseup",()=>{if(drag&&drag.mouse)dragRelease()});
window.addEventListener("resize",()=>{
  if(drag||trans)return;
  stopCancelAnim();centerTrack();setViewportHeight();
  for(const p of panes.values()){if(p.el.isConnected){syncWeekScroll(p)}}
  if(activePane)updatePane(activePane);
});
document.addEventListener("keydown",e=>{
  if(/INPUT|TEXTAREA|SELECT/.test((e.target.tagName||"")))return;
  if(e.key==="Escape"){
    if(onboardEl&&onboardEl.classList.contains("on"))return;
    if(resetModal.classList.contains("on")){closeResetModal();return}
    if(guideModal.classList.contains("on")){closeGuide();return}
    if(menuOpen){closeMenu();return}
    if(nameModal.classList.contains("on")){closeNameEdit();return}
    if(modal.classList.contains("on")){closeG();return}
    if(aboutModal.classList.contains("on")){closeAbout();return}
    if(bakOpen){closeBackup();return}
    if(evomOpen){closeEvo();return}
    if(nshOpen){closeNotif();return}
    return;
  }
  if(onboardEl&&onboardEl.classList.contains("on"))return;
  if(menuOpen||nshOpen||evomOpen||bakOpen||aboutModal.classList.contains("on")||nameModal.classList.contains("on")||modal.classList.contains("on")||guideModal.classList.contains("on")||resetModal.classList.contains("on"))return;
  if(e.key==="ArrowLeft"){e.preventDefault();navigate(-1)}
  else if(e.key==="ArrowRight"){e.preventDefault();navigate(1)}
});
window.__onAndroidBack=function(){
  if(onboardEl&&onboardEl.classList.contains("on"))return true;
  if(resetModal.classList.contains("on")){closeResetModal();return true}
  if(guideModal.classList.contains("on")){closeGuide();return true}
  if(menuOpen){closeMenu();return true}
  if(nameModal.classList.contains("on")){closeNameEdit();return true}
  if(modal.classList.contains("on")){closeG();return true}
  if(aboutModal.classList.contains("on")){closeAbout();return true}
  if(bakOpen){closeBackup();return true}
  if(evomOpen){closeEvo();return true}
  if(nshOpen){closeNotif();return true}
  return false;
};
